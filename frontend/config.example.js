// WebSocket Backend Konfigürasyonu
// Bu dosyayı kopyalayıp 'config.js' olarak kaydedin ve index.html'de import edin

// Development (local backend)
// export const WS_URL = 'ws://localhost:3000';

// Production (VPS IP - SSL olmadan)
// export const WS_URL = 'ws://YOUR_VPS_IP:3000';

// Production (Domain + SSL - ÖNERİLEN)
// export const WS_URL = 'wss://backend.yourdomain.com';

// Auto-detect (varsayılan - aynı host'ta çalışıyorsa)
export const WS_URL = `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}`;
