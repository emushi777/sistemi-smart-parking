'use strict';
/**
 * PagesatService kërkon "procesorin për metodën X" pa ditur cila klasë konkrete krijohet.
 * Procesorët janë simulime; në sistem real lidhen me bankën ose operatorin mobil.
 */
const { GabimValidimi } = require('../shared/gabimet');

const MetodaPageses = Object.freeze({ KARTELE: 'KARTELE', CASH: 'CASH', MOBILE: 'MOBILE' });

class ProcesoriPageses {
  /** @returns {{ sukses: boolean, referenca: string|null, mesazhi: string }} */
  proceso(/* shuma, detajet */) { throw new Error('proceso() duhet implementuar'); }
}

class ProcesoriKartele extends ProcesoriPageses {
  proceso(shuma, detajet = {}) {
    if (!/^\d{4}$/.test(detajet.katerShifratEFundit || '')) {
      throw new GabimValidimi('Për kartelë kërkohen 4 shifrat e fundit (katerShifratEFundit)');
    }
    // Simulim: kartela që mbaron me 0000 refuzohet nga banka.
    if (detajet.katerShifratEFundit === '0000') return { sukses: false, referenca: null, mesazhi: 'Kartela u refuzua nga banka' };
    return { sukses: true, referenca: `KRT-${Date.now()}-${detajet.katerShifratEFundit}`, mesazhi: `U paguan ${shuma} € me kartelë` };
  }
}

class ProcesoriCash extends ProcesoriPageses {
  proceso(shuma, detajet = {}) {
    const dhene = Number(detajet.shumaEDhene);
    if (Number.isNaN(dhene)) throw new GabimValidimi('Për pagesë cash kërkohet shumaEDhene');
    if (dhene < shuma) return { sukses: false, referenca: null, mesazhi: `Shuma e dhënë (${dhene} €) nuk mjafton` };
    return { sukses: true, referenca: `CASH-${Date.now()}`, mesazhi: `Kusuri: ${Math.round((dhene - shuma) * 100) / 100} €` };
  }
}

class ProcesoriMobile extends ProcesoriPageses {
  proceso(shuma, detajet = {}) {
    if (!/^\+?\d{8,15}$/.test(detajet.telefoni || '')) throw new GabimValidimi('Për pagesë mobile kërkohet numri i telefonit');
    return { sukses: true, referenca: `MOB-${Date.now()}`, mesazhi: `U paguan ${shuma} € me telefon` };
  }
}

class ProcesoriPagesesFactory {
  static krijo(metoda) {
    switch (metoda) {
      case MetodaPageses.KARTELE: return new ProcesoriKartele();
      case MetodaPageses.CASH: return new ProcesoriCash();
      case MetodaPageses.MOBILE: return new ProcesoriMobile();
      default: throw new GabimValidimi(`Metodë pagese e panjohur: ${metoda}`);
    }
  }
}

module.exports = {
  ProcesoriPagesesFactory, ProcesoriPageses, MetodaPageses, ProcesoriKartele, ProcesoriCash, ProcesoriMobile,
};
