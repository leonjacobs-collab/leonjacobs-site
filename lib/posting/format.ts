import matter from "gray-matter";
import { evaluate } from "@mdx-js/mdx";
import * as runtime from "react/jsx-runtime";
import remarkGfm from "remark-gfm";
import rehypePrettyCode from "rehype-pretty-code";

export const SECTION = "blogging";

export function slugify(title: string): string {
  return title
    .normalize("NFKD")
    .replace(/[\u0300-\u036f'’]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/, "");
}

/**
 * Posts are MDX, where < and { start code and a line opening with "import" or
 * "export" is a program. In a quick post they're only ever words, and one stray
 * bracket would stop the whole site from building. Text inside `code` is left be.
 */
export function escapeMdx(text: string): string {
  return text
    .split(/(```[\s\S]*?```|`[^`\n]+`)/)
    .map((part, i) =>
      i % 2
        ? part
        : part
            .replace(/\\?([<{])/g, "\\$1")
            .replace(/^(\s*)(im|ex)port\b/gm, (_, space, start) => `${space}${start === "im" ? "&#105;m" : "&#101;x"}port`)
    )
    .join("");
}

/** A markdown link that survives brackets in either half */
export function markdownLink(label: string, url: string): string {
  const address = new URL(url).href.replace(/\(/g, "%28").replace(/\)/g, "%29");
  return `[${label.replace(/\s+/g, " ").trim().replace(/([\\[\]])/g, "\\$1")}](${address})`;
}

export interface QuickPost {
  title: string;
  description: string;
  tags: string[];
  text: string;
  link?: { url: string; title: string };
  photos: { alt: string }[];
}

export const photoPath = (slug: string, i: number) => `/images/${SECTION}/${slug}/photo-${i + 1}.jpg`;

export function toMdx(post: QuickPost, slug: string, date: string): string {
  const parts = [escapeMdx(post.text.trim())];
  // The link goes at the end, unless it was already worked into the text
  if (post.link && !post.text.includes(post.link.url)) {
    parts.push(escapeMdx(markdownLink(post.link.title || new URL(post.link.url).hostname, post.link.url)));
  }
  post.photos.forEach((photo, i) => parts.push(escapeMdx(`![${photo.alt.replace(/\s+/g, " ").trim().replace(/([\\[\]])/g, "\\$1")}](${photoPath(slug, i)})`)));

  return matter.stringify(`${parts.filter(Boolean).join("\n\n")}\n`, {
    title: post.title,
    date,
    description: post.description,
    section: SECTION,
    tags: post.tags,
    draft: false,
    code: slug.slice(0, 3).toUpperCase(),
  });
}

/** Throws when the page couldn't be built from this post. Same settings as app/[section]/[slug]/page.tsx. */
export async function assertBuilds(mdx: string) {
  const { default: Content } = await evaluate(matter(mdx).content, {
    ...runtime,
    remarkPlugins: [remarkGfm],
    rehypePlugins: [[rehypePrettyCode, { theme: "vitesse-dark", keepBackground: true }]],
  });
  Content({}); // some mistakes only show when the page is drawn
}
