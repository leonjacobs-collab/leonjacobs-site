import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { today } from "@/lib/pickMasthead";
import { SECTION, assertBuilds, photoPath, slugify, toMdx } from "@/lib/posting/format";
import { GitHubError, commit, type Change } from "@/lib/posting/github";
import { failure, isSignedIn, notSignedIn } from "@/lib/posting/session";

export const maxDuration = 60;

const Post = z.object({
  title: z.string().trim().min(1, "Give it a title.").max(200),
  description: z.string().trim().max(300),
  tags: z.array(z.string().trim().toLowerCase().min(1).max(40)).max(10),
  text: z.string().max(50_000),
  link: z.object({ url: z.string().url("That link isn't a web address.").regex(/^https?:/i, "That link isn't a web address."), title: z.string().max(300) }).optional(),
  photos: z.array(z.object({ alt: z.string().max(500), base64: z.string().regex(/^\/9j\/[A-Za-z0-9+/]+=*$/, "That photo isn't a JPEG.") })).max(3),
});

const file = (slug: string) => `content/${SECTION}/${slug}.mdx`;

class Refused extends Error {}

function explain(err: unknown) {
  if (err instanceof Refused) return failure(409, err.message);
  if (err instanceof GitHubError) return failure(502, err.message);
  console.error("posting:", err);
  return failure(500, "Something went wrong. Your post is still here; try again.");
}

/** Publish a post and its photos as one commit */
export async function POST(req: NextRequest) {
  if (!(await isSignedIn())) return notSignedIn();
  const parsed = Post.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return failure(400, parsed.error.issues[0].message);
  const post = parsed.data;
  if (!post.text.trim() && !post.link && !post.photos.length) return failure(400, "There's nothing to post yet.");

  const wanted = slugify(post.title) || "note";
  const date = today("Europe/Brussels");
  try {
    await assertBuilds(toMdx(post, wanted, date));
  } catch {
    return failure(400, "The formatting in this text would break the page. Check for unfinished links or code.");
  }

  try {
    let slug = wanted;
    const files = await commit((existing) => {
      // The site finds posts by slug alone, so it has to be free in every section
      const taken = new Set(existing.map((f) => f.path.match(/^content\/[^/]+\/([^/]+?)(?:\.mdx?|\/index\.mdx)$/)?.[1]));
      slug = wanted;
      for (let n = 2; taken.has(slug); n++) slug = `${wanted}-${n}`;
      const photos: Change[] = post.photos.map((photo, i) => ({ path: `public${photoPath(slug, i)}`, base64: photo.base64 }));
      return { message: `post: ${post.title}`, changes: [{ path: file(slug), text: toMdx(post, slug, date) }, ...photos] };
    });
    return NextResponse.json({ slug, path: `/${SECTION}/${slug}`, version: files.find((f) => f.path === file(slug))?.sha });
  } catch (err) {
    return explain(err);
  }
}

/** Take back a post made here, as long as it hasn't been edited since */
export async function DELETE(req: NextRequest) {
  if (!(await isSignedIn())) return notSignedIn();
  const { slug, version } = await req.json().catch(() => ({}));
  if (typeof slug !== "string" || !/^[a-z0-9-]+$/.test(slug) || typeof version !== "string") return failure(400, "Nothing to undo.");
  try {
    await commit((existing) => {
      const current = existing.find((f) => f.path === file(slug));
      if (!current) throw new Refused("That post is already gone.");
      if (current.sha !== version) throw new Refused("That post was edited since. Change it in the CMS instead.");
      const folder = `public/images/${SECTION}/${slug}/`;
      const pictures = existing.filter((f) => f.path.startsWith(folder));
      return { message: `post: undo ${slug}`, changes: [current, ...pictures].map(({ path }) => ({ path, remove: true })) };
    });
    return NextResponse.json({ removed: true });
  } catch (err) {
    return explain(err);
  }
}
