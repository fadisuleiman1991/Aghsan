# Optional Google account sign-in (web)
This is independent of Google source importing. It requests only OpenID Connect identity scopes: `openid email profile`; no Gmail, YouTube, or Drive permission. The feature is off by default. Existing username/password/reset flows still operate. It has not been activated against a real Google account.

## Configure and verify in the private preview first

1. In a Google Cloud project controlled by the app owner, set up Google Auth Platform (Branding, Audience, and Data Access). Configure the brand/name, support and developer contact, app homepage, privacy policy and terms. Create a **Web application** OAuth client specifically for signing in to Aghsan. Do not reuse the OAuth client for Google source integration.
2. Give the preview OAuth client the exact HTTPS authorized redirect URI of your own private deployment, for example:
   `https://your-private-preview.example.invalid/api/auth/external/callback`
   Use that explicit origin only; no wildcard. In authorized JavaScript origins, add the same origin (no path) if requested by the Console.
3. For testing, use the authorized Google accounts chosen by the owner in the external application's testing audience. A production activation requires its own separate client/credentials, exact origin and verification. The existing original deployment's production URI would be
   `https://quiet-branch-demo-fs26.fadi-suleiman-de.chatgpt.site/api/auth/external/callback`.
   Do not change the original Site while its Android release is under review.
4. Save the actual values securely as per-deployment Worker bindings; never commit them or print them in logs. The exact binding names are:
   - `GOOGLE_SIGN_IN_CLIENT_ID`: Web application Client ID, ending in `.apps.googleusercontent.com`
   - `GOOGLE_SIGN_IN_CLIENT_SECRET`: Web application client secret
   - `GOOGLE_SIGN_IN_REDIRECT_URI`: exact callback URL above, corresponding to that deployment
   - `GOOGLE_SIGN_IN_ENABLED`: string `true` only after successful configuration review and permission to activate
   - Existing `AUTH_PEPPER` stays server-only; it must already be configured. Verify recovery email service works before enabling signup, because a Google-created account can set an Aghsan password through the existing email reset route.
5. Apply migration 0036 and validate provider/branding requirements. In a supported ordinary desktop or mobile browser, test with a **synthetic test account**: sign up with Google, check session, confirm terms have **not** been accepted implicitly, sign out, sign in, reset password, then test deletion through the established verified account deletion flow. Test a separate ordinary existing account: first log in by password, then link the matching verified Google address in Account settings after confirming its password, then sign out and Google sign in. Existing matching email must never be auto-linked.
6. Verify authorization denial, callback expiry, replay, account restrictions, link with wrong address and password, and unsupported webviews. Google does not permit OAuth inside embedded WebViews. Existing native Aghsan shells retain password login; implementing secure native sign-in via platform APIs/system browser and return-to-app session is a **separate task**. No native Google sign-in is advertised here.
7. For public release, complete Google's applicable brand verification, review privacy and required app/store data declarations and test on the real deployment. Google requires domain ownership verification for the homepage, privacy policy and authorized redirect origins. The hosted chatgpt.site preview is owner-only and domain verification has not been demonstrated; assess whether a verified custom domain is needed before public activation (see the policy compliance reference below). User-facing buttons use Google's approved G icon and self-hosted Google Sans fonts; assess the real rendered appearance during brand review. Keep it disabled until the owner authorizes activation and live checks succeed.

## Security / lifecycle

- Server-side authorization code exchange, 256-bit random state/nonce/verifier, PKCE S256, browser-bound HttpOnly Secure SameSite=Lax cookie, exact Origin on POST, fixed callback, one-time transaction claim, ten-minute expiry and cleanup of expired rows on later starts.
- Google token signature validated locally against Google's HTTPS JWK set; fixed issuer, RS256, key ID, audience, authorized party if present, expiration, issue time, nonce and subject checked. Authoritative verified Gmail/Google Workspace email only; third-party email requires an independent proof flow and is not accepted.
- Identity is keyed by name of provider and stable Google `sub`, never solely by email. Existing matching email does **not** grant access. Linking verifies an existing user's password and that exact active session remains valid and address matches; the protected administrator is not eligible. Changed provider email does not silently migrate the local recovery address. Local account deletion cascades the stable identity and pending account-bound transactions. Backups cover tree content only and do not copy auth mappings.
- New accounts are ordinary non-admin users with a random inaccessible initial password verifier and email verification; choose password recovery if a local password is needed. A separate account registration action is required, and no content-sharing terms are accepted automatically. Existing protected operations still require the regular explicit Terms of Use confirmation.
- No Google tokens are stored. No third-party resource API is invoked for sign-in. The provider adapter has a shared interface; other providers require their own issuer, signing-key and authoritative verified-email rules, provider consent and credentials. Microsoft/GitHub are not yet enabled or claimed ready.

Official references:
- [Google OpenID Connect](https://developers.google.com/identity/openid-connect/openid-connect)
- [Google ID token verification and verified email authority](https://developers.google.com/identity/gsi/web/guides/verify-google-id-token)
- [Google identity OAuth policy](https://developers.google.com/identity/protocols/oauth2/policies)
- [Google sign-in branding](https://developers.google.com/identity/branding-guidelines), [brand verification](https://developers.google.com/identity/verification/authentication-policy-compliance)
- Branded G asset: `https://developers.google.com/static/identity/images/g-logo.png` supplied by Google's branding guidelines. Google Sans font subsets from Google Fonts API (v77) bundled unmodified with the SIL OFL in `public/identity/OFL.txt`.

Mocked regression: `node --import tsx --test tests/external-signin.test.mjs tests/password-recovery-flow.test.mjs tests/account-erasure.test.mjs`.
