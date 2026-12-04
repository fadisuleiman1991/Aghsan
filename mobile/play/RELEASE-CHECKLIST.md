# Google Play preparation — Aghsan

Status: technical Android project prepared; no Play Console submission or public release performed.

## Build outputs

- Debug-signed APK: installable preview for the owner to test, not a Play production release.
- Release AAB: buildable, but unsigned unless the owner supplies the protected upload-key environment variables described in the Android README.
- Package name (provisional until registered): app.aghsan.treedatarepresentation.
- Version code 1, version name 1.0.0, min SDK 26, target SDK 36.

## Required before Play review

1. Confirm this exact application ID before the first Play upload; changing it later creates another app.
2. Owner signs into Play Console securely and confirms the developer account is enrolled/verified. No password belongs in this project or chat.
3. Set up Play App Signing and generate/retain an upload key under the owner's control. Build and verify the signed release AAB.
4. Provide a public HTTPS privacy-policy URL naming Aghsan and its actual operator/contact. The app uses email/password accounts, user-entered trees and uploaded images through the existing Cloudflare-hosted backend; do not claim no data collection.
5. Implement a discoverable account-deletion request path inside the app AND an accessible web request page; the current website has account creation but no account-deletion workflow. This is a submission blocker, not a feature already completed.
6. Fill Data safety and content-rating forms based on the actual backend, public/private sharing, retained backups and future providers. No ads or analytics SDK were added to the native shell. Public publication is a user/admin action, not sharing all private trees.
7. Complete the privacy policy with actual retention/deletion rules, especially private backups. Do not publish the sample policy as a final legal statement without the owner's factual confirmation.
8. Prepare real phone screenshots (not simulated mockups) in Arabic/English as applicable. Prepare the 512 × 512 store icon and 1024 × 500 feature graphic separately; the launcher vector is included in the Android source.
9. Run internal testing and resolve crashes, login, OCR, export and print issues. Some new personal developer accounts require a closed test with at least 12 continuous opted-in testers for 14 days before production access.
10. Review Google Play's WebView/minimum-functionality policies. Ownership of the wrapped site and a successful build do not guarantee review acceptance.

## Device acceptance checklist

- Android 8+ and a recent Android System WebView; test at least one current Android 16 device.
- Startup, offline error/retry, rotation, system gestures, keyboard overlap, app relaunch and back handling.
- Registration, login, logout and session persistence; private/public tree access remains unchanged.
- Arabic RTL, English/German LTR, all themes; tree/table/grid/slides and pinned columns.
- Pick images and all supported document formats from Android Files; OCR handles selected language and progress.
- Export JSON/DOCX/XLSX via Save file; filenames, contents and MIME types are correct, including non-Latin names.
- Print / Save as PDF uses the HTML tree layout, includes accessible images, and works twice in the same session.
- Cancel file import/export/printing and retry, without stale callbacks or crashes.
- Same account on browser/app shows saved data; browser drafts are not synchronized automatically.
- No production credentials/private signing keys in APK/source/archive; release WebView debugging is disabled.

## Official references checked 2026-12-02

https://support.google.com/googleplay/android-developer/answer/11926878
https://support.google.com/googleplay/android-developer/answer/13327111
https://support.google.com/googleplay/android-developer/answer/14151465
https://developer.android.com/build/releases/agp-8-13-0-release-notes
