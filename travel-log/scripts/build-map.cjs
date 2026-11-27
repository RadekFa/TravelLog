// Vytvoří public/world.topo.json z Natural Earth 1:50m (balík world-atlas):
// ISO kód státu (malými písmeny) do properties.iso, bez Antarktidy, zjednodušené tvary se společnými hranicemi.
// Nástroje se do projektu neinstalují: npm i --no-save world-atlas@2.0.2 topojson-simplify@3.0.3 topojson-client@3.1.0 i18n-iso-countries@7.14.0
// Použití: node scripts/build-map.cjs public/world.topo.json <soubor s kódy států aplikace (JSON pole)> [podíl odstraněných bodů, výchozí 0.8]
const fs = require('fs');
const { presimplify, simplify, quantile } = require('topojson-simplify');
const { quantize } = require('topojson-client');
const countries = require('i18n-iso-countries');

const [, , OUT, CODES, REMOVE = '0.8'] = process.argv;
const topology = JSON.parse(fs.readFileSync(require.resolve('world-atlas/countries-50m.json'), 'utf8'));
const appCodes = new Set(JSON.parse(fs.readFileSync(CODES, 'utf8')));

// pouze státy, bez objektu pevniny
topology.objects = { countries: topology.objects.countries };
const geometries = topology.objects.countries.geometries;

// území bez vlastního číselného kódu ISO
const BY_NAME = { Kosovo: 'xk', 'N. Cyprus': null, Somaliland: null };

topology.objects.countries.geometries = geometries
  .filter((g) => g.id !== '010') // Antarktida
  .map((g) => {
    const name = g.properties?.name ?? '';
    let iso = g.id ? countries.numericToAlpha2(g.id) : undefined;
    if (!iso && name in BY_NAME) iso = BY_NAME[name];
    return { ...g, id: undefined, properties: { iso: iso ? iso.toLowerCase() : null, name } };
  });

const presimplified = presimplify(topology);
const result = simplify(presimplified, quantile(presimplified, 1 - Number(REMOVE)));
// presimplify ukládá k bodům váhu jako třetí souřadnici – do výstupu nepatří
for (const arc of result.arcs) for (const point of arc) point.length = 2;
delete result.transform;

// celočíselné souřadnice s rozdílovým kódováním výrazně zmenší soubor
const quantized = quantize(result, Number(process.env.Q ?? 1e4));
fs.writeFileSync(OUT, JSON.stringify(quantized));

const present = new Set(quantized.objects.countries.geometries.map((g) => g.properties.iso).filter(Boolean));
console.log('features', quantized.objects.countries.geometries.length, 'size', fs.statSync(OUT).size);
console.log('app countries missing in map:', [...appCodes].filter((c) => !present.has(c)).join(' '));
console.log('map features outside app:', [...present].filter((c) => !appCodes.has(c)).join(' '));
