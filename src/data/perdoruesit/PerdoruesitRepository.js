'use strict';
/**
 * Shtresa e të dhënave — AUTENTIFIKIMI
 * Ruajtja e përdoruesve. Fjalekalimi ruhet vetem si hash (e krijon shtresa e biznesit).
 */
class PerdoruesitRepository {
  constructor(db) { this.db = db; }

  ruaj(perdoruesi) { return this.db.shto('perdoruesit', perdoruesi); }
  perditeso(id, ndryshimet) { return this.db.perditeso('perdoruesit', id, ndryshimet); }
  gjejSipasId(id) { return this.db.gjejSipasId('perdoruesit', id); }
  gjejTeGjithe() { return this.db.gjejTeGjitha('perdoruesit'); }
  gjejSipasEmailit(email) {
    const e = String(email).toLowerCase();
    return this.db.gjejTeGjitha('perdoruesit', (p) => p.email === e)[0] || null;
  }
}

module.exports = PerdoruesitRepository;
