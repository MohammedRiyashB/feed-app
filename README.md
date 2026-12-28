# Feed Android App (by BMR inc.)

Standalone signed Android app (`com.bmrinc.feed`) for **Feed** (`https://feedmedia.web.app/`), built for **Android 9 (API 28) through Android 15/16 (API 35+)** using pure Android SDK 35 tooling (`aapt2` + `javac` + `d8` + `zipalign` + `apksigner`).

## Latest Release: `Feed-v2.0.1-release.apk` (~2.3 MB, `versionCode 3`)
Fixes instant crash back to home screen on launch reported on `v2.0.0`:
- Calls `setContentView(root)` **before** configuring `WindowInsetsController` / edge-to-edge bars (matching the safe startup order of `v1.0.0`).
- Removes forced `View.LAYER_TYPE_HARDWARE` offscreen layers on `WebView` and `SplashOverlayView` (fixes Chromium GPU launch crashes).
- Uses a real XML drawable (`splash_empty.xml`) for Android 12+ `windowSplashScreenAnimatedIcon`.
- Isolates API 29 / 30 / 34 calls (`Api29ContrastHelper`, `Api30SystemBarsHelper`, `Api30InsetsHelper`, `Api34ScreenshotHelper`) and uses `LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES` safely across Android 9–16.
- Clamps `SplashOverlayView` clip bounds and adds a 3.4s safety finish timer so animations-off devices always reveal Home.
- Adds isolated `CrashActivity` (`:crash` process) with copyable stack trace and **Restart Feed** button so any unexpected OEM error is visible instead of silently closing.
- Same signing certificate as `v2.0.0` (`SHA-256: 7e81fbf1117067a6b2e359db525d732c72f96b7436fca43e80b356fc42c7da24`) — installs cleanly directly over `v2.0.0`! (If upgrading from `v1.0.0`, uninstall `v1.0.0` once first.)

## Files on this branch
- `Feed-v2.0.1-release.apk` — Latest crash-fixed full-asset signed release APK (`2.3 MB`, `versionCode 3`)
- `Feed-v2.0.0-release.apk` — Previous `v2.0.0` archive
- `Feed-v1.0.0-release.apk` — Original `v1.0.0` archive
- `feed_playstore_512.png` — `512×512` master launcher icon
- `android-version.sample.json` — Template for optional future APK self-update prompts
