#!/bin/bash

# Çikolata Kasabası - VPS Deployment Script
# Kullanım: ./deploy-to-vps.sh kullanici@vps-ip

set -e

if [ -z "$1" ]; then
  echo "Kullanım: ./deploy-to-vps.sh kullanici@vps-ip"
  echo "Örnek: ./deploy-to-vps.sh root@192.168.1.100"
  exit 1
fi

VPS_HOST=$1
VPS_PATH="/home/kasaba-backend"

echo "🚀 Backend dosyaları VPS'e yükleniyor..."

# Backend klasörünü VPS'e kopyala
rsync -avz --progress \
  --exclude 'node_modules' \
  --exclude '.env' \
  ./backend/ $VPS_HOST:$VPS_PATH/

echo "✅ Dosyalar yüklendi!"
echo ""
echo "📦 VPS'te npm install çalıştırılıyor..."

# VPS'te npm install
ssh $VPS_HOST "cd $VPS_PATH && npm install"

echo "✅ Bağımlılıklar kuruldu!"
echo ""
echo "🔄 PM2 ile backend yeniden başlatılıyor..."

# PM2 ile restart veya start
ssh $VPS_HOST "cd $VPS_PATH && (pm2 restart kasaba-backend || pm2 start server.js --name kasaba-backend)"

echo "✅ Backend başarıyla deploy edildi!"
echo ""
echo "📊 Durum kontrolü:"
ssh $VPS_HOST "pm2 status kasaba-backend"

echo ""
echo "🎉 Deploy tamamlandı!"
echo "📝 Logları görmek için: ssh $VPS_HOST 'pm2 logs kasaba-backend'"
