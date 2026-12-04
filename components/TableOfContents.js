import { useState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/router";
import { createUniqueHeadingIds } from "../lib/heading-ids.mjs";

export function TableOfContents() {
  const [headings, setHeadings] = useState([]);
  const [activeId, setActiveId] = useState("");
  const clickedRef = useRef(false);
  const navRef = useRef(null);
  const router = useRouter();
  const currentPath = router.asPath.split("#")[0].split("?")[0];

  // Read IDs assigned while Markdoc renders each heading after route changes.
  useEffect(() => {
    const article = document.querySelector(".layout-content article");
    if (!article) {
      setHeadings([]);
      return;
    }

    const elements = Array.from(article.querySelectorAll("h2, h3, h4"));
    const ids = createUniqueHeadingIds(
      elements.map((el) => ({ id: el.id, text: el.textContent })),
    );
    const items = elements.map((el, index) => {
      const id = ids[index];
      if (el.id !== id) el.id = id;
      const anchor = el.querySelector(":scope > .heading-anchor");
      const date = el.querySelector(":scope > .release-date");
      const text = Array.from(el.childNodes)
        .filter((child) => child !== anchor && child !== date)
        .map((child) => child.textContent)
        .join("")
        .trim();

      return {
        id,
        text,
        date: date?.getAttribute("datetime") || null,
        level: Number(el.tagName.slice(1)),
      };
    });
    setHeadings(items);
    setActiveId("");
  }, [currentPath]);

  // Scroll spy using scroll position
  const updateActiveHeading = useCallback(() => {
    if (clickedRef.current || headings.length === 0) return;

    const scrollY = window.scrollY;
    const windowHeight = window.innerHeight;
    const docHeight = document.documentElement.scrollHeight;
    // A heading counts as current once it reaches the top band under the header.
    const offset = Math.min(150, windowHeight * 0.35);

    // If scrolled to the bottom, activate the last heading
    if (scrollY + windowHeight >= docHeight - 10) {
      setActiveId(headings[headings.length - 1].id);
      return;
    }

    // Find the last heading that has scrolled past the offset
    let current = "";
    for (const { id } of headings) {
      const el = document.getElementById(id);
      if (el) {
        const top = el.getBoundingClientRect().top;
        if (top <= offset) {
          current = id;
        } else {
          break;
        }
      }
    }

    if (current) {
      setActiveId(current);
    }
  }, [headings]);

  useEffect(() => {
    if (headings.length === 0) return;

    // Run once on mount to set initial active heading
    updateActiveHeading();

    window.addEventListener("scroll", updateActiveHeading, { passive: true });
    return () => {
      window.removeEventListener("scroll", updateActiveHeading);
    };
  }, [headings, updateActiveHeading]);

  // On long pages, keep the active entry about a third of the way down the
  // list, so what comes next stays in view.
  useEffect(() => {
    const nav = navRef.current;
    if (!nav || !activeId || nav.scrollHeight <= nav.clientHeight) return;
    const item = nav.querySelector(".toc-item-active");
    if (!item) return;
    const navBox = nav.getBoundingClientRect();
    const itemBox = item.getBoundingClientRect();
    const margin = 56;
    if (itemBox.top < navBox.top + margin || itemBox.bottom > navBox.bottom - margin) {
      nav.scrollTop += itemBox.top - (navBox.top + nav.clientHeight / 3);
    }
  }, [activeId]);

  if (headings.length < 2) return null;

  // Indent relative to the shallowest heading on the page, so a page whose
  // entries are all H4s doesn't start indented.
  const baseLevel = Math.min(...headings.map((h) => h.level));

  return (
    <nav className="toc" aria-label="Table of contents" ref={navRef}>
      <div className="toc-list">
        {headings.map(({ id, text, date, level: rawLevel }) => {
          const level = rawLevel - baseLevel + 2;
          return (
          <div
            key={id}
            className={`toc-item${activeId === id ? " toc-item-active" : ""}`}
          >
            <a
              href={`#${id}`}
              className={`toc-link${level === 3 ? " toc-link-h3" : ""}${
                level === 4 ? " toc-link-h4" : ""
              }${activeId === id ? " toc-link-active" : ""}`}
              onClick={(e) => {
                e.preventDefault();
                const target = document.getElementById(id);
                if (target) {
                  clickedRef.current = true;
                  setActiveId(id);
                  target.scrollIntoView({ behavior: "smooth", block: "start" });
                  history.pushState(null, "", `#${id}`);
                  setTimeout(() => {
                    clickedRef.current = false;
                  }, 800);
                }
              }}
            >
              {text}
              {date && <span className="toc-date">{date}</span>}
            </a>
          </div>
          );
        })}
      </div>
    </nav>
  );
}
