// Structured data helpers. The writing itself lives in compose.ts.
export function faqJsonLd(faq: { q: string; a: string }[]) {
  if (!faq.length) return null;
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  };
}

/** Appended at publish time (not stored in html_body, so the editor stays clean). */
export function withSchema(html: string, faq: unknown): string {
  if (!faq) return html;
  return `${html}\n<script type="application/ld+json">${JSON.stringify(faq).replace(/</g, "\\u003c")}</script>`;
}
