import { languageNames, legalCopy } from "../../src/shared/i18n/translations";
export const metadata = { title: legalCopy.privacyTitle };
const sections = legalCopy.privacySections;
export default function PrivacyPage() {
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
      <article style={{ maxWidth: 880, margin: "auto", lineHeight: 1.9 }}>
        <nav style={{ display: "flex", gap: 20, flexWrap: "wrap" }}>
          <a href="/">{legalCopy.siteLink}</a>
          <a href="#ar">{languageNames.ar}</a>
          <a href="#en">{languageNames.en}</a>
          <a href="#de">{languageNames.de}</a>
          <a href="/delete-account">{legalCopy.privacyDeletionNav}</a>
          <a href="/terms">{legalCopy.termsLink}</a>
        </nav>
        {sections.map((s) => (
          <section key={s.id} id={s.id} lang={s.lang} dir={s.lang === "ar" ? "rtl" : "ltr"} style={{ paddingBlock: 24 }}>
            <h1>{s.title}</h1>
            {s.items.map(([title, text]) => (
              <section key={title}>
                <h2 style={{ fontSize: "1.2rem", marginTop: 24 }}>{title}</h2>
                <p>{text}</p>
              </section>
            ))}
            <ul>
              <li><a href="https://developers.google.com/terms/api-services-user-data-policy">Google API Services User Data Policy (Limited Use)</a></li>
              <li><a href="https://www.youtube.com/t/terms">YouTube Terms of Service</a></li>
              <li><a href="https://policies.google.com/privacy">Google Privacy Policy</a></li>
              <li><a href="https://myaccount.google.com/permissions">Google Account permissions</a></li>
            </ul>
            <a href="/delete-account">{legalCopy.privacyDeletionCta}</a>
          </section>
        ))}
      </article>
    </main>
  );
}
