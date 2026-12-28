# Feed Android App (by BMR inc.)

Standalone signed Android app (`com.bmrinc.feed`) for **Feed** (`https://feedmedia.web.app/`), built for **Android 9 (API 28) through Android 15/16 (API 35+)** using pure Android SDK 35 tooling (`aapt2` + `javac` + `d8` + `zipalign` + `apksigner`).

## Latest Release: `Feed-v2.0.4-release.apk` (~2.4 MB, `versionCode 6`)
Replaces legacy account-picker popups, hardens chat privacy at the Android compositor level, adds powerful Story Camera zoom, fixes profile navigation, and optimizes HD calls:
- **Direct Chrome / Default Browser Google Sign-In (NO account popup)** — removes the native `AccountManager` popup completely. Tapping **Log in with Google** immediately launches your default system browser (Chrome, Brave, Samsung Internet, etc.) at `https://feedmedia.web.app/auth-handoff`, strictly excluding `com.bmrinc.feed`, and redirects straight back into the app with SHA-256 `state_hash`, one-time `nonce`, and `feed://auth-callback`.
- **Chat-Only Hard Screenshot & Screen-Recording Block (`FLAG_SECURE`)** — `FeedBridge.setSecureScreen(boolean)` turns on `WindowManager.LayoutParams.FLAG_SECURE` strictly inside `/chat` (blocks screenshots, records black video on screen capture, hides chat previews from Recents) and clears it immediately on every other page.
- **Story Camera Hybrid Zoom** — supports hardware optical/sensor `zoom` constraints plus smooth digital preview/canvas-crop zoom up to `5×+`, two-finger pinch-to-zoom, and compact `1× / 2× / 3× / 5×` preset pills + fine slider.
- **Profile Routing Fix** — clicking another person now navigates cleanly to `/@username` instead of bouncing back to your own profile, and resolves profile-to-profile clicks seamlessly.
- **HD Audio & Video Call Optimization** — H.264 hardware-first codec priority, `balanced` degradationPreference, fast-ramp 3.5 Mbps HD video + crisp 48 kHz mono Opus HD voice, real glare-free `ice_restart` renegotiation, early encrypted ICE buffering, improved audio sink playback, and HD 128 kbps Opus recording in Live Spaces.
- **Same Signing Certificate** as `v2.0.0` / `v2.0.1` / `v2.0.2` / `v2.0.3` (`SHA-256: 7e81fbf1117067a6b2e359db525d732c72f96b7436fca43e80b356fc42c7da24`) — upgrades cleanly directly over any previous version!

## Files on this branch
- `Feed-v2.0.4-release.apk` — Latest signed release APK (`2.53 MB`, `versionCode 6`)
- `Feed-v2.0.3-release.apk` — Previous `v2.0.3` archive
- `Feed-v2.0.2-release.apk` — Previous `v2.0.2` archive
- `Feed-v2.0.1-release.apk` — Previous `v2.0.1` archive
- `Feed-v2.0.0-release.apk` — Previous `v2.0.0` archive
- `Feed-v1.0.0-release.apk` — Original `v1.0.0` archive
- `feed_playstore_512.png` — `512×512` master launcher icon
- `android-version.sample.json` — Template for optional future APK self-update prompts
