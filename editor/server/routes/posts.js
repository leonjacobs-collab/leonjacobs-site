import { Router } from "express";
import fs from "node:fs";
import path from "node:path";
import { SECTIONS, LEGACY_POSTS_DIR, contentDir, trashDir } from "../utils/paths.js";
import { parse, serialize, slugify } from "../utils/frontmatter.js";

const router = Router();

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
function findPost(section, slug) {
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

/**
 * GET /api/posts?section=writing
 * List all posts, optionally filtered by section.
 */
router.get("/", (req, res) => {
  const filter = req.query.section;
  let posts = [];

  for (const section of SECTIONS) {
    posts.push(...scanDir(contentDir(section), section));
  }
  // Also scan legacy content/posts/ directory
  posts.push(...scanDir(LEGACY_POSTS_DIR, "writing"));

  if (filter) {
    posts = posts.filter((p) => p.section === filter);
  }

  posts.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  res.json(posts);
});

/**
 * GET /api/posts/:section/:slug
 * Read a full post (frontmatter + body).
 */
router.get("/:section/:slug", (req, res) => {
  const { section, slug } = req.params;
  const post = findPost(section, slug);
  if (!post) return res.status(404).json({ error: "Post not found" });

  const raw = fs.readFileSync(post.file, "utf-8");
  const { data, content } = parse(raw);
  res.json({ frontmatter: data, body: content, path: post.file });
});

/**
 * POST /api/posts
 * Create a new post. Body: { title, section, tags, date, description, draft, code, body }
 */
router.post("/", (req, res) => {
  const { title, section = "writing", tags, date, description, draft = true, code, body = "" } = req.body;
  if (!title) return res.status(400).json({ error: "Title is required" });

  const slug = slugify(req.body.slug || title);
  const dir = contentDir(section);
  fs.mkdirSync(dir, { recursive: true });

  const filePath = path.join(dir, `${slug}.mdx`);
  if (findPost(section, slug)) {
    return res.status(409).json({ error: "Post already exists" });
  }

  const frontmatter = {
    title,
    date: date || new Date().toISOString().slice(0, 10),
    description: description || "",
    section,
    tags: tags || [],
    draft: draft !== false,
    code: code || slug.slice(0, 3).toUpperCase(),
  };

  fs.writeFileSync(filePath, serialize(frontmatter, body), "utf-8");
  res.status(201).json({ slug, section, path: filePath });
});

/**
 * PUT /api/posts/:section/:slug
 * Update an existing post.
 */
router.put("/:section/:slug", (req, res) => {
  const { section, slug } = req.params;
  const { frontmatter, body } = req.body;

  const post = findPost(section, slug);
  if (!post) return res.status(404).json({ error: "Post not found" });

  const targetSection = frontmatter?.section || section;
  const targetSlug = frontmatter?.slug || slug;
  const moved = targetSection !== section || targetSlug !== slug;

  if (moved && post.hasCode) {
    return res.status(409).json({
      error: "This post has its own code, so its section and slug can't be changed here.",
    });
  }
  if (moved && findPost(targetSection, targetSlug)) {
    return res.status(409).json({ error: "A post with that section and slug already exists." });
  }

  // Folder-based posts stay folders; flat posts stay flat
  const targetPath = post.folder
    ? path.join(contentDir(targetSection), targetSlug, "index.mdx")
    : path.join(contentDir(targetSection), `${targetSlug}.mdx`);

  // Keep fields the editor has no input for (layout, image, theme…)
  const existing = parse(fs.readFileSync(post.file, "utf-8")).data;

  const fm = {
    ...existing,
    ...(existing.slug && { slug: targetSlug }),
    title: frontmatter?.title || slug,
    date: frontmatter?.date || new Date().toISOString().slice(0, 10),
    description: frontmatter?.description || "",
    section: targetSection,
    tags: frontmatter?.tags || [],
    draft: frontmatter?.draft !== false,
    code: frontmatter?.code || targetSlug.slice(0, 3).toUpperCase(),
  };

  fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  fs.writeFileSync(targetPath, serialize(fm, body || ""), "utf-8");

  // If the post moved, remove the old copy
  if (targetPath !== post.file) fs.rmSync(post.folder || post.file, { recursive: true });

  res.json({ slug: targetSlug, section: fm.section, path: targetPath });
});

/**
 * DELETE /api/posts/:section/:slug
 * Soft-delete: move to .trash/ folder.
 */
router.delete("/:section/:slug", (req, res) => {
  const { section, slug } = req.params;
  const post = findPost(section, slug);
  if (!post) return res.status(404).json({ error: "Post not found" });
  if (post.hasCode) {
    return res.status(409).json({
      error: "This post has its own code, so it can't be deleted here. Save it as a draft to hide it.",
    });
  }

  const trash = trashDir();
  fs.mkdirSync(trash, { recursive: true });
  const ext = post.folder ? "" : ".mdx";
  let dest = path.join(trash, `${section}--${slug}${ext}`);
  if (fs.existsSync(dest)) dest = path.join(trash, `${section}--${slug}--${Date.now()}${ext}`);
  fs.renameSync(post.folder || post.file, dest);
  res.json({ message: "Moved to trash", trash: dest });
});

export default router;
