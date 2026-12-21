'use strict';
// Adresat e API-se per sesionet (/api/sesionet).
const express = require('express');
const { lejoRolet } = require('../middleware/autentifikimi');

function sesionetRoutes(kontrolluesi, kerkoKycjen, kerkoSensorin) {
  const router = express.Router();

  // sensori e skanon QR-ne e shoferit me celesin e pajisjes (para kycjes)
  router.post('/skano', kerkoSensorin, kontrolluesi.skano);

  router.use(kerkoKycjen);

  router.get('/', kontrolluesi.listo);
  router.get('/:id', kontrolluesi.merr);

  // shoferi parkon vete dhe largohet nga faqja
  router.post('/parko', lejoRolet('SHOFER'), kontrolluesi.parko);
  router.post('/:id/largohu', lejoRolet('SHOFER'), kontrolluesi.largohu);

  return router;
}

module.exports = sesionetRoutes;
