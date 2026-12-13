'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { krijoAplikacionin } = require('../src/startup/app');

test('serveri web ofron API-n e kyçjes dhe nuk kthen 404', async (t) => {
  const app = krijoAplikacionin({ servirWeb: true });
  const server = app.listen(0);
  t.after(() => new Promise((resolve, reject) => {
    server.close((gabimi) => gabimi ? reject(gabimi) : resolve());
  }));
  await new Promise((resolve) => server.once('listening', resolve));
  const api = `http://127.0.0.1:${server.address().port}/api`;

  const faqja = await fetch(`http://127.0.0.1:${server.address().port}/`);
  assert.equal(faqja.status, 200);

  const kyçja = await fetch(`${api}/auth/kycu`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@smartparking.local', fjalekalimi: 'Admin12345' }),
  });
  assert.equal(kyçja.status, 200);
  const pergjigjja = await kyçja.json();
  assert.ok(pergjigjja.token);
  assert.equal(pergjigjja.perdoruesi.email, 'admin@smartparking.local');

  const kredencialeTeGabuara = await fetch(`${api}/auth/kycu`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@smartparking.local', fjalekalimi: 'gabim' }),
  });
  assert.equal(kredencialeTeGabuara.status, 401);
});
