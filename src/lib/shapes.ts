// Article shapes, so a month of posts does not look like one template repeated.
export interface Shape { id: string; label: string; faq: boolean; table: boolean; sections: [number, number]; instruction: string }

export const SHAPES: Shape[] = [
  { id: "field-notes", label: "Field notes", faq: true, table: false, sections: [4, 5], instruction: "Write it as opinionated field notes: a short, concrete opening, then a few sections that each make one clear point and take a side. No comparison table." },
  { id: "decision-guide", label: "Decision guide", faq: true, table: true, sections: [5, 6], instruction: "Write it as a decision guide: 'if this is your situation, do that'. Include one comparison table with real criteria. Name the trade-offs honestly." },
  { id: "checklist", label: "Checklist", faq: false, table: false, sections: [5, 7], instruction: "Write it as a numbered, step-by-step checklist. Each step is a section with the exact action, how long it takes, and the usual mistake. No table, no FAQ." },
  { id: "myth-busting", label: "Myths and facts", faq: true, table: false, sections: [5, 6], instruction: "Structure it around common myths: state the myth, then what the evidence actually says, with sources. No table." },
  { id: "mistakes", label: "Common mistakes", faq: true, table: false, sections: [5, 6], instruction: "Structure it around the most common mistakes people make, each with the fix. No table." },
  { id: "deep-dive", label: "Deep dive", faq: true, table: true, sections: [5, 7], instruction: "Write a thorough explainer that builds from basics to advanced details. One comparison table only if it truly helps." },
  { id: "plan", label: "A week-by-week plan", faq: false, table: false, sections: [4, 6], instruction: "Write it as a practical plan over days or weeks, with what to do first and how to know it is working. No FAQ." },
];

export const shapeMarker = (id: string) => `<!--jg-shape:${id}-->`;
export const readShape = (html: string) => (html.match(/<!--jg-shape:([a-z-]+)-->/) ?? [])[1] ?? null;

/** Deterministic pick that avoids the shapes used by the most recent articles. */
export function pickShape(keyword: string, recentShapes: (string | null)[] = []): Shape {
  let h = 0; for (const c of keyword) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const avoid = new Set(recentShapes.filter(Boolean).slice(0, 3));
  for (let i = 0; i < SHAPES.length; i++) { const s = SHAPES[(h + i) % SHAPES.length]; if (!avoid.has(s.id)) return s; }
  return SHAPES[h % SHAPES.length];
}
