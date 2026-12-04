import React, { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useLanguage } from "../context/LanguageContext";
import "../styles/componentsStyles/ScrollRow.scss";

interface ScrollRowProps {
  // třída posuvné řady (rozestupy a okraje určuje stránka)
  className: string;
  children: ReactNode;
  // počet položek – po změně se znovu zjistí, jestli je kam posouvat
  itemCount: number;
}

// vodorovně posuvná řada karet: na dotykovém displeji tažením, myší přes šipky po stranách
const ScrollRow: React.FC<ScrollRowProps> = ({ className, children, itemCount }) => {
  const { t } = useLanguage();
  const rowRef = useRef<HTMLDivElement>(null);
  const [canScroll, setCanScroll] = useState({ left: false, right: false });

  const checkScroll = useCallback(() => {
    const row = rowRef.current;
    if (!row) return;
    const max = row.scrollWidth - row.clientWidth;
    setCanScroll({ left: row.scrollLeft > 2, right: row.scrollLeft < max - 2 });
  }, []);

  useEffect(() => {
    const row = rowRef.current;
    if (!row) return;
    const frame = requestAnimationFrame(checkScroll);
    const observer = new ResizeObserver(checkScroll);
    observer.observe(row);
    row.addEventListener("scroll", checkScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      row.removeEventListener("scroll", checkScroll);
      observer.disconnect();
    };
  }, [checkScroll, itemCount]);

  const scrollBy = (direction: 1 | -1) => {
    const row = rowRef.current;
    if (row) row.scrollBy({ left: direction * row.clientWidth * 0.8, behavior: "smooth" });
  };

  return (
    <div className="scroll-container">
      <button type="button" className={`scroll-btn left${canScroll.left ? " visible" : ""}`} onClick={() => scrollBy(-1)}
              aria-label={t("explore_page.scroll_left")} tabIndex={canScroll.left ? 0 : -1}>
        <ChevronLeft size={22} />
      </button>
      <div ref={rowRef} className={className}>{children}</div>
      <button type="button" className={`scroll-btn right${canScroll.right ? " visible" : ""}`} onClick={() => scrollBy(1)}
              aria-label={t("explore_page.scroll_right")} tabIndex={canScroll.right ? 0 : -1}>
        <ChevronRight size={22} />
      </button>
    </div>
  );
};

export default ScrollRow;
