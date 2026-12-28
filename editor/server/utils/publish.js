/**
 * Commit the given paths and push. Changes published from elsewhere are brought
 * in first, so a push isn't refused just because this copy is behind.
 */
export async function publish(git, paths, message) {
  await git.add(paths);
  await git.commit(message, paths[0] === "." ? undefined : paths);
  try {
    await git.pull(["--rebase", "--autostash"]);
  } catch (err) {
    await git.rebase(["--abort"]).catch(() => {});
    throw new Error(`Your changes are saved, but clash with something published elsewhere. ${err.message}`);
  }
  await git.push();
  const { latest } = await git.log({ maxCount: 1 });
  return latest ? { hash: latest.hash.slice(0, 7), message: latest.message } : null;
}
