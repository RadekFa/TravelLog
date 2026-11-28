// Cestovní pas jako obrázek PNG ke sdílení: titulní pruh a mřížka razítek nakreslená na plátno.
import type { PassportStamp } from './passport';

const INK = ['#06456b', '#0a8fd1', '#2f6f8f'];
const COLUMNS = 6;
const CELL = 190;
const HEADER = 230;
const PADDING = 40;

export interface PassportImageText {
  title: string;        // „CESTOVNÍ PAS“
  owner: string;
  summary: string;      // „12 razítek z 196“
  entry: string;        // „VSTUP“
  country: (iso: string) => string;
  date: (iso: string) => string;
}

// zmenší písmo, aby se text vešel do zadané šířky
const fitText = (ctx: CanvasRenderingContext2D, text: string, maxWidth: number, size: number, weight = 900) => {
  let current = size;
  do {
    ctx.font = `${weight} ${current}px system-ui, -apple-system, "Segoe UI", sans-serif`;
    current -= 1;
  } while (ctx.measureText(text).width > maxWidth && current > 9);
};

const drawStamp = (ctx: CanvasRenderingContext2D, stamp: PassportStamp, text: PassportImageText) => {
  const color = INK[stamp.tone];
  ctx.save();
  ctx.rotate((stamp.rotation * Math.PI) / 180);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.globalAlpha = 0.88;
  ctx.lineWidth = 4;

  ctx.beginPath();
  if (stamp.shape === 'circle') {
    ctx.arc(0, 0, 72, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 63, 0, Math.PI * 2);
  } else if (stamp.shape === 'oval') {
    ctx.ellipse(0, 0, 80, 56, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 71, 47, 0, 0, Math.PI * 2);
  } else {
    ctx.roundRect(-78, -54, 156, 108, 12);
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-70, -46, 140, 92, 8);
  }
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 13px system-ui, -apple-system, "Segoe UI", sans-serif';
  ctx.fillText(text.entry, 0, -26);
  // dlouhý název se zalomí do dvou řádků, aby nebyl nečitelně malý
  const name = text.country(stamp.isoCode).toUpperCase();
  ctx.font = '900 15px system-ui, -apple-system, "Segoe UI", sans-serif';
  const words = name.split(' ');
  if (ctx.measureText(name).width > 120 && words.length > 1) {
    const middle = Math.ceil(words.length / 2);
    const lines = [words.slice(0, middle).join(' '), words.slice(middle).join(' ')];
    lines.forEach((line, i) => {
      fitText(ctx, line, 118, 16);
      ctx.fillText(line, 0, i === 0 ? -8 : 9);
    });
  } else {
    fitText(ctx, name, 120, 20);
    ctx.fillText(name, 0, 0);
  }
  ctx.font = '700 13px system-ui, -apple-system, "Segoe UI", sans-serif';
  ctx.fillText(text.date(stamp.firstVisit), 0, 26);
  ctx.restore();
};

export const renderPassportImage = (stamps: PassportStamp[], text: PassportImageText): HTMLCanvasElement => {
  const rows = Math.max(1, Math.ceil(stamps.length / COLUMNS));
  const width = PADDING * 2 + COLUMNS * CELL;
  const height = HEADER + rows * CELL + PADDING * 2;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  // papír pasu s jemnými linkami
  ctx.fillStyle = '#f2f9fd';
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = 'rgba(10, 143, 209, 0.08)';
  ctx.lineWidth = 1;
  for (let y = HEADER + 20; y < height; y += 14) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  // titulní pruh
  const gradient = ctx.createLinearGradient(0, 0, width, HEADER);
  gradient.addColorStop(0, '#042940');
  gradient.addColorStop(1, '#0a6a9c');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, HEADER);
  ctx.fillStyle = '#8fe0ff';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.font = '800 22px system-ui, -apple-system, "Segoe UI", sans-serif';
  ctx.fillText(text.title, PADDING, 78);
  ctx.fillStyle = '#ffffff';
  fitText(ctx, text.owner, width - PADDING * 2, 56);
  ctx.fillText(text.owner, PADDING, 146);
  ctx.font = '600 22px system-ui, -apple-system, "Segoe UI", sans-serif';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.fillText(text.summary, PADDING, 190);

  stamps.forEach((stamp, index) => {
    ctx.save();
    ctx.translate(PADDING + (index % COLUMNS) * CELL + CELL / 2, HEADER + PADDING + Math.floor(index / COLUMNS) * CELL + CELL / 2);
    drawStamp(ctx, stamp, text);
    ctx.restore();
  });
  return canvas;
};

// stáhne pas jako PNG
export const downloadPassport = (stamps: PassportStamp[], text: PassportImageText, fileName: string) => {
  renderPassportImage(stamps, text).toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, 'image/png');
};
