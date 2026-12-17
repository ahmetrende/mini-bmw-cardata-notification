# Guide for AI coding agents

This file is for an AI tool that helps a person set up or change this project. Read it before you run any command.

The project sends a phone notification when a door, window, sunroof, trunk or hood of a MINI or BMW stays open. A small program runs on a server and reads the BMW CarData stream.

Human guides: [README.md](README.md) (English) and [README.tr.md](README.tr.md) (Turkish). The full setup is in `docs/en/` and `docs/tr/`. Follow those guides step by step. This file adds rules and warnings.

## Rules that always apply

1. **Never ask for or type a password, a card number or a one-time code.** The person types them. If a login page asks for a password, stop and tell the person.
2. **Never print a secret in the chat or in a log.** Secrets: `tokens.json`, the ID token, the access token and the refresh token. The Pushover token (`pushover_token`) and the Pushover user key (`pushover_user`) are secrets too. Treat the Client ID, the ntfy topic name, the VIN, the server IP address and the coordinates in `places` as private too. Do not put them in a commit.
3. **Never commit `config.json` or `tokens.json`.** `.gitignore` blocks them. Do not change that rule.
4. **Ask before you do any of these:** create a billing account, link billing, create or delete a cloud resource, accept terms, or approve a permission. Name the cost and the effect in your question.
5. **Do not accept terms for the person.** The person reads and accepts the Google terms and the MINI CarData terms.
6. **Write the country name as "Türkiye"** in every language, also in English text.

## Who does which step

| Step | Guide | Agent | Person |
|---|---|---|---|
| Turn on CarData and create a Client ID | `02-cardata-portal` | Only with a browser tool, and only after the person logs in | Logs in, accepts terms, presses the switches |
| Install the ntfy app | `03-ntfy` | Makes a random topic name | Installs the app and subscribes |
| Google Cloud account and billing | `04-server-setup`, part 1 | None | Signs up and enters the card |
| `gcloud` login | `04-server-setup`, part 2 | Starts the command | Selects the account and approves in the browser |
| Project, budget alert, server, firewall | `04-server-setup`, parts 3 to 5 | Runs the commands, after the person agrees to the cost | Agrees |
| Install the program | `04-server-setup`, part 6 | Runs `deploy/install.sh`, edits `config.json` | Gives the Client ID and the topic name |
| Log in to the car account | `04-server-setup`, part 7 | Runs the `login` command, shows the code | Approves the code in the browser |
| Start and test | `04-server-setup`, parts 8 and 9 | Starts the service, reads the log | Does the real test with the car |
| Parts 3 to 8 of the server setup with one script | `00-quick-setup`, part 3 | Runs `bash deploy/setup.sh --dry-run` first. Then starts `bash deploy/setup.sh` in Cloud Shell. | Answers the questions, types `yes` or `evet` before the script creates a resource, subscribes in the ntfy app, approves the login code |
| Pushover instead of ntfy, or both (optional, tested on one iPhone) | `06-pushover` | Changes `notify_service`. Runs `pushover-test` only when the person asks. | Makes the account, installs the app, buys the license, writes the two keys in `config.json` |

## Checks that show you finished a step

| After | Check |
|---|---|
| Portal | **Configuration status** shows **ready**. The Client ID exists. |
| Server | `gcloud compute instances list` shows `RUNNING`. |
| Firewall | `gcloud compute ssh ... --tunnel-through-iap` works. A connection to port 22 from the internet fails. |
| Install | `sudo bash deploy/install.sh` ends with "Install done." |
| Log clean-up | `sudo systemctl list-timers mini-watch-log-clean.timer` shows the next run at 05:00 (server time). |
| Login | The log line "Login done. Granted scope:" has `cardata:streaming:read`. |
| Service | The log shows "Connected to the stream." and "Subscribed: qos0". |
| Notification | `sudo mini-watch ntfy-test` puts a message on the phone. The output shows `Notification accepted by ntfy` with the message id. |
| Pushover (optional) | `sudo mini-watch pushover-test` puts a message on the phone. The output shows `Notification accepted by Pushover` with the request id. With `notify_service` set to `pushover` or `both`, `sudo mini-watch doctor` shows `Pushover accepted the token and the user key`. Tested on one iPhone with `both` (2026-10-31). |
| Setup script | `bash deploy/setup.sh --dry-run` prints each command that changes something with `DRY-RUN:` in front. It asks the questions and runs 3 read commands of `gcloud`. It creates nothing. The real run ends with the test notification. |
| Whole setup | `sudo mini-watch doctor` shows no `FAIL` line. It sends nothing. |
| Car | After the car sends data, the log shows `Message: vehicle...` lines. |
| Place (optional) | With `notify_location` on, a lock at a place of `places` gives a log line `Notification accepted by ...` with `📍 <name> · ` at the start of the text. Tested with Pushover on one iPhone (2026-12-17). |

## Known traps

- **`deploy/setup.sh` does parts 3 to 8 of the server setup with one command.** See `docs/en/00-quick-setup.md`. The script asks before it creates a resource. It keeps its place in `~/.mini-watch-setup`. After a stop, run the same command again. Its login and start steps are not tested with a second account yet (2026-12-15). Do not run it for a car account whose program already runs on a server: that makes a second stream connection.
- **Close the public firewall rules last.** Create the IAP rule. Test `--tunnel-through-iap`. Then delete `default-allow-ssh`, `default-allow-rdp` and `default-allow-icmp`. If you delete first, you lose access to the server.
- **A small server can stop to answer when its memory is full.** On 2026-10-07 an old memory leak and a replay on the server filled the 953 MB of an e2-micro server. SSH did not answer. The service now has `MemoryMax=250M` and `install.sh` adds a 1 GB swap file. Still, run long tools on another computer.
- **Do not reset the server with a hard reset** (`gcloud compute instances reset`, or the console **Reset** button). Files that you wrote a moment before can become empty. Use `sudo systemctl reboot`. Run `sync` after you copy files.
- **One stream connection for each account.** A second copy of the program with the same account breaks both. Do not run the program on the person's own computer when the server runs it.
- **A notification can be lost between ntfy.sh and the phone.** ntfy gives no delivery confirmation. The log line `Notification accepted by ntfy` has the message id (older log lines say `Notification sent`). Run `sudo mini-watch ntfy-check <id>` to see if ntfy still has the message. The ntfy cache keeps a message for 12 hours by default. "found" means that ntfy.sh has the message. Then the loss is outside the program. Do not change the code for it. "missing" and "unknown" give no proof. See `docs/en/03-ntfy.md`, "Lost notifications". Do not print the topic name. `ntfy-check` does not print it.
- **Do not run `pushover-test` unasked.** It sends a real notification through Pushover, also while `notify_service` is `ntfy`. Ask the person first. The Pushover token and user key are secrets. The program does not print them, and you must not print them either. The author tested Pushover on one iPhone only. See `docs/en/06-pushover.md`.
- **Keep `ntfy_topic` in `config.json`, also with `pushover` and `off`.** A rollback (`sudo bash deploy/install.sh --rollback`) to a release before Pushover ignores `notify_service`. That release sends through ntfy and does not start without `ntfy_topic`. With `pushover` or `off`, `doctor` shows a `WARN` line when the topic is empty or not valid. A release with `pushover` but without `both` and `off` does not start when `notify_service` is `both` or `off`. Before a rollback, set `notify_service` to `ntfy` or `pushover`.
- **`notify_service` has four values:** `off` (no notification, the text goes to the log), `ntfy` (default), `pushover` and `both` (ntfy and Pushover at the same time). With `both`, a notification counts as sent when one service accepts it. The program does not try again for the other service. `tools/replay.mjs` sends nothing with each value.
- **`pushover_sounds` sets the Pushover sound for each kind of notification** (`open`, `still_open`, `closed`, `locked`, `silence`, `test`, `drive_start`). The default is empty: the request has no `sound` field. Only Pushover gets the sound. If Pushover refuses a sound with an HTTP 4xx answer that names the sound, the program sends the notification again without it. `doctor` warns about a sound that Pushover does not know. The sounds `echo` and `bike` are tested on one iPhone with real notifications (2026-12-13). The retry without the sound is tested only with fake data.
- **Subscribe before you log in.** Turn on **CarData API**, wait 60 seconds, turn on **CarData Stream**, wait 60 seconds. Then run the `login` command. A login before the subscription gives a token without the stream scope.
- **Do not press "Authenticate device" in the portal before the program shows a code.**
- **The portal list page loses the old selection** if you open it from the address bar. Use the **Change data selection** button. The first press can fail. Press it again.
- **macOS system Python cannot connect to the stream.** The broker needs TLS 1.3. This project uses Node 22 or newer.
- **A restart can send a wrong notification.** After a restart, an empty list of open parts can mean "no data yet". The program handles this. Still, before you restart a running server, do a dry run (see below).
- **The car sends no event for a comfort close.** If you hold the lock button, the car sends `SECURED` first. The windows and the sunroof close later (14 and 35 seconds in two cases, on 2026-11-01 and 2026-11-07). The public catalogue has no attribute for this (checked on 2026-11-14). By default, this can give an open part notification and then "everything is closed". The setting `comfort_close_wait` (default `false`) waits 45 seconds after the lock. The message "locked, everything is closed" does not wait.
- **`notify_drive_start` announces the start of a drive** (default `false`). The message comes at the first odometer increase of a drive. The car sends that value late: 3 minutes (median) and 10 minutes at most after it locks itself (`LOCKED`), measured on 2026-12-02 over 27 drives. So the text shows the start time. The lock state alone is no good signal: 6 of 38 `LOCKED` events without an open part had no odometer increase within 30 minutes. The kind is `drive_start` (emoji tag `blue_car`, own Pushover sound). With the location attributes (`currentLocation.latitude` and `.longitude`) in the portal selection, a position 100 m or more from the position at `LOCKED`, in two location messages in a row, also starts a drive. This finds a slow start in a car park (on 2026-12-12, 22 minutes without an odometer increase).
- **`notify_location` puts the place of the car in the notifications** (default `false`). It needs the two location attributes in the portal selection. The text starts with `📍 <name> · ` and the notification has a Google Maps link. Only `locked`, `open` and `still_open` get it. The name comes from `places` (default radius 150 m). Else it comes from OpenStreetMap, only with `location_lookup` (default `false`). Then the position of a park outside `places` goes to `nominatim.openstreetmap.org`. With `location_lookup_poi` (default `false`), the name of a big public place (a mall, a university, a stadium) near the car comes first. The names of shops and cafes are not used. The code sends at most one request in 2 seconds and keeps the names in memory. Obey the [Nominatim usage policy](https://operations.osmfoundation.org/policies/nominatim/): no bulk lookups. Do not send the coordinates of `places` to OpenStreetMap or to another service, also not to find a name for a place. The coordinates of `places` are private: do not print them and do not commit them. The map link has the coordinates, so ntfy.sh or Pushover gets the position. `tools/replay.mjs` sends no request to OpenStreetMap. The OpenStreetMap lookup worked in the running program on 2026-12-17 (a street name). The ntfy link and `location_lookup_poi` are not tested on a phone yet.
- **The car sends data only when something changes.** An asleep car sends nothing. A remote light signal or an open and close of a door wakes the data.
- **Server paths.** The code is in `/opt/mini-watch/releases/<date>-<commit>` and belongs to root. `/opt/mini-watch/current` points to the release in use. Settings and data are in `/var/lib/mini-watch` (mode 0700, user `miniwatch`). The log is in the system journal: `sudo journalctl -u mini-watch`. The timer `mini-watch-log-clean.timer` deletes logs older than 7 days every night at 05:00 (server time). `install.sh` installs it. Use `sudo mini-watch login`, `sudo mini-watch ntfy-test`, `sudo mini-watch ntfy-check <id>` and `sudo mini-watch doctor`. Do not start a second copy with `run`.
- **Update and rollback.** `sudo bash deploy/install.sh` checks the new release, switches, and waits for `Subscribed`. Without it, the script goes back to the release before. `sudo bash deploy/install.sh --rollback` goes back by hand. It also waits for `Subscribed`, and it exits with an error if the line does not come. It does not switch back again.
- **The tested car (MINI Countryman E, U25) sends no ignition, motion or speed data.** It sends the central lock (`vehicle.cabin.door.status`: `UNLOCKED`, `LOCKED` while it drives, `SECURED` after a lock from outside). It does not send `alarm.armStatus`. It sends `alarm.isOn` (always `false` so far, tested on 2026-10-31). It has not sent `alarm.activationTime` yet. It sends the plug (`vehicle.body.chargingPort.status`: `CONNECTED`, `DISCONNECTED`) and the charging status (`vehicle.drivetrain.electricEngine.charging.status`: `INITIALIZATION`, `CHARGINGACTIVE`, `NOCHARGING`). It does not send `charging.connectorStatus` or `charging.hvStatus`. A window has only the states `CLOSED`, `INTERMEDIATE` and `OPEN` (no percent). The car does not send `vehicle.cabin.sunroof.relativePosition`. The door position attributes (`vehicle.cabin.door.rowX.Y.position`) were tested from 2026-10-29. The car sent no value in 27 hours with 78 door changes. They are no longer in the portal selection (removed on 2026-10-31). Do not promise more. Another car can differ.

## Change the code

1. Run `npm ci` and `npm test`. All tests must pass. The tests use fake data and need no account. GitHub Actions runs the same tests for each push (`.github/workflows/test.yml`). `test/docs.test.mjs` fails when the English and Turkish guides have a different structure.
2. Keep comments and log lines in English. Notification text lives in the `TEXT` table in `mini_watch.mjs`. Add each new text in both languages (`en` and `tr`).
3. Docs: English follows ASD-STE100 (short sentences, one instruction in each sentence, no semicolons, active voice). Turkish uses plain, natural technical Turkish. Change both languages together. Keep the two guides equal in content.
4. Do not add personal data to the repository: no real Client ID, topic name, VIN, IP address, coordinates, project name, e-mail address or token. Use placeholders such as `1a2b3c4d-1111-2222-3333-444455556666`.
5. Before you commit, search the staged files for private data:

```bash
git grep --cached -nIE '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|WMW[A-Z0-9]{14}|eyJ[A-Za-z0-9_-]{20,}\.|/Users/|@gmail\.com'
```

Only the placeholder values may appear in the result.

## Dry run before you restart or update a running server

A dry run shows which notifications the program would send. It sends nothing. Use `tools/replay.mjs`:

```bash
node tools/replay.mjs messages.jsonl config.json --hours 24
```

The tool replays the saved messages with a virtual clock and prints each notification with its time. Check that the output matches what the person expects. Only then restart the service.

The free e2-micro server has a small CPU. Copy `/var/lib/mini-watch/messages.jsonl` to another computer (`sudo cat` over SSH) and run the replay there. The file contains the VIN. Delete the copy when you are done. Do not run a long replay on the live server. A busy server can stop the SSH connection.

## Short summary in Turkish

Bu dosya, projeyi kurmaya yardım eden bir yapay zeka aracı içindir. Kurulum rehberleri `docs/tr/` içinde.

- Parola, kart numarası ve tek kullanımlık kodu asla sen yazma. Kullanıcı yazar.
- Token, Pushover token'ı, Pushover kullanıcı anahtarı, Client ID, konu adı, VIN ve IP adresini sohbete veya commit'e yazma.
- `pushover-test` gerçek bir bildirim yollar. Kullanıcı istemeden çalıştırma. Pushover yalnız bir iPhone'da denendi.
- `notify_service` dört değer alır: `off`, `ntfy` (varsayılan), `pushover` ve `both` (ikisi birden). `both` seçiliyken bir servis kabul edince bildirim gönderilmiş sayılır. Eski sürüme dönmeden önce `notify_service` değerini `ntfy` veya `pushover` yap: `both` ve `off` değerlerini bilmeyen sürüm başlamaz.
- `pushover_sounds` ayarı, tür başına Pushover sesi seçer (varsayılan boş, istekte `sound` alanı yok). Yalnız Pushover kullanır. Pushover sesi reddederse program bildirimi varsayılan sesle yeniden yollar. `echo` ve `bike` sesleri bir iPhone'da gerçek bildirimlerle denendi (13 Aralık 2026). Sessiz yeniden yollama yalnız sahte veriyle test edildi.
- `notify_drive_start` ayarı (varsayılan `false`), bir sürüşün ilk kilometre artışında başlangıç saatiyle bildirim yollar. Araç kilometre değerini, kendini kilitledikten sonra ortalama 3 dakika (en çok 10) geç yollar. Yalnız kilit durumu (`LOCKED`) iyi bir sinyal değil: 38 olayın 6'sında 30 dakikada sürüş olmadı. Portalda konum alanları seçiliyse, kilit (`LOCKED`) anından 100 m uzaklaşma (art arda iki konum mesajı) da sürüş başlangıcı sayılır. Otoparkta yavaş çıkışı bu bulur.
- `notify_location` ayarı (varsayılan `false`), kilit, açık parça ve hatırlatma bildirimlerinin başına `📍 <ad> · ` ve bir Google Haritalar linki koyar. Portalda iki konum alanı seçili olmalı. Ad önce `places` listesinden gelir (varsayılan yarıçap 150 m). Yoksa ve `location_lookup` açıksa OpenStreetMap'ten gelir. O zaman listede olmayan parkın konumu `nominatim.openstreetmap.org` adresine gider. `places` koordinatlarını sohbete veya commit'e yazma. Bu koordinatları OpenStreetMap'e veya başka bir servise yollama. `location_lookup_poi` açıksa önce yakındaki büyük bir herkese açık yerin (AVM, üniversite, stadyum) adı gelir. Mağaza ve kafe adı gelmez. Canlı OpenStreetMap araması 17 Aralık 2026'da çalıştı. ntfy linki ve `location_lookup_poi` telefonda henüz denenmedi.
- `pushover` ve `off` seçiliyken de `ntfy_topic` ayarını silme. Pushover'dan önceki bir sürüme dönüş bu ayar olmadan başlamaz.
- Ücret doğuran veya şart kabul eden bir işten önce kullanıcıya sor.
- Güvenlik duvarındaki genel kuralları, IAP tünelini denemeden silme.
- Sunucuyu sert sıfırlama. `sudo systemctl reboot` kullan.
- Aynı MINI hesabıyla programı iki yerde çalıştırma.
- Araç konfor kapanması için bir event yollamaz. Önce `SECURED` yollar, camlar ve cam tavan sonra kapanır. `comfort_close_wait` ayarı (varsayılan `false`) kilitten sonra 45 saniye bekler. Kilit onayı beklemez.
- Bir bildirim telefona gelmezse log'daki mesaj kimliğiyle `sudo mini-watch ntfy-check <id>` komutunu çalıştır. Konu adını yazdırma.
- Çalışan sunucuyu yeniden başlatmadan önce `tools/replay.mjs` ile hangi bildirimlerin gideceğini gör. Bunu sunucuda değil, başka bir bilgisayarda yap.
- `install.sh`, 7 günden eski log'u her gece 05:00'te (sunucu saati) silen `mini-watch-log-clean.timer` dosyasını kurar.
- `deploy/setup.sh`, sunucu kurulumunun 3-8. bölümlerini Cloud Shell'de tek komutla yapar. Kaynak açmadan önce sorar. Önce `--dry-run` ile komutları gör. Giriş ve başlatma adımları henüz ikinci bir hesapla denenmedi. Programı zaten bir sunucuda çalışan hesap için çalıştırma.
- Ülke adını "Türkiye" yaz.
