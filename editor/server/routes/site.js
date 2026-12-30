import { Router } from "express";

const router = Router();
const SITE = "http://localhost:3000";
const STARTING = 90; // seconds after launch in which the site may still be getting ready

/** "ready", "off", or "other" when a different project is using the site's port */
async function check() {
  try {
    const res = await fetch(SITE, { signal: AbortSignal.timeout(20_000) });
    // A page with a build error is still our site, and shows what's wrong better than we can
    return !res.ok || (await res.text()).includes("leonmay.be") ? "ready" : "other";
  } catch (err) {
    return err.name === "TimeoutError" ? "ready" : "off"; // slow means it's there, compiling
  }
}

/** GET /api/site — whether the site is running on this computer, so posts can be previewed */
router.get("/", async (_req, res) => {
  let state = await check();
  while (state === "off" && process.uptime() < STARTING) {
    await new Promise((r) => setTimeout(r, 700));
    state = await check();
  }
  res.json({ state, url: SITE });
});

export default router;
