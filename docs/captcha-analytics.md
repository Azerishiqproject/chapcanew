# CAPTCHA ölçümü ve koç paneli

Admin ana sayfasındaki **Məşqçi analizi və sıralamalar** `/admin/analysis` yolunu açar. AIM, satış demosu ve CAPTCHA eğitimi ayrı kategorilerdir; önceki `/admin/aim` ve `/admin/captcha` bağlantıları da sade paneli açar. Ayrıntılı analiz kapalı gelir ve istenince açılır. Aynı analiz kullanıcı profilinin Security ve Sales sekmelerinde ilgili kişi/kaynak için bulunur. Kimlik doğrulama ve admin kontrolü sunucuda yapılır; normal kullanıcı analiz API'sini okuyamaz.

## Karşılaştırma mantığı

- Ana süre: tamamlanan CAPTCHA'ların aktif süre toplamı / tamamlanan CAPTCHA sayısıdır. Tur ortalamalarının ortalaması alınmaz. Örneğin 2 CAPTCHA toplam 40 saniye, 5 CAPTCHA toplam 50 saniye ise sonuç 90 / 7 = 12,86 saniye/CAPTCHA'dır; 15 saniye değildir.
- Hata için harcanan aktif süre, sonunda çözülen aynı CAPTCHA'ya bir kez eklenir. Başarısız kalan CAPTCHA, çözüm süresi örneği oluşturmaz; bütün durumlar seçildiğinde hata/cevap deneme sayısına katılır.
- Yeni ölçümlerde otomatik geri bildirim beklemesi, kapalı CAPTCHA penceresi ve gizli sekmede geçen süre aktif çözüm süresine dahil değildir. Satışta bu pencerelerin duvar saati süresi ayrıca takip edilir; CAPTCHA dışı aktif seçim/arama süresi bundan ayrı tutulur. Tur süresi tüm duvar saati süresidir.
- Median bireysel çözüm sürelerinin ortancasıdır (çift örnekte iki orta değerin ortası). P90 en yakın sıra yöntemiyle hesaplanır. İlk denemede çözüm = hiç yanlış cevabı olmadan çözülenler / çözülen CAPTCHA'lar. Deneme doğruluğu = doğru cevap / tüm cevaplar. Çözüm başına deneme yalnızca çözülmüş soruların denemelerini kapsar.
- Varsayılan filtre yalnız tamamlanan turlardır. Yarım/açık turlar ayrıca seçilebilir. Her kartta örnek sayısı gösterilir; kullanıcı karşılaştırmasında 10'dan az çözüm için düşük örnek etiketi bulunur. Bu eşik bir istatistiksel güven testi değildir.

Sayı grupları (0, 2, 5 vb.) ayrı görünür. Tür filtresi tek beceriyi ayırır. Tarih için tam giriş/hazır gün/hazır ay/hazır yıl ve gereken rakam sayısı; rakam/metin/kişisel girişler için karakter sayısı; resim için mantıksal hareket mesafesi grubu kaydedilir. Resim grupları 100 piksel altı, 100–179 ve en az 180 mantıksal pikseldir; resim algoritmasının koordinatları kullanılır.

Tam ssenaryo filtresi kaynak, ölçüm sürümü, gerçek CAPTCHA dizisi, antrenman sıralama ayarı, satış aşaması ve karşılaşılan giriş koşullarını ayırır. Karışık türlerden oluşan genel ortalama tek başına bir beceri sıralaması değildir. Kullanıcı karşılaştırması bu yüzden varsayılan olarak ada göre listelenir; koç süre/doğruluk sıralamasını seçebilir. Yeniden denemede koşulu değişen CAPTCHA'lar soruda birden çok koşulla gösterilir; tek koşul filtresine alınmaz. Donanım, bağlantı, önceki deneyim gibi kontrol edilmeyen farklar için düzeltilmiş bir skor üretilmez.

## Kayıt biçimi ve eski veriler

`metricsVersion: 2` yeni aktif süre yöntemidir; satış `schemaVersion: 2` olay biçimiyle birlikte kullanılır. Her `captchaQuestions` kaydı soru indeksi, tür, aşama, deneme/hata sayısı, aktif süre, tamamlanma ve koşulları taşır. Ham CAPTCHA cevapları veya beklenen tarih/kişisel cevaplar kaydedilmez.

Satışın mevcut üç saniyelik olay kuyruğu korunur. Koşul olayları sunucuda izinli alanlarla doğrulanır; her sonuç önceki aktif denemeye eklenerek soru özeti sunucuda üretilir. Geri bildirim, gizli sekme ve etkileşim süreleri ayrı sayaçlardır. Eski açık bir turun ölçüm sürümü sonradan yeni kabul edilmez. Yeni satış istemcisi tur başlatırken sürümünü bildirir; bunu bildirmeyen önceki istemciler yeni veriyle aynı gruba alınmaz.

Ayrı CAPTCHA antrenmanı başlangıçta gerçek tür dizisini sabitler. Hazır olma bildirimi her denemeyi başlatır; yanlış cevapta aynı sorunun denemesi biter, geri bildirim sonrasında yeni deneme başlar. Önceki birikimli süreyi her hatada yeniden toplama kaldırılmıştır. Sunucu plan/sıra, koşul, zaman sınırları ve tamamlanma durumunu doğrular; sayıları ve soruları denemelerden üretir. Bir istemci tur kimliğiyle yeniden kayıt aynı belgeyi döndürür; değiştirilmiş kayıt reddedilir. Tamamlanma/durdurma/ayrılma sırasında sonuç gönderilir. Biten sonuç kullanıcı ve tur kimliğiyle tarayıcıdaki gönderim kuyruğuna alınır; yeniden girişte aynı kullanıcı için tekrar gönderilir. Başarılı gönderimden sonra yalnız ilgili kayıt silinir. Bitmeden aniden kapanan tarayıcıda son aktif tur kaybolabilir; bu akış satışın sürekli olay kuyruğuyla aynı garantiye sahip değildir. Sekiz türün her biri için 1–10 tekrar, toplam en fazla 80 planlı soru ve 200 cevap denemesi desteklenir.

Önceki kayıtlarda bireysel aktif süre, koşul veya seçilen toplam sayı bulunmayabilir. Bunlar `legacy` olarak ayrı tarihçede korunur. Eksik alanlardan sahte tekil örnek, median veya P90 üretilmez; yeni karşılaştırma ortalamalarına eklenmez. Sürüm yükseltmesi eski oturumlara veri yazmaz.

## Arayüz ve veri kapsamı

Kaynak, kullanıcı, plan sayısı, tür, koşul, durum, ölçüm sürümü, tarih aralığı ve tam ssenaryo filtreleri vardır. Gizli gelişmiş filtrelerden aktif olanlar görünür etiketlerde gösterilir. Grafik sütunu ilgili günü seçer; tür satırı türü seçer. Kullanıcı listesi aranabilir/sıralanabilir, profillere geçilebilir. Her tur ve CAPTCHA ayrı açılır. CSV tüm filtrelenmiş soruları içerir; ekrandaki 20 satırla sınırlanmaz. Formül olarak yorumlanabilecek CSV metin hücreleri korunur.

`captcha/analytics` bütün eşleşen özet belgelerini okur; ilk 10/20 kayıt sınırı uygulanmaz. İstemci bu güvenli veri kümesini bir kez alır, filtreleme/gruplama tarayıcıda yapılır; yenileme yeni sunucu görüntüsü alır. Çalışma durumu, şifre özeti, oturum bilgisi ve ayarlardaki cevaplar API sonucuna dahil edilmez. Kullanıcı silinmişse genel karşılaştırma listesine katılmaz. Tarihler `Asia/Baku` ile gösterilir. Kaynak filtresi tek başına seçildiğinde sayılar ve türler yine karışık olabilir; aynı beceri karşılaştırması için ilgili filtreler seçilmelidir.

Büyük geçmişlerde her yenilemenin tüm eşleşen özetleri okuma maliyeti vardır. Grafik en son 30 veri gününü çizer; hesaplamalar seçilen tarih aralığının tüm verilerini kullanır. Firestore kuralları ve sorgu indekslerinde değişiklik gerekmez.

Kontroller: `npm run test:analytics`, `npm run test:captcha`, `npm run test:sales`, yerel Auth/Firestore emülatörleriyle `npm run test:integration`, TypeScript ve production build. Görsel kanıtlar yalnızca sentetik emülatör kayıtlarıyla hazırlanır.

## Sade kategori sıralamaları

AIM ortalama vuruş = aynı koşuldaki tamamlanan turların toplam vuruşu / tur sayısı; rekord = aynı örnekteki en yüksek vuruş. İkisi ayrı sıralama seçeneğidir. Eski/natamam veya cihaz değişimi nedeniyle karşılaştırılamayan oyunlar katılmaz. Oyun ayarları, tempo sürümü ve cihaz/arena koşulu birlikte gruplanır. Yarım oyunlar ayrıca sayılır. Rekord daha çok oynayan oyuncuya daha fazla fırsat sunduğu için tur sayısı her satırda görünür.

Satışta 2, 3, 4 ve 5 CAPTCHA ayrı düğmelerdedir. Aynı proje, gerçek tür sırası, aşama ve giriş koşulu paylaşan tamamlanmış turlar karşılaştırılır. Varsayılan sıralama ortalama toplam tur süresidir; CAPTCHA başına aktif süre, ilk denemede çözüm oranı ve en iyi tur da seçilebilir. Median, hata sayısı, ilk denemede çözüm ve aynı planın tüm koşulları üzerinden tamamlama oranı birlikte gösterilir. Eksik/bilinmeyen koşullar veya tekrarında koşulu değişmiş sorular bu dar sıralama örneğine katılmaz. Bu yüzden sıralama bütün oyunların koşulsuz beceri puanı değildir.

Her iki listede tarih, minimum tamamlanan tur (varsayılan 3), koşul ve kullanıcı araması vardır. Otomatik koşul seçimi sonuca bakmadan önce en çok oyuncuyu, eşitlikte en çok tamamlanan turu kapsayan grubu seçer. Minimumu geçmeyen kullanıcı gösterilir ama sıra almaz. Birincil ölçüt eşitse sıra paylaşılır. Arama filtrelendikten sonra sıra yeniden numaralanmaz. Karar başlığı yalnız seçilen ölçüte ve koşula aittir.

Ayrıntılı kullanıcı karşılaştırmasındaki isteğe bağlı A/B önerisi daha tutucudur: iki oyuncuda da aynı senaryoda en az 10 tamamlanmış tur ve 30 çözüm; aynı plan için en az %80 tamamlama ister. Hız önerisinde ortalama ve tur medianı en az %5 daha iyi olmalı, tur başına sürelerin merkez %50 aralıkları ayrılmalı ve ilk-deneme/hata/tamamlama kötüleşmemelidir. Doğruluk önerisinde ilk deneme en az 5 yüzde puanı iyi, merkez doğruluk aralıkları ayrı ve ortalama/median süre daha yavaş olmamalıdır. Şartlar sağlanmazsa kazanan verilmez. Bunlar uygulama karar eşikleri olup istatistiksel güven veya bütün beceriler için kesin üstünlük iddiası değildir.

Ana sayfadaki CAPTCHA eğitim ekranı sekiz tür, 2/5 hızlı planları, tekrar sayısı, sabitlenen rastgele sıra, ilerleme, görünür aktif sayaç ve soru/tür bazında sonuçlarla aynı ölçüm modelini kullanır. Cevap ayarları yalnız o eğitim turuna uygulanır; satış ayarları değiştirilmez. Sonuç kaydına ham/kişisel cevaplar konulmaz. Kontrol: `npm run test:training`.

## Rastgele satış turlarının görünürlüğü

Satış demosu artık en çok tamamlanmış kaydı bulunan CAPTCHA sayısıyla ve **Ümumi icmal** seçeneğiyle açılır. Sayı düğmelerinde tur sayısı vardır; toplam/tamamlanan/yarım/açık sayıları seçilen gün aralığındaki bütün senaryoları kapsar. İcmal, yalnızca yarım oyun oynamış kişileri ve eski ölçümsüz kayıtları da gösterir; süre eksikse sıfır yerine boş değer kullanır. Aktif süre ortalaması geçerli ölçümü olan tamamlanmış turlardan hesaplanır ve payda her kullanıcıda yazılır. Yeniden denemede tarih koşulu değişmesi, turun icmalden kaybolmasına neden olmaz.

Gerçek dört CAPTCHA turları rastgele tür sırası, proje ve tarih koşulları nedeniyle yüzlerce tek kayıttan oluşan kesin gruba bölünebilir. Bu yüzden kesin senaryo artık varsayılan faaliyet görünümü değildir. **Ədalətli sıralama** veya belirli senaryo ayrıca seçilir; sadece o eşleşen örnek sıralanır, bütün tur sayısı yanında kalır. İcmal alfabetiktir ve karma koşullardan genel kazanan üretmez. Ayrıntılı analiz açıldığında seçilen CAPTCHA sayısı ve tüm tur durumları otomatik taşınır. Mevcut veritabanı kayıtlarına geriye dönük yazma/migrasyon yapılmaz.

## Ortak tarih ve saat aralığı

Oyunçu analizi ekranında kategori düğmelerinin altında görünür bir tarih/saat seçimi vardır. **Bu gün**, **Son 7 gün**, **Son 30 gün** ve **Bütün tarixlər** düğmeleri veya özel başlangıç/bitiş kullanılabilir. Değerler tarayıcının saat diliminden bağımsız olarak Bakı saatidir. Başlangıç dahildir; bitiş dakikasının son milisaniyesi de dahildir. Gün olarak kullanılan eski filtreler tüm günü kapsar. Boş sınır açık uçludur; ters/geçersiz aralık sonuç üretmez ve arayüzde hata gösterilir.

AIM ve satış sıralamaları, satış CAPTCHA sayı düğmeleri, toplamlar ve ayrıntılı CAPTCHA tabloları/CSV aynı aralıktaki **başlayan** turları kullanır. Kategori değiştirildiğinde seçim korunur. CAPTCHA ayrıntısında grafikten gün seçilmesi ana aralığı da günceller. Tek başına açılan CAPTCHA analitiğinde aynı seçim görünürdür.

AIM tempo karşılaştırmasında yaşam boyu birikimli cohort toplamları tarih filtresi için kullanılmaz. Aralık verildiğinde sunucu tüm eşleşen tamamlanmış ve karşılaştırılabilir turların ham aşama sayaçlarından dönem toplamlarını yeniden oluşturur; ilk/son üç tur gelişimi de bu dönemin içindedir. Ham çalışma durumu istemciye dönmez. Mevcut kayıtlar değiştirilmez ve yeni Firestore indeksi gerekmez.

## %50 yüksek sonuç filtresi ve bekleme modu

Bütün aritmetik ortalamalarda (AIM vuruş sayısı dahil) her örnek, kendi kullanıcısının aynı ölçüm grubundaki **diğer orijinal örneklerinin** ağırlıklı ortalamasıyla karşılaştırılır. Değer bu ortalamanın 1,5 katından **fazlaysa** yalnız ortalama hesabından çıkarılır; payda da çıkarılan örneğin ağırlığı kadar azalır. Eşik tam %50 ise örnek korunur. Başka örnek yoksa sonuç korunur. Kontrol bir kez, eşzamanlı yapılır; çıkarma sonrasında yeniden filtrelenmez. Örneğin 10, 10, 10, 100 → ortalama 10; 10, 10, 15 → ortalama 11,67. Kişiler birbirini filtrelemez; CAPTCHA türü/giriş şartı, satışta proje/plan sayısı/bekleme modu, AIM'de oyun/cihaz şartları ayrılır.

CAPTCHA çözümleri bireysel ağırlıkla; eski yalnız toplamı olan kayıtların çözüm/tepki/aralık ortalamaları eldeki örnek sayılarıyla ağırlıklandırılır. Kayıtlar değiştirilmez. Tur/çözüm/hata toplamları, doğruluk ve tamamlama oranları, rekor, median, P90 ve tarihçe ham örnekleri korur. Arayüz ortalamaya giren ve kənarda kalan sayıları gösterir; CAPTCHA CSV'sinde bireysel çözümün ortalamaya dahil olup olmadığı belirtilir. Dönem filtresi önce uygulanır.

Ayar ekranındaki **5 saniyəlik gözləməni söndür** düğmesi kişiye özel kaydedilir; CAPTCHA kapalıyken de çalışır. Varsayılan 5 saniyedir. Sunucu turun başında `captchaConfig.stepWaitSeconds` değerini dondurur ve istemciye döndürür; istemci gönderdiği başka bir değerle bunu değiştiremez. Aynı tur kimliğinin tekrarı ilk modu korur. Değer 0 ise her satış adımında seçimden hemen sonra ilerlenebilir; 5 ise her girişte sayaç işler.

Oyunçu analizinde ve ayrı CAPTCHA analitiğinde **5 saniyə gözləmə ilə**, **5 saniyə gözləmə olmadan** ve **Gözləməsi qeydə alınmayan əvvəlki turlar** ayrılır. Genel görünüm, sayılar, senaryolar, ortalamalar ve ayrıntılar aynı modu kullanır. Eski kayıtlara mod uydurulmaz; alan yoksa bilinmeyen gruptadır. Yeni turların eski kullanıcı ayarlarında alan yoksa varsayılan 5 saniye açık olarak kaydedilir. Bekleme modu CAPTCHA eğitimini filtrelemez.
