'use strict';
const express = require('express');

module.exports = function authRoutes(kontrolluesi, kerkoKycjen) {
  const router = express.Router();
  router.post('/regjistrohu', kontrolluesi.regjistrohu);
  router.post('/kycu', kontrolluesi.kycu);
  router.get('/une', kerkoKycjen, kontrolluesi.merrPerdoruesin);
  return router;
};
