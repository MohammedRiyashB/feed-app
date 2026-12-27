# Feed Android App (by BMR inc.)

Standalone native Android app (`com.bmrinc.feed`) for **Feed** (`https://feedmedia.web.app/`), built for **Android 9 (API 28) through Android 15/16 (API 35+)** using pure Android SDK tooling (zero third-party runtime dependencies, **~140 KB signed APK**).

## Features Built
- **Threads-style Animated Splash Screen (Dark & Light Mode)**
  - Pure `#000000` (dark) / `#FFFFFF` (light) full-screen canvas matching Android system theme or your in-app Feed theme.
  - Official **Feed** squircle icon pop-in + silky left-to-right **Feed** script wordmark clip-wipe reveal.
  - Bottom attribution lockup: `from` + official **BMR inc.** monogram + **`BMR inc.`** wordmark.
- **Automatic In-App "Update available" Popup**
  - Detects every new **Feed** web release automatically by comparing the live bundle signature (`assets/index-*.js/.css`) on `https://feedmedia.web.app/` (no changes required on the live web app).
  - Also supports optional native APK upgrades by hosting `android-version.json` at `https://feedmedia.web.app/android-version.json` (see `android-version.sample.json`).
- **Native Device Integration**
  - Edge-to-edge safe insets across notched, punch-hole, gesture, and 3-button Android 9–16 devices.
  - **`blob:` QR Download Bridge**: tapping **Download** on the Binary `1010` QR card saves `feed-<username>-qr.png` natively to `Downloads/Feed/`.
  - Live **Camera & Microphone** permission forwarding for QR scanning and uploads, plus in-app Gallery picker + Camera capture (`FeedFileProvider`).
  - Deep links (`https://feedmedia.web.app/?user=...`, `?uid=...`, `?join=...`, and `feed://...`).
  - Google Sign-In OAuth popup window support + external app intent routing (WhatsApp, X, Telegram, Email).
  - Native Android Notification channels, Haptics, `BiometricPrompt`, Android 14+ `ScreenCaptureCallback`, `BootReceiver`, and multi-type `FeedForegroundService` (`dataSync|mediaPlayback|camera|microphone|mediaProjection`).
  - Branded **BMR inc.** offline fallback screen with **Try again**.

## Artifacts
- `dist/Feed-v1.0.0-release.apk` — Signed release APK (`v1` + `v2` + `v3` schemes, `minSdk 28`, `targetSdk 35`)
- `store-assets/feed_playstore_512.png` — `512×512` launcher icon
- `android-version.sample.json` — Template for optional future APK upgrade popups

## Rebuild Anytime
```bash
./build.sh
```

> **Note on Permissions & Play Store**: All requested permissions are declared in `app/src/main/AndroidManifest.xml` (42 total). Permissions such as `SYSTEM_ALERT_WINDOW`, `READ_PHONE_STATE`, `PROCESS_OUTGOING_CALLS`, `USE_FULL_SCREEN_INTENT`, `ACCESS_ADSERVICES_*`, and `FOREGROUND_SERVICE_MEDIA_PROJECTION` work cleanly for direct APK sideloading; if you later publish to Google Play, Play Console may require policy declaration forms for several of them.
