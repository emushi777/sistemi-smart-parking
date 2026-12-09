'use strict';
const config = require('./config');
const { krijoAplikacionin } = require('./app');
const mbushMeTeDhena = require('./seed');

const app = krijoAplikacionin();
const { sherbimet } = app.locals;
if (process.argv.includes('--demo') && sherbimet.vendetService.listoVendet().length === 0) {
  mbushMeTeDhena(sherbimet);
}

// Kontrolli periodik i rezervimeve ku shoferi nuk u paraqit.
setInterval(() => sherbimet.rezervimetService.skadoMosparaqitjet(), config.kontrolliSkadimitSekonda * 1000).unref();

app.listen(config.porti, () => {
  console.log(`Smart Parking API: http://localhost:${config.porti}/api`); // eslint-disable-line no-console
});
