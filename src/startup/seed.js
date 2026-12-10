'use strict';
/** Startup — të dhëna demonstruese: një parking, dy zona, gjashtë vende, tarifa dhe një operator. */
module.exports = function mbushMeTeDhena({ authService, vendetService, pagesatService }) {
  const parkingu = vendetService.krijoParkingun({
    emri: 'Parkingu Qendror', adresa: 'Rr. Ferid Curri', lagjja: 'Qendra', kapaciteti: 50, orari: '06:00-24:00',
  });
  const zonaA = vendetService.krijoZonen({ parkinguId: parkingu.id, emri: 'A', kati: 0 });
  const zonaB = vendetService.krijoZonen({ parkinguId: parkingu.id, emri: 'B', kati: -1 });
  ['A1', 'A2', 'A3'].forEach((numri) => vendetService.krijoVendin({ zonaId: zonaA.id, numri }));
  vendetService.krijoVendin({ zonaId: zonaA.id, numri: 'A4', lloji: 'ELEKTRIK' });
  ['B1', 'B2'].forEach((numri) => vendetService.krijoVendin({ zonaId: zonaB.id, numri }));

  pagesatService.vendosTarifen(parkingu.id, { emertimi: 'Standarde', cmimiPerOre: 1, cmimiDitor: 8, cmimiMujor: 120 });

  try {
    authService.krijoStafin({ emri: 'Operator', mbiemri: 'Demo', email: 'operator@smartparking.local', fjalekalimi: 'Operator123' }, 'OPERATOR');
  } catch (e) { /* ekziston */ }

  return { parkingu, zonat: [zonaA, zonaB] };
};
