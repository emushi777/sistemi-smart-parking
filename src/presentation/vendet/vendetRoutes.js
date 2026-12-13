'use strict';
// Adresat e API per vendet dhe kush ka leje per secilen
const express = require('express');
const { lejoRolet } = require('../middleware/autentifikimi');

function vendetRoutes(kontrolluesi, kerkoKycjen, kerkoSensorin) {
  const router = express.Router();

  // sensoret dergojne leximet me celesin e pajisjes jo me llogari perdoruesi
  router.post('/sensoret/:id/lexime', kerkoSensorin, kontrolluesi.regjistroLeximin);

  // prej ketu e poshte duhet me qene i kycur
  router.use(kerkoKycjen);

  // parkingjet te gjithe i shohin vetem admini krijon dhe fshin
  router.get('/parkingjet', kontrolluesi.listoParkingjet);
  router.post('/parkingjet', lejoRolet('ADMIN'), kontrolluesi.krijoParkingun);
  router.delete('/parkingjet/:id', lejoRolet('ADMIN'), kontrolluesi.fshiParkingun);

  // vetem admini krijon zona dhe vende
  router.post('/zonat', lejoRolet('ADMIN'), kontrolluesi.krijoZonen);
  router.post('/', lejoRolet('ADMIN'), kontrolluesi.krijoVendin);

  // operatori ose admini e raportojne defektin dhe riparimin e sensorit
  router.post('/sensoret/:id/defekt', lejoRolet('OPERATOR', 'ADMIN'), kontrolluesi.raportoDefektin);
  router.post('/sensoret/:id/riparim', lejoRolet('OPERATOR', 'ADMIN'), kontrolluesi.riparoSensorin);

  // leximi i vendeve
  router.get('/disponueshmeria', kontrolluesi.disponueshmeria);
  router.get('/', kontrolluesi.listoVendet);
  router.get('/:id', kontrolluesi.merrVendin);

  // paneli i vendit stafi e ben te zene/te lire admini e ndryshon ose e fshin
  router.post('/:id/zenia', lejoRolet('OPERATOR', 'ADMIN'), kontrolluesi.vendosZenien);
  router.patch('/:id', lejoRolet('ADMIN'), kontrolluesi.ndryshoVendin);
  router.delete('/:id', lejoRolet('ADMIN'), kontrolluesi.fshiVendin);

  return router;
}

module.exports = vendetRoutes;