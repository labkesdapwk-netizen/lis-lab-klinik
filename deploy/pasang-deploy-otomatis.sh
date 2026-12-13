#!/usr/bin/env bash
# Menyiapkan VPS agar bisa di-deploy otomatis oleh GitHub Actions (.github/workflows/deploy.yml).
# Jalankan sekali di VPS:  cd /opt/lis && sudo bash deploy/pasang-deploy-otomatis.sh [HOST] [PORT_SSH]
#   HOST      alamat yang dipakai GitHub untuk SSH ke VPS ini (default: DOMAIN di .env)
#   PORT_SSH  default 22
#
# Yang dibuat:
#   - user "deploy" tanpa password, tanpa hak lain;
#   - sudoers: user deploy hanya boleh menjalankan deploy/update.sh sebagai root;
#   - kunci SSH khusus yang DIKUNCI ke perintah itu saja (forced command, tanpa shell/pty/forwarding).
# Kunci privat dicetak SEKALI ke layar untuk disalin ke GitHub Secrets, lalu dihapus dari server.
set -euo pipefail
cd "$(dirname "$0")/.."
DIR=$(pwd)

[ "$(id -u)" = 0 ] || { echo "Jalankan dengan sudo."; exit 1; }

HOST=${1:-$(grep -E '^DOMAIN=' .env 2>/dev/null | cut -d= -f2- | tr -d "\"' \r")}
PORT=${2:-22}
[ -n "$HOST" ] || { echo "HOST kosong. Pemakaian: sudo bash deploy/pasang-deploy-otomatis.sh lis.contoh.go.id [22]"; exit 1; }

echo "== User deploy"
if ! id deploy >/dev/null 2>&1; then
  useradd --create-home --shell /bin/bash deploy
fi
passwd -l deploy >/dev/null

echo "== Izin sudo terbatas (hanya $DIR/deploy/update.sh)"
SUDOERS=/etc/sudoers.d/lis-deploy
echo "deploy ALL=(root) NOPASSWD: $DIR/deploy/update.sh" > "$SUDOERS.tmp"
chmod 440 "$SUDOERS.tmp"
visudo -cf "$SUDOERS.tmp" >/dev/null
mv "$SUDOERS.tmp" "$SUDOERS"

echo "== Kunci SSH khusus deploy"
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
ssh-keygen -q -t ed25519 -N "" -C "github-actions-deploy@$(hostname)" -f "$TMP/kunci"
install -d -m 700 -o deploy -g deploy /home/deploy/.ssh
# Kunci lama (bila skrip dijalankan ulang) diganti, bukan ditambah.
echo "command=\"sudo -n $DIR/deploy/update.sh\",restrict $(cat "$TMP/kunci.pub")" > /home/deploy/.ssh/authorized_keys
chown deploy:deploy /home/deploy/.ssh/authorized_keys
chmod 600 /home/deploy/.ssh/authorized_keys

if [ "$PORT" = 22 ]; then NAMA="$HOST"; else NAMA="[$HOST]:$PORT"; fi
KNOWN=""
for f in /etc/ssh/ssh_host_ed25519_key.pub /etc/ssh/ssh_host_ecdsa_key.pub /etc/ssh/ssh_host_rsa_key.pub; do
  [ -f "$f" ] && KNOWN+="$NAMA $(cut -d' ' -f1,2 "$f")"$'\n'
done

if grep -qE '^\s*AllowUsers' /etc/ssh/sshd_config /etc/ssh/sshd_config.d/*.conf 2>/dev/null; then
  echo
  echo "PERHATIAN: sshd memakai AllowUsers. Tambahkan 'deploy' ke baris itu lalu: sudo systemctl reload ssh"
fi

cat <<EOF

============================================================================
Selesai di VPS. Sekarang di GitHub: repo -> Settings -> Environments ->
New environment "produksi" -> Add environment secret, isi:

  DEPLOY_HOST         $HOST
  DEPLOY_PORT         $PORT
  DEPLOY_USER         deploy
  DEPLOY_KNOWN_HOSTS  (blok di bawah, semua baris)
$KNOWN
  DEPLOY_SSH_KEY      (blok di bawah, dari -----BEGIN sampai -----END, semua baris)
$(cat "$TMP/kunci")

Kunci privat di atas TIDAK disimpan di server ini. Salin sekarang, lalu
bersihkan layar terminal (perintah: clear). Jangan kirim lewat chat/WA.
Kalau hilang, jalankan skrip ini lagi (kunci lama otomatis tidak berlaku).
============================================================================
EOF
