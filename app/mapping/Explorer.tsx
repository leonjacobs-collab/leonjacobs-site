"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import type { SiteMap } from "@/lib/map";
import { AsciiMap } from "./engine";
import styles from "./mapping.module.css";

/** What the address remembers: /mapping#photography, or /mapping#writing/some-post */
const toHash = (id: string) => `#${encodeURI(id.replace(/^#/, ""))}`;
function fromHash(map: SiteMap): string | null {
  const raw = decodeURI(location.hash.slice(1));
  return map.nodes.find((n) => n.id === raw || n.id === `#${raw}`)?.id ?? null;
}

const fullDate = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

export function Explorer({ map }: { map: SiteMap }) {
  const router = useRouter();
  const canvas = useRef<HTMLCanvasElement>(null);
  const panel = useRef<HTMLElement>(null);
  const foot = useRef<HTMLDivElement>(null);
  const engine = useRef<AsciiMap | null>(null);
  const [chosen, setChosen] = useState<string | null>(null);
  const [section, setSection] = useState<string | null>(null);
  const [hint, setHint] = useState(true);

  const posts = useMemo(() => map.nodes.filter((n) => n.kind === "post"), [map]);
  const sections = useMemo(() => [...new Set(posts.map((p) => p.section!))].sort(), [posts]);
  const node = map.nodes.find((n) => n.id === chosen);
  const ties = useMemo(() => {
    const at = map.nodes.findIndex((n) => n.id === chosen);
    return map.links.flatMap(([a, b]) => (a === at ? [map.nodes[b]] : b === at ? [map.nodes[a]] : [])).sort((a, b) => b.size - a.size);
  }, [map, chosen]);

  useEffect(() => {
    const view = new AsciiMap(canvas.current!, map);
    engine.current = view;
    view.onSelect = (id) => {
      setChosen(id);
      if (id) setSection(null);
      history.replaceState(history.state, "", id ? toHash(id) : location.pathname);
    };
    view.onOpen = (id) => router.push(`/${id}`);
    view.onTouch = () => setHint(false);
    const follow = () => view.select(fromHash(map));
    if (location.hash) follow();
    window.addEventListener("hashchange", follow);
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      view.select(null);
      view.show(null);
      setSection(null);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("hashchange", follow);
      window.removeEventListener("keydown", onKey);
      view.destroy();
    };
  }, [map, router]);

  // Keep what's chosen clear of the panel, which is beside the map or, on a phone, below it
  useEffect(() => {
    const measure = () => {
      const box = panel.current;
      if (!box) return engine.current?.keepClear(0, foot.current!.offsetHeight);
      if (innerWidth > 760) engine.current?.keepClear(box.offsetWidth + 24, 0);
      else engine.current?.keepClear(0, box.offsetHeight);
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [chosen, hint]);

  function pickSection(name: string) {
    const next = section === name ? null : name;
    engine.current?.select(null);
    engine.current?.show(next);
    setSection(next);
  }

  return (
    <main className={styles.page}>
      <h1 className={styles.hidden}>A map of everything on this site</h1>
      <canvas ref={canvas} className={styles.canvas} tabIndex={0} role="img" aria-label="Every post as a turning ball of text, joined to its tags. Use the arrow keys to turn the map, and plus and minus to move closer or further. A list of every post follows." />

      {/* The same map for keyboards and screen readers */}
      <ul className={styles.hidden} aria-label="Every post on the map">
        {posts.map((p) => (
          <li key={p.id}>
            <Link href={`/${p.id}`} prefetch={false} onFocus={(e) => e.currentTarget.matches(":focus-visible") && engine.current?.select(p.id)}>{p.label}</Link>
          </li>
        ))}
      </ul>

      <div ref={foot} className={styles.foot} data-panel={Boolean(node)}>
        {hint && <p className={styles.hint}>Drag to turn. Scroll or pinch to come closer. Pick a world or a word.</p>}
        <div className={styles.sections} role="group" aria-label="Light up a section">
          {sections.map((s) => (
            <button key={s} type="button" className="tag tag-clickable" aria-pressed={section === s} onClick={() => pickSection(s)}>{s}</button>
          ))}
        </div>
      </div>

      {node && (
        <aside ref={panel} className={styles.panel} key={node.id} aria-live="polite">
          <button type="button" className={styles.close} onClick={() => engine.current?.select(null)} aria-label="Back to the whole map">&times;</button>
          {node.kind === "post" ? (
            <>
              <p className={styles.meta}>{node.section}, {fullDate(node.date!)}</p>
              <h2>{node.label}</h2>
              {node.description && <p className={styles.about}>{node.description}</p>}
              <Link href={`/${node.id}`} className="btn">Open &rarr;</Link>
              {ties.length > 0 && (
                <div className={styles.ties}>
                  {ties.map((t) => (
                    <button key={t.id} type="button" className="tag tag-clickable" onClick={() => engine.current?.select(t.id)}>{t.label}</button>
                  ))}
                </div>
              )}
            </>
          ) : (
            <>
              <p className={styles.meta}>{node.size === 1 ? "One post" : `${node.size} posts`}</p>
              <h2>#{node.label}</h2>
              <ul className={styles.list}>
                {ties.map((t) => (
                  <li key={t.id}><button type="button" onClick={() => engine.current?.select(t.id)}>{t.label}</button></li>
                ))}
              </ul>
            </>
          )}
        </aside>
      )}
    </main>
  );
}
