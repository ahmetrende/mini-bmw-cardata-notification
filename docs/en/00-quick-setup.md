# Quick setup

[Türkçe](../tr/00-hizli-kurulum.md) · [README](../../README.md)

You need a computer with a browser, your phone, your MINI or BMW account, a Google account and a payment card.

The setup has three parts: the portal, the phone and the server. Do them in this order.

## Part 1: Turn on CarData in the portal

Use a desktop browser. The portal can fail on a phone.

1. Open https://www.mini.co.uk/en-gb/mymini/vehicle-overview
2. Log in with your MINI ID (the account of the MINI app).
3. Find your car. Select **MINI CarData**.

![The vehicle card and the MINI CarData link](../img/portal-1-vehicle.png)

4. Press **Activate now**.
5. Two windows open: the general terms and the CarData terms of use. Read them and accept them.
6. Scroll to **Technical access to MINI CarData**. Press **Create CarData Client**.
7. A line **Client ID** shows. Copy the Client ID and keep it. Example: `1a2b3c4d-1111-2222-3333-444455556666`
8. Turn on **Request access to CarData API**. Wait 60 seconds.
9. Turn on **CarData Stream**. Wait 60 more seconds.

![The Client ID line and the two switches, both on](../img/portal-2-client-id.png)

10. In the section **CarData Streaming**, press **Configure data stream**.
11. Use the search box. Search for each word in the table below. Tick only the lines that the table names.
12. Press **Show selected attributes only**. Check that the list has 14 lines or more.
13. Press **Submit and initiate stream**.
14. On the main page, check that **Configuration status** shows **ready**.

![The line Configuration status shows ready](../img/portal-3-ready.png)

Do **not** press **Authenticate device** now.

| Search for | Tick |
|---|---|
| `window.row` | 4 windows: `row1.driver`, `row1.passenger`, `row2.driver`, `row2.passenger` |
| `isOpen` | 4 doors: `vehicle.cabin.door.rowX.Y.isOpen` |
| `isOpen` | `vehicle.body.trunk.isOpen`, `vehicle.body.trunk.door.isOpen`, `vehicle.body.hood.isOpen` |
| `sunroof` | `vehicle.cabin.sunroof.status`, `vehicle.cabin.sunroof.tiltStatus` |
| `travelledDistance` | `vehicle.vehicle.travelledDistance` |
| `door.status` | `vehicle.cabin.door.status` (the central lock, recommended) |

Your country can have its own portal. For a BMW, use the My BMW portal of your country.

A red bar "An error occurred ... (SERVICE)" can show at the top of the page. It did not stop the setup. Continue. For other problems, see [the CarData portal](02-cardata-portal.md) page.

## Part 2: Install the ntfy app on your phone

[ntfy](https://ntfy.sh) is a free, open-source notification service. It needs no account and no phone number.

1. Install **ntfy** from the App Store (iPhone) or from Google Play or F-Droid (Android).
2. Open the app. If it asks for notification permission, allow it.

You type the topic name in Part 3. The script makes the name.

## Part 3: Start the free server

1. Sign up at https://cloud.google.com and enter your card. Google uses the card to check your identity. You pay nothing inside the [free limits](04-server-setup.md#free-limits).
2. Press this button. Google Cloud Shell opens in the browser.

[![Open in Cloud Shell](https://gstatic.com/cloudssh/images/open-btn.svg)](https://shell.cloud.google.com/cloudshell/editor?cloudshell_git_repo=https://github.com/ahmetrende/mini-bmw-cardata-notification&cloudshell_git_branch=main&show=terminal)

3. At the first start, a welcome window shows. Press **Continue** (**Devam** in the picture). Then Cloud Shell asks if you trust this repository. Confirm that you trust it. If you do not, Cloud Shell opens a temporary environment. That environment cannot use your Google account, and the script stops. If a window asks for permission, press **Authorize**. This window can also show when the script starts.

![The welcome window of Cloud Shell and its Continue button](../img/cloud-1-welcome.png)

4. Type this command in the terminal and press Enter:

```bash
bash deploy/setup.sh
```

5. Answer the questions: the language, the Client ID and the time zone. If you have more than one billing account, the script also asks which one to use.
6. The script shows what it will create. Read the list. The budget alert is free. Google sends you an e-mail when the cost comes near the limit. The alert does not stop the cost. Type `yes` and press Enter.
7. The script creates the project, the budget alert and the server. Each step shows a title that starts with `==>`. Wait until the script asks again.
8. The script shows a topic name. In the ntfy app, press **+**, type the name, keep the server `ntfy.sh` and press **Subscribe**. Then press Enter in the terminal.
9. The script shows the lines `USER_CODE` and `VERIFICATION_URI`. Open the link of the `VERIFICATION_URI` line on your computer or phone. Log in with your MINI ID. Type the code of the `USER_CODE` line and approve it. Wait for the page "Login successful". The code is valid for 5 minutes.
10. The script starts the program and sends a test notification to your phone. The setup is done.

If the script stops, run the same command again. It continues from the step that was not done.

The login and start steps of the script are not tested with a second account yet. If one of these steps fails, follow parts 7 and 8 of [the server setup](04-server-setup.md).

## If something goes wrong

| Problem | What to do |
|---|---|
| The script shows `STOPPED` | Read the line above it. Run `bash deploy/setup.sh` again. See also [Troubleshooting](05-operations.md#troubleshooting). |
| No test notification comes | The topic name in the ntfy app must be the name that the script showed. See also [Lost notifications](03-ntfy.md#lost-notifications). |
| The Cloud Shell window closed | Press the button of Part 3 again. Run the same command. The steps that are done do not run again. |
| **Configuration status** is not **ready** | See [Portal problems](02-cardata-portal.md#portal-problems). |

## What next

- [Test with the car](04-server-setup.md#9-test-with-the-car)
- [How it works](01-how-it-works.md)
- [Run and update the program](05-operations.md)
- [Optional: Pushover instead of ntfy](06-pushover.md)
- The manual setup with all details: [the CarData portal](02-cardata-portal.md), [the ntfy app](03-ntfy.md) and [the server](04-server-setup.md)
