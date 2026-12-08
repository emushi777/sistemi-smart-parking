'use strict';
 // Vendi i parkimit dhe gjendja e tij. (a eshte i zene, i lire, jasht funksioni etj) 
 // edhe nese eshte najnjo i zene nuk munet me u rezervu edhe kthen gabim   

const { GabimGjendjeje } = require('../shared/gabimet');

const StatusiVendit = Object.freeze({
  I_LIRE: 'I_LIRE',
  I_REZERVUAR: 'I_REZERVUAR',
  I_ZENE: 'I_ZENE',
  JASHTE_FUNKSIONIT: 'JASHTE_FUNKSIONIT',
});

const LlojiVendit = Object.freeze({
  STANDARD: 'STANDARD',
  ELEKTRIK: 'ELEKTRIK',
  AFTESI_TE_KUFIZUARA: 'AFTESI_TE_KUFIZUARA',
});

const StatusiSensorit = Object.freeze({ AKTIV: 'AKTIV', DEFEKT: 'DEFEKT' });

class VendParkimi {
  constructor({ id, zonaId, numri, lloji = LlojiVendit.STANDARD, statusi = StatusiVendit.I_LIRE, sensoriId = null }) {
    Object.assign(this, { id, zonaId, numri, lloji, statusi, sensoriId });
  }

  static ngaRreshti(r) { return r ? new VendParkimi(r) : null; }

  neRreshte() {
    const { id, zonaId, numri, lloji, statusi, sensoriId } = this;
    return { id, zonaId, numri, lloji, statusi, sensoriId };
  }

  eshteILire() { return this.statusi === StatusiVendit.I_LIRE; }

  rezervo() { this._kalo([StatusiVendit.I_LIRE], StatusiVendit.I_REZERVUAR, 'rezervohet'); }

  liro() { this._kalo([StatusiVendit.I_REZERVUAR], StatusiVendit.I_LIRE, 'lirohet nga rezervimi'); }

  ze() { this._kalo([StatusiVendit.I_LIRE, StatusiVendit.I_REZERVUAR], StatusiVendit.I_ZENE, 'zihet'); }

  lirohet() { this._kalo([StatusiVendit.I_ZENE], StatusiVendit.I_LIRE, 'lirohet'); }

  nxirrJashteFunksionit() { this.statusi = StatusiVendit.JASHTE_FUNKSIONIT; }

  riktheFunksionin() { this._kalo([StatusiVendit.JASHTE_FUNKSIONIT], StatusiVendit.I_LIRE, 'riaktivizohet'); }

  _kalo(lejohenNga, ne, folja) {
    if (!lejohenNga.includes(this.statusi)) {
      throw new GabimGjendjeje(`Vendi ${this.numri} nuk mund të ${folja} nga gjendja ${this.statusi}`);
    }
    this.statusi = ne;
  }
}

module.exports = { VendParkimi, StatusiVendit, LlojiVendit, StatusiSensorit };