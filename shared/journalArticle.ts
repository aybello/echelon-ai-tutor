/** Authored HTML only. Public pages still sanitize before rendering articles. */
interface JournalCopy {
  slug: string;
  title: string;
  excerpt: string;
  tags: string;
  publishedAt: string;
  body: string;
  sources: [label: string, url: string][];
}

export function journalArticle(copy: JournalCopy, language: "en" | "fr" = "en") {
  const { body, sources, ...fields } = copy;
  const links = sources.map(([label, url]) => `<li><a href="${url}">${label}</a></li>`).join("");
  const checked = new Date(copy.publishedAt).toLocaleDateString(language === "fr" ? "fr-CA" : "en-US", {
    dateStyle: "long", timeZone: "UTC",
  });
  const scope = language === "fr"
    ? `Sources consultées le ${checked}. La révision technique est en attente. Les exemples sont des exercices d’étude. Vérifiez les exigences en vigueur auprès de l’organisme ou de l’employeur concerné.`
    : `Sources checked ${checked}. Technical review is pending. Examples are for study. Confirm current requirements with the relevant authority or employer.`;
  const content = `${body.trim()}
<h2>${language === "fr" ? "Sources et ressources" : "Sources and further reading"}</h2>
<ul>${links}</ul>
<p>${scope}</p>`;
  const wordCount = content.replace(/<[^>]*>/g, " ").trim().split(/\s+/).length;
  return {
    ...fields,
    content,
    language,
    author: "Echelon Institute",
    metaTitle: `${copy.title} | Echelon Institute`,
    metaDescription: copy.excerpt,
    updatedAt: copy.publishedAt,
    readingTimeMinutes: Math.ceil(wordCount / 210),
  };
}
