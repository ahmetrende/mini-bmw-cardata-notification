# İsteğe bağlı: ntfy yerine Pushover

[English](../en/06-pushover.md) · [README](../../README.tr.md)

Bu sayfa isteğe bağlı. Program bildirimleri varsayılan olarak ntfy ile yollar. Tek bir ayar, servisi Pushover'a, iki servise birden ya da hiçbir servise çevirir.

**Durum.** Programdaki kısım hazır ve testleri var. Yazar adımları 31 Ekim 2026'da **bir iPhone'da** denedi. Bunlar hesap, uygulama, anahtarlar, `pushover-test` ve gerçek bildirimlerle `both` modu. `pushover` ve `off` modları, Android ve ikinci bir telefon **henüz bir telefonda denenmedi**. Bu sınırı olan her adımda bir not var. Bu sayfadaki Pushover servisiyle ilgili bilgiler pushover.net ve destek sayfalarından geliyor. Yazar bunları 31 Ekim 2026'da kontrol etti. Hala açık olan bir bilgide not var.

## Pushover ne zaman işe yarar?

[Pushover](https://pushover.net), kendi telefon uygulaması olan ücretli bir bildirim servisi.

- ntfy teslim onayı vermez. Yazarın kurulumunda bazı bildirimler telefonda görünmedi. Bkz. [Kaybolan bildirimler](03-ntfy.md#kaybolan-bildirimler).
- iPhone'da ntfy.sh push'u Google Firebase ve Apple üzerinden yollar. Kaynak: ntfy yapılandırma rehberi. Pushover push'u doğrudan Apple'a yollar. Pushover destek sayfası "Notification storage and delivery" bölümüne göre Pushover her mesajı, telefon onaylayana kadar kendi sunucusunda tutar. Push kaybolursa uygulama, açtığında mesajı indirebilir.
- İki servisi birlikte kullanabilirsin (`both`). Bir servisin kaybettiği bildirim, diğer servisten yine gelebilir. İki uygulamanın da kurulu olduğu bir telefon her bildirimi iki kez gösterir.
- ntfy senin için iyi çalışıyorsa ntfy'yi kullanmaya devam et. Bu sayfaya ihtiyacın yok.

pushover.net'e göre yalnız acil öncelik bir alındı onayı verir. Program bu önceliği kullanmaz. Program, ntfy'de olduğu gibi, Pushover mesajı kabul edince bildirimi gönderilmiş sayar.

## Ücret

- pushover.net'e göre Pushover'ın 30 günlük ücretsiz bir deneme süresi var. Sayfa, 30 günün ne zaman başladığını yazmıyor.
- pushover.net'e göre uygulama sonra her platform (örneğin iPhone) için bir kez 4,99 USD tutar. Lisans, o platformdaki kendi cihazlarının hepsini kapsar. Bir lisans birden fazla kişi için geçmez.
- Pushover'ın fiyat destek sayfasına göre deneme bittikten sonra 24 saat içinde lisans almazsan Pushover cihazına bildirim yollamayı durdurur. Bildirim alan her kişinin kendi lisansı gerekir.
- Lisansı kullanıcı kendisi satın alır. Bir yapay zeka aracı bu adımı yapmamalı.

## Servis seçimi

| Ayar | Varsayılan | Anlamı |
|---|---|---|
| `notify_service` | `ntfy` | Tüm bildirimleri yollayan servis: `ntfy`, `pushover`, `both` veya `off`. Aşağıdaki tablo her değeri gösteriyor. |
| `pushover_token` | boş | Pushover uygulamanın API token'ı. 30 harf ve rakam. Gizli tut. |
| `pushover_user` | boş | Pushover kullanıcı anahtarın (user key) ya da bir teslim grubu anahtarı (delivery group key). 30 harf ve rakam. Gizli tut. |
| `pushover_sounds` | `{}` | Her bildirim türü için ses. Bkz. [Sesler](#sesler). |

| `notify_service` değeri | Bildirimler nereye gider | Programın istediği ayarlar |
|---|---|---|
| `ntfy` (varsayılan) | ntfy | `ntfy_topic` |
| `pushover` | Pushover | `pushover_token` ve `pushover_user` |
| `both` | ntfy'ye ve Pushover'a, aynı anda | `ntfy_topic`, `pushover_token` ve `pushover_user` |
| `off` | Hiçbir yere. Program metni log'a yazar. | Hiçbiri |

`ntfy` ve `off` seçiliyken program `pushover_token` ve `pushover_user` ayarlarını kullanmaz. `pushover` ve `off` seçiliyken program `ntfy_topic` ayarını kullanmaz.

**`pushover` ve `off` seçiliyken de `ntfy_topic` ayarını `config.json` içinde tut.** `ntfy-test` bu ayarı ister. Pushover'dan önceki bir sürüme dönüş (`sudo bash deploy/install.sh --rollback`) de bu ayarı ister. O eski sürüm `notify_service` ayarını tanımaz. Bildirimleri ntfy ile yollar ve `ntfy_topic` olmadan başlamaz. `pushover` veya `off` seçiliyken `ntfy_topic` boş ya da geçersizse `sudo mini-watch doctor` bir `WARN` satırı gösterir.

## 1. Hesabı ve anahtarları oluştur

**31 Ekim 2026'da bir iPhone'da denendi.** Sitedeki ve uygulamadaki adlar farklı olabilir.

1. [pushover.net](https://pushover.net) sitesini aç ve bir hesap oluştur. Bu adımı yalnız kullanıcı yapar.
2. Telefona **Pushover** uygulamasını kur. Aynı hesapla giriş yap. Deneme süresi muhtemelen uygulamaya giriş yapınca başlar.
3. Uygulama izin isteyince bildirimlere izin ver.
4. pushover.net'te **Your User Key** alanını bul. Anahtarı kopyala. Bu, `pushover_user` ayarının değeri.
5. pushover.net'te bir uygulama oluştur (**Create an Application/API Token**). Ona bir ad ver, örneğin `MINI`. **API Token** değerini kopyala. Bu, `pushover_token` ayarının değeri.

İki anahtarı da parola gibi sakla. Onları sohbete, commit'e veya ekran görüntüsüne koyma.

## 2. Anahtarları config.json dosyasına yaz

```bash
sudo nano /var/lib/mini-watch/config.json
```

Dosyanın ilk satırında yalnız `{` var. Yeni satırları bu satırın hemen altına, dosyanın başına ekle. Eklediğin her satır virgülle biter. Diğer satırları değiştirme.

Dosyada `notify_service` satırı yoksa şu üç satırı ekle. Kendi anahtarlarını kullan. `{` satırı dosyada zaten var. Onu tekrar ekleme:

```json
{
  "notify_service": "ntfy",
  "pushover_token": "YOUR-PUSHOVER-API-TOKEN",
  "pushover_user": "YOUR-PUSHOVER-USER-KEY",
```

Dosyada `notify_service` satırı zaten varsa ikinci bir tane ekleme. Yalnız `pushover_token` ve `pushover_user` satırlarını ekle. `notify_service` şimdilik `ntfy` kalsın.

Kaydetmek için `Ctrl+O`, `Enter`, `Ctrl+X` tuşlarına bas.

Servis `config.json` dosyasını yalnız başlarken okur. Dosyadaki bir hata, servisi bir sonraki başlangıçta durdurur. Sunucu yeniden başlayınca da durdurur. Bu yüzden dosyayı şimdi kontrol et. Çıktıda `FAIL` satırı olmamalı:

```bash
sudo mini-watch doctor --offline
```

Çıktı `config.json` dosyasının geçerli bir JSON olmadığını söylerse tırnakları ve virgülleri kontrol et. `notify_service` değeri `ntfy` olduğu sürece servis anahtarları kullanmaz. Bu yüzden servisi şimdi yeniden başlatman gerekmez.

## 3. Deneme bildirimi yolla

**31 Ekim 2026'da bir iPhone'da denendi.**

```bash
sudo mini-watch pushover-test
```

Komut, Pushover ile gerçek bir bildirim yollar. `notify_service` değeri `ntfy` iken de çalışır. Böylece Pushover'ı geçiş yapmadan önce deneyebilirsin.

- İyi sonuç: Çıktıda istek kimliğiyle (request id) birlikte `Notification accepted by Pushover` satırı görünür. Son satır `Result: Pushover accepted the test notification. Check the phone.` olur. Program "🚗 MINI deneme bildirimi" başlığını ve "Bildirim çalışıyor" metnini yollar. `language` değeri `en` ise "🚗 MINI test" ve "Notifications work" yollar. iPhone'da deneme bildirimi başlık ve metinle geldi.
- Kötü sonuç: Son satır `Result: Pushover did not accept the test notification. See the line above.` olur. Sebep bir üstteki satırda yazar. Bkz. [Sorun giderme](#sorun-giderme).
- `config.json` içinde eksik ya da hatalı bir anahtar varsa komut bildirim yollamadan durur. Hata mesajı ayarın adını söyler. Değeri göstermez.

## 4. Pushover'a geç

**31 Ekim 2026'da bir iPhone'da `both` değeriyle denendi.** Tek başına `pushover` değeri henüz bir telefonda denenmedi.

1. `config.json` dosyasını aç (2. bölüm). `"notify_service"` satırında `"ntfy"` değerini `"pushover"` yap. Satırın diğer karakterlerini değiştirme.
2. Yeniden başlatmadan önce dosyayı kontrol et. Çıktıda `FAIL` satırı olmamalı:

```bash
sudo mini-watch doctor --offline
```

3. Servisi yeniden başlat:

```bash
sudo systemctl restart mini-watch
```

4. Log'a bak. Yeniden başlatmadan sonra `Notification service: Pushover.` satırı görünür.

```bash
sudo journalctl -u mini-watch -n 20 --no-pager
```

5. Kurulumu kontrol et. Çıktıda `FAIL` satırı olmamalı. Kontrol, anahtarların geçerli olup olmadığını Pushover'a sorar. Bildirim yollamaz. Pushover seçiliyken ntfy sunucusundaki bir sorun `FAIL` olarak değil, `WARN` olarak görünür. Boş bir `ntfy_topic` de `WARN` olarak görünür.

```bash
sudo mini-watch doctor
```

Program başlamazsa log hatalı ayarı gösterir. Ayarı düzelt ve servisi yeniden başlat.

**İki servis birden.** ntfy ve Pushover ile aynı anda bildirim yollamak için 1. adımda `"pushover"` yerine `"both"` yaz. Diğer adımlar aynı kalır. Yeniden başlatmadan sonra log `Notification service: ntfy and Pushover.` satırını gösterir. Yalnız bir telefonda Pushover varken `both` kullan. Diğer telefon ntfy ile devam eder. `both` seçiliyken ntfy sorunu ve boş `ntfy_topic`, `sudo mini-watch doctor` çıktısında `WARN` değil `FAIL` satırı olur.

**Bildirim yok.** Tüm bildirimleri bir süre durdurmak için `"off"` yaz. Yeniden başlatmadan sonra log `Notification service: off. The program sends no notification.` satırını gösterir. `sudo mini-watch doctor` komutu bir `WARN` satırı gösterir. Program, `off` seçiliyken de her bildirimi gönderilmiş sayar. Kaçırılan bildirimleri sonradan yollamaz. Program açık parçaların durumunu da saklar. Zamanı gelmiş bir hatırlatma, ayarı geri çevirdikten sonra gelebilir. Sonradan kapanan bir parça için "her şey kapalı" bildirimi de gelebilir.

## 5. ntfy'ye geri dön

1. `config.json` dosyasını aç. `"notify_service"` satırında değeri (`"pushover"`, `"both"` veya `"off"`) `"ntfy"` yap. Satırın diğer karakterlerini değiştirme.
2. Yeniden başlatmadan önce dosyayı kontrol et: `sudo mini-watch doctor --offline`. Çıktıda `FAIL` satırı olmamalı.
3. Servisi yeniden başlat: `sudo systemctl restart mini-watch`.

ntfy servisi `ntfy_topic` ayarını ister. Bu ayarı sildiysen yeniden başlatmadan önce tekrar yaz. Bu ayar olmadan program başlamaz. Pushover anahtarları `config.json` içinde kalabilir. `ntfy` seçiliyken program onları kullanmaz.

## Sesler

Varsayılan olarak Pushover uygulaması her bildirimde kendi varsayılan sesini çalar. `pushover_sounds` ayarı, her bildirim türü için bir ses seçer. Yalnız Pushover bu ayarı kullanır. ntfy mesajında ses ayarı yok.

Örnek. Bir parça açık: `echo` sesi. Her şey kapalı: varsayılan ses.

```json
  "pushover_sounds": {"open": "echo", "still_open": "echo"},
```

- Türler: `open` (parça açık), `still_open` (parça hala açık), `closed` (her şey kapandı), `locked` (kilitlendi, her şey kapalı), `silence`, `test` ve `drive_start` (araç hareket etmeye başladı). Listede olmayan tür, Pushover uygulamasının varsayılan sesini kullanır.
- Değer, bir Pushover sesinin adıdır. Örnek: `echo`, `siren` veya `magic`. pushover.net'e göre adlar: `pushover`, `bike`, `bugle`, `cashregister`, `classical`, `cosmic`, `falling`, `gamelan`, `incoming`, `intermission`, `magic`, `mechanical`, `pianobar`, `siren`, `spacealarm`, `tugboat`, `alien`, `climb`, `persistent`, `echo`, `updown`, `vibrate` ve `none`. `none` değeri sessiz demektir. Uygulamanın Pushover hesabına yüklediğin özel bir ses de çalışır. Adını yaz.
- Satırı `config.json` dosyasına 2. bölümdeki anahtarlar gibi ekle: `{` satırının hemen altına. Satır virgülle biter. Sonra `sudo mini-watch doctor --offline` komutunu çalıştır. Sonra servisi yeniden başlat.
- Yanlış bir tür ya da yanlış biçimli bir ad programı başlangıçta durdurur. Log sebebi gösterir.
- `sudo mini-watch doctor` Pushover'dan ses listesini ister. Pushover'ın tanımadığı bir ad `WARN` olarak görünür.
- Yanlış bir ad bildirimi kaybettirmez. Pushover sesi, sesi adıyla belirten bir yanıtla reddederse program bildirimi varsayılan sesle yeniden yollar. Log'da bir satır bunu söyler. Her bildirim o zaman iki istek gerektirir, bu yüzden adı düzelt.
- Öncelik değişmez. "Parça açık" bildirimi 1 önceliğiyle gider. Ses ve öncelik iki ayrı ayardır.
- **Bir iPhone'da denendi.** Yazar gerçek bildirimlerde `echo` (`open`, `still_open`) ve `bike` (`drive_start`) seslerini duydu (13 Aralık 2026'da teyit edildi). Reddedilen sesten sonra varsayılan sesle yeniden yollama yalnız sahte veriyle test edildi.

## Neler aynı kalır?

- Varsayılan servis `ntfy`. `notify_service` içermeyen bir `config.json` eskisi gibi çalışır.
- ntfy kısmı değişmez. `ntfy-test`, `ntfy-check` ve `ntfy_*` ayarları eskisi gibi çalışır. Bunlar her zaman ntfy kullanır.
- Metinler, bekleme süreleri, hatırlatmalar ve yeniden denemeler ntfy ve Pushover için aynı. `both` seçiliyken bir servisin başarısızlığı yeniden denemeye yol açmaz (Sınırlar bölümüne bak).
- Pushover'da da emoji `ntfy_tags` ayarından gelir. Program Pushover'a etiket yollamaz. Emojiyi başlığın başına koyar.
- Program şu etiket adlarını tanır: `warning` (⚠️), `rotating_light` (🚨), `white_check_mark` (✅), `lock` (🔒), `grey_question` (❔), `blue_car` (🚙), `car` (🚗). Başka bir etiket adı emoji vermez.
- "Açık parça var" ve "hala açık parça var" bildirimleri Pushover'da 1 (yüksek) önceliğini alır. Diğer bildirimler 0 (normal) önceliğini alır.
- Başlık en çok 250 karakter olur. Metin en çok 1024 karakter olur. Daha uzun bir metin "…" ile biter.
- `ntfy-check` yalnız ntfy için çalışır. Bir Pushover mesajının ntfy kimliği değil, istek kimliği (request id) var.
- `tools/replay.mjs` aracı `pushover` seçiliyken de bir şey yollamaz.

## Sorun giderme

| Log satırı | Anlamı |
|---|---|
| `Notification accepted by Pushover: ... (request <id>, HTTP 200)` | Pushover bildirimi kabul etti. Bu bir teslim onayı değil. |
| `Notification not confirmed by Pushover: ...` | Pushover HTTP 2xx ile yanıt verdi ama yanıtta istek kimliği yok. Program bildirimi gönderilmiş saymaz. ntfy'de olduğu gibi daha sonra yeniden dener. `both` seçiliyken yalnız ntfy de başarısız olduysa yeniden dener. |
| `Notification failed: HTTP 400 from Pushover` veya `HTTP 401 from Pushover` | Pushover mesajı reddetti. Bir anahtar hatalı olabilir. `sudo mini-watch doctor` komutunu çalıştır. `both` seçiliyken Pushover sözcüğü olmayan bir satır (örneğin `Notification failed: HTTP 503`) ntfy'den gelir. |
| `Notification failed: HTTP 429 from Pushover` | Pushover mesajı reddetti. Olası bir sebep, Pushover'ın bir sınırı. Program daha sonra yeniden dener. |
| `Notification failed: HTTP 307 from Pushover, a redirect. ...` | Pushover bir yönlendirmeyle (redirect) yanıt verdi. İstekte token var. Bu yüzden program yönlendirmeyi izlemez. Daha sonra yeniden dener. |
| `Notification failed: no answer from Pushover (...)` veya `Notification failed: no answer from Pushover in 15 seconds` | Sunucu Pushover'a ulaşamadı ya da Pushover zamanında yanıt vermedi. Parantez içindeki metin hata kodu. Program daha sonra yeniden dener. |
| `Set "pushover_token" ...` veya `"pushover_user" must have 30 letters and digits ...` | Program başlamadı. `config.json` içindeki bir anahtar eksik ya da hatalı. Metin değeri göstermez. |
| `"notify_service" must be "off", "ntfy", "pushover" or "both" ...` | Program başlamadı. `config.json` içindeki değeri düzelt. |
| `ntfy did not accept the notification. The other service did, so the program does not try again.` (veya `Pushover did not ...`) | Yalnız `both` seçiliyken görünür. Bir servis bildirimi kabul etti, diğeri etmedi. Daha önceki bir satır sebebi söyler. Program bildirimi gönderilmiş sayar. |
| `Pushover did not accept the sound "echo". The program sends this notification with the default sound.` | Pushover ses adını reddetti. Program bildirimi ses seçmeden, varsayılan sesle yeniden yolladı. `pushover_sounds` içindeki adı kontrol et. `sudo mini-watch doctor` Pushover'ın tanımadığı sesleri söyler. |

Yeniden denemeler ntfy ile aynı kurallara uyar. [Programı çalıştır ve güncelle](05-isletim.md#log-satırları-ne-anlama-gelir) sayfasındaki `Notification failed` satırına bak.

## Sınırlar

- **Telefon testleri.** Yazar Pushover'ı 31 Ekim 2026'da bir iPhone'da `both` moduyla denedi. Deneme bildirimi ve gerçek bildirimler telefona iki servisten de geldi. `pushover` ve `off` modları, Android ve ikinci bir telefon henüz bir telefonda denenmedi. Programdaki kısmın testleri yalnız sahte bir Pushover yanıtı kullanır.
- **Acil öncelik henüz yok.** Pushover'ın bir acil (emergency) önceliği (2) var. pushover.net'e göre bu öncelik, sen onaylayana kadar bildirimi tekrarlar ve bir alındı onayı (receipt) verir. Program bunu kullanmaz. Bu, ileride eklenebilecek bir adım.
- **Teslim grupları.** Program `pushover_user` alanında bir teslim grubu anahtarını kabul eder. pushover.net'e göre bir grup anahtarı, kullanıcı anahtarının yerine çalışır. Uygulamanın sahibi bir abonelik bağlantısı paylaşır ve her kişi bu bağlantıyı açıp abone olur. Gruba giden bir mesaj, aylık limitte her üye için ayrı sayılır. Destek sayfası, bir üyenin kendi Pushover hesabına ve kendi lisansına ihtiyacı olup olmadığını yazmıyor. Grupla ilgili hiçbir adım henüz bir telefonda denenmedi.
- **Aylık limit.** pushover.net'e göre ücretsiz bir hesap ayda 10.000 mesaj yollayabilir. Program günde birkaç mesaj yollar.
- **Eski sürüme dönüş.** Pushover'dan önceki bir sürüm bildirimleri ntfy ile yollar ve `ntfy_topic` ister. `pushover` değerini bilen ama `both` ve `off` değerlerini bilmeyen bir sürüm, `notify_service` değeri `both` veya `off` iken başlamaz. Eski sürüme dönmeden önce `notify_service` değerini `ntfy` veya `pushover` yap. Bkz. [Servis seçimi](#servis-seçimi).
- **Hata yanıtından sonra yeniden deneme.** Pushover HTTP 4xx ile yanıt verirse program normal bekleme süreleriyle yeniden dener ([Programı çalıştır ve güncelle](05-isletim.md#log-satırları-ne-anlama-gelir) sayfasına bak). pushover.net'e göre 4xx yanıtı, aynı isteğin işe yaramayacağı anlamına gelir. Kısa sürede çok sayıda başarısız istek, sunucunun IP adresini bir süre engeller. İki deneme arasındaki bekleme 30 saniyeden 10 dakikaya kadar uzar. Bu yüzden risk düşük. Log'da tekrar eden reddetmeler görürsen ntfy'ye geri dön.
- **İki servis.** `both` seçiliyken bir servis bildirimi kabul edince bildirim gönderilmiş sayılır. Diğer servis başarısız olursa program yeniden denemez. O servis bu bildirimi kaçırır. İki servis de başarısız olursa program, tek servisteki gibi yeniden dener. Yeniden deneme iki servise birden gider.
- **Gizlilik.** Bildirimler Pushover sunucularından geçer. Metinde plaka ya da VIN yok. `notify_location` açık değilse konum da yok. Açıksa bildirimde yer adı ve koordinatları taşıyan bir harita linki olur. Bkz. [Bildirimde konum](01-nasil-calisir.md#bildirimde-konum).

**Sıradaki adım:** [Programı çalıştır ve güncelle](05-isletim.md) sayfasına geri dön.
