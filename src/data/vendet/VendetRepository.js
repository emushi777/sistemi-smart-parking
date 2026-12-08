'use strict';
// moduli vendet dhe sensoret, qasja ne te dhena per parkinga zona vende senzore

class VendetRepository {
  constructor(db) { this.db = db; }

  // Parkingu
  ruajParkingun(p) { return this.db.shto('parkingjet', p); }
  gjejParkingun(id) { return this.db.gjejSipasId('parkingjet', id); }

  // Zona
  ruajZonen(z) { return this.db.shto('zonat', z); }
  perditesoZonen(id, ndr) { return this.db.perditeso('zonat', id, ndr); }
  gjejZonen(id) { return this.db.gjejSipasId('zonat', id); }
  gjejZonat(parkinguId) {
    return this.db.gjejTeGjitha('zonat', (z) => parkinguId === undefined || z.parkinguId === Number(parkinguId));
  }

  // VendParkimi
  ruajVendin(v) { return this.db.shto('vendet', v); }
  perditesoVendin(id, ndr) { return this.db.perditeso('vendet', id, ndr); }
  gjejVendin(id) { return this.db.gjejSipasId('vendet', id); }
  gjejVendet(filtri = {}) {
    return this.db.gjejTeGjitha('vendet', (v) =>
      (filtri.zonaId === undefined || v.zonaId === Number(filtri.zonaId)) &&
      (filtri.statusi === undefined || v.statusi === filtri.statusi) &&
      (filtri.lloji === undefined || v.lloji === filtri.lloji));
  }

  // Sensori
  ruajSensorin(s) { return this.db.shto('sensoret', s); }
  perditesoSensorin(id, ndr) { return this.db.perditeso('sensoret', id, ndr); }
  gjejSensorin(id) { return this.db.gjejSipasId('sensoret', id); }
}

module.exports = VendetRepository;