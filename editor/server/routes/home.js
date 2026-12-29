import { Router } from "express";
import fs from "node:fs";
import path from "node:path";
import simpleGit from "simple-git";
import { SITE_ROOT, imageDir } from "../utils/paths.js";
import { publish } from "../utils/publish.js";
import { findPost, listPosts } from "../utils/posts.js";
import { featuredPosts, setPlace } from "../utils/featured.js";

const router = Router();
const git = simpleGit(SITE_ROOT);
const lines = (text) => text.split("\n").filter(Boolean);

/**
 * Posts whose homepage place or card picture differs from what's published.
 * `more` is true when the file holds other unpublished changes, which would go out with it.
 */
async function waiting() {
  const base = await git.revparse(["--verify", "-q", "@{upstream}"]).then((h) => h.trim() || "HEAD").catch(() => "HEAD");
  const changed = lines(await git.raw(["diff", "--name-only", base, "--", "content"]));
  const added = lines(await git.raw(["ls-files", "--others", "--exclude-standard", "--", "content"]));
  const out = [];
  for (const post of listPosts()) {
    const file = path.relative(SITE_ROOT, findPost(post.section, post.slug)?.file || "").split(path.sep).join("/");
    if (added.includes(file)) {
      if (post.featured !== null) out.push({ ...post, file, more: true, pictures: [post.image] });
    } else if (changed.includes(file)) {
      const edits = lines(await git.raw(["diff", "-U0", base, "--", file])).filter((l) => /^[+-](?![+-]{2} )/.test(l));
      const ours = edits.filter((l) => /^[+-](featured|image):/.test(l));
      if (ours.length) out.push({ ...post, file, more: ours.length < edits.length, pictures: ours.map((l) => l.match(/\/images\/[^"'\s]+/)?.[0]) });
    }
  }
  return out;
}

async function state() {
  const pending = await waiting();
  const featured = featuredPosts();
  return {
    featured,
    others: listPosts().filter((p) => p.featured === null && !p.draft),
    unpublished: pending.length > 0,
    alsoSends: pending.filter((p) => p.more).map((p) => p.title),
  };
}
const answer = (handler) => async (req, res) => {
  try {
    res.json(await handler(req));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

/** GET /api/home — the featured posts in order, and the live posts that could join them */
router.get("/", answer(state));

/** PUT /api/home  Body: { order: [{ section, slug }] } — the featured posts, first to last */
router.put("/", async (req, res) => {
  const { order } = req.body;
  const files = Array.isArray(order) ? order.map((p) => findPost(p.section, p.slug)?.file) : [];
  if (!Array.isArray(order) || files.some((f) => !f)) return res.status(400).json({ error: "One of those posts no longer exists. Reload the page." });
  try {
    for (const post of featuredPosts()) {
      const { file } = findPost(post.section, post.slug);
      if (!files.includes(file)) setPlace(file, null);
    }
    files.forEach((file, i) => setPlace(file, i + 1));
    res.json(await state());
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/** POST /api/home/publish — send the changed posts and their pictures, and nothing else */
router.post("/publish", answer(async () => {
  const pending = await waiting();
  if (pending.length) {
    // The post files, their old and new card pictures, and the pictures inside them
    const pictures = pending.flatMap((p) => p.pictures).filter((x) => x?.startsWith("/images/")).map((x) => `public${x}`);
    const paths = [...pending.map((p) => p.file), ...pictures, ...pending.filter((p) => p.more).map((p) => path.relative(SITE_ROOT, imageDir(p.section, p.slug)))];
    const known = [];
    for (const x of new Set(paths)) if (fs.existsSync(path.join(SITE_ROOT, x)) || (await git.raw(["ls-files", "--", x])).trim()) known.push(x);
    await publish(git, known, "homepage: update featured posts");
  }
  return state();
}));

export default router;
