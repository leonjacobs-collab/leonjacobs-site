import type { Metadata, Viewport } from "next";
import { getPublishedPosts } from "@/lib/posts";
import Composer from "./Composer";

export const metadata: Metadata = {
  title: "Posting",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
  appleWebApp: { capable: true, title: "Posting", statusBarStyle: "black" },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, interactiveWidget: "resizes-content" };

/** Tags already in use, most used first */
function tagsByUse() {
  const uses = new Map<string, number>();
  for (const post of getPublishedPosts()) for (const tag of post.tags) uses.set(tag.toLowerCase(), (uses.get(tag.toLowerCase()) ?? 0) + 1);
  return [...uses].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([tag]) => tag);
}

export default function PostingPage() {
  return <Composer knownTags={tagsByUse()} />;
}
