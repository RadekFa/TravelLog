import React from 'react';

// šipka (šipky jako hra) ve stylu ikon lucide – pro stránku Kam příště?
const DartIcon: React.FC<{ size?: number; strokeWidth?: number; className?: string }> = ({ size = 24, strokeWidth = 2, className }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth}
       strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
    <circle cx="12" cy="12" r="9" />
    <circle cx="12" cy="12" r="4.5" />
    <path d="M12 12 20.5 3.5" />
    <path d="M18 3.5h2.5V6" />
    <path d="M17 7l2 2" />
  </svg>
);

export default DartIcon;
