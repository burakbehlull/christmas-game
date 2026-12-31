#!/bin/bash

# Çikolata Kasabası - Vercel Quick Deploy Script
# Kullanım: ./deploy-vercel.sh

set -e

echo "🚀 Vercel Deployment Başlıyor..."
echo ""

# Vercel CLI kurulu mu kontrol et
if ! command -v vercel &> /dev/null; then
    echo "⚠️  Vercel CLI bulunamadı. Kuruluyor..."
    npm install -g vercel
    echo "✅ Vercel CLI kuruldu!"
    echo ""
fi

# index.html'de WS_URL kontrolü
echo "🔍 WebSocket URL kontrol ediliyor..."
if grep -q "const WS_URL = .*location\.host" index.html; then
    echo "⚠️  UYARI: WebSocket URL hala auto-detect modunda!"
    echo "   index.html dosyasında 'const WS_URL' satırını VPS IP'niz ile değiştirin."
    echo ""
    
    read -p "Devam etmek istiyor musunuz? (y/n): " continue
    if [ "$continue" != "y" ]; then
        echo "❌ Deploy iptal edildi."
        exit 0
    fi
else
    echo "✅ WebSocket URL ayarlanmış görünüyor."
fi

echo ""
echo "📦 Vercel'e deploy ediliyor..."
echo ""

# Production deploy
vercel --prod

echo ""
echo "🎉 Deploy başarılı!"
echo ""
echo "📝 Sonraki adımlar:"
echo "   1. Vercel URL'nizi tarayıcıda açın"
echo "   2. Console'u açın (F12)"
echo "   3. WebSocket bağlantısını kontrol edin"
echo "   4. Oyuna giriş yapın ve test edin"
echo ""
echo "🔗 Vercel Dashboard: https://vercel.com/dashboard"
