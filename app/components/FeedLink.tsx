export function FeedLink() {
  return (
    <a
      href="/feed.xml"
      className="feed-link"
      target="_blank"
      rel="noopener noreferrer"
    >
      <span className="feed-link-dot" aria-hidden="true">◉</span>
      <span>Subscribe to feed</span>
      <span aria-hidden="true">&rarr;</span>
    </a>
  );
}
