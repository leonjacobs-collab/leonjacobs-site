import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "ANTHROPIC_API_KEY not configured" },
      { status: 500 }
    );
  }

  let keyword: string;
  try {
    const body = await req.json();
    keyword = body.keyword;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  if (!keyword || typeof keyword !== "string" || keyword.trim().length === 0) {
    return NextResponse.json({ error: "keyword is required" }, { status: 400 });
  }

  const sanitized = keyword.trim().slice(0, 100);

  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: "claude-haiku-5-5",
      thinking: { type: "disabled" }, // a word list needs no reasoning
      output_config: { effort: "low" },
      max_tokens: 2048,
      messages: [
        {
          role: "user",
          content: `Generate exactly 250 single words related to "${sanitized}". Include nouns, verbs, adjectives, moods, textures, associations. Return ONLY words separated by single spaces. No punctuation, numbering, quotes, or explanation.`,
        },
      ],
    }),
  });

  if (!res.ok) {
    const err = await res.text().catch(() => "Unknown error");
    return NextResponse.json(
      { error: "Anthropic API error", detail: err },
      { status: res.status }
    );
  }

  const data = await res.json();
  // The reply can open with a thinking block, so pick out the text
  const text = ((data.content ?? []) as { type: string; text?: string }[])
    .filter((block) => block.type === "text")
    .map((block) => block.text ?? "")
    .join(" ");
  const words = text
    .replace(/[^a-zA-Z\s]/g, "")
    .split(/\s+/)
    .filter((w: string) => w.length > 0);

  if (words.length === 0) {
    return NextResponse.json({ error: "No words came back, try again" }, { status: 502 });
  }

  return NextResponse.json({ words });
}
