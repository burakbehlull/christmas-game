# Çikolata Kasabası - Backend

WebSocket tabanlı multiplayer oyun sunucusu.

## Kurulum

```bash
npm install
```

## Çalıştırma

```bash
# Development
npm start

# Production (PM2 ile)
pm2 start server.js --name kasaba-backend
```

## Environment Variables

`.env` dosyası oluşturun (`.env.example` dosyasını kopyalayın):

```bash
cp .env.example .env
```

## Port

Varsayılan port: `3000`

Değiştirmek için:
```bash
PORT=8080 npm start
```

## Database

SQLite database `data/kasaba.db` konumunda saklanır.

### Backup

```bash
cp data/kasaba.db data/kasaba-backup-$(date +%Y%m%d).db
```

## Health Check

```bash
curl http://localhost:3000/health
```

## Logs

```bash
# PM2 ile çalışıyorsa
pm2 logs kasaba-backend

# Real-time logs
pm2 logs kasaba-backend --lines 100
```
