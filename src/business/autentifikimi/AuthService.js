'use strict';
/**
 * Shtresa e biznesit — AUTENTIFIKIMI
 * Regjistrimi, kyçja dhe verifikimi i përdoruesit (klasa Perdoruesi e modelit konceptual).
 *
 * Shërbimet e ofruara: regjistrohu, krijoStafin, kycu, verifikoToken, merrPerdoruesin.
 * Shërbimet e kërkuara: PerdoruesitRepository (shtresa e të dhënave), TokenService, Fjalekalimi.
 */
const Fjalekalimi = require('./Fjalekalimi');
const {
  GabimValidimi, GabimAutentifikimi, GabimGjendjeje, GabimNukUGjet,
} = require('../shared/gabimet');

const Roli = Object.freeze({ SHOFER: 'SHOFER', ADMIN: 'ADMIN' });

/** Heq fjalëkalimin para se përdoruesi të dalë nga ky modul. */
const pastro = (p) => {
  if (!p) return null;
  const { fjalekalimi, ...pa } = p; // eslint-disable-line no-unused-vars
  return pa;
};

class AuthService {
  constructor(perdoruesitRepository, tokenService) {
    this.repo = perdoruesitRepository;
    this.tokenService = tokenService;
  }

  /**
   * Para: emri, mbiemri, email i vlefshëm, fjalëkalim ≥ 8 karaktere; email-i nuk ekziston.
   * Pas: ekziston përdorues me roli = SHOFER dhe fjalëkalim të ruajtur si hash.
   */
  regjistrohu(te_dhenat) { return this._krijo(te_dhenat, Roli.SHOFER); }

  /** Vetëm ADMIN mund të krijojë llogari ADMIN. */
  krijoStafin(te_dhenat, roli) {
    if (roli !== Roli.ADMIN) throw new GabimValidimi('Roli i stafit duhet të jetë ADMIN');
    return this._krijo(te_dhenat, roli);
  }

  migroRolinOperatorNeShofer() {
    const perdoruesit = this.repo.gjejTeGjithe();
    let teMigruar = 0;
    for (const perdoruesi of perdoruesit) {
      if (perdoruesi.roli !== 'OPERATOR') continue;
      const ndryshimet = { roli: Roli.SHOFER };
      if (perdoruesi.email === 'operator@smartparking.local') {
        const shoferiDemo = this.repo.gjejSipasEmailit('shofer@smartparking.local');
        if (!shoferiDemo || shoferiDemo.id === perdoruesi.id) {
          ndryshimet.email = 'shofer@smartparking.local';
          if (perdoruesi.emri === 'Operator') ndryshimet.emri = 'Shofer';
        }
      }
      this.repo.perditeso(perdoruesi.id, ndryshimet);
      teMigruar++;
    }
    return teMigruar;
  }

  /**
   * Para: email dhe fjalëkalimi jo bosh.
   * Pas: nëse përputhen, kthehet { token, perdoruesi }; përndryshe GabimAutentifikimi
   *      (i njëjti mesazh për email ose fjalëkalim të gabuar, që të mos zbulohet cili ekziston).
   */
  kycu({ email, fjalekalimi }) {
    if (!email || !fjalekalimi) throw new GabimValidimi('Email-i dhe fjalëkalimi janë të detyrueshëm');
    const p = this.repo.gjejSipasEmailit(email);
    if (!p || !Fjalekalimi.verifiko(fjalekalimi, p.fjalekalimi)) {
      throw new GabimAutentifikimi('Email ose fjalëkalim i gabuar');
    }
    return { token: this.tokenService.krijo({ id: p.id, roli: p.roli }), perdoruesi: pastro(p) };
  }

  /** Kthen përdoruesin e token-it (pa fjalëkalim). Hedh GabimAutentifikimi nëse token-i s'vlen. */
  verifikoToken(token) {
    const { id } = this.tokenService.verifiko(token);
    const p = this.repo.gjejSipasId(id);
    if (!p) throw new GabimAutentifikimi('Përdoruesi i token-it nuk ekziston më');
    return pastro(p);
  }

  // lista e te gjithe perdoruesve per faqen e adminit (pa fjalekalime)
  listoPerdoruesit() {
    return this.repo.gjejTeGjithe().map(pastro);
  }

  merrPerdoruesin(id) {
    const p = this.repo.gjejSipasId(id);
    if (!p) throw new GabimNukUGjet(`Përdoruesi ${id} nuk ekziston`);
    return pastro(p);
  }

  _krijo({ emri, mbiemri, email, telefoni = null, fjalekalimi }, roli) {
    if (!emri || !mbiemri) throw new GabimValidimi('Emri dhe mbiemri janë të detyrueshëm');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email || '')) throw new GabimValidimi('Email i pavlefshëm');
    if (typeof fjalekalimi !== 'string' || fjalekalimi.length < 8) {
      throw new GabimValidimi('Fjalëkalimi duhet të ketë së paku 8 karaktere');
    }
    if (this.repo.gjejSipasEmailit(email)) throw new GabimGjendjeje('Ky email është i regjistruar');
    return pastro(this.repo.ruaj({
      emri, mbiemri, email: email.toLowerCase(), telefoni,
      fjalekalimi: Fjalekalimi.krijoHash(fjalekalimi), roli,
    }));
  }
}

module.exports = { AuthService, Roli };
