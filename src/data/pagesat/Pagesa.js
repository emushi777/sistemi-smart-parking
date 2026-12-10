'use strict';
/**
 * Entiteti Pagesa (shuma, dataPageses, metoda, statusi) dhe makina e gjendjeve.
 *
 *   NE_PRITJE ──kryej()──▶ E_KRYER ──rimburso()──▶ E_RIMBURSUAR
 *       │──deshtoi()──▶ E_DESHTUAR ──riprovo()──▶ NE_PRITJE
 */
const { GabimGjendjeje } = require('../shared/gabimet');

const StatusiPageses = Object.freeze({
  NE_PRITJE: 'NE_PRITJE', E_KRYER: 'E_KRYER', E_DESHTUAR: 'E_DESHTUAR', E_RIMBURSUAR: 'E_RIMBURSUAR',
});

class Pagesa {
  constructor(te_dhenat) {
    Object.assign(this, {
      id: undefined, sesioniId: undefined, shuma: 0, metoda: undefined,
      dataPageses: null, statusi: StatusiPageses.NE_PRITJE, referenca: null, mesazhi: null,
    }, te_dhenat);
  }

  static ngaRreshti(r) { return r ? new Pagesa(r) : null; }

  neRreshte() { return { ...this }; }

  kryej(referenca, mesazhi, koha) {
    this._kerko([StatusiPageses.NE_PRITJE], 'kryhet');
    Object.assign(this, { statusi: StatusiPageses.E_KRYER, referenca, mesazhi, dataPageses: koha.toISOString() });
  }

  deshtoi(mesazhi) {
    this._kerko([StatusiPageses.NE_PRITJE], 'dështojë');
    Object.assign(this, { statusi: StatusiPageses.E_DESHTUAR, mesazhi });
  }

  riprovo(metoda, shuma) {
    this._kerko([StatusiPageses.E_DESHTUAR], 'riprovohet');
    Object.assign(this, { statusi: StatusiPageses.NE_PRITJE, metoda, shuma, mesazhi: null });
  }

  rimburso() {
    this._kerko([StatusiPageses.E_KRYER], 'rimbursohet');
    this.statusi = StatusiPageses.E_RIMBURSUAR;
  }

  _kerko(lejohen, folja) {
    if (!lejohen.includes(this.statusi)) {
      throw new GabimGjendjeje(`Pagesa ${this.id} nuk mund të ${folja} nga gjendja ${this.statusi}`);
    }
  }
}

module.exports = { Pagesa, StatusiPageses };
