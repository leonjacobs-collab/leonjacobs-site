const REPO = "leonjacobs-collab/leonjacobs-site";

/** Preview deployments post to their own branch, so trying things out never touches the live site */
const branch = () => (process.env.VERCEL_ENV === "preview" && process.env.VERCEL_GIT_COMMIT_REF) || "main";

export class GitHubError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

async function api<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const res = await fetch(`${process.env.GITHUB_API_URL ?? "https://api.github.com"}/repos/${REPO}${path}`, {
    method: init.method,
    headers: {
      Authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
    },
    body: init.body ? JSON.stringify(init.body) : undefined,
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({}));
  if (res.ok) return data as T;
  if (res.status === 401) throw new GitHubError("GitHub didn't accept the key. It may have expired.", 401);
  if (res.status === 403 || res.status === 404) throw new GitHubError("The GitHub key can't write to this repo. It needs access to it, with Contents set to read and write.", res.status);
  throw new GitHubError(`GitHub says: ${data.message ?? res.status}`, res.status);
}

export interface RepoFile {
  path: string;
  sha: string;
}

/** A file to write (text, or base64 for pictures), or to remove */
export type Change = { path: string } & ({ text: string } | { base64: string } | { remove: true });

/**
 * Make one commit. `plan` gets the files that exist right now and returns the
 * changes; it runs again if someone else pushed in between.
 */
export async function commit(plan: (files: RepoFile[]) => { message: string; changes: Change[] }): Promise<RepoFile[]> {
  const ref = `/git/refs/heads/${branch()}`;
  const blobs = new Map<string, string>(); // uploaded pictures, reused on a retry

  for (let attempt = 1; ; attempt++) {
    const parent = (await api<{ object: { sha: string } }>(ref.replace("/refs/", "/ref/"))).object.sha;
    const baseTree = (await api<{ tree: { sha: string } }>(`/git/commits/${parent}`)).tree.sha;
    const { tree: files } = await api<{ tree: RepoFile[] }>(`/git/trees/${baseTree}?recursive=1`);
    const { message, changes } = plan(files);

    const entries = [];
    for (const change of changes) {
      const entry = { path: change.path, mode: "100644", type: "blob" };
      if ("text" in change) entries.push({ ...entry, content: change.text });
      else if ("remove" in change) entries.push({ ...entry, sha: null });
      else {
        let sha = blobs.get(change.base64);
        if (!sha) {
          sha = (await api<{ sha: string }>("/git/blobs", { method: "POST", body: { content: change.base64, encoding: "base64" } })).sha;
          blobs.set(change.base64, sha);
        }
        entries.push({ ...entry, sha });
      }
    }

    const tree = await api<{ sha: string }>("/git/trees", { method: "POST", body: { base_tree: baseTree, tree: entries } });
    const made = await api<{ sha: string }>("/git/commits", { method: "POST", body: { message, tree: tree.sha, parents: [parent] } });
    try {
      await api(ref, { method: "PATCH", body: { sha: made.sha } });
      return (await api<{ tree: RepoFile[] }>(`/git/trees/${tree.sha}?recursive=1`)).tree;
    } catch (err) {
      if (!(err instanceof GitHubError) || err.status !== 422 || attempt === 3) throw err;
    }
  }
}
