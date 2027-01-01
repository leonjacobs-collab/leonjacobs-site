import Link from "next/link";
import { getAllTags, getFeaturedPosts, getPublishedPosts } from "@/lib/posts";
import mastheads from "@/content/masthead.json";
import { today } from "@/lib/pickMasthead";
import { PostCard } from "./components/PostCard";
import { CurrentYear } from "./components/CurrentYear";
import { SearchField } from "./components/SearchField";
import Masthead from "./components/Masthead";

const LATEST_COUNT = 8;

/** "2026-12-25" → "25 Dec" */
function shortDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    timeZone: "UTC",
  });
}

export default function Home() {
  const tags = getAllTags();
  const builtOn = today("Europe/Brussels");
  const featured = getFeaturedPosts();
  const latest = getPublishedPosts()
    .filter((p) => p.featured === undefined)
    .slice(0, LATEST_COUNT);

  return (
    <main className="container" style={{ paddingTop: "var(--sp-8)", paddingBottom: "var(--sp-12)" }}>
      <Masthead
        base={mastheads.base}
        designs={mastheads.designs.filter((d) => d.on && (!d.until || d.until >= builtOn))}
        builtOn={builtOn}
      />

      <p
        style={{
          fontSize: "var(--text-lg)",
          color: "var(--fg-muted)",
          maxWidth: "55ch",
          marginBottom: "var(--sp-6)",
          lineHeight: "var(--leading-snug)",
          textAlign: "center",
          margin: "0 auto var(--sp-6)",
        }}
      >
        Creative &amp; Experience Director at Empathy Lab.
        <br />
        Professional overthinker, robot wrangler of wayward intelligence,
        and arranger of letters in a satisfying order and the first of his name.
      </p>

      <SearchField tags={tags} />

      {featured.length > 0 && (
        <ul className="preview-grid home-section" style={{ listStyle: "none", padding: 0 }}>
          {featured.map((post, i) => (
            <li key={post.slug}>
              <PostCard post={post} lead={i === 0} compact />
            </li>
          ))}
        </ul>
      )}

      <section className="home-section">
        <header className="home-section-head">
          <h2>latest</h2>
          <Link href="/archive">all posts &rarr;</Link>
        </header>
        <ol className="board">
          {latest.map((post) => (
            <li key={post.slug}>
              <Link href={`/${post.section}/${post.slug}`} className="board-row">
                <time dateTime={post.date}>{shortDate(post.date)}</time>
                <span className="board-title">{post.title}</span>
                <span className="board-section">{post.section}</span>
              </Link>
            </li>
          ))}
        </ol>
      </section>

      <hr className="divider" />

      <footer
        style={{
          fontSize: "var(--text-sm)",
          color: "var(--fg-faint)",
        }}
      >
        &copy; <CurrentYear /> Leon Jacobs
        {" · "}
        <a href="/feed.xml" style={{ color: "inherit" }}>
          rss
        </a>
      </footer>
    </main>
  );
}
