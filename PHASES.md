# Çikolata Kasabası — Geliştirme Fazları

> Bu dosya bir plan taslağı. İstediğin yeri değiştir, sil, ekle.
> **[KARAR]** ile işaretli yerler senin seçimine bırakıldı; yanında benim önerdiğim varsayılan yazıyor.
> Bitirince "başla" de, Faz 1'den sırayla gideyim. Her faz bitince test edilip GitHub'a gönderilir.

---

## Genel kurallar (tüm fazlar)

- Sesler eskisi gibi dosya kullanmadan, tarayıcıda üretilir (WebAudio). **M** tuşu hepsini kapatır.
- Bir odada en fazla 10 kişi kuralı değişmez.
- Hile koruması: hız, atış sıklığı, siper sayısı, güçlendirme gibi her şey sunucuda sınırlanır.
- Her faz sonunda: otomatik testler geçer + tarayıcıda gözle kontrol edilir.
- Mevcut profil, şeker, dükkân ve sezon sıralaması bozulmaz.

---

## Faz 1 — Kar Silahı ❄️🔫

**Fikir:** GMod'daki gravity gun tarzı bir silah. Yerdeki karı çekip namlunun önünde tutuyorsun, bırakınca topu çok hızlı fırlatıyor.
(Not: Steam linkini açmadım, tarif ettiğin davranışa göre yazdım.)

### Nasıl oynanır
1. **1** tuşu = elle atış (şimdiki gibi), **2** tuşu = Kar Silahı. Fare tekerleği ile de değişir.
2. Silah eldeyken yere bak (en fazla **8 m** uzağa) ve **sol tuşu basılı tut**.
3. Yerden bir kar kütlesi kopar. Çekim etkisiyle sallanarak, hafif yaylanarak namluya doğru uçar.
4. Kar, namlunun ucuna **yaklaşık 1,2 m mesafede** havada asılı durur. Durmadan titrer, döner, etrafından kar tozu dökülür.
5. Basılı tuttukça top **şarj olur**: 1,5 saniyede tamamen dolar, büyür ve parlar.
6. **Sol tuşu bırak** → top yüksek hızla fırlar. Ekran hafifçe sarsılır, silah geri teper.

### Sayılar
| Şey | Değer |
|---|---|
| Çekme menzili | 8 m |
| Kar namluya gelme süresi | ~0,4 sn |
| Tam şarj süresi | 1,5 sn |
| Fırlatma hızı | 40 m/s (boş) → 65 m/s (tam şarj) |
| Hasar | Normal top ×1, tam şarj ×1,5 |
| En fazla tutma süresi | 4 sn, sonra kar dağılır ve düşer |
| Silahın kendi bekleme süresi | 0,8 sn |

- **[KARAR]** Kar silahı mermi (kartopu yuvası) harcasın mı?
  Varsayılan: **Hayır.** Karı yerden kendisi çekiyor, ama 0,8 sn bekleme süresi var.
- Buz pistinin, çatıların ve yolların üstünden kar çekilemez, sadece karlı zeminden çekilir.
- **[KARAR]** Elle atış kalsın mı? Varsayılan: **Evet**, iki seçenek olsun.

### Ses ve efekt
- **Çekerken:** Kar çatırtısı + "vınnn" diye yükselen bir çekim sesi.
- **Namludayken:**
  - Arkada alçak bir gerilim uğultusu var. Şarj arttıkça sesi yükselir ve perdesi tizleşir.
  - Kalp atışı gibi hafif bir vuruş duyulur.
  - Kar sıkışma çıtırtıları artar.
- **Görüntü (namludayken):**
  - Ekran kenarları hafifçe kararır.
  - Görüş açısı biraz daralır, yani zoom hissi verir.
  - Namlunun ucunda mavi bir ışık halkası oluşur.
- **Bırakınca:**
  - Sert bir "fump" sesi ve kısa bir rüzgâr ıslığı.
  - Topun arkasında bir kar izi kalır.
- **Diğer oyuncular:** Senin namlunun ucunda asılı duran karı görür ve gerilim sesini uzaktan, kısık olarak duyar. Böylece "biri bana nişan alıyor" hissi oluşur.

### Silahın görünümü
- Kardan ve buzdan yapılmış, hafif şeffaf mavi bir tüfek.
- Namlunun ucunda iki buz çatal var, aralarında ışık parlıyor.
- Karakterin elinde ve sırtında görünür.

### Bitti sayılır
- Karı çekip tutup fırlatabiliyorum. Ses ve görüntü şarja göre artıyor.
- Diğer oyuncular namludaki karı görüyor.
- Sunucu 65 m/s'den hızlı atışı ve bekleme süresinden önceki atışı reddediyor.

---

## Faz 2 — Kardan Siper, Kardan Adam ve Güçlendirmeler 🧱⛄⚡

### Kardan siper
- **Q** tuşuna basılı tut (1 sn) → önüne bir kar duvarı örülür.
- Duvarın ölçüleri 2,5 m eninde ve 1,3 m yüksekliğinde. Çömelmeden arkasına saklanılır.
- Maliyeti **3 kartopu**.
- **6 isabette** yıkılır. Her isabette çatlar ve küçülür.
- **90 sn** sonra kendiliğinden erir.
- Kişi başı aynı anda en fazla **3 siper** olabilir.
- Toplar sipere çarpınca dağılır. Oyuncular siperin içinden geçemez.

### Kardan adam (yem)
- **[KARAR]** Kardan adam ne işe yarasın?
  Varsayılan: **Yem.** Donmuş oyuncu gibi görünür, üstünde senin şapkan olur. Rakip ona ateş ederse topunu boşa harcar.
- **Q tuşuna uzun basınca** (2 sn) kardan adam yapılır. Maliyeti **4 kartopu**, en fazla **1 tane** olabilir, 3 isabette yıkılır.

### Güçlendirmeler
Haritada her **45 sn**'de rastgele bir yerde parlayan bir kutu çıkar. Noel Baba'nın hediyelerinden de %30 ihtimalle çıkar.

| Güçlendirme | Etki | Süre |
|---|---|---|
| 🔴 Dev Kartopu | Toplar 2 kat büyük, ×2 hasar | 3 atış |
| 🔱 Üçlü Atış | Her atışta yelpaze şeklinde 3 top | 10 sn |
| 🔥 Isı Kalkanı | Soğuk ve ilk isabet etki etmez | 8 sn |
| 👟 Hız Botu | %40 daha hızlı koşu, daha yüksek zıplama | 10 sn |
| 🧲 Süper Çekim | Kar silahı anında tam şarj olur | 3 atış |

- Alınan güçlendirme ekranda simge ve geri sayımla görünür.
- Diğer oyuncular etkiyi görür: kalkanın etrafında turuncu bir parıltı, hız botunda kar izi gibi.
- Her güçlendirmenin kendi alma sesi var.

### Bitti sayılır
- Siper ve kardan adam yapılabiliyor, toplar engelleniyor ve yapılar yıkılabiliyor.
- Güçlendirmeler çıkıyor ve çalışıyor.
- Sınırlar (siper sayısı, güçlendirme süreleri) sunucuda kontrol ediliyor.

---

## Faz 3 — Kombo/Seri Bildirimleri ve Kartopu Tekrarı 🔥🎬

### Kombo ve seri bildirimleri (sesli)
Ekranın ortasında büyük, zıplayan yazılar çıkar; her birinin kendine özgü bir sesi var.

| Olay | Yazı | Ses |
|---|---|---|
| Maçın ilk dondurması | **İLK KAR!** | Çan + kısa fanfar |
| 4 sn içinde 2 dondurma | **ÇİFTE!** | Yükselen 2 nota |
| 4 sn içinde 3 dondurma | **ÜÇLEME!** | 3 nota + parıltı |
| Ölmeden 5 dondurma | **KAR FIRTINASI!** | Rüzgâr + davul |
| Ölmeden 10 dondurma | **DURDURULAMAZ!** | Uzun fanfar, herkes duyar |
| Seni donduranı dondurmak | **İNTİKAM!** | Sert akor |
| 25 m'den uzağa isabet | **KESKİN NİŞANCI!** | Islık + ding |
| Tam şarjlı kar silahı isabeti | **BOOM!** | Patlama |

- Büyük seriler (5 ve üstü) tüm odadaki sohbet akışına da düşer.
- Seri bonusu: 5'lik seri +5 🍬, 10'luk seri +15 🍬.
- Bu bildirimleri sunucu belirler, yani istemci uyduramaz.

### Kartopu tekrarı (seni kim dondurdu?)
- Donduğunda 5 saniyelik bekleme sırasında bir tekrar oynar:
  - Seni vuranın son **3 saniyesi**, yarı hızda gösterilir.
  - Kamera, vuranın arkasından topu takip eder.
- Ekranda yazanlar: "**Mehmet** seni **18 m**'den, **kar silahıyla** dondurdu".
- **[KARAR]** Tekrar atlanabilsin mi? Varsayılan: **Evet**, **Space** ile atlanabilir.
- Not: Tekrar kendi ekranındaki kayıttan oluşturulur, sunucuya ek yük getirmez.

### Bitti sayılır
- Seriler doğru sayılıyor, yazılar ve sesler çıkıyor.
- Donunca tekrar oynuyor ve doğru oyuncuyu gösteriyor.

---

## Faz 4 — Sohbet, Emojiler ve Hareketler 💬💃

### Oda içi sohbet
- **Enter** sohbet kutusunu açar. Yaz, Enter ile gönder; Esc ile iptal edilir.
- Mesaj en fazla **80 karakter** olabilir. Kişi başı 3 saniyede en fazla 1 mesaj gönderilebilir.
- Mesajlar sol altta görünür ve 10 sn sonra soluklaşır.
- Konuşan oyuncunun kafasının üstünde 4 sn boyunca bir **konuşma balonu** çıkar.
- Takım modlarında **Enter** sadece takıma, **Shift+Enter** herkese yazar.
- **Hızlı mesajlar:** **Z** "Arkanda!", **X** "Yardım!", **C** "Saldır!" gönderir.
- **[KARAR]** Küfür filtresi olsun mu? Varsayılan: **Basit bir Türkçe kelime listesi**, yasaklı kelimeler `***` olur.

### Emojiler ve hareketler
- **G** basılı tutulunca yuvarlak bir seçim menüsü açılır. Fareyle seçilip bırakılır.

| Hareket | Animasyon | Ses |
|---|---|---|
| 👋 El salla | Kol sallama | "Hey!" tınısı |
| 💃 Dans | Sağa sola zıplayarak dans | Kısa Noel melodisi |
| 😂 Gül | Karın tutarak sallanma | Gülme sesi |
| 🎅 Ho ho ho | Göbek hoplatma | Noel Baba sesi |
| 😇 Kar meleği | Yere yatıp kol-bacak açma, yerde iz kalır | Hışırtı |
| 🫡 Selam | Asker selamı | Trompet notası |

- Hareket yaparken yürüyünce hareket iptal olur.
- Kafanın üstünde 3 sn emoji görünür.
- Bazı hareketler dükkândan açılır (bkz. Faz 7).

### Bitti sayılır
- Sohbet ve balonlar çalışıyor, sınırlar sunucuda kontrol ediliyor.
- 6 hareketin hepsi diğer oyunculara da görünüyor.

---

## Faz 5 — Gece–Gündüz Döngüsü 🌅🌙

- Bir tam gün **20 dakika** sürer. Saati sunucu tutar, yani herkes aynı anı görür.

| Dilim | Süre | Görünüm |
|---|---|---|
| Şafak | 2 dk | Pembe-turuncu gökyüzü, ışıklar sönmeye başlar |
| Gündüz | 7 dk | Açık mavi gökyüzü, güneş, gölgeler kısa ve net |
| Gün batımı | 2 dk | Turuncu-mor gökyüzü, ışıklar tek tek yanar |
| Gece | 9 dk | Şimdiki gibi: kuzey ışıkları, yıldızlar, havai fişekler |

- **Kar fırtınası:** Her gece bir kez, rastgele bir zamanda, 60 sn sürer.
  - Görüş mesafesi düşer ve rüzgâr sesi güçlenir.
  - Kar çapraz yağar ve toplar rüzgârdan biraz sapar.
- Dönme dolap ve şato ışıkları sadece akşam ve gece yanar.
- Havai fişekler sadece gece atılır.
- **[KARAR]** Gecenin oynanışa etkisi olsun mu?
  Varsayılan: **Evet.** Gece soğuk %25 daha hızlı düşer, sıcak içecekler gece daha değerli olur.
- Ekranın üstünde küçük bir güneş/ay simgesi ve kasaba saati görünür.

### Bitti sayılır
- Döngü bütün oyuncularda aynı anda değişiyor.
- Geçişler yumuşak, oyun kasmıyor (gölge ve ışık maliyetine dikkat).

---

## Faz 6 — Yeni Oyun Modları 🏆

Menüde mod seçimi 2'den 5'e çıkar:
1. Herkes Tek
2. Takım 5v5
3. Son Kalan
4. Bayrak Kapma
5. Kale Savunması

Yeni 3 mod **maç** şeklinde oynanır:
- Bir lobi geri sayımı başlar ve en az **4 oyuncu** gerekir.
- Maç bitince sonuç ekranı gelir: kazanan, MVP ve kazanılan şeker gösterilir.
- 15 sn sonra yeni maç başlar.
- **[KARAR]** En az oyuncu sayısı: varsayılan **4**. Test için 2'ye düşürülebilir.

### 6a — Son Kalan (herkes tek, tek can)
- Herkes haritanın kenarına dağılarak başlar.
- Herkesin **tek canı** var. Donan oyuncu kardan adam olarak kalır ve seyirci moduna geçer.
- Bir **kar fırtınası çemberi** her 30 sn'de daralır.
  - Çemberin dışında sıcaklık hızla düşer.
  - Çemberin sınırı haritada ve gökyüzünde beyaz bir duvar olarak görünür.
- Güçlendirmeler sadece çemberin içinde çıkar.
- Son ayakta kalan kazanır: +40 🍬 ve "Son Kardan Adam" rozeti alır.
- Maç süresi en fazla 6 dk. Süre biterse en sıcak oyuncu kazanır.
- Seyirci modundayken diğer oyuncular arasında geçiş yapılabilir.

### 6b — Bayrak Kapma (5v5, "Hediye Çuvalı Kapma")
- Bayrak yerine **hediye çuvalı** var. Kırmızı takımın üssü şato, yeşil takımın üssü atlıkarınca.
- Rakip çuvalı kendi üssüne götürmek **1 sayı** kazandırır.
- **3 sayı** yapan ya da 10 dk sonunda önde olan takım kazanır.
- **Çuvalı taşıyan:**
  - %25 yavaş yürür.
  - Kar silahını kullanamaz, sadece elle atış yapabilir.
  - Haritada herkese görünür.
- Taşıyan donarsa çuval yere düşer.
  - Rakip takım dokunursa çuval geri gider.
  - 15 sn kimse dokunmazsa çuval kendiliğinden geri döner.
- Sesler ve bildirimler: "Çuvalınız çalındı!" alarmı, sayıda tezahürat.
- Kazanan takımdaki herkes +30 🍬 alır.

### 6c — Kale Savunması (5v5, iki tur)
- **Savunanlar** şatoyu, **saldıranlar** şehri tutar.
- Şatonun içinde bir **Noel Yıldızı** var ve **100 can**ı var.
- Maç bir hazırlık ve bir saldırı bölümünden oluşur:
  - **Hazırlık (60 sn):** Savunanlar bedava siper örer, tur başına 8'e kadar. Saldıranlar bu sırada şehirde bekler, üslerinden çıkamaz.
  - **Saldırı (4 dk):** Saldıranlar yıldızı vurarak eritmeye çalışır. Siperler yıldızı korur.
- Yıldız erirse saldıranlar turu kazanır. Süre biterse savunanlar kazanır.
- İkinci turda takımlar yer değiştirir.
- Berabere biterse: yıldızı en hızlı eriten takım kazanır. Kimse eritemediyse en çok hasar veren takım kazanır.
- Yıldız hasar aldıkça çatlar, ışığı titrer ve "kırılan buz" sesi çıkar.

### Bitti sayılır
- Üç mod da baştan sona oynanabiliyor ve sonuç ekranı geliyor.
- Kurallar sunucuda uygulanıyor.
- Her mod için en az bir otomatik test var.

---

## Faz 7 — Yeni Dükkân Eşyaları 🛍️

Dükkâna yeni sekmeler eklenir: **Atkı**, **Pelerin**, **İz**, **Silah Görünümü** ve **Hareketler**.

| Sekme | Eşyalar (fiyat 🍬) |
|---|---|
| 🧣 Atkı | Çizgili (50), Noel desenli (80), Işıklı (150) |
| 🧤 Eldiven | Kırmızı örgü (40), Altın (200) |
| 🦸 Pelerin | Kar pelerini (120), Noel Baba pelerini (180), Kuzey ışığı (400, renk değiştirir) |
| 👣 Ayak izi | Kalp (60), Yıldız (90), Şeker (110), Gökkuşağı (300) |
| 🔫 Kar silahı görünümü | Buz kristali (100), Şeker kamışı (150), Altın (250), Kuzey ışığı (450) |
| 💃 Hareket | Kar meleği (70), Dans (90), Selam (50) |

- El salla, Gül ve Ho ho ho hareketleri ücretsiz ve herkeste açık olur.
- Eşyalar karakterin üstünde görünür; pelerin rüzgârda dalgalanır.
- **[KARAR]** Fiyatlar uygun mu? Sezonun 5 hafta sürdüğünü düşünerek ayarlandı. Şu an bir oyuncu ortalama 1 saatte ~150 🍬 kazanıyor (tahmini).

### Bitti sayılır
- Tüm eşyalar satın alınabiliyor, giyilebiliyor ve diğer oyunculara görünüyor.

---

## Sıra ve tahmini büyüklük

| Faz | İçerik | Büyüklük |
|---|---|---|
| 1 | Kar Silahı | Orta |
| 2 | Siper, kardan adam, güçlendirmeler | Orta |
| 3 | Kombo/seri, tekrar | Orta |
| 4 | Sohbet, emoji, hareketler | Küçük-orta |
| 5 | Gece–gündüz, fırtına | Küçük-orta |
| 6 | 3 yeni mod (maç sistemi dahil) | **Büyük** |
| 7 | Dükkân eşyaları | Küçük |

**Not:** Siperler Faz 6'daki Kale Savunması için gerekli, bu yüzden Faz 2'nin Faz 6'dan önce yapılması lazım. Diğer fazların sırası değiştirilebilir.

---

## Teknik notlar (kısa)

- **[KARAR]** `public/index.html` şu an ~1800 satır ve bu fazlarla 4000'i geçer.
  Varsayılan: Faz 1'den önce tarayıcı kodunu birkaç dosyaya bölmek (dünya, ses, oyuncu, arayüz). Derleme aracı eklenmez.
- Kar silahının hızlı toplarında isabet hâlâ atan oyuncunun bilgisayarında hesaplanır, sunucu sadece mantıklı olup olmadığını kontrol eder (şimdiki sistem).
- Siperler ve yıldız canı sunucuda tutulur.
- Gece–gündüz ve fırtına saati sunucu saatinden hesaplanır, ek mesaj trafiği getirmez.
