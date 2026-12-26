'use strict';
// Ruan lexon automjetet dhe rezervimet ne databaze

class RezervimetRepository {
  constructor(db) {
    this.db = db;
  }

  //Automjetet 

  ruajAutomjetin(automjeti) {
    return this.db.shto('automjetet', automjeti);
  }

  gjejAutomjetin(id) {
    return this.db.gjejSipasId('automjetet', id);
  }

  gjejAutomjetinEPerdoruesit(perdoruesiId) {
    return this.gjejAutomjetetEPerdoruesit(perdoruesiId)[0] || null;
  }

  gjejAutomjetetEPerdoruesit(perdoruesiId) {
    return this.db.gjejTeGjitha('automjetet', function (a) {
      return a.perdoruesiId === Number(perdoruesiId);
    });
  }
    gjejAutomjetet() {
    return this.db.gjejTeGjitha('automjetet');
  }

  gjejAutomjetinSipasTarges(targa) {
    const lista = this.db.gjejTeGjitha('automjetet', function (a) {
      return a.targa === targa;
    });
    return lista[0] || null;
  }

  //rezervimet 

  ruajRezervimin(rezervimi) {
    return this.db.shto('rezervimet', rezervimi);
  }

  perditesoRezervimin(id, ndryshimet) {
    return this.db.perditeso('rezervimet', id, ndryshimet);
  }

  gjejRezervimin(id) {
    return this.db.gjejSipasId('rezervimet', id);
  }

  // filtri mund te kete perdoruesiId, vendiId dhe statusi (secili eshte opsional)
  gjejRezervimet(filtri) {
    const f = filtri || {};
    return this.db.gjejTeGjitha('rezervimet', function (r) {
      if (f.perdoruesiId !== undefined && r.perdoruesiId !== Number(f.perdoruesiId)) return false;
      if (f.vendiId !== undefined && r.vendiId !== Number(f.vendiId)) return false;
      if (f.automjetiId !== undefined && r.automjetiId !== Number(f.automjetiId)) return false;
      if (f.statusi !== undefined && r.statusi !== f.statusi) return false;
      if (f.kodi !== undefined && r.kodi !== f.kodi) return false;
      return true;
    });
  }
}

module.exports = RezervimetRepository;
