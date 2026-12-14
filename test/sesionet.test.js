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
