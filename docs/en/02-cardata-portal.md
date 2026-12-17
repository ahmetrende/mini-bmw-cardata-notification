# Turn on CarData in the MINI portal

[Türkçe](../tr/02-cardata-portali.md) · [README](../../README.md)

This page is the manual setup with all details. The short way is the [quick setup](00-quick-setup.md).

Use a desktop browser. The portal can fail on a phone.

You do three things here:
1. Turn on CarData.
2. Create a Client ID.
3. Set up the data stream.

Keep the Client ID. You need it for the server setup.

## 1. Open the portal

1. Open https://www.mini.co.uk/en-gb/mymini/vehicle-overview
2. Log in with your MINI ID (the account of the MINI app).
3. Check that your car is in the list. If it is not, add the car in the MINI app first.

Your country can have its own portal. The UK address worked for a car in Türkiye. The German address (`https://www.mini.de/de-de/mymini/vehicle-overview`) also worked with the same account. For a BMW, use the My BMW portal of your country.

BMW lists "a supported market (EU)" as a CarData requirement. The test car was outside the EU and it worked.

## 2. Turn on CarData

1. Find your car. Select **MINI CarData**.
2. Press **Activate now**.
3. Accept the two windows that open: the general terms and the CarData terms of use.

A red bar "An error occurred ... (SERVICE)" can show at the top of the page. It means that some lists did not load. It did not stop the setup. Continue.

## 3. Create a Client ID

1. Scroll to **Technical access to MINI CarData**.
2. Press **Create CarData Client**.
3. A line **Client ID** shows. Example: `1a2b3c4d-1111-2222-3333-444455556666`
4. Copy the Client ID and keep it.

## 4. Subscribe to the services

The box has two switches. Turn them on **in this order**:

1. Turn on **Request access to CarData API**.
2. **Wait 60 seconds.** The BMW server needs time to activate the permission.
3. Turn on **CarData Stream**.
4. Wait 60 more seconds.

Do **not** press **Authenticate device** now. You use that button in the server setup, after the program makes a code.

## 5. Set up the data stream

1. In the section **CarData Streaming**, press **Configure data stream**.
2. Use the search box. Find the attributes in the table below. Tick each one.
3. Press **Show selected attributes only** and check your list. You need 14 lines or more.
4. Press **Submit and initiate stream**.
5. On the main page, check that **Configuration status** shows **ready**.

**Required attributes:**

| Search for | Tick |
|---|---|
| `window.row` | 4 windows: `row1.driver`, `row1.passenger`, `row2.driver`, `row2.passenger` (`...window.rowX.Y.status`) |
| `isOpen` | 4 doors: `vehicle.cabin.door.rowX.Y.isOpen` |
| `isOpen` | `vehicle.body.trunk.isOpen`, `vehicle.body.trunk.door.isOpen`, `vehicle.body.hood.isOpen` |
| `sunroof` | `vehicle.cabin.sunroof.status`, `vehicle.cabin.sunroof.tiltStatus` |
| `travelledDistance` | `vehicle.vehicle.travelledDistance` (the program needs it to find driving) |

**Optional attributes:**

| Attribute | Reason |
|---|---|
| `vehicle.cabin.door.status` | Central lock. Recommended. A notification comes as soon as you lock the car. The program also knows when the car drives. The tested car sends it. |
| `vehicle.drivetrain.engine.isIgnitionOn` | Ignition state. The tested car did not send it. |
| `vehicle.isMoving` | Motion state. The tested car did not send it. |
| `vehicle.cabin.sunroof.overallStatus` | General sunroof state. The program only records it. |
| `vehicle.powertrain.electric.battery.stateOfCharge.displayed` | Battery level in percent. For the setting `notify_battery`. Electric and hybrid cars. Not tested. Alternative: `vehicle.drivetrain.batteryManagement.header`. |
| `vehicle.drivetrain.electricEngine.kombiRemainingElectricRange` | Remaining electric range. For the setting `notify_battery`. Not tested. Alternatives: `vehicle.drivetrain.electricEngine.remainingElectricRange` and `vehicle.drivetrain.lastRemainingRange`. |
| `vehicle.drivetrain.electricEngine.charging.status` | Charging state: `INITIALIZATION`, `CHARGINGACTIVE`, `CHARGINGPAUSED`, `CHARGINGENDED`, `CHARGINGERROR` or `NOCHARGING`. For the setting `notify_battery`. The tested car sends it. |
| `vehicle.body.chargingPort.status` | Plug state: `CONNECTED` or `DISCONNECTED`. For the setting `notify_battery`. The tested car sends it. |
| `vehicle.cabin.infotainment.navigation.currentLocation.latitude` | Position. For the settings `notify_drive_start` and `notify_location`. Select it together with the longitude. With `notify_drive_start`, the program also finds a drive start from a move of 100 m. With `notify_location`, the notifications show the place of the car and a map link. The program writes the positions of the car to the history file `messages.jsonl` on the server. Do not select it if you do not want positions on the server. |
| `vehicle.cabin.infotainment.navigation.currentLocation.longitude` | Position. For the settings `notify_drive_start` and `notify_location`. Select it together with the latitude. The same privacy note applies. |

The portal shows the attributes that exist for your car type. The stream sends only the attributes that your car supports. A missing attribute does not cause an error. The notification for that part does not work.

## Backup: the attribute list of the tested car

The author selected all attributes in the portal (December 2026). The car sent 45 of them in one week. The table shows these 45 attributes and 14 attributes that the author tested before and that the car did not send. The program needs only the attributes that say "required", "recommended" or a setting name. The others are optional. If the portal loses your list, tick these attributes again with **Change data selection**.

| Attribute | Use | Sent by the tested car |
|---|---|---|
| `vehicle.vehicle.travelledDistance` | Drive detection (required) | yes |
| `vehicle.cabin.door.status` | Lock state: titles, lock confirmation, drive detection (recommended) | yes |
| `vehicle.cabin.door.row1.driver.isOpen` | Door state (required) | yes |
| `vehicle.cabin.door.row1.passenger.isOpen` | Door state (required) | yes |
| `vehicle.cabin.door.row2.driver.isOpen` | Door state (required) | yes |
| `vehicle.cabin.door.row2.passenger.isOpen` | Door state (required) | yes |
| `vehicle.cabin.window.row1.driver.status` | Window state, fully or partly open (required) | yes |
| `vehicle.cabin.window.row1.passenger.status` | Window state, fully or partly open (required) | yes |
| `vehicle.cabin.window.row2.driver.status` | Window state, fully or partly open (required) | yes |
| `vehicle.cabin.window.row2.passenger.status` | Window state, fully or partly open (required) | yes |
| `vehicle.cabin.sunroof.status` | Sunroof state (required) | yes |
| `vehicle.cabin.sunroof.tiltStatus` | Sunroof tilt state (required) | yes |
| `vehicle.body.trunk.isOpen` | Trunk state (required) | yes |
| `vehicle.body.trunk.door.isOpen` | Trunk state (required) | yes |
| `vehicle.body.hood.isOpen` | Hood state (required) | yes |
| `vehicle.drivetrain.batteryManagement.header` | Battery level (`notify_battery`) | yes |
| `vehicle.drivetrain.electricEngine.kombiRemainingElectricRange` | Range (`notify_battery`) | yes |
| `vehicle.drivetrain.lastRemainingRange` | Range, alternative (`notify_battery`) | yes |
| `vehicle.drivetrain.electricEngine.charging.status` | Charging state (`notify_battery`) | yes |
| `vehicle.body.chargingPort.status` | Plug state (`notify_battery`) | yes |
| `vehicle.cabin.infotainment.navigation.currentLocation.latitude` | Position, latitude (`notify_drive_start`, `notify_location`) | yes |
| `vehicle.cabin.infotainment.navigation.currentLocation.longitude` | Position, longitude (`notify_drive_start`, `notify_location`) | yes |
| `vehicle.cabin.sunroof.overallStatus` | General sunroof state. The program only records it. | yes |
| `vehicle.cabin.sunroof.relativePosition` | Sunroof opening in percent. Not used. | no |
| `vehicle.drivetrain.engine.isIgnitionOn` | Ignition state. The program uses it if the car sends it. | no |
| `vehicle.isMoving` | Motion state. The program uses it if the car sends it. | no |
| `vehicle.powertrain.electric.battery.stateOfCharge.displayed` | Battery level, alternative (`notify_battery`) | no |
| `vehicle.drivetrain.electricEngine.remainingElectricRange` | Range, alternative (`notify_battery`) | no |
| `vehicle.vehicle.antiTheftAlarmSystem.alarm.armStatus` | Alarm state. Not used. | no |
| `vehicle.vehicle.antiTheftAlarmSystem.alarm.isOn` | Alarm sounds (the car honks). Not used. Added on 2026-10-31 for a test. | yes (always `false` so far) |
| `vehicle.vehicle.antiTheftAlarmSystem.alarm.activationTime` | Time of the last alarm. Not used. Added on 2026-10-31 for a test. | not known yet |
| `vehicle.vehicle.speedRange.lowerBound` | Speed range. Not used. | no |
| `vehicle.vehicle.speedRange.upperBound` | Speed range. Not used. | no |
| `vehicle.body.trunk.isLocked` | Trunk lock. Not used. | no |
| `vehicle.powertrain.tractionBattery.charging.port.anyPosition.flap.isOpen` | Charging port flap. Not used. | no |
| `vehicle.trip.segment.end.travelledDistance` | Mileage after the last drive. Not used. | no |
| `vehicle.drivetrain.electricEngine.charging.connectorStatus` | Plug type and state. Not used. | no |
| `vehicle.drivetrain.electricEngine.charging.hvStatus` | High-voltage charging system. Not used. | no |
| `vehicle.cabin.infotainment.navigation.currentLocation.altitude` | Position, altitude. Not used. | yes |
| `vehicle.cabin.infotainment.navigation.currentLocation.heading` | Position, heading. Not used. | yes |
| `vehicle.body.chargingPort.plugEventId` | Id of the plug event. Not used. | yes |
| `vehicle.chassis.axle.row1.wheel.left.tire.pressure` | Tire pressure. Not used. | yes |
| `vehicle.chassis.axle.row1.wheel.left.tire.pressureTarget` | Target tire pressure. Not used. | yes |
| `vehicle.chassis.axle.row1.wheel.right.tire.pressure` | Tire pressure. Not used. | yes |
| `vehicle.chassis.axle.row1.wheel.right.tire.pressureTarget` | Target tire pressure. Not used. | yes |
| `vehicle.chassis.axle.row2.wheel.left.tire.pressure` | Tire pressure. Not used. | yes |
| `vehicle.chassis.axle.row2.wheel.left.tire.pressureTarget` | Target tire pressure. Not used. | yes |
| `vehicle.chassis.axle.row2.wheel.right.tire.pressure` | Tire pressure. Not used. | yes |
| `vehicle.chassis.axle.row2.wheel.right.tire.pressureTarget` | Target tire pressure. Not used. | yes |
| `vehicle.drivetrain.electricEngine.charging.chargingMode` | Charging mode. Not used. | yes |
| `vehicle.drivetrain.electricEngine.charging.method` | Charging method. Not used. | yes |
| `vehicle.drivetrain.electricEngine.charging.profile.climatizationActive` | Climate setting of the charging profile. A remote climate start did not change this value (2 tests, December 2026). Not used. | yes |
| `vehicle.drivetrain.electricEngine.charging.profile.isRcpConfigComplete` | Setting of the charging profile. Not used. | yes |
| `vehicle.drivetrain.electricEngine.charging.profile.timerType` | Timer type of the charging profile. Not used. | yes |
| `vehicle.powertrain.electric.battery.charging.power` | Charging power. Not used. | yes |
| `vehicle.trip.segment.accumulated.drivetrain.transmission.setting.fractionDriveEcoPro` | Drive summary: share of the drive mode. Not used. | yes |
| `vehicle.trip.segment.accumulated.drivetrain.transmission.setting.fractionDriveEcoProPlus` | Drive summary: share of the drive mode. Not used. | yes |
| `vehicle.trip.segment.accumulated.drivetrain.transmission.setting.fractionDriveElectric` | Drive summary: share of the drive mode. Not used. | yes |
| `vehicle.trip.segment.end.drivetrain.batteryManagement.hvSoc` | Battery level at the end of the drive. Not used. | yes |

## Portal problems

- **The button "Change data selection" can fail on the first press.** If the page does not change, press the button again.
- **Always use "Change data selection" to edit the list.** Do not type the selection page address in the browser. That page does not load your old selection. If you submit it, it deletes the old list.
- **The switch "Show selected attributes only" can fail.** Press it again, or reload the page.
- **The search matches part of a word.** The search `isOpen` also shows the charge flap and other lines. Tick only the lines of the table.

## Check

- [ ] You have the Client ID.
- [ ] CarData API and CarData Stream are on.
- [ ] The stream status is **ready**.

**Next step:** Go to [the ntfy app](03-ntfy.md).
