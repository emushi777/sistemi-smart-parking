'use strict';
/**
 * Kthen kerkesat HTTP ne thirrje te PagesatService
 */
const { trajto } = require('../middleware/gabimet');

class PagesatController {
  constructor(pagesatService) {
    this.service = pagesatService;
    this.vendosTarifen = trajto((req) => this.service.vendosTarifen(Number(req.params.parkinguId), req.body || {}));
    this.merrTarifen = trajto((req) => this.service.merrTarifen(Number(req.params.parkinguId)));
    this.llogarit = trajto((req) => this.service.llogaritShumen(req.perdoruesi, Number(req.params.sesioniId)));
    this.paguaj = trajto((req, res) => {
      const { sesioniId, metoda, ...detajet } = req.body || {};
      const pagesa = this.service.paguaj(req.perdoruesi, Number(sesioniId), metoda, detajet);
      res.status(pagesa.statusi === 'E_KRYER' ? 201 : (pagesa.statusi === 'NE_PRITJE' ? 202 : 402)).json(pagesa);
    });
    this.paguajRezervimin = trajto((req, res) => {
      const { rezervimiId, metoda, ...detajet } = req.body || {};
      const pagesa = this.service.paguajRezervimin(req.perdoruesi, Number(rezervimiId), metoda, detajet);
      res.status(pagesa.statusi === 'E_KRYER' ? 201 : 202).json(pagesa);
    });
    this.rimburso = trajto((req) => this.service.rimburso(Number(req.params.id)));
    this.konfirmo = trajto((req) => this.service.konfirmoPagesen(Number(req.params.id)));
    this.merr = trajto((req) => this.service.merrPagesen(req.perdoruesi, Number(req.params.id)));
    this.listo = trajto((req) => this.service.listoPagesatPer(req.perdoruesi, req.query.statusi ? { statusi: req.query.statusi } : {}));
  }
}

module.exports = PagesatController;
