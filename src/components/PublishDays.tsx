"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
const D = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export function PublishDays({ siteId, days }: { siteId: string; days: number[] }) {
  const router = useRouter(); const [on, setOn] = useState(days); const [msg, setMsg] = useState("");
  async function toggle(i: number) {
    const next = on.includes(i) ? on.filter((x) => x !== i) : [...on, i].sort();
    if (!next.length) { setMsg("Keep at least one day."); return; }
    const before = on; setOn(next); setMsg("Saving");
    const res = await fetch(`/api/sites/${siteId}/publish-days`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ days: next }) });
    if (res.ok) { setMsg("Saved"); router.refresh(); } else { setOn(before); setMsg((await res.json().catch(() => ({}))).error ?? "Couldn't save."); }
  }
  return <div className="row"><div className="seg" role="group" aria-label="Publishing days">{D.map((d, i) => <button key={d} aria-pressed={on.includes(i)} className={on.includes(i) ? "on" : ""} onClick={() => toggle(i)}>{d}</button>)}</div><span className="muted" role="status">{msg || `${on.length} a week`}</span></div>;
}
