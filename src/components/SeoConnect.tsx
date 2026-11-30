"use client";
import { useState } from "react";
import { ActionButton } from "./ActionButton";
import { SEO_SNIPPET } from "@/lib/snippet";

export function SeoConnect({ siteId, plugin }: { siteId: string; plugin: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="card">
      <div className="row between">
        <div style={{ maxWidth: "62ch" }}>
          <strong>SEO fields (focus keyword and description)</strong>
          <p className="muted" style={{ margin: "4px 0 0" }}>
            {plugin === "none" ? "First choose your SEO plugin (Rank Math or Yoast) in the settings below. " : ""}
            Rank Math and Yoast do not let outside tools save their fields unless WordPress is told to allow it. Without that, posts arrive with the focus keyword shown as "not set", which drags the score down. Press the test to see where you stand.
          </p>
        </div>
        <ActionButton url={`/api/sites/${siteId}/test-seo`} label="Test SEO fields" mark />
      </div>
      <details style={{ marginTop: 14 }}>
        <summary style={{ cursor: "pointer", fontWeight: 700 }}>One-time setup (about 3 minutes)</summary>
        <ol style={{ margin: "10px 0 0", paddingLeft: 20, lineHeight: 1.7 }}>
          <li>In WordPress admin, go to <strong>Plugins, Add New</strong>, search for <strong>WPCode</strong>, then <strong>Install</strong> and <strong>Activate</strong>.</li>
          <li>Go to <strong>Code Snippets, Add Snippet</strong>, choose <strong>Add Your Own Code</strong>, then <strong>PHP Snippet</strong>.</li>
          <li>Press the button below to copy the code, paste it into the box, switch the snippet to <strong>Active</strong>, and <strong>Save</strong>.</li>
          <li>Come back here and press <strong>Test SEO fields</strong>. It should say they are saving correctly.</li>
        </ol>
        <div className="row" style={{ marginTop: 12 }}>
          <button className="primary sm" onClick={async () => { await navigator.clipboard.writeText(SEO_SNIPPET).catch(() => undefined); setCopied(true); setTimeout(() => setCopied(false), 2500); }}>{copied ? "Copied" : "Copy the code"}</button>
          <span className="muted">It only lets people who can already edit posts save the SEO plugin's own fields. It changes nothing else on your site.</span>
        </div>
      </details>
    </div>
  );
}
