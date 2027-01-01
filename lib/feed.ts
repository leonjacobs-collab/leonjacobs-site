import { createElement, Fragment, type ReactNode } from "react";
import * as runtime from "react/jsx-runtime";
import { evaluate } from "@mdx-js/mdx";
import remarkGfm from "remark-gfm";
import { Feed } from "feed";
import { getPostBySlug, getPublishedPosts, type PostMeta } from "./posts";

const SITE_URL = "https://leonmay.be";
const AUTHOR = { name: "Leon Jacobs", link: SITE_URL };

/**
 * Feed readers show posts away from the site, so "/images/x" needs its full address.
 * React also adds preload hints for pictures, which mean nothing in a reader.
 */
function forReaders(html: string): string {
  return html.replace(/<link rel="preload"[^>]*>/g, "").replace(/\b(src|href|poster)="\/(?!\/)/g, `$1="${SITE_URL}/`);
}

/** Scripts don't run in feed readers: show an interactive piece as its picture and a link. */
function interactiveStandIn(post: PostMeta, url: string) {
  return function StandIn(): ReactNode {
    return createElement(
      Fragment,
      null,
      post.image &&
        createElement(
          "p",
          null,
          createElement("a", { href: url }, createElement("img", { src: post.image, alt: post.title }))
        ),
      post.description && createElement("p", null, post.description),
      createElement("p", null, createElement("a", { href: url }, `Open ${post.title} on leonmay.be`))
    );
  };
}

/** The whole post as plain HTML. */
async function renderPost(post: PostMeta, url: string): Promise<string | undefined> {
  const source = getPostBySlug(post.slug);
  if (!source) return undefined;

  try {
    // Loaded here because Next refuses a top-level import of react-dom/server
    const { renderToStaticMarkup } = await import("react-dom/server");
    const { default: Content } = await evaluate(source.content, {
      ...runtime,
      remarkPlugins: [remarkGfm],
    });
    const StandIn = interactiveStandIn(post, url);
    const components = {
      EmbeddedExperiment: StandIn,
      ArtemisDashboard: StandIn,
      AsciiMirror: StandIn,
      AsciiArt: ({ src }: { src: string }) =>
        createElement("p", null, createElement("img", { src, alt: "" })),
    };
    return forReaders(renderToStaticMarkup(createElement(Content, { components })));
  } catch (error) {
    // One odd post shouldn't take the feed down; it falls back to its description
    console.error(`feed: could not render "${post.slug}"`, error);
    return undefined;
  }
}

/** The site's one RSS feed: every published post, in full, newest first. */
export async function generateFeed(): Promise<string> {
  const posts = getPublishedPosts();

  const feed = new Feed({
    title: "leonmay.be",
    description: "All posts by Leon Jacobs",
    id: SITE_URL,
    link: SITE_URL,
    language: "en",
    feedLinks: { rss: `${SITE_URL}/feed.xml` },
    author: AUTHOR,
    copyright: `© ${new Date().getFullYear()} Leon Jacobs`,
    updated: posts.length > 0 ? new Date(posts[0].date) : new Date(),
  });

  for (const post of posts) {
    const url = `${SITE_URL}/${post.section}/${post.slug}`;
    feed.addItem({
      title: post.title,
      id: url,
      link: url,
      description: post.description || post.title,
      content: await renderPost(post, url),
      date: new Date(post.date),
      author: [AUTHOR],
      category: [post.section, ...post.tags.filter((t) => t !== post.section)].map((name) => ({ name })),
    });
  }

  return feed.rss2();
}
