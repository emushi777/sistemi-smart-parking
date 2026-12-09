'use strict';
const express = require('express');
const path = require('path');
const config = require('./config');

const app = express();
app.use(express.static(path.join(__dirname, '..', '..', 'public')));

app.listen(config.porti, () => {
  console.log(`Smart Parking web: http://localhost:${config.porti}`); // eslint-disable-line no-console
});
