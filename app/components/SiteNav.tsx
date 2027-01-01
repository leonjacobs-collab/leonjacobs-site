"use client";

import { useRouter, usePathname } from "next/navigation";
import { useCallback, useState, useRef, useEffect } from "react";
import { SECTIONS } from "@/lib/sections";
import { ThemeToggle } from "./ThemeToggle";

const ABOUT_ITEM = { label: "this guy", href: "/thisguy" };
const MAP_ITEM = { label: "mapping", href: "/mapping" };
const NAV_ITEMS = SECTIONS.map((s) => ({ label: s, href: `/${s}` }));

export function SiteNav() {
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Derive current section from the URL
  const currentSection = (() => {
    const seg = pathname.split("/").filter(Boolean)[0];
    if (seg === "thisguy") return ABOUT_ITEM.label;
    if (seg === "mapping") return MAP_ITEM.label;
    if (seg && NAV_ITEMS.some((s) => s.label === seg)) return seg;
    return null;
  })();

  // Hidden on small screens, where there is no room for the full path
  const currentSlug = pathname.split("/").filter(Boolean)[1];

  const handleSelect = useCallback(
    (href: string) => {
      setOpen(false);
      router.push(href);
    },
    [router]
  );

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    function handleClick(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    // Clicks inside an embedded experiment never reach this document, but they
    // do move focus into its iframe, which blurs the window.
    function handleBlur() {
      setOpen(false);
    }
    document.addEventListener("mousedown", handleClick);
    window.addEventListener("blur", handleBlur);
    return () => {
      document.removeEventListener("mousedown", handleClick);
      window.removeEventListener("blur", handleBlur);
    };
  }, [open]);

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [open]);

  return (
    <nav className="site-nav">
      {/* Left: theme toggle */}
      <ThemeToggle />

      {/* Right: site name / section selector */}
      <div className="site-nav-inner" ref={dropdownRef}>
        <button
          className="site-nav-trigger"
          onClick={() => router.push("/")}
          aria-label="Go home"
        >
          leonmay.be
        </button>
        <span className="site-nav-slash">/</span>
        <button
          className="site-nav-select"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          aria-haspopup="listbox"
        >
          <span className="site-nav-current">
            {currentSection ?? "…"}
          </span>
          <span className="site-nav-caret" aria-hidden="true">
            {open ? "▲" : "▼"}
          </span>
        </button>
        {currentSlug && (
          <span className="site-nav-slug">
            <span className="site-nav-slash">/</span>
            {currentSlug}
          </span>
        )}

        {open && (
          <ul className="site-nav-dropdown" role="listbox">
            <li key={ABOUT_ITEM.label} role="option" aria-selected={currentSection === ABOUT_ITEM.label}>
              <button
                className={`site-nav-option site-nav-option-about${currentSection === ABOUT_ITEM.label ? " active" : ""}`}
                onClick={() => handleSelect(ABOUT_ITEM.href)}
              >
                {ABOUT_ITEM.label}
              </button>
            </li>
            <li className="site-nav-divider" role="separator" aria-hidden="true" />
            {[...NAV_ITEMS, MAP_ITEM].map((s) => (
              <li key={s.label} role="option" aria-selected={currentSection === s.label}>
                <button
                  className={`site-nav-option${currentSection === s.label ? " active" : ""}`}
                  onClick={() => handleSelect(s.href)}
                >
                  {s.label}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </nav>
  );
}
