'use strict';
const Databaza = require('../src/data/Databaza');
const { konfiguro } = require('../src/startup/Konfiguruesi');
const mbushMeTeDhena = require('../src/startup/seed');

/** Sistem i ri me orë të kontrollueshme (koha lokale). */
function sistemIRi(fillimi = '2026-12-07T08:00:00') {
  Databaza.rivendosPerTeste();
  let tani = new Date(fillimi);
  const ora = {
    now: () => new Date(tani),
    vendos: (lokale) => { tani = new Date(lokale); },
  };
  const s = konfiguro({ sekretiToken: 'sekret-per-testet-1234567890', now: ora.now });
  const demo = mbushMeTeDhena(s);
  const admin = s.authService.krijoStafin({ emri: 'Ada', mbiemri: 'Admin', email: 'ada@test.com', fjalekalimi: 'Admin12345' }, 'ADMIN');
  const operator = s.authService.kycu({ email: 'operator@smartparking.local', fjalekalimi: 'Operator123' }).perdoruesi;
  return { ...s, ora, demo, admin, operator };
}

let numeruesi = 0;
/** Regjistron një shofer me automjet. */
function shoferMeAutomjet(s, targa) {
  numeruesi += 1;
  const shoferi = s.authService.regjistrohu({
    emri: 'Era', mbiemri: `Test${numeruesi}`, email: `era${numeruesi}@test.com`, fjalekalimi: 'Fjalekalim1',
  });
  s.rezervimetService.regjistroAutomjetin(shoferi, { targa: targa || `01-${100 + numeruesi}-AA`, marka: 'VW', modeli: 'Golf' });
  return shoferi;
}

module.exports = { sistemIRi, shoferMeAutomjet };
