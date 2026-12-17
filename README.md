# mini-bmw-cardata-notification

**Get a phone notification when a door, window, sunroof, trunk or hood stays open on your MINI or BMW.**

[Türkçe README](README.tr.md)

Start here: [the quick setup](docs/en/00-quick-setup.md). An AI coding agent can do the setup for you with [AGENTS.md](AGENTS.md). You do the logins, the terms and the approvals.

## What it does

The program reads the data stream of the BMW Group CarData service. You park the car and leave a part open. A notification arrives on your phone.

Example notification:

> **MINI locked, but a part is open**
> Sunroof (tilted) since 13:48, front right window since 13:50

The program only reads data. It sends no command to the car.

## Tested with

| Item | Value |
|---|---|
| Car | **MINI Countryman E (U25)** |
| Country | Türkiye |
| Phone | iPhone. Android was not tested. See the [phone notes](docs/en/03-ntfy.md#phone-notes). |
| Server | Google Cloud free server (e2-micro, Ubuntu 24.04) |

Other MINI and BMW cars may work. There is **no guarantee**. Each model sends different data. Read [How it works](docs/en/01-how-it-works.md) to see which data the program needs.

## Project status

This project is new. It can have bugs that nobody found yet. The author tested it with one car only.

The program watches doors, windows, sunroof, trunk and hood. CarData has more data, for example the alarm state. New events can come later. The settings and the behavior can change between versions.

Found a problem, or do you need a new event? Open an issue in this repository.

## Setup

The [quick setup](docs/en/00-quick-setup.md) is one page. You turn on CarData in the MINI portal and you install the ntfy app. Then one script creates the free server and starts the program.

The manual setup has all details: [the CarData portal](docs/en/02-cardata-portal.md), [the ntfy app](docs/en/03-ntfy.md) and [the server](docs/en/04-server-setup.md). After the setup, read [Run and update the program](docs/en/05-operations.md) and [How it works](docs/en/01-how-it-works.md).

## What you need

- A connected MINI or BMW. The car must show in the MINI or My BMW app. You must be the primary user.
- The account of that app (MINI ID or BMW ID).
- A phone for the ntfy app (iPhone or Android).
- A Google account and a payment card. Google asks for the card at sign-up. The server stays inside the free limits.
- A computer with a web browser.

## When do you get a notification?

| Situation | Notification |
|---|---|
| You park, leave the car, and a part stays open | After 10 minutes. At once when you lock the car (about 45 seconds later with `comfort_close_wait`). |
| A part is still open | Reminders 30 and 90 minutes after the first notification. Then no more. They stop when you come back to the car. |
| You close all parts | One message that says everything is closed. Not when you came back to the car and `lock_confirm` is on: then the next lock says it. |
| You lock the car and all parts are closed | Optional (`lock_confirm`): "locked, everything is closed". It shows that the system works. |
| You drive | No notification. Optional (`notify_drive_start`): one message with the start time when the car starts to move, or after a move of 100 m (with the location attributes). |

One notification lists all open parts. Parts with the same time share it. You change the wait times in `config.json`.

Optional (`notify_location`): the notifications show where the car is, for example "📍 Home · Everything is closed.", with a map link. The name comes from your own list of places, or from OpenStreetMap. See [Place in the notification](docs/en/01-how-it-works.md#place-in-the-notification).

More than one phone can get the notifications. Each phone subscribes to the same topic. See [More than one phone](docs/en/03-ntfy.md#more-than-one-phone).

Optional: the program can send the notifications through Pushover instead of ntfy, or through both services. One setting (`notify_service`) changes the service. ntfy stays the default. The author tested the steps on one iPhone. Android and a second phone are not tested. See [Pushover](docs/en/06-pushover.md).

## Limits

- **Lock state only on some cars.** The tested car sends the central lock (`vehicle.cabin.door.status`). The program then knows when you lock the car and when the car drives. Without it, the program reacts to "parked and open" only.
- **No ignition or speed data** on the tested car. The program finds driving from the odometer and the lock.
- **Without a lock, the notification comes 10 minutes after the driver door opens.** After a drive starts, the first odometer value comes in about 3 minutes, and in 10 minutes at most. A shorter wait gives false notifications at the start of a drive.
- **A long stop without the driver door opening** (30 minutes or more) counts as parked.
- **No delivery guarantee.** A notification can be lost between ntfy.sh and the phone. ntfy gives no delivery confirmation. In the author's setup, 4 notifications did not appear on the author's phone in 19 days. This is the author's report of one setup. It is not a general loss rate. See [Lost notifications](docs/en/03-ntfy.md#lost-notifications).
- **One connection for each account.** Do not run the program twice with the same account.
- **BMW can change the service.** The program can stop working without notice.

## Privacy and security

- `config.json` and `tokens.json` stay on your server. They are not in this repository.
- `tokens.json` gives read access to your car account. Do not share it.
- The ntfy topic name works like a password. Use a long random name.
- With Pushover, the token and the user key in `config.json` are secrets too.
- Notifications go through the ntfy.sh server, or through Pushover when you select it. The text has no plate number or VIN. It has no location, unless you turn on `notify_location`.
- With the two location attributes in the portal selection, the program writes the positions of the car to `messages.jsonl` on your server. Do not select them if you do not want this.
- With `notify_location`, the notification has the place name and a map link with the coordinates. With `location_lookup`, the program sends the position of a park that is not in your list of places to OpenStreetMap.
- The server accepts no incoming connection. SSH works only through the Google IAP tunnel.
- You can delete all access in the MINI portal. Press "Delete stream" and "Delete Client".

## Disclaimer

This is an unofficial project. BMW Group and MINI do not support it. BMW, MINI and CarData are trademarks of their owners. This project has no connection with them.

You use the program at your own risk. Do not use it as your only check for a safety or security matter. Obey the CarData terms of use in your portal.

## For developers and AI tools

An AI coding tool can help with the setup. Give it this repository. It reads [AGENTS.md](AGENTS.md). The person must do the login, card and consent steps.

```bash
npm ci
npm test
```

The tests use fake car data. They need no account. Issues and pull requests are welcome.

## License

[MIT](LICENSE)

**Next step:** Open the [quick setup](docs/en/00-quick-setup.md).
