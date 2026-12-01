import React, { useEffect, useRef } from "react";
import { useLanguage } from "../context/LanguageContext";

export type FeedPaging = "idle" | "loading" | "error" | "done";

// konec proudu příspěvků: když se k němu uživatel přiblíží, dočte další stránku
// tlačítko slouží jako záloha (prohlížeč bez IntersectionObserver, chyba načtení)
const FeedLoadMore: React.FC<{ paging: FeedPaging; onLoad: () => void }> = ({ paging, onLoad }) => {
  const { t } = useLanguage();
  const sentinelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = sentinelRef.current;
    if (!element || paging !== "idle" || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) onLoad();
    }, { rootMargin: "600px 0px" });
    observer.observe(element);
    return () => observer.disconnect();
  }, [paging, onLoad]);

  if (paging === "done") return <p className="feed-end">{t('social.feed_end')}</p>;
  return (
    <div ref={sentinelRef} className="feed-more" aria-live="polite">
      {paging === "loading"
        ? <span className="feed-more-loading"><span className="feed-more-dot" /><span className="feed-more-dot" /><span className="feed-more-dot" />{t('social.loading_more')}</span>
        : (
          <>
            {paging === "error" && <span className="feed-more-error">{t('social.load_more_failed')}</span>}
            <button type="button" className="btn btn-secondary btn-sm" onClick={onLoad}>{t('social.load_more')}</button>
          </>
        )}
    </div>
  );
};

export default FeedLoadMore;
