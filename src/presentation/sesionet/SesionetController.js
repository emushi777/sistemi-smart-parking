'use strict';
/**
 * Kthen kërkesat HTTP për sesionet në thirrje të SesionetService.
 */
const { trajto } = require('../middleware/gabimet');

class SesionetController {
  constructor(sesionetService) {
    this.service = sesionetService;

    this.listo = trajto((req) => {
      return this.service.listoSesionet(req.perdoruesi);
    });

    this.merr = trajto((req) => {
      return this.service.merrSesionin(req.perdoruesi, Number(req.params.id));
    });

    // shoferi parkon ne vendin qe e zgjodhi, p.sh. { "vendiId": 3 }
    this.parko = trajto((req, res) => {
      const vendiId = Number((req.body || {}).vendiId);
      res.status(201).json(this.service.parkoTani(req.perdoruesi, vendiId));
    });

    // sensori e skanon QR-ne e rezervimit, p.sh. { "vendiId": 3, "kodi": "K7P2QX" }
    this.skano = trajto((req) => {
      const t = req.body || {};
      return this.service.skanoQR(Number(t.vendiId), t.kodi);
    });

    // shoferi del nga vendi
    this.largohu = trajto((req) => {
      return this.service.largohu(req.perdoruesi, Number(req.params.id));
    });
  }
}

module.exports = SesionetController;
