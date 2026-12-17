# Nasıl çalışır?

[English](../en/01-how-it-works.md) · [README](../../README.tr.md)

Bu sayfa isteğe bağlı. Programın ne yaptığını ve hangi veriye ihtiyaç duyduğunu öğrenmek istersen oku.

## Veri nereden nereye gider?

1. Araç, durum değişikliklerini BMW sunucusuna yollar. Örnekler: kapı açıldı, cam kapandı, kilometre arttı. Bağlantılı her araç bunu zaten yapar.
2. Portalda bir CarData akışı açarsın. BMW, senin verilerini bir MQTT akışına koyar.
3. Program bu akışa TLS ile bağlanır ve dinler.
4. Bir parça açık kalırsa program ntfy.sh'e bir mesaj yollar.
5. ntfy uygulaması bildirimi telefonuna düşürür.

Program araca bağlanmaz. Aracı da uyandırmaz.

## Programın izlediği parçalar

| Parça | CarData attribute'u | Açık sayılan değer |
|---|---|---|
| 4 kapı | `vehicle.cabin.door.row{1,2}.{driver,passenger}.isOpen` | `true` |
| 4 cam | `vehicle.cabin.window.row{1,2}.{driver,passenger}.status` | `OPEN`, `INTERMEDIATE` |
| Cam tavan (sürgü) | `vehicle.cabin.sunroof.status` | `OPEN`, `INTERMEDIATE` |
| Cam tavan (aralık) | `vehicle.cabin.sunroof.tiltStatus` | `OPEN`, `INTERMEDIATE` |
| Bagaj | `vehicle.body.trunk.isOpen`, `vehicle.body.trunk.door.isOpen` | `OPEN`, `INTERMEDIATE`, `true` |
| Kaput | `vehicle.body.hood.isOpen` | `true` |

Aracın bu attribute'ları yollaması gerekir. Portal, aracının yolladığı attribute'ların listesini gösterir. Listeyi nasıl okuyacağın [CarData portalı](02-cardata-portali.md) sayfasında yazıyor.

## Araç yolda mı, park halinde mi?

Test edilen araç kontak, hareket ve hız verisi yollamıyor. Program, aracın yolda olduğunu kilometre sayacından (`vehicle.vehicle.travelledDistance`) ve merkezi kilitten (`vehicle.cabin.door.status`) anlıyor.

| Durum | Programın kararı |
|---|---|
| Kilometre, sürücü kapısı son açıldıktan sonra ve son 30 dakika içinde arttı | Araç yolda. Bildirim yok. |
| Kilometre arttı, ardından sürücü kapısı açıldı | Sürücü indi. Park başladı. |
| Kilometre 30 dakikadır artmıyor | Araç park halinde. Trafik sıkışıklığında kilometre 10 dakikadan uzun durabilir. |
| Programda hiç kilometre verisi yok | Bir parça 10 dakikadır açıksa bildirim düşer. |
| Kilit `LOCKED`, sonrasında hiçbir kapı açılmadı ve kapı, bagaj veya kaput açık değil | Araç yolda. Araç yola çıkınca kendini kilitler. Bildirim yok. |
| Kilit `LOCKED` ama bir kapı, bagaj veya kaput açık | Araç yolda değil. Açık bir kapıdan uzaklaşınca araç da `LOCKED` gösterir. Normal bekleme geçerli. |
| Kilit `LOCKED` durumundan `UNLOCKED` durumuna geçti | Sürüş bitti. Araç park edince kilidi kendisi açar. Bekleme baştan başlar. |
| Son kapı açılışından sonra kilit `SECURED` | Araç park edildi ve dışarıdan kilitlendi. Kilitlerken açık olan parça hemen bildirim üretir. |

Aracın `isIgnitionOn` veya `isMoving` verisi varsa program onları da kullanır.

## Bildirim kuralları

| Kural | Varsayılan | `config.json` ayarı |
|---|---|---|
| Sürücü kapısı son açıldıktan sonraki bekleme | 10 dakika | `alert_after_min` |
| Aracı dışarıdan kilitledikten sonraki bekleme | 0 (hemen) | `alert_after_lock_min` |
| Kilitten sonra en az 45 saniye bekleme (konfor kapanması için) | kapalı | `comfort_close_wait` (`true`) |
| İlk bildirimden sonraki hatırlatmalar | 30 ve 90 dakika | `remind_after_min` (`[30, 90]`) |
| Kilometre bu kadar durursa araç park sayılır | 30 dakika | `park_after_idle_min` |
| Bildirim metninin dili | `en` | `language` (`en` veya `tr`) |
| Bildirimdeki saatlerin saat dilimi | sunucunun saat dilimi | `timezone` (örnek: `Europe/Istanbul`) |
| Araçtan veri gelmezse bildirim | kapalı | `silence_alert_hours` (örnek: `72`) |
| Aracı kilitleyince ve her parça kapalıyken bildirim | kapalı | `lock_confirm` (`true`) |
| Araç hareket etmeye başlayınca bildirim | kapalı | `notify_drive_start` (`true`) |
| İlk bildirimlerin sonunda son sürüşün süresi | kapalı | `notify_trip` (`true`) |
| İlk bildirimlerin sonunda batarya seviyesi ve menzil | kapalı | `notify_battery` (`true`) |
| Bildirimlerde yer adı ve harita linki | kapalı | `notify_location` (`true`) |
| Senin adlandırdığın yerler | yok | `places` |
| `places` içinde olmayan bir yer için OpenStreetMap'ten sokak adı | kapalı | `location_lookup` (`true`) |
| OpenStreetMap'ten büyük bir herkese açık yerin adı (örnek: AVM) | kapalı | `location_lookup_poi` (`true`) |

- **Neden 10 dakika?** Sürücü kapısı biniş sırasında da açılır. Test aracında ilk kilometre verisi, binişten sonra ortanca 4 dakikada geldi. 44 sürüşün 39'unda 7 dakika içinde, 40'ında 10 dakika içinde geldi (4-14 Aralık 2026 sürüşleri). Diğer 4 sürüşte daha geç geldi. Biri otoparkta yavaş bir çıkıştı. 10 dakikalık bekleme sürüşlerin çoğunu karşılar. Sayaç, sürücü kapısı her açıldığında baştan başlar.
- **Kilitlenince hemen.** Aracı kilitlerken açık olan parça unutulmuş bir parçadır. Program 10 saniyede bir kontrol eder, bildirim en geç 10 saniyede gelir. O sırada hala aracın yakınındasın. Kilitten sonra açılan bir parça, örneğin bagaj, normal 10 dakikalık beklemeye uyar.
- **Konfor kapanması.** Camları ve cam tavanı kilit düğmesine basılı tutarak kapatıyorsan araç önce kilidi bildirir. Parçalar kilitten 35 saniyeye kadar sonra kapanır. Test aracında parçalar kilitten 14 ve 35 saniye sonra kapandı. Varsayılan ayarda önce açık parça bildirimi, hemen ardından "her şey kapandı" bildirimi gelebilir. Bunu istemiyorsan `comfort_close_wait` değerini `true` yap. Program o zaman kilitten sonra 45 saniye bekler ve açık parçayı ondan sonra bildirir. Açık kalan bir parçanın bildirimi kilitten 45 ile 55 saniye sonra gelir. 45 saniyeden uzun süren bir konfor kapanması yine bildirim üretebilir. Test aracında en uzun kapanma 35 saniyeydi.
- **Hatırlatmalar.** İki hatırlatma gelir: ilk bildirimden 30 ve 90 dakika sonra. Sonra program, tüm parçalar kapanana ya da yeni bir parça açılana kadar sessiz kalır. Yeni bir parça yeni bir seri başlatır.
- **Kilit onayı.** `lock_confirm` açıksa, aracı dışarıdan kilitleyince ve her parça kapalıyken "kilitlendi, her şey kapalı" mesajı gelir. Sistemin çalıştığını gösterir. Son onaydan sonra bir kapı açıldıysa ya da araç sürüldüyse gelir. Araca yakın duran bir anahtar (örneğin valede) kapı açılmadan aracı birçok kez kilitleyip açabilir. Bu döngüler hiçbir şey üretmez. Son onaydan ya da "Her şey kapandı" mesajından sonra 2 dakikadan kısa sürede yapılan kilit de hiçbir şey üretmez. Bu mesaj `alert_after_lock_min` ya da `comfort_close_wait` beklemesini beklemez. Konfor kapanmasından sonra, son parça kapandıktan sonraki ilk kontrolde gelir. Mesaj, kilitten en geç 10 dakika sonra gelir.
- **Sürüş başlangıcı.** `notify_drive_start` açıksa, bir sürüşün ilk kilometre artışında "MINI hareket etmeye başladı" bildirimi gelir. Metinde başlangıç saati var, örneğin "Sürüş başladı (14:05)". Araç kilometre değerini geç yollar. Test aracında ilk değer, araç kendini kilitledikten sonra çoğunlukla 3 dakikada geldi (medyan). En geç 10 dakika sürdü. Bu yüzden mesaj başlangıçtan sonra gelir ve başlangıç saati sürüşün ne zaman başladığını söyler. Başlangıç saati, aracın kendini kilitlediği (`LOCKED`) andır. Bu kilit yoksa kilometre artışının saatidir. 10 dakikadan kısa bir mola aynı sürüştür. Sürücü kapısıyla yapılan 10 dakika veya daha uzun bir moladan sonraki ilk artış yeni bir sürüş başlatır. Kapı açılmadan geçen `park_after_idle_min` (30 dakika) veya daha uzun bir mola da yeni bir sürüş başlatır. Kapı açılmadan geçen bir trafik sıkışıklığı yeni başlangıç vermez. Kilometre değeri yollamayan araç mesaj üretmez. Program yeniden başlayınca eski bir başlangıcı bildirmez. Mesaj, `notify_service` ayarındaki servis ya da servislerle gider. Konum kuralı isteğe bağlıdır. Portal seçiminde `vehicle.cabin.infotainment.navigation.currentLocation.latitude` ve `.longitude` alanları gerekir. O zaman araç kendini kilitlemişse (`LOCKED`) ve konumu, art arda iki konum mesajında `LOCKED` anındaki konumdan en az 100 m uzaksa da sürüş başlar. İki kuraldan (kilometre veya konum) hangisi önce gelirse mesajı o yollar. Bir sürüş tek mesaj verir. Program art arda iki mesaj ister. Böylece tek bir GPS sıçraması, örneğin kapalı bir otoparkta, sürüş başlatmaz. Kilometre tam sayı olarak sayılır. Bu yüzden yavaş bir çıkışta (örnek: otopark) kilometre uzun süre artmaz. 12 Aralık 2026 verisi `tools/replay.mjs` ile yeniden oynatıldı: konum kuralı otoparktan yavaş bir çıkışı kilometreden 19 dakika önce buldu. Konum alanları yoksa program yalnız kilometreyi kullanır. Alanlar varsa program aracın konumlarını sunucudaki `messages.jsonl` geçmiş dosyasına yazar. Sürüş başlangıcı mesajında yer adı ve harita linki yoktur.
- **Sonda ayrıntılar.** İki ayar, ilk bildirimlerin (açık parça, "her şey kapandı", "kilitlendi") sonuna parantez içinde ayrıntı ekler. Hatırlatmalarda ayrıntı yoktur. Örnek: "(sürüş 23 dk, batarya %64, menzil 187 km)". Ayrıntılar bir sürüşe aittir. Son ayrıntılı bildirimden sonra kilometre arttıysa görünür. Sürüşsüz bir kilit yalnız "kilitlendi, her şey kapalı" mesajını verir. Kilometre değeri yollamayan araç, elindekini gösterir. Her ayar tek başına çalışır. Kapatmak için `config.json` içinde `false`, açmak için `true` yaz. Değişiklikten sonra servisi yeniden başlat.
  - `notify_trip`: son sürüşün süresi. Araç kendini kilitleyince (`LOCKED`) başlar, park edince kilit açılınca biter. 10 dakikadan kısa bir mola aynı sürüştür, yalnız mola sırasında bir bildirim gittiyse değil. O zaman sonraki sürüş yeni bir sürüştür. Kilit verisi olmayan araçta süre görünmez.
  - `notify_battery`: batarya seviyesi (yüzde) ve menzil (km). Attribute'lar akışta olmalı ([CarData portalı](02-cardata-portali.md) sayfasına bak). Bunları yollamayan araçta bir şey görünmez. Mil cinsinden menzil kilometreye çevrilir. `notify_battery_below_pct` ayarıyla (örneğin `30`) seviye ve menzil, yalnız seviye bu yüzdenin altındaysa görünür. Araç seviye yollamazsa görünmezler. Araç şarj olurken metin, seviyeyle birlikte şarj durumunu gösterir. Örnek: "(şarj oluyor %64)". Şarj durumu her zaman görünür, sürüş olmasa da ve her seviyede. Durumlar: "şarj oluyor", "şarj başlatılıyor", "şarj duraklatıldı", "şarj tamamlandı", "şarj hatası" ve "fiş takılı ama şarj olmuyor". `vehicle.drivetrain.electricEngine.charging.status` ve `vehicle.body.chargingPort.status` attribute'ları akışta olmalı. Araç şarja hazırlanırken (`INITIALIZATION`) bildirim, sonuç için en çok 30 saniye bekler.
- **Araca dönünce.** Bildirimden sonra bir kapı açılırsa kalan hatırlatmalar iptal olur. Aracı yeniden kilitlediğinde bir parça hala açıksa araç 2 dakika kilitli kaldıktan sonra yeni bir seri başlar. Bu 2 dakikada kilit açılırsa bekleme baştan başlar. Böylece aracın etrafında dolaşırken yaptığın kilit açma/kapama tek bildirime iner. Kilitlemeden ayrılırsan yeni seri normal beklemeden sonra başlar. Sürüşten sonraki ilk kilitte bildirim yine hemen gelir. Kapı açılmadan yapılan kilit açma ve kilitleme hiçbir şeyi değiştirmez. Anahtarın tuşu ya da araca yakın duran anahtar, örneğin valede, bunu birçok kez yapabilir.
- **Tek mesaj.** Bildirim, açık olan tüm parçaları sıralar. Aynı saate sahip parçalar saati paylaşır. Aynı saatteki camlar (ya da kapılar) adı da paylaşır. Örnek: "cam tavan (aralık) 15:45'ten beri, sol ve sağ ön cam ve sol ön kapı 16:54'ten beri". Dört cam birden açıksa "tüm camlar" yazar. En eski saat başta durur. Bir cam, tam açık mı kısmen açık mı olduğunu gösterir. Örnek: "sol ön cam (kısmen açık)". Araç cam için yalnız bu iki durumu yollar. Açıklığı santimetre ya da yüzde olarak yollamaz.
- **Başlıklar.** Açık parça bildiriminin başlığı kilit durumunu söyler. "MINI kilitlendi ama açık parça var": araç kilitli. "MINI kilitli değil, açık parça var": araç kilit durumunu yollar ve araç kilitli değil. "MINI'de açık parça var": araç kilit verisi yollamıyor. Hatırlatmanın başlığında "hala açık" yazar. Başlığın altındaki metin açık parçaları ve saatlerini söyler. Örnek: "Cam tavan (aralık) 13:48'den beri".
- **Her parçanın saati.** Bildirimde "13:48'den beri" gibi bir saat görürsün. Bu saat, programın o parçayı ilk kez açık gördüğü andır. Parça parktan önce de açıksa (sürüş sırasında veya önceki bir günden beri) saat, parkın başladığı andır: dışarıdan kilitleme ya da sürücünün indiği an. 10 dakikadan daha sonra yapılan bir kilit bu saati değiştirmez. Parça önceki bir günden beri açıksa tarih de yazar. Örnek: "6 Eki 13:48'den beri". Program yeniden başlarsa bu saatleri korur. `state.json` dosyasını ve son 24 saatin mesajlarını okur. Program 24 saatten uzun kapalı kaldıysa, daha uzun süredir açık olan bir parçanın saati okumanın başladığı an olarak görünür.
- **Yeni bir parça açılırsa.** Bekleme süresi dolunca yeni bir bildirim düşer. Bu bildirim de tüm açık parçaları sıralar.
- **Hepsini kapatırsan.** Tek bir mesaj gelir ve her şeyin kapandığını söyler. Mesaj, son parça kapandıktan 15 saniye sonra gelir. Bu 15 saniyede bir kapı açılırsa bekleme baştan başlar. Böylece aracı boşaltırken iki kapı arasındaki kısa boşlukta mesaj gelmez. Bu mesaj, daha önce bir bildirim gelmişse gelir. `lock_confirm` açıksa ve araca döndüysen (bir kapı açık parça bildiriminden sonra açıldıysa) gelmez. Parçanın kapandığını zaten biliyorsun. Bir sonraki kilitte "kilitlendi, her şey kapalı" mesajı gelir. Kapı açılmadan kapanan bir parça, örneğin konfor kapanması, bu mesajı yine verir. Program bu mesajı yalnızca bir parçanın kapandığını gördüğünde yollar. Veri gelmemesi "kapandı" anlamına gelmez. Yalnızca `CLOSED` ve `false` değerleri kapalı sayılır. Bilinmeyen bir değer durumu değiştirmez.
- **Yeniden yola çıkarsan.** Program eski bildirimi unutur. Bir sonraki parkta yeni bir bildirim gelebilir. Bir şey kalır: son bildirimde bir parça hala açıktı ve sonra onu kapattıysan, sürüşten sonra bile "Her şey kapandı" mesajı gelir. Sürüşten sonra mesaj sürüş sırasında değil, park edince gelir.
- **Birden fazla araç.** Akış, hesaptaki tüm araçların mesajlarını yollar. Program her aracı ayrı izler. Başlıkta aracın adı yazar: `vehicle_names` içindeki ad ya da VIN'in son 4 karakteri. Örnek: "MINI kilitlendi ama açık parça var (Countryman)".

## Bildirimde konum

Bu özellik isteğe bağlıdır ve varsayılan olarak kapalıdır. `notify_location` değeri `true` olunca üç tür bildirim aracın nerede olduğunu söyler: "kilitlendi, her şey kapalı", açık parça bildirimi ve hatırlatmalar. Metin yerin adıyla başlar. Bildirimde ayrıca konumu Google Haritalar'da açan bir link olur. "Her şey kapandı" mesajında ve sürüş başlangıcı mesajında yer yoktur. Özelliği açmak için `notify_location` değerini `true` yap ve yerlerini `places` listesine ekle. Başka park yerleri için sokak adı da istersen `location_lookup` değerini `true` yap. AVM gibi büyük bir herkese açık yerin adını istersen `location_lookup_poi` değerini de `true` yap. Sonra servisi yeniden başlat.

Pushover ile örnek:

> **MINI kilitlendi**
> 📍 Ev · Her şey kapalı. (sürüş 21 dk)

- **Veri.** Portal seçiminde iki konum alanı gerekir: `vehicle.cabin.infotainment.navigation.currentLocation.latitude` ve `.longitude`. Program aracın yolladığı son konumu kullanır. Test aracı, kilitle aynı saniyede konum yollar. 50 parkta (Aralık 2026) bu konum, parkın son konumundan en çok 9 m uzaktaydı. Bu yüzden bildirim konum için beklemez. Konum yoksa bildirimde yer adı ve link olmaz.
- **Link.** Pushover, metnin altında "Haritada aç" linkini gösterir. ntfy'de bildirime dokununca harita açılır. Link için API anahtarı gerekmez.
- **Ad.** Program adı şu sırayla arar:
  1. Senin `places` listen. Uzaklık `radius_m` değerine eşit ya da ondan küçükse konum o yerin içindedir. `radius_m` yoksa yarıçap 150 m olur. Konum iki yerin içindeyse daha yakın olan yer seçilir.
  2. OpenStreetMap, yalnız `location_lookup` değeri `true` iken. Ad "cadde, ilçe" biçimindedir. Cadde yoksa "mahalle, ilçe" olur. `location_lookup_poi` değeri `true` ise önce büyük bir herkese açık yerin adı gelir. Örnek: "UNIQ Istanbul". Büyük yerler şunlardır: AVM, üniversite, hastane, stadyum, park, müze, otel, istasyon, havalimanı ve birkaç tür daha. Yerin noktası araçtan en çok 500 m uzakta olmalı. Program mağaza, kafe ve benzeri küçük yerlerin adını hiç kullanmaz. Bir AVM'nin yanında yapılan denemede en yakın yerler, AVM'deki bir mağaza ve bir kafeydi.
  3. Ad yok. O zaman bildirimde yalnız link olur.
- **OpenStreetMap.** `location_lookup` açıksa program park konumunu herkese açık `nominatim.openstreetmap.org` sunucusuna yollar. Bunu yalnız konum `places` içindeki hiçbir yerin içinde değilse yapar. Senin yerlerinin konumu OpenStreetMap'e hiç gitmez. `location_lookup_poi` kapalıyken program sokağı sorar (zoom 17). Açıkken en yakın yeri sorar (zoom 18, katman `poi,address`). İkisi de tek istektir. Program 2 saniyede en çok bir istek yollar. Cevabı 5 saniye bekler ve yeniden denemez. Hata olursa bildirim adsız gider. Log'da `Place lookup failed: ...` satırı çıkar. Program en çok 200 adı bellekte tutar. Bu yüzden aynı noktadaki ikinci park istek yollamaz. Yeniden başlatma bu belleği siler. Adın dili `language` ayarından gelir. Herkese açık sunucunun kuralları [kullanım politikasında](https://operations.osmfoundation.org/policies/nominatim/) yazar. OpenStreetMap'ten gelen adlar: © OpenStreetMap katkıcıları, ODbL lisansı.
- **Gizlilik.** Harita linkinde koordinatlar var. Bu yüzden link taşıyan her bildirimle ntfy.sh ya da Pushover aracın konumunu alır. Log, bildirim metnini yer adıyla birlikte gösterir. Koordinatları ve linki hiç göstermez.
- **Dry run.** `tools/replay.mjs` OpenStreetMap'e istek yollamaz. Çıktısındaki adlar yalnız `places` listesinden gelir.
- **Testler.** Yazar özelliği 17 Aralık 2026'da Pushover ile bir iPhone'da denedi. Listedeki bir yerde yapılan kilit, yer adını ve harita linkini verdi. Listede olmayan bir AVM'de yapılan kilit, OpenStreetMap'ten sokak adını verdi. Aynı konum için yer düzeyinde elle yapılan istek "UNIQ Istanbul" verdi. `location_lookup_poi` ayarı ve ntfy linki bir telefonda henüz denenmedi. Programın testleri bunları sahte cevaplarla kontrol eder.

Yerlerini `config.json` dosyasına şu biçimde ekle:

```json
"places": [
  {"name": "Ev", "lat": 41.0, "lon": 29.0, "radius_m": 250},
  {"name": "Ofis", "lat": 41.1, "lon": 29.1}
]
```

Ad, 1 ile 40 karakter arası bir metindir. Enlem (`lat`) -90 ile 90 arasında bir sayıdır. Boylam (`lon`) -180 ile 180 arasında bir sayıdır. Yarıçap (`radius_m`) isteğe bağlıdır. Değeri 10 ile 5000 metre arasında bir sayıdır. Liste en çok 50 yer alır. Hatalı bir değer varsa program başlamaz. Hata mesajı alanın adını yazar, koordinatları göstermez. Bir yerin koordinatlarını bulmak için bilgisayarda Google Haritalar'da o yere sağ tıkla. Menünün ilk satırı enlemi ve boylamı gösterir.

## Bir şey ters giderse ne olur?

- **Token yenileme.** Akış parolası (ID token) 1 saat geçerli. Program parolayı süresi dolmadan 5 dakika önce yeniler. Yenileme anahtarı 2 hafta geçerli ve her yenilemede süresi uzar. Sunucu 2 haftadan uzun kapalı kalırsa yeniden giriş yapman gerekir.
- **Bağlantı kopması.** Sağlıklı bir bağlantı kapanırsa program 5 saniye sonra yeniden bağlanır. Bağlantı art arda kısa sürede koparsa bekleme süresi 60 saniyeye kadar ikiye katlanır. BMW, kısa sürede çok sayıda bağlantı denemesini sınırlar.
- **Yeniden başlama.** Program açık parçaları, kilometreyi ve yolladığı bildirimleri `state.json` dosyasına yazar. Bildirimden hemen sonra, diğer durumlarda en çok dakikada bir yazar. Açılışta `state.json` dosyasını ve son 24 saatin mesajlarını okur. Aynı bildirim ikinci kez gitmez. Geçmişteki bozuk bir satırı atlar.
- **Geçmiş dosyası.** `messages.jsonl` 100 MB'a kadar büyür. Sonra `messages.jsonl.1` olur ve yeni bir dosya başlar. Program en çok iki dosya (200 MB) tutar. Gün sınırı yoktur: kaç günün sığacağı, aracın ne kadar veri yolladığına bağlıdır. 64 KB'tan büyük bir mesaj kaydedilmez.
- **Bellek.** Program yaklaşık 40 MB kullanır. En çok 250 MB kullanabilir. Bunu aşarsa systemd yalnız programı yeniden başlatır. Takas dosyası, bellek dolsa da sunucuya erişilebilmesini sağlar.
- **Takılan program.** Program 30 saniyede bir systemd'ye çalıştığını bildirir (watchdog). Ana döngüsü 10 dakika durursa systemd servisi yeniden başlatır.
- **ntfy bildirimi kabul etmezse.** ntfy'ye ulaşılamazsa ya da ntfy bir HTTP hatasıyla yanıt verirse program bildirimi gönderilmiş saymaz. HTTP 2xx dönen ama mesaj kimliği içermeyen bir yanıt da hata sayılır. İlk yeniden deneme yaklaşık 30 saniye sonra gelir. Temel bekleme her hatada iki katına çıkar ve 10 dakikada durur. Program buna yüzde 20'ye kadar rastgele bir sapma ekler. Bu yüzden en uzun bekleme yaklaşık 12 dakikadır. Program her denemeden önce bildirimin hala gerekip gerekmediğini yeniden kontrol eder. Kilit onayının süresi kilitten 10 dakika sonra dolar. Kapanan bir parça için uyarı gerekmez. Araçtan veri gelmediğini söyleyen bildirim ise bir hatadan sonra sabit 10 dakika bekler.
- **"Gönderildi" ne demek?** ntfy mesajı kabul edince (HTTP 2xx ve bir mesaj kimliği) program bildirimi gönderilmiş sayar. Program, telefonun bildirimi alıp almadığını göremez. Mesajı yeniden yollamaz. Program bu durumu hemen kaydeder. Araçtan veri gelmediğini söyleyen bildirimde ise durumu yaklaşık 1 dakika içinde kaydeder. Program yeniden başlasa da bildirim normalde tekrar gitmez. Hatırlatmalar teslime göre değil, kendi zamanlarına göre gelir. ntfy teslim onayı vermez. ntfy'nin bir mesajı tuttuğunu görmek için `sudo mini-watch ntfy-check <id>` komutunu kullan. Mesaj kimliğini `Notification accepted by ntfy` log satırında bulursun. Bkz. [Kaybolan bildirimler](03-ntfy.md#kaybolan-bildirimler).
- **Abonelik hatası.** Akış aboneliği reddederse program bağlantıyı kapatır ve yeniden bağlanır.
- **Her mesajda tam durum.** Araç, seçtiğin tüm attribute'ları her mesajda yollar. Kaybolan bir mesaj, bir durumu uzun süre gizlemez.

## İleride yeni olaylar

Program yalnızca kapıları, camları, cam tavanı, bagajı ve kaputu izliyor. CarData'da daha fazla attribute var. Yeni bir olay için kodda değişiklik gerekir. İstersen bir issue aç ve talebini yaz.

## Teknik ayrıntılar

| Öğe | Değer |
|---|---|
| Giriş | PKCE'li OAuth 2.0 Device Code Flow, `customer.bmwgroup.com/gcdm/oauth` |
| Kapsamlar | `authenticate_user openid cardata:streaming:read cardata:api:read`. BMW'nin rehberi iki CarData kapsamını da istiyor. Program yalnızca akışı kullanır ve erişim token'ını saklamaz. Yalnız akış kapsamıyla giriş denenmedi. |
| Akış | MQTT 3.1.1, `customer.streaming-cardata.bmwgroup.com:9000`, TLS 1.3 şart |
| MQTT kullanıcı adı ve parolası | GCID ve ID token |
| Konu | `<GCID>/+` (hesaptaki tüm araçlar) |
| Keepalive | 30 saniye. Broker, 60 saniyelik keepalive'e sahip bağlantıyı kapatır. |
| QoS | 0. Broker yalnızca QoS 0 destekler. |

macOS'un sistem Python'u LibreSSL kullanır ve TLS 1.3 desteklemez. Program bu yüzden Node.js ile yazıldı.

**Sıradaki adım:** [Hızlı kurulum](00-hizli-kurulum.md) sayfasına geç.
