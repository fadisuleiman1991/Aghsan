"use client";
import { regexHelpGroups } from "../../../../domain/filtering/regex-guide";
import { messages } from "../../../../shared/i18n/translations";
import { usePreferences } from "../../../preferences/preferences";

export default function RegexFilterGuide() {
  const {t}=usePreferences();
  return <section className="regex-filter-guide">
    <p>{t(messages.regexGuideIntro)}</p>
    {regexHelpGroups.map(group=><section className="regex-guide-group" key={group.title}>
      <h3>{t(group.title)}</h3>
      <dl className="regex-guide-list">
        {group.rows.map(row=><div key={row.label}>
          <dt>{t(row.label)}</dt>
          <dd className="regex-guide-patterns">{row.patterns.map(pattern=><bdi dir="ltr" key={pattern}><code>{pattern}</code></bdi>)}</dd>
        </div>)}
      </dl>
    </section>)}
    <p className="action-hint">{t(messages.regexGuideUnsupported)}</p>
  </section>;
}
