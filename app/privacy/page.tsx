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
        </nav>
        {sections.map((s) => (
          <section key={s.id} id={s.id} lang={s.lang} style={{ paddingBlock: 24 }}>
            <h1>{s.title}</h1>
            {s.items.map(([title, text]) => (
              <section key={title}>
                <h2 style={{ fontSize: "1.2rem", marginTop: 24 }}>{title}</h2>
                <p>{text}</p>
              </section>
            ))}
            <a href="/delete-account">{legalCopy.privacyDeletionCta}</a>
          </section>
        ))}
      </article>
    </main>
  );
}
