'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { sistemIRi } = require('./ndihmese');
const NgjarjetBus = require('../src/business/shared/NgjarjetBus');

test('Vendet: disponueshmëria fillestare sipas zonave dhe numriVendeve i zonës', () => {
  const s = sistemIRi();
  const [a, b] = s.vendetService.disponueshmeria();
  assert.deepStrictEqual([a.zona, a.gjithsej, a.teLira], ['A', 4, 4]);
  assert.deepStrictEqual([b.zona, b.gjithsej, b.teLira], ['B', 2, 2]);
  assert.strictEqual(s.db.gjejSipasId('zonat', s.demo.zonat[0].id).numriVendeve, 4);
});

test('Vendet: leximi i sensorit e zë dhe e liron vendin dhe publikon ngjarje (Observer)', () => {
  const s = sistemIRi();
  const ngjarjet = [];
  s.bus.abonohu(NgjarjetBus.NGJARJET.VENDI_U_ZU, (e) => ngjarjet.push(['zene', e.vendiId]));
  s.bus.abonohu(NgjarjetBus.NGJARJET.VENDI_U_LIRUA, (e) => ngjarjet.push(['lire', e.vendiId]));
  const vendi = s.vendetService.listoVendet()[0];
  assert.strictEqual(s.vendetService.regjistroLeximin(vendi.sensoriId, true).statusi, 'I_ZENE');
  s.vendetService.regjistroLeximin(vendi.sensoriId, true); // i perseritur: pa ngjarje
  assert.strictEqual(s.vendetService.regjistroLeximin(vendi.sensoriId, false).statusi, 'I_LIRE');
  assert.deepStrictEqual(ngjarjet, [['zene', vendi.id], ['lire', vendi.id]]);
});

test('Vendet: sensori me defekt e nxjerr vendin jashtë funksionit dhe refuzon leximet', () => {
  const s = sistemIRi();
  const vendi = s.vendetService.listoVendet()[0];
  assert.strictEqual(s.vendetService.raportoDefektin(vendi.sensoriId).statusi, 'JASHTE_FUNKSIONIT');
  assert.throws(() => s.vendetService.regjistroLeximin(vendi.sensoriId, true), /defekt/);
  assert.strictEqual(s.vendetService.gjejVendTeLire({ zonaId: vendi.zonaId }).id !== vendi.id, true);
  assert.strictEqual(s.vendetService.riparoSensorin(vendi.sensoriId).statusi, 'I_LIRE');
});

test('Vendet: numër i dyfishtë në zonë dhe tejkalimi i kapacitetit refuzohen', () => {
  const s = sistemIRi();
  const zonaA = s.demo.zonat[0].id;
  assert.throws(() => s.vendetService.krijoVendin({ zonaId: zonaA, numri: 'A1' }), /ekziston/);
  const p = s.vendetService.krijoParkingun({ emri: 'I vogël', adresa: 'Rr. X', kapaciteti: 1 });
  const z = s.vendetService.krijoZonen({ parkinguId: p.id, emri: 'Z' });
  s.vendetService.krijoVendin({ zonaId: z.id, numri: 'Z1' });
  assert.throws(() => s.vendetService.krijoVendin({ zonaId: z.id, numri: 'Z2' }), /kapacitetin/);
});

test('Vendet: paneli i adminit ndryshon, zë/liron dhe fshin vendin; vendi i zënë nuk fshihet', () => {
  const s = sistemIRi();
  const vendi = s.vendetService.listoVendet()[0];
  assert.strictEqual(s.vendetService.ndryshoVendin(vendi.id, { numri: 'A9', lloji: 'ELEKTRIK' }).numri, 'A9');
  assert.throws(() => s.vendetService.ndryshoVendin(vendi.id, { numri: 'A2' }), /ekziston/);

  assert.strictEqual(s.vendetService.vendosZenien(vendi.id, true).statusi, 'I_ZENE');
  assert.strictEqual(s.sesionetService.listoSesionet(s.admin).length, 1); // u hap qendrimi
  assert.throws(() => s.vendetService.fshiVendin(vendi.id), /nuk mund të fshihet/);
  assert.strictEqual(s.vendetService.vendosZenien(vendi.id, false).statusi, 'I_LIRE');

  const zona = s.db.gjejSipasId('zonat', vendi.zonaId);
  s.vendetService.fshiVendin(vendi.id);
  assert.strictEqual(s.db.gjejSipasId('vendet', vendi.id), null);
  assert.strictEqual(s.db.gjejSipasId('sensoret', vendi.sensoriId), null);
  assert.strictEqual(s.db.gjejSipasId('zonat', zona.id).numriVendeve, zona.numriVendeve - 1);
});

test('Vendet: disa parkingje me zona; parkingu fshihet vetëm kur s\'ka makina', () => {
  const s = sistemIRi();
  const parkingjet = s.vendetService.listoParkingjet();
  assert.ok(parkingjet.length >= 3);
  assert.ok(parkingjet[0].zonat.length >= 4);
  const dardania = parkingjet[1];
  assert.ok(s.vendetService.disponueshmeria(dardania.id).every((z) => z.parkinguId === dardania.id));

  const vendi = s.vendetService.listoVendet({ zonaId: dardania.zonat[0].id })[0];
  s.vendetService.vendosZenien(vendi.id, true);
  assert.throws(() => s.vendetService.fshiParkingun(dardania.id), /nuk mund të fshihet/);
  s.vendetService.vendosZenien(vendi.id, false);
  s.vendetService.fshiParkingun(dardania.id);
  assert.strictEqual(s.vendetService.listoParkingjet().length, parkingjet.length - 1);
  assert.strictEqual(s.vendetService.listoVendet({ zonaId: dardania.zonat[0].id }).length, 0);
});