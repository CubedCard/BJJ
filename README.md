# Grapple Tracker

A mobile-first Brazilian jiu-jitsu training log. Log rounds with local training partners, track results and submissions, and note what you worked on and what to try next. Each logged round starts an adjustable rest timer. You can pause it or skip the rest.

## Run the MVP

Use Node.js 24.15+ (24.x) or 26+.

```sh
cd bjj-fe
npm ci
npm start
```

Open `http://localhost:4200`. To try it on a phone on the same trusted network, use `npm start -- --host 0.0.0.0` and open `http://<your-computer-ip>:4200`.

No Spring server, database, or account is needed. Partners, belt settings, active sessions, and history are saved in this browser for this site, not synced or backed up. Clearing site data removes them. The rest timer catches up when the app returns to the foreground, but does not send background notifications.

## Verify

From `bjj-fe/`, run `npm run build` and `npm test -- --watch=false --browsers=ChromeHeadless`. Set `CHROME_BIN` to a compatible Chromium executable if Chrome is not installed.

The original Spring project in `bjj-be/` is not used by this MVP.
