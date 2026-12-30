import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { SITE_ROOT } from "./paths.js";
import { listPosts } from "./posts.js";

/**
 * Save a card picture and return its path on the site, or "" when it was removed.
 * The name changes with the picture, so nobody is served an old one from a cache.
 */
export function savePicture(section, slug, dataUrl, previous) {
  let image = "";
  if (dataUrl !== null) {
    const encoded = String(dataUrl).match(/^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/)?.[1];
    if (!encoded) throw new Error("That picture couldn't be read. Try choosing it again.");
    const bytes = Buffer.from(encoded, "base64");
    image = `/images/${section}/previews/${slug}-${crypto.createHash("sha1").update(bytes).digest("hex").slice(0, 8)}.jpg`;
    const file = path.join(SITE_ROOT, "public", image);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, bytes);
  }
  // Tidy up the card picture this one replaces, unless another post uses it too
  if (previous && previous !== image && /^\/images\/[\w-]+\/previews\/[\w.-]+$/.test(previous)) {
    if (listPosts().filter((p) => p.image === previous).length <= 1) fs.rmSync(path.join(SITE_ROOT, "public", previous), { force: true });
  }
  return image;
}
