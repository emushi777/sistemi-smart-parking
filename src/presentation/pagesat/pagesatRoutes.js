'use strict';
/** Shtresa e prezantimit — rrugët HTTP të modulit PAGESAT (/api/pagesat). */
const express = require('express');
const { lejoRolet } = require('../middleware/autentifikimi');

module.exports = function pagesatRoutes(kontrolluesi, kerkoKycjen) {
  const router = express.Router();
  router.use(kerkoKycjen);
  router.put('/tarifat/:parkinguId', lejoRolet('ADMIN'), kontrolluesi.vendosTarifen);
  router.get('/tarifat/:parkinguId', kontrolluesi.merrTarifen);
  router.get('/llogarit/:sesioniId', kontrolluesi.llogarit);
  router.post('/', kontrolluesi.paguaj);
  router.get('/', kontrolluesi.listo); // shoferi sheh vetem pagesat e veta
  router.get('/:id', kontrolluesi.merr);
  router.post('/:id/rimburso', lejoRolet('ADMIN'), kontrolluesi.rimburso);
  return router;
};
