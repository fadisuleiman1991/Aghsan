# Aghsan Android preview

An Android shell around the production Aghsan React application. It shares the existing HTTPS backend and account data. Internet is required; this build does not provide offline editing or cross-device synchronization beyond the existing server saves.

## Implementation

Native Android Java/WebView was selected instead of Capacitor's development `server.url` mode because the existing Vinext application has server routes and same-origin cookie authentication. The website itself is unchanged. The shell includes:

- First-party session cookies, DOM storage and responsive website UI.
- System file picker without broad storage permissions.
- The public PDF guide downloads to the system Downloads folder on Android 10+. Older devices and older installed builds retain the document picker. Other exports still use the picker.
- Chunked Blob export to the Android document picker, retaining the filename and MIME type.
- Android print service / Save as PDF for the site's HTML print output.
- System share chooser for canonical tree links; the receiving app is selected by the user.
- System-bar/keyboard insets, back handling and a connection-error retry screen.
- Strict first-party HTTPS navigation, no TLS bypass, no cleartext traffic, no file URL access, no release WebView debugging.
- A per-navigation random nonce protects the JavaScript bridge from untrusted frames; only the trusted origin receives the closure containing it.

## Build

JDK 17+ (tested with 21), Gradle 8.13, Android SDK 36, Build Tools 35.0.0.

```sh
./gradlew :app:assembleDebug :app:lint
./gradlew :app:bundleRelease
```

Generate a local **preview-only** signing key first (never commit it):

```sh
mkdir -p .signing
keytool -genkeypair -keystore .signing/debug.keystore -storepass android -keypass android -alias androiddebugkey -keyalg RSA -keysize 2048 -validity 3650 -dname 'CN=Aghsan Preview,O=Android,C=DE'
```

Set `sdk.dir` in ignored `local.properties`, or configure `ANDROID_HOME`. The preview package is `app.aghsan.treedatarepresentation.debug`; production is `app.aghsan.treedatarepresentation`. Both target API 36 and support Android 8+ (API 26). Their app data are separate.

For a **signed Play upload bundle**, supply protected environment variables:

- ANDROID_KEYSTORE_PATH
- ANDROID_KEYSTORE_PASSWORD
- ANDROID_KEY_ALIAS
- ANDROID_KEY_PASSWORD

Without these variables, release AAB output is intentionally unsigned and **cannot be submitted to Play**. Do not use the debug key as the production upload key. The owner should retain the production key and use Play App Signing.

## Tests

`node test-native-hooks.mjs` verifies Blob chunk transport, filename/MIME, origin isolation, print transport and the share hook using synthetic data. Android lint, build and APK signature checks are separate. A successful build does not mean device-level import, OCR, printing and account sessions were exercised on a real phone; see the device checklist under `../play/`.
