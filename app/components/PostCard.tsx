import Image from "next/image";
import Link from "next/link";
import type { PostMeta } from "@/lib/posts";

interface PostCardProps {
  post: PostMeta;
  /** The full-width card at the top of a preview grid */
  lead?: boolean;
  /** Leave out the date and tags */
  compact?: boolean;
}

export function PostCard({ post, lead = false, compact = false }: PostCardProps) {
  return (
    <Link
      href={`/${post.section}/${post.slug}`}
      className="card"
      style={{ display: "block", textDecoration: "none", color: "inherit" }}
    >
      {post.image && (
        <Image
          className="card-preview"
          src={post.image}
          alt=""
          width={1600}
          height={900}
          sizes={
            lead
              ? "(max-width: 860px) 100vw, 800px"
              : "(max-width: 640px) 100vw, 400px"
          }
          priority={lead}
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
        {!compact && (
          <time
            dateTime={post.date}
            style={{ fontSize: "var(--text-xs)", color: "var(--fg-faint)", whiteSpace: "nowrap" }}
          >
            {post.date}
          </time>
        )}
      </div>
      {post.description && (
        <p style={{ fontSize: "var(--text-sm)", color: "var(--fg-muted)", margin: 0 }}>
          {post.description}
        </p>
      )}
      {!compact && post.tags.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--sp-1)", marginTop: "var(--sp-1)" }}>
          {post.tags.map((t) => (
            <span key={t} className="tag">{t}</span>
          ))}
        </div>
      )}
    </Link>
  );
}
