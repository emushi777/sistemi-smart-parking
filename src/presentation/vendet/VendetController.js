'use strict';
//  vetem lexon te dhenat nga kerkesa dhe kthen pergjigjen.
const { trajto } = require('../middleware/gabimet');

class VendetController {
  constructor(vendetService) {
    this.service = vendetService;

    // krijimi (vetem admini) - kthen 201 "u krijua"
    this.krijoParkingun = trajto((req, res) => {
      const parkingu = this.service.krijoParkingun(req.body || {});
      res.status(201).json(parkingu);
    });

    this.krijoZonen = trajto((req, res) => {
      const zona = this.service.krijoZonen(req.body || {});
      res.status(201).json(zona);
    });

    this.krijoVendin = trajto((req, res) => {
      const vendi = this.service.krijoVendin(req.body || {});
      res.status(201).json(vendi);
    });

    // leximi i vendeve
    this.listoVendet = trajto((req) => {
      return this.service.listoVendet(VendetController.filtri(req.query));
    });

    this.merrVendin = trajto((req) => {
      return this.service.merrVendin(Number(req.params.id));
    });

    this.disponueshmeria = trajto(() => {
      return this.service.disponueshmeria();
    });

    // sensoret
    this.regjistroLeximin = trajto((req) => {
      const iZene = (req.body || {}).iZene;
      return this.service.regjistroLeximin(Number(req.params.id), iZene);
    });

    this.raportoDefektin = trajto((req) => {
      return this.service.raportoDefektin(Number(req.params.id));
    });

    this.riparoSensorin = trajto((req) => {
      return this.service.riparoSensorin(Number(req.params.id));
    });
  }

  // merr filtrat nga adresa
  static filtri(query) {
    const filtri = {};
    if (!query) return filtri;
    if (query.zonaId) filtri.zonaId = Number(query.zonaId);
    if (query.statusi) filtri.statusi = query.statusi;
    if (query.lloji) filtri.lloji = query.lloji;
    return filtri;
  }
}

module.exports = VendetController;