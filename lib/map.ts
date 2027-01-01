import { getPostBySlug, getPublishedPosts } from "./posts";

/**
 * Everything on the site as a graph in space: a node for each post and each tag,
 * and a link wherever a post has a tag or mentions another post. Worked out when
 * the site is built, so every visitor gets the same map.
 */
export interface MapNode {
  id: string;
  kind: "post" | "tag";
  label: string;
  at: [number, number, number];
  /** Radius for a post; for a tag, how many posts carry it */
  size: number;
  /** Posts only */
  section?: string;
  date?: string;
  description?: string;
  /** The words its surface is written in */
  words?: string;
  /** 1 for the newest post, 0 for the oldest */
  heat?: number;
}

export interface SiteMap {
  nodes: MapNode[];
  /** Pairs of positions in `nodes` */
  links: [number, number][];
}

/** The plain words of a post, in characters a typewriter has */
function plainWords(mdx: string): string {
  return mdx
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/^\s*(import|export)\b.*$/gm, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/[#*_`>{}|\\]/g, "");
}
function typewriter(text: string): string {
  return text
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, "-")
    .normalize("NFKD")
    .replace(/[^\x20-\x7e\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** The same numbers every time, so the map doesn't reshuffle on every build */
function random(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
}

export function getSiteMap(): SiteMap {
  const posts = getPublishedPosts();
  const nodes: MapNode[] = [];
  const links: [number, number][] = [];
  const places = new Map<string, number>();
  const add = (node: MapNode) => {
    places.set(node.id, nodes.length);
    nodes.push(node);
  };

  const bodies = posts.map((post) => getPostBySlug(post.slug)?.content ?? "");
  posts.forEach((post, i) => {
    const words = typewriter(`${post.title}. ${post.description} ${plainWords(bodies[i])}`).slice(0, 700);
    add({
      id: `${post.section}/${post.slug}`,
      kind: "post",
      label: post.title,
      at: [0, 0, 0],
      size: 1,
      section: post.section,
      date: post.date,
      description: post.description,
      words: `${words}  `,
      heat: posts.length > 1 ? 1 - i / (posts.length - 1) : 1,
    });
  });
  posts.forEach((post, i) => {
    for (const tag of new Set(post.tags.map((t) => t.toLowerCase()))) {
      const id = `#${tag}`;
      if (!places.has(id)) add({ id, kind: "tag", label: tag, at: [0, 0, 0], size: 0 });
      const t = places.get(id)!;
      nodes[t].size++;
      links.push([i, t]);
    }
    for (const [, path] of bodies[i].matchAll(/\]\((?:https:\/\/leonmay\.be)?\/([\w-]+\/[\w-]+)\/?\)/g)) {
      const other = places.get(path);
      if (other !== undefined && other !== i) links.push([i, other]);
    }
  });

  // Better connected posts are larger
  const ties = nodes.map(() => 0);
  for (const [a, b] of links) {
    ties[a] += nodes[b].kind === "tag" ? nodes[b].size - 1 : 1;
    ties[b]++;
  }
  for (const [i, node] of nodes.entries()) if (node.kind === "post") node.size = 0.85 + 0.6 * Math.min(1, ties[i] / 12);

  settle(nodes, links);
  return { nodes, links };
}

/** Everything pushes apart, links pull together, and posts from one section drift towards each other */
function settle(nodes: MapNode[], links: [number, number][]) {
  const rnd = random(1975);
  const n = nodes.length;
  const p = nodes.map(() => [rnd() - 0.5, rnd() - 0.5, rnd() - 0.5].map((x) => x * 12));
  const room = (node: MapNode) => (node.kind === "post" ? node.size + 0.8 : 0.6);
  const ROUNDS = 500;

  for (let round = 0; round < ROUNDS; round++) {
    const heat = 0.9 * (1 - round / ROUNDS) ** 1.5 + 0.01;
    const f = p.map(([x, y, z]) => [-x * 0.05, -y * 0.05, -z * 0.05]);
    for (let a = 0; a < n; a++) {
      for (let b = a + 1; b < n; b++) {
        const d = [0, 1, 2].map((k) => p[a][k] - p[b][k]);
        const far = Math.hypot(...d) || 0.01;
        const gap = room(nodes[a]) + room(nodes[b]);
        const both = nodes[a].kind === "post" && nodes[b].kind === "post";
        let push = (both ? 5 : 1.6) / (far * far) + Math.max(0, gap - far) * 1.5;
        if (both && nodes[a].section === nodes[b].section) push -= 0.04 * far;
        for (let k = 0; k < 3; k++) {
          f[a][k] += (d[k] / far) * push;
          f[b][k] -= (d[k] / far) * push;
        }
      }
    }
    for (const [a, b] of links) {
      const d = [0, 1, 2].map((k) => p[b][k] - p[a][k]);
      const far = Math.hypot(...d) || 0.01;
      const shared = Math.max(nodes[a].kind === "tag" ? nodes[a].size : 1, nodes[b].kind === "tag" ? nodes[b].size : 1);
      const pull = (far - (shared > 1 ? 3 : 2.2)) * (shared > 1 ? 0.35 : 0.9);
      for (let k = 0; k < 3; k++) {
        f[a][k] += (d[k] / far) * pull;
        f[b][k] -= (d[k] / far) * pull;
      }
    }
    for (let i = 0; i < n; i++) {
      const size = Math.hypot(...f[i]) || 1;
      const step = Math.min(size, 3) * heat * 0.35;
      for (let k = 0; k < 3; k++) p[i][k] += (f[i][k] / size) * step;
    }
  }

  const middle = [0, 1, 2].map((k) => (Math.min(...p.map((q) => q[k])) + Math.max(...p.map((q) => q[k]))) / 2);
  // A little wider than tall, like the screens it's seen on
  nodes.forEach((node, i) => {
    node.at = p[i].map((x, k) => Number(((x - middle[k]) * [1.12, 0.9, 1][k]).toFixed(3))) as MapNode["at"];
  });
}
