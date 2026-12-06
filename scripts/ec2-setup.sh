#!/bin/bash
# =====================================================================
#  EC2(Amazon Linux 2023) 자동 설정 스크립트
#  사용법:  bash scripts/ec2-setup.sh 3-34-56-78.sslip.io
#           (EC2 퍼블릭 IP의 점(.)을 대시(-)로 바꾸고 .sslip.io 를 붙인 주소)
#  하는 일: Node.js 설치 → npm install → pm2로 서버 상시 실행 → Caddy로 HTTPS 자동 발급
# =====================================================================
set -e
DOMAIN="$1"
cd "$(dirname "$0")/.."

if [ ! -f .env ]; then
  echo "❌ .env 파일이 없습니다. 먼저 'nano .env' 로 만들어 주세요 (README 6번 참고)."
  exit 1
fi

echo "▶ 1/4 Node.js, git 설치"
sudo dnf install -y nodejs git

echo "▶ 2/4 패키지 설치"
npm install

echo "▶ 3/4 pm2로 서버 상시 실행 (EC2 재부팅 후에도 자동 시작)"
sudo npm install -g pm2
pm2 delete homeobject >/dev/null 2>&1 || true
pm2 start server.js --name homeobject
pm2 save
sudo env PATH="$PATH:/usr/bin" "$(which pm2)" startup systemd -u "$USER" --hp "$HOME" >/dev/null
echo "   서버 실행 중 → http://(EC2 퍼블릭 IP):3000"

if [ -z "$DOMAIN" ]; then
  echo "▶ 4/4 도메인을 주지 않아 HTTPS 설정은 건너뜁니다."
  exit 0
fi

echo "▶ 4/4 Caddy 설치 + HTTPS 인증서 자동 발급 ($DOMAIN)"
ARCH=$(uname -m); [ "$ARCH" = "aarch64" ] && A=arm64 || A=amd64
curl -fsSL "https://caddyserver.com/api/download?os=linux&arch=$A" -o /tmp/caddy
chmod +x /tmp/caddy && sudo mv /tmp/caddy /usr/local/bin/caddy
sudo mkdir -p /etc/caddy
echo "$DOMAIN {
  reverse_proxy localhost:3000
}" | sudo tee /etc/caddy/Caddyfile >/dev/null

sudo tee /etc/systemd/system/caddy.service >/dev/null <<'EOF'
[Unit]
Description=Caddy HTTPS reverse proxy
After=network-online.target
Wants=network-online.target

[Service]
Environment=HOME=/root
ExecStart=/usr/local/bin/caddy run --config /etc/caddy/Caddyfile
Restart=always

[Install]
WantedBy=multi-user.target
EOF

sudo systemctl daemon-reload
sudo systemctl enable --now caddy
sleep 5
echo ""
echo "✅ 완료!  https://$DOMAIN  으로 접속하세요. (인증서 발급에 30초 정도 걸릴 수 있어요)"
