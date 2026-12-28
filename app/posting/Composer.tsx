"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { toPhoto, type Photo } from "./photo";
import styles from "./posting.module.css";

const DRAFT_KEY = "leonmay-posting-draft";
const MAX_PHOTOS = 3;

interface Draft {
  text: string;
  link: string;
  linkTitle: string;
  title: string;
  description: string;
  tags: string[];
}

const EMPTY: Draft = { text: "", link: "", linkTitle: "", title: "", description: "", tags: [] };

type Published = { slug: string; path: string; version: string };

class SignedOut extends Error {}

async function call<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api/posting/${path}`, { method, headers: body ? { "Content-Type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined });
  } catch {
    throw new Error("No connection. Your post is still here; try again.");
  }
  const data = await res.json().catch(() => ({ error: `Something went wrong (${res.status}). Your post is still here.` }));
  if (res.status === 401 && path !== "session") throw new SignedOut(data.error);
  if (!res.ok) throw new Error(data.error);
  return data;
}

const isLink = (text: string) => /^https?:\/\/\S+\.\S+$/i.test(text.trim());

/** The saved draft, with whatever was just shared to this page on top */
function openDraft(): Draft {
  let draft = EMPTY;
  try {
    draft = { ...EMPTY, ...JSON.parse(localStorage.getItem(DRAFT_KEY) ?? "{}") };
  } catch {
    // No storage, or an unreadable draft: start fresh
  }
  const shared = new URLSearchParams(location.search);
  const text = shared.get("text") ?? "";
  // Some apps share the address as text, often after a few words
  const url = shared.get("url") || text.match(/https?:\/\/\S+/)?.[0] || "";
  if (isLink(url)) draft = { ...draft, link: url, linkTitle: shared.get("title") ?? "" };
  if (location.search) history.replaceState(null, "", location.pathname);
  return draft;
}

export default function Composer({ knownTags }: { knownTags: string[] }) {
  const [state, setState] = useState<"loading" | "signedOut" | "ready">("loading");
  const [missing, setMissing] = useState<string[]>([]);
  const [notice, setNotice] = useState("");
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [published, setPublished] = useState<Published | null>(null);

  const check = useCallback(async () => {
    try {
      const session = await call<{ signedIn: boolean; missing: string[] }>("session");
      setMissing(session.missing);
      setState(session.signedIn ? "ready" : "signedOut");
    } catch (err) {
      setNotice((err as Error).message);
      setState("signedOut");
    }
  }, []);

  useEffect(() => {
    // Browser-only state, so it can't be read while rendering on the server
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDraft(openDraft());
    check();
  }, [check]);

  useEffect(() => {
    if (state === "loading") return;
    try {
      if (draft === EMPTY) localStorage.removeItem(DRAFT_KEY);
      else localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    } catch {
      // Without storage the draft lasts as long as the page
    }
  }, [draft, state]);

  const onSignedOut = (message: string) => {
    setNotice(message);
    setState("signedOut");
  };

  return (
    <main className={styles.page}>
      {state === "loading" && <p className={styles.quiet}>Loading…</p>}
      {state === "signedOut" && <SignIn missing={missing} notice={notice} onDone={() => { setNotice(""); setState("ready"); }} />}
      {/* Stays mounted while signed out, so photos aren't lost */}
      {state !== "loading" && (
        <div hidden={state !== "ready"}>
          {published ? (
            <Done post={published} onSignedOut={onSignedOut} onNew={() => setPublished(null)} />
          ) : (
            <Write draft={draft} setDraft={setDraft} knownTags={knownTags} active={state === "ready"} onSignedOut={onSignedOut} onPublished={(post) => { setDraft(EMPTY); setPublished(post); window.scrollTo(0, 0); }} />
          )}
          <SharingHelp onSignOut={async () => { await call("session", "DELETE").catch(() => {}); onSignedOut(""); }} />
        </div>
      )}
    </main>
  );
}

function SignIn({ missing, notice, onDone }: { missing: string[]; notice: string; onDone: () => void }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const passphrase = new FormData(e.currentTarget).get("passphrase");
    setBusy(true);
    setError("");
    try {
      await call("session", "POST", { passphrase });
      onDone();
    } catch (err) {
      setError((err as Error).message);
    }
    setBusy(false);
  };

  if (missing.length) {
    return (
      <>
        <h1 className={styles.heading}>Almost ready</h1>
        <p>Add these in Vercel, then redeploy:</p>
        <ul className={styles.missing}>{missing.map((m) => <li key={m}>{m}</li>)}</ul>
      </>
    );
  }
  return (
    <form onSubmit={submit} className={styles.stack}>
      <h1 className={styles.heading}>Posting</h1>
      {(error || notice) && <p className={styles.error} role="alert">{error || notice}</p>}
      <input type="text" name="username" autoComplete="username" value="leon" readOnly hidden />
      <label className={styles.field}>Passphrase<input name="passphrase" type="password" autoComplete="current-password" required /></label>
      <button className={styles.primary} disabled={busy}>{busy ? "Checking…" : "Sign in"}</button>
    </form>
  );
}

interface WriteProps {
  draft: Draft;
  setDraft: (update: (draft: Draft) => Draft) => void;
  knownTags: string[];
  active: boolean;
  onSignedOut: (message: string) => void;
  onPublished: (post: Published) => void;
}

function Write({ draft, setDraft, knownTags, active, onSignedOut, onPublished }: WriteProps) {
  const [step, setStep] = useState<"write" | "check">("write");
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [busy, setBusy] = useState<"" | "photos" | "suggesting" | "posting">("");
  const [error, setError] = useState("");
  const textRef = useRef<HTMLTextAreaElement>(null);
  const askedFor = useRef(""); // the link whose title was last looked up

  const set = useCallback((changes: Partial<Draft>) => setDraft((d) => ({ ...d, ...changes })), [setDraft]);
  const fail = useCallback((err: unknown) => (err instanceof SignedOut ? onSignedOut(err.message) : setError((err as Error).message)), [onSignedOut]);

  // Look up the title of a link that came without one
  useEffect(() => {
    const url = draft.link.trim();
    if (!active || draft.linkTitle || !isLink(url) || askedFor.current === url) return;
    const timer = setTimeout(async () => {
      askedFor.current = url;
      const found = await call<{ title: string }>(`link?url=${encodeURIComponent(url)}`).catch(() => null);
      if (found?.title) setDraft((d) => (d.link.trim() === url && !d.linkTitle ? { ...d, linkTitle: found.title } : d));
    }, 500);
    return () => clearTimeout(timer);
  }, [active, draft.link, draft.linkTitle, setDraft]);

  const linkSelection = () => {
    const box = textRef.current!;
    const { selectionStart: start, selectionEnd: end } = box;
    const words = draft.text.slice(start, end);
    if (!words.trim()) return setError("Select a few words in your text first, then tap this again.");
    const before = words.match(/^\s*/)![0];
    const after = words.match(/\s*$/)![0];
    const address = draft.link.trim().replace(/\(/g, "%28").replace(/\)/g, "%29");
    setError("");
    set({ link: address, text: `${draft.text.slice(0, start)}${before}[${words.trim()}](${address})${after}${draft.text.slice(end)}` });
  };

  const addPhotos = async (files: FileList | null) => {
    if (!files?.length) return;
    setError("");
    setBusy("photos");
    const room = MAX_PHOTOS - photos.length;
    if (files.length > room) setError(`Up to ${MAX_PHOTOS} photos fit in one post.`);
    for (const file of [...files].slice(0, room)) {
      try {
        const photo = await toPhoto(file);
        setPhotos((p) => [...p, photo]);
      } catch {
        setError(`Couldn't read ${file.name}. Try another photo.`);
      }
    }
    setBusy("");
  };

  const suggest = async (replace: boolean) => {
    setBusy("suggesting");
    setError("");
    try {
      const idea = await call<Pick<Draft, "title" | "description" | "tags">>("suggest", "POST", { text: draft.text, linkTitle: draft.linkTitle, tags: knownTags });
      setDraft((d) => ({
        ...d,
        title: replace || !d.title ? idea.title : d.title,
        description: replace || !d.description ? idea.description : d.description,
        tags: replace || !d.tags.length ? idea.tags : d.tags,
      }));
    } catch (err) {
      fail(err);
    }
    setBusy("");
  };

  const next = () => {
    if (draft.link.trim() && !isLink(draft.link)) return setError("That link isn't a web address. It should start with https://");
    setError("");
    setStep("check");
    window.scrollTo(0, 0);
    if ((draft.text.trim() || draft.linkTitle) && !(draft.title && draft.description && draft.tags.length)) suggest(false);
  };

  const post = async (e: FormEvent) => {
    e.preventDefault();
    setBusy("posting");
    setError("");
    const link = draft.link.trim();
    try {
      onPublished(
        await call<Published>("post", "POST", {
          title: draft.title,
          description: draft.description,
          tags: draft.tags,
          text: draft.text,
          link: link ? { url: link, title: draft.linkTitle } : undefined,
          photos: photos.map(({ src, alt }) => ({ alt, base64: src.slice(src.indexOf(",") + 1) })),
        })
      );
    } catch (err) {
      fail(err);
      setBusy("");
    }
  };

  const problem = error && <p className={styles.error} role="alert">{error}</p>;
  const linkInText = isLink(draft.link) && draft.text.includes(`](${draft.link.trim()})`);

  if (step === "write") {
    return (
      <div className={styles.stack}>
        <h1 className={styles.heading}>New post</h1>
        <textarea ref={textRef} className={styles.text} value={draft.text} onChange={(e) => set({ text: e.target.value })} placeholder="What did you find?" aria-label="Post text" rows={9} />
        <label className={styles.field}>Link<input type="url" inputMode="url" autoCapitalize="none" autoCorrect="off" value={draft.link} onChange={(e) => set({ link: e.target.value, linkTitle: "" })} placeholder="https://" /></label>
        {isLink(draft.link) && (
          <div className={styles.linkBox}>
            {linkInText ? <p className={styles.quiet}>The link is in your text.</p> : (
              <>
                <label className={styles.field}>Shown at the end of the post as<input value={draft.linkTitle} onChange={(e) => set({ linkTitle: e.target.value })} placeholder={new URL(draft.link.trim()).hostname} /></label>
                {/* Pressing must not move focus, or the phone drops the selection */}
                <button type="button" className={styles.secondary} onPointerDown={(e) => e.preventDefault()} onClick={linkSelection}>Or link the words I selected</button>
              </>
            )}
          </div>
        )}
        {photos.length > 0 && (
          <ul className={styles.photos}>
            {photos.map((photo, i) => (
              <li key={photo.id}>
                {/* eslint-disable-next-line @next/next/no-img-element -- a local preview, nothing to optimise */}
                <img src={photo.src} alt="" />
                <div>
                  <label className={styles.field}>What&apos;s in it?<input value={photo.alt} onChange={(e) => setPhotos((p) => p.map((q) => (q.id === photo.id ? { ...q, alt: e.target.value } : q)))} placeholder="for people who can't see it" /></label>
                  <button type="button" className={styles.plain} onClick={() => setPhotos((p) => p.filter((q) => q.id !== photo.id))}>Remove photo {i + 1}</button>
                </div>
              </li>
            ))}
          </ul>
        )}
        {problem}
        <div className={styles.actions}>
          {photos.length < MAX_PHOTOS && (
            <label className={styles.secondary}>
              {busy === "photos" ? "Adding…" : "Add photo"}
              <input type="file" accept="image/*" multiple className={styles.fileInput} disabled={busy !== ""} onChange={(e) => { addPhotos(e.target.files).then(() => { e.target.value = ""; }); }} />
            </label>
          )}
          <button type="button" className={styles.primary} onClick={next} disabled={busy !== "" || !(draft.text.trim() || draft.link.trim() || photos.length)}>Next</button>
        </div>
      </div>
    );
  }

  return (
    <form className={styles.stack} onSubmit={post}>
      <h1 className={styles.heading}>Ready to post?</h1>
      {busy === "suggesting" && <p className={styles.quiet} role="status">Suggesting a title and tags…</p>}
      <label className={styles.field}>Title<input value={draft.title} onChange={(e) => set({ title: e.target.value })} required maxLength={200} /></label>
      <label className={styles.field}>Description<input value={draft.description} onChange={(e) => set({ description: e.target.value })} maxLength={300} placeholder="one line, for lists and search" /></label>
      <Tags known={knownTags} chosen={draft.tags} onChange={(tags) => set({ tags })} />
      {draft.text.trim() && <button type="button" className={styles.plain} disabled={busy !== ""} onClick={() => suggest(true)}>Suggest again</button>}
      {problem}
      <div className={styles.actions}>
        <button type="button" className={styles.secondary} onClick={() => { setStep("write"); setError(""); }} disabled={busy === "posting"}>Back</button>
        <button className={styles.primary} disabled={busy !== "" || !draft.title.trim()}>{busy === "posting" ? "Posting…" : "Post"}</button>
      </div>
    </form>
  );
}

function Tags({ known, chosen, onChange }: { known: string[]; chosen: string[]; onChange: (tags: string[]) => void }) {
  const [all, setAll] = useState(false);
  const [typed, setTyped] = useState("");
  const shown = [...chosen, ...known.filter((t) => !chosen.includes(t)).slice(0, all ? undefined : 8)];
  const add = () => {
    const tag = typed.trim().toLowerCase();
    if (tag && !chosen.includes(tag)) onChange([...chosen, tag]);
    setTyped("");
  };
  return (
    <fieldset className={styles.tags}>
      <legend>Tags</legend>
      <div>
        {shown.map((tag) => {
          const on = chosen.includes(tag);
          return <button key={tag} type="button" aria-pressed={on} onClick={() => onChange(on ? chosen.filter((t) => t !== tag) : [...chosen, tag])}>{tag}</button>;
        })}
        {!all && <button type="button" className={styles.more} onClick={() => setAll(true)}>all tags</button>}
      </div>
      <input value={typed} onChange={(e) => setTyped(e.target.value)} onBlur={add} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }} placeholder="a new tag" aria-label="A new tag" autoCapitalize="none" enterKeyHint="done" />
    </fieldset>
  );
}

function Done({ post, onNew, onSignedOut }: { post: Published; onNew: () => void; onSignedOut: (message: string) => void }) {
  const [status, setStatus] = useState<"building" | "live" | "slow" | "undoing" | "undone">("building");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (status !== "building") return;
    const started = Date.now();
    const timer = setInterval(async () => {
      const res = await fetch(post.path, { method: "HEAD", cache: "no-store" }).catch(() => null);
      if (res?.ok) setStatus("live");
      else if (Date.now() - started > 5 * 60_000) setStatus("slow");
    }, 5000);
    return () => clearInterval(timer);
  }, [status, post.path]);

  const undo = async () => {
    const before = status;
    setStatus("undoing");
    setError("");
    try {
      await call("post", "DELETE", { slug: post.slug, version: post.version });
      setStatus("undone");
    } catch (err) {
      setStatus(before);
      if (err instanceof SignedOut) onSignedOut(err.message);
      else setError((err as Error).message);
    }
  };

  const copy = async () => {
    await navigator.clipboard.writeText(new URL(post.path, location.href).href).then(() => setCopied(true), () => setError("Couldn't copy the link."));
  };

  const heading = { building: "Posted", live: "It's live", slow: "Posted, but not live yet", undoing: "Taking it back…", undone: "Taken back" }[status];
  return (
    <div className={styles.stack}>
      <h1 className={styles.heading} role="status">{heading}</h1>
      {status === "building" && <p>It will be on your site in about a minute.</p>}
      {status === "slow" && <p>This is taking longer than usual. Check the latest deployment in Vercel.</p>}
      {status === "undone" ? <p>It leaves your site in about a minute.</p> : <a className={styles.address} href={post.path} target="_blank" rel="noreferrer">leonmay.be{post.path}</a>}
      {error && <p className={styles.error} role="alert">{error}</p>}
      <div className={styles.actions}>
        {status !== "undone" && <button className={styles.secondary} onClick={undo} disabled={status === "undoing"}>Undo</button>}
        {status !== "undone" && <button className={styles.secondary} onClick={copy}>{copied ? "Copied" : "Copy link"}</button>}
        <button className={styles.primary} onClick={onNew}>New post</button>
      </div>
    </div>
  );
}

function SharingHelp({ onSignOut }: { onSignOut: () => void }) {
  // React refuses javascript: addresses, and a bookmarklet is one, so set it by hand
  const bookmark = useCallback((a: HTMLAnchorElement | null) => {
    a?.setAttribute("href", `javascript:void open(${JSON.stringify(`${location.origin}/posting`)}+'?url='+encodeURIComponent(location.href)+'&title='+encodeURIComponent(document.title))`);
  }, []);
  return (
    <details className={styles.help}>
      <summary>Share from other apps</summary>
      <h2>iPhone</h2>
      <ol>
        <li>In the Shortcuts app, make a new shortcut called &ldquo;Post to leonmay.be&rdquo;.</li>
        <li>Open its details and turn on Show in Share Sheet. Let it receive URLs and Safari web pages.</li>
        <li>Add the action URL Encode, and set it to encode the Shortcut Input.</li>
        <li>Add the action Open URLs, with <code>https://leonmay.be/posting?url=</code> followed by the URL Encoded Text.</li>
      </ol>
      <h2>Mac</h2>
      <p>Drag this to your bookmarks bar, then click it on any page: <a ref={bookmark} onClick={(e) => e.preventDefault()}>+ post</a></p>
      <button type="button" className={styles.plain} onClick={onSignOut}>Sign out on this device</button>
    </details>
  );
}
