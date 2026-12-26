'use strict';
//Qasja në të dhënat e tarifave dhe pagesave
class PagesatRepository {
  constructor(db) { this.db = db; }

  // Tarifa (një për parking)
  ruajTarifen(t) { return this.db.shto('tarifat', t); }
  perditesoTarifen(id, ndr) { return this.db.perditeso('tarifat', id, ndr); }
  gjejTarifen(id) { return this.db.gjejSipasId('tarifat', id); }
  gjejTarifenEParkingut(parkinguId) {
    return this.db.gjejTeGjitha('tarifat', (t) => t.parkinguId === Number(parkinguId))[0] || null;
  }

  // Pagesa (më së shumti një për sesion)
  ruajPagesen(p) { return this.db.shto('pagesat', p); }
  perditesoPagesen(id, ndr) { return this.db.perditeso('pagesat', id, ndr); }
  gjejPagesen(id) { return this.db.gjejSipasId('pagesat', id); }
  gjejPagesenESesionit(sesioniId) {
    return this.db.gjejTeGjitha('pagesat', (p) => p.sesioniId === Number(sesioniId))[0] || null;
  }
  gjejPagesenERezervimit(rezervimiId) {
    return this.db.gjejTeGjitha('pagesat', (p) => p.rezervimiId === Number(rezervimiId) && p.lloji === 'REZERVIM')[0] || null;
  }
  gjejPagesenEMosparaqitjes(rezervimiId) {
    return this.db.gjejTeGjitha('pagesat', (p) => p.rezervimiId === Number(rezervimiId) && p.lloji === 'MOSPARAQITJE')[0] || null;
  }
  gjejPagesat(filtri = {}) {
    return this.db.gjejTeGjitha('pagesat', (p) => filtri.statusi === undefined || p.statusi === filtri.statusi);
  }
}

module.exports = PagesatRepository;
