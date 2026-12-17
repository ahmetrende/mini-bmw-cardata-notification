# How it works

[Türkçe](../tr/01-nasil-calisir.md) · [README](../../README.md)

This page is optional. Read it to learn what the program does and which data it needs.

## Data path

1. The car sends status changes to the BMW server. Examples: a door opened, a window closed, the odometer rose. Every connected car does this.
2. You turn on a CarData stream in the portal. BMW puts your data in an MQTT stream.
3. The program connects to the stream with TLS and listens.
4. The program decides that a part stayed open. It sends a message to ntfy.sh.
5. The ntfy app shows a notification on your phone.

The program does not connect to the car. It does not wake the car.

## Parts the program watches

| Part | CarData attribute | Open value |
|---|---|---|
| 4 doors | `vehicle.cabin.door.row{1,2}.{driver,passenger}.isOpen` | `true` |
| 4 windows | `vehicle.cabin.window.row{1,2}.{driver,passenger}.status` | `OPEN`, `INTERMEDIATE` |
| Sunroof (slide) | `vehicle.cabin.sunroof.status` | `OPEN`, `INTERMEDIATE` |
| Sunroof (tilt) | `vehicle.cabin.sunroof.tiltStatus` | `OPEN`, `INTERMEDIATE` |
| Trunk | `vehicle.body.trunk.isOpen`, `vehicle.body.trunk.door.isOpen` | `OPEN`, `INTERMEDIATE`, `true` |
| Hood | `vehicle.body.hood.isOpen` | `true` |

Your car must send these attributes. The portal shows the list of attributes for your car. The [CarData portal](02-cardata-portal.md) page shows how to read it.

## Driving and parking

The tested car sends no ignition, motion or speed data. The program finds driving from the odometer (`vehicle.vehicle.travelledDistance`) and the central lock (`vehicle.cabin.door.status`).

| Situation | Decision |
|---|---|
| The odometer rose after the last driver door opening, in the last 30 minutes | Driving. No notification. |
| The odometer rose, then the driver door opened | The driver left. Parking starts. |
| The odometer did not rise for 30 minutes | Parked. A traffic jam can stop the odometer for more than 10 minutes. |
| The program has no odometer data | A part that is open for 10 minutes causes a notification. |
| The lock is `LOCKED`, no door opened after that, and no door, trunk or hood is open | Driving. The car locks itself when it starts to drive. No notification. |
| The lock is `LOCKED`, but a door, the trunk or the hood is open | Not driving. The car also shows `LOCKED` when you walk away from an open door. The normal wait applies. |
| The lock changes from `LOCKED` to `UNLOCKED` | The drive ended. The car unlocks itself when you park. The wait starts again. |
| The lock is `SECURED` after the last door opening | Parked and locked from outside. A part that was open at the lock causes a notification at once. |

If your car sends `isIgnitionOn` or `isMoving`, the program uses them too.

## Notification rules

| Rule | Default | Setting in `config.json` |
|---|---|---|
| Wait time after the last driver door opening | 10 minutes | `alert_after_min` |
| Wait time after you lock the car from outside | 0 (at once) | `alert_after_lock_min` |
| Wait at least 45 seconds after the lock, for a comfort close | off | `comfort_close_wait` (`true`) |
| Reminders after the first notification | 30 and 90 minutes | `remind_after_min` (`[30, 90]`) |
| Odometer idle time that counts as parked | 30 minutes | `park_after_idle_min` |
| Language of the notification text | `en` | `language` (`en` or `tr`) |
| Time zone of the times in the notification | the server time zone | `timezone` (example: `Europe/Istanbul`) |
| Notification when the car sends no data | off | `silence_alert_hours` (example: `72`) |
| Notification when you lock the car and all parts are closed | off | `lock_confirm` (`true`) |
| Notification when the car starts to move | off | `notify_drive_start` (`true`) |
| Length of the last drive at the end of the first notifications | off | `notify_trip` (`true`) |
| Battery level and range at the end of the first notifications | off | `notify_battery` (`true`) |
| Place name and map link in the notifications | off | `notify_location` (`true`) |
| Your own named places | none | `places` |
| Street name from OpenStreetMap for a place that is not in `places` | off | `location_lookup` (`true`) |
| Name of a big public place (for example a mall) from OpenStreetMap | off | `location_lookup_poi` (`true`) |

- **Why 10 minutes.** The driver door also opens when the driver gets in. In the test car, the first odometer value came about 4 minutes (median) after the driver got in. It came within 7 minutes in 39 of 44 drives and within 10 minutes in 40 of 44 (drives of 2026-12-04 to 2026-12-14). In the other 4 drives it came later. One of them was a slow start in a car park. A wait of 10 minutes covers most drives. The timer starts again at each driver door opening.
- **At once after the lock.** A part that is open when you lock the car is a forgotten part. The program checks every 10 seconds, so the notification comes within 10 seconds. You are still near the car. A part that opens after the lock, for example the trunk, follows the normal 10 minute wait.
- **Comfort close.** If you hold the lock button to close the windows and the sunroof, the car first reports the lock. The parts close up to about 35 seconds later. In the test car, they closed 14 and 35 seconds after the lock. By default, you can get a notification about an open part and then "everything is closed". To prevent this, set `comfort_close_wait` to `true`. The program then waits 45 seconds after the lock before it tells you about an open part. The notification for a part that stays open comes 45 to 55 seconds after the lock. A comfort close that takes longer than 45 seconds can still give the notification. The longest close in the test car was 35 seconds.
- **Reminders.** Two reminders come: 30 and 90 minutes after the first notification. Then the program is silent until all parts close or a new part opens. A new part starts a new series.
- **Lock confirmation.** With `lock_confirm` on, you get "locked, everything is closed" when you lock the car from outside and all parts are closed. It shows that the system works. It comes only after a door opened or the car drove since the last confirmation. A key near the car (for example at a valet) can lock and unlock the car many times without a door. These cycles give nothing. A lock less than 2 minutes after the last confirmation, or after "everything is closed", gives nothing. This message does not wait for `alert_after_lock_min` or `comfort_close_wait`. After a comfort close, it comes at the first check after the last part closed. It comes within 10 minutes of the lock at the latest.
- **Drive start.** With `notify_drive_start` on, you get "MINI started to move" at the first odometer increase of a drive. The text has the start time, for example "The drive has started (14:05)". The car sends the odometer late. In the test car, the first value came 3 minutes (median) after the car locked itself, and 10 minutes at the latest. So the message comes later than the start, and the start time tells when the drive began. The start time is the time the car locked itself (`LOCKED`). Without that lock, it is the time of the odometer increase. A stop of less than 10 minutes belongs to the same drive. After a stop of 10 minutes or more with the driver door, the next increase starts a new drive. A stop of `park_after_idle_min` (30 minutes) or more without a door also starts a new drive. A traffic jam without a door gives no new start. A car that sends no odometer value gives no message. After a restart, the program does not announce an old start. The message goes through the service or the services of `notify_service`. The location rule is optional. It needs the two location attributes `vehicle.cabin.infotainment.navigation.currentLocation.latitude` and `.longitude` in the portal selection. Then a drive also starts when the car locked itself (`LOCKED`) and its position is 100 m or more from the position at the moment of `LOCKED`, in two location messages in a row. The first of the two rules (odometer or location) sends the message. One drive gives one message. The program needs two messages in a row so that one GPS jump, for example in a covered car park, does not start a drive. The odometer counts whole kilometres, so a slow start (for example in a car park) gives no odometer increase for a long time. A replay (`tools/replay.mjs`) of the data of 2026-12-12 showed this: the location rule found a slow car park exit 19 minutes earlier than the odometer. Without the location attributes, the program uses the odometer only. With them, the program writes the positions of the car to the history file `messages.jsonl` on the server. The drive start message has no place name and no map link.
- **Details at the end.** Two settings add details in parentheses at the end of the first notifications (open part, "everything is closed", "locked"). The reminders have no details. Example: "(drive 23 min, battery 64%, range 187 km)". The details belong to a drive. They show only when the odometer rose since the last notification with details. A lock without a drive gives only "locked, everything is closed". A car that sends no odometer value shows what it has. Each setting works alone. Set it to `false` in `config.json` to turn it off, and to `true` to turn it on. Restart the service after a change.
  - `notify_trip`: the length of the last drive. It starts when the car locks itself (`LOCKED`) and ends at the unlock when you park. A stop shorter than 10 minutes belongs to the same drive, unless a notification went out during the stop. Then the next drive is a new drive. A car without lock data shows no length.
  - `notify_battery`: the battery level in percent and the range in km. The attributes must be in the stream (see the [CarData portal](02-cardata-portal.md) page). A car that does not send them shows nothing. A range in miles is shown in kilometres. With `notify_battery_below_pct` (for example `30`), the level and the range show only when the level is below that percent. If the car sends no level, they do not show. While the car charges, the text shows the charging state with the level instead, for example "(charging 64%)". The charging state shows always, also without a drive and at any level. The states: "charging", "charging is starting", "charging paused", "charging ended", "charging error" and "plugged in but not charging". The attributes `vehicle.drivetrain.electricEngine.charging.status` and `vehicle.body.chargingPort.status` must be in the stream. When the car prepares to charge (`INITIALIZATION`), the notification waits up to 30 seconds for the result.
- **Back at the car.** When a door opens after a notification, the remaining reminders stop. If a part is still open when you lock the car again, a new series starts when the car stays locked for 2 minutes. An unlock in these 2 minutes starts the wait again, so a walk around the car with many locks and unlocks gives one notification. If you leave without a lock, the new series starts after the normal wait. After a drive, the first lock notifies at once. An unlock and a lock without a door opening change nothing. A key button or a key near the car, for example at a valet, can do this many times.
- **One message.** A notification lists all open parts. Parts with the same time share it. The windows (or the doors) of one time share their name, for example "sunroof (tilted) since 15:45, left and right front windows and front left door since 16:54". All four windows give "all windows". The oldest time comes first. A window shows if it is fully open or partly open, for example "front left window (partly open)". The car sends only these two states for a window. It does not send the opening in centimetres or in percent.
- **Titles.** The title of a notification about open parts tells the lock state. "MINI locked, but a part is open": the car is locked. "MINI not locked, a part is open": the car sends its lock state and it is not locked. "MINI: a part is open": the car sends no lock data. A reminder says "still open" in the title. The text below the title names the open parts and the time, for example "Sunroof (tilted) since 13:48".
- **Time of each part.** A part shows "since 13:48". This is the time the program first saw the part open. If the part was already open before the park (during the drive or since an earlier day), the time is the start of the park: the lock from outside, or the time the driver got out. A lock more than 10 minutes later does not change this time. For an earlier day, the notification shows the date too, for example "since 6 Oct 13:48". After a restart, the program keeps these times. It reads `state.json` and the messages of the last 24 hours. If the program was off for more than 24 hours, a part that is open for longer shows the start of the replay as its time.
- **A new part opens.** After the wait time you get a new notification. It lists all open parts.
- **All parts close.** You get one message that says everything is closed. The message comes 15 seconds after the last part closed. If a door opens in these 15 seconds, the wait starts again. So the message does not come in the short gap between two doors while you unload the car. This message follows an earlier notification. With `lock_confirm` on, it does not come when you came back to the car (a door opened after the notification about the open part). You know that the part is closed. The next lock gives "locked, everything is closed". A part that closes without a door, for example by comfort close, still gives this message. The program sends it only after it sees a part close. Missing data does not count as closed. Only the values `CLOSED` and `false` count as closed. An unknown value does not change the state.
- **You drive again.** The program forgets the old notification. The next parking can send a new one. One part stays: if a part was still open at the last notification and you close it later, you get "everything is closed", also after a drive. After a drive the message comes when you park, not during the drive.
- **More than one car.** The stream sends the messages of all cars of the account. The program watches each car alone. The title then names the car: the name from `vehicle_names`, or the last 4 characters of the VIN. Example: "MINI locked, but a part is open (Countryman)".

## Place in the notification

This function is optional and off by default. With `notify_location` set to `true`, three kinds of notification show where the car is: "locked, everything is closed", the notification about an open part, and the reminders. The text starts with the name of the place. The notification also has a link to the position in Google Maps. The message "everything is closed" and the drive start message have no place. To turn the function on, set `notify_location` to `true` and add your places to `places`. Set `location_lookup` to `true` if you also want street names for other parks. Also set `location_lookup_poi` to `true` if you want the name of a big public place, for example a mall. Then restart the service.

Example with Pushover:

> **MINI locked**
> 📍 Home · Everything is closed. (drive 21 min)

- **Data.** The two location attributes `vehicle.cabin.infotainment.navigation.currentLocation.latitude` and `.longitude` must be in the portal selection. The program uses the last position that the car sent. The tested car sends a position in the same second as the lock. In 50 parks (December 2026), this position was at most 9 m from the last position of the park. So the notification does not wait for a position. Without a position, the notification has no place name and no link.
- **The link.** Pushover shows the link "Open in Maps" under the text. In ntfy, a tap on the notification opens the map. The link needs no API key.
- **The name.** The program looks for the name in this order:
  1. Your list `places`. A place holds the position when the distance is `radius_m` or less. Without `radius_m`, the radius is 150 m. If two places hold the position, the nearer place wins.
  2. OpenStreetMap, only with `location_lookup` set to `true`. The name is "street, district". Without a street, it is "neighbourhood, district". With `location_lookup_poi` set to `true`, the name of a big public place comes first, for example "UNIQ Istanbul". Big places are malls, universities, hospitals, stadiums, parks, museums, hotels, stations, airports and some other kinds. The point of the place must be at most 500 m from the car. The program never uses the names of shops, cafes and other small places. In a test near a shopping mall, the nearest places were a shop and a cafe in the mall.
  3. No name. The notification then has only the link.
- **OpenStreetMap.** With `location_lookup`, the program sends the position of the park to the public server `nominatim.openstreetmap.org`. It does this only when no place of `places` holds the position. The positions of your places never go to OpenStreetMap. Without `location_lookup_poi`, the program asks for the street (zoom 17). With it, the program asks for the nearest place (zoom 18, layer `poi,address`). Both are one request. The program sends at most one request in 2 seconds. It waits 5 seconds for the answer and does not try again. After an error, the notification has no name, and the log shows `Place lookup failed: ...`. The program keeps up to 200 names in memory, so a second park at the same spot sends no request. A restart clears this memory. The language of the name follows `language`. The rules of the public server are in its [usage policy](https://operations.osmfoundation.org/policies/nominatim/). The names from OpenStreetMap are © OpenStreetMap contributors, under the ODbL license.
- **Privacy.** The map link contains the coordinates. So ntfy.sh or Pushover gets the position of the car with each notification that has the link. The log shows the notification text with the place name. It never shows the coordinates or the link.
- **Dry run.** `tools/replay.mjs` sends no request to OpenStreetMap. In its output, the names come only from `places`.
- **Tests.** The author tested the function with Pushover on one iPhone on 2026-12-17. A lock at a place of the list gave the place name and the map link. A lock at a mall that is not in the list gave the street name from OpenStreetMap. For the same position, a manual request at the level of places gave "UNIQ Istanbul". The setting `location_lookup_poi` and the ntfy link are not tested on a phone yet. The tests of the program check them with fake answers.

Add your places to `config.json` in this form:

```json
"places": [
  {"name": "Home", "lat": 41.0, "lon": 29.0, "radius_m": 250},
  {"name": "Office", "lat": 41.1, "lon": 29.1}
]
```

The name is a text of 1 to 40 characters. The latitude `lat` is a number from -90 to 90. The longitude `lon` is a number from -180 to 180. The radius `radius_m` is optional, a number from 10 to 5000 metres. The list holds at most 50 places. A wrong value stops the program at the start. The error message names the field and does not show the coordinates. To find the coordinates of a place, right-click it in Google Maps on a computer. The first line of the menu shows the latitude and the longitude.

## What happens after a failure

- **Token refresh.** The stream password (ID token) is valid for 1 hour. The program refreshes it 5 minutes before it expires. The refresh key is valid for 2 weeks. The key gets a new date at each refresh. If the server is off for more than 2 weeks, you must log in again.
- **Connection loss.** After a healthy connection closes, the program reconnects in 5 seconds. After repeated short connections the wait time doubles up to 60 seconds. BMW limits many connection attempts.
- **Restart.** The program saves the open parts, the odometer and the sent notifications in `state.json`. It saves at once after a notification, else at most once a minute. At a start it reads `state.json` and the messages of the last 24 hours. The same notification does not repeat. The program skips a broken line in the history.
- **History file.** `messages.jsonl` grows to 100 MB. Then it becomes `messages.jsonl.1` and a new file starts. The program keeps two files at most (200 MB). There is no limit in days: how many days fit depends on how much the car sends. A message larger than 64 KB is not stored.
- **Memory.** The program uses about 40 MB. It may use at most 250 MB. Above that, systemd restarts only the program. The swap file keeps the server reachable when the memory is full.
- **Stuck program.** The program tells systemd every 30 seconds that it runs (watchdog). If its main loop stops for 10 minutes, systemd restarts the service.
- **ntfy does not accept the notification.** If ntfy is not reachable or answers with an HTTP error, the program does not count the notification as sent. An answer with HTTP 2xx but without a message id counts as a failure too. The first retry comes after about 30 seconds. The base wait doubles with each failure and stops at 10 minutes. The program adds a random change of up to 20 percent, so the longest wait is about 12 minutes. Before a retry, the program checks again if the notification is still necessary. A lock confirmation expires 10 minutes after the lock. A part that closed needs no alert. The notification about missing car data waits a fixed 10 minutes after a failure.
- **What "sent" means.** When ntfy accepts a message (HTTP 2xx with a message id), the program counts the notification as sent. The program cannot see if the phone got it. It does not send the message again. The program saves this state at once. For the notification about missing car data, it saves the state within about 1 minute. Normally, a restart does not send the message again. The reminders follow their schedule, not the delivery. ntfy gives no delivery confirmation. To see that ntfy kept a message, use `sudo mini-watch ntfy-check <id>`. The message id is in the log line `Notification accepted by ntfy`. See [Lost notifications](03-ntfy.md#lost-notifications).
- **Subscription error.** If the stream refuses the subscription, the program closes the connection and connects again.
- **Full state in each message.** The car sends all selected attributes in each message. A lost message does not hide a state for long.

## More events later

The program watches only doors, windows, sunroof, trunk and hood. CarData has more attributes. A new event needs a change in the code. Open an issue to ask for one.

## Technical details

| Item | Value |
|---|---|
| Login | OAuth 2.0 Device Code Flow with PKCE, `customer.bmwgroup.com/gcdm/oauth` |
| Scopes | `authenticate_user openid cardata:streaming:read cardata:api:read`. BMW's guide asks for both CarData scopes. The program uses only the stream and does not keep the access token. A login with only the stream scope is not tested. |
| Stream | MQTT 3.1.1, `customer.streaming-cardata.bmwgroup.com:9000`, TLS 1.3 required |
| MQTT user and password | GCID and ID token |
| Topic | `<GCID>/+` (all cars of the account) |
| Keepalive | 30 seconds. The broker closes a connection with a 60 second keepalive. |
| QoS | 0. The broker supports only QoS 0. |

The system Python on macOS uses LibreSSL. It does not support TLS 1.3. For this reason the program uses Node.js.

**Next step:** Go to the [quick setup](00-quick-setup.md).
