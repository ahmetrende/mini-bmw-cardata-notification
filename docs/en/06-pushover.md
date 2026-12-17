# Optional: Pushover instead of ntfy

[Türkçe](../tr/06-pushover.md) · [README](../../README.md)

This page is optional. By default, the program sends the notifications through ntfy. One setting changes the service to Pushover, to both services, or to no service.

**Status.** The program part is ready and has tests. The author tested the steps on **one iPhone** on 2026-10-31. These are the account, the app, the keys, `pushover-test` and the mode `both` with real notifications. The modes `pushover` and `off`, Android and a second phone are **not yet tested on a phone**. A step with this limit has a note. The facts about the Pushover service on this page come from pushover.net and its support pages. The author checked them on 2026-10-31. A fact that is still open has a note.

## When to use Pushover

[Pushover](https://pushover.net) is a paid notification service with its own phone app.

- ntfy gives no delivery confirmation. In the author's setup, some notifications did not appear on the phone. See [Lost notifications](03-ntfy.md#lost-notifications).
- On an iPhone, ntfy.sh sends the push through Google Firebase and Apple. Source: the ntfy configuration guide. Pushover sends the push to Apple directly. According to the Pushover support page "Notification storage and delivery", Pushover keeps each message on its server until the phone confirms it. If a push is lost, the app can download the message when you open it.
- You can use both services (`both`). A notification that one service loses can still come through the other. A phone with the two apps shows each notification two times.
- If ntfy works well for you, keep ntfy. You do not need this page.

According to pushover.net, only the emergency priority gives a receipt. The program does not use that priority. As with ntfy, the program counts a notification as sent when Pushover accepts it.

## Cost

- According to pushover.net, Pushover has a free trial of 30 days. The page does not say when the 30 days start.
- According to pushover.net, the app then costs 4.99 USD one time for each platform, for example iPhone. The license covers all your own devices of that platform. One license is not for more than one person.
- According to the Pushover support page about the price, Pushover stops the delivery to your device if you buy no license within 24 hours after the trial. Each person who gets notifications needs an own license.
- The person buys the license. An AI tool must not do this step.

## The switch

| Setting | Default | Meaning |
|---|---|---|
| `notify_service` | `ntfy` | The service for all notifications: `ntfy`, `pushover`, `both` or `off`. The table below shows each value. |
| `pushover_token` | empty | The API token of your Pushover application. 30 letters and digits. Keep it secret. |
| `pushover_user` | empty | Your Pushover user key, or a delivery group key. 30 letters and digits. Keep it secret. |
| `pushover_sounds` | `{}` | The sound for each kind of notification. See [Sounds](#sounds). |

| Value of `notify_service` | The notifications go to | The program needs |
|---|---|---|
| `ntfy` (default) | ntfy | `ntfy_topic` |
| `pushover` | Pushover | `pushover_token` and `pushover_user` |
| `both` | ntfy and Pushover, at the same time | `ntfy_topic`, `pushover_token` and `pushover_user` |
| `off` | Nowhere. The program writes the text to the log. | Nothing |

With `ntfy` and with `off`, the program ignores `pushover_token` and `pushover_user`. With `pushover` and with `off`, the program does not use `ntfy_topic`.

**Keep `ntfy_topic` in `config.json`, also with `pushover` and `off`.** `ntfy-test` needs it. A rollback to a release before Pushover (`sudo bash deploy/install.sh --rollback`) needs it too. That older release does not know `notify_service`. It sends through ntfy, and without `ntfy_topic` it does not start. With `pushover` or `off`, `sudo mini-watch doctor` shows a `WARN` line when `ntfy_topic` is empty or not valid.

## 1. Make the account and the keys

**Tested on one iPhone on 2026-10-31.** The names on the website and in the app can be different.

1. Open [pushover.net](https://pushover.net) and make an account. Only the person does this step.
2. Install the **Pushover** app on the phone. Log in with the same account. The trial probably starts when you log in to the app.
3. Allow notifications when the app asks.
4. On pushover.net, find **Your User Key**. Copy it. This is the value of `pushover_user`.
5. On pushover.net, make an application (**Create an Application/API Token**). Give it a name, for example `MINI`. Copy the **API Token**. This is the value of `pushover_token`.

Keep the two keys like passwords. Do not put them in a chat, a commit or a screenshot.

## 2. Write the keys in config.json

```bash
sudo nano /var/lib/mini-watch/config.json
```

The first line of the file has only `{`. Add the new lines directly after this line, at the start of the file. Each new line ends with a comma. Do not change the other lines.

If the file has no `notify_service` line, add these three lines. Use your own keys. The `{` line is already in the file, so do not add it again:

```json
{
  "notify_service": "ntfy",
  "pushover_token": "YOUR-PUSHOVER-API-TOKEN",
  "pushover_user": "YOUR-PUSHOVER-USER-KEY",
```

If the file already has a `notify_service` line, do not add a second one. Add only the `pushover_token` and `pushover_user` lines. Keep `notify_service` at `ntfy` for now.

Save: `Ctrl+O`, `Enter`, `Ctrl+X`.

The service reads `config.json` only when it starts. A mistake in the file stops the service at the next start, also after a server restart. So check the file now. The output must have no `FAIL` line:

```bash
sudo mini-watch doctor --offline
```

If the output says that `config.json` is not valid JSON, check the quotes and the commas. While `notify_service` is `ntfy`, the service does not use the keys. So you do not need a restart now.

## 3. Send a test notification

**Tested on one iPhone on 2026-10-31.**

```bash
sudo mini-watch pushover-test
```

The command sends a real notification through Pushover. It also works while `notify_service` is `ntfy`. So you can test Pushover before you switch.

- Good result: the output shows `Notification accepted by Pushover` with the request id. The last line is `Result: Pushover accepted the test notification. Check the phone.` The program sends the title "🚗 MINI test" and the text "Notifications work". With `language` set to `tr`, it sends "🚗 MINI deneme bildirimi" and "Bildirim çalışıyor". On the iPhone, the test notification arrived with the title and the text.
- Bad result: the last line is `Result: Pushover did not accept the test notification. See the line above.` The line above it gives the reason. See [Troubleshooting](#troubleshooting).
- A missing or wrong key in `config.json` stops the command before it sends. The error names the setting. It does not show the value.

## 4. Switch to Pushover

**Tested on one iPhone on 2026-10-31, with the value `both`.** The value `pushover` alone is not yet tested on a phone.

1. Open `config.json` (part 2). In the line with `"notify_service"`, change the value `"ntfy"` to `"pushover"`. Do not change the other characters of the line.
2. Check the file before the restart. The output must have no `FAIL` line:

```bash
sudo mini-watch doctor --offline
```

3. Restart the service:

```bash
sudo systemctl restart mini-watch
```

4. Look at the log. After the restart, it shows the line `Notification service: Pushover.`

```bash
sudo journalctl -u mini-watch -n 20 --no-pager
```

5. Check the setup. The output must have no `FAIL` line. The check asks Pushover if the keys are valid. It sends no notification. With Pushover, a problem with the ntfy server shows as `WARN`, not as `FAIL`. An empty `ntfy_topic` also shows as `WARN`.

```bash
sudo mini-watch doctor
```

If the program does not start, the log shows the wrong setting. Correct it and restart the service again.

**Both services.** To send through ntfy and Pushover at the same time, write `"both"` instead of `"pushover"` in step 1. The other steps stay the same. After the restart, the log shows `Notification service: ntfy and Pushover.` Use `both` while only one phone has Pushover. The other phone keeps ntfy. With `both`, an ntfy problem and an empty `ntfy_topic` are `FAIL` lines in `sudo mini-watch doctor`, not `WARN` lines.

**No notification.** To stop all notifications for some time, write `"off"`. After the restart, the log shows `Notification service: off. The program sends no notification.` The command `sudo mini-watch doctor` shows a `WARN` line. The program counts each notification as sent, also with `off`. It does not send the missed notifications later. The program also keeps the state of the open parts. A reminder that is still due can come after you switch back. An "everything is closed" notification can come for a part that closes later.

## 5. Switch back to ntfy

1. Open `config.json`. In the line with `"notify_service"`, change the value (`"pushover"`, `"both"` or `"off"`) to `"ntfy"`. Do not change the other characters of the line.
2. Check the file before the restart: `sudo mini-watch doctor --offline`. The output must have no `FAIL` line.
3. Restart the service: `sudo systemctl restart mini-watch`.

The ntfy service needs `ntfy_topic`. If you deleted that setting, write it again before the restart. Without it, the program does not start. The Pushover keys can stay in `config.json`. With `ntfy`, the program does not use them.

## Sounds

By default, the Pushover app plays its default sound for each notification. The setting `pushover_sounds` sets a sound for each kind of notification. Only Pushover uses it. A message to ntfy has no sound setting.

Example. A part is open: the sound `echo`. Everything is closed: the default sound.

```json
  "pushover_sounds": {"open": "echo", "still_open": "echo"},
```

- The kinds are `open` (a part is open), `still_open` (a part is still open), `closed` (everything is closed), `locked` (locked, everything is closed), `silence`, `test` and `drive_start` (the car starts to move). A kind that is not in the list uses the default sound of the Pushover app.
- A value is the name of a Pushover sound, for example `echo`, `siren` or `magic`. According to pushover.net, the names are: `pushover`, `bike`, `bugle`, `cashregister`, `classical`, `cosmic`, `falling`, `gamelan`, `incoming`, `intermission`, `magic`, `mechanical`, `pianobar`, `siren`, `spacealarm`, `tugboat`, `alien`, `climb`, `persistent`, `echo`, `updown`, `vibrate` and `none`. The value `none` means no sound. A custom sound that you upload to the Pushover account of the application works too. Write its name.
- Add the line to `config.json` in the same way as the keys in part 2: directly after the `{` line. The line ends with a comma. Then run `sudo mini-watch doctor --offline`. Then restart the service.
- A wrong kind or a wrong form of a name stops the program at the start. The log shows the reason.
- `sudo mini-watch doctor` asks Pushover for its list of sounds. A name that Pushover does not know shows as `WARN`.
- A wrong name does not lose a notification. If Pushover refuses the sound with an answer that names the sound, the program sends the notification again with the default sound. A log line says it. Each notification then needs two requests, so correct the name.
- The priority does not change. "A part is open" has priority 1. The sound and the priority are two separate settings.
- **Tested on one iPhone.** The author heard `echo` (`open`, `still_open`) and `bike` (`drive_start`) with real notifications (confirmed on 2026-12-13). The retry with the default sound after a refused sound is tested only with fake data.

## What stays the same

- The default service is `ntfy`. A `config.json` without `notify_service` works as before.
- The ntfy part does not change. `ntfy-test`, `ntfy-check` and the `ntfy_*` settings work as before. They always use ntfy.
- The texts, the wait times, the reminders and the retries are the same for ntfy and Pushover. With `both`, a failure of one service gives no retry (see the Limits section).
- With Pushover, the emoji also comes from `ntfy_tags`. The program sends no tags to Pushover. It puts the emoji at the start of the title.
- The program knows these tag names: `warning` (⚠️), `rotating_light` (🚨), `white_check_mark` (✅), `lock` (🔒), `grey_question` (❔), `blue_car` (🚙), `car` (🚗). Another tag name gives no emoji.
- The notifications "a part is open" and "a part is still open" get Pushover priority 1 (high). The other notifications get priority 0 (normal).
- The title has 250 characters or less. The text has 1024 characters or less. A longer text ends with "…".
- `ntfy-check` works only for ntfy. A Pushover message has a request id, not an ntfy id.
- The tool `tools/replay.mjs` sends nothing, also with `pushover`.

## Troubleshooting

| Log line | Meaning |
|---|---|
| `Notification accepted by Pushover: ... (request <id>, HTTP 200)` | Pushover accepted the notification. This is not a delivery confirmation. |
| `Notification not confirmed by Pushover: ...` | Pushover answered with HTTP 2xx, but the answer has no request id. The program does not count the notification as sent. It tries again later, as with ntfy. With `both`, it tries again only if ntfy failed too. |
| `Notification failed: HTTP 400 from Pushover` or `HTTP 401 from Pushover` | Pushover refused the message. A key can be wrong. Run `sudo mini-watch doctor`. With `both`, a line without the word Pushover (for example `Notification failed: HTTP 503`) comes from ntfy. |
| `Notification failed: HTTP 429 from Pushover` | Pushover refused the message. A possible cause is a limit of Pushover. The program tries again later. |
| `Notification failed: HTTP 307 from Pushover, a redirect. ...` | Pushover answered with a redirect. The request has the token, so the program does not follow the redirect. It tries again later. |
| `Notification failed: no answer from Pushover (...)` or `Notification failed: no answer from Pushover in 15 seconds` | The server could not reach Pushover, or Pushover did not answer in time. The text in parentheses is the error code. The program tries again later. |
| `Set "pushover_token" ...` or `"pushover_user" must have 30 letters and digits ...` | The program did not start. A key in `config.json` is missing or wrong. The text does not show the value. |
| `"notify_service" must be "off", "ntfy", "pushover" or "both" ...` | The program did not start. Correct the value in `config.json`. |
| `ntfy did not accept the notification. The other service did, so the program does not try again.` (or `Pushover did not ...`) | Only with `both`. One service accepted the notification and the other did not. An earlier line names the reason. The program counts the notification as sent. |
| `Pushover did not accept the sound "echo". The program sends this notification with the default sound.` | Pushover refused the sound name. The program sent the notification again, without the sound. Check the name in `pushover_sounds`. `sudo mini-watch doctor` names the sounds that Pushover does not know. |

The retries follow the same rules as with ntfy. See the line `Notification failed` in [Run and update the program](05-operations.md#log-lines).

## Limits

- **Phone tests.** The author tested Pushover on one iPhone with the mode `both` on 2026-10-31. The test notification and the real notifications arrived on the phone through both services. The modes `pushover` and `off`, Android and a second phone are not yet tested on a phone. The tests of the program part use a fake Pushover answer only.
- **No emergency priority yet.** Pushover has an emergency priority (2). According to pushover.net, it repeats a notification until you confirm it, and it gives a receipt. The program does not use it. It is a possible later step.
- **Delivery groups.** The program accepts a delivery group key in `pushover_user`. According to pushover.net, a group key works in place of a user key. The owner of the application shares a subscription link, and each person opens the link to subscribe. A message to a group counts once for each member in the monthly limit. The support page does not say if a member needs an own Pushover account and an own license. No step with a group is tested on a phone yet.
- **Monthly limit.** According to pushover.net, a free account can send 10,000 messages in a month. The program sends a few messages each day.
- **Rollback.** A release before Pushover sends through ntfy and needs `ntfy_topic`. A release with `pushover` but without `both` and `off` does not start when `notify_service` is `both` or `off`. Before a rollback, set `notify_service` to `ntfy` or `pushover`. See [The switch](#the-switch).
- **Retries after an error answer.** After an HTTP 4xx answer from Pushover, the program tries again with the normal wait times (see [Run and update the program](05-operations.md#log-lines)). According to pushover.net, a 4xx answer means that the same request does not work. Many failed requests within a few minutes block the IP address of the server for a time. The wait between two tries grows from 30 seconds to 10 minutes, so the risk is low. Switch back to ntfy if the log shows repeated refusals.
- **Two services.** With `both`, a notification counts as sent when one service accepts it. If the other service fails, the program does not try again. That service misses this notification. If both services fail, the program tries again as with one service. The retry goes to the two services again.
- **Privacy.** The notifications go through the Pushover servers. The text has no plate number or VIN. It has no location, unless `notify_location` is on. Then the notification has the place name and a map link with the coordinates. See [Place in the notification](01-how-it-works.md#place-in-the-notification).

**Next step:** Go back to [Run and update the program](05-operations.md).
