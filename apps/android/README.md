# Aghsan Android preview

An Android shell around the production Aghsan React application. It shares the existing HTTPS backend and account data. Internet is required; this build does not provide offline editing or cross-device synchronization beyond the existing server saves.

## Implementation

Native Android Java/WebView was selected instead of Capacitor's development `server.url` mode because the existing Vinext application has server routes and same-origin cookie authentication. The website itself is unchanged. The shell includes:

- First-party session cookies, DOM storage and responsive website UI.
- System file picker without broad storage permissions.
- The public PDF guide downloads to the system Downloads folder on Android 10+. Older devices and older installed builds retain the document picker.
- On Android 10+ (API 29+), generated Blob exports and downloadable attachments save directly in the shared Downloads folder via scoped MediaStore storage. Safe filenames and MIME types are retained; existing files are not overwritten. Android 8–9 retain the document picker, without new storage permissions. PDF print output remains routed through Android printing / Save as PDF, while existing PDF attachments and the PDF guide download as files.
- Android print service / Save as PDF for the site's HTML print output.
- System share chooser for canonical tree links; the receiving app is selected by the user. The updated Android shell also receives shared text, URLs, and explicitly selected files from Android’s Share sheet. Up to eight content-URI files and 32 MiB in total are staged privately. Media files are reviewed together in one preview, with per-file names and inclusion controls, followed by one confirmation; documents needing independent import settings are reviewed individually. In Auto mode, supported photos, audio/video and PDFs retain the original bytes as attachments (16 MB per media file); supported text, structured and Office files use the existing import parser. Choosing an explicit file format still permits ordinary parsing (for example photo OCR). Unsupported files are rejected. No file is uploaded or tree saved until the user previews and confirms the existing import. Temporary files are discarded when the dialog is closed or the Activity is destroyed.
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

`node test-native-hooks.mjs` verifies Blob chunk transport, filename/MIME, origin isolation, print transport, outgoing share and incoming chunk transport using synthetic data. Host-side Java policy tests cover filename/MIME sanitization and transactional pending Downloads writes: compile `DownloadFilePolicy.java` and `tests/DownloadFilePolicyTest.java`, then run `app.aghsan.treedatarepresentation.DownloadFilePolicyTest`. Android lint, build and APK signature checks are separate. A successful build does not mean device-level import, OCR, printing and account sessions were exercised on a real phone; see the device checklist under [`docs/android/play/RELEASE-CHECKLIST.md`](../../docs/android/play/RELEASE-CHECKLIST.md).
