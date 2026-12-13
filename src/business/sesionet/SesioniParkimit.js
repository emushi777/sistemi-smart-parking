'use strict';
/**
 * Entiteti SesioniParkimit (hyrja, dalja, shumaTotale): qëndrimi real i një automjeti në vend.
 * Gjendja nxirret nga atributet e modelit konceptual:
 *   AKTIV      — dalja == null
 *   PERFUNDUAR — dalja != null dhe shumaTotale == null (pret pagesën)
 *   I_PAGUAR   — shumaTotale != null
 */
const { GabimGjendjeje } = require('../shared/gabimet');

const GjendjaSesionit = Object.freeze({ AKTIV: 'AKTIV', PERFUNDUAR: 'PERFUNDUAR', I_PAGUAR: 'I_PAGUAR' });

class SesioniParkimit {
  constructor(te_dhenat) {
    Object.assign(this, {
      id: undefined, vendiId: undefined, automjetiId: null, rezervimiId: null,
      hyrja: undefined, dalja: null, shumaTotale: null, tarifaId: null,
    }, te_dhenat);
  }

  static ngaRreshti(r) { return r ? new SesioniParkimit(r) : null; }

  neRreshte() { return { ...this }; }

  gjendja() {
    if (this.dalja === null) return GjendjaSesionit.AKTIV;
    return this.shumaTotale === null ? GjendjaSesionit.PERFUNDUAR : GjendjaSesionit.I_PAGUAR;
  }

  minutat() {
    if (this.dalja === null) throw new GabimGjendjeje(`Sesioni ${this.id} është ende aktiv`);
    return Math.max(1, Math.ceil((new Date(this.dalja) - new Date(this.hyrja)) / 60000));
  }

  mbyll(koha) {
    if (this.dalja !== null) throw new GabimGjendjeje(`Sesioni ${this.id} është mbyllur tashmë`);
    this.dalja = koha.toISOString();
  }

  regjistroPagesen(tarifaId, shuma) {
    if (this.gjendja() !== GjendjaSesionit.PERFUNDUAR) {
      throw new GabimGjendjeje(`Sesioni ${this.id} nuk pret pagesë (gjendja: ${this.gjendja()})`);
    }
    this.tarifaId = tarifaId;
    this.shumaTotale = shuma;
  }
}

module.exports = { SesioniParkimit, GjendjaSesionit };
