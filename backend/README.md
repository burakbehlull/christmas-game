# Çikolata Kasabası - Backend

WebSocket tabanlı multiplayer oyun sunucusu.

## 🚀 Render.com'a Deploy (Önerilen)

Render.com VPS'ten çok daha kolay ve ücretsiz plan var!

### Hızlı Deploy:

1. **GitHub'a push et:**
   ```bash
   git add backend/
   git commit -m "Add backend"
   git push origin main
   ```

2. **Render.com'da service oluştur:**
   - [render.com](https://render.com) → Sign Up
   - New + → Web Service
   - Repo'nuzu seç
   - **Root Directory: `backend`** ⚠️
   - **Disk ekle:** `/opt/render/project/data` (SQLite için)

3. **Deploy URL'ini al:**
   ```
   https://cikolata-kasabasi-backend.onrender.com
   ```

**📖 Detaylı rehber: `RENDER_DEPLOY.md`**

---

## 🖥️ VPS'e Deploy (Alternatif)

Eğer kendi VPS'iniz varsa:

```bash
# Otomatik (Windows)
.\deploy-to-vps.ps1 kullanici@vps-ip

# Manuel
scp -r backend/* kullanici@vps-ip:/home/kasaba-backend/
ssh kullanici@vps-ip
cd /home/kasaba-backend
npm install
pm2 start server.js --name kasaba-backend
```

**📖 Detaylı rehber: `../DEPLOYMENT.md`**

---

## 🧪 Yerel Test

```bash
npm install
npm start
```

**Health Check:**
```bash
curl http://localhost:3000/health
# Beklenen: "ok"
```

---

## 📁 Dosya Yapısı

```
backend/
├── server.js           # WebSocket sunucusu
├── shared.js           # Oyun mantığı (frontend ile ortak)
├── data/               # SQLite database
│   └── kasaba.db
├── package.json
├── render.yaml         # Render.com otomatik config
├── .env.example        # Environment variables şablonu
├── RENDER_DEPLOY.md    # Render.com rehberi
└── README.md           # Bu dosya
```

---

## ⚙️ Environment Variables

```bash
# .env dosyası oluştur
cp .env.example .env
```

**Render.com için:**
```env
NODE_ENV=production
PORT=10000
DB_PATH=/opt/render/project/data/kasaba.db
```

**Local/VPS için:**
```env
NODE_ENV=development
PORT=3000
DB_PATH=./data/kasaba.db
```

---

## 🗄️ Database

SQLite database `data/kasaba.db` konumunda saklanır.

### Render.com'da Persistent Disk:

⚠️ **Önemli:** Disk eklemezseniz her deploy'da database sıfırlanır!

**Dashboard → Settings → Disks:**
```
Name: kasaba-data
Mount Path: /opt/render/project/data
Size: 1 GB
```

### Backup:

```bash
# Local
cp data/kasaba.db data/kasaba-backup-$(date +%Y%m%d).db

# Render.com'dan download
render disk download kasaba-data kasaba.db
```

---

## 🔧 Oyun Ayarları

Environment variables ile oyun parametrelerini değiştirebilirsin:

```env
SLEIGH_FIRST_MS=15000      # İlk Noel Baba uçuşu (15 saniye)
DAY_MS=1200000             # Gün-gece döngüsü (20 dakika)
POWER_EVERY_MS=45000       # Power-up spawn süresi (45 saniye)
MATCH_MIN=4                # Match başlamak için min oyuncu
LOBBY_MS=10000             # Lobby süresi (10 saniye)
```

---

## 📊 Monitoring

### Render.com:

- **Dashboard → Logs**: Real-time logs
- **Dashboard → Metrics**: CPU, RAM, network

### Local:

```bash
# PM2 ile (VPS)
pm2 logs kasaba-backend
pm2 monit
```

---

## 🆘 Sorun Giderme

### "WebSocket connection failed"

```bash
# Health check
curl https://your-backend.onrender.com/health

# Logs
# Render.com → Dashboard → Logs
```

### "Database locked"

SQLite connection limiti. Render.com'da nadiren olur (512 MB RAM).

### "Service Unavailable" (Render.com)

Sleep mode'dan uyanıyor (ilk 30 saniye). UptimeRobot ile önle.

---

## 💰 Maliyet

- **Render.com Free Plan:** $0/ay (750 saat/ay)
- **Render.com Starter:** $7/ay (sleep mode yok)
- **VPS:** ~$5-10/ay (DigitalOcean, Hetzner, vs.)

**Önerilen:** Render.com Free Plan ile başla!

---

## 🔗 Linkler

- **Render.com Deploy:** `RENDER_DEPLOY.md`
- **VPS Deploy:** `../DEPLOYMENT.md`
- **Frontend:** `../frontend/README.md`

**Render.com'a deploy etmeye hazır! 🚀**
