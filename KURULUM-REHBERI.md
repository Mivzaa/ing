# 📱 Akıllı İngilizce (PWA + iPhone Widget) — Sıfırdan Kurulum Rehberi

Hiç kod veya komut satırı kullanmadan, **Windows bilgisayardan tamamen ücretsiz** şekilde yayınlayıp iPhone'una kurman için tüm adımlar aşağıda en sade haliyle anlatılmıştır.

---

## ADIM 1: Windows'ta Ücretsiz Yayınlama (GitHub Pages — 3 Dakika)

Uygulamanın iPhone'a kurulabilmesi için internette ücretsiz bir adresi olması gerekir. GitHub Pages bunu ücretsiz ve reklamsız sağlar:

1. [github.com](https://github.com) adresine gir ve ücretsiz üye ol (hesabın varsa giriş yap).
2. Sağ üstteki **+** (Artı) işaretine tıkla ve **New repository** seçeneğine bas.
3. Gelen ekranda:
   - **Repository name** kutusuna `ing` yaz.
   - Altındaki **Public** (Herkese Açık) seçeneğinin işaretli olduğundan emin ol.
   - En alttaki yeşil **Create repository** butonuna bas.
4. Açılan sayfada küçük mavi yazı olan **uploading an existing file** linkine tıkla.
5. Masaüstündeki `ing` klasörünü aç. İçindeki **tüm dosya ve klasörleri** (`index.html`, `style.css`, `app.js`, `manifest.json`, `sw.js`, `scriptable-widget.js`, `data` klasörü, `icons` klasörü) fareyle seçip GitHub'daki kutunun içine **sürükle ve bırak**.
   - *(Önemli: Dıştaki `ing` klasörünün kendisini değil, **içindekileri** sürükle ki `index.html` en üstte dursun.)*
6. Yükleme barları bitince sayfanın en altındaki yeşil **Commit changes** butonuna bas.
7. Şimdi üst menüden **Settings** (Ayarlar ⚙️) sekmesine tıkla → Sol menüden **Pages** seçeneğine tıkla.
8. **Branch** kısmında yazan `None` kutusuna tıklayıp **`main`** seç ve yanındaki **Save** butonuna bas.
9. **1-2 dakika bekle** ve sayfayı yenile. En üstte sitenin adresi belirecek:
   `https://KULLANICI_ADIN.github.io/ing/`

🎉 **Tebrikler! Uygulaman artık internette yayında.**

---

## ADIM 2: iPhone'a Uygulama Olarak Kurma (Çevrimdışı Çalışır)

1. iPhone'unda mutlaka **Safari** tarayıcısını aç ve az önce aldığın `https://KULLANICI_ADIN.github.io/ing/` adresine gir.
2. Ekranın en alt ortasındaki **Paylaş** simgesine (içinden yukarı ok çıkan kare ⬆️) dokun.
3. Açılan menüyü biraz aşağı kaydır ve **Ana Ekrana Ekle** (*Add to Home Screen*) seçeneğine dokun.
4. Sağ üstten **Ekle** (*Add*) de.

Artık iPhone ana ekranında gerçek bir uygulama ikonu oluştu! Bir kez açtıktan sonra tüm 985 içerik telefonuna kaydedilir; **uçak modunda veya internetsiz ortamda bile** sorunsuz çalışır.

---

## ADIM 3: Kilit Ekranı ve Ana Ekran Widget'ını Ekleme (Scriptable)

1. iPhone'da **App Store**'u aç ve ücretsiz **Scriptable** uygulamasını indir.
2. Ana ekranına kurduğun **Akıllı İngilizce** uygulamasını aç → Sağ üstteki **4 küçük kare (Widget)** ikonuna dokun → **"📋 Hazır Widget Kodunu Kopyala"** butonuna bas.
   - *(Bu buton senin GitHub adresini ve seçtiğin dakika ayarını koda otomatik yazar, elle hiçbir şey düzenlemene gerek kalmaz!)*
3. İndirdiğin **Scriptable** uygulamasını aç:
   - Sağ üstteki **+** (Artı) tuşuna bas.
   - Boş ekrana bir kez dokunup **Yapıştır (Paste)** de.
   - Üstteki `Untitled Script` yazısına dokunup adını **İngilizce** yap ve sol üstten **Done** tuşuna bas.

### A) Ana Ekrana Widget Koymak İçin:
1. iPhone Ana Ekranında boş bir yere basılı tut → Sol üstten **Düzenle** (*Edit*) → **Araç Takımı Ekle** (*Add Widget*) de.
2. Listeden **Scriptable**'ı bul, istediğin boyutu (Küçük / Orta / Büyük) seçip **Araç Takımı Ekle**'ye bas.
3. Ekrana gelen kutunun üstüne bir kez dokun (düzenleme açıkken):
   - **Script:** `İngilizce` seç.
   - **When Interacting:** `Open URL` olarak bırak.
4. Boşluğa dokunup çık. Kelimen hemen görünecek! Üstüne tıkladığında doğrudan uygulamadaki o kelime kartı açılır.

### B) Kilit Ekranına Widget Koymak İçin:
1. iPhone Kilit Ekranına basılı tut → **Özelleştir** (*Customize*) → **Kilit Ekranı**'nı seç.
2. Saatin altındaki **Araç Takımı Ekle** kutusuna dokun → Listeden **Scriptable**'ı seç → **Dikdörtgen** kutuyu ekle.
3. Eklediğin küçük kutunun üstüne bir kez dokun ve listeden **`İngilizce`** scriptini seç.
4. Sağ üstten **Bitti** (*Done*) de. Artık telefonunun ekranını her uyandırdığında kilit ekranında İngilizce + Türkçe kelime/kalıp/cümle göreceksin!
