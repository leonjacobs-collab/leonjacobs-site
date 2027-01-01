import { generateFeed } from "@/lib/feed";

// Built once per deploy, and every new post is a deploy
export const dynamic = "force-static";

export async function GET() {
  return new Response(await generateFeed(), {
    headers: { "Content-Type": "application/xml; charset=utf-8" },
  });
}
