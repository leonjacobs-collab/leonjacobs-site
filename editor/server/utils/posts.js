import fs from "node:fs";
import path from "node:path";
import { SECTIONS, LEGACY_POSTS_DIR, contentDir } from "./paths.js";
import { parse } from "./frontmatter.js";

/** Summarise one post file for the list view */
function summarise(filePath, slug, section) {
  const { data } = parse(fs.readFileSync(filePath, "utf-8"));
  return {
    slug,
    section: data.section || section,
    title: data.title || slug,
    date: data.date || "",
    description: data.description || "",
    tags: data.tags || [],
    draft: data.draft !== false,
    code: data.code || slug.slice(0, 3).toUpperCase(),
    featured: data.featured ?? null,
    image: data.image || "",
  };
}

/** List every post in a directory: flat {slug}.mdx files and {slug}/index.mdx folders */
function scanDir(dir, section) {
  if (!fs.existsSync(dir)) return [];
  const posts = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isFile() && entry.name.endsWith(".mdx")) {
      posts.push(summarise(path.join(dir, entry.name), entry.name.replace(/\.mdx$/, ""), section));
    } else if (entry.isDirectory()) {
      const index = path.join(dir, entry.name, "index.mdx");
      const hasFlatFile = fs.existsSync(path.join(dir, `${entry.name}.mdx`));
      if (fs.existsSync(index) && !hasFlatFile) posts.push(summarise(index, entry.name, section));
    }
  }
  return posts;
}

/**
 * Find a post on disk. Returns null, or:
 *   file    path of the .mdx file
 *   folder  path of the post's folder, for folder-based posts
 *   hasCode true when that folder holds more than index.mdx. The site imports
 *           those files by path, so moving or deleting the folder breaks the build.
 */
export function findPost(section, slug) {
  const flat = [
    path.join(contentDir(section), `${slug}.mdx`),
    path.join(LEGACY_POSTS_DIR, `${slug}.mdx`),
  ].find((p) => fs.existsSync(p));
  if (flat) return { file: flat, folder: null, hasCode: false };

  const folder = path.join(contentDir(section), slug);
  const index = path.join(folder, "index.mdx");
  if (!fs.existsSync(index)) return null;
  const hasCode = fs.readdirSync(folder).some((f) => f !== "index.mdx" && !f.startsWith("."));
  return { file: index, folder, hasCode };
}

/** Every post on this computer, drafts included, newest first */
export function listPosts() {
  return [...SECTIONS.flatMap((s) => scanDir(contentDir(s), s)), ...scanDir(LEGACY_POSTS_DIR, "writing")]
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
}
