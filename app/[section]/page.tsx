import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getPublishedPosts } from "@/lib/posts";
import { SECTIONS } from "@/lib/sections";
import { FeedLink } from "../components/FeedLink";
import { PostCard } from "../components/PostCard";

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
              <PostCard post={post} lead={i === 0} />
            </li>
          ))}
        </ul>
      )}

      <hr className="divider" />

      <FeedLink section={section} />
    </main>
  );
}
