'use strict';

const test = require('node:test');
const assert = require('node:assert');
const Databaza = require('../src/data/Databaza');
const { krijoAplikacionin } = require('../src/startup/app');
const mbushMeTeDhena = require('../src/startup/seed');

test('API: rrjedha e plotë me autentifikim dhe role', async () => {
  Databaza.rivendosPerTeste();
  let tani = new Date('2026-12-07T08:00:00');
  const app = krijoAplikacionin({ now: () => new Date(tani), kohezgjatjaTokenMinuta: 24 * 60 });
  mbushMeTeDhena(app.locals.sherbimet);
  const server = app.listen(0);
  await new Promise((ok) => server.once('listening', ok));
  const baza = `http://127.0.0.1:${server.address().port}/api`;

  const thirr = async (metoda, rruga, { token, trupi, sensor } = {}) => {
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    if (sensor) headers['x-sensor-key'] = sensor;
    const r = await fetch(baza + rruga, { method: metoda, headers, body: trupi ? JSON.stringify(trupi) : undefined });
    return { status: r.status, trupi: await r.json() };
  };

  try {
    // Pa token → 401
    assert.strictEqual((await thirr('GET', '/rezervimet')).status, 401);

    // Regjistrimi dhe kyqja
    const reg = await thirr('POST', '/auth/regjistrohu', { trupi: { emri: 'Era', mbiemri: 'Jusufi', email: 'era@test.com', fjalekalimi: 'Fjalekalim1' } });
    assert.strictEqual(reg.status, 201);
    assert.strictEqual(reg.trupi.fjalekalimi, undefined);
    assert.strictEqual((await thirr('POST', '/auth/kycu', { trupi: { email: 'era@test.com', fjalekalimi: 'gabim12345' } })).status, 401);
    const { token } = (await thirr('POST', '/auth/kycu', { trupi: { email: 'era@test.com', fjalekalimi: 'Fjalekalim1' } })).trupi;
    assert.strictEqual((await thirr('GET', '/auth/une', { token })).trupi.perdoruesi.email, 'era@test.com');

    // Shoferi nuk mund te krijoje parking (vetem ADMIN) → 403
    assert.strictEqual((await thirr('POST', '/vendet/parkingjet', { token, trupi: { emri: 'X', adresa: 'Y', kapaciteti: 5 } })).status, 403);

    // Automjeti dhe rezervimi
    assert.strictEqual((await thirr('POST', '/rezervimet/automjeti', { token, trupi: { targa: '01-123-ab', marka: 'VW' } })).status, 201);
    const rez = await thirr('POST', '/rezervimet', { token, trupi: { dataRezervimit: '2026-12-07', oraFillimit: '09:00', oraMbarimit: '11:00', zonaId: 1 } });
    assert.strictEqual(rez.status, 201);
    const vendi = (await thirr('GET', `/vendet/${rez.trupi.vendiId}`, { token })).trupi;
    assert.strictEqual(vendi.statusi, 'I_REZERVUAR');

    // Llogaria demo ka rolin SHOFER dhe mund të rezervojë vetëm për vete.
    const shoferDemo = (await thirr('POST', '/auth/kycu', { trupi: { email: 'shofer@smartparking.local', fjalekalimi: 'Shofer123' } })).trupi.token;
    assert.strictEqual((await thirr('GET', '/auth/une', { token: shoferDemo })).trupi.perdoruesi.roli, 'SHOFER');
    assert.strictEqual((await thirr('GET', '/auth/perdoruesit', { token: shoferDemo })).status, 403);
    assert.strictEqual((await thirr('POST', '/rezervimet/automjeti', { token: shoferDemo, trupi: { targa: '02-123-AB' } })).status, 201);
    const vendet = (await thirr('GET', '/vendet', { token: shoferDemo })).trupi.filter((v) => v.statusi === 'I_LIRE');
    const rezervimiIShoferitDemo = await thirr('POST', '/rezervimet', {
      token: shoferDemo,
      trupi: { vendiId: vendet[0].id, dataRezervimit: '2026-12-07', oraFillimit: '09:00', oraMbarimit: '11:00' },
    });
    assert.strictEqual(rezervimiIShoferitDemo.status, 201);
    const rezervimTjeter = await thirr('POST', '/rezervimet', {
      token: shoferDemo,
      trupi: { vendiId: vendet[1].id, dataRezervimit: '2026-12-07', oraFillimit: '09:00', oraMbarimit: '11:00' },
    });
    assert.strictEqual(rezervimTjeter.status, 409);
    assert.match(rezervimTjeter.trupi.gabim, /tashmë rezervimin/);

    // Vonesa kur ka kolona: 30 min lejohet, mbi 2 ore jo
    assert.strictEqual((await thirr('POST', `/rezervimet/${rez.trupi.id}/vonesa`, { token, trupi: { minuta: 30 } })).trupi.minutaVonese, 30);
    assert.strictEqual((await thirr('POST', `/rezervimet/${rez.trupi.id}/vonesa`, { token, trupi: { minuta: 150 } })).status, 400);

    // Sensori: pa qeles → 401; me qeles → vendi zihet dhe lirohet
    assert.strictEqual((await thirr('POST', `/vendet/sensoret/${vendi.sensoriId}/lexime`, { trupi: { iZene: true } })).status, 401);
    tani = new Date('2026-12-07T09:05:00');
    await thirr('POST', `/vendet/sensoret/${vendi.sensoriId}/lexime`, { sensor: 'sensor-demo-key', trupi: { iZene: true } });
    tani = new Date('2026-12-07T10:40:00');
    await thirr('POST', `/vendet/sensoret/${vendi.sensoriId}/lexime`, { sensor: 'sensor-demo-key', trupi: { iZene: false } });

    const lista = await thirr('GET', '/sesionet', { token });
    assert.strictEqual(lista.status, 200, JSON.stringify(lista.trupi));
    const [sesioni] = lista.trupi;
    assert.strictEqual(sesioni.gjendja, 'PERFUNDUAR');
    assert.strictEqual((await thirr('GET', `/pagesat/llogarit/${sesioni.id}`, { token })).trupi.shuma, 2);

    // Kartela e refuzuar → 402, pastaj cash → 201
    assert.strictEqual((await thirr('POST', '/pagesat', { token, trupi: { sesioniId: sesioni.id, metoda: 'KARTELE', katerShifratEFundit: '0000' } })).status, 402);
    const pagesa = await thirr('POST', '/pagesat', { token, trupi: { sesioniId: sesioni.id, metoda: 'CASH', shumaEDhene: 5 } });
    assert.strictEqual(pagesa.status, 201);
    assert.strictEqual(pagesa.trupi.statusi, 'E_KRYER');

    // Shoferi i sheh vetem pagesat e veta
    const teMiat = await thirr('GET', '/pagesat', { token });
    assert.strictEqual(teMiat.status, 200);
    assert.ok(teMiat.trupi.every((p) => p.sesioniId === sesioni.id));
    const admin = (await thirr('POST', '/auth/kycu', { trupi: { email: 'admin@smartparking.local', fjalekalimi: 'Admin12345' } })).trupi.token;
    assert.strictEqual((await thirr('GET', '/pagesat', { token: admin })).trupi.length, 1);
    assert.strictEqual((await thirr('GET', '/nuk-ekziston', { token: admin })).status, 404);
  } finally {
    server.close();
  }
});