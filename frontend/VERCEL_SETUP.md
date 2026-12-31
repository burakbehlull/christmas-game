# 🚀 Vercel Deployment Rehberi

## 🎯 Hızlı Başlangıç

### Yöntem 1: Vercel CLI (Önerilen)

```bash
# 1. Vercel CLI'yi kur (ilk kez)
npm install -g vercel

# 2. Frontend klasörüne git
cd frontend

# 3. Vercel'e login ol
vercel login

# 4. İlk deploy (preview)
vercel

# 5. Production'a deploy
vercel --prod
```

### Yöntem 2: GitHub ile Otomatik Deploy

1. **Frontend klasörünü GitHub'a push edin**
   ```bash
   git add frontend/
   git commit -m "Add frontend for Vercel"
   git push origin main
   ```

2. **Vercel Dashboard'a gidin**
   - [vercel.com/new](https://vercel.com/new)
   - GitHub ile giriş yapın

3. **Projeyi import edin**
   - Repository'nizi seçin
   - **Root Directory: `frontend`** ⚠️ (Çok önemli!)
   - Framework Preset: `Other` (veya boş bırakın)

4. **Environment Variables ekleyin**
   - `WS_URL` = `wss://backend.yourdomain.com` (veya VPS IP'niz)

5. **Deploy'a tıklayın**

---

## ⚙️ Environment Variables Ayarlama

### Vercel Dashboard'da:

1. Project Settings → Environment Variables
2. Şu değişkeni ekleyin:

```
Key: WS_URL
Value: wss://backend.yourdomain.com
```

**VEYA VPS IP kullanıyorsanız:**
```
Key: WS_URL
Value: ws://123.45.67.89:3000
```

### Local Test için:

```bash
# .env.local dosyası oluştur
echo "WS_URL=ws://localhost:3000" > .env.local
```

---

## 📝 index.html'de WebSocket URL Ayarlama

**ÖNEMLİ:** Deploy'dan önce `index.html`'de WebSocket URL'ini ayarlayın!

Dosyada şu satırı bulun (yaklaşık 1992. satır):

```javascript
// ============= BACKEND WEBSOCKET URL =============
const WS_URL = `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}`;
```

**Değiştirin:**

```javascript
// Production (VPS IP)
const WS_URL = 'ws://YOUR_VPS_IP:3000';

// VEYA Domain + SSL (önerilen)
const WS_URL = 'wss://backend.yourdomain.com';
```

---

## 🔧 Vercel Ayarları

### vercel.json Özeti:

- ✅ CORS headers eklendi
- ✅ Cache-Control optimize edildi
- ✅ Security headers eklendi
- ✅ Clean URLs aktif
- ✅ Trailing slash devre dışı

### Build Settings:

- **Framework Preset:** Other
- **Build Command:** (boş)
- **Output Directory:** `.` (default)
- **Install Command:** (boş - static site)

---

## 🧪 Test

### Local Test:

```bash
cd frontend

# Python 3 ile
python -m http.server 8000

# Node.js ile
npx http-server -p 8000

# Tarayıcıda aç
# http://localhost:8000
```

### Production Test:

1. Vercel URL'nizi açın: `https://your-project.vercel.app`
2. Console'u açın (F12)
3. WebSocket bağlantısını kontrol edin
4. Network tab'da errors olup olmadığını kontrol edin

**Başarılı bağlantı:**
```
WebSocket connection to 'wss://backend.yourdomain.com' opened
> joined message received
```

**Başarısız bağlantı:**
```
WebSocket connection to 'wss://...' failed
❌ Backend çalışmıyor veya URL yanlış
```

---

## 🔄 Güncelleme

### CLI ile:

```bash
cd frontend
# Dosyalarınızı düzenleyin
vercel --prod
```

### GitHub ile:

```bash
git add frontend/
git commit -m "Update frontend"
git push origin main
# Vercel otomatik deploy eder
```

---

## 🌐 Custom Domain

### Domain Ekleme:

1. Vercel Dashboard → Project Settings → Domains
2. "Add Domain" tıklayın
3. Domain'inizi girin: `game.yourdomain.com`
4. DNS ayarlarını yapın (Vercel size gösterir)

**DNS Kayıtları:**
```
Type: CNAME
Name: game
Value: cname.vercel-dns.com
```

---

## ⚠️ Yaygın Hatalar ve Çözümleri

### "WebSocket connection failed"

**Sebep:** Backend URL'i yanlış veya backend çalışmıyor

**Çözüm:**
1. Backend'in çalıştığını kontrol edin:
   ```bash
   curl http://YOUR_VPS_IP:3000/health
   ```
2. `index.html`'deki `WS_URL` değişkenini kontrol edin
3. SSL kullanıyorsanız `wss://` kullandığınızdan emin olun

### "Mixed Content" Hatası

**Sebep:** HTTPS sitede WS (güvensiz) kullanıyorsunuz

**Çözüm:**
- Backend'de SSL kurun (Nginx + Let's Encrypt)
- `ws://` yerine `wss://` kullanın

### "404 Not Found"

**Sebep:** Vercel root directory yanlış ayarlanmış

**Çözüm:**
1. Vercel Dashboard → Project Settings → General
2. Root Directory: `frontend` olarak ayarlayın
3. Redeploy edin

### "CORS Error"

**Sebep:** Backend CORS headers göndermedi

**Çözüm:**
Backend'de WebSocket handshake'e header ekleyin (zaten `vercel.json`'da var)

---

## 📊 Vercel Dashboard Özellikleri

### Deployments:
- Her commit otomatik deploy olur
- Preview URL'ler oluşturulur
- Rollback yapabilirsiniz

### Analytics:
- Ziyaretçi sayısı
- Sayfa yükleme süreleri
- En çok ziyaret edilen sayfalar

### Logs:
- Build logları
- Runtime logları
- Error tracking

---

## 💡 İpuçları

1. **Domain kullanın:** IP yerine domain kullanmak daha profesyonel
2. **SSL kurun:** `wss://` modern tarayıcılar için şart
3. **Environment Variables:** Farklı ortamlar için farklı backend URL'leri
4. **Git branch'ler:** `main` = production, `dev` = preview
5. **Preview deployments:** Her PR otomatik preview URL alır

---

## 📞 Yardım

- Vercel Documentation: https://vercel.com/docs
- Vercel Support: https://vercel.com/support
- Bu projenin DEPLOYMENT.md dosyası

---

## ✅ Checklist

Deploy öncesi kontrol listesi:

- [ ] `index.html`'de WebSocket URL ayarlandı
- [ ] Backend VPS'te çalışıyor
- [ ] Backend portu (3000) açık
- [ ] (Opsiyonel) SSL sertifikası kuruldu
- [ ] (Opsiyonel) Domain DNS ayarları yapıldı
- [ ] Vercel'e login olundu
- [ ] Root directory `frontend` olarak ayarlandı
- [ ] Deploy tamamlandı
- [ ] Test edildi ve çalışıyor

**Hepsi tamam mı? Deploy'a hazırsınız! 🚀**
