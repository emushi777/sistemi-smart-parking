'use strict';
// Adresat e API-se per vendet (/api/vendet) dhe kush ka leje per secilen.
const express = require('express');
const { lejoRolet } = require('../middleware/autentifikimi');

function vendetRoutes(kontrolluesi, kerkoKycjen, kerkoSensorin) {
  const router = express.Router();

  // sensoret dergojne leximet me celesin e pajisjes, jo me llogari perdoruesi
  router.post('/sensoret/:id/lexime', kerkoSensorin, kontrolluesi.regjistroLeximin);

  // prej ketu e poshte duhet me qene i kycur
  router.use(kerkoKycjen);

  router.get('/disponueshmeria', kontrolluesi.disponueshmeria);
  router.get('/', kontrolluesi.listoVendet);
  router.get('/:id', kontrolluesi.merrVendin);

  // vetem admini krijon parkingje, zona dhe vende
  router.post('/parkingjet', lejoRolet('ADMIN'), kontrolluesi.krijoParkingun);
  router.post('/zonat', lejoRolet('ADMIN'), kontrolluesi.krijoZonen);
  router.post('/', lejoRolet('ADMIN'), kontrolluesi.krijoVendin);

  // operatori ose admini e raportojne defektin dhe riparimin e sensorit
  router.post('/sensoret/:id/defekt', lejoRolet('OPERATOR', 'ADMIN'), kontrolluesi.raportoDefektin);
  router.post('/sensoret/:id/riparim', lejoRolet('OPERATOR', 'ADMIN'), kontrolluesi.riparoSensorin);

  return router;
}

module.exports = vendetRoutes;