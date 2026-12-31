# Çikolata Kasabası - VPS Deployment Script (PowerShell)
# Kullanım: .\deploy-to-vps.ps1 kullanici@vps-ip

param(
    [Parameter(Mandatory=$true)]
    [string]$VpsHost
)

$VpsPath = "/home/kasaba-backend"

Write-Host "🚀 Backend dosyaları VPS'e yükleniyor..." -ForegroundColor Cyan

# SCP ile dosyaları kopyala
Write-Host "📦 Dosyalar kopyalanıyor..."
scp -r backend/* "${VpsHost}:${VpsPath}/"

if ($LASTEXITCODE -eq 0) {
    Write-Host "✅ Dosyalar yüklendi!" -ForegroundColor Green
} else {
    Write-Host "❌ Dosya yükleme hatası!" -ForegroundColor Red
    exit 1
}

Write-Host ""
Write-Host "📦 VPS'te npm install çalıştırılıyor..." -ForegroundColor Cyan

# VPS'te npm install
ssh $VpsHost "cd $VpsPath && npm install"

if ($LASTEXITCODE -eq 0) {
    Write-Host "✅ Bağımlılıklar kuruldu!" -ForegroundColor Green
} else {
    Write-Host "❌ npm install hatası!" -ForegroundColor Red
    exit 1
}

Write-Host ""
Write-Host "🔄 PM2 ile backend yeniden başlatılıyor..." -ForegroundColor Cyan

# PM2 ile restart
ssh $VpsHost "cd $VpsPath && (pm2 restart kasaba-backend || pm2 start server.js --name kasaba-backend)"

if ($LASTEXITCODE -eq 0) {
    Write-Host "✅ Backend başarıyla deploy edildi!" -ForegroundColor Green
} else {
    Write-Host "⚠️ PM2 komutu tamamlandı (ilk kez çalıştırılıyor olabilir)" -ForegroundColor Yellow
}

Write-Host ""
Write-Host "📊 Durum kontrolü:" -ForegroundColor Cyan
ssh $VpsHost "pm2 status kasaba-backend"

Write-Host ""
Write-Host "🎉 Deploy tamamlandı!" -ForegroundColor Green
Write-Host "📝 Logları görmek için: ssh $VpsHost 'pm2 logs kasaba-backend'" -ForegroundColor Gray
