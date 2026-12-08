'use strict';
// Kontrollon kush po e perdor sistemin
// autentifiko: a je kyçur? 
// lejoRolet: a ke rolin e duhur? (SHOFER, OPERATOR, ADMIN)
// autentifikoSensorin: sensoret skyçen me fjalekalim, por dergojne çelesin "x-sensor-key"

function autentifiko(authService) {
  return (req, res, next) => {
    const header = req.headers.authorization || '';
    const [lloji, token] = header.split(' ');
    if (lloji !== 'Bearer' || !token) {
      return res.status(401).json({ gabim: 'Kërkohet kyçja: Authorization: Bearer <token>' });
    }
    try {
      req.perdoruesi = authService.verifikoToken(token);
      return next();
    } catch (gabimi) {
      return next(gabimi);
    }
  };
}

function lejoRolet(...rolet) {
  return (req, res, next) => {
    if (!req.perdoruesi || !rolet.includes(req.perdoruesi.roli)) {
      return res.status(403).json({ gabim: `Kërkohet roli: ${rolet.join(' ose ')}` });
    }
    return next();
  };
}

function autentifikoSensorin(celesatESensoreve) {
  return (req, res, next) => {
    if (!celesatESensoreve.includes(req.headers['x-sensor-key'])) {
      return res.status(401).json({ gabim: 'Çelës i pavlefshëm i pajisjes (x-sensor-key)' });
    }
    return next();
  };
}

module.exports = { autentifiko, lejoRolet, autentifikoSensorin };