-- Google / Apple ile giriş. Kişi "sub" ile tanınır (e-posta değişebilir). Şifresi olmayan hesap olabilir.
alter table users alter column password_hash drop not null;

create table user_identities (
  provider text not null check (provider in ('google', 'apple')),
  sub text not null check (length(sub) between 1 and 255),
  user_id uuid not null references users on delete cascade,
  created_at timestamptz not null default now(),
  primary key (provider, sub),
  unique (user_id, provider)
);
grant select, insert, update, delete on user_identities to sayfa_app;
