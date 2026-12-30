import express from "express";
import cors from "cors";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { SITE_ROOT } from "./utils/paths.js";
import postsRouter from "./routes/posts.js";
import mediaRouter from "./routes/media.js";
import gitRouter from "./routes/git.js";
import mastheadRouter from "./routes/masthead.js";
import homeRouter from "./routes/home.js";
import siteRouter from "./routes/site.js";
import trafficRouter from "./routes/traffic.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = 4445; // API server; Vite client runs on 4444

app.use(cors({ origin: "http://localhost:4444" }));
app.use(express.json({ limit: "5mb" }));

// Serve the site's public/ directory so uploaded images are visible in the editor preview
app.use("/images", express.static(path.join(SITE_ROOT, "public", "images")));

// API routes
app.use("/api/posts", postsRouter);
app.use("/api/media", mediaRouter);
app.use("/api/git", gitRouter);
app.use("/api/masthead", mastheadRouter);
app.use("/api/home", homeRouter);
app.use("/api/site", siteRouter);
app.use("/api/traffic", trafficRouter);

app.listen(PORT, () => {
  console.log(`\n  ✦ Editor API running at http://localhost:${PORT}`);
  console.log(`  ✦ Open editor UI at http://localhost:4444\n`);
});
