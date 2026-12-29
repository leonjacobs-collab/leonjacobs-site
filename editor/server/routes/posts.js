import { Router } from "express";
import fs from "node:fs";
import path from "node:path";
import { contentDir, trashDir } from "../utils/paths.js";
import { parse, serialize, slugify } from "../utils/frontmatter.js";
import { findPost, listPosts } from "../utils/posts.js";
import { nextPlace } from "../utils/featured.js";
import { savePicture } from "../utils/pictures.js";

const router = Router();

/**
 * The fields that decide how a post appears on the homepage.
 *   featured  true puts it last in line, or leaves it in place if it has one; false takes it off
 *   picture   a new card picture as a JPEG data URL, or null to remove the one it has
 * Either can be left out, which leaves that field as it was.
 */
function applyCard(fm, { featured, picture }, section, slug) {
  if (featured === true) fm.featured ??= nextPlace();
  if (featured === false) delete fm.featured;
  if (picture !== undefined) {
    const image = savePicture(section, slug, picture, fm.image);
    if (image) fm.image = image;
    else delete fm.image;
  }
}
const card = (fm) => ({ featured: fm.featured ?? null, image: fm.image || "" });

/**
 * GET /api/posts?section=writing
 * List all posts, optionally filtered by section.
 */
router.get("/", (req, res) => {
  const filter = req.query.section;
  const posts = listPosts().filter((p) => !filter || p.section === filter);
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

  try {
    applyCard(frontmatter, req.body, section, slug);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }

  fs.writeFileSync(filePath, serialize(frontmatter, body), "utf-8");
  res.status(201).json({ slug, section, path: filePath, ...card(frontmatter) });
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

  // Keep fields the editor has no input for (layout, theme…)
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

  try {
    applyCard(fm, frontmatter || {}, targetSection, targetSlug);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }

  fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  fs.writeFileSync(targetPath, serialize(fm, body || ""), "utf-8");

  // If the post moved, remove the old copy
  if (targetPath !== post.file) fs.rmSync(post.folder || post.file, { recursive: true });

  res.json({ slug: targetSlug, section: fm.section, path: targetPath, ...card(fm) });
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
