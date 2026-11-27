// Výchozí avatar z iniciál uživatele, vykreslený jako SVG přímo v prohlížeči.
// Nahrazuje externí službu, které by se jinak posílalo jméno uživatele.

// odstíny palety aplikace (tmavě modrá → azurová)
const COLORS = ['#042940', '#06456b', '#0a6a9c', '#0a8fd1', '#2bc3ff', '#5cd3ff'];

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('') || '?';

// barva odvozená ze jména, aby měl stejný uživatel vždy stejný avatar
const colorFor = (name: string) => {
  let hash = 0;
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) | 0;
  return COLORS[Math.abs(hash) % COLORS.length];
};

const escapeXml = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export const initialsAvatar = (name: string): string => {
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="150" height="150" viewBox="0 0 150 150">` +
    `<rect width="150" height="150" fill="${colorFor(name)}"/>` +
    `<text x="50%" y="50%" dy=".35em" text-anchor="middle" fill="#ffffff" ` +
    `font-family="Helvetica, Arial, sans-serif" font-size="60" font-weight="600">${escapeXml(initials(name))}</text>` +
    `</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
};
