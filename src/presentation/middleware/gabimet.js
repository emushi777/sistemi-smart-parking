'use strict';
// I kthen gabimet e programit ne pergjigje HTTP (psh 404 "nuk ekziston", 403 "s'ke leje")
// Nese gabimi eshte i papritur, kthen 500 "Gabim i brendshëm".

function trajtoGabimet(gabimi, req, res, next) { 
  const status = gabimi.status || 500;
  if (status === 500) console.error(gabimi); 
  res.status(status).json({ gabim: status === 500 ? 'Gabim i brendshëm' : gabimi.message });
}

// rezultatin e dergon si JSON, e nese ndodh gabim ia kalon trajtoGabimet.
const trajto = (fn) => (req, res, next) => {
  try {
    const rezultati = fn(req, res);
    if (rezultati !== undefined && !res.headersSent) res.json(rezultati);
  } catch (gabimi) {
    next(gabimi);
  }
};

module.exports = { trajtoGabimet, trajto };