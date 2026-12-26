'use strict';
// te dhenat si shembull pese parkingje ne kater lagje te Prishtines me disa zona tarifat dhe nje shofer demo

const PARKINGJET = [
  {
    emri: 'Parkingu Qendror', adresa: 'Rr. Ferid Curri', lagjja: 'Qendra', kapaciteti: 50, orari: '06:00-24:00',
    zonat: [
      { emri: 'A', kati: 0, vendet: ['A1', 'A2', 'A3', 'A4'], elektrik: ['A4'] },
      { emri: 'B', kati: -1, vendet: ['B1', 'B2'] },
      { emri: 'C', kati: -1, vendet: ['C1', 'C2', 'C3', 'C4'] },
      { emri: 'D', kati: -2, vendet: ['D1', 'D2', 'D3'] },
    ],
  },
  {
    emri: 'Parkingu Dardania', adresa: 'Rr. Bill Clinton', lagjja: 'Dardania', kapaciteti: 40, orari: '00:00-24:00',
    zonat: [
      { emri: 'A', kati: 0, vendet: ['A1', 'A2', 'A3', 'A4'], elektrik: ['A4'] },
      { emri: 'B', kati: 0, vendet: ['B1', 'B2', 'B3', 'B4'] },
    ],
  },
  {
    emri: 'Parkingu i Spitalit', adresa: 'Rr. Spitalit', lagjja: 'Lagjja e Spitalit', kapaciteti: 40, orari: '00:00-24:00',
    zonat: [
      { emri: 'A', kati: 0, vendet: ['A1', 'A2', 'A3'], aftesi: ['A1', 'A2'] },
      { emri: 'B', kati: 0, vendet: ['B1', 'B2', 'B3'] },
      { emri: 'C', kati: 1, vendet: ['C1', 'C2', 'C3'] },
    ],
  },
  {
    emri: 'Parkingu Ulpiana', adresa: 'Rr. Garibaldi', lagjja: 'Ulpiana', kapaciteti: 30, orari: '06:00-23:00',
    zonat: [
      { emri: 'A', kati: 0, vendet: ['A1', 'A2', 'A3', 'A4', 'A5'] },
      { emri: 'B', kati: 0, vendet: ['B1', 'B2', 'B3'], elektrik: ['B3'] },
    ],
  },
  {
    emri: 'Parkingu Sheshi Skënderbeu', adresa: 'Sheshi Skënderbeu', lagjja: 'Qendra', kapaciteti: 20, orari: '06:00-24:00',
    zonat: [
      { emri: 'A', kati: -1, vendet: ['A1', 'A2', 'A3', 'A4'] },
    ],
  },
];

function mbushMeTeDhena(sherbimet) {
  const vendetService = sherbimet.vendetService;
  const krijuar = [];
  const zonatEPare = [];

  for (const p of PARKINGJET) {
    const parkingu = vendetService.krijoParkingun(p);
    for (const z of p.zonat) {
      const zona = vendetService.krijoZonen({ parkinguId: parkingu.id, emri: z.emri, kati: z.kati });
      if (krijuar.length === 0) zonatEPare.push(zona);
      for (const numri of z.vendet) {
        let lloji = 'STANDARD';
        if ((z.elektrik || []).includes(numri)) lloji = 'ELEKTRIK';
        if ((z.aftesi || []).includes(numri)) lloji = 'AFTESI_TE_KUFIZUARA';
        vendetService.krijoVendin({ zonaId: zona.id, numri: numri, lloji: lloji });
      }
    }
    sherbimet.pagesatService.vendosTarifen(parkingu.id, { emertimi: 'Standarde', cmimiPerOre: 1, cmimiDitor: 8, cmimiMujor: 120 });
    krijuar.push(parkingu);
  }

  if (!sherbimet.authService.listoPerdoruesit().some((p) => p.email === 'shofer@smartparking.local')) {
    sherbimet.authService.regjistrohu({
      emri: 'Shofer', mbiemri: 'Demo', email: 'shofer@smartparking.local', fjalekalimi: 'Shofer123',
    });
  }

  // testet perdorin parkingun e pare dhe zonat A e B te tij
  return { parkingu: krijuar[0], zonat: zonatEPare, parkingjet: krijuar };
}

module.exports = mbushMeTeDhena;