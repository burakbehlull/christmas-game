# 🚀 Deployment Rehberi

Proje artık **backend** ve **frontend** olarak ikiye ayrıldı.

## 📁 Yeni Dosya Yapısı

```
Christmas-game/
├── backend/              # VPS'e deploy edilecek
│   ├── server.js        # WebSocket sunucusu
│   ├── shared.js        # Ortak kod
│   ├── data/            # SQLite veritabanı
│   ├── package.json
│   ├── .env.example
│   └── README.md
│
├── frontend/            # Vercel'e deploy edilecek
│   ├── index.html      # Ana sayfa
│   ├── shared.js       # Ortak kod (kopyası)
│   ├── vercel.json     # Vercel config
│   ├── config.example.js
│   └── README.md
│
├── deploy-to-vps.sh    # VPS deployment script (Linux/Mac)
├── deploy-to-vps.ps1   # VPS deployment script (Windows)
└── DEPLOYMENT.md       # Bu dosya
```

---

## 🎯 1. Backend (VPS) Deployment

### Otomatik Deploy (Önerilen)

**Linux/Mac:**
```bash
chmod +x deploy-to-vps.sh
./deploy-to-vps.sh kullanici@vps-ip
```

**Windows PowerShell:**
```powershell
.\deploy-to-vps.ps1 kullanici@vps-ip
```

### Manuel Deploy

```bash
# 1. Backend dosyalarını VPS'e kopyala
scp -r backend/* kullanici@vps-ip:/home/kasaba-backend/

# 2. VPS'e bağlan
ssh kullanici@vps-ip

# 3. Klasöre git
cd /home/kasaba-backend

# 4. Bağımlılıkları kur
npm install

# 5. PM2 ile başlat
pm2 start server.js --name kasaba-backend
pm2 save
pm2 startup
```

### Environment Variables

```bash
# VPS'te .env dosyası oluştur
cd /home/kasaba-backend
nano .env
```

`.env` içeriği:
```env
NODE_ENV=production
PORT=3000
DB_PATH=./data/kasaba.db
```

### Health Check

```bash
# VPS'te
curl http://localhost:3000/health
```

---

## ☁️ 2. Frontend (Vercel) Deployment

### Önce: WebSocket URL'ini Ayarla

**frontend/index.html** dosyasını düzenleyin:

```javascript
// Bu satırı bulun (yaklaşık 1992. satır):
const WS_URL = `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}`;

// VPS IP'niz veya domain'iniz ile değiştirin:

// VPS IP kullanıyorsanız:
const WS_URL = 'ws://123.45.67.89:3000';

// Domain + SSL kullanıyorsanız (önerilen):
const WS_URL = 'wss://backend.yourdomain.com';
```

### Vercel CLI ile Deploy

```bash
# 1. Vercel CLI'yi kur (ilk kez)
npm install -g vercel

# 2. Frontend klasörüne git
cd frontend

# 3. Login
vercel login

# 4. Deploy
vercel

# 5. Production'a deploy
vercel --prod
```

### GitHub ile Otomatik Deploy

1. Frontend klasörünü GitHub'a push edin
2. [vercel.com](https://vercel.com)'a gidin
3. "New Project" → GitHub repo'nuzu seçin
4. **Root Directory: `frontend`** seçin ⚠️
5. Deploy'a tıklayın

---

## 🔐 3. SSL ve Domain (Opsiyonel ama Önerilen)

### Nginx Reverse Proxy

**VPS'te:**

```bash
# Nginx kur
sudo apt install nginx

# Config oluştur
sudo nano /etc/nginx/sites-available/kasaba
```

**nginx config:**
```nginx
server {
    listen 80;
    server_name backend.yourdomain.com;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        
        # WebSocket timeout
        proxy_connect_timeout 7d;
        proxy_send_timeout 7d;
        proxy_read_timeout 7d;
    }
}
```

```bash
# Aktif et
sudo ln -s /etc/nginx/sites-available/kasaba /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl restart nginx
```

### SSL Sertifikası (Let's Encrypt)

```bash
sudo apt install certbot python3-certbot-nginx
sudo certbot --nginx -d backend.yourdomain.com
```

### Domain DNS Ayarları

Domain sağlayıcınızda:

```
Tip: A
Name: backend
Value: VPS_IP_ADRESI
TTL: 300
```

---

## 🧪 Test

### Backend Testi

```bash
# VPS'te
curl http://localhost:3000/health
# Beklenen: "ok"

# WebSocket test
curl -i -N -H "Connection: Upgrade" -H "Upgrade: websocket" http://localhost:3000
```

### Frontend Testi

1. Vercel URL'nizi açın: `https://your-project.vercel.app`
2. Console'u açın (F12)
3. WebSocket bağlantısını kontrol edin
4. Oyuna giriş yapın

---

## 📊 Monitoring

### PM2 Logs

```bash
# Real-time logs
ssh kullanici@vps-ip "pm2 logs kasaba-backend"

# Son 100 satır
ssh kullanici@vps-ip "pm2 logs kasaba-backend --lines 100"

# Status
ssh kullanici@vps-ip "pm2 status"
```

### Restart

```bash
# Backend restart
ssh kullanici@vps-ip "pm2 restart kasaba-backend"

# Frontend yeniden deploy
cd frontend
vercel --prod
```

---

## 🔄 Güncelleme Workflow'u

### Backend Güncellemesi

```bash
# Otomatik
./deploy-to-vps.sh kullanici@vps-ip

# VEYA manuel
scp -r backend/* kullanici@vps-ip:/home/kasaba-backend/
ssh kullanici@vps-ip "cd /home/kasaba-backend && pm2 restart kasaba-backend"
```

### Frontend Güncellemesi

```bash
cd frontend
# index.html'i düzenleyin
vercel --prod
```

---

## ⚠️ Önemli Notlar

1. **WebSocket URL**: Frontend'de mutlaka backend URL'ini doğru ayarlayın
2. **CORS**: SSL kullanıyorsanız `wss://` kullanın, yoksa `ws://`
3. **Port**: Backend varsayılan 3000, firewall'da açık olmalı
4. **Database**: SQLite `data/kasaba.db` - düzenli backup alın
5. **Environment**: Production'da `NODE_ENV=production` kullanın

---

## 🆘 Sorun Giderme

### "WebSocket connection failed"

```bash
# Backend çalışıyor mu?
ssh kullanici@vps-ip "pm2 status kasaba-backend"

# Port açık mı?
ssh kullanici@vps-ip "sudo netstat -tlnp | grep 3000"

# Firewall kontrolü
ssh kullanici@vps-ip "sudo ufw status"
```

### "Cannot GET /"

- Frontend'de `vercel.json` var mı kontrol edin
- Vercel dashboard'da build loglarına bakın

### CORS Hatası

- Backend'de CORS headers ekleyin
- SSL kullanıyorsanız `wss://` kullandığınızdan emin olun

---

## 📞 Yardım

- Backend README: `backend/README.md`
- Frontend README: `frontend/README.md`
- Ana Proje README: `README.md`
