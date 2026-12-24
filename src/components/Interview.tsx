"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { MIN_ANSWERS, MIN_WORDS, progress, type Answer, type Photo } from "@/lib/material";

async function post(url: string, body: unknown) {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(j.error ?? `Error ${res.status}`);
  return j;
}

/** Phone photos are huge. Make them web-sized before sending; this also drops location data. */
async function shrink(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
  const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas"); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("That photo could not be read."))), "image/jpeg", 0.84));
}

export interface InterviewRow { id: string; kind: "topic" | "rewrite"; title: string; answers: Answer[]; photos: Photo[] }

export function InterviewCard({ siteId, row, open: startOpen }: { siteId: string; row: InterviewRow; open?: boolean }) {
  const base = `/api/sites/${siteId}`;
  const router = useRouter();
  const [open, setOpen] = useState(!!startOpen);
  const [answers, setAnswers] = useState(row.answers);
  const [photos, setPhotos] = useState(row.photos);
  const [state, setState] = useState<"saved" | "saving" | "dirty" | "error">("saved");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const p = progress({ answers });
  const latest = useRef({ answers, photos }); latest.current = { answers, photos };
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saving = useRef<Promise<unknown>>(Promise.resolve());

  // Saves run one after another, always with the newest text, so a slow save can never overwrite a later one.
  function save() {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    saving.current = saving.current.catch(() => undefined).then(async () => {
      const now = latest.current; setState("saving");
      try { await post(`${base}/save-answers`, { kind: row.kind, id: row.id, ...now }); setState(latest.current === now || (latest.current.answers === now.answers && latest.current.photos === now.photos) ? "saved" : "dirty"); setMsg(""); }
      catch (e) { setState("error"); setMsg((e as Error).message); throw e; }
    });
    return saving.current;
  }
  const later = () => { setState("dirty"); if (timer.current) clearTimeout(timer.current); timer.current = setTimeout(() => save().catch(() => undefined), 1200); };
  useEffect(() => {
    if (state === "saved") return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", warn); return () => window.removeEventListener("beforeunload", warn);
  }, [state]);

  async function addPhoto(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true); setMsg("");
    try {
      for (const f of [...files].slice(0, 6 - photos.length)) {
        const res = await fetch(`${base}/photo`, { method: "POST", headers: { "Content-Type": "image/jpeg" }, body: await shrink(f) });
        const j = await res.json(); if (!res.ok) throw new Error(j.error);
        latest.current = { ...latest.current, photos: [...latest.current.photos, { id: j.id, url: j.url, caption: "" }] };
        setPhotos(latest.current.photos);
      }
      await save();
    } catch (e) { setMsg((e as Error).message || "That photo could not be added."); }
    setBusy(false);
  }
  async function write() {
    setBusy(true); setMsg("Researching and writing. This takes two to four minutes. You can leave this page open.");
    try {
      await save();
      const r = (await post(`${base}/generate`, { only: row.id, count: 1 })).results as string[];
      const bad = r.find((x) => x.startsWith("ERROR") || x.startsWith("skipped"));
      if (bad) setMsg(bad.replace(/^(ERROR|skipped):[^:]*:/, "").trim());
      else { setMsg("Written. It is waiting in Articles for your review."); router.refresh(); }
    } catch (e) { setMsg(`${(e as Error).message}. Your answers are safe. It will be tried again tonight.`); }
    setBusy(false);
  }
  async function skip() {
    if (!window.confirm(`Put "${row.title}" aside? Your answers are kept.`)) return;
    setBusy(true);
    try { await post(`${base}/skip-interview`, { kind: row.kind, id: row.id }); router.refresh(); } catch (e) { setMsg((e as Error).message); setBusy(false); }
  }

  const label = state === "saving" ? "Saving" : state === "dirty" ? "Not saved yet" : state === "error" ? "Not saved" : p.words ? "Saved" : "";
  return (
    <section className="card iv">
      <button className="ivhead" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="ivtitle">{row.title}</span>
        <span className={`badge ${p.ready ? "ok" : p.answered ? "attn" : ""}`}>{p.ready ? "Ready to write" : p.answered ? p.need : row.kind === "rewrite" ? "Rewrite" : "Not started"}</span>
      </button>
      {open && (
        <div className="ivbody">
          {answers.map((x, i) => (
            <div key={i} className="ivq">
              <label htmlFor={`${row.id}-${i}`}>{x.q}</label>
              <textarea id={`${row.id}-${i}`} rows={3} value={x.a} disabled={busy} placeholder="Say it how you would say it to a friend. Skip it if it does not fit." onChange={(e) => { const n = answers.map((y, k) => (k === i ? { ...y, a: e.target.value } : y)); setAnswers(n); later(); }} onBlur={() => { if (state !== "saved") save().catch(() => undefined); }} />
            </div>
          ))}
          <div className="ivq">
            <label>Your own photos (even one from your phone helps a lot)</label>
            <div className="ivphotos">
              {photos.map((ph, i) => (
                <div key={ph.id}>
                  <img src={ph.url} alt={ph.caption || "Your photo"} />
                  <input value={ph.caption} placeholder="What is in it, and where?" aria-label="Photo caption" onChange={(e) => { setPhotos(photos.map((y, k) => (k === i ? { ...y, caption: e.target.value } : y))); later(); }} />
                  <button className="sm" disabled={busy} onClick={() => { setPhotos(photos.filter((_, k) => k !== i)); later(); }}>Remove</button>
                </div>
              ))}
              {photos.length < 6 && <label className="btn sm">Add photos<input type="file" accept="image/*" multiple hidden disabled={busy} onChange={(e) => { addPhoto(e.target.files); e.target.value = ""; }} /></label>}
            </div>
          </div>
          <div className="ivfoot">
            <button className={p.ready ? "mark" : ""} disabled={!p.ready || busy} onClick={write}>{busy ? "Working" : "Write it now"}</button>
            <span className="muted" role="status">{msg || (p.ready ? "Ready. It is also written by itself overnight." : `Needs ${MIN_ANSWERS} answers and about ${MIN_WORDS} words. You have ${p.answered} and ${p.words}.`)}</span>
            <span className={`muted ${state === "error" ? "c-bad" : ""}`} style={{ marginLeft: "auto" }}>{label}</span>
            <button className="sm" disabled={busy} onClick={skip}>Put aside</button>
          </div>
        </div>
      )}
    </section>
  );
}

/** Start new interviews: let the tool choose, name a topic, or pick a live post to rewrite. */
export function StartInterviews({ siteId, posts }: { siteId: string; posts: { id: number; title: string; words: number }[] }) {
  const router = useRouter();
  const [topic, setTopic] = useState(""); const [pid, setPid] = useState(""); const [busy, setBusy] = useState(""); const [msg, setMsg] = useState("");
  async function go(kind: string, action: string, body: unknown) {
    setBusy(kind); setMsg("");
    try {
      const j = await post(`/api/sites/${siteId}/${action}`, body);
      setMsg(j.started ? `Questions are ready for: ${j.topics.join("; ")}` : "No fresh topic was found. Get ideas on the Topics page, or type your own below."); setTopic(""); setPid(""); router.refresh();
    } catch (e) { setMsg((e as Error).message); }
    setBusy("");
  }
  return (
    <div className="card ivstart">
      <div className="row"><button className="mark" disabled={!!busy} onClick={() => go("auto", "start-interviews", { count: 4 })}>{busy === "auto" ? "Writing your questions" : "Give me 4 topics"}</button><span className="muted">Picks topics you have lived, spread across your columns.</span></div>
      <form className="row" onSubmit={(e) => { e.preventDefault(); if (topic.trim()) go("own", "start-interviews", { topic }); }}>
        <input value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="Or type your own topic" aria-label="Your own topic" /><button disabled={!!busy || !topic.trim()}>{busy === "own" ? "Working" : "Interview me"}</button>
      </form>
      {posts.length > 0 && <div className="row">
        <select value={pid} onChange={(e) => setPid(e.target.value)} aria-label="Rewrite a live post"><option value="">Or rewrite a live post with your experience</option>{posts.map((p) => <option key={p.id} value={p.id}>{p.title} ({p.words} words)</option>)}</select>
        <button disabled={!!busy || !pid} onClick={() => go("re", "start-rewrite", { post_id: Number(pid) })}>{busy === "re" ? "Working" : "Interview me"}</button>
      </div>}
      {msg && <p className="muted" role="status" style={{ margin: 0 }}>{msg}</p>}
    </div>
  );
}
