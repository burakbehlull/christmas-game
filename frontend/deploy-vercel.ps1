# Çikolata Kasabası - Vercel Quick Deploy Script
# Kullanım: .\deploy-vercel.ps1

Write-Host "🚀 Vercel Deployment Başlıyor..." -ForegroundColor Cyan
Write-Host ""

# Vercel CLI kurulu mu kontrol et
$vercelInstalled = Get-Command vercel -ErrorAction SilentlyContinue

if (-not $vercelInstalled) {
    Write-Host "⚠️  Vercel CLI bulunamadı. Kuruluyor..." -ForegroundColor Yellow
    npm install -g vercel
    if ($LASTEXITCODE -ne 0) {
        Write-Host "❌ Vercel CLI kurulumu başarısız!" -ForegroundColor Red
        exit 1
    }
    Write-Host "✅ Vercel CLI kuruldu!" -ForegroundColor Green
    Write-Host ""
}

# index.html'de WS_URL kontrolü
Write-Host "🔍 WebSocket URL kontrol ediliyor..." -ForegroundColor Cyan
$indexContent = Get-Content "index.html" -Raw

if ($indexContent -match 'const WS_URL = .*location\.host') {
    Write-Host "⚠️  UYARI: WebSocket URL hala auto-detect modunda!" -ForegroundColor Yellow
    Write-Host "   index.html dosyasında 'const WS_URL' satırını VPS IP'niz ile değiştirin." -ForegroundColor Yellow
    Write-Host ""
    
    $continue = Read-Host "Devam etmek istiyor musunuz? (y/n)"
    if ($continue -ne 'y') {
        Write-Host "❌ Deploy iptal edildi." -ForegroundColor Red
        exit 0
    }
} else {
    Write-Host "✅ WebSocket URL ayarlanmış görünüyor." -ForegroundColor Green
}

Write-Host ""
Write-Host "📦 Vercel'e deploy ediliyor..." -ForegroundColor Cyan
Write-Host ""

# Production deploy
vercel --prod

if ($LASTEXITCODE -eq 0) {
    Write-Host ""
    Write-Host "🎉 Deploy başarılı!" -ForegroundColor Green
    Write-Host ""
    Write-Host "📝 Sonraki adımlar:" -ForegroundColor Cyan
    Write-Host "   1. Vercel URL'nizi tarayıcıda açın" -ForegroundColor Gray
    Write-Host "   2. Console'u açın (F12)" -ForegroundColor Gray
    Write-Host "   3. WebSocket bağlantısını kontrol edin" -ForegroundColor Gray
    Write-Host "   4. Oyuna giriş yapın ve test edin" -ForegroundColor Gray
    Write-Host ""
    Write-Host "🔗 Vercel Dashboard: https://vercel.com/dashboard" -ForegroundColor Gray
} else {
    Write-Host ""
    Write-Host "❌ Deploy başarısız!" -ForegroundColor Red
    Write-Host "   Hata loglarını kontrol edin." -ForegroundColor Gray
    exit 1
}
