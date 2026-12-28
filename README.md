# Feed Android App (by BMR inc.)

Standalone signed Android app (`com.bmrinc.feed`) for **Feed** (`https://feedmedia.web.app/`), built for **Android 7.0 (API 24) through Android 15/16 (API 35+)** using pure Android SDK 35 tooling (`aapt2` + `javac` + `d8` + `zipalign` + `apksigner` / `apksig`).

## Latest Release: `Feed-v2.0.5-release.apk` (`2,529,901` bytes, `versionCode 7`)
Store-distribution hardening and quality upgrade built specifically to pass app-store review checks (Uptodown, VirusTotal, Android Package Installer) with zero regressions:
- **Zero-Warning Universal Signing (`v1 + v2 + v3`, SHA-256)** — `META-INF/MANIFEST.MF`, `META-INF/FEEDBMR.SF` (with `X-Android-APK-Signed: 2, 3` anti-stripping protection), and `META-INF/FEEDBMR.RSA` are ordered first in the archive alongside official Google APK Signature Scheme v2 + v3 blocks. Passes `apksigner verify` (both default `minSdk 24` and `--min-sdk-version 18`), `jarsigner -verify` (zero `JarInputStream` warnings), and `zipalign -c -p 4`.
- **Clean Store-Compliant Permissions** — removed 16+ unnecessary/restricted permissions (`REQUEST_INSTALL_PACKAGES`, `SYSTEM_ALERT_WINDOW`, `PROCESS_OUTGOING_CALLS`, `READ_PHONE_STATE`, `READ_CONTACTS`, `GET_ACCOUNTS`, `READ_CALENDAR`, `WRITE_CALENDAR`, `SET_ALARM`, `FOREGROUND_SERVICE_MEDIA_PROJECTION`, `USE_FULL_SCREEN_INTENT`, `RECEIVE_BOOT_COMPLETED`, `BILLING`, `AD_ID`, `ACCESS_ADSERVICES_*`, etc.), trimmed `FeedForegroundService` to `dataSync|mediaPlayback`, set `allowBackup="false"`, and restricted `BootReceiver` to `MY_PACKAGE_REPLACED` (`exported="false"`).
- **Removed Self-Updater APK Installer Code** — replaced `downloadAndInstallApk()` / `.apk` `FileProvider` MIME handling with safe `Intent.ACTION_VIEW` browser links; web frontend updates sync via verified SHA-256 OTA bundles (`ota-manifest.json`, `bundleHash: eb00e0c7aee5238d`).
- **Broader Device Compatibility** — lowered `minSdkVersion` to `24` (Android 7.0–16) with optional `<uses-feature android:required="false" />` declarations for camera, mic, GPS, and Wi-Fi.
- **Instagram-Style Randomized Discovery & Clean Media Metadata** — session-seeded FNV-1a weighted randomization across Home Feed, Explore, and Songs, full-brightness route transitions, `/` vs `/@username` routing fixes, and sanitized `[[song:...]]` tags and `alt` text.
- **All `v2.0.4` Features Included** — direct Chrome/default-browser Google OAuth handoff (`feed://auth-callback`, no native account popup), chat-only hardware `FLAG_SECURE` screenshot/screen-recording protection, hybrid zoom Story Camera (`5×+` + pinch-to-zoom), Live Spaces audio rooms, Friend Notes (music/location/GIF), Ghost 24h posts, and E2EE HD voice/video calls.
- **Same Signing Certificate** as `v1.0.0`–`v2.0.4` (`SHA-256: 7e81fbf1117067a6b2e359db525d732c72f96b7436fca43e80b356fc42c7da24`, `CN=Feed, OU=Mobile, O=BMR inc., L=India, C=IN`) — upgrades cleanly over every prior release!

## Files on this branch
- `Feed-v2.0.5-release.apk` — Latest store-hardened release APK (`2,529,901` bytes, `versionCode 7`, `SHA-256: afe43c6be78e3896870ba9569efbc1fb17032276d91bb12857d120eae2ce5a18`)
- `Feed-v2.0.4-release.apk` — Previous `v2.0.4` archive (`versionCode 6`)
- `Feed-v2.0.3-release.apk` — Previous `v2.0.3` archive
- `Feed-v2.0.2-release.apk` — Previous `v2.0.2` archive
- `Feed-v2.0.1-release.apk` — Previous `v2.0.1` archive
- `Feed-v2.0.0-release.apk` — Previous `v2.0.0` archive
- `Feed-v1.0.0-release.apk` — Original `v1.0.0` archive
- `feed_playstore_512.png` — `512×512` master launcher icon
- `android-version.sample.json` — Template for optional future update prompts
