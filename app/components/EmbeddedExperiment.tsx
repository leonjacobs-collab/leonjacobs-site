/**
 * Full-viewport frame for experiments that are hosted elsewhere.
 *
 * The experiment keeps its own look and code; the site only supplies the nav,
 * which collapses into a slim strip above the frame (see "Embedded experiments"
 * in globals.css). Use it from MDX with `layout: "canvas-full"`.
 */
export default function EmbeddedExperiment({
  src,
  title,
}: {
  src: string;
  title: string;
}) {
  return (
    <main className="embed">
      <iframe className="embed-frame" src={src} title={title} allow="fullscreen" />
    </main>
  );
}
