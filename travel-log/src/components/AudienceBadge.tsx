import React from "react";
import { useLanguage } from "../context/LanguageContext";
import type { ActivityAudience } from "../services/socialApi";
import { AUDIENCE_ICONS } from "../data/audience";

// u vlastního příspěvku: kdo ho vidí
const AudienceBadge: React.FC<{ audience: ActivityAudience }> = ({ audience }) => {
  const { t } = useLanguage();
  const Icon = AUDIENCE_ICONS[audience];
  return (
    <span className={`tp-audience audience-${audience.toLowerCase()}`} title={t('my_activity.badge_title')}>
      <Icon size={12} aria-hidden /> {t(`my_activity.badge_${audience}`)}
    </span>
  );
};

export default AudienceBadge;
