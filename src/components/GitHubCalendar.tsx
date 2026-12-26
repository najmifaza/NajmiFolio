"use client";

import dynamic from "next/dynamic";
import type React from "react";
import { useEffect, useRef, useState } from "react";

const GitHubCalendar = dynamic(
  () => import("react-github-calendar").then((mod) => mod.GitHubCalendar),
  {
    ssr: false,
  },
);

export const GitHubContribution: React.FC = () => {
  const [mounted, setMounted] = useState(false);
  const [colorScheme, setColorScheme] = useState<"light" | "dark">("light");
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  // once-ui's theme state is not readable before the layout script sets data-theme,
  // so follow the DOM attribute directly (same source ThemeToggle reads).
  useEffect(() => {
    const root = document.documentElement;
    const sync = () =>
      setColorScheme(root.getAttribute("data-theme") === "dark" ? "dark" : "light");

    sync();
    const observer = new MutationObserver(sync);
    observer.observe(root, { attributes: true, attributeFilter: ["data-theme"] });

    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!mounted) return;
    const el = containerRef.current;
    if (!el) return;

    const scrollToRight = () => {
      if (el.scrollWidth > el.clientWidth) {
        el.scrollLeft = el.scrollWidth;
      }
    };

    let raf = 0;
    const scheduleScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        scrollToRight();
      });
    };

    // Attempt immediately and whenever child elements mutate (calendar rendered),
    // batched to one scroll per frame to avoid layout thrash.
    scheduleScroll();

    const observer = new MutationObserver(scheduleScroll);
    observer.observe(el, { childList: true, subtree: true });

    // Fallback timers for async chart data load; observer stops after the last one.
    const t1 = setTimeout(scheduleScroll, 300);
    const t2 = setTimeout(() => {
      scheduleScroll();
      observer.disconnect();
    }, 1000);

    return () => {
      observer.disconnect();
      clearTimeout(t1);
      clearTimeout(t2);
      cancelAnimationFrame(raf);
    };
  }, [mounted]);

  if (!mounted) return <div style={{ minHeight: 160 }} aria-hidden="true" />;

  return (
    <div
      ref={containerRef}
      style={{
        width: "100%",
        overflowX: "auto",
        WebkitOverflowScrolling: "touch",
        scrollbarWidth: "none",
        msOverflowStyle: "none",
      }}
    >
      <div style={{ minWidth: "max-content", display: "inline-block" }}>
        <GitHubCalendar
          username="najmifaza"
          colorScheme={colorScheme}
          fontSize={10}
          blockSize={8}
          blockMargin={4}
          year="last"
        />
      </div>
    </div>
  );
};
