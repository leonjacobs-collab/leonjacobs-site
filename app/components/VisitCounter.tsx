"use client";

import { useEffect } from "react";
import { Analytics } from "@vercel/analytics/next";

const KEY = "leonmay-not-me";

/** localStorage throws when a browser blocks it; then the visit simply counts */
function isMe() {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

/**
 * Reports page views to Vercel Web Analytics; the CMS shows them under Traffic.
 * Opening the site once with ?notme leaves that browser out, ?countme undoes it.
 */
export function VisitCounter() {
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const notMe = params.has("notme");
    if (!notMe && !params.has("countme")) return;
    try {
      if (notMe) localStorage.setItem(KEY, "1");
      else localStorage.removeItem(KEY);
    } catch {
      alert("This browser doesn't let the site remember that.");
      return;
    }
    history.replaceState(null, "", location.pathname);
    alert(notMe ? "Your visits from this browser won't be counted." : "Your visits from this browser are counted again.");
  }, []);

  // /posting is only ever me, and its address can hold a link I'm about to share
  const skip = (url: string) => isMe() || /[?&]notme\b/.test(url) || new URL(url).pathname === "/posting";
  return <Analytics beforeSend={(event) => (skip(event.url) ? null : event)} />;
}
