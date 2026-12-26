'use strict';
const express = require('express');
const path = require('path');
const config = require('./config');
const { konfiguro, sigurojAdministratorin } = require('./Konfiguruesi');

const { autentifiko, autentifikoSensorin } = require('../presentation/middleware/autentifikimi');
const { trajtoGabimet } = require('../presentation/middleware/gabimet');
const AuthController = require('../presentation/autentifikimi/AuthController');
const authRoutes = require('../presentation/autentifikimi/authRoutes');
const VendetController = require('../presentation/vendet/VendetController');
const vendetRoutes = require('../presentation/vendet/vendetRoutes');
const RezervimetController = require('../presentation/rezervimet/RezervimetController');
const rezervimetRoutes = require('../presentation/rezervimet/rezervimetRoutes');
const PagesatController = require('../presentation/pagesat/PagesatController');
const pagesatRoutes = require('../presentation/pagesat/pagesatRoutes');
const SesionetController = require('../presentation/sesionet/SesionetController');
const sesionetRoutes = require('../presentation/sesionet/sesionetRoutes');

function krijoAplikacionin(opsionet = {}) {
  const { servirWeb = false, ...opsionetKonfigurimit } = opsionet;
  const sherbimet = konfiguro({
    skedariIDhenave: config.skedariIDhenave,
    sekretiToken: config.sekretiToken,
    kohezgjatjaTokenMinuta: config.kohezgjatjaTokenMinuta,
    opsionetRezervimeve: config.rezervimet,
    opsionetPagesash: { tarifaMosparaqitjesOre: config.tarifaMosparaqitjesOre },
    ...opsionetKonfigurimit,
  });
  sherbimet.authService.migroRolinOperatorNeShofer();
  sigurojAdministratorin(sherbimet.authService, config.administratori);

  const kerkoKycjen = autentifiko(sherbimet.authService);
  const kerkoSensorin = autentifikoSensorin(config.celesatESensoreve);
  const rezervimetCtrl = new RezervimetController(sherbimet.rezervimetService);

  const app = express();
  app.use(express.json());
  if (servirWeb) app.use(express.static(path.join(__dirname, '..', '..', 'public')));
  app.get('/api/shendeti', (req, res) => res.json({ statusi: 'ok' }));
  app.use('/api/auth', authRoutes(new AuthController(sherbimet.authService), kerkoKycjen));
  app.use('/api/vendet', vendetRoutes(new VendetController(sherbimet.vendetService), kerkoKycjen, kerkoSensorin));
  app.use('/api/rezervimet', rezervimetRoutes(rezervimetCtrl, kerkoKycjen));
  app.use('/api/sesionet', sesionetRoutes(new SesionetController(sherbimet.sesionetService), kerkoKycjen, kerkoSensorin));
  app.use('/api/pagesat', pagesatRoutes(new PagesatController(sherbimet.pagesatService), kerkoKycjen));
  app.use((req, res) => res.status(404).json({ gabim: 'Rruga nuk ekziston' }));
  app.use(trajtoGabimet);

  app.locals.sherbimet = sherbimet;
  return app;
}

module.exports = { krijoAplikacionin };
