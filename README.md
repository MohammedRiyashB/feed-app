# Feed Android App (by BMR inc.)

Standalone signed Android app (`com.bmrinc.feed`) for **Feed** (`https://feedmedia.web.app/`), built for **Android 9 (API 28) through Android 15/16 (API 35+)** using pure Android SDK 35 tooling (`aapt2` + `javac` + `d8` + `zipalign` + `apksigner`, zero Gradle bloat).

## Latest Release: `Feed-v2.0.0-release.apk` (~2.3 MB)
- **Full Bundled Frontend Assets (`assets/www/`):** All 33 built web files (`2.16 MB`, uncompressed for instant zero-CPU `WebView` loading) baked right inside the APK — served on `https://feedmedia.web.app/` via `shouldInterceptRequest` so Firebase Auth, Google Sign-In, Firestore, Live Spaces, Notes, Music, GIFs, and client routing work identically to web with instant cold boot.
- **Custom 6-Phase 2,930 ms Hardware-Accelerated Splash Screen (`SplashOverlayView`):**
  - Pure `#000000` full-screen canvas matching `windowBackground` / Android 12+ `windowSplashScreenBackground` (zero white flash).
  - Exact 6-phase timeline: launch panel expansion (0–200 ms) → centered vector **Feed** mark + official **Feed** wordmark & bottom `from / BMR inc.` settle at 86% Y (200–400 ms) → calm static hold (400–1,850 ms) → right-to-left clipping-mask wordmark wipe & icon shrink/fade (1,850–2,660 ms) → `from / BMR inc.` alone (2,660–2,730 ms) → silky fade reveal into Home Feed (2,730–2,930 ms).
- **True Edge-to-Edge Fullscreen (Android 9–16):**
  - Draws behind status bar, display cutout/notch, and gesture/nav bar with fully transparent system bars and single-source `--safe-top` / `--safe-bottom` CSS insets (fixes top gap above Profile icons & DM chat header).
- **Play-Store-Style Automatic Updater (`UpdateManager` + `UpdateSheetOverlay`):**
  - Automatically checks `https://feedmedia.web.app/ota-manifest.json` (and optional `android-version.json` for native APK upgrades).
  - Circular progress ring around the Feed icon, live `MB / total MB · % · speed/s`, SHA-256 delta verification, atomic bundle swap, rollback safety, and automatic app restart after download finishes.
- **44 Declared Permissions & Native Bridges:** Camera, Mic, Photos/Videos, Precise/Coarse Location, Notifications, `REQUEST_INSTALL_PACKAGES`, Biometrics, `DETECT_SCREEN_CAPTURE` (Android 14+ screenshot privacy shield), `FeedFileProvider`, `FeedForegroundService`, `BootReceiver`, Google OAuth popup window, deep links (`https://feedmedia.web.app/*`, `feed://*`), and native QR PNG downloads to `Downloads/Feed/`.

> **Upgrade Note:** Because the previous `v1.0.0` release keystore from the earlier VM was unavailable, `v2.0.0` is signed with a new release certificate (`SHA-256: 7e81fbf1117067a6b2e359db525d732c72f96b7436fca43e80b356fc42c7da24`). Uninstall `v1.0.0` once before installing `v2.0.0`. Subsequent updates signed with `/home/antigravity/feed-android/signing/feed-bmr-release.jks` will upgrade in-place automatically.

## Files on this branch
- `Feed-v2.0.0-release.apk` — Latest full-asset signed release APK (`v2` + `v3` verified, `versionCode 2`, `versionName 2.0.0`, `2.3 MB`)
- `Feed-v1.0.0-release.apk` — Previous `v1.0.0` archive (preserved)
- `feed_playstore_512.png` — `512×512` master launcher icon
- `android-version.sample.json` — Template for optional future APK self-update prompts
