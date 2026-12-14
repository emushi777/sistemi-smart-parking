'use strict';
/**
 * Kthen kërkesat HTTP për sesionet në thirrje të SesionetService.
 */
const { trajto } = require('../middleware/gabimet');

class SesionetController {
  constructor(sesionetService) {
    this.service = sesionetService;
    this.listo = trajto((req) => this.service.listoSesionet(req.perdoruesi));
    this.merr = trajto((req) => this.service.merrSesionin(req.perdoruesi, Number(req.params.id)));
  }
}

module.exports = SesionetController;
