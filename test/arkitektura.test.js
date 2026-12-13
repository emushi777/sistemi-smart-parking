'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const SRC = path.join(__dirname, '..', 'src');

const skedaret = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
  const plote = path.join(dir, e.name);
  if (e.isDirectory()) return skedaret(plote);
  return e.name.endsWith('.js') ? [plote] : [];
});

const shtresatEImportuara = (skedari) => [...fs.readFileSync(skedari, 'utf8').matchAll(/require\(['"](\.[^'"]+)['"]\)/g)]
  .map((m) => path.relative(SRC, path.resolve(path.dirname(skedari), m[1])).split(path.sep)[0]);

const NDALIMET = {
  data: ['business', 'presentation', 'startup'],
  business: ['presentation', 'data', 'startup'],
  presentation: ['data', 'startup'],
};

for (const [shtresa, ndaluar] of Object.entries(NDALIMET)) {
  test(`Arkitektura: shtresa ${shtresa} nuk varet nga ${ndaluar.join(', ')}`, () => {
    for (const skedari of skedaret(path.join(SRC, shtresa))) {
      const gabim = shtresatEImportuara(skedari).filter((s) => ndaluar.includes(s));
      assert.deepStrictEqual(gabim, [], `${path.relative(SRC, skedari)} importon ${gabim.join(', ')}`);
    }
  });
}

test('Arkitektura: paketat e biznesit varen në një drejtim (Pagesat → Sesionet → Rezervimet → Vendet)', () => {
  const importet = (paketa) => skedaret(path.join(SRC, 'business', paketa))
    .flatMap((f) => [...fs.readFileSync(f, 'utf8').matchAll(/require\(['"]\.\.\/(\w+)\//g)].map((m) => m[1]));
  assert.ok(!importet('vendet').some((m) => ['rezervimet', 'sesionet', 'pagesat'].includes(m)));
  assert.ok(!importet('rezervimet').some((m) => ['sesionet', 'pagesat'].includes(m)));
  assert.ok(!importet('sesionet').includes('pagesat'));
});