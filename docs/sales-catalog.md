# Satış demosunun adres kataloğu

Arayüz, kullanıcının sağladığı MİDA satış ekranlarının 1440 × 810 CSS piksel karşılığına göre hazırlanmıştır. Görsellerdeki kırmızı açıklama çizgileri arayüze dahil değildir. Daha küçük ekranlarda okunabilirlik için yerleşim uyarlanır.

Akış: layihə → ödəniş → ünvan üzrə seçim → bina/giriş/mərtəbə/mənzil → Axtar → sonuç satırına veya Növbəti düğmesine tıklayarak turu bitir. Harita/parametre kartları referanstaki gibi kilitli görsel seçeneklerdir; bu sürümde adres akışı uygulanır. Sayaçlar tur başlangıcından itibaren 15/30 dakika üzerinden ilerler; sıfıra inmeleri başka bir seçim yöntemi açmaz.

## Kaynaklar

- [MİDA satış kılavuzu (2025)](https://mida.gov.az/documents/Sat%C4%B1%C5%9F_t%C9%99limat_2025.pdf): adres alanlarının sırası ve arama akışı.
- [Lənkəran satış listesi](https://mida.gov.az/documents/satish/L%C9%99nk%C9%99ran%20YK%20-%20sat%C4%B1%C5%9F%2010%20m%C9%99nzil%20siyah%C4%B1.pdf): örnek adres için ayrıca plan API kaydı kullanılır.
- [Lənkəran projesi](https://mida.gov.az/layihe/300016).
- MİDA'nın herkese açık plan API'si: `https://api.mida.gov.az/api/front`. Proje bağlantıları veri dosyasında kayıtlıdır.

25 Kasım 2026 tarihinde `getProjectSectors/{projectId}` üzerinden 11 projenin 235 farklı bina numarası alınmıştır. Aynı binanın birden çok sektörü birleştirilir; aynı giriş için eski ve yeni sektör kayıtları varsa güncel olan kullanılır. Girişler keyfî 1–5 sayıları değildir. Katlar ve o kattaki daire numaraları, `getSectorFloors/{sectorId}` ve `getSectorFloorsApartments/{sectorId}/{floorId}` kayıtlarından gelir. Aynı sektörde aynı resmî `sector_floor_plan_id` bulunan katlar aynı yerleşimi kullanır. Konut bulunmayan katlar listelenmez; örneğin Lənkəran 2 numaralı binada konut katları 2–9'dur. Daire numarası seçilen giriş ve kata bağlıdır.

`src/data/sales-catalog.json` 11 projenin 235 binasının tamamının izinli sektörlerini ve dönen resmî plan verilerini içerir. Geçerli daire planı bulunan 208 bina seçilebilir; boş planlı binalar ve giriş/daire numarası 0 olan yer tutucu kayıtlar seçim listelerine eklenmez. Eksik kat sayısı gerçek planlardaki en üst kattan tamamlanır. Bina seçildiğinde giriş, kat ve daire seçenekleri bu yerel veriden hemen hazırlanır; demo seçimleri dış plan API’sine istek göndermez. Önceki sürümde yalnızca 30 bina hazırdı ve diğer binalarda tüm plan yüklenene kadar giriş kutusu devre dışı kalıyordu; art arda tıklama gerektirdiği izleniminin nedeni bu beklemeydi. Yeni bina ekleme durumları için sunucudaki izinli sektör yükleyicisi korunur; hazır seçenekler arka plan yükleme veya hatası nedeniyle kilitlenmez. Uydurma adres kullanılmaz. Örnekteki Lənkəran 2 → 307 → 5 → 3 adresi tamamen çevrimdışı katalogdan çalışır: 9 kat, 4 oda, iç alan 114.60 m², dış alan 135.60 m².

Bunlar mimari plan verileridir; güncel satış stoğu veya fiyat değildir. `Satışdadır` ve `XXXXX` referanstaki eğitim görünümüdür. Gerçek rezervasyon, başvuru veya ödeme yapılmaz.

### Binəqədi: 839 mənzilin satış listesi

1 Aralık 2026'da kullanıcının sağladığı 17 sayfalık `docs/sources/bineqedi-sale-839.pdf` içe aktarıldı. Binəqədi (`300019`) için önceki 1.398 plan adresi yerine PDF'deki **22 binada 839 ayrı adres** seçilebilir. PDF'de bulunmayan bina, giriş, kat veya mənzil seçeneklere eklenmez. Özellikle 5 / 17 girişinde yalnızca 6, 7, 8, 11, 12. katlar vardır; 6. katta mənzil 2 ve 3, 11. katta 2, 3, 4; 12. katta 1, 2, 3, 4 sunulur. Bina kat sayısı mevcut resmî plan yüksekliğinden korunur, satışa sunulan en yüksek katla karıştırılmaz. Diğer 10 projenin adresleri değişmedi.

Bu projedeki oda sayısı, dış perimetr alanı, DƏDRX çıkartış alanı ve AZN satış fiyatı PDF satırından gelir. `CatalogUnit` içindeki ilk beş değer korunur; isteğe bağlı altıncı değer fiyattır. Uygulamanın `internalArea` alanı PDF'deki DƏDRX alanına, `externalArea` dış perimetr alanına karşılık gelir. Arama sonucu Binəqədi'de gerçek liste fiyatını gösterir; fiyat verisi olmayan diğer projelerde `XXXXX` korunur. Fiyat sunucunun doğruladığı tur seçimine de kaydedilir. Bu, sağlanan satış listesinin eğitim kopyasıdır; canlı stok sorgusu değildir.

`saleList` metaverisi kaynak dosya yolunu, SHA-256 özetini, aktarım tarihini, bina ve mənzil sayısını tutar. Aynı dosyadan tekrar üretmek için `pypdf` kurulu Python ile `python scripts/import-bineqedi-sale.py` çalıştırılır. Aktarım 1–839 satır sırasını, adreslerin benzersizliğini ve kat sınırlarını doğrular; katları sadece bütün mənzil kayıtları aynı olduğunda sıkıştırır. Satış listeli projeler sunucudaki mimari plan yenilemesiyle genişletilemez. Son aktarım ayrıca bağımsız `pdfplumber` tablo çıkarımıyla 839 adresin bütün alanları üzerinden karşılaştırıldı.

### Şirvan: 201 mənzilin satış listesi

1 Aralık 2026'da kullanıcının sağladığı 5 sayfalık `docs/sources/shirvan-sale-201.pdf` aktarıldı. Şirvan (`300015`) için önceki 1.264 mimari plan adresi yerine PDF'deki **17 binada 201 ayrı mənzil** seçilebilir. Bina/giriş/kat/mənzil, oda sayısı, dış perimetr ve DƏDRX alanları ile liste fiyatları kaynaktan gelir. Örneğin 5 / 31 girişinde yalnızca 2–5. katların 1 numaralı mənzili; 5 / 33 girişinde ise 1, 6, 7. katlar bulunur. İlk satırdaki 5 / 31 / 2 / 1 adresi 4 oda, 98,70 / 120,90 m² ve 93.765 AZN'dir. `93,765.00` biçimindeki PDF fiyatları binlik virgülü ve ondalık kısmı ayrı işlenerek aktarılır.

Tekrar üretim: `python scripts/import-shirvan-sale.py`. Her iki aktarım komutu `scripts/sale_list_import.py` doğrulayıcısını kullanır. Katalog sürümü bütün projelerin içeriğinden türetilir; önceki bir PDF'yi yeniden aktarmak diğer satış listesini veya sürüm bilgisini geri almaz. Şirvan'ın 201 satırının tamamı bağımsız `pdfplumber` tablo çıkarımıyla karşılaştırıldı. Binəqədi dahil diğer 10 projenin verileri korundu.

## Süre, geçmiş ve admin ortalamaları

Tur, ayarlar doğrulandıktan sonra `sales/runs` üzerinden sunucuda oluşturulur. Aynı istemci tur kimliği tekrar gönderilse de tek belge açılır. Seçimler, alan odakları, aşama geçişleri, aramalar, sıfırlamalar, katalog yükleme sonuçları, CAPTCHA açılış/kapanış/tekrar/doğru/yanlış olayları, sayfanın ön/arka plana gelmesi ve tur bitişi sıralı olaylar olarak tutulur. Yazılan CAPTCHA cevapları kaydedilmez. Tarihçe yalnızca uygulamanın anlamlı işlemlerini içerir; ham mouse hareketleri/tuş metinleri toplanmaz.

Her üç saniyede ve tur bitişinde en fazla 50 olaylık paketler gönderilir. Sunucu sıra, zaman, sahiplik, geçerli aşama/adres/CAPTCHA ilerlemesini doğrular ve süreleri/sayıları olaylardan hesaplar. Aynı paket tekrar gönderilirse ikinci kez sayılmaz; değişmiş paket içeriği reddedilir. `salesSessions/{runId}/batches` olayları, ana belgede özet ve küçük çalışma durumu saklanır. Çalışma durumu kullanıcıya/admin liste API'sine dönmez.

Paketler kullanıcı ve tur bazında localStorage kuyruğunda tutulur. Aynı sekmenin yeniden açılışında yarım tur son kontrol noktasında kapatılıp gönderilebilir; başka aktif sekmenin turu kapatılmaz. Bitmiş turların bekleyen paketleri de yeniden gönderilir. Sıradan sayfa ayrılışı/yenileme ve çıkış yarım tur kaydı oluşturur. Tarayıcının aniden kapanması, depolamanın engellenmesi veya son kontrol noktasından önceki olayların diske yazılamaması durumunda son olaylar kurtarılamayabilir. Bu durumda başlangıç/son kontrol noktası kaydı tamamlanmamış tur olarak görünür. Yerel saat değişimi sınırlanır; kayıt üst sınırı 12 saattir.

İlk üç ekran `step1Duration`, arama `step2Duration` içindedir. Proje/ödeme/yöntem/arama süreleri ayrıca tutulur; geri dönüşler ilgili aşamaya eklenir. CAPTCHA aktif çözüm süresi bu aşamaların içindedir ve ayrıca gösterilir; aşama süreleriyle tekrar toplanmaz. Kapalı pencere ve geri bildirim bekleme süreleri CAPTCHA aktif süresine dahil değildir. Sekme arka planda kaldığında tur süresi işlemeye devam eder.

Admin → kullanıcı → Sales, sayfa sayısından bağımsız bütün tur belgelerini kullanarak toplam başlatılan/tamamlanan/yarım/açık sayısını gösterir. Tur, aşama ve CAPTCHA süre ortalamaları yalnızca tamamlanmış turlardan hesaplanır. CAPTCHA türü ortalaması, tamamlanan turlardaki doğru çözümlerin süre toplamı / çözüm sayısıdır. Doğru/yanlış ve işlem toplamları bütün kayıtları içerir. Oturum listesi ve olay tablosu sayfalanır; tarihçe CSV'si bütün olay sayfalarını indirir. Önceki sürümlerin sonuç kayıtları korunur ve tamamlanmış kabul edilir; geçmişte kaydedilmemiş adımlar yeniden oluşturulmaz. Eski `sessions/sales` POST yolu uyumluluk için kalır; yeni simülasyon bunu kullanmaz.

Adres formundaki native select düğümleri memo ile sabit tutulur; yöntem sayaçları kendi bileşeninde güncellenir. Adres değişince eski katalog isteği iptal edilir ve geç gelen eski cevap arayüze uygulanmaz. Dört kutu, üst seçimi ve gerçek seçenekleri hazır olduğunda etkinleşir. Mevcut seçilebilir 208 bina için dış istek yapılmaz; ileride eklenecek eksik bina verileri için dış katalog yüklemesi sunucuda toplam 12, istemcide 15 saniye ile sınırlıdır. Bekleme/hata açıkça gösterilir ve yeniden deneme mümkündür. Firestore kuralları/indeksleri değişmez; `batches.events` mevcut alan indeks muafiyetini kullanır.

Kontroller: `npm run test:sales`, `npm run test:captcha`, `npm run test:auth`, Auth/Firestore emülatörleriyle `npm run test:integration`, TypeScript ve production build. Görsel testler yalnızca yerel emülatör verileriyle yapılır.

## CAPTCHA ayarlarının uygulanması

`Sequential Sayı` **tur boyunca toplam doğru çözüm sayısıdır**. Kontroller proje (`project`), ödeme (`payment`), seçim yöntemi (`method`) ve adres arama (`search`) ekranlarına tur başında rastgele dağıtılır. 1 kontrol dört ekranın herhangi birinde; 2 veya 3 kontrol farklı rastgele ekranlarda çıkar. 4 kontrolde her ekrana birer tane, 5 kontrolde her ekrana birer tane ve rastgele bir ekrana bir ek kontrol yerleştirilir. Sıra, ekrandan ekrana ilerleme düzenine göre sabitlenir. Yalnız seçilen türler kullanılır; seçilen türler bitmeden aynı tür tekrar seçilmez. Ayar sayısı tür sayısından küçükse seçilen türlerden rastgele bir alt küme gösterilir. Sistem kapalıysa kontrol açılmaz. Geri dönmek veya pencereyi kapatıp açmak çözülmüş kontrolleri tekrar istemez; yanlış cevap ilerlemeyi artırmaz.

Ayarlar kullanıcı kimliğiyle sunucudan yüklenir. Kayıt yoksa o güne ait yeni varsayılanlar kullanılır; önceki hesabın Redux ayarları devralınmaz. Kaydedilmemiş/geçersiz ayarlar satış başlatmayı engeller. Yeni tur ayarların sabit bir kopyasını kullanır; başka sekmede yapılan değişiklikler bir sonraki tura uygulanır. Etkin seçili tarih/kişisel cevap alanları istemci ve sunucuda aynı kurallarla doğrulanır. Geçersiz eski ayarlar ayar ekranından düzeltilebilir; bozuk cevapla tur başlatılmaz.

Sekiz CAPTCHA türünün bileşenleri hem doğru hem yanlış cevabı bildirir. Bir giriş yalnızca bir kez bildirilir; ebeveyn ekranın yeniden çizilmesi cevap üretmez. Yanlış cevapta 1.5 saniye sonra giriş yenilenir, doğru cevapta sıra bir kez ilerler. Aktif çözüm süreleri kapanışlar arasında birikir. Tarih biçimleri normalleştirilir ve gerçek takvim günü kontrol edilir. İngilizce metin kodları ile Azerice kişisel cevapların büyük/küçük harf karşılaştırmaları ayrı yapılır.

`npm run test:captcha` bileşenleri, ayar formunu, hesap değişimi yarışını ve sıra modelini test eder. Emülatör entegrasyon testi ayrıca ayar sahipliğini, kalıcılığı, geçersiz kaydın reddini ve tur toplamını doğrular.


## Hazır tarih alanları ve resim sürükleme

Tarih ve doğum tarihi CAPTCHA'larında her yeni kontrolde boş giriş, hazır gün, hazır ay veya hazır yıl varyantlarından biri eşit olasılıkla seçilir. Hazır alan kayıtlı doğru tarihten gelir, yeşil görünür ve kullanıcı girişi o alanı atlar. Geri sil/temizle yalnızca kullanıcı girdisini değiştirir. Tamamlanan tarih tüm alanlarla birlikte doğrulanır; yanlış cevap sonrası yeni bir varyant gelir.

`Şəkil sürüşdürmə Captcha` ayarlarda isteğe bağlı yeni bir türdür. Yerel bir SVG resmin 44 × 44 mantıksal piksel karesi, başlangıçta boşluğun solundadır. Alttaki ok tutamacı parçayı yatay taşır. Yalnızca bırakma anında konum kontrol edilir; tolerans 360 piksel resim koordinatında ±5 pikseldir. Farklı ekranlarda hareket bu koordinata ölçeklenir. İptal, ikinci pointer ve hareket etmeyen tıklama cevap sayılmaz. Yanlış bırakma tek hata sayılır, 1.5 saniye sonra yeni konumla tekrar denenir. Klavye ile oklar ve Enter/boşluk da desteklenir. Bu tür ayrı CAPTCHA antrenmanına ve o antrenmanın tekrar sayısı/kayıt akışına da dahildir. Resim uygulamayla gelir; harici resim servisi gerekmez.

Tarih CAPTCHA’sı cevap doğrulamasında ayarlanan tarihi kullanır. Kullanıcının metin tercihi doğrultusunda soru her zaman “bugünkü tarixi” der; eski “ayarlarda saxladığınız tarix” ifadesi ve açıklama notu gösterilmez. Giriş yapılacak gün/ay/yıl grubu işaretlenir; hazır grup tekrar yazılmaz. Kaydedilen eğitim tarihi bu metin değişikliğiyle otomatik değiştirilmez.

## Okuma ve hareket çeşitliliği; adım beklemesi

Tarih ve doğum tarihi aynı 20 soru kalıbını kullanır; böylece ilk kelime soru türünü ele vermez. Ayrı antrenmanda her ikisinin başlığı da nötr `Tarix tapşırığı` olarak görünür. İstenen bilgi cümlenin içinde açıkça belirtilir. Tarih sorularında `bugünkü tarixi`, doğum günü sorularında `doğum tarixinizi` istenir. Yirmi cümle kısa, doğal isteklerdir; “tapşırığı/təlimatı oxuyun” gibi yönlendirmeler içermez. Her yeni kontrolde rastgele metin gelir; yanlış cevap sonrası önceki metin tekrar seçilmez. Ebeveyn çizimleri, sayacın güncellenmesi veya alan temizleme metni değiştirmez. Bu ortak bileşen hem satış demosunda hem ayrı CAPTCHA antrenmanında geçerlidir; cevap doğrulama ve hazır alan kuralları korunur.

Satıştaki proje, ödeme, yöntem ve arama ekranına girişte `Növbəti (5)` düğmesi 5–4–3–2–1 sayar. Seçimler beklerken yapılabilir; ileri geçiş için hem süre dolmalı hem gerekli seçimler tamamlanmalıdır. Geri dönüp aynı ekrana yeniden girmek yeni beş saniye başlatır. Seçim değiştirme ve CAPTCHA penceresini açıp kapama sayacı sıfırlamaz. Arama sonucu satırıyla erken bitirme de engellenir. Süre `performance.now()` üzerinden ölçülür; cihaz saatini değiştirmek kilidi açmaz. Bu eğitim beklemesi toplam tur/aşama süresine dahildir; aktif CAPTCHA çözüm süresine eklenmez.

Resim parçası artık dört sabit yoldan birini izler: yukarı/aşağı kavis veya yukarı/aşağı dalga. Yol her denemede sabittir ve bütün yollar hedef boşluktan geçer. Parça resmin sınırları içinde kalır; kontrol fare, dokunma ve klavyede aynı koordinatları kullanır. Bırakmada hem yatay hem dikey hizalama aynı beş piksel toleransla denetlenir. Yanlış denemede hem görsel hem hareket yolu değişir. Sürüklerken rastgele sıçrama yapılmaz.

## Rastgele ekran kontrol noktaları

Yeni `captchaConfig.plan` kayıtları soru türü ve eski süre grubu `step` alanının yanında gerçek ekranı `stage` ile saklar. Eski `step: 1` kayıtları seçim yöntemi, `step: 2` kayıtları arama olarak yorumlanmaya devam eder; devam eden eski turlar ve geçmiş veriler bu nedenle korunur. İleri düğmesi proje, ödeme ve yöntem ekranlarından çıkmadan önce o ekrandaki kontrolü açar; arama ekranının kontrolü `Axtar` ile açılır. Sunucu aynı aşama kuralını doğrular: bekleyen bir kontrol atlanarak ileri geçilemez ve başka ekranda çözülemez. Bir ekrana geri dönmek veya pencereyi kapatıp açmak çözülmüş soruları tekrarlatmaz, plandaki sayıyı artırmaz. Mevcut beş saniyelik adım beklemesi devam eder. Her CAPTCHA'nın gerçek aşaması olay geçmişi ve analizde saklanır.

## Kullanıcının hedef mənzili ve elenme

CAPTCHA ayarlarının altındaki `Almaq istədiyiniz mənzil` alanında `Hədəf mənzil yoxlaması` açılır. Kullanıcı proje, bina, giriş, mərtəbə ve mənzil numarasını girip aynı `Yadda saxla` düğmesiyle kaydeder. Eksik veya katalogda bulunmayan adres kaydedilemez; baştaki sıfırlar normalleştirilir. Hedef, kullanıcının mevcut ayar belgesinde tutulur ve CAPTCHA kapalıyken de çalışır. Hedef kaydetmemiş eski hesaplar serbest antrenman yapmaya devam eder.

Sunucu hedefi tur başında `targetHome` olarak sabitler ve istemciye o kopyayı döndürür. Ayarları başka sekmede değiştirmek veya başlangıç/olay isteğine farklı hedef eklemek o turun hedefini değiştirmez. Aynı tur kimliği tekrar açıldığında aynı hedef döner. `Axtar` ile başka bir geçerli adres arandığında son arama CAPTCHA'sı açılmadan `Yanlış mənzil axtardınız` ekranı gelir ve tur kilitlenir. Proje dahil beş adres alanının tamamı karşılaştırılır; aynı binada, aynı oda sayısında başka bir mənzil de yanlıştır. Doğru adres normal CAPTCHA ve tamamlama akışına devam eder.

Sunucu yanlış aramayı kendisi tespit eder; tur `status: aborted`, `endReason: wrong-apartment` ile biter. Son arama olayında sunucu `eliminated: true` tutar. İstemci kayıt kuyruğunu tam o arama zamanında kapatır; yenileme/çıkış sonradan olay eklemez ve çevrimdışı kuyruk aynı bitmiş sonucu yeniden gönderebilir. Tur kaldığı yerden sürdürülemez; düğme yeni bir antrenman başlatır. Admin geçmişinde elenme nedeni, aranan ve hedef adres görünür. Elenen turlar başarılı tur ortalaması ve başarı sıralamasına katılmaz.

## Kullanıcının günlük demo sayacı

`/demo` sayfasının üst navbarında **Oynanan**, **Tamamlanan** ve **Yarım qalan** günlük sayaçları küçük etiket ve rakamlarla görünür. Oynanan tüm başlatılan turlardır; yarım qalan, bırakılan/elenen ve halen açık olan turların toplamıdır. Sayaçlara basılması yenileme yapar. Gövdede kart veya açıklama gösterilmez; yüklenirken sayı yerine `—` görünür. Gün aralığı Bakı saatiyle 00:00 dahil, sonraki 00:00 hariçtir; geçmiş günler bugüne eklenmez.

`sales/daily` e-posta parametresinden bağımsız olarak yalnız doğrulanmış oturum sahibini kullanır ve yalnız sayıları döndürür. Sunucunun `createdAt` alanı ve mevcut e-posta/oluşturulma tarihi indeksi kullanılır; sonuçlar 10/20 kayıtla sınırlanmaz. Aynı tur kimliğinin yeniden gönderilmesi yeni bir tur oluşturmaz. Sayaç sayfa açıldığında, görünür sayfada beş dakikada bir, sekmeye dönüşte ve elle yenilemede güncellenir; açık sayfada gece yarısı önceki sayıyı temizleyip yeni günü yükler.


## Kota tüketiminin azaltılması

Boş satış ekranında zaman ilerlese bile sunucuya boş olay paketi yazılmaz. Geçen süre tarayıcıdaki kurtarma kuyruğunda korunur; sonraki gerçek olay veya bitiş paketi aynı zaman çizelgesini sunucuya taşır. Gerçek olaylar, sıra numaraları ve başarısız paketlerin aynen tekrar gönderilmesi korunur. Günlük sayaç görünür sayfada beş dakikada bir sorgulanır; sekmeye dönüş sorguları bir dakika içinde tekrar edilmez. Oturum kontrolleri de yalnız giriş yapılmış, görünür sayfada beş dakikada bir yapılır; her API isteğinde sunucu kimlik/yetki kontrolü devam eder.

İlk giriş kullanılabilirlik kontrolü 10 saniyede yanıt vermezse doğrulamaya devam etmeden 503 döner. Veritabanının `RESOURCE_EXHAUSTED` hatası, sunucu ayrıntılarını sızdırmadan `service/quota-exceeded` olarak bildirilir. Bu değişiklikler tüketimi düşürür; dolmuş sağlayıcı kotasını veya faturalandırma planını değiştirmez.
