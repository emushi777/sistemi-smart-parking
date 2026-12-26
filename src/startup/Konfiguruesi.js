'use strict';
const Databaza = require('../data/Databaza');
const PerdoruesitRepository = require('../data/perdoruesit/PerdoruesitRepository');
const VendetRepository = require('../data/vendet/VendetRepository');
const RezervimetRepository = require('../data/rezervimet/RezervimetRepository');
const SesionetRepository = require('../data/sesionet/SesionetRepository');
const PagesatRepository = require('../data/pagesat/PagesatRepository');

const NgjarjetBus = require('../business/shared/NgjarjetBus');
const TokenService = require('../business/autentifikimi/TokenService');
const { AuthService } = require('../business/autentifikimi/AuthService');
const VendetService = require('../business/vendet/VendetService');
const RezervimetService = require('../business/rezervimet/RezervimetService');
const SesionetService = require('../business/sesionet/SesionetService');
const { PagesatService } = require('../business/pagesat/PagesatService');

function konfiguro({
  skedariIDhenave = null, sekretiToken, kohezgjatjaTokenMinuta = 120, now = () => new Date(), opsionetRezervimeve = {}, opsionetPagesash = {},
} = {}) {
  // Shtresa e të dhënave
  const db = Databaza.merrInstancen(skedariIDhenave);
  const perdoruesitRepo = new PerdoruesitRepository(db);
  const vendetRepo = new VendetRepository(db);
  const rezervimetRepo = new RezervimetRepository(db);
  const sesionetRepo = new SesionetRepository(db);
  const pagesatRepo = new PagesatRepository(db);

  // Shtresa e biznesit — radha ndjek varësitë: Vendet ← Rezervimet ← Sesionet ← Pagesat
  const bus = new NgjarjetBus();
  const authService = new AuthService(perdoruesitRepo, new TokenService(sekretiToken, kohezgjatjaTokenMinuta, now));
  const vendetService = new VendetService(vendetRepo, bus, now);
  const rezervimetService = new RezervimetService(rezervimetRepo, vendetService, bus, now, opsionetRezervimeve);
  const sesionetService = new SesionetService(sesionetRepo, rezervimetService, bus, vendetService, now);
  const pagesatService = new PagesatService(pagesatRepo, sesionetService, vendetService, now, rezervimetService, opsionetPagesash);
  rezervimetService.vendosPagesatService(pagesatService);

  return {
    db, bus, authService, vendetService, rezervimetService, sesionetService, pagesatService,
  };
}

/** Krijon administratorin e parë nëse nuk ekziston (që dikush të mund të konfigurojë parkingun). */
function sigurojAdministratorin(authService, teDhenat) {
  try {
    return authService.krijoStafin(teDhenat, 'ADMIN');
  } catch (gabimi) {
    if (gabimi.status === 409) return null; // ekziston tashmë
    throw gabimi;
  }
}

module.exports = { konfiguro, sigurojAdministratorin };
