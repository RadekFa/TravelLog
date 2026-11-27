// Připraví obrázek státu ve formátech aplikace (1080×1620, AVIF/WebP/JPG):
// Nástroj se do projektu neinstaluje: npm i --no-save sharp@0.33.5
// node scripts/make-country-image.cjs <url zdroje> <ISO kód> <cílová složka> [vodorovná poloha výřezu 0–1]
const sharp = require('sharp');
const path = require('path');
const [, , URL, ISO, DIR, X = '0.5'] = process.argv;
const UA = { 'User-Agent': 'TravelLogImagePicker/1.0 (thesis project image selection)' };

(async () => {
  const source = Buffer.from(await (await fetch(URL, { headers: UA })).arrayBuffer());
  const meta = await sharp(source).metadata();
  // výřez na výšku v poměru 2 : 3 z celé výšky snímku
  const cropWidth = Math.min(meta.width, Math.round(meta.height * 2 / 3));
  const left = Math.round((meta.width - cropWidth) * Number(X));
  const base = sharp(source).rotate().extract({ left, top: 0, width: cropWidth, height: meta.height }).resize(1080, 1620);
  await base.clone().avif({ quality: 52 }).toFile(path.join(DIR, `${ISO}.avif`));
  await base.clone().webp({ quality: 78 }).toFile(path.join(DIR, `${ISO}.webp`));
  await base.clone().jpeg({ quality: 82, progressive: true, mozjpeg: true }).toFile(path.join(DIR, `${ISO}.jpg`));
  console.log('ok', meta.width, meta.height, 'crop', left, cropWidth);
})();
