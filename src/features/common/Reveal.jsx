import { useLayoutEffect, useRef } from "react";

export function Reveal({ children, className = "" }) {
  const element = useRef(null);
  useLayoutEffect(() => {
    const node = element.current;
    if (
      !node ||
      typeof IntersectionObserver === "undefined" ||
      window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches
    )
      return;
    node.dataset.reveal = "pending";
    const observer = new IntersectionObserver(
      (entries) => {
        if (
          entries.some(
            (entry) => entry.isIntersecting && entry.intersectionRatio >= 0.15,
          )
        ) {
          node.dataset.reveal = "visible";
          observer.disconnect();
        }
      },
      { threshold: 0.15 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return (
    <div className={`reveal-up ${className}`} ref={element}>
      {children}
    </div>
  );
}
