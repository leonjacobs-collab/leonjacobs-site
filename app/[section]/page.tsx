import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getPublishedPosts } from "@/lib/posts";
import { SECTIONS } from "@/lib/sections";
import { FeedLink } from "../components/FeedLink";

export function generateStaticParams() {
  return SECTIONS.map((section) => ({ section }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ section: string }>;
}): Promise<Metadata> {
  const { section } = await params;
  if (!SECTIONS.includes(section)) return {};
  return {
    title: section.charAt(0).toUpperCase() + section.slice(1),
    alternates: {
      types: {
        "application/rss+xml": `/${section}/feed.xml`,
      },
    },
  };
}

export default async function SectionPage({
  params,
}: {
  params: Promise<{ section: string }>;
}) {
  const { section } = await params;

  if (!SECTIONS.includes(section)) notFound();

  const posts = getPublishedPosts().filter((p) => p.section === section);
  const hasPreviews = posts.some((p) => p.image);

  return (
    <main
      className="container"
      style={{ paddingTop: "var(--sp-8)", paddingBottom: "var(--sp-12)" }}
    >
      <Link
        href="/"
        style={{
          display: "inline-block",
          fontSize: "var(--text-sm)",
          color: "var(--fg-muted)",
          marginBottom: "var(--sp-6)",
        }}
      >
        &larr; Home
      </Link>

      <h1
        style={{
          fontSize: "var(--text-2xl)",
          marginBottom: "var(--sp-4)",
        }}
      >
        {section}
      </h1>

      {posts.length === 0 ? (
        <p style={{ color: "var(--fg-muted)" }}>
          Nothing here yet. Check back soon.
        </p>
      ) : (
        <ul
          className={hasPreviews ? "preview-grid" : undefined}
          style={{ listStyle: "none", padding: 0 }}
        >
          {posts.map((post, i) => (
            <li
              key={post.slug}
              style={hasPreviews ? undefined : { marginBottom: "var(--sp-2)" }}
            >
              <Link
                href={`/${post.section}/${post.slug}`}
                className="card"
                style={{
                  display: "block",
                  textDecoration: "none",
                  color: "inherit",
                }}
              >
                {post.image && (
                  <Image
                    className="card-preview"
                    src={post.image}
                    alt=""
                    width={1600}
                    height={900}
                    sizes={
                      i === 0
                        ? "(max-width: 860px) 100vw, 800px"
                        : "(max-width: 640px) 100vw, 400px"
                    }
                    priority={i === 0}
                  />
                )}
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "baseline",
                    gap: "var(--sp-2)",
                    flexWrap: "wrap",
                    marginBottom: "var(--sp-1)",
                  }}
                >
                  <span style={{ fontSize: "var(--text-lg)", color: "var(--fg)" }}>
                    {post.title}
                  </span>
                  <time
                    dateTime={post.date}
                    style={{ fontSize: "var(--text-xs)", color: "var(--fg-faint)", whiteSpace: "nowrap" }}
                  >
                    {post.date}
                  </time>
                </div>
                {post.description && (
                  <p style={{ fontSize: "var(--text-sm)", color: "var(--fg-muted)", margin: 0 }}>
                    {post.description}
                  </p>
                )}
                {post.tags.length > 0 && (
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--sp-1)", marginTop: "var(--sp-1)" }}>
                    {post.tags.map((t) => (
                      <span key={t} className="tag">{t}</span>
                    ))}
                  </div>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}

      <hr className="divider" />

      <FeedLink section={section} />
    </main>
  );
}
