# MOLE two-phone GPS test

This is the first technical checkpoint for MOLE. It measures how often a Hunter sees **TAG** at tape-measured distances. A Node server performs the range check and only sends signal quality and tag eligibility to the other phone. The lab uses no accounts or paid services. It tests the GPS mechanic before integrating it into a multiplayer round.

## Run on this PC

In PowerShell, start the server from the MOLE folder with Node.js 20 or later:

```powershell
Set-Location 'C:\Users\sahil\Projects\Mole'
node .\gps-lab\server.mjs
```

Open **http://127.0.0.1:4173** in two tabs. In the first tab select **Desktop simulation**, check consent and click **Create test**. Join its pairing code in the other tab. Enable simulated fixes in both tabs. On the Runner tab, set the separation to **5 m**. On the Hunter tab, select **5 m** as the measured distance and start a trial with a **10 m** radius. The TAG button appears on the Hunter, and a successful tap shows confirmation on both. Export CSV after the 15-second trial completes. Two tabs simulate separate clients. Use separate browser profiles or windows if your browser copies tab session state when duplicating a tab.

## Connect two phones

Both phones must reach the same **trusted HTTPS address** for browser GPS. If you already have a trusted HTTPS reverse proxy, point it at `http://127.0.0.1:4173`. You can also put an authenticated HTTPS tunnel in front of the local server and use its address privately with your testers. If you have a cert and key trusted by both phones for a LAN hostname, the Node server can serve HTTPS directly. Set `MOLE_TLS_CERT` and `MOLE_TLS_KEY` to the two file paths and `MOLE_HOST` to the LAN address to listen on before starting. Keep the server on for the whole session.

On the first phone, keep **Phone GPS** selected and create a test. On the other, join with the pairing code. Enable GPS on both and leave the app open. The blue dot and accuracy ring use this device’s live fix. Drag the map to look around, then tap the location arrow to follow your position again. Old fixes are marked **Last known location** after 15 seconds. The OpenStreetMap tiles require internet access and their requests identify the area you view. The paired phone receives only signal quality and game status.

The lab uploads the latest high-accuracy browser fix about every 5 seconds. The Hunter polls for TAG every 2 seconds. Each fix must report accuracy of 10 m or better and be younger than 10 seconds. A TAG offer lasts up to 5 seconds, disappears on the next poll when eligibility is lost, and is checked again on tap. One offer per trial keeps repeated alerts from inflating the count.

The server holds the latest coordinates in memory and clears them on **Stop sharing**, on exit, or within about 15 seconds of the fix. The CSV contains no positions or names. Export results before closing the Hunter session. Session data is also discarded when the server restarts or the room expires.

## Field protocol

1. In daylight, find a level, unobstructed pedestrian area. Bring a tape measure, markers, and two charged phones. Keep both displays awake and give GPS up to a minute to settle. Note device models and the setting somewhere separate from the CSV.
2. Mark **5, 10, 15 and 20 m** from the Runner. With both participants stopped on the selected marks, start a 15-second trial on the Hunter at an initial rule of **10 m, immediate**. Repeat 10 times per mark, mixing distances and swapping phones or roles halfway through. Some trials should test what happens when you tap. Record any TAG display even if you never tap it.
3. Repeat under tree cover or near buildings on safe ground. In a separate set, have a spotter call the instant the walking Hunter crosses a marked line and start the trial on that call. Latency is measured from the **Start** tap, so note any consistent reaction delay. Keep the stationary and walking sets in separate CSVs.
4. Review the baseline before changing a rule. Compare **12 m with a 2-second confirm** if the 10 m baseline misses often. Repeat both near and far marks with identical settings and comparable phones. A longer radius can increase false offers, and a hold can make waits longer.

The CSV records `goodAtMark`, whether both uploaded fixes were good when the server opened the trial, and `goodDuring`, whether that happened during it. `displayed` and `shownMs` come from the Hunter browser. `offeredMs` is server time from trial start to an offer, and `attempt` is the server verdict on a tap. A server offer with an unconfirmed display is a missing display observation. Treat it separately and rerun it. Avoid refreshing during a trial because the browser's start timestamp will be lost.

For the PRD's **90% target**, divide displays within 3,000 ms by all 10 m trials that had good fixes at the mark and a usable display observation. Report the count of weak or stale trials too. For false activations, count all shown TAGs at 20 m and divide by valid 20 m trials. The PRD's **under 5%** threshold applies beyond 15 m. Ten repeats per mark are a smoke test. If zero trials show a false offer, at least 59 independent 20 m trials are needed for a one-sided 95% exact upper bound below 5%. Use several phone pairs and report each test condition.

The [manual playtest](../playtest/START%20HERE.md) measures whether the chase and suspicion work with friends, including whether they want another round.

## Verify the lab

```powershell
node .\gps-lab\server.test.mjs
```
