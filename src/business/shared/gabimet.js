'use strict';
class GabimBiznesi extends Error {
  constructor(mesazhi, status = 400) {
    super(mesazhi);
    this.name = this.constructor.name;
    this.status = status;
  }
}

// Kerkesa eshte gabim ose te dhenat e pavlefshme(400)
class GabimValidimi extends GabimBiznesi { constructor(m) { super(m, 400); } }
// Gabim ne autentifikim (401)
class GabimAutentifikimi extends GabimBiznesi { constructor(m) { super(m, 401); } }
// Perdoruesi nuk ka te drejte me kry kete veprim (403)
class GabimAutorizimi extends GabimBiznesi { constructor(m) { super(m, 403); } }
// Objekti nuk ekziston (404)
class GabimNukUGjet extends GabimBiznesi { constructor(m) { super(m, 404); } }
// Kerkesat nuk mund te kryhen per shkak te nje konflikti me te dhenat ekzistuese (409)
class GabimGjendjeje extends GabimBiznesi { constructor(m) { super(m, 409); } }

module.exports = {
  GabimBiznesi, GabimValidimi, GabimAutentifikimi, GabimAutorizimi, GabimNukUGjet, GabimGjendjeje,
};
