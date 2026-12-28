import { readSetting } from "./env.js";
import { BASE_ART, CANVAS, LETTER_ROWS, LETTERS, NAME_TOP, SPARK_CHARS, checkArt, composeDesign } from "../../shared/mastheadEngine.js";
import { EXAMPLES } from "../../shared/mastheadExamples.js";

const DEFAULT_MODEL = "claude-opus-5-6";

const object = (properties) => ({ type: "object", properties, required: Object.keys(properties), additionalProperties: false });
const list = (items) => ({ type: "array", items });
const text = { type: "string" };
const int = { type: "integer" };

const SCHEMA = object({
  designs: list(
    object({
      title: text,
      idea: text,
      caption: text,
      colors: list(object({ key: text, dark: text, light: text })),
      letters: list(object({ letter: { type: "string", enum: Object.keys(LETTERS) }, rows: list(text) })),
      objects: list(object({ name: text, x: int, y: int, rows: list(text) })),
      sparks: list(object({ x: int, y: int, char: text, color: text })),
    })
  ),
});

/** The canvas with the locked name on it, so the model can see the free space */
function canvasMap() {
  const rows = Array.from({ length: CANVAS.height }, () => Array(CANVAS.width).fill("."));
  BASE_ART.forEach((row, y) => [...row].forEach((ch, x) => ch !== " " && (rows[y + NAME_TOP][x] = ch === "█" ? "#" : "+")));
  const tens = Array.from({ length: CANVAS.width }, (_, x) => Math.floor(x / 10)).join("");
  const ones = Array.from({ length: CANVAS.width }, (_, x) => x % 10).join("");
  return [`     ${tens}`, `     ${ones}`, ...rows.map((r, y) => `y=${String(y).padStart(2)} ${r.join("")}`)].join("\n");
}

const SYSTEM = `You design mastheads for a personal website. The masthead is the owner's name, LEON over JACOBS, in chunky block letters. For special occasions it gets a one-off version, in the spirit of a search engine doodle: the theme is worked into the name itself, wittily, and the name can still be read at a glance.

You don't draw outlines or shading. You choose which squares are filled and in what colour; software adds the outlines in the house style.

## The canvas
${CANVAS.width} columns by ${CANVAS.height} rows. "#" is a letter square, "+" is outline that software adds, "." is free space.

${canvasMap()}

Free space: rows 0 to 3 above LEON, and the large area right of LEON (x 36 to 48, y 0 to 8). The small gap left of the J (x 0 to 3, y 10 to 12) takes a spark or two.

A square is much taller than it is wide: about 1.7 to 1. Something round needs roughly 1.7 times as many columns as rows, so a 9 by 5 disc looks like a circle.

## The parts of a design
- colors: up to 6. key is one lowercase letter. dark is the hex colour on the site's near-black background (#1a1612), light the one on its cream background (#f5f0eb). Give the light version enough depth to show on cream: white snow becomes a cool grey-blue there.
- letters: letters you redraw. Each is exactly 5 rows, as wide as the original. Leave a letter out to keep it as it is. The originals:
${Object.entries(LETTER_ROWS).map(([k, rows]) => `  ${k} (${LETTERS[k].width} wide): ${rows.join(" ")}`).join("\n")}
  O1 is the O in LEON, O2 the O in JACOBS.
- objects: things in the free space. x and y are the top left corner. They can't cover the name; anything that overlaps it is cut off.
- sparks: single loose characters for atmosphere. char is one of: ${[...SPARK_CHARS].join(" ")}
In rows, "." is empty, "#" is the site's own orange, and a lowercase letter is one of your colours.

## What makes a good one
- Turn a letter into something that already has its shape. An O can be a wheel, planet, cup, face, ball, clock or wreath. An A can be a tree, tent, mountain, rocket or roof. An L can be a boot, a C a moon or a bite. Or let something happen to the letters: snow settles, water rises, vines climb, paint drips.
- Swap at most three letters outright. The rest stay orange, so the name holds together. Recolouring part of a letter without changing its shape doesn't count as a swap.
- With only 5 rows per letter, be bold and simple. Pick the one silhouette everyone knows. No fine detail.
- Connect objects to the name when you can: resting on a letter, growing from it, flying past it. An object resting on LEON has its bottom row at y=3.
- Use sparks sparingly, spread unevenly, never in a line or a grid.
- Use 2 to 5 colours that belong to the theme and look good next to orange.
- No logos, brand characters, flags of political causes, or likenesses of real people.
- caption: a few lowercase words, dry and warm, no exclamation mark. title: two or three words. idea: one plain sentence saying what is where.

## Examples of the standard
${EXAMPLES.map(({ keyword, ...design }) => `Keyword "${keyword}":\n${JSON.stringify(design)}`).join("\n\n")}`;

export class GenerateError extends Error {}

/** Ask for three designs on a theme. Returns [{ title, idea, caption, lines }]. */
export async function generateMastheads(keyword, avoid = []) {
  const key = readSetting("ANTHROPIC_API_KEY");
  if (!key) throw new GenerateError("There's no API key yet. Add ANTHROPIC_API_KEY to editor/.env, then try again.");

  const today = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  let prompt = `Keyword: "${keyword}"\nToday is ${today}. The owner lives near Brussels.\n\nMake three designs that differ in idea, not just in detail: a different letter or a different kind of change each time. Make the first the most restrained and the third the most playful.`;
  if (avoid.length) prompt += `\n\nThese ideas were already shown, so find others:\n${avoid.map((a) => `- ${a}`).join("\n")}`;

  let res;
  try {
    const host = readSetting("ANTHROPIC_BASE_URL") || "https://api.anthropic.com";
    res = await fetch(`${host}/v1/messages`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({
        model: readSetting("MASTHEAD_MODEL") || DEFAULT_MODEL,
        max_tokens: 32000,
        system: SYSTEM,
        messages: [{ role: "user", content: prompt }],
        output_config: { format: { type: "json_schema", schema: SCHEMA } },
      }),
      signal: AbortSignal.timeout(280_000),
    });
  } catch (err) {
    if (err.name === "TimeoutError") throw new GenerateError("That took too long. Try again.");
    throw new GenerateError(`Couldn't reach the AI service (${err.cause?.code || err.message}).`);
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401) throw new GenerateError("The API key wasn't accepted. Check ANTHROPIC_API_KEY in editor/.env.");
    if (res.status === 429 || res.status === 529) throw new GenerateError("The AI service is busy. Try again in a minute.");
    throw new GenerateError(data.error?.message || `The AI service answered with an error (${res.status}).`);
  }
  if (data.stop_reason === "refusal") throw new GenerateError("The AI declined that keyword. Try another.");
  if (data.stop_reason === "max_tokens") throw new GenerateError("The answer was cut short. Try again.");

  let designs;
  try {
    designs = JSON.parse(data.content.filter((b) => b.type === "text").map((b) => b.text).join("")).designs;
  } catch {
    throw new GenerateError("The answer couldn't be read. Try again.");
  }

  const usable = [];
  for (const d of designs) {
    try {
      const lines = composeDesign(d);
      const problem = checkArt(lines).find((p) => p.blocking);
      if (problem) throw new Error(problem.message);
      usable.push({ title: d.title, idea: d.idea, caption: d.caption, lines });
    } catch (err) {
      console.warn(`Masthead design "${d.title}" was dropped: ${err.message}`);
    }
  }
  if (!usable.length) throw new GenerateError("None of the designs could be used. Try again.");
  console.log(`Masthead "${keyword}": ${usable.length} designs, ${data.usage?.input_tokens} tokens in, ${data.usage?.output_tokens} out`);
  return usable.slice(0, 3);
}
