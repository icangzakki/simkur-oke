#!/usr/bin/env bash
# Uji asap: login per peran lalu coba akses halaman peran lain. Butuh server di :3000 dan seed.
B=http://localhost:3000
PW="${SEED_PASSWORD:-Contoh12345}"

login() { # $1 email -> file cookie
  local jar="/tmp/jar-$1"; rm -f "$jar"
  local csrf; csrf=$(curl -s -c "$jar" $B/api/auth/csrf | sed 's/.*"csrfToken":"\([^"]*\)".*/\1/')
  curl -s -o /dev/null -b "$jar" -c "$jar" -X POST $B/api/auth/callback/credentials \
    --data-urlencode "csrfToken=$csrf" --data-urlencode "email=$1" --data-urlencode "password=$2" --data-urlencode "json=true"
  echo "$jar"
}
kode() { curl -s -o /dev/null -w "%{http_code} -> %{redirect_url}" -b "$1" "$B$2"; }

echo "Tanpa login /guru:        $(curl -s -o /dev/null -w '%{http_code} -> %{redirect_url}' $B/guru)"
echo "Health:                   $(curl -s $B/api/health)"
for u in admin siti kajur.tkj waka kepsek; do
  jar=$(login "$u@contoh.sch.id" "$PW")
  echo "== $u"
  for p in /guru /kajur /waka /kepsek /admin /admin/pengguna /api/impor/template/guru; do
    echo "   $p  $(kode "$jar" $p)"
  done
done
echo "== login salah"
jar=$(login "siti@contoh.sch.id" "salah"); echo "   /guru  $(kode "$jar" /guru)"
