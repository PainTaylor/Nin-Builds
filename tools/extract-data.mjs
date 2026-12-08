import fs from 'node:fs';
import path from 'node:path';

const [attachmentPath, bundlePath, outputPath] = process.argv.slice(2);
if (!attachmentPath || !bundlePath || !outputPath) {
  throw new Error('Usage: node extract-data.mjs <attachment.html> <ninforge-bundle.js> <output.js>');
}

function balancedLiteral(source, marker) {
  const markerIndex = source.indexOf(marker);
  if (markerIndex < 0) throw new Error(`Marker not found: ${marker}`);
  const start = source.indexOf('{', markerIndex + marker.length);
  if (start < 0) throw new Error(`Opening brace not found for: ${marker}`);
  let depth = 0;
  let quote = '';
  let escaped = false;
  for (let i = start; i < source.length; i += 1) {
    const ch = source[i];
    if (quote) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === quote) quote = '';
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '`') {
      quote = ch;
      continue;
    }
    if (ch === '{') depth += 1;
    if (ch === '}') {
      depth -= 1;
      if (depth === 0) return source.slice(start, i + 1);
    }
  }
  throw new Error(`Unclosed literal for: ${marker}`);
}

const attachment = fs.readFileSync(attachmentPath, 'utf8');
const bundle = fs.readFileSync(bundlePath, 'utf8');
const evaluate = (literal) => Function(`"use strict"; return (${literal});`)();

const TREE = evaluate(balancedLiteral(attachment, 'const TREE ='));
const CLANS = evaluate(balancedLiteral(attachment, 'const CLANS ='));
const PT = evaluate(balancedLiteral(attachment, 'const PT ='));
const JUTSUS = evaluate(balancedLiteral(bundle, 'e8='));

const payload = {
  build: '6.0.6.1',
  tree: TREE,
  clans: CLANS,
  translations: PT,
  jutsus: JUTSUS,
  villages: {
    Leaf: ['Sasayaki', 'Muteki', 'Suwa', 'Ukiyo', 'Hayashi'],
    Sand: ['Sashiba', 'Ketsueki', 'Tendo', 'Toitsu', 'Jakusha'],
    Mist: ['Yagyu', 'Murasame', 'Hoshi', 'Kazuki', 'Sakame']
  },
  masteries: ['Medical', 'Weapon Master', 'Taijutsu', 'Fire', 'Wind', 'Lightning', 'Earth', 'Water'],
  formulas: {
    hpBase: 210,
    hpScale: 8,
    chakraBase: 25,
    chakraScale: 5,
    unarmedScale: 0.2,
    unarmedStat: 'agi',
    kunaiBase: 21,
    kunaiScale: 0.5,
    kunaiStat: 'str',
    shurikenBase: 21,
    shurikenScale: 0.5,
    shurikenStat: 'int',
    senbonBase: 21,
    senbonScale: 0.5,
    senbonStat: 'cha'
  }
};

fs.mkdirSync(path.dirname(outputPath), { recursive: true });
fs.writeFileSync(outputPath, `window.NIN_DATA = ${JSON.stringify(payload)};\n`);
console.log(JSON.stringify({
  paths: TREE.paths.length,
  talents: TREE.paths.reduce((sum, item) => sum + item.talents.length, 0),
  clans: CLANS.catalogClans.length,
  masteries: Object.keys(JUTSUS).length,
  outputPath
}, null, 2));
