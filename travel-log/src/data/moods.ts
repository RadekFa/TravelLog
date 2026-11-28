// Nálady v deníku cesty a jejich ikony (texty jsou v locales pod moods.<KÓD>).
import { Coffee, Frown, Laugh, Meh, Smile, type LucideIcon } from 'lucide-react';

// kódy stejné jako EntryMood na backendu, od nejlepší po nejhorší
export const MOODS = ['AMAZING', 'HAPPY', 'NEUTRAL', 'TIRED', 'BAD'] as const;
export type Mood = typeof MOODS[number];

export const moodIcons: Record<Mood, LucideIcon> = {
  AMAZING: Laugh,
  HAPPY: Smile,
  NEUTRAL: Meh,
  TIRED: Coffee,
  BAD: Frown,
};
