// Rozmístění popisků měst na malé mapě tak, aby se nepřekrývaly navzájem ani se špendlíky.
// Hladový algoritmus: každý popisek zkusí pozici nad, pod, vpravo a vlevo od špendlíku
// a vybere tu s nejmenším překryvem (pozice mimo mapu jsou silně penalizované).

export type LabelSide = "above" | "below" | "right" | "left";

export interface LabelPin {
  x: number;       // poloha špendlíku na mapě (px)
  y: number;
  radius: number;  // poloviční šířka špendlíku (px, bez zvětšení)
  text: string;
}

export interface LabelPlacement {
  side: LabelSide;
  x: number;       // posun textu vůči špendlíku (bez zvětšení)
  y: number;
  anchor: "start" | "middle" | "end";
}

interface Box { x1: number; y1: number; x2: number; y2: number }

const SIDES: LabelSide[] = ["above", "below", "right", "left"];
const CHAR_WIDTH = 7.4;    // průměrná šířka znaku tučného písma 13 px
const GAP = 6;

export const labelWidth = (text: string) => Math.max(1, text.length) * CHAR_WIDTH;

export const placementFor = (side: LabelSide, radius: number): LabelPlacement => {
  switch (side) {
    case "above": return { side, x: 0, y: -20, anchor: "middle" };
    case "below": return { side, x: 0, y: 30, anchor: "middle" };
    case "right": return { side, x: radius + GAP, y: 4.5, anchor: "start" };
    case "left": return { side, x: -(radius + GAP), y: 4.5, anchor: "end" };
  }
};

// obdélník popisku v souřadnicích mapy (účaří textu = y, výška písmen ~ 11 px nad a 3 px pod)
const labelBox = (pin: LabelPin, p: LabelPlacement, scale: number): Box => {
  const w = labelWidth(pin.text);
  const left = p.anchor === "middle" ? p.x - w / 2 : p.anchor === "start" ? p.x : p.x - w;
  return { x1: pin.x + left * scale, y1: pin.y + (p.y - 11) * scale, x2: pin.x + (left + w) * scale, y2: pin.y + (p.y + 3) * scale };
};

const pinBox = (pin: LabelPin, scale: number): Box => ({
  x1: pin.x - (pin.radius + 3) * scale, y1: pin.y - 14 * scale, x2: pin.x + (pin.radius + 3) * scale, y2: pin.y + 14 * scale,
});

const overlap = (a: Box, b: Box) =>
  Math.max(0, Math.min(a.x2, b.x2) - Math.max(a.x1, b.x1)) * Math.max(0, Math.min(a.y2, b.y2) - Math.max(a.y1, b.y1));

const outside = (box: Box, width: number, height: number) =>
  Math.max(0, -box.x1) + Math.max(0, box.x2 - width) + Math.max(0, -box.y1) + Math.max(0, box.y2 - height);

export const placeLabels = (pins: LabelPin[], width: number, height: number, scale = 1): LabelPlacement[] => {
  const taken: Box[] = pins.map((pin) => pinBox(pin, scale));
  return pins.map((pin, index) => {
    let best: { placement: LabelPlacement; box: Box; score: number } | null = null;
    for (const side of SIDES) {
      const placement = placementFor(side, pin.radius);
      const box = labelBox(pin, placement, scale);
      const score = taken.reduce((sum, other, i) => sum + (i === index ? 0 : overlap(box, other)), 0)
        + outside(box, width, height) * 1000;
      if (!best || score < best.score) best = { placement, box, score };
      if (score === 0) break;
    }
    taken.push(best!.box);
    return best!.placement;
  });
};
