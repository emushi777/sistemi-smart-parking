'use strict';
const crypto = require('crypto');

const GJATESIA_HASHIT = 64;

class Fjalekalimi {
  static krijoHash(fjalekalimi) {
    const kripa = crypto.randomBytes(16).toString('hex');
    const hash = crypto.scryptSync(fjalekalimi, kripa, GJATESIA_HASHIT).toString('hex');
    return `scrypt$${kripa}$${hash}`;
  }

  static verifiko(fjalekalimi, hashRuajtur) {
    if (typeof fjalekalimi !== 'string' || typeof hashRuajtur !== 'string') return false;
    const [algoritmi, kripa, hashHex] = hashRuajtur.split('$');
    if (algoritmi !== 'scrypt' || !kripa || !/^[a-f\d]+$/i.test(hashHex || '') || hashHex.length !== GJATESIA_HASHIT * 2) {
      return false;
    }

    const pritur = Buffer.from(hashHex, 'hex');
    const llogaritur = crypto.scryptSync(fjalekalimi, kripa, GJATESIA_HASHIT);
    return crypto.timingSafeEqual(pritur, llogaritur);
  }
}

module.exports = Fjalekalimi;
