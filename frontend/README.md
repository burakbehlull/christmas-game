# Çikolata Kasabası - Frontend

Vercel'e deploy edilecek static frontend.

## 🚀 Hızlı Deploy

### CLI ile (5 dakika)

```bash
# Frontend klasöründe
npm install -g vercel
vercel login
vercel --prod
```

### GitHub ile (10 dakika)

1. GitHub'a push edin
2. [vercel.com/new](https://vercel.com/new) → Repo seçin
3. **Root Directory: `frontend`** ⚠️
4. Deploy'a tıklayın

**📖 Detaylı rehber: `VERCEL_SETUP.md`**

---

## ⚙️ Önemli: WebSocket URL Ayarı

Deploy'dan önce `index.html` dosyasında backend URL'ini ayarlayın!

**Dosyada şu satırı bulun (yaklaşık 1992. satır):**

```javascript
// ============= BACKEND WEBSOCKET URL =============
const WS_URL = `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}`;
```

**VPS IP'iniz ile değiştirin:**

```javascript
// Development (local backend)
const WS_URL = 'ws://localhost:3000';

// Production (VPS IP - SSL olmadan)
const WS_URL = 'ws://123.45.67.89:3000';

// Production (Domain + SSL - ÖNERİLEN)
const WS_URL = 'wss://backend.yourdomain.com';
```

---

## 🧪 Yerel Test

```bash
# Python ile (Python 3)
python -m http.server 8000

# Node.js ile
npx http-server -p 8000
```

Tarayıcıda: `http://localhost:8000`

**Not:** Backend'in de çalıştığından emin olun!

---

## 📁 Dosya Yapısı

```
frontend/
├── index.html          # Ana oyun sayfası (THREE.js)
├── shared.js           # Oyun mantığı (backend ile paylaşılan)
├── vercel.json         # Vercel konfigürasyonu
├── package.json        # NPM metadata
├── .vercelignore       # Deploy edilmeyecek dosyalar
├── .env.example        # Environment variables şablonu
├── VERCEL_SETUP.md     # Detaylı deployment rehberi
└── README.md           # Bu dosya
```

---

## 🌐 Vercel Ayarları

### vercel.json özellikleri:

- ✅ **CORS headers**: WebSocket bağlantısı için
- ✅ **Cache-Control**: Performans optimizasyonu
- ✅ **Security headers**: XSS, Clickjacking koruması
- ✅ **Clean URLs**: `/index.html` yerine `/`
- ✅ **Rewrites**: SPA routing desteği

### Build Ayarları:

- **Framework:** Other (static site)
- **Build Command:** (yok)
- **Output Directory:** `.` (mevcut klasör)
- **Install Command:** (yok)

---

## 🔧 Environment Variables (Opsiyonel)

Vercel Dashboard'da environment variable ekleyebilirsiniz:

```
Key: WS_URL
Value: wss://backend.yourdomain.com
```

Sonra `index.html`'de:

```javascript
const WS_URL = window.WS_URL || 'ws://localhost:3000';
```

---

## ✅ Deploy Checklist

Deploy öncesi:

- [ ] Backend VPS'te çalışıyor (`curl http://VPS_IP:3000/health`)
- [ ] `index.html`'de `WS_URL` ayarlandı
- [ ] Backend portu (3000) firewall'da açık
- [ ] (Opsiyonel) SSL sertifikası kuruldu
- [ ] (Opsiyonel) Domain DNS ayarları yapıldı

Deploy sonrası:

- [ ] Vercel URL açılıyor
- [ ] Console'da WebSocket bağlantı hatası yok
- [ ] Oyuna giriş yapılabiliyor
- [ ] Kartopu atma çalışıyor

---

## 🆘 Sorun Giderme

### "WebSocket connection failed"

```bash
# Backend çalışıyor mu?
curl http://YOUR_VPS_IP:3000/health

# Port açık mı?
telnet YOUR_VPS_IP 3000
```

### "Mixed Content" (HTTPS + WS)

SSL zorunlu! `wss://` kullanın veya backend'e SSL kurun.

### "404 Not Found" (Vercel)

Vercel dashboard → Settings → General → Root Directory: `frontend`

---

## 📚 Daha Fazla Bilgi

- **Detaylı deployment:** `VERCEL_SETUP.md`
- **Backend deployment:** `../backend/README.md`
- **Genel deployment:** `../DEPLOYMENT.md`

---

**Hazır! Vercel'e deploy etmeye başlayabilirsiniz! 🚀**
