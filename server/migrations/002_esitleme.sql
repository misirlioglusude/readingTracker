-- Eşitleme: kullanıcı başına artan sıra numarası (rev). Telefon son gördüğü rev'i söyler, sonrasını alır.
alter table users add column last_rev bigint not null default 0,
  add column sync_epoch uuid not null default gen_random_uuid();   -- yedekten dönülünce değiştirilir (README)

do $$
declare tbl text;
begin
  foreach tbl in array array['profiles', 'books', 'reading_sessions', 'quotes', 'freezes'] loop
    execute format('alter table %I add column rev bigint not null default 0, drop column deleted_at', tbl);
    execute format('create index %I on %I (user_id, rev)', tbl || '_rev', tbl);
  end loop;
end $$;

-- Silinen satırın içeriği gerçekten silinir; öteki telefona ulaşsın diye yalnız kimliği burada kalır.
create table tombstones (
  user_id uuid not null references users on delete cascade,
  kind text not null,
  id text not null,
  updated_at timestamptz not null,
  rev bigint not null,
  primary key (user_id, kind, id)
);
create index tombstones_rev on tombstones (user_id, rev);
alter table tombstones enable row level security;
alter table tombstones force row level security;
create policy own_rows on tombstones to sayfa_app using (user_id = current_user_id()) with check (user_id = current_user_id());
grant select, insert, update, delete on tombstones to sayfa_app;

alter table reading_sessions add column extra jsonb not null default '{}';
alter table quotes add column extra jsonb not null default '{}';
alter table profiles drop column remind_on;   -- bildirim izni telefona özel; hesapta tutulmaz
