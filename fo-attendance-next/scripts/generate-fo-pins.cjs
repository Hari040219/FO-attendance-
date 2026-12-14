const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(
  path.resolve(process.cwd(), 'lib/fo-names.js'),
  'utf8'
);
const names = [...source.matchAll(/'([^']*)'/g)]
  .map((match) => match[1])
  .filter((name) => name !== 'Name' && name !== '0');

const rows = [
  ['Name', 'PIN'],
  ...names.map((name, index) => [
    name,
    `FOE${String(index + 1).padStart(3, '0')}`,
  ]),
];

const escapeCsv = (value) => `"${String(value).replaceAll('"', '""')}"`;
const csv = rows.map((row) => row.map(escapeCsv).join(',')).join('\n');
const output = path.resolve(process.cwd(), 'fo-pins.csv');

fs.writeFileSync(output, `\ufeff${csv}\n`, 'utf8');
console.log(`Generated ${names.length} PINs in fo-pins.csv (${rows[1][1]}-${rows.at(-1)[1]}).`);
