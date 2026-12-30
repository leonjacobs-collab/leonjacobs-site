import { isIP } from "node:net";
import { NextRequest, NextResponse } from "next/server";
import { failure, isSignedIn, notSignedIn } from "@/lib/posting/session";

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—", rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”", hellip: "…" };

const decode = (text: string) =>
  text.replace(/&(#x?[\da-f]+|\w+);/gi, (whole, code: string) => {
    if (code[0] !== "#") return ENTITIES[code.toLowerCase()] ?? whole;
    const point = code[1].toLowerCase() === "x" ? parseInt(code.slice(2), 16) : Number(code.slice(1));
    return point > 0 && point <= 0x10ffff ? String.fromCodePoint(point) : "";
  });

/** Public web addresses only: no bare IPs or names from inside a network */
const isPublic = (url: URL) => /^https?:$/.test(url.protocol) && !isIP(url.hostname.replace(/[[\]]/g, "")) && /\.[a-z][a-z\d-]+$/i.test(url.hostname) && !/\.(local|internal|localhost)$/i.test(url.hostname);

/** GET ?url=: the title of a shared page, or "" when it won't say */
export async function GET(req: NextRequest) {
  if (!(await isSignedIn())) return notSignedIn();
  try {
    let url = new URL(req.nextUrl.searchParams.get("url") ?? "");
    for (let hop = 0; hop < 5; hop++) {
      if (!isPublic(url)) return failure(400, "That isn't a web address.");
      const res = await fetch(url, {
        redirect: "manual",
        signal: AbortSignal.timeout(6000),
        headers: { "User-Agent": "Mozilla/5.0 (compatible; leonmay.be link title)", Accept: "text/html" },
      });
      const next = res.headers.get("location");
      if (res.status >= 300 && res.status < 400 && next) {
        url = new URL(next, url);
        continue;
      }
      return NextResponse.json({ title: res.ok ? findTitle(await readStart(res)) : "" });
    }
  } catch {
    // Unreachable, too slow or not a page: a title can be typed instead
  }
  return NextResponse.json({ title: "" });
}

async function readStart(res: Response, limit = 400_000) {
  const reader = res.body?.getReader();
  if (!reader || !res.headers.get("content-type")?.includes("html")) return "";
  const decoder = new TextDecoder();
  let html = "";
  while (html.length < limit) {
    const { done, value } = await reader.read();
    if (done) break;
    html += decoder.decode(value, { stream: true });
  }
  await reader.cancel();
  return html.slice(0, limit);
}

function findTitle(html: string) {
  const meta = html.match(/<meta\b[^>]*\bproperty=["']og:title["'][^>]*>/i)?.[0].match(/\bcontent=(?:"([^"]*)"|'([^']*)')/i);
  const title = meta?.[1] ?? meta?.[2] ?? html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1] ?? "";
  return decode(title).replace(/\s+/g, " ").trim().slice(0, 200);
}
