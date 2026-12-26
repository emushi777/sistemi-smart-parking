'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { sistemIRi } = require('./ndihmese');
const TokenService = require('../src/business/autentifikimi/TokenService');

test('Autentifikimi: regjistrimi ruan hash, jo fjalëkalimin, dhe nuk e kthen atë', () => {
  const s = sistemIRi();
  const p = s.authService.regjistrohu({ emri: 'Ema', mbiemri: 'Limani', email: 'Ema@Test.com', fjalekalimi: 'Fjalekalim1' });
  assert.strictEqual(p.roli, 'SHOFER');
  assert.strictEqual(p.email, 'ema@test.com'); // email-i ruhet me shkronja te vogla
  assert.strictEqual(p.fjalekalimi, undefined);
  const ruajtur = s.db.gjejSipasId('perdoruesit', p.id).fjalekalimi;
  assert.notStrictEqual(ruajtur, 'Fjalekalim1');
  assert.match(ruajtur, /^[0-9a-f]{32}:[0-9a-f]{128}$/);
});

test('Autentifikimi: kyçja e saktë jep token; i gabuari refuzohet me të njëjtin mesazh', () => {
  const s = sistemIRi();
  s.authService.regjistrohu({ emri: 'Ema', mbiemri: 'Limani', email: 'Ema@Test.com', fjalekalimi: 'Fjalekalim1' });
  const { token, perdoruesi } = s.authService.kycu({ email: 'Ema@Test.com', fjalekalimi: 'Fjalekalim1' });
  assert.strictEqual(s.authService.verifikoToken(token).id, perdoruesi.id);
  assert.throws(() => s.authService.kycu({ email: 'ema@test.com', fjalekalimi: 'gabim12345' }), /Email ose fjalëkalim i gabuar/);
  assert.throws(() => s.authService.kycu({ email: 'nuk@ekziston.com', fjalekalimi: 'Fjalekalim1' }), /Email ose fjalëkalim i gabuar/);
});

test('Autentifikimi: validimet e regjistrimit', () => {
  const s = sistemIRi();
  const baza = { emri: 'A', mbiemri: 'B', email: 'a@b.com', fjalekalimi: 'Fjalekalim1' };
  assert.throws(() => s.authService.regjistrohu({ ...baza, fjalekalimi: 'shkurt' }), /8 karaktere/);
  assert.throws(() => s.authService.regjistrohu({ ...baza, email: 'jo-email' }), /Email i pavlefshëm/);
  s.authService.regjistrohu(baza);
  assert.throws(() => s.authService.regjistrohu(baza), /i regjistruar/);
});

test('Autentifikimi: token i ndryshuar ose i skaduar refuzohet', () => {
  let tani = new Date('2026-12-07T08:00:00');
  const ts = new TokenService('sekret-per-testet-1234567890', 60, () => tani);
  const token = ts.krijo({ id: 1, roli: 'SHOFER' });
  assert.strictEqual(ts.verifiko(token).id, 1);
  const [payload, nenshkrimi] = token.split('.');
  const iNdryshuar = `${Buffer.from(JSON.stringify({ id: 1, roli: 'ADMIN', skadon: 9e15 })).toString('base64url')}.${nenshkrimi}`;
  assert.throws(() => ts.verifiko(iNdryshuar), /pavlefshëm/);
  assert.throws(() => ts.verifiko(`${payload}.x`), /pavlefshëm/);
  tani = new Date('2026-12-07T09:01:00');
  assert.throws(() => ts.verifiko(token), /skaduar/);
});

test('Autentifikimi: admini e sheh listën e përdoruesve pa fjalëkalime', () => {
  const s = sistemIRi();
  const lista = s.authService.listoPerdoruesit();
  assert.ok(lista.length >= 2);
  assert.ok(lista.every((p) => p.fjalekalimi === undefined));
});

test('Autentifikimi: roli i vjetër OPERATOR migrohet në SHOFER dhe tokeni përdor rolin e ri', () => {
  const s = sistemIRi();
  const legacy = s.db.shto('perdoruesit', {
    emri: 'Arber', mbiemri: 'Test', email: 'legacy@test.com', fjalekalimi: 'hash', roli: 'OPERATOR',
  });
  const token = s.authService.tokenService.krijo({ id: legacy.id, roli: 'OPERATOR' });

  assert.strictEqual(s.authService.migroRolinOperatorNeShofer(), 1);
  assert.strictEqual(s.authService.verifikoToken(token).roli, 'SHOFER');
  assert.throws(() => s.authService.krijoStafin({
    emri: 'Staf', mbiemri: 'Test', email: 'staf@test.com', fjalekalimi: 'Fjalekalim1',
  }, 'OPERATOR'), /ADMIN/);
});
