import fs from "node:fs";
import path from "node:path";
import { SITE_ROOT } from "./paths.js";

const FILES = [path.join(SITE_ROOT, "editor", ".env"), path.join(SITE_ROOT, ".env.local")];

/** Read a setting from an .env file, or failing that the environment. Read fresh each time, so a new key works without a restart. */
export function readSetting(name) {
  for (const file of FILES) {
    if (!fs.existsSync(file)) continue;
    for (const line of fs.readFileSync(file, "utf-8").split("\n")) {
      const m = /^\s*(?:export\s+)?([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(line);
      if (m?.[1] === name) return m[2].replace(/^(["'])(.*)\1$/, "$2") || undefined;
    }
  }
  return process.env[name];
}
