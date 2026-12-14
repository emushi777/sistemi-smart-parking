'use strict';
//  vetem lexon te dhenat nga kerkesa dhe kthen pergjigjen
const { trajto } = require('../middleware/gabimet');

class VendetController {
  constructor(vendetService) {
    this.service = vendetService;

    //  parkingjet 

    this.listoParkingjet = trajto(() => {
      return this.service.listoParkingjet();
    });

    this.krijoParkingun = trajto((req, res) => {
      const parkingu = this.service.krijoParkingun(req.body || {});
      res.status(201).json(parkingu);
    });

    this.fshiParkingun = trajto((req) => {
      return this.service.fshiParkingun(Number(req.params.id));
    });

    //  zonat dhe vendet 

    this.krijoZonen = trajto((req, res) => {
      const zona = this.service.krijoZonen(req.body || {});
      res.status(201).json(zona);
    });

    this.krijoVendin = trajto((req, res) => {
      const vendi = this.service.krijoVendin(req.body || {});
      res.status(201).json(vendi);
    });

    this.ndryshoVendin = trajto((req) => {
      return this.service.ndryshoVendin(Number(req.params.id), req.body || {});
    });

    this.fshiVendin = trajto((req) => {
      return this.service.fshiVendin(Number(req.params.id));
    });

    // stafi e shenon vendin te zene ose te lire
    this.vendosZenien = trajto((req) => {
      const iZene = (req.body || {}).iZene;
      return this.service.vendosZenien(Number(req.params.id), iZene);
    });

    //  leximi 

    this.listoVendet = trajto((req) => {
      return this.service.listoVendet(VendetController.filtri(req.query));
    });

    this.merrVendin = trajto((req) => {
      return this.service.merrVendin(Number(req.params.id));
    });

    this.disponueshmeria = trajto((req) => {
      const parkinguId = req.query && req.query.parkinguId ? Number(req.query.parkinguId) : undefined;
      return this.service.disponueshmeria(parkinguId);
    });

    //  sensoret 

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