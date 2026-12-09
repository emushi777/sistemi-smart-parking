'use strict';
// * Qasja në të dhënat e automjeteve, rezervimeve dhe sesioneve të parkimit
class RezervimetRepository {
  constructor(db) { this.db = db; }

  // Automjeti
  ruajAutomjetin(a) { return this.db.shto('automjetet', a); }
  gjejAutomjetin(id) { return this.db.gjejSipasId('automjetet', id); }
  gjejAutomjetinEPerdoruesit(perdoruesiId) {
    return this.db.gjejTeGjitha('automjetet', (a) => a.perdoruesiId === Number(perdoruesiId))[0] || null;
  }
  gjejAutomjetinSipasTarges(targa) {
    return this.db.gjejTeGjitha('automjetet', (a) => a.targa === targa)[0] || null;
  }

  // Rezervimi
  ruajRezervimin(r) { return this.db.shto('rezervimet', r); }
  perditesoRezervimin(id, ndr) { return this.db.perditeso('rezervimet', id, ndr); }
  gjejRezervimin(id) { return this.db.gjejSipasId('rezervimet', id); }
  gjejRezervimet(filtri = {}) {
    return this.db.gjejTeGjitha('rezervimet', (r) =>
      (filtri.perdoruesiId === undefined || r.perdoruesiId === Number(filtri.perdoruesiId)) &&
      (filtri.vendiId === undefined || r.vendiId === Number(filtri.vendiId)) &&
      (filtri.statusi === undefined || r.statusi === filtri.statusi));
  }

  // SesioniParkimit
  ruajSesionin(s) { return this.db.shto('sesionet', s); }
  perditesoSesionin(id, ndr) { return this.db.perditeso('sesionet', id, ndr); }
  gjejSesionin(id) { return this.db.gjejSipasId('sesionet', id); }
  gjejSesionet(filtri = {}) {
    return this.db.gjejTeGjitha('sesionet', (s) =>
      (filtri.vendiId === undefined || s.vendiId === Number(filtri.vendiId)) &&
      (filtri.automjetiId === undefined || s.automjetiId === Number(filtri.automjetiId)) &&
      (filtri.hapur === undefined || (s.dalja === null) === filtri.hapur));
  }
}

module.exports = RezervimetRepository;
