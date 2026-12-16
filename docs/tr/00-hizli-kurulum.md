# Hızlı kurulum

[English](../en/00-quick-setup.md) · [README](../../README.tr.md)

Gerekenler: tarayıcısı olan bir bilgisayar, telefonun, MINI veya BMW hesabın, bir Google hesabı ve bir ödeme kartı.

Kurulum üç bölümdür: portal, telefon ve sunucu. Bu sırayla yap.

## 1. bölüm: Portalda CarData'yı aç

Bilgisayardan, tarayıcıyla yap. Portal telefonda hata verebiliyor.

1. https://www.mini.co.uk/en-gb/mymini/vehicle-overview adresini aç.
2. MINI ID'nle giriş yap (MINI uygulamasında kullandığın hesap).
3. Aracını bul ve **MINI CarData** bağlantısını seç.

![Araç kartı ve MINI CarData bağlantısı](../img/portal-1-vehicle.png)

4. **Activate now** düğmesine bas.
5. İki pencere açılır: genel şartlar ve CarData kullanım şartları. Şartları oku ve kabul et.
6. **Technical access to MINI CarData** bölümüne kadar in. **Create CarData Client** düğmesine bas.
7. **Client ID** satırı çıkar. Client ID'yi kopyala ve sakla. Örnek: `1a2b3c4d-1111-2222-3333-444455556666`
8. **Request access to CarData API** anahtarını aç. 60 saniye bekle.
9. **CarData Stream** anahtarını aç. 60 saniye daha bekle.

![Client ID satırı ve açık iki anahtar](../img/portal-2-client-id.png)

10. **CarData Streaming** bölümünde **Configure data stream** düğmesine bas.
11. Arama kutusunu kullan. Aşağıdaki tablodaki her sözcüğü ara. Yalnızca tablodaki satırları işaretle.
12. **Show selected attributes only** anahtarına bas. Listede en az 14 satır olduğunu kontrol et.
13. **Submit and initiate stream** düğmesine bas.
14. Ana sayfada **Configuration status** değerinin **ready** olduğunu kontrol et.

![Configuration status satırında ready yazıyor](../img/portal-3-ready.png)

**Authenticate device** düğmesine şimdi basma.

| Aranacak | İşaretlenecek |
|---|---|
| `window.row` | 4 cam: `row1.driver`, `row1.passenger`, `row2.driver`, `row2.passenger` |
| `isOpen` | 4 kapı: `vehicle.cabin.door.rowX.Y.isOpen` |
| `isOpen` | `vehicle.body.trunk.isOpen`, `vehicle.body.trunk.door.isOpen`, `vehicle.body.hood.isOpen` |
| `sunroof` | `vehicle.cabin.sunroof.status`, `vehicle.cabin.sunroof.tiltStatus` |
| `travelledDistance` | `vehicle.vehicle.travelledDistance` |
| `door.status` | `vehicle.cabin.door.status` (merkezi kilit, önerilir) |

Ülkenin kendi portalı olabilir. BMW kullanıyorsan ülkenin My BMW portalına gir.

Sayfanın üstünde kırmızı bir "An error occurred ... (SERVICE)" çubuğu çıkabilir. Bu hata kurulumu engellemedi. Devam et. Başka bir sorunda [CarData portalı](02-cardata-portali.md) sayfasına bak.

## 2. bölüm: Telefona ntfy uygulamasını kur

[ntfy](https://ntfy.sh) ücretsiz ve açık kaynaklı bir bildirim servisi. Hesap veya telefon numarası istemiyor.

1. **ntfy** uygulamasını kur. iPhone için App Store, Android için Google Play veya F-Droid.
2. Uygulamayı aç. Bildirim izni isterse izin ver.

Konu adını 3. bölümde yazacaksın. Adı script üretir.

## 3. bölüm: Ücretsiz sunucuyu başlat

1. https://cloud.google.com adresinde kaydol ve kartını gir. Google kartı, kimliğini kontrol etmek için istiyor. [Ücretsiz sınırlar](04-sunucu-kurulumu.md#ücretsiz-sınırlar) içinde para ödemezsin.
2. Bu düğmeye bas. Google Cloud Shell tarayıcıda açılır.

[![Open in Cloud Shell](https://gstatic.com/cloudssh/images/open-btn.svg)](https://shell.cloud.google.com/cloudshell/editor?cloudshell_git_repo=https://github.com/ahmetrende/mini-bmw-cardata-notification&cloudshell_git_branch=main&show=terminal)

3. İlk açılışta bir karşılama penceresi çıkar. **Devam** düğmesine bas. Cloud Shell sonra bu depoya güvenip güvenmediğini sorar. Güvendiğini onayla. Güvenmezsen Cloud Shell geçici bir ortam açar. Bu ortam Google hesabını kullanamaz ve script durur. Bir pencere izin isterse **Authorize** düğmesine bas. Bu pencere script başlarken de çıkabilir.

![Cloud Shell karşılama penceresi ve Devam düğmesi](../img/cloud-1-welcome.png)

4. Terminale şu komutu yaz ve Enter'a bas:

```bash
bash deploy/setup.sh
```

5. Soruları cevapla: dil, Client ID ve saat dilimi. Birden fazla fatura hesabın varsa script hangisini kullanacağını da sorar.
6. Script neleri açacağını gösterir. Listeyi oku. Bütçe uyarısı ücretsizdir. Maliyet sınıra yaklaşırsa Google sana e-posta atar. Uyarı harcamayı durdurmaz. `evet` yaz ve Enter'a bas.
7. Script projeyi, bütçe uyarısını ve sunucuyu açar. Her adım `==>` ile başlayan bir başlık yazar. Script yeniden soru sorana kadar bekle.
8. Script bir konu adı gösterir. ntfy uygulamasında **+** düğmesine bas, adı yaz, sunucu `ntfy.sh` kalsın, **Subscribe** düğmesine bas. Sonra terminalde Enter'a bas.
9. Script `USER_CODE` ve `VERIFICATION_URI` satırlarını gösterir. `VERIFICATION_URI` satırındaki bağlantıyı bilgisayarında veya telefonunda aç. MINI ID'nle giriş yap. `USER_CODE` satırındaki kodu yaz ve onayla. "Login successful" sayfasını gör. Kod 5 dakika geçerli.
10. Script programı başlatır ve telefonuna bir deneme bildirimi yollar. Kurulum bitti.

Script durursa aynı komutu yeniden çalıştır. Script, bitmeyen adımdan devam eder.

Script'in giriş ve başlatma adımları henüz ikinci bir hesapla denenmedi. Bu adımlardan biri hata verirse [sunucu kurulumu](04-sunucu-kurulumu.md) sayfasının 7. ve 8. bölümlerini izle.

## Bir şey ters giderse

| Sorun | Ne yapmalı |
|---|---|
| Script `DURDU` yazdı | Üstündeki satırı oku. `bash deploy/setup.sh` komutunu yeniden çalıştır. [Sorun giderme](05-isletim.md#sorun-giderme) bölümüne de bak. |
| Deneme bildirimi gelmedi | ntfy uygulamasındaki konu adı, script'in gösterdiği adla aynı olmalı. [Kaybolan bildirimler](03-ntfy.md#kaybolan-bildirimler) bölümüne de bak. |
| Cloud Shell penceresi kapandı | 3. bölümdeki düğmeye yeniden bas. Aynı komutu çalıştır. Biten adımlar yeniden çalışmaz. |
| **Configuration status** değeri **ready** değil | [Portalda karşılaşabileceğin sorunlar](02-cardata-portali.md#portalda-karşılaşabileceğin-sorunlar) bölümüne bak. |

## Sırada ne var

- [Aracınla dene](04-sunucu-kurulumu.md#9-aracınla-dene)
- [Nasıl çalışır?](01-nasil-calisir.md)
- [Programı çalıştır ve güncelle](05-isletim.md)
- [İsteğe bağlı: ntfy yerine Pushover](06-pushover.md)
- Bütün ayrıntılarıyla elle kurulum: [CarData portalı](02-cardata-portali.md), [ntfy uygulaması](03-ntfy.md) ve [sunucu](04-sunucu-kurulumu.md)
