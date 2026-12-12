'use strict';

const { trajto } = require('../middleware/gabimet');

class RezervimetController {
  constructor(rezervimetService) {
    this.service = rezervimetService;

    // automjeti i shoferit
    this.regjistroAutomjetin = trajto((req, res) => {
      const automjeti = this.service.regjistroAutomjetin(req.perdoruesi, req.body || {});
      res.status(201).json(automjeti);
    });

    this.merrAutomjetin = trajto((req) => {
      return this.service.merrAutomjetin(req.perdoruesi);
    });

    // rezervimet
    this.krijo = trajto((req, res) => {
      const rezervimi = this.service.krijoRezervimin(req.perdoruesi, req.body || {});
      res.status(201).json(rezervimi);
    });

    this.listo = trajto((req) => {
      const filtri = {};
      if (req.query.statusi) filtri.statusi = req.query.statusi;
      return this.service.listoRezervimet(req.perdoruesi, filtri);
    });

    this.merr = trajto((req) => {
      return this.service.merrRezervimin(req.perdoruesi, Number(req.params.id));
    });

    this.anulo = trajto((req) => {
      const arsyeja = (req.body || {}).arsyeja;
      return this.service.anuloRezervimin(req.perdoruesi, Number(req.params.id), arsyeja);
    });

    // shoferi njofton sa do te vonohet (kur ka kolona), p.sh. { "minuta": 30 }
    this.vonesa = trajto((req) => {
      const minuta = Number((req.body || {}).minuta);
      return this.service.njoftoVonesen(req.perdoruesi, Number(req.params.id), minuta);
    });

    // operatori i skadon rezervimet ku shoferi nuk erdhi ne kohe
    this.skado = trajto(() => {
      return { skaduan: this.service.skadoMosparaqitjet() };
    });
  }
}

module.exports = RezervimetController;