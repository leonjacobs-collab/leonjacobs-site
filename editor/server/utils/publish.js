import fs from "node:fs";
import path from "node:path";
import { SITE_ROOT } from "./paths.js";

/**
 * Commit the given paths and push. Changes published from elsewhere are brought
 * in first, so a push isn't refused just because this copy is behind.
 */
export async function publish(git, paths, message) {
  // Bookkeeping left by an interrupted publish makes every later one fail. Once git is back on a
  // branch that work is finished, and --quit clears the notes without touching any commit.
  const leftover = ["rebase-merge", "rebase-apply"].some((d) => fs.existsSync(path.join(SITE_ROOT, ".git", d)));
  if (leftover && !(await git.status()).detached) await git.rebase(["--quit"]);

  await git.add(paths);
  await git.commit(message, paths[0] === "." ? undefined : paths);
  try {
    await git.pull(["--rebase", "--autostash"]);
  } catch (err) {
    await git.rebase(["--abort"]).catch(() => {});
    throw new Error(`Your changes are saved, but clash with something published elsewhere. ${err.message}`);
  }
  await git.push();
  const { ahead } = await git.status();
  if (ahead) throw new Error("Your changes are saved on this computer, but GitHub didn't take them. Try Publish again.");
  const { latest } = await git.log({ maxCount: 1 });
  return latest ? { hash: latest.hash.slice(0, 7), message: latest.message } : null;
}
