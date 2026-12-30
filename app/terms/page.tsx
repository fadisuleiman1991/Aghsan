import { languageNames, legalCopy } from "../../src/shared/i18n/translations";
export const metadata = { title: legalCopy.termsTitle };
const report = "mailto:fadi.sle@gmail.com?subject=Aghsan%20content%20report";
export default function TermsPage() {
  return (
    <main style={{ height: "100dvh", overflowY: "auto", padding: "clamp(16px,4vw,48px)", background: "var(--bg)", color: "var(--text)" }}>
      <article style={{ maxWidth: 880, margin: "auto", lineHeight: 1.9 }}>
        <nav style={{ display: "flex", gap: 20, flexWrap: "wrap" }}>
          <a href="/">{legalCopy.siteLink}</a>
          <a href="#ar">{languageNames.ar}</a>
          <a href="#en">{languageNames.en}</a>
          <a href="#de">{languageNames.de}</a>
          <a href="/privacy">{legalCopy.privacyLink}</a>
          <a href="/delete-account">{legalCopy.privacyDeletionNav}</a>
        </nav>
        {legalCopy.termsSections.map((section) => (
          <section key={section.id} id={section.id} lang={section.lang} dir={section.lang === "ar" ? "rtl" : "ltr"} style={{ paddingBlock: 24 }}>
            <h1>{section.title}</h1>
            {section.items.map(([title, text]) => (
              <section key={title}>
                <h2 style={{ fontSize: "1.2rem", marginTop: 24 }}>{title}</h2>
                <p>{text}</p>
              </section>
            ))}
            <a href={report}>fadi.sle@gmail.com</a>
            <p><a href="/privacy">{legalCopy.privacyLink}</a> · <a href="/delete-account">{legalCopy.privacyDeletionNav}</a></p>
          </section>
        ))}
      </article>
    </main>
  );
}
