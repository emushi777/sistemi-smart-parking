'use strict';
// Shtresa e prezantimit — rrugët HTTP të sesioneve (/api/sesionet). Moduli 
const express = require('express');

module.exports = function sesionetRoutes(kontrolluesi, kerkoKycjen) {
  const router = express.Router();
  router.use(kerkoKycjen);
  router.get('/', kontrolluesi.listo);
  router.get('/:id', kontrolluesi.merr);
  return router;
};
