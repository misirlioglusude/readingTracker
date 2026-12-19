-- Hesap, oturum ve okuma verisi. Zamanlar timestamptz; uygulamadaki milisaniye değerleri kayıpsız çevrilir.
-- id'ler telefonda üretilir (store.js uid()), bu yüzden anahtar (user_id, id): iki kullanıcının id'si çakışsa da karışmaz.
revoke all on schema public from public;
grant usage on schema public to sayfa_app;

-- ---------- hesap (satır güvenliği yok: girişten önce kullanıcı bilinmez; yalnız sunucu kodu okur) ----------
create table users (
  id uuid primary key default gen_random_uuid(),
  email text not null check (length(email) between 3 and 254 and position('@' in email) > 1),
  password_hash text not null,          -- scrypt özeti; düz şifre ASLA yazılmaz
  created_at timestamptz not null default now()
);
create unique index users_email on users (lower(email));

create table auth_sessions (
  token_hash bytea primary key,         -- anahtarın kendisi yalnız telefonda
  user_id uuid not null references users on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index auth_sessions_user on auth_sessions (user_id);

create table reset_codes (
  id bigint generated always as identity primary key,
  user_id uuid not null references users on delete cascade,
  code_hash bytea not null,
  expires_at timestamptz not null,
  used_at timestamptz
);
create index reset_codes_user on reset_codes (user_id);

-- ---------- okuma verisi ----------
-- updated_at: telefondaki son değişiklik zamanı (çakışmada yeni olan geçer). deleted_at: silme de diğer telefona ulaşsın.
create table profiles (
  user_id uuid primary key references users on delete cascade,
  lang text not null default 'tr' check (lang in ('tr', 'en')),
  goal_min int not null default 20 check (goal_min >= 1),
  year_goal int not null default 24 check (year_goal >= 1),
  remind_on boolean not null default false,
  remind_time text not null default '21:30' check (remind_time ~ '^([01]\d|2[0-3]):[0-5]\d$'),
  theme text not null default 'auto',
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table books (
  user_id uuid not null references users on delete cascade,
  id text not null,
  title text not null check (title ~ '\S'),
  author text not null default '',
  pages int not null default 0 check (pages >= 0),
  page int not null default 0 check (page >= 0),
  status text not null default 'tbr' check (status in ('reading', 'tbr', 'done', 'dnf')),
  rating smallint not null default 0 check (rating between 0 and 5),
  isbn text not null default '',
  cover text not null default '',
  reflection jsonb,                     -- 3 soruluk özet
  extra jsonb not null default '{}',    -- uygulamanın diğer alanları (ör. source) kaybolmasın
  added_at timestamptz not null,
  finished_at timestamptz,
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  primary key (user_id, id)
);

-- book_id bilerek bağ (foreign key) değil: kitap silinse de okuma geçmişi kalır, adı book_title'da durur.
create table reading_sessions (
  user_id uuid not null references users on delete cascade,
  id text not null,
  book_id text,
  book_title text,
  started_at timestamptz not null,
  ended_at timestamptz,
  minutes int not null check (minutes >= 0),
  page_from int not null default 0 check (page_from >= 0),
  page_to int not null default 0 check (page_to >= 0),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  primary key (user_id, id)
);

create table quotes (
  user_id uuid not null references users on delete cascade,
  id text not null,
  book_id text not null,
  body text not null check (body ~ '\S'),
  page text not null default '',        -- uygulamada da metin: boş olabilir
  created_at timestamptz,
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  primary key (user_id, id),
  foreign key (user_id, book_id) references books (user_id, id) on delete cascade
);
create index quotes_book on quotes (user_id, book_id);

create table freezes (
  user_id uuid not null references users on delete cascade,
  day date not null,
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  primary key (user_id, day)
);

-- ---------- satır güvenliği ----------
-- Sunucu her işlemin başında app.user_id'yi ayarlar. Ayarlanmamışsa hiçbir satır görünmez (hata değil, boş sonuç).
create function current_user_id() returns uuid language sql stable
  as $$ select nullif(current_setting('app.user_id', true), '')::uuid $$;

do $$
declare tbl text;
begin
  foreach tbl in array array['profiles', 'books', 'reading_sessions', 'quotes', 'freezes'] loop
    execute format('alter table %I enable row level security', tbl);
    execute format('alter table %I force row level security', tbl);
    execute format('create policy own_rows on %I to sayfa_app using (user_id = current_user_id()) with check (user_id = current_user_id())', tbl);
  end loop;
end $$;

grant select, insert, update, delete on users, auth_sessions, reset_codes, profiles, books, reading_sessions, quotes, freezes to sayfa_app;
grant execute on function current_user_id() to sayfa_app;
