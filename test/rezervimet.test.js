'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { sistemIRi, shoferMeAutomjet } = require('./ndihmese');

const rezervo = (s, shoferi, extra = {}) => s.rezervimetService.krijoRezervimin(shoferi, {
  dataRezervimit: '2026-12-07', oraFillimit: '09:00', oraMbarimit: '11:00', zonaId: s.demo.zonat[0].id, ...extra,
});

test('Rezervimet: krijimi e rezervon vendin te moduli Vendet', () => {
  const s = sistemIRi();
  const r = rezervo(s, shoferMeAutomjet(s));
  assert.strictEqual(r.statusi, 'AKTIV');
  assert.strictEqual(s.vendetService.merrVendin(r.vendiId).statusi, 'I_REZERVUAR');
});

test('Rezervimet: cmimi i munguar rikuperohet nga tarifa dhe pagesa Cash perdor cmimin autoritativ', () => {
  const s = sistemIRi();
  const shoferi = shoferMeAutomjet(s);
  const r = s.rezervimetService.krijoRezervimin(shoferi, {
    dataRezervimit: '2026-12-07', oraFillimit: '09:00', oraMbarimit: '14:00', zonaId: s.demo.zonat[0].id,
  });
  s.db.perditeso('rezervimet', r.id, { cmimi: null });
  const iRikuperuar = s.rezervimetService.merrRezervimin(shoferi, r.id);
  assert.strictEqual(iRikuperuar.cmimi, 5);
  const pagesa = s.pagesatService.paguajRezervimin(shoferi, r.id, 'CASH');
  assert.strictEqual(pagesa.statusi, 'E_KRYER');
  assert.strictEqual(pagesa.shuma, 5);
  assert.strictEqual(s.db.gjejTeGjitha('pagesat').filter((p) => p.rezervimiId === r.id).length, 1);
});

test('Rezervimet: pa automjet të regjistruar nuk lejohet rezervimi; disa automjete për përdorues', () => {
  const s = sistemIRi();
  const p = s.authService.regjistrohu({ emri: 'Pa', mbiemri: 'Makine', email: 'pa@test.com', fjalekalimi: 'Fjalekalim1' });
  assert.throws(() => rezervo(s, p), /automjet/);
  s.rezervimetService.regjistroAutomjetin(p, { targa: '02-222-BB' });
  const iDyti = s.rezervimetService.regjistroAutomjetin(p, { targa: '02-333-BB' });
  assert.strictEqual(iDyti.perdoruesiId, p.id);
  assert.strictEqual(s.rezervimetService.listoAutomjetetPer(p).length, 2);
  assert.throws(() => s.rezervimetService.regjistroAutomjetin(p, { targa: '02-222-BB' }), /Automjeti/);
});

test('Rezervimet: anulimi e liron vendin; shoferi tjetër nuk mund ta anulojë', () => {
  const s = sistemIRi();
  const pronari = shoferMeAutomjet(s);
  const r = rezervo(s, pronari);
  assert.throws(() => s.rezervimetService.anuloRezervimin(shoferMeAutomjet(s), r.id), /qasje/);
  assert.strictEqual(s.rezervimetService.anuloRezervimin(pronari, r.id).statusi, 'ANULUAR');
  assert.strictEqual(s.vendetService.merrVendin(r.vendiId).statusi, 'I_LIRE');
});

test('Rezervimet: mosparaqitja pas 15 minutave → SKADUAR dhe vendi lirohet', () => {
  const s = sistemIRi();
  const r = rezervo(s, shoferMeAutomjet(s));
  s.ora.vendos('2026-12-07T09:14:00');
  assert.strictEqual(s.rezervimetService.skadoMosparaqitjet().length, 0);
  s.ora.vendos('2026-12-07T09:16:00');
  assert.strictEqual(s.rezervimetService.skadoMosparaqitjet()[0].statusi, 'SKADUAR');
  assert.strictEqual(s.vendetService.merrVendin(r.vendiId).statusi, 'I_LIRE');
});

test('Rezervimet: vendi del jashtë funksionit → rezervimi kalon në vend tjetër', () => {
  const s = sistemIRi();
  const r = rezervo(s, shoferMeAutomjet(s));
  s.vendetService.raportoDefektin(s.vendetService.merrVendin(r.vendiId).sensoriId);
  const zhvendosur = s.db.gjejSipasId('rezervimet', r.id);
  assert.strictEqual(zhvendosur.statusi, 'AKTIV');
  assert.notStrictEqual(zhvendosur.vendiId, r.vendiId);
  assert.strictEqual(s.vendetService.merrVendin(zhvendosur.vendiId).statusi, 'I_REZERVUAR');
});

test('Rezervimet: validimet (ora, mbivendosja, e kaluara, mungesa e vendeve)', () => {
  const s = sistemIRi();
  const shoferi = shoferMeAutomjet(s);
  const rezervimi = rezervo(s, shoferi);
  assert.throws(() => rezervo(s, shoferi, { oraFillimit: '12:00', oraMbarimit: '11:00' }), /pas orës së fillimit/);
  assert.throws(() => rezervo(s, shoferi, { oraFillimit: '10:00', oraMbarimit: '12:00' }), /tashmë/);
  const vendTjeter = s.vendetService.gjejVendTeLire({ zonaId: s.demo.zonat[0].id });
  assert.notStrictEqual(vendTjeter.id, rezervimi.vendiId);
  assert.throws(() => rezervo(s, shoferi, { vendiId: vendTjeter.id }), /tashmë rezervimin/);
  assert.throws(() => rezervo(s, shoferi, { dataRezervimit: '2026-12-06' }), /kaluarën/);
  assert.throws(() => rezervo(s, shoferi, { oraFillimit: '9:00' }), /OO:MM/);

  const zonaB = s.demo.zonat[1].id;
  [1, 2].forEach(() => rezervo(s, shoferMeAutomjet(s), { zonaId: zonaB }));
  assert.throws(() => rezervo(s, shoferMeAutomjet(s), { zonaId: zonaB }), /Nuk ka vend/);
});

test('Rezervimet: shoferi njofton vonesë (kolona) deri në 2 orë dhe rezervimi nuk skadon', () => {
  const s = sistemIRi();
  const shoferi = shoferMeAutomjet(s);
  const r = rezervo(s, shoferi); // 09:00–11:00

  // vonesa 30 min: skadon vetem pas 09:00 + 15 + 30 = 09:45
  assert.strictEqual(s.rezervimetService.njoftoVonesen(shoferi, r.id, 30).minutaVonese, 30);
  s.ora.vendos('2026-12-07T09:40:00');
  assert.strictEqual(s.rezervimetService.skadoMosparaqitjet().length, 0);

  // shoferi e ndryshon vonesen ne 60 min: tash skadon pas 10:15
  s.rezervimetService.njoftoVonesen(shoferi, r.id, 60);
  s.ora.vendos('2026-12-07T10:10:00');
  assert.strictEqual(s.rezervimetService.skadoMosparaqitjet().length, 0);
  s.ora.vendos('2026-12-07T10:16:00');
  assert.strictEqual(s.rezervimetService.skadoMosparaqitjet()[0].statusi, 'SKADUAR');
  assert.throws(() => s.rezervimetService.njoftoVonesen(shoferi, r.id, 90), /skaduar/);
});

test('Rezervimet: vonesa max 2 orë, jo pas mbarimit, vetëm nga shoferi i vet', () => {
  const s = sistemIRi();
  const shoferi = shoferMeAutomjet(s);
  const r = rezervo(s, shoferi, { oraMbarimit: '12:00' }); // 09:00–12:00
  assert.throws(() => s.rezervimetService.njoftoVonesen(shoferi, r.id, 121), /0 deri në 120/);
  assert.throws(() => s.rezervimetService.njoftoVonesen(shoferMeAutomjet(s), r.id, 30), /Vetëm shoferi/);
  assert.strictEqual(s.rezervimetService.njoftoVonesen(shoferi, r.id, 120).minutaVonese, 120);

  const iShkurter = rezervo(s, shoferMeAutomjet(s), { oraFillimit: '09:00', oraMbarimit: '10:00' });
  const pronari = { id: iShkurter.perdoruesiId, roli: 'SHOFER' };
  assert.throws(() => s.rezervimetService.njoftoVonesen(pronari, iShkurter.id, 60), /pasi të mbarojë/);
});

test('Rezervimet: i njëjti vend rezervohet për dy kohë të ndryshme, por jo për kohë që përputhen', () => {
  const s = sistemIRi();
  const shoferi = shoferMeAutomjet(s);
  const tjetri = shoferMeAutomjet(s);
  const r1 = s.rezervimetService.krijoRezervimin(shoferi, { dataRezervimit: '2026-12-07', oraFillimit: '09:00', oraMbarimit: '10:00' });
  assert.throws(() => s.rezervimetService.krijoRezervimin(tjetri, {
    dataRezervimit: '2026-12-07', oraFillimit: '09:30', oraMbarimit: '11:00', vendiId: r1.vendiId,
  }), /rezervuar nga 09:00 deri 10:00/);
  const r2 = s.rezervimetService.krijoRezervimin(tjetri, {
    dataRezervimit: '2026-12-07', oraFillimit: '10:00', oraMbarimit: '12:00', vendiId: r1.vendiId,
  });
  assert.strictEqual(r2.vendiId, r1.vendiId);

  // kur anulohet i pari vendi mbetet i rezervuar per te dytin
  s.rezervimetService.anuloRezervimin(shoferi, r1.id);
  assert.strictEqual(s.vendetService.merrVendin(r1.vendiId).statusi, 'I_REZERVUAR');
  s.rezervimetService.anuloRezervimin(tjetri, r2.id);
  assert.strictEqual(s.vendetService.merrVendin(r1.vendiId).statusi, 'I_LIRE');
});

test('Rezervimet: automjeti i zgjedhur lidhet me rezervimin dhe automjeti i huaj refuzohet', () => {
  const s = sistemIRi();
  const shoferi = shoferMeAutomjet(s);
  const iDyti = s.rezervimetService.regjistroAutomjetin(shoferi, { targa: '09-909-ZZ' });
  const r = rezervo(s, shoferi, { automjetiId: iDyti.id });
  assert.strictEqual(r.automjetiId, iDyti.id);
  assert.throws(() => rezervo(s, shoferi, { automjetiId: 9999 }), /llogaris/);
});

test('Rezervimet: e njejta llogari nuk mund te mbivendose dy automjete', () => {
  const s = sistemIRi();
  const shoferi = shoferMeAutomjet(s);
  const iDyti = s.rezervimetService.regjistroAutomjetin(shoferi, { targa: '08-808-YY' });
  rezervo(s, shoferi, { automjetiId: iDyti.id, vendiId: s.demo.parkingu ? undefined : undefined });
  assert.throws(() => rezervo(s, shoferi, { automjetiId: s.rezervimetService.listoAutomjetetPer(shoferi)[0].id }), /tashm/);
});
