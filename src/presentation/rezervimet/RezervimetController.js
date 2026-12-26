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
    this.listoAutomjetetPer = trajto((req) => this.service.listoAutomjetetPer(req.perdoruesi));

    // rezervimet
    this.krijo = trajto((req, res) => {
      const rezervimi = this.service.krijoRezervimin(req.perdoruesi, req.body || {});
      res.status(201).json(rezervimi);
    });
    this.cmimi = trajto((req) => this.service.cmimiRezervimi(req.perdoruesi, req.body || {}));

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

    // shoferi njofton sa do te vonohet 
    this.vonesa = trajto((req) => {
      const minuta = Number((req.body || {}).minuta);
      return this.service.njoftoVonesen(req.perdoruesi, Number(req.params.id), minuta);
    });

    // rezervimet e nje vendi kur e ka rezervuar dikush per paralajmerimin "mos u vono"
    this.rezervimetEVendit = trajto((req) => {
      return this.service.rezervimetEVendit(req.perdoruesi, Number(req.params.id));
    });

    // per stafin: te gjitha makinat
    this.automjetet = trajto(() => {
      return this.service.listoAutomjetet();
    });

    // admini i skadon rezervimet ku shoferi nuk erdhi ne kohe
    this.skado = trajto(() => {
      return { skaduan: this.service.skadoMosparaqitjet() };
    });
  }
}

module.exports = RezervimetController;
