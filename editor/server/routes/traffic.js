import { Router } from "express";
import { TrafficError, hasToken, readStore, syncTraffic } from "../utils/traffic.js";

const router = Router();
let running = null; // two open tabs share one sync

/**
 * GET /api/traffic
 * Syncs with Vercel, then returns { hasToken, syncedAt, days, error? }.
 * When the sync fails, the days saved earlier still come back.
 */
router.get("/", async (_req, res) => {
  try {
    if (!hasToken()) return res.json({ hasToken: false, ...readStore() });
    running ??= syncTraffic().finally(() => (running = null));
    res.json({ hasToken: true, ...(await running) });
  } catch (err) {
    if (err instanceof TrafficError) return res.json({ hasToken: true, ...readStore(), error: err.message });
    res.status(500).json({ error: err.message });
  }
});

export default router;
