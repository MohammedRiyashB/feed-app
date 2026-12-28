# Feed Android App (by BMR inc.)

Standalone signed Android app (`com.bmrinc.feed`) for **Feed** (`https://feedmedia.web.app/`), built for **Android 9 (API 28) through Android 15/16 (API 35+)** using pure Android SDK 35 tooling (`aapt2` + `javac` + `d8` + `zipalign` + `apksigner`).

## Latest Release: `Feed-v2.0.2-release.apk` (~2.4 MB, `versionCode 4`)
Fixes in-app Google Sign-In and adds dedicated offline-bundled Info & Founder pages:
- **Native Android Google Account Picker** (`AccountManager.newChooseAccountIntent`) — tapping **Log in with Google** opens the system `"Choose an account to continue to Feed"` bottom sheet listing device Google accounts for easy one-tap login.
- **Fixed WebView Google OAuth Popup** — enables `CookieManager` third-party cookies + persistent `flush()` on page finish/pause/destroy, strips `; wv` / `Version/...` / `FeedAndroid/...` so Google sees a clean Chrome Mobile User-Agent, uses `setSupportMultipleWindows(false)` inside the OAuth popup so redirects complete cleanly, and wraps the popup in a themed safe-top dialog with a progress bar and `×` close button.
- **Dedicated Pages Bundled Offline** — includes `/about`, `/founder` (with local `founder.webp` portrait), `/help`, `/privacy`, `/terms`, `/storage`, and `/verified` matching the live website (`https://feedmedia.web.app/`).
- **Same Signing Certificate** as `v2.0.0` / `v2.0.1` (`SHA-256: 7e81fbf1117067a6b2e359db525d732c72f96b7436fca43e80b356fc42c7da24`) — installs cleanly directly over `v2.0.1`!

## Files on this branch
- `Feed-v2.0.2-release.apk` — Latest signed release APK (`2.4 MB`, `versionCode 4`)
- `Feed-v2.0.1-release.apk` — Previous `v2.0.1` archive
- `Feed-v2.0.0-release.apk` — Previous `v2.0.0` archive
- `Feed-v1.0.0-release.apk` — Original `v1.0.0` archive
- `feed_playstore_512.png` — `512×512` master launcher icon
- `android-version.sample.json` — Template for optional future APK self-update prompts
