#!/bin/sh
# Günlük yedek; postgres kullanıcısıyla çalışır (/etc/cron.d/sayfa-backup). Son 14 yedek kalır.
set -eu
umask 077
dir=/var/backups/sayfa
file="$dir/sayfa-$(date +%F-%H%M%S).dump"
trap 'rm -f "$file.yarim"' EXIT
pg_dump -Fc sayfa > "$file.yarim"
pg_restore --list "$file.yarim" > /dev/null   # okunamayan dosya yedek sayılmasın
mv "$file.yarim" "$file"
ls -1t "$dir"/sayfa-*.dump | tail -n +15 | xargs -r rm --
