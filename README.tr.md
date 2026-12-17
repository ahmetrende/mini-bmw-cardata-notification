# mini-bmw-cardata-notification

**MINI ya da BMW'nde bir kapı, cam, cam tavan, bagaj veya kaput açık kalırsa telefonuna bildirim düşer.**

[English README](README.md)

Başlamak için: [hızlı kurulum](docs/tr/00-hizli-kurulum.md). Bir yapay zeka kodlama aracı kurulumu [AGENTS.md](AGENTS.md) ile senin yerine yapabilir. Girişleri, şartları ve onayları sen yaparsın.

## Ne işe yarar?

Program, BMW Group'un CarData servisinden araç verisini okur. Aracı park edip bir parçayı açık unutursan telefonuna bildirim düşer.

Örnek bildirim:

> **MINI kilitlendi ama açık parça var**
> Cam tavan (aralık) 13:48'den beri, sağ ön cam 13:50'den beri

Program yalnızca veri okur. Araca hiçbir komut yollamaz.

## Hangi araçla test edildi?

| Öğe | Değer |
|---|---|
| Araç | **MINI Countryman E (U25)** |
| Ülke | Türkiye |
| Telefon | iPhone. Android'de denenmedi. [Telefon notlarına](docs/tr/03-ntfy.md#telefon-notları) bak. |
| Sunucu | Google Cloud ücretsiz sunucu (e2-micro, Ubuntu 24.04) |

Diğer MINI ve BMW modelleri de çalışabilir ama **garanti yok.** Her model farklı veri yollar. Programın hangi veriye ihtiyaç duyduğunu [Nasıl çalışır](docs/tr/01-nasil-calisir.md) sayfasında bulabilirsin.

## Proje durumu

Bu proje çok yeni. Henüz kimsenin fark etmediği hatalar olabilir. Yazar projeyi yalnızca tek bir araçla test etti.

Program kapıları, camları, cam tavanı, bagajı ve kaputu izliyor. CarData'da daha fazla veri var, örneğin alarm durumu. İleride yeni olaylar eklenebilir. Ayarlar ve davranışlar sürümler arasında değişebilir.

Bir hata mı buldun ya da yeni bir olay mı istiyorsun? Bu depoda bir issue aç.

## Kurulum

[Hızlı kurulum](docs/tr/00-hizli-kurulum.md) tek sayfadır. MINI portalında CarData'yı açarsın ve telefona ntfy uygulamasını kurarsın. Sonra tek bir script ücretsiz sunucuyu açar ve programı başlatır.

Elle kurulum bütün ayrıntıları içerir: [CarData portalı](docs/tr/02-cardata-portali.md), [ntfy uygulaması](docs/tr/03-ntfy.md) ve [sunucu](docs/tr/04-sunucu-kurulumu.md). Kurulumdan sonra [Programı çalıştır ve güncelle](docs/tr/05-isletim.md) ve [Nasıl çalışır?](docs/tr/01-nasil-calisir.md) sayfalarını oku.

## Başlamadan önce neler lazım?

- Bağlantılı bir MINI veya BMW. Araç, MINI ya da My BMW uygulamasında görünmeli. Ana kullanıcı da sen olmalısın.
- O uygulamanın hesabı (MINI ID veya BMW ID).
- ntfy uygulamasını kuracağın bir telefon (iPhone veya Android).
- Bir Google hesabı ve ödeme kartı. Google, kayıt sırasında kart ister. Sunucu ücretsiz sınırlar içinde kalır.
- Tarayıcısı olan bir bilgisayar.

## Bildirim ne zaman düşer?

| Durum | Bildirim |
|---|---|
| Aracı park edip indin, bir parça açık kaldı | 10 dakika sonra. Aracı kilitlersen hemen (`comfort_close_wait` açıksa yaklaşık 45 saniye sonra). |
| Parça hala açık | İlk bildirimden 30 ve 90 dakika sonra hatırlatma. Sonra başka yok. Araca dönünce durur. |
| Her şeyi kapattın | "Her şey kapandı" diyen tek bir mesaj. Araca döndüysen ve `lock_confirm` açıksa gelmez: bir sonraki kilit bunu söyler. |
| Aracı kilitledin ve her parça kapalı | İsteğe bağlı (`lock_confirm`): "kilitlendi, her şey kapalı". Sistemin çalıştığını gösterir. |
| Araç yolda | Bildirim yok. İsteğe bağlı (`notify_drive_start`): araç hareket etmeye başlayınca ya da 100 m hareket edince (konum alanlarıyla) başlangıç saatiyle tek bir mesaj. |

Tek bildirim, açık olan tüm parçaları sıralar. Aynı saate sahip parçalar saati paylaşır. Süreleri `config.json` dosyasından değiştirebilirsin.

İsteğe bağlı (`notify_location`): bildirimler aracın nerede olduğunu bir harita linkiyle gösterir. Örnek: "📍 Ev · Her şey kapalı." Ad, senin yer listenden ya da OpenStreetMap'ten gelir. Bkz. [Bildirimde konum](docs/tr/01-nasil-calisir.md#bildirimde-konum).

Bildirimler birden fazla telefona gelebilir. Her telefon aynı konuya abone olur. Bkz. [Birden fazla telefon](docs/tr/03-ntfy.md#birden-fazla-telefon).

İsteğe bağlı: Program bildirimleri ntfy yerine Pushover ile ya da iki servisle birden yollayabilir. Servisi tek bir ayar (`notify_service`) değiştirir. Varsayılan servis ntfy olarak kalır. Yazar adımları bir iPhone'da denedi. Android'de ve ikinci bir telefonda denenmedi. Bkz. [Pushover](docs/tr/06-pushover.md).

## Sınırlar

- **Kilit durumu her araçta yok.** Test edilen araç merkezi kilit bilgisini (`vehicle.cabin.door.status`) yolluyor. Program böylece aracı kilitlediğini ve aracın yolda olduğunu anlar. Bu bilgi yoksa yalnızca "park edildi ve açık" durumuna bakar.
- **Test edilen araç kontak ve hız bilgisi yollamıyor.** Program, aracın yolda olduğunu kilometre sayacından ve kilitten anlar.
- **Kilitlemezsen bildirim, sürücü kapısı açıldıktan 10 dakika sonra gelir.** Araç ilk kilometre verisini yola çıktıktan yaklaşık 3 dakika sonra, en geç 10 dakikada yollar. Daha kısa bir bekleme, yola çıkarken yanlış bildirim üretir.
- **Sürücü kapısı açılmadan uzun süre durursan** (30 dakika veya daha fazla) araç park edilmiş sayılır.
- **Teslim garantisi yok.** Bir bildirim ntfy.sh ile telefon arasında kaybolabilir. ntfy teslim onayı vermez. Yazarın kurulumunda 19 gün içinde 4 bildirim yazarın telefonunda görünmedi. Bu, yazarın tek bir kurulumdaki gözlemi. Genel bir kayıp oranı değil. Bkz. [Kaybolan bildirimler](docs/tr/03-ntfy.md#kaybolan-bildirimler).
- **Hesap başına tek bağlantı var.** Programı aynı hesapla iki yerde çalıştırma.
- **BMW servisi değiştirebilir.** Program habersiz çalışmayı bırakabilir.

## Gizlilik ve güvenlik

- `config.json` ve `tokens.json` yalnızca sunucunda durur. Bu depoda yoktur.
- `tokens.json`, araç hesabına okuma erişimi verir. Dosyayı kimseyle paylaşma.
- ntfy konu adı parola gibi davranır. Uzun ve rastgele bir ad seç.
- Pushover kullanıyorsan `config.json` içindeki token ve kullanıcı anahtarı da gizlidir.
- Bildirimler ntfy.sh sunucusundan ya da Pushover'ı seçersen Pushover'dan geçer. Metinde plaka ya da VIN yoktur. `notify_location` ayarını açmazsan konum da yoktur.
- Portal seçiminde iki konum alanı varsa program aracın konumlarını sunucundaki `messages.jsonl` dosyasına yazar. Bunu istemiyorsan alanları seçme.
- `notify_location` açıksa bildirimde yer adı ve koordinatları taşıyan bir harita linki olur. `location_lookup` açıksa program, yer listende olmayan bir parkın konumunu OpenStreetMap'e yollar.
- Sunucu dışarıdan gelen hiçbir bağlantıyı kabul etmez. SSH yalnızca Google IAP tüneliyle açılır.
- Erişimi istediğin zaman kapatabilirsin. MINI portalında "Delete stream" ve "Delete Client" düğmelerine bas.

## Sorumluluk reddi

Bu proje resmi değildir. BMW Group ve MINI projeyi desteklemez. BMW, MINI ve CarData, sahiplerinin ticari markalarıdır. Projenin onlarla bir bağı yoktur.

Programı kendi sorumluluğunda kullanırsın. Güvenlikle ilgili bir konuda tek kontrol yöntemin bu program olmasın. Portaldaki CarData kullanım şartlarına uy.

## Geliştiriciler ve yapay zeka araçları için

Bir yapay zeka aracı kurulumda yardım edebilir. Ona bu repoyu ver. Araç [AGENTS.md](AGENTS.md) dosyasını okur. Giriş, kart ve onay adımlarını kullanıcı yapmalı.

```bash
npm ci
npm test
```

Testler sahte araç verisiyle çalışır. Hesap gerekmez. Issue ve pull request açabilirsin.

## Lisans

[MIT](LICENSE)

**Sıradaki adım:** [Hızlı kurulum](docs/tr/00-hizli-kurulum.md) sayfasını aç.
