'use strict';
class NgjarjetBus {
  constructor() { this.degjuesit = new Map(); }

  // Regjistron nje funksion qe reagon kur ndodh nje ngjarje
  abonohu(lloji, degjuesi) {
    if (typeof degjuesi !== 'function') throw new TypeError('degjuesi duhet të jetë funksion');
    if (!this.degjuesit.has(lloji)) this.degjuesit.set(lloji, []);
    this.degjuesit.get(lloji).push(degjuesi);
    return () => this.cabonohu(lloji, degjuesi);
  }

  // Largon funksionin qe te mos reagoje me ndaj ngjarjes
  cabonohu(lloji, degjuesi) {
    this.degjuesit.set(lloji, (this.degjuesit.get(lloji) || []).filter((d) => d !== degjuesi));
  }

  // Njofton te gjitha funksionet e regjistruara kur ndodh nje ngjarje
  publiko(lloji, te_dhenat) {
    (this.degjuesit.get(lloji) || []).forEach((d) => d(te_dhenat));
  }
}

//// Percakton ngjarjet qe mund te ndodhin ne nje vend parkimi
NgjarjetBus.NGJARJET = Object.freeze({
  VENDI_U_ZU: 'vendi.u_zu',
  VENDI_U_LIRUA: 'vendi.u_lirua',
  VENDI_JASHTE_FUNKSIONIT: 'vendi.jashte_funksionit',
});

module.exports = NgjarjetBus;
