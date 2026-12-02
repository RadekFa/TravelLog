// Ikony publika aktivity (komu se zobrazují moje příspěvky).
import { Globe, Lock, Users, type LucideIcon } from 'lucide-react';
import type { ActivityAudience } from '../services/socialApi';

export const AUDIENCE_ICONS: Record<ActivityAudience, LucideIcon> = { FOLLOWERS: Users, EVERYONE: Globe, ONLY_ME: Lock };
