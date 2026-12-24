'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { sistemIRi, shoferMeAutomjet } = require('./ndihmese');

const rezervo = (s, shoferi, extra = {}) => s.rezervimetService.krijoRezervimin(shoferi, {
  dataRezervimit: '2026-12-07', oraFillimit: '09:00', oraMbarimit: '11:00', zonaId: s.demo.zonat[0].id, ...extra,
});

test('Sesionet: Observer — mbërritja hap sesionin, largimi e mbyll dhe e përfundon rezervimin', () => {
  const s = sistemIRi();
  const shoferi = shoferMeAutomjet(s);
  const r = rezervo(s, shoferi);
  const sensoriId = s.vendetService.merrVendin(r.vendiId).sensoriId;

  s.ora.vendos('2026-12-07T09:05:00');
  s.vendetService.regjistroLeximin(sensoriId, true);
  const neperdorim = s.rezervimetService.merrRezervimin(shoferi, r.id);
  assert.strictEqual(neperdorim.statusi, 'NE_PERDORIM');
  const sesioni = s.sesionetService.merrSesionin(shoferi, neperdorim.sesioniId);
  assert.strictEqual(sesioni.gjendja, 'AKTIV');
  assert.strictEqual(sesioni.perdoruesiId, shoferi.id);

  s.ora.vendos('2026-12-07T10:40:00');
  s.vendetService.regjistroLeximin(sensoriId, false);
  assert.strictEqual(s.rezervimetService.merrRezervimin(shoferi, r.id).statusi, 'PERFUNDUAR');
  const mbyllur = s.sesionetService.merrSesionin(shoferi, sesioni.id);
  assert.strictEqual(mbyllur.gjendja, 'PERFUNDUAR');
  assert.strictEqual(new Date(mbyllur.dalja).getTime(), new Date('2026-12-07T10:40:00').getTime());
});

test('Sesionet: makinë pa rezervim hap sesion pa automjet (vetëm stafi e sheh)', () => {
  const s = sistemIRi();
  const vendi = s.vendetService.listoVendet()[0];
  s.vendetService.regjistroLeximin(vendi.sensoriId, true);
  const [sesioni] = s.sesionetService.listoSesionet(s.operator);
  assert.strictEqual(sesioni.automjetiId, null);
  assert.strictEqual(sesioni.rezervimiId, null);
  assert.throws(() => s.sesionetService.merrSesionin(shoferMeAutomjet(s), sesioni.id), /qasje/);
});

test('Sesionet: shoferi parkon vetë ("Parko tani") dhe largohet; s\'mund të parkojë dy herë', () => {
  const s = sistemIRi();
  const shoferi = shoferMeAutomjet(s);
  const tjetri = shoferMeAutomjet(s);
  const vendi = s.vendetService.listoVendet()[0];

  const sesioni = s.sesionetService.parkoTani(shoferi, vendi.id);
  assert.strictEqual(sesioni.gjendja, 'AKTIV');
  assert.strictEqual(sesioni.perdoruesiId, shoferi.id);
  assert.strictEqual(s.vendetService.merrVendin(vendi.id).statusi, 'I_ZENE');
  assert.throws(() => s.sesionetService.parkoTani(shoferi, s.vendetService.listoVendet()[1].id), /tashmë e parkuar/);
  assert.throws(() => s.sesionetService.parkoTani(tjetri, vendi.id), /nuk është i lirë/);
  assert.throws(() => s.sesionetService.largohu(tjetri, sesioni.id), /nuk është qëndrimi yt/);

  s.ora.vendos('2026-12-07T09:30:00');
  const mbyllur = s.sesionetService.largohu(shoferi, sesioni.id);
  assert.strictEqual(mbyllur.gjendja, 'PERFUNDUAR');
  assert.strictEqual(s.vendetService.merrVendin(vendi.id).statusi, 'I_LIRE');
});

test('Sesionet: shoferi parkon në vendin që e ka rezervuar vetë, por jo në atë të tjetrit', () => {
  const s = sistemIRi();
  const shoferi = shoferMeAutomjet(s);
  const tjetri = shoferMeAutomjet(s);
  const r = rezervo(s, shoferi);
  s.ora.vendos('2026-12-07T09:02:00');
  assert.throws(() => s.sesionetService.parkoTani(tjetri, r.vendiId), /rezervuar nga dikush tjetër/);
  const sesioni = s.sesionetService.parkoTani(shoferi, r.vendiId);
  assert.strictEqual(sesioni.rezervimiId, r.id);
  assert.strictEqual(s.rezervimetService.merrRezervimin(shoferi, r.id).statusi, 'NE_PERDORIM');
});

test('Sesionet: tjetri mund të parkojë para rezervimit, por vendi kthehet i rezervuar kur del', () => {
  const s = sistemIRi();
  const shoferi = shoferMeAutomjet(s);
  const tjetri = shoferMeAutomjet(s);
  const r = rezervo(s, shoferi); // 09:00-11:00, tani ora 08:00

  // shoferi tjeter e sheh qe vendi eshte i rezervuar me vone
  const lista = s.rezervimetService.rezervimetEVendit(tjetri, r.vendiId);
  assert.strictEqual(lista.length, 1);
  assert.strictEqual(lista[0].oraFillimit, '09:00');
  assert.strictEqual(lista[0].eshteImi, false);

  const sesioni = s.sesionetService.parkoTani(tjetri, r.vendiId);
  assert.strictEqual(sesioni.rezervimiId, null); // nuk lidhet me rezervimin e tjetrit
  s.ora.vendos('2026-12-07T08:40:00');
  s.sesionetService.largohu(tjetri, sesioni.id);
  assert.strictEqual(s.vendetService.merrVendin(r.vendiId).statusi, 'I_REZERVUAR');
  assert.strictEqual(s.rezervimetService.merrRezervimin(shoferi, r.id).statusi, 'AKTIV');
});

test('Sesionet: QR i rezervimit skanohet te sensori vetëm në vendin e vet', () => {
  const s = sistemIRi();
  const shoferi = shoferMeAutomjet(s);
  const r = rezervo(s, shoferi);
  assert.match(r.kodi, /^[A-Z0-9]{6}$/);
  const vendiTjeter = s.vendetService.gjejVendTeLire({});
  assert.throws(() => s.sesionetService.skanoQR(vendiTjeter.id, r.kodi), /nuk është për ty/);
  assert.throws(() => s.sesionetService.skanoQR(r.vendiId, 'XXXXXX'), /asnjë rezervimi/);

  s.ora.vendos('2026-12-07T09:01:00');
  s.sesionetService.skanoQR(r.vendiId, r.kodi.toLowerCase());
  assert.strictEqual(s.vendetService.merrVendin(r.vendiId).statusi, 'I_ZENE');
  assert.strictEqual(s.rezervimetService.merrRezervimin(shoferi, r.id).statusi, 'NE_PERDORIM');
  assert.strictEqual(s.sesionetService.listoSesionet(shoferi)[0].rezervimiId, r.id);
});
