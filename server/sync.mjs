// Eşitleme ucu. Çakışma kuralları telefonda (src/lib/sync.js); sunucunun tek kuralı: telefon son hâli görmemişse
// gönderdikleri YAZILMAZ, önce yenileri verilir. Aynı kullanıcının istekleri sıraya girer (users satırı kilidi).
import { ApiError } from './auth.mjs';

const at = (x) => `(extract(epoch from ${x}) * 1000)::float8`;
// alan → [sütun, tür]; ms: milisaniye ↔ timestamptz
const KINDS = {
  book: { table: 'books', id: 'id', cols: { title: ['title'], author: ['author'], pages: ['pages'], page: ['page'], status: ['status'], rating: ['rating'], isbn: ['isbn'], cover: ['cover'],
    reflection: ['reflection', 'json'], added: ['added_at', 'ms'], finished: ['finished_at', 'ms'], extra: ['extra', 'json'] } },
  quote: { table: 'quotes', id: 'id', cols: { bookId: ['book_id'], text: ['body'], page: ['page'], at: ['created_at', 'ms'], extra: ['extra', 'json'] } },
  session: { table: 'reading_sessions', id: 'id', cols: { bookId: ['book_id'], bookTitle: ['book_title'], start: ['started_at', 'ms'], end: ['ended_at', 'ms'], min: ['minutes'], from: ['page_from'], to: ['page_to'], extra: ['extra', 'json'] } },
  freeze: { table: 'freezes', id: 'day', cols: {} },
  profile: { table: 'profiles', id: null, cols: { lang: ['lang'], goalMin: ['goal_min'], yearGoal: ['year_goal'], remindTime: ['remind_time'], theme: ['theme'] } }
};
for (const k of Object.values(KINDS)) {
  const fields = Object.entries(k.cols), keys = ['user_id', ...(k.id ? [k.id] : [])];
  const names = [...keys, ...fields.map(([, [c]]) => c), 'updated_at', 'rev'];
  const first = keys.length + 1;
  const vals = [...keys.map((_, i) => `$${i + 1}`), ...fields.map(([, [, type]], i) => (type === 'ms' ? `to_timestamp($${first + i}::float8 / 1000)` : `$${first + i}`)),
    `to_timestamp($${first + fields.length}::float8 / 1000)`, `$${first + fields.length + 1}`];
  k.upsert = `insert into ${k.table} (${names}) values (${vals}) on conflict (${keys}) do update set ${names.slice(keys.length).map((c) => `${c} = excluded.${c}`)}`;
  k.params = (data) => fields.map(([f, [, type]]) => { const v = data[f]; if (type === 'json') return v == null ? (f === 'extra' ? '{}' : null) : JSON.stringify(v); return v === undefined ? null : v; });
  k.select = `select ${k.id ? k.id + '::text' : "'me'"} as _id, ${at('updated_at')} as _at${fields.map(([f, [c, type]]) => `, ${type === 'ms' ? at(c) : c} as "${f}"`).join('')} from ${k.table} where user_id = $1 and rev > $2`;
  k.remove = `delete from ${k.table} where user_id = $1${k.id ? ` and ${k.id}::text = $2` : ' and $2 = $2'}`;
}
const ORDER = ['book', 'quote', 'session', 'freeze', 'profile'];
export const MAX_CHANGES = 500, MAX_ROW = 64 * 1024;
// Bir hesap diski dolduramasın: günde yazılan bayt ve toplam satır (50.000 oturum ≈ günde 10 oturumla 13 yıl)
export const MAX_BYTES_DAY = 64 * 1024 * 1024, MAX_ROWS = 50000;

const isObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
function check(body) {
  const { cursor, epoch, now, changes } = body;
  const ok = Number.isSafeInteger(cursor) && cursor >= 0 && (epoch === null || typeof epoch === 'string') && Number.isFinite(now) && Array.isArray(changes) && changes.length <= MAX_CHANGES
    && changes.every((c) => isObj(c) && Object.hasOwn(KINDS, c.k) && typeof c.id === 'string' && c.id.length > 0 && c.id.length <= 200 && Number.isFinite(c.at) && (c.del === true || isObj(c.data)));
  if (!ok) throw new ApiError(400, 'bad_sync');
  return body;
}

export function createSync({ pool, limiter, maxRows = MAX_ROWS, maxBytes = MAX_BYTES_DAY }) {
  return async function sync(user, body) {
    const wait = limiter.hit('sync:' + user.id, 300, 60e3);
    if (wait) throw new ApiError(429, 'too_many', wait);
    const { cursor, epoch, now: phoneNow, changes } = check(body);
    const full = changes.length ? limiter.hit('sync-bytes:' + user.id, maxBytes, 24 * 36e5, JSON.stringify(changes).length) : 0;
    if (full) throw new ApiError(429, 'too_many', full);
    const now = Date.now(), skew = now - phoneNow;   // telefonun saati yanlışsa değişiklik zamanları düzeltilir
    const c = await pool.connect();
    let broken;
    try {
      await c.query('begin');
      await c.query("select set_config('app.user_id', $1, true)", [user.id]);
      const { rows: [u] } = await c.query('select last_rev::float8 as rev, sync_epoch as epoch from users where id = $1 for update', [user.id]);
      if (!u) throw new ApiError(401, 'not_signed_in');
      const base = { now, epoch: u.epoch };
      let out;
      if ((epoch !== null && epoch !== u.epoch) || cursor > u.rev) out = { ...base, reset: true };
      else if (cursor < u.rev) {
        const rows = [];
        for (const k of ORDER) for (const { _id: id, _at: t, ...data } of (await c.query(KINDS[k].select, [user.id, cursor])).rows) {
          for (const [f, [, type]] of Object.entries(KINDS[k].cols)) if (type === 'ms' && data[f] !== null) data[f] = Math.round(data[f]);
          rows.push({ k, id, at: Math.round(t), data });
        }
        for (const r of (await c.query(`select kind, id, ${at('updated_at')} as at from tombstones where user_id = $1 and rev > $2`, [user.id, cursor])).rows) rows.push({ k: r.kind, id: r.id, at: Math.round(r.at), del: true });
        out = { ...base, applied: false, cursor: u.rev, rows };
      } else {
        const rejected = [], rev = u.rev + (changes.length ? 1 : 0);
        const { rows: [{ n: have }] } = await c.query(`select ((select count(*) from books where user_id = $1) + (select count(*) from quotes where user_id = $1)
          + (select count(*) from reading_sessions where user_id = $1) + (select count(*) from freezes where user_id = $1))::int as n`, [user.id]);
        const noRoom = have + changes.filter((ch) => !ch.del).length > maxRows;
        const fits = changes.filter((ch) => (noRoom && !ch.del ? (rejected.push({ k: ch.k, id: ch.id, why: 'full' }), false) : true)).filter((ch) => ch.del || JSON.stringify(ch.data).length <= MAX_ROW || (rejected.push({ k: ch.k, id: ch.id, why: 'too_big' }), false));
        const write = async (list) => {
          for (const ch of list) {
            const k = KINDS[ch.k], t = Math.min(now, Math.round(ch.at + skew));
            if (ch.del) {
              await c.query(k.remove, [user.id, ch.id]);
              await c.query(`insert into tombstones (user_id, kind, id, updated_at, rev) values ($1, $2, $3, to_timestamp($4::float8 / 1000), $5)
                on conflict (user_id, kind, id) do update set updated_at = excluded.updated_at, rev = excluded.rev`, [user.id, ch.k, ch.id, t, rev]);
            } else await c.query({ name: 'put_' + ch.k, text: k.upsert, values: [user.id, ...(k.id ? [ch.id] : []), ...k.params(ch.data), t, rev] });
          }
          const live = list.filter((ch) => !ch.del);
          if (live.length) await c.query('delete from tombstones t using unnest($2::text[], $3::text[]) as x(kind, id) where t.user_id = $1 and t.kind = x.kind and t.id = x.id', [user.id, live.map((x) => x.k), live.map((x) => x.id)]);
        };
        /** Veri hatasında (Postgres 22/23) geri alır ve false döner; başka hata olduğu gibi yükselir. */
        const attempt = async (list) => {
          await c.query('savepoint part');
          try { await write(list); await c.query('release savepoint part'); return null; } catch (e) {
            if (!/^2[23]/.test(e.code || '')) throw e;
            await c.query('rollback to savepoint part');
            return e.code;
          }
        };
        // Önce hepsi birden; içinde bozuk satır varsa tek tek (bir satır yüzünden eşitleme durmasın).
        if (fits.length && await attempt(fits)) for (const ch of fits) { const why = await attempt([ch]); if (why) rejected.push({ k: ch.k, id: ch.id, why }); }
        if (changes.length) await c.query('update users set last_rev = $2 where id = $1', [user.id, rev]);
        out = { ...base, applied: true, cursor: rev, rejected };
      }
      await c.query('commit');
      return out;
    } catch (e) { await c.query('rollback').catch((x) => { broken = x; }); throw e; }
    finally { c.release(broken); }
  };
}
