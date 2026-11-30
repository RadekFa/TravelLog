import React from "react";
import { Play } from "lucide-react";
import { API_URL } from "../config/api";
import type { TripPhoto } from "../context/TripContext";

// náhled média v galerii: fotka, nebo první snímek videa se značkou přehrání
// (rodič má position: relative, značka se vycentruje přes celý náhled)
const MediaThumb: React.FC<{ photo: TripPhoto; alt: string; className?: string }> = ({ photo, alt, className }) =>
  photo.video ? (
    <>
      {/* #t=0.1 načte první snímek jako náhled; video se v náhledu nepřehrává */}
      <video className={`media-video${className ? ` ${className}` : ""}`} src={`${API_URL}${photo.url}#t=0.1`}
             preload="metadata" muted playsInline aria-label={alt} />
      <span className="media-play" aria-hidden><Play size={14} fill="currentColor" /></span>
    </>
  ) : (
    <img className={className} src={`${API_URL}${photo.url}`} alt={alt} loading="lazy" />
  );

export default MediaThumb;
