'use strict';
/**
 * Shtresa e biznesit — AUTENTIFIKIMI
 * Token i nënshkruar me HMAC-SHA256 (formë e thjeshtë e JWT, pa librari të jashtme):
 *   base64url(payload) + "." + base64url(HMAC(sekreti, payload))
 * Payload: { id, roli, skadon } — skadon në milisekonda.
 */
const crypto = require('crypto');
const { GabimAutentifikimi } = require('../shared/gabimet');

const b64 = (buf) => Buffer.from(buf).toString('base64url');

class TokenService {
  constructor(sekreti, kohezgjatjaMinuta = 120, now = () => new Date()) {
    if (!sekreti || sekreti.length < 16) throw new Error('Sekreti i token-it duhet të ketë së paku 16 karaktere');
    this.sekreti = sekreti;
    this.kohezgjatjaMs = kohezgjatjaMinuta * 60000;
    this.now = now;
  }

  krijo({ id, roli }) {
    const payload = b64(JSON.stringify({ id, roli, skadon: this.now().getTime() + this.kohezgjatjaMs }));
    return `${payload}.${this._nenshkruaj(payload)}`;
  }

  /** Kthen payload-in nëse token-i është i vlefshëm; përndryshe hedh GabimAutentifikimi. */
  verifiko(token) {
    const [payload, nenshkrimi] = String(token || '').split('.');
    if (!payload || !nenshkrimi) throw new GabimAutentifikimi('Token i pavlefshëm');
    const pritur = Buffer.from(this._nenshkruaj(payload));
    const marre = Buffer.from(nenshkrimi);
    if (pritur.length !== marre.length || !crypto.timingSafeEqual(pritur, marre)) {
      throw new GabimAutentifikimi('Token i pavlefshëm');
    }
    const te_dhenat = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (te_dhenat.skadon < this.now().getTime()) throw new GabimAutentifikimi('Token ka skaduar; kyçu përsëri');
    return te_dhenat;
  }

  _nenshkruaj(payload) {
    return crypto.createHmac('sha256', this.sekreti).update(payload).digest('base64url');
  }
}

module.exports = TokenService;
