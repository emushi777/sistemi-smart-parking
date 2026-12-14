'use strict';
/**
 * Shtresa e biznesit — AUTENTIFIKIMI
 * Krijimi dhe verifikimi i hash-it të fjalëkalimit me scrypt (modul i brendshëm i Node.js).
 * Fjalëkalimi nuk ruhet kurrë si tekst: ruhet "kripa:hash".
 */
const crypto = require('crypto');

const GJATESIA_HASH = 64;

function krijoHash(fjalekalimi) {
  const kripa = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(fjalekalimi, kripa, GJATESIA_HASH).toString('hex');
  return `${kripa}:${hash}`;
}

function verifiko(fjalekalimi, ruajtur) {
  const [kripa, hash] = String(ruajtur || '').split(':');
  if (!kripa || !hash) return false;
  const llogaritur = crypto.scryptSync(fjalekalimi, kripa, GJATESIA_HASH);
  const pritur = Buffer.from(hash, 'hex');
  return pritur.length === llogaritur.length && crypto.timingSafeEqual(pritur, llogaritur);
}

module.exports = { krijoHash, verifiko };
