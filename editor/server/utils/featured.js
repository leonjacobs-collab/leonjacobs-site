import fs from "node:fs";
import { listPosts } from "./posts.js";

/** Featured posts in homepage order. Drafts keep their place but the site doesn't show them. */
export function featuredPosts() {
  return listPosts().filter((p) => p.featured !== null).sort((a, b) => a.featured - b.featured);
}

/** The place after the last featured post */
export const nextPlace = () => Math.max(0, ...featuredPosts().map((p) => p.featured)) + 1;

/** Set or, with null, remove a post's place. Touches that one line only, so the rest of the file stays as written. */
export function setPlace(file, place) {
  const raw = fs.readFileSync(file, "utf-8");
  const block = raw.match(/^---\r?\n[\s\S]*?\r?\n---/)?.[0];
  if (!block) throw new Error(`${file} has no settings block`);
  let next = block.replace(/\r?\nfeatured:[^\n]*/g, "");
  if (place !== null) next = next.replace(/\r?\n---$/, `\nfeatured: ${place}\n---`);
  if (next !== block) fs.writeFileSync(file, next + raw.slice(block.length), "utf-8");
}
