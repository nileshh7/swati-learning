# Android app ("Swati Learns")

`android/` holds a thin WebView app (package `com.krushiflow.learn`) that opens https://learn.krushiflow.com/app/.

**What it adds:**
- full screen;
- the microphone allowed once;
- sound with no first tap;
- the screen kept awake;
- Android back button = back inside the app;
- an offline page.

**What stays on the site:** all lessons. A lesson change needs only a site deploy, not a new APK.

**Build** (only when the Android code changes):
1. In `android/`, run `./gradlew assembleDebug --offline`. It needs AGP 8.11.1 (the version cached on the PC), Gradle 8.14 and compileSdk 36.
2. Bump `versionCode` first.
3. Copy the result to `SwatiLearns.apk` in the project root (`*.apk` is gitignored).

**Signing:** the PC's debug key (`~/.android/debug.keystore`) signs it. Another key cannot update the installed app.

**Testing:**
- There is no emulator yet (its image download is unfinished).
- Test on her tablet through adb (the one that comes with scrcpy is on the PC).

**Status:** `android/` is not committed yet. Ask the parent before committing it.
