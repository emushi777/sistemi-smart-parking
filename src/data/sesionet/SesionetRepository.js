'use strict';
/**
 * Qasja në të dhënat e sesioneve të parkimit (hyrja, dalja, shuma).
 */
class SesionetRepository {
  constructor(db) { this.db = db; }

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

module.exports = SesionetRepository;
