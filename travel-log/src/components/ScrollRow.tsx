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

// vodorovně posuvná řada karet: na dotykovém displeji tažením, myší kolečkem nebo šipkami po stranách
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

  // svislé kolečko myši nad řadou ji posouvá do strany; na začátku a na konci řady (a mimo ni) posouvá stránku
  useEffect(() => {
    const row = rowRef.current;
    if (!row) return;
    const onWheel = (event: WheelEvent) => {
      // vodorovné gesto touchpadu, Shift + kolečko a přibližování (Ctrl) řeší prohlížeč sám
      if (event.ctrlKey || event.shiftKey || Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return;
      const max = row.scrollWidth - row.clientWidth;
      const delta = event.deltaMode === 1 ? event.deltaY * 40 : event.deltaMode === 2 ? event.deltaY * row.clientWidth : event.deltaY;
      if (max <= 0 || (delta < 0 && row.scrollLeft <= 1) || (delta > 0 && row.scrollLeft >= max - 1)) return;
      event.preventDefault();
      row.scrollBy({ left: delta });
    };
    // React registruje kolečko jako pasivní – pro zrušení svislého posunu stránky je potřeba vlastní posluchač
    row.addEventListener("wheel", onWheel, { passive: false });
    return () => row.removeEventListener("wheel", onWheel);
  }, []);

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
