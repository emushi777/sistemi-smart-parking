'use strict';

const express = require('express');
const { lejoRolet } = require('../middleware/autentifikimi');

function rezervimetRoutes(kontrolluesi, kerkoKycjen) {
  const router = express.Router();

  // te gjitha adresat kerkojne me qene i kycur
  router.use(kerkoKycjen);

  // vetem shoferi ka automjet dhe krijon rezervime
  router.post('/automjeti', lejoRolet('SHOFER'), kontrolluesi.regjistroAutomjetin);
  router.get('/automjeti', lejoRolet('SHOFER'), kontrolluesi.merrAutomjetin);
  router.get('/automjetet-e-mia', lejoRolet('SHOFER'), kontrolluesi.listoAutomjetetPer);
  router.post('/', lejoRolet('SHOFER'), kontrolluesi.krijo);
  router.post('/cmimi', lejoRolet('SHOFER'), kontrolluesi.cmimi);

  // vetem admini i skadon rezervimet e vonuara
  router.post('/skado', lejoRolet('ADMIN'), kontrolluesi.skado);

  router.get('/automjetet', lejoRolet('ADMIN'), kontrolluesi.automjetet);
  router.get('/vendi/:id', kontrolluesi.rezervimetEVendit);

  // leximi dhe anulimi (sherbimi kontrollon a eshte rezervimi yt)
  router.get('/', kontrolluesi.listo);
  router.get('/:id', kontrolluesi.merr);
  router.post('/:id/anulo', kontrolluesi.anulo);

  // shoferi njofton vonesen kur ka kolona (max 2 ore)
  router.post('/:id/vonesa', lejoRolet('SHOFER'), kontrolluesi.vonesa);

  return router;
}

module.exports = rezervimetRoutes;
