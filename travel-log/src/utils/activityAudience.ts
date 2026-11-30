import type { ActivityAudience, ProfileVisibility } from '../services/socialApi';

// komu se aktivita skutečně zobrazí; stejně to vyhodnocuje backend:
// se soukromým profilem ji nevidí nikdo, se všemi jde sdílet jen s veřejným profilem
export const effectiveAudience = (visibility: ProfileVisibility, audience: ActivityAudience): ActivityAudience => {
  if (visibility === 'PRIVATE' || audience === 'ONLY_ME') return 'ONLY_ME';
  if (audience === 'EVERYONE' && visibility !== 'PUBLIC') return 'FRIENDS';
  return audience;
};
