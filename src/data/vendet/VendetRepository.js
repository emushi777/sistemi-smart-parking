'use strict';
// Ruan dhe lexon parkingjet zonat vendet dhe sensoret ne databaze

class VendetRepository {
  constructor(db) {
    this.db = db;
  }

  //  Parkingjet 

  ruajParkingun(parkingu) {
    return this.db.shto('parkingjet', parkingu);
  }

  gjejParkingun(id) {
    return this.db.gjejSipasId('parkingjet', id);
  }

  gjejParkingjet() {
    return this.db.gjejTeGjitha('parkingjet');
  }

  fshiParkingun(id) {
    return this.db.fshi('parkingjet', id);
  }

  //  Zonat 

  ruajZonen(zona) {
    return this.db.shto('zonat', zona);
  }

  perditesoZonen(id, ndryshimet) {
    return this.db.perditeso('zonat', id, ndryshimet);
  }

  gjejZonen(id) {
    return this.db.gjejSipasId('zonat', id);
  }

  // pa parkinguId i kthen te gjitha zonat
  gjejZonat(parkinguId) {
    return this.db.gjejTeGjitha('zonat', function (z) {
      return parkinguId === undefined || z.parkinguId === Number(parkinguId);
    });
  }

  fshiZonen(id) {
    return this.db.fshi('zonat', id);
  }

  //  Vendet 

  ruajVendin(vendi) {
    return this.db.shto('vendet', vendi);
  }

  perditesoVendin(id, ndryshimet) {
    return this.db.perditeso('vendet', id, ndryshimet);
  }

  gjejVendin(id) {
    return this.db.gjejSipasId('vendet', id);
  }

  // filtri mund te kete zonaId statusi dhe lloji ( opsionale)
  gjejVendet(filtri) {
    const f = filtri || {};
    return this.db.gjejTeGjitha('vendet', function (v) {
      if (f.zonaId !== undefined && v.zonaId !== Number(f.zonaId)) return false;
      if (f.statusi !== undefined && v.statusi !== f.statusi) return false;
      if (f.lloji !== undefined && v.lloji !== f.lloji) return false;
      return true;
    });
  }

  fshiVendin(id) {
    return this.db.fshi('vendet', id);
  }

  //  Sensoret 

  ruajSensorin(sensori) {
    return this.db.shto('sensoret', sensori);
  }

  perditesoSensorin(id, ndryshimet) {
    return this.db.perditeso('sensoret', id, ndryshimet);
  }

  gjejSensorin(id) {
    return this.db.gjejSipasId('sensoret', id);
  }

  fshiSensorin(id) {
    return this.db.fshi('sensoret', id);
  }
}

module.exports = VendetRepository;