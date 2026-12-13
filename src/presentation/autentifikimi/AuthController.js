'use strict';
const { trajto } = require('../middleware/gabimet');

class AuthController {
  constructor(authService) {
    this.service = authService;
    this.regjistrohu = trajto((req, res) => {
      const perdoruesi = this.service.regjistrohu(req.body || {});
      res.status(201).json({ perdoruesi });
    });
    this.kycu = trajto((req) => this.service.kycu(req.body || {}));
    this.merrPerdoruesin = trajto((req) => ({ perdoruesi: req.perdoruesi }));
  }
}

module.exports = AuthController;
