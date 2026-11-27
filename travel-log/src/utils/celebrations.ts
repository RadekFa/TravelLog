// Oslavy uložení cesty. Uživatel si v nastavení vybere jednu, nebo nechá vybírat náhodně.
// Volba je jen vzhledová, proto se pamatuje v prohlížeči (localStorage), ne na serveru.
import confetti from 'canvas-confetti';

export const CELEBRATIONS = ['confetti', 'planes', 'fireworks', 'emoji', 'stamp'] as const;
export type Celebration = typeof CELEBRATIONS[number];
export type CelebrationChoice = Celebration | 'random';

const STORAGE_KEY = 'celebration';
// barvy palety aplikace
const COLORS = ['#2bc3ff', '#5cd3ff', '#8fe0ff', '#0a8fd1', '#042940', '#ffffff'];
const Z_INDEX = 2000;

export const getCelebrationChoice = (): CelebrationChoice => {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored === 'random' || CELEBRATIONS.includes(stored as Celebration) ? (stored as CelebrationChoice) : 'random';
  } catch {
    return 'random';
  }
};

export const setCelebrationChoice = (choice: CelebrationChoice) => {
  try {
    localStorage.setItem(STORAGE_KEY, choice);
  } catch {
    // úložiště prohlížeče nemusí být dostupné (anonymní režim) – volba pak platí jen do obnovení stránky
  }
};

export interface StampText {
  country: string;
  label: string;   // např. „Navštíveno“
  date: string;
}

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

const random = (min: number, max: number) => Math.random() * (max - min) + min;

// déšť konfet v barvách aplikace z obou stran obrazovky
const confettiRain = () => {
  const end = Date.now() + 2200;
  const timer = setInterval(() => {
    const left = end - Date.now();
    if (left <= 0) return clearInterval(timer);
    const particleCount = 45 * (left / 2200);
    const defaults = { startVelocity: 30, spread: 360, ticks: 60, zIndex: Z_INDEX, colors: COLORS };
    confetti({ ...defaults, particleCount, origin: { x: random(0.1, 0.3), y: 0.7 } });
    confetti({ ...defaults, particleCount, origin: { x: random(0.7, 0.9), y: 0.7 } });
  }, 250);
};

// letadla vylétají z obou dolních rohů přes obrazovku
const planeParade = () => {
  const plane = confetti.shapeFromText({ text: '✈️', scalar: 2.4 });
  const fire = (x: number, angle: number) => confetti({
    shapes: [plane], scalar: 2.4, particleCount: 6, angle, spread: 35, startVelocity: 55,
    gravity: 0.45, drift: x < 0.5 ? 1 : -1, ticks: 220, flat: true, origin: { x, y: 0.95 }, zIndex: Z_INDEX,
  });
  [0, 350, 700].forEach((delay) => setTimeout(() => { fire(0.05, 60); fire(0.95, 120); }, delay));
  confetti({ particleCount: 60, spread: 100, origin: { y: 0.75 }, colors: COLORS, zIndex: Z_INDEX });
};

// ohňostroj – výbuchy v horní polovině obrazovky
const fireworks = () => {
  for (let i = 0; i < 7; i++) {
    setTimeout(() => confetti({
      particleCount: 70, spread: 360, startVelocity: 26, ticks: 90, gravity: 0.7, decay: 0.92,
      origin: { x: random(0.15, 0.85), y: random(0.15, 0.45) }, colors: COLORS, zIndex: Z_INDEX,
    }), i * 300);
  }
};

// cestovatelské emoji padají shora
const travelEmoji = () => {
  const shapes = ['🌍', '🧳', '📸', '🗺️', '🏝️', '🧭'].map((text) => confetti.shapeFromText({ text, scalar: 2.2 }));
  for (let i = 0; i < 5; i++) {
    setTimeout(() => confetti({
      shapes, scalar: 2.2, particleCount: 14, angle: 270, spread: 120, startVelocity: 8, gravity: 0.6,
      ticks: 260, flat: true, origin: { x: random(0.1, 0.9), y: -0.1 }, zIndex: Z_INDEX,
    }), i * 220);
  }
};

// razítko do pasu se jménem státu a datem
const passportStamp = (text: StampText) => {
  const stamp = document.createElement('div');
  stamp.className = 'passport-stamp';
  stamp.setAttribute('aria-hidden', 'true');
  const label = document.createElement('span');
  label.className = 'passport-stamp-label';
  label.textContent = text.label;
  const country = document.createElement('strong');
  country.textContent = text.country;
  const date = document.createElement('span');
  date.className = 'passport-stamp-date';
  date.textContent = text.date;
  stamp.append(label, country, date);
  document.body.appendChild(stamp);
  // drobný prach z otisku razítka
  setTimeout(() => confetti({ particleCount: 40, spread: 360, startVelocity: 18, ticks: 50, origin: { x: 0.5, y: 0.5 },
    colors: COLORS, zIndex: Z_INDEX }), 380);
  setTimeout(() => stamp.remove(), 2600);
};

// spustí zvolenou oslavu (u volby „náhodně“ vybere jednu ze všech)
export const celebrate = (stamp: StampText, choice: CelebrationChoice = getCelebrationChoice()) => {
  const kind: Celebration = choice === 'random' ? CELEBRATIONS[Math.floor(Math.random() * CELEBRATIONS.length)] : choice;
  // s omezeným pohybem se ukáže jen razítko bez létajících částic
  if (prefersReducedMotion()) return passportStamp(stamp);
  switch (kind) {
    case 'confetti': return confettiRain();
    case 'planes': return planeParade();
    case 'fireworks': return fireworks();
    case 'emoji': return travelEmoji();
    case 'stamp': return passportStamp(stamp);
  }
};
