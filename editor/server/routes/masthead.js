import { Router } from "express";
import fs from "node:fs";
import path from "node:path";
import simpleGit from "simple-git";
import { SITE_ROOT } from "../utils/paths.js";
import { publish } from "../utils/publish.js";
import { readSetting } from "../utils/env.js";
import { GenerateError, generateMastheads } from "../utils/generateMasthead.js";
import { checkArt } from "../../shared/mastheadEngine.js";

const router = Router();
const git = simpleGit(SITE_ROOT);
const FILE = "content/masthead.json";
const MASTHEAD_PATH = path.join(SITE_ROOT, FILE);

const read = () => JSON.parse(fs.readFileSync(MASTHEAD_PATH, "utf-8"));

/** True when this computer's mastheads differ from what's been published */
async function hasUnpublished() {
  try {
    const published = await git.show([`@{upstream}:${FILE}`]);
    return JSON.stringify(JSON.parse(published)) !== JSON.stringify(read());
  } catch {
    return true;
  }
}

/** GET /api/masthead — the base, every saved design, and whether anything is waiting to be published */
router.get("/", async (_req, res) => {
  try {
    res.json({ ...read(), unpublished: await hasUnpublished(), hasKey: Boolean(readSetting("ANTHROPIC_API_KEY")) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/** PUT /api/masthead  Body: { designs } — save the library on this computer */
router.put("/", async (req, res) => {
  const { designs } = req.body;
  if (!Array.isArray(designs)) return res.status(400).json({ error: "Nothing to save" });
  for (const d of designs) {
    const problem = d?.id && Array.isArray(d.lines) ? checkArt(d.lines).find((p) => p.blocking) : { message: "It has no art." };
    if (problem) return res.status(400).json({ error: `"${d?.name || "Untitled"}" can't be saved. ${problem.message}` });
    if (d.from && d.until && d.from > d.until) return res.status(400).json({ error: `"${d.name}" ends before it starts.` });
  }
  try {
    const { base } = read();
    fs.writeFileSync(MASTHEAD_PATH, JSON.stringify({ base, designs }, null, 2) + "\n", "utf-8");
    res.json({ unpublished: await hasUnpublished() });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/** POST /api/masthead/generate  Body: { keyword, avoid } */
router.post("/generate", async (req, res) => {
  const keyword = String(req.body.keyword ?? "").trim().slice(0, 200);
  if (!keyword) return res.status(400).json({ error: "Type a keyword first." });
  try {
    res.json({ designs: await generateMastheads(keyword, (req.body.avoid ?? []).slice(0, 12)) });
  } catch (err) {
    if (!(err instanceof GenerateError)) console.error(err);
    res.status(502).json({ error: err instanceof GenerateError ? err.message : "Something went wrong. Try again." });
  }
});

/** POST /api/masthead/publish — commit and push the saved mastheads */
router.post("/publish", async (_req, res) => {
  try {
    res.json({ success: true, commit: await publish(git, [FILE], "masthead: update") });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
