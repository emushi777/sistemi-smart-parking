'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { sistemIRi, shoferMeAutomjet } = require('./ndihmese');
const { TarifaOrare, TarifaDitore, TarifaMujore, zgjidhStrategjine } = require('../src/business/pagesat/StrategjiteTarifes');
const { ProcesoriPagesesFactory, ProcesoriKartele, ProcesoriCash } = require('../src/business/pagesat/ProcesoriPagesesFactory');

const TARIFA = { cmimiPerOre: 1, cmimiDitor: 8, cmimiMujor: 120 };

/** Shoferi rezervon, mbërrin në `hyrja` dhe largohet në `dalja`; kthen { shoferi, sesioniId }. */
function qendrim(s, hyrja, dalja) {
  const shoferi = shoferMeAutomjet(s);
  const r = s.rezervimetService.krijoRezervimin(shoferi, {
    dataRezervimit: '2026-12-07', oraFillimit: '09:00', oraMbarimit: '12:00', zonaId: s.demo.zonat[0].id,
  });
  const sensoriId = s.vendetService.merrVendin(r.vendiId).sensoriId;
  s.ora.vendos(hyrja); s.vendetService.regjistroLeximin(sensoriId, true);
  s.ora.vendos(dalja); s.vendetService.regjistroLeximin(sensoriId, false);
  return { shoferi, sesioniId: s.rezervimetService.merrRezervimin(shoferi, r.id).sesioniId };
}

test('Pagesat: Strategy — orare (me kufi ditor), ditore (me kufi mujor), mujore', () => {
  assert.strictEqual(new TarifaOrare(TARIFA).llogarit(95).shuma, 2);
  assert.strictEqual(new TarifaOrare(TARIFA).llogarit(20 * 60).shuma, 8);
  assert.strictEqual(new TarifaDitore(TARIFA).llogarit(3 * 1440).shuma, 24);
  assert.strictEqual(new TarifaDitore(TARIFA).llogarit(29 * 1440).shuma, 120);
  assert.strictEqual(new TarifaMujore(TARIFA).llogarit(45 * 1440).shuma, 240);
  assert.ok(zgjidhStrategjine(60, TARIFA) instanceof TarifaOrare);
  assert.ok(zgjidhStrategjine(2 * 1440, TARIFA) instanceof TarifaDitore);
  assert.ok(zgjidhStrategjine(31 * 1440, TARIFA) instanceof TarifaMujore);
});

test('Pagesat: Factory — krijon procesorin sipas metodës', () => {
  assert.ok(ProcesoriPagesesFactory.krijo('KARTELE') instanceof ProcesoriKartele);
  assert.ok(ProcesoriPagesesFactory.krijo('CASH') instanceof ProcesoriCash);
  assert.throws(() => ProcesoriPagesesFactory.krijo('BITCOIN'), /panjohur/);
});

test('Pagesat: qëndrim 1h35 = 2 €, pagesa me kartelë e shënon sesionin të paguar', () => {
  const s = sistemIRi();
  const { shoferi, sesioniId } = qendrim(s, '2026-12-07T09:05:00', '2026-12-07T10:40:00');
  assert.strictEqual(s.pagesatService.llogaritShumen(shoferi, sesioniId).shuma, 2);
  const p = s.pagesatService.paguaj(shoferi, sesioniId, 'KARTELE', { katerShifratEFundit: '4242' });
  assert.strictEqual(p.statusi, 'E_KRYER');
  const sesioni = s.sesionetService.merrSesionin(shoferi, sesioniId);
  assert.deepStrictEqual([sesioni.gjendja, sesioni.shumaTotale], ['I_PAGUAR', 2]);
  assert.throws(() => s.pagesatService.paguaj(shoferi, sesioniId, 'KARTELE', { katerShifratEFundit: '4242' }), /nuk pret pagesë|gjendja/);
});

test('Pagesat: kartela e refuzuar → E_DESHTUAR; Cash mbetet në pritje për konfirmim', () => {
  const s = sistemIRi();
  const { shoferi, sesioniId } = qendrim(s, '2026-12-07T09:00:00', '2026-12-07T11:00:00');
  const deshtuar = s.pagesatService.paguaj(shoferi, sesioniId, 'KARTELE', { katerShifratEFundit: '0000' });
  assert.strictEqual(deshtuar.statusi, 'E_DESHTUAR');
  assert.strictEqual(s.sesionetService.merrSesionin(shoferi, sesioniId).gjendja, 'PERFUNDUAR');
  const kryer = s.pagesatService.paguaj(shoferi, sesioniId, 'CASH');
  assert.strictEqual(kryer.statusi, 'E_KRYER');
  assert.strictEqual(kryer.id, deshtuar.id);
  assert.strictEqual(s.pagesatService.listoPagesat().length, 1);
});

test('Pagesat: të dhëna të gabuara të metodës nuk e bllokojnë pagesën; sesioni aktiv s\'paguhet', () => {
  const s = sistemIRi();
  const { shoferi, sesioniId } = qendrim(s, '2026-12-07T09:00:00', '2026-12-07T09:30:00');
  assert.throws(() => s.pagesatService.paguaj(shoferi, sesioniId, 'MOBILE', {}), /telefonit/);
  assert.strictEqual(s.pagesatService.paguaj(shoferi, sesioniId, 'MOBILE', { telefoni: '+38344123456' }).statusi, 'E_KRYER');

  const vendi = s.vendetService.gjejVendTeLire({});
  s.vendetService.regjistroLeximin(vendi.sensoriId, true);
  const aktiv = s.sesionetService.listoSesionet(s.admin).find((x) => x.gjendja === 'AKTIV');
  assert.throws(() => s.pagesatService.llogaritShumen(s.admin, aktiv.id), /AKTIV/);
});

test('Pagesat: shoferi tjetër nuk mund të paguajë/shohë sesionin; rimbursimi', () => {
  const s = sistemIRi();
  const { shoferi, sesioniId } = qendrim(s, '2026-12-07T09:00:00', '2026-12-07T10:00:00');
  assert.throws(() => s.pagesatService.llogaritShumen(shoferMeAutomjet(s), sesioniId), /qasje/);
  const p = s.pagesatService.paguaj(shoferi, sesioniId, 'KARTELE', { katerShifratEFundit: '4242' });
  assert.strictEqual(s.pagesatService.rimburso(p.id).statusi, 'E_RIMBURSUAR');
  assert.throws(() => s.pagesatService.vendosTarifen(s.demo.parkingu.id, { emertimi: 'X', cmimiPerOre: 10, cmimiDitor: 5, cmimiMujor: 100 }), /≤/);
});

test('Pagesat: parapagimi lidhet me rezervimin dhe tarife mosparaqitjeje aplikohet nje here', () => {
  const s = sistemIRi();
  const shoferi = shoferMeAutomjet(s);
  const r = s.rezervimetService.krijoRezervimin(shoferi, {
    dataRezervimit: '2026-12-07', oraFillimit: '09:00', oraMbarimit: '10:00', zonaId: s.demo.zonat[0].id,
  });
  const pagesa = s.pagesatService.paguajRezervimin(shoferi, r.id, 'KARTELE', { katerShifratEFundit: '4242' });
  assert.strictEqual(pagesa.statusi, 'E_KRYER');
  assert.strictEqual(pagesa.rezervimiId, r.id);
  s.ora.vendos('2026-12-07T09:16:00');
  const skaduara = s.rezervimetService.skadoMosparaqitjet();
  assert.strictEqual(skaduara.length, 1);
  const pagesaPasSkadimit = s.db.gjejTeGjitha('pagesat').find((p) => p.rezervimiId === r.id);
  assert.strictEqual(pagesaPasSkadimit.tarifaMosparaqitjes, 1);
  assert.strictEqual(s.rezervimetService.skadoMosparaqitjet().length, 0);
});

test('Pagesat: parapagimi cash shihet nga shoferi dhe kryhet menjehere', () => {
  const s = sistemIRi();
  const shoferi = shoferMeAutomjet(s);
  const r = s.rezervimetService.krijoRezervimin(shoferi, {
    dataRezervimit: '2026-12-07', oraFillimit: '09:00', oraMbarimit: '10:00', zonaId: s.demo.zonat[0].id,
  });
  const pagesa = s.pagesatService.paguajRezervimin(shoferi, r.id, 'CASH');
  assert.strictEqual(pagesa.statusi, 'E_KRYER');
  assert.strictEqual(s.pagesatService.listoPagesatPer(shoferi).some((p) => p.id === pagesa.id), true);
});

test('Pagesat: parapagimi i rezervimit lidhet me qendrimin pa krijuar pagese te dyte', () => {
  const s = sistemIRi();
  const shoferi = shoferMeAutomjet(s);
  const r = s.rezervimetService.krijoRezervimin(shoferi, {
    dataRezervimit: '2026-12-07', oraFillimit: '09:00', oraMbarimit: '10:00', zonaId: s.demo.zonat[0].id,
  });
  const parapagimi = s.pagesatService.paguajRezervimin(shoferi, r.id, 'KARTELE', { katerShifratEFundit: '4242' });
  const sensoriId = s.vendetService.merrVendin(r.vendiId).sensoriId;
  s.ora.vendos('2026-12-07T09:00:00'); s.vendetService.regjistroLeximin(sensoriId, true);
  s.ora.vendos('2026-12-07T10:00:00'); s.vendetService.regjistroLeximin(sensoriId, false);
  const sesioniId = s.rezervimetService.merrRezervimin(shoferi, r.id).sesioniId;
  const sesioni = s.sesionetService.merrSesionin(shoferi, sesioniId);
  assert.strictEqual(s.pagesatService.llogaritShumen(shoferi, sesioni.id).shuma, 0);
  const pagesa = s.pagesatService.paguaj(shoferi, sesioni.id, 'KARTELE', { katerShifratEFundit: '4242' });
  assert.strictEqual(pagesa.id, parapagimi.id);
  assert.strictEqual(s.db.gjejTeGjitha('pagesat').length, 1);
});

test('Pagesat: qendrimi i papaguar ruan shumen ne pritje dhe nuk krijon pagese automatikisht', () => {
  const s = sistemIRi();
  const { shoferi, sesioniId } = qendrim(s, '2026-12-07T09:00:00', '2026-12-07T09:30:00');
  const llogaritja = s.pagesatService.llogaritShumen(shoferi, sesioniId);
  assert.ok(llogaritja.shuma > 0);
  assert.strictEqual(s.pagesatService.listoPagesatPer(shoferi).length, 0);
});

test('Pagesat: refuzon shume me te ulet, me te larte dhe manipulim te API-se', () => {
  const s = sistemIRi();
  const { shoferi, sesioniId } = qendrim(s, '2026-12-07T09:00:00', '2026-12-07T10:00:00');
  assert.throws(() => s.pagesatService.paguaj(shoferi, sesioniId, 'CASH', { shumaEDhene: 0.99 }), /saktësisht/);
  assert.throws(() => s.pagesatService.paguaj(shoferi, sesioniId, 'CASH', { shumaEDhene: 1.01 }), /saktësisht/);
  assert.throws(() => s.pagesatService.paguaj(shoferi, sesioniId, 'KARTELE', { shuma: 99, katerShifratEFundit: '4242' }), /saktësisht/);
});

test('Pagesat: Cash ruhet me shumen fikse dhe kryhet menjehere', () => {
  const s = sistemIRi();
  const { shoferi, sesioniId } = qendrim(s, '2026-12-07T09:00:00', '2026-12-07T10:00:00');
  const pagesa = s.pagesatService.paguaj(shoferi, sesioniId, 'CASH');
  assert.strictEqual(pagesa.statusi, 'E_KRYER');
  assert.strictEqual(pagesa.shuma, 1);
});
