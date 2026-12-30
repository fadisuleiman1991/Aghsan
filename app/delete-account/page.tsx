import AccountErasurePanel from "../../src/features/accounts/components/AccountErasurePanel";
import { legalCopy } from "../../src/shared/i18n/translations";
export const metadata = { title: legalCopy.deletionTitle };
const email = "fadi.sle@gmail.com";
const contact =
  "mailto:" +
  email +
  "?subject=" +
  encodeURIComponent(legalCopy.deletionEmailSubject) +
  "&body=" +
  encodeURIComponent(legalCopy.deletionEmailBody);
export default function DeletionPage() {
  return (
    <main
      style={{
        height: "100dvh",
        overflowY: "auto",
        padding: "clamp(16px,4vw,48px)",
        background: "var(--bg)",
        color: "var(--text)",
      }}
    >
      <article style={{ maxWidth: 800, margin: "auto", lineHeight: 1.9 }}>
        <nav style={{ display: "flex", gap: 20, flexWrap: "wrap" }}>
          <a href="/">{legalCopy.siteLink}</a>
          <a href="/privacy">{legalCopy.privacyLink}</a>
          <a href="/terms">{legalCopy.termsLink}</a>
        </nav>
        <AccountErasurePanel />
        <section lang="ar" dir="rtl">
          <h1>{legalCopy.deletionHeadingAr}</h1>
          <p>{legalCopy.deletionIntroAr}</p>
          <ol>
            <li>
              {legalCopy.deletionEmailIntroAr} <a href={contact}>{email}</a>
              {legalCopy.deletionEmailSubjectNoteAr}
            </li>
            <li>{legalCopy.deletionIncludeAr}</li>
            <li>{legalCopy.deletionVerificationAr}</li>
          </ol>
          <p>{legalCopy.deletionScopeAr}</p>
          <p>{legalCopy.deletionBackupsAr}</p>
          <a className="button primary" href={contact}>
            {legalCopy.deletionCtaAr}
          </a>
          <p>{legalCopy.deletionFallbackAr}</p>
        </section>
        <section lang="en">
          <h2>{legalCopy.deletionHeadingEn}</h2>
          <p>
            {legalCopy.deletionEmailIntroEn} <a href={contact}>{email}</a>{" "}
            {legalCopy.deletionEmailDetailsEn}
          </p>
          <p>{legalCopy.deletionVerificationEn}</p>
          <a className="button primary" href={contact}>
            {legalCopy.deletionCtaEn}
          </a>
        </section>
        <section lang="de">
          <h2>{legalCopy.deletionHeadingDe}</h2>
          <p>
            {legalCopy.deletionEmailIntroDe} <a href={contact}>{email}</a>{" "}
            {legalCopy.deletionEmailDetailsDe}
          </p>
          <p>{legalCopy.deletionVerificationDe}</p>
          <a className="button primary" href={contact}>
            {legalCopy.deletionCtaDe}
          </a>
        </section>
      </article>
    </main>
  );
}
