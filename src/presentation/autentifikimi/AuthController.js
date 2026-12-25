'use strict';
/** Shtresa e prezantimit — AUTENTIFIKIMI: regjistrimi, kyçja, profili, krijimi i stafit. */
const { trajto } = require('../middleware/gabimet');

class AuthController {
  constructor(authService) {
    this.service = authService;
    this.regjistrohu = trajto((req, res) => res.status(201).json(this.service.regjistrohu(req.body || {})));
    this.kycu = trajto((req) => this.service.kycu(req.body || {}));
    this.une = trajto((req) => ({ perdoruesi: req.perdoruesi }));
    // admini dhe operatori e shohin listen e perdoruesve (pa fjalekalime)
    this.listo = trajto(() => this.service.listoPerdoruesit());
    this.krijoStafin = trajto((req, res) => {
      const { roli, ...te_dhenat } = req.body || {};
      res.status(201).json(this.service.krijoStafin(te_dhenat, roli));
    });
  }
}

module.exports = AuthController;
