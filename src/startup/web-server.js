'use strict';
const config = require('./config');
const { krijoAplikacionin } = require('./app');
const mbushMeTeDhena = require('./seed');

const app = krijoAplikacionin({ servirWeb: true });
const { sherbimet } = app.locals;
if (sherbimet.vendetService.listoVendet().length === 0) mbushMeTeDhena(sherbimet);

setInterval(() => sherbimet.rezervimetService.skadoMosparaqitjet(), config.kontrolliSkadimitSekonda * 1000).unref();

app.listen(config.porti, () => {
  console.log(`Smart Parking web dhe API: http://localhost:${config.porti}`); // eslint-disable-line no-console
});
