'use strict';
/** Shtresa e prezantimit — rrugët HTTP të autentifikimit (/api/auth). */
const express = require('express');
const { lejoRolet } = require('../middleware/autentifikimi');

module.exports = function authRoutes(kontrolluesi, kerkoKycjen) {
  const router = express.Router();
  router.post('/regjistrohu', kontrolluesi.regjistrohu);
  router.post('/kycu', kontrolluesi.kycu);
  router.get('/une', kerkoKycjen, kontrolluesi.une);
  router.post('/stafi', kerkoKycjen, lejoRolet('ADMIN'), kontrolluesi.krijoStafin);
  router.get('/perdoruesit', kerkoKycjen, lejoRolet('OPERATOR', 'ADMIN'), kontrolluesi.listo);
  return router;
};
