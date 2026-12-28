# Feed Android App (by BMR inc.)

Standalone signed Android app (`com.bmrinc.feed`) for **Feed** (`https://feedmedia.web.app/`), built for **Android 9 (API 28) through Android 15/16 (API 35+)** using pure Android SDK 35 tooling (`aapt2` + `javac` + `d8` + `zipalign` + `apksigner`).

## Latest Release: `Feed-v2.0.3-release.apk` (~2.4 MB, `versionCode 5`)
Adds **Chrome / default-browser Google Sign-In handoff** with SHA-256 deep-link verification (plus all latest OTA web features bundled):
- **Default Browser OAuth Handoff (`FeedBridge.openExternalBrowser`)** — tapping **Log in with Google** automatically opens your default system browser (Chrome, Brave, Samsung Internet, etc.) at `https://feedmedia.web.app/auth-handoff`, strictly excluding `com.bmrinc.feed` so there is no app-chooser loop.
- **Cryptographic Deep-Link Return (`feed://auth-callback` + `intent://` fallback)** — protects every login with CSPRNG `state` + `SHA-256(state)` (`state_hash`), one-time `nonce`, 180s expiry (`exp`), and `SHA-256` payload integrity hash (`hash`). Returning into the app dispatches `feed:auth-callback` live to `onNewIntent` (preserving both `?query` and `#fragment` on cold start too) and signs in via Firebase `signInWithCredential`.
- **Includes Latest Web Features:** Blue scalloped verification badge next to display names, free 1-year glassmorphism claim pill + 30s `/get-verified` page, standalone separate `/about`, `/founder`, `/help`, `/privacy`, `/terms`, `/storage`, `/verified` pages, and reply-modal music pill cleanup.
- **Same Signing Certificate** as `v2.0.0` / `v2.0.1` / `v2.0.2` (`SHA-256: 7e81fbf1117067a6b2e359db525d732c72f96b7436fca43e80b356fc42c7da24`) — upgrades cleanly directly over `v2.0.2`!

## Files on this branch
- `Feed-v2.0.3-release.apk` — Latest signed release APK (`2.4 MB`, `versionCode 5`)
- `Feed-v2.0.2-release.apk` — Previous `v2.0.2` archive
- `Feed-v2.0.1-release.apk` — Previous `v2.0.1` archive
- `Feed-v2.0.0-release.apk` — Previous `v2.0.0` archive
- `Feed-v1.0.0-release.apk` — Original `v1.0.0` archive
- `feed_playstore_512.png` — `512×512` master launcher icon
- `android-version.sample.json` — Template for optional future APK self-update prompts
