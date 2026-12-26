//  harta e parkingut 

const ngjyratEMakinave = ['#c9ced6', '#2f6fd6', '#c23b32', '#f4f4f2', '#3b3f46', '#2e8a57'];

function vizatoMakinen(vendi, animacion) {
  const ngjyra = ngjyratEMakinave[vendi.id % ngjyratEMakinave.length];
  return '<svg class="makina' + (animacion ? ' hyn' : '') + '" viewBox="0 0 52 96" aria-hidden="true">' +
    '<rect x="3" y="2" width="46" height="92" rx="14" fill="' + ngjyra + '"/>' +
    '<rect x="9" y="22" width="34" height="18" rx="5" fill="#1d2329" opacity=".85"/>' +
    '<rect x="10" y="44" width="32" height="26" rx="4" fill="#000" opacity=".12"/>' +
    '<rect x="10" y="72" width="32" height="12" rx="4" fill="#1d2329" opacity=".8"/>' +
    '<rect x="7" y="5" width="9" height="5" rx="2" fill="#fff6c9"/><rect x="36" y="5" width="9" height="5" rx="2" fill="#fff6c9"/>' +
    '<rect x="7" y="87" width="9" height="4" rx="2" fill="#e0453c"/><rect x="36" y="87" width="9" height="4" rx="2" fill="#e0453c"/>' +
    '</svg>';
}

// vizaton te gjitha zonat e nje parkingu ne elementin e dhene
function vizatoHarten(elementId, parkinguId, perStafin) {
  const harta = merr(elementId);
  const parkingu = parkinguSipasId(parkinguId);
  if (!parkingu) {
    harta.innerHTML = '<p class="bosh-erret">Ky parking s\'ka ende zona.</p>';
    return;
  }
  const zonatEParkingut = parkingu.zonat.slice().sort(function (a, b) { return a.emri.localeCompare(b.emri); });
  if (zonatEParkingut.length === 0) {
    harta.innerHTML = '<p class="bosh-erret">Ky parking s\'ka ende zona.' + (eshteAdmin() ? ' Shtoje të parën me "+ Shto zonë".' : '') + '</p>';
    return;
  }

  let html = '';
  for (const z of zonatEParkingut) {
    const vendetEZones = vendet.filter(function (v) { return v.zonaId === z.id; })
      .sort(function (a, b) { return a.numri.localeCompare(b.numri, undefined, { numeric: true }); });
    const teLira = vendetEZones.filter(function (v) { return v.statusi === 'I_LIRE'; }).length;
    const kati = z.kati === 0 ? 'përdhese' : (z.kati < 0 ? 'kati ' + z.kati : 'kati ' + z.kati);

    html += '<div class="zona">';
    html += '<div class="tabela-udhezuese">' +
      '<span class="emri">Zona ' + pastro(z.emri) + '</span>' +
      '<span class="numri' + (teLira === 0 ? ' zero' : '') + '">' + teLira + '</span>' +
      '<span class="pershkrim">' + (teLira === 1 ? 'vend i lirë' : 'të lira nga ' + vendetEZones.length) + ', ' + kati + '</span>' +
      '</div>';

    html += '<div class="rreshti-vendeve">';
    for (const v of vendetEZones) {
      let simboli = '';
      if (v.statusi === 'I_REZERVUAR') simboli = 'R';
      else if (v.statusi === 'JASHTE_FUNKSIONIT') simboli = 'X';
      else if (v.lloji === 'ELEKTRIK') simboli = '⚡';
      else if (v.lloji === 'AFTESI_TE_KUFIZUARA') simboli = '♿';

      // animacion vetem kur vendi sapo u zu
      const sapoUZu = statusetEVjetra[v.id] !== undefined && statusetEVjetra[v.id] !== 'I_ZENE';
      const zgjedhur = vendiZgjedhur === v.id ? ' zgjedhur' : '';

      html += '<button type="button" class="vendi ' + v.statusi + zgjedhur + '" data-id="' + v.id + '" ' +
        'aria-label="Vendi ' + pastro(v.numri) + ', ' + tekstiGjendjes(v.statusi).replace(/<[^>]+>/g, '') + '">';
      if (simboli) html += '<span class="simbol">' + simboli + '</span>';
      if (v.statusi === 'I_ZENE') html += vizatoMakinen(v, sapoUZu);
      if (v.statusi === 'JASHTE_FUNKSIONIT') html += '<span class="kon">⚠</span>';
      html += '<span class="nr">' + pastro(v.numri) + '</span></button>';
    }
    if (perStafin && eshteAdmin()) {
      html += '<button type="button" class="vendi shto-vend" data-zona="' + z.id + '" aria-label="Shto vend në zonën ' + pastro(z.emri) + '">+<span class="nr">Vend</span></button>';
    }
    html += '</div></div>';
  }
  harta.innerHTML = html;

  harta.querySelectorAll('.vendi[data-id]').forEach(function (butoni) {
    butoni.onclick = function () {
      const id = Number(butoni.dataset.id);
      if (perStafin) hapVendinPerStafin(id);
      else hapVendinPerShoferin(id);
    };
  });
  harta.querySelectorAll('.shto-vend').forEach(function (butoni) {
    butoni.onclick = function () { shtoVendNeZone(Number(butoni.dataset.zona)); };
  });
}
// SHOFERI zgjedh lagjen, parkingun dhe vendin

function lagjet() {
  const lista = [];
  for (const p of parkingjet) {
    const l = p.lagjja || 'Pa lagje';
    if (!lista.includes(l)) lista.push(l);
  }
  return lista.sort();
}

// sa vende te lira ka nje parking (dhe sa zona kane vend te lire)
function permbledhjaEParkingut(parkingu) {
  const zonatEParkingut = zonat.filter(function (z) { return z.parkinguId === parkingu.id; });
  let lira = 0;
  let gjithsej = 0;
  let zonaMeVend = 0;
  for (const z of zonatEParkingut) {
    lira += z.teLira;
    gjithsej += z.gjithsej;
    if (z.teLira > 0) zonaMeVend++;
  }
  return { lira: lira, gjithsej: gjithsej, zonaMeVend: zonaMeVend, zonat: zonatEParkingut };
}

function shfaqLagjet() {
  const lista = lagjet();
  if (!lagjjaZgjedhur || !lista.includes(lagjjaZgjedhur)) lagjjaZgjedhur = lista[0] || null;

  let html = '';
  for (const l of lista) {
    let lira = 0;
    for (const p of parkingjet) {
      if ((p.lagjja || 'Pa lagje') === l) lira += permbledhjaEParkingut(p).lira;
    }
    html += '<button type="button" class="cipi' + (l === lagjjaZgjedhur ? ' aktive' : '') + '" data-lagjja="' + pastro(l) + '" aria-pressed="' + (l === lagjjaZgjedhur) + '">' +
      pastro(l) + ' <small>' + lira + ' të lira</small></button>';
  }
  merr('lagjet').innerHTML = html;
  merr('lagjet').querySelectorAll('[data-lagjja]').forEach(function (b) {
    b.onclick = function () {
      lagjjaZgjedhur = b.dataset.lagjja;
      const teLagjes = parkingjet.filter(function (p) { return (p.lagjja || 'Pa lagje') === lagjjaZgjedhur; });
      const meVendeTeLira = teLagjes.find(function (p) { return permbledhjaEParkingut(p).lira > 0; });
      const parkingu = meVendeTeLira || teLagjes[0];
      parkinguShoferit = parkingu ? parkingu.id : null;
      mbyllPanelin();
      shfaqPerShoferin();
      if (parkinguShoferit) merr('harta-e-shoferit').scrollIntoView({ behavior: 'smooth', block: 'start' });
    };
  });
}

function shfaqParkingjetELagjes() {
  const teLagjes = parkingjet.filter(function (p) { return (p.lagjja || 'Pa lagje') === lagjjaZgjedhur; });
  if (teLagjes.length === 0) {
    merr('parkingjet-e-lagjes').innerHTML = '<p class="bosh">Në këtë lagje s\'ka ende parkingje.</p>';
    parkinguShoferit = null;
    return;
  }

  if (!teLagjes.some(function (p) { return p.id === parkinguShoferit; })) {
    const meVendeTeLira = teLagjes.find(function (p) { return permbledhjaEParkingut(p).lira > 0; });
    parkinguShoferit = (meVendeTeLira || teLagjes[0]).id;
  }

  if (teLagjes.length === 1) {
    merr('parkingjet-e-lagjes').innerHTML = '';
    return;
  }

  let html = '<label class="fusha">Parkingu<select id="zgjedh-parkingun">';
  for (const p of teLagjes) {
    html += '<option value="' + p.id + '"' + (p.id === parkinguShoferit ? ' selected' : '') + '>' + pastro(p.emri) + '</option>';
  }
  html += '</select></label>';
  merr('parkingjet-e-lagjes').innerHTML = html;
  merr('zgjedh-parkingun').onchange = function () {
    parkinguShoferit = Number(this.value);
    mbyllPanelin();
    shfaqPerShoferin();
    merr('harta-e-shoferit').scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
}

function shfaqHartenEShoferit() {
  const p = parkinguSipasId(parkinguShoferit);
  merr('harta-e-shoferit').classList.toggle('fshehur', !p);
  if (!p) return;
  merr('titulli-hartes-shofer').textContent = p.emri;
  merr('adresa-hartes-shofer').textContent = p.adresa + ', ' + (p.lagjja || '') + ' · orari ' + p.orari;
  vizatoHarten('harta-shofer', p.id, false);
}

function shfaqPerShoferin() {
  shfaqAutomjetinPerRezervim();
  shfaqLagjet();
  shfaqParkingjetELagjes();
  shfaqHartenEShoferit();
  if (typeof shfaqParkiminAktiv === 'function') shfaqParkiminAktiv();
}

function shfaqAutomjetinPerRezervim() {
  const paneli = merr('automjeti-per-rezervim');
  if (!mundTeRezervoje()) {
    paneli.classList.add('fshehur');
    paneli.innerHTML = '';
    return;
  }

  paneli.classList.remove('fshehur');
  paneli.innerHTML = '<h2>Regjistro makinën për rezervim</h2>' +
    '<p>Rezervimi lidhet me makinën e llogarisë tënde.</p>' +
    '<form id="forma-automjetit-per-rezervim" class="forma-admin">' +
    '<div class="rresht">' +
    '<label class="fusha">Targa<input name="targa" placeholder="01-123-AB" required></label>' +
    '<label class="fusha">Marka<input name="marka" placeholder="Volkswagen"></label>' +
    '<label class="fusha">Modeli<input name="modeli" placeholder="Golf"></label>' +
    '<label class="fusha">Ngjyra<input name="ngjyra" placeholder="E bardhë"></label>' +
    '<label class="fusha">Lloji<select name="lloji"><option value="VETURE">Veturë</option><option value="XHIP">Xhip / SUV</option><option value="FURGON">Furgon</option><option value="ELEKTRIKE">Elektrike</option></select></label>' +
    '</div><button class="buton" type="submit">Ruaj makinën</button></form>';

  paneli.innerHTML = '<h2>Automjetet e mia</h2><p>Zgjidh nje automjet te regjistruar ose shto nje automjet te ri.</p>' +
    '<ul class="lista-e-vogel">' + automjetet.map(function (a) { return '<li><strong>' + pastro(a.targa) + '</strong> · ' + pastro(a.marka || '-') + ' · ' + pastro(a.modeli || '-') + ' · ' + pastro(a.ngjyra || '-') + ' · ' + pastro(a.lloji || '-') + '</li>'; }).join('') + '</ul>' +
    '<form id="forma-automjetit-per-rezervim" class="forma-admin"><div class="rresht"><label class="fusha">Targa<input name="targa" placeholder="01-123-AB" required></label><label class="fusha">Marka<input name="marka"></label><label class="fusha">Modeli<input name="modeli"></label><label class="fusha">Ngjyra<input name="ngjyra"></label><label class="fusha">Lloji<select name="lloji"><option value="VETURE">Veture</option><option value="XHIP">Xhip / SUV</option><option value="FURGON">Furgon</option><option value="ELEKTRIKE">Elektrike</option></select></label></div><button class="buton" type="submit">Ruaj makine te re</button></form>';

  merr('forma-automjetit-per-rezervim').onsubmit = async function (event) {
    event.preventDefault();
    const forma = event.target;
    try {
      automjetiIm = await thirr('POST', '/rezervimet/automjeti', {
        targa: forma.elements.targa.value,
        marka: forma.elements.marka.value,
        modeli: forma.elements.modeli.value,
        ngjyra: forma.elements.ngjyra.value,
        lloji: forma.elements.lloji.value,
      });
       automjetet = automjetet.concat([automjetiIm]);
      mesazh('Makina u regjistrua. Tani mund të rezervosh parking.');
      shfaqPerShoferin();
    } catch (err) {
      mesazh(err.message, true);
    }
  };
}

function shfaqProfilin() {
  const paneli = merr('profili-permbajtja');
  if (!paneli || !perdoruesi) return;
  paneli.innerHTML = '<p><strong>' + pastro(perdoruesi.emri + ' ' + perdoruesi.mbiemri) + '</strong><br>' + pastro(perdoruesi.email) + '</p>' +
    '<h3>Automjetet e mia</h3><ul class="lista-e-vogel">' + automjetet.map(function (a) { return '<li><strong>' + pastro(a.targa) + '</strong> ' + pastro(a.marka || '') + ' ' + pastro(a.modeli || '') + '</li>'; }).join('') + '</ul>' +
    '<form id="forma-profili-automjetit" class="forma-admin"><div class="rresht"><label class="fusha">Targa<input name="targa" required></label><label class="fusha">Marka<input name="marka"></label><label class="fusha">Modeli<input name="modeli"></label></div><button class="buton" type="submit">Shto automjet</button></form>';
  merr('forma-profili-automjetit').onsubmit = async function (e) {
    e.preventDefault();
    const f = e.target;
    try {
      const a = await thirr('POST', '/rezervimet/automjeti', { targa: f.targa.value, marka: f.marka.value, modeli: f.modeli.value });
      automjetet.push(a);
      automjetiIm = automjetet[0] || null;
      mesazh('Automjeti u regjistrua.');
      shfaqProfilin();
      shfaqAutomjetinPerRezervim();
    } catch (err) { mesazh(err.message, true); }
  };
}

function shfaqPagesat() {
  const lista = merr('lista-pagesave');
  if (!lista) return;
  if (!pagesat.length) { lista.innerHTML = '<li class="bosh">Nuk ka pagesa.</li>'; return; }
  lista.innerHTML = pagesat.slice().reverse().map(function (p) {
    return '<li><span class="kryesor">' + (p.lloji === 'MOSPARAQITJE' ? 'Tarife mosparaqitjeje' : 'Rezervim / qendrim') + '</span> ' + tekstiGjendjes(p.statusi) + '<span class="dyte">' + euro(p.shuma || 0) + ' · ' + pastro(p.metoda || '') + '</span></li>';
  }).join('');
}

function shfaqPagesat() {
  const listaQendrimeve = merr('lista-qendrimeve');
  const listaPagesave = merr('lista-pagesave');
  const titulli = merr('titulli-qendrimeve-pagesave');
  if (!listaQendrimeve || !listaPagesave) return;
  if (eshteAdmin() && titulli) titulli.textContent = 'Te gjitha pagesat';
  const pagesaPerQendrim = (s) => pagesat.find((p) => p.sesioniId === s.id) || pagesat.find((p) => p.rezervimiId && p.rezervimiId === s.rezervimiId) || null;
  const formatKoha = (v) => v ? new Date(v).toLocaleString('sq-AL') : '-';
  const zgjatja = (s) => {
    if (!s.hyrja) return '-';
    const fundi = s.dalja ? new Date(s.dalja) : new Date();
    return kohezgjatja(Math.max(0, Math.round((fundi - new Date(s.hyrja)) / 60000)));
  };
  listaQendrimeve.innerHTML = sesionet.length ? sesionet.slice().reverse().map((s) => {
    const a = automjetiSipasId(s.automjetiId);
    const p = pagesaPerQendrim(s);
    const shuma = p && p.shuma !== undefined ? euro(p.shuma) : (s.shumaTotale !== null && s.shumaTotale !== undefined ? euro(s.shumaTotale) : '-');
    return '<li><span class="kryesor">' + pastro(emriVendit(s.vendiId)) + '</span><span class="dyte">Targa: ' + pastro(a ? a.targa : '-') + ' · Hyrja: ' + formatKoha(s.hyrja) + ' · Dalja: ' + formatKoha(s.dalja) + ' · Kohezgjatja: ' + zgjatja(s) + ' · Shuma: ' + shuma + ' · Metoda: ' + pastro(p ? p.metoda : '-') + ' · Statusi: ' + (p ? tekstiGjendjes(p.statusi) : 'pa pagese') + '</span></li>';
  }).join('') : '<li class="bosh">Nuk keni ende qendrime te regjistruara</li>';
  listaPagesave.innerHTML = pagesat.length ? pagesat.slice().reverse().map((p) => {
    const r = p.rezervimiId ? rezervimiSipasId(p.rezervimiId) : null;
    const s = p.sesioniId ? sesionet.find((x) => x.id === p.sesioniId) : null;
    const a = automjetiSipasId(p.automjetiId || (r && r.automjetiId) || (s && s.automjetiId));
    const pr = p.perdoruesiId ? perdoruesiSipasId(p.perdoruesiId) : null;
    let lloji = p.lloji === 'MOSPARAQITJE' ? 'Tarife per mosparaqitje' : (p.lloji === 'REZERVIM' ? 'Pagese rezervimi' : 'Pagese qendrimi');
    if (p.statusi === 'E_RIMBURSUAR' || p.rimbursimi) lloji = 'Rimbursim';
    if (p.tarifaMosparaqitjes) lloji = 'Tarife per mosparaqitje';
    const koha = p.dataPageses || (s && s.hyrja) || (r && r.dataRezervimit + ' ' + r.oraFillimit) || '-';
    const konfirmo = eshteAdmin() && p.statusi === 'NE_PRITJE' ? '<button class="buton vogel" data-konfirmo-pagesen="' + p.id + '">Konfirmo Cash</button>' : '';
    return '<li><span class="kryesor">' + lloji + '</span> ' + tekstiGjendjes(p.statusi) + '<span class="dyte">' + (eshteAdmin() ? pastro(pr ? pr.emri + ' ' + pr.mbiemri : '-') + ' · ' : '') + 'Targa: ' + pastro(a ? a.targa : '-') + ' · Vendi: ' + pastro(s || r ? emriVendit((s || r).vendiId) : '-') + ' · Data/Ora: ' + pastro(koha) + ' · Shuma: ' + (p.shuma === undefined ? '-' : euro(p.shuma)) + ' · Metoda: ' + pastro(p.metoda || '-') + ' ' + konfirmo + '</span></li>';
  }).join('') : '<li class="bosh">Nuk keni ende pagesa te regjistruara</li>';
  listaPagesave.querySelectorAll('[data-konfirmo-pagesen]').forEach((b) => { b.onclick = async function () { try { await thirr('POST', '/pagesat/' + b.dataset.konfirmoPagesen + '/konfirmo'); mesazh('Pagesa Cash u konfirmua.'); await rifresko(); } catch (err) { mesazh(err.message, true); } }; });
}

function formatDataOra(v) {
  if (!v) return '-';
  const d = new Date(v);
  const dy = String(d.getDate()).padStart(2, '0');
  const mo = String(d.getMonth() + 1).padStart(2, '0');
  const hr = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  const se = String(d.getSeconds()).padStart(2, '0');
  return dy + '.' + mo + '.' + d.getFullYear() + ' ' + hr + ':' + mi + ':' + se;
}

function formatKohëzgjatjen(nga, deri) {
  if (!nga) return '-';
  const sekonda = Math.max(0, Math.floor(((deri ? new Date(deri) : new Date()) - new Date(nga)) / 1000));
  const oret = Math.floor(sekonda / 3600);
  const minutat = Math.floor((sekonda % 3600) / 60);
  const mbetura = sekonda % 60;
  const pjese = [];
  if (oret) pjese.push(oret + ' orë');
  if (minutat || oret) pjese.push(minutat + ' min');
  if (mbetura || !pjese.length) pjese.push(mbetura + ' sekonda');
  return pjese.join(' ');
}

function paguajQendrimin(sesioniId, shuma) {
  const html = '<form id="forma-pageses-qendrimit" class="forma-paneli"><label class="fusha">Shuma per pagese<input name="shuma" type="text" value="' + euro(shuma) + '" readonly></label>' +
    '<label class="fusha">Metoda<select name="metoda"><option value="CASH">Cash</option><option value="KARTELE">Card</option></select></label>' +
    '<label class="fusha fusha-karteles">4 shifrat e fundit të kartelës<input name="katerShifratEFundit" inputmode="numeric" pattern="[0-9]{4}" maxlength="4"></label>' +
    '<button class="buton plote" type="submit">Konfirmo pagesen</button></form>';
  hapPanelin('pagesa', 'Pagesa e qëndrimit', html);
  const forma = merr('forma-pageses-qendrimit');
  const fushaKarteles = forma.querySelector('.fusha-karteles');
  const shifrat = forma.elements.katerShifratEFundit;
  const ndryshoMetoden = function () {
    const meKartel = forma.elements.metoda.value === 'KARTELE';
    fushaKarteles.classList.toggle('fshehur', !meKartel);
    shifrat.required = meKartel;
    if (!meKartel) shifrat.value = '';
  };
  forma.elements.metoda.onchange = ndryshoMetoden;
  ndryshoMetoden();
  forma.onsubmit = async function (e) {
    e.preventDefault();
    const f = e.target;
    if (f.metoda.value === 'KARTELE' && !/^\d{4}$/.test(f.katerShifratEFundit.value)) {
      mesazh('Ju lutemi, vendosni 4 shifrat e fundit të kartelës.', true);
      return;
    }
    try {
      const teDhenat = { sesioniId: sesioniId, metoda: f.metoda.value };
      if (f.metoda.value === 'KARTELE') teDhenat.katerShifratEFundit = f.katerShifratEFundit.value;
      const p = await thirr('POST', '/pagesat', teDhenat);
      mesazh(p.statusi === 'E_KRYER' ? 'Pagesa u krye me sukses.' : 'Pagesa nuk u krye.');
      mbyllPanelin();
      await rifresko();
    } catch (err) { mesazh(err.message, true); }
  };
}

async function shfaqPagesat() {
  const listaQendrimeve = merr('lista-qendrimeve');
  const listaPagesave = merr('lista-pagesave');
  const titulli = merr('titulli-qendrimeve-pagesave');
  if (!listaQendrimeve || !listaPagesave) return;
  if (eshteAdmin() && titulli) titulli.textContent = 'Të gjitha pagesat';
  const pagesaPerQendrim = (s) => pagesat.find((p) => p.sesioniId === s.id) || pagesat.find((p) => p.rezervimiId && p.rezervimiId === s.rezervimiId) || null;
  listaQendrimeve.innerHTML = sesionet.length ? sesionet.slice().reverse().map((s) => {
    const a = automjetiSipasId(s.automjetiId);
    const p = pagesaPerQendrim(s);
    const shuma = p && p.shuma !== undefined ? euro(p.shuma) : (s.shumaTotale !== null && s.shumaTotale !== undefined ? euro(s.shumaTotale) : '-');
    const provoPerseri = p && p.statusi === 'E_DESHTUAR' && Number(p.shuma) > 0 ? '<button class="buton vogel" data-provo-pagesen="' + s.id + '" data-shuma-pageses="' + p.shuma + '">Provo përsëri</button>' : '';
    const statusi = p ? (p.statusi === 'NE_PRITJE' && p.metoda === 'CASH' ? 'Në pritje të konfirmimit' : tekstiGjendjes(p.statusi)) : 'Në pritje të pagesës';
    return '<li data-qendrim="' + s.id + '"><span class="kryesor">' + pastro(emriVendit(s.vendiId)) + '</span><dl class="te-dhenat"><dt>Targa</dt><dd>' + pastro(a ? a.targa : '-') + '</dd><dt>Hyrja</dt><dd>' + formatDataOra(s.hyrja) + '</dd><dt>Dalja</dt><dd>' + formatDataOra(s.dalja) + '</dd><dt>Kohëzgjatja</dt><dd>' + formatKohëzgjatjen(s.hyrja, s.dalja) + '</dd><dt>Shuma</dt><dd data-shuma>' + shuma + '</dd><dt>Metoda</dt><dd data-metoda>' + pastro(p ? p.metoda : '-') + '</dd><dt>Statusi</dt><dd data-statusi>' + statusi + '</dd></dl>' + provoPerseri + '</li>';
  }).join('') : '<li class="bosh">Nuk keni ende qëndrime të regjistruara</li>';
  listaPagesave.innerHTML = pagesat.length ? pagesat.slice().reverse().map((p) => {
    const r = p.rezervimiId ? rezervimiSipasId(p.rezervimiId) : null;
    const s = p.sesioniId ? sesionet.find((x) => x.id === p.sesioniId) : null;
    const a = automjetiSipasId(p.automjetiId || (r && r.automjetiId) || (s && s.automjetiId));
    const pr = p.perdoruesiId ? perdoruesiSipasId(p.perdoruesiId) : null;
    let lloji = p.lloji === 'MOSPARAQITJE' ? 'Tarifë për mosparaqitje' : (p.lloji === 'REZERVIM' ? 'Pagesë rezervimi' : 'Pagesë qëndrimi');
    if (p.statusi === 'E_RIMBURSUAR' || p.rimbursimi) lloji = 'Rimbursim';
    if (p.tarifaMosparaqitjes) lloji = 'Tarifë për mosparaqitje';
    const koha = p.dataPageses || (s && s.hyrja) || (r && r.dataRezervimit + ' ' + r.oraFillimit) || '-';
    const konfirmo = eshteAdmin() && p.statusi === 'NE_PRITJE' ? '<button class="buton vogel" data-konfirmo-pagesen="' + p.id + '">Konfirmo Cash</button>' : '';
    const statusi = p.statusi === 'NE_PRITJE' && p.metoda === 'CASH' ? 'Në pritje të konfirmimit' : tekstiGjendjes(p.statusi);
    return '<li><span class="kryesor">' + lloji + '</span> ' + statusi + '<dl class="te-dhenat">' + (eshteAdmin() ? '<dt>Shoferi</dt><dd>' + pastro(pr ? pr.emri + ' ' + pr.mbiemri : '-') + '</dd>' : '') + '<dt>Targa</dt><dd>' + pastro(a ? a.targa : '-') + '</dd><dt>Vendi</dt><dd>' + pastro(s || r ? emriVendit((s || r).vendiId) : '-') + '</dd><dt>Data dhe ora</dt><dd>' + pastro(formatDataOra(koha)) + '</dd><dt>Shuma</dt><dd>' + (p.shuma === undefined ? '-' : euro(p.shuma)) + '</dd><dt>Metoda</dt><dd>' + pastro(p.metoda || '-') + '</dd></dl>' + konfirmo + '</li>';
  }).join('') : '<li class="bosh">Nuk keni ende pagesa të regjistruara</li>';
  for (const s of sesionet.filter((x) => x.gjendja === 'PERFUNDUAR' && !pagesaPerQendrim(x))) {
    try {
      const l = await thirr('GET', '/pagesat/llogarit/' + s.id);
      const item = document.querySelector('[data-qendrim="' + s.id + '"]');
      if (item) {
        item.querySelector('[data-shuma]').textContent = euro(l.shuma);
        item.querySelector('[data-statusi]').innerHTML = l.shuma > 0 ? 'Në pritje të pagesës' : tekstiGjendjes('I_PAGUAR');
        if (l.shuma > 0) { const b = document.createElement('button'); b.className = 'buton vogel'; b.textContent = 'Paguaj'; b.onclick = () => paguajQendrimin(s.id, l.shuma); item.appendChild(b); }
      }
    } catch (err) { /* qendrimi mund te jete i papershtatshem per llogaritje */ }
  }
  listaPagesave.querySelectorAll('[data-konfirmo-pagesen]').forEach((b) => { b.onclick = async function () { try { await thirr('POST', '/pagesat/' + b.dataset.konfirmoPagesen + '/konfirmo'); mesazh('Pagesa Cash u konfirmua.'); await rifresko(); } catch (err) { mesazh(err.message, true); } }; });
  listaQendrimeve.querySelectorAll('[data-provo-pagesen]').forEach((b) => { b.onclick = () => paguajQendrimin(Number(b.dataset.provoPagesen), Number(b.dataset.shumaPageses)); });
}

function mbivendosenOrari(fillimi, mbarimi, fillimiTjeter, mbarimiTjeter) {
  return fillimi < mbarimiTjeter && fillimiTjeter < mbarimi;
}

function kontrolloIntervalinERezervimit(data, fillimi, mbarimi, rezervimetEVendit, tarifa) {
  if (!data || !fillimi || !mbarimi || mbarimi <= fillimi) {
    return { mesazhi: 'Zgjidh një interval të vlefshëm.', cmimi: null, iLire: false };
  }

  const minuta = function (koha) {
    const pjese = koha.split(':').map(Number);
    return pjese[0] * 60 + pjese[1];
  };
  const fillimiMinuta = minuta(fillimi);
  const mbarimiMinuta = minuta(mbarimi);
  const zgjatja = mbarimiMinuta - fillimiMinuta;
  if (zgjatja > 12 * 60) {
    return { mesazhi: 'Rezervimi nuk mund të jetë më i gjatë se 12 orë.', cmimi: null, iLire: false };
  }

  const rezervimiIZenes = rezervimetEVendit.find(function (r) {
    return r.dataRezervimit === data && (r.statusi === 'AKTIV' || r.statusi === 'NE_PERDORIM') &&
      mbivendosenOrari(fillimi, mbarimi, r.oraFillimit, r.oraMbarimit);
  });
  if (rezervimiIZenes) {
    return { mesazhi: 'Nuk ka termine të lira për këtë vend në atë kohë. Zgjidh një interval tjetër kohor.', cmimi: null, iLire: false };
  }

  const rezervimiIm = rezervimet.find(function (r) {
    return r.perdoruesiId === perdoruesi.id && (r.statusi === 'AKTIV' || r.statusi === 'NE_PERDORIM') &&
      r.dataRezervimit === data && mbivendosenOrari(fillimi, mbarimi, r.oraFillimit, r.oraMbarimit);
  });
  if (rezervimiIm) {
    return { mesazhi: 'Llogaria jote ka tashmë një rezervim në atë kohë. Zgjidh një interval tjetër kohor.', cmimi: null, iLire: false };
  }

  const oret = Math.ceil(zgjatja / 60);
  const cmimi = Math.min(oret * tarifa.cmimiPerOre, tarifa.cmimiDitor);
  return { mesazhi: 'Vendi është i lirë për këtë interval.', cmimi: cmimi, iLire: true };
}

function lidheButoninLargimit(butoni, sesioniId) {
  dyKlikime(butoni, 'Kliko prapë për ta përfunduar', async function () {
    try {
      await thirr('POST', '/sesionet/' + sesioniId + '/largohu');
      mesazh('Parkimi u përfundua. Pagesa llogaritet për kohën e qëndrimit.');
      await rifresko();
      mbyllPanelin();
    } catch (err) {
      mesazh(err.message, true);
    }
  });
}

// paneli kur shoferi klikon nje vend
async function hapVendinPerShoferin(vendiId) {
  const v = vendiSipasId(vendiId);
  if (!v) return;
  vendiZgjedhur = vendiId;
  vizatoHarten('harta-shofer', parkinguShoferit, false);

  let rezervimetEVendit = [];
  try {
    rezervimetEVendit = await thirr('GET', '/rezervimet/vendi/' + vendiId);
  } catch (err) {
    mesazh(err.message, true);
  }

  const p = parkinguIVendit(v);
  let tarifa = null;
  if (p && automjetiIm) {
    try {
      tarifa = await thirr('GET', '/pagesat/tarifat/' + p.id);
    } catch (err) {
      mesazh(err.message, true);
    }
  }
  const z = zonaSipasId(v.zonaId);
  const tani = new Date();
  const jamParkuar = sesionet.some(function (s) { return s.gjendja === 'AKTIV'; });
  const imi = rezervimetEVendit.find(function (r) { return r.eshteImi && r.statusi === 'AKTIV'; });
  const rezervimiImNePerdorim = rezervimetEVendit.find(function (r) { return r.eshteImi && r.statusi === 'NE_PERDORIM'; });
  const sesioniImNePerdorim = rezervimiImNePerdorim && sesionet.find(function (s) {
    return s.gjendja === 'AKTIV' && s.rezervimiId === rezervimiImNePerdorim.id;
  });
  const ityTjeter = rezervimetEVendit.filter(function (r) { return !r.eshteImi; });
  const iRadhes = ityTjeter.find(function (r) { return new Date(r.dataRezervimit + 'T' + r.oraFillimit) > tani; });
  const tjetriTani = ityTjeter.find(function (r) { return new Date(r.dataRezervimit + 'T' + r.oraFillimit) <= tani; });
  const mundTeHapRezervimin = !imi && !rezervimiImNePerdorim && !jamParkuar &&
    v.statusi !== 'JASHTE_FUNKSIONIT' && automjetiIm && tarifa;

  let html = '<p class="nen">' + pastro(p ? p.emri : '') + ' · Zona ' + pastro(z ? z.emri : '') + '</p>';
  html += '<dl class="te-dhenat"><dt>Gjendja</dt><dd>' + tekstiGjendjes(v.statusi) + '</dd>' +
    '<dt>Lloji</dt><dd>' + tekstiLlojit(v.lloji) + '</dd></dl>';

  // kush e ka rezervuar kete vend
  html += '<h3>Rezervimet e këtij vendi</h3>';
  if (rezervimetEVendit.length === 0) {
    html += '<p class="bosh">Askush s\'e ka rezervuar.</p>';
  } else {
    html += '<ul class="lista-e-vogel">';
    for (const r of rezervimetEVendit) {
      html += '<li><strong>' + r.dataRezervimit.slice(8) + '.' + r.dataRezervimit.slice(5, 7) + ', ' + r.oraFillimit + '–' + r.oraMbarimit + '</strong> ' +
        (r.eshteImi ? '<span class="gjendja AKTIV">rezervimi yt</span>' : '<span class="gjendja I_REZERVUAR">shofer tjetër</span>') + '</li>';
    }
    html += '</ul>';
  }

  // paralajmerimi: dikush e ka rezervuar me vone
  if (iRadhes && !imi && iRadhes.dataRezervimit === dataSot()) {
    html += '<p class="paralajmerim">Ky vend është i rezervuar nga ora <strong>' + iRadhes.oraFillimit + '</strong>. ' +
      'Nëse parkon tani, largohu para kësaj ore që të mos e vonosh shoferin tjetër.</p>';
  }

  // veprimet
  html += '<div class="veprimet-panelit">';
  if (imi) {
    html += '<button type="button" class="buton plote" id="hap-qr-vendi">Shfaq QR-në e rezervimit</button>';
    html += '<button type="button" class="buton rrezik plote" id="anulo-rezervimin-vendit">Anulo rezervimin</button>';
  } else if (rezervimiImNePerdorim) {
    html += '<p class="bosh">Parkimi ka filluar, prandaj rezervimi nuk mund të anulohet.</p>';
    if (sesioniImNePerdorim) {
      html += '<p class="ndihma-e-erret">Kur makina të jetë larguar, përfundo parkimin. Pagesa llogaritet deri në atë moment.</p>';
      html += '<button type="button" class="buton rrezik plote" id="largohu-nga-vendi">Largohu nga parkingu</button>';
    } else {
      html += '<p class="bosh">Sesioni aktiv nuk u gjet. Rifresko faqen dhe provo përsëri.</p>';
    }
  } else if (jamParkuar) {
    html += '<p class="bosh">Je i parkuar tashmë. Largohu nga vendi aktual para se të parkosh këtu.</p>';
  } else if (v.statusi === 'I_ZENE') {
    html += '<p class="bosh">Vendi është i zënë tani. Mund ta rezervosh për më vonë.</p>';
  } else if (v.statusi === 'JASHTE_FUNKSIONIT') {
    html += '<p class="bosh">Sensori i këtij vendi është i prishur. Zgjidh një vend tjetër.</p>';
  } else if (tjetriTani) {
    html += '<p class="bosh">Vendi është i rezervuar nga dikush tjetër tani.</p>';
  }
  if (mundTeHapRezervimin) {
    html += '<button type="button" class="buton plote" id="rezervo-vendin" aria-controls="forma-rezervo-vendin" aria-expanded="false">Rezervo</button>';
  }
  html += '</div>';

  // forma e rezervimit per kete vend
  if (v.statusi !== 'JASHTE_FUNKSIONIT' && !imi && !rezervimiImNePerdorim && automjetiIm && tarifa) {
    const fillimi = new Date(Math.ceil(tani.getTime() / (15 * 60000)) * 15 * 60000);
    let mbarimi = new Date(fillimi.getTime() + 60 * 60000);
    if (mbarimi.getDate() !== fillimi.getDate()) {
      fillimi.setDate(fillimi.getDate() + 1);
      fillimi.setHours(0, 0, 0, 0);
      mbarimi = new Date(fillimi.getTime() + 60 * 60000);
    }
    const dataFillimit = fillimi.getFullYear() + '-' + dyShifra(fillimi.getMonth() + 1) + '-' + dyShifra(fillimi.getDate());
    const dataMaks = new Date(tani.getTime() + 7 * 86400000);
    const dataMaksISO = dataMaks.getFullYear() + '-' + dyShifra(dataMaks.getMonth() + 1) + '-' + dyShifra(dataMaks.getDate());
    html += '<form id="forma-rezervo-vendin" class="forma-paneli"' + (mundTeHapRezervimin ? ' hidden' : '') + '>' +
      '<h3>Rezervo këtë vend</h3>' +
      '<label class="fusha">Data<input name="dataRezervimit" type="date" min="' + dataSot() + '" max="' + dataMaksISO + '" value="' + dataFillimit + '" required></label>' +
      '<div class="rresht">' +
      '<label class="fusha">Nga ora<input name="oraFillimit" type="time" step="900" value="' + ora(fillimi) + '" required></label>' +
      '<label class="fusha">Deri në<input name="oraMbarimit" type="time" step="900" value="' + ora(mbarimi) + '" required></label>' +
      '</div>' +
      '<p class="paralajmerim" id="rezervimi-disponueshmeria" role="status" aria-live="polite"></p>' +
      '<p class="shuma" id="rezervimi-cmimi"></p>' +
      '<button class="buton dyte plote" type="submit">Rezervo vendin ' + pastro(v.numri) + '</button>' +
      '</form>';
  } else if (v.statusi !== 'JASHTE_FUNKSIONIT' && !imi && !rezervimiImNePerdorim && !automjetiIm) {
    html += '<p class="bosh">Regjistro makinën tënde për të vazhduar me rezervimin.</p>';
  } else if (v.statusi !== 'JASHTE_FUNKSIONIT' && !imi && !rezervimiImNePerdorim && !tarifa) {
    html += '<p class="bosh">Tarifa e këtij parkingu nuk u ngarkua. Provo përsëri më vonë.</p>';
  }

  if (html.indexOf('id="forma-rezervo-vendin"') >= 0) {
    html = html.replace('<h3>Rezervo', '<label class="fusha">Automjeti<select name="automjetiId">' + automjetet.map(function (a) { return '<option value="' + a.id + '"' + (automjetiIm && automjetiIm.id === a.id ? ' selected' : '') + '>' + pastro(a.targa) + '</option>'; }).join('') + '</select></label><h3>Rezervo');
  }
  hapPanelin('vendi', 'Vendi ' + v.numri, html);

  if (merr('forma-rezervo-vendin')) {
    const forma = merr('forma-rezervo-vendin');
    const disponueshmeria = merr('rezervimi-disponueshmeria');
    const cmimi = merr('rezervimi-cmimi');
    async function perditesoParapamjen() {
      const gjendja = kontrolloIntervalinERezervimit(
        forma.elements.dataRezervimit.value,
        forma.elements.oraFillimit.value,
        forma.elements.oraMbarimit.value,
        rezervimetEVendit,
        tarifa
      );
      disponueshmeria.textContent = gjendja.mesazhi;
      cmimi.textContent = gjendja.cmimi === null ? '' : 'Çmimi i rezervimit: ' + euro(gjendja.cmimi);
      cmimi.classList.toggle('fshehur', gjendja.cmimi === null);
      if (gjendja.iLire) {
        try {
          const backend = await thirr('POST', '/rezervimet/cmimi', { vendiId: vendiId, automjetiId: automjetiIm && automjetiIm.id, dataRezervimit: forma.elements.dataRezervimit.value, oraFillimit: forma.elements.oraFillimit.value, oraMbarimit: forma.elements.oraMbarimit.value });
          cmimi.textContent = 'Cmimi i rezervimit: ' + euro(backend.cmimi);
          forma.dataset.cmimi = backend.cmimi;
        } catch (err) {
          disponueshmeria.textContent = err.message;
          cmimi.classList.add('fshehur');
        }
      }
      return gjendja;
    }
    forma.oninput = perditesoParapamjen;
    perditesoParapamjen();
  }

  if (merr('rezervo-vendin')) {
    const butoniRezervo = merr('rezervo-vendin');
    butoniRezervo.onclick = function () {
      const forma = merr('forma-rezervo-vendin');
      if (!forma) {
        mesazh('Formulari i rezervimit nuk u ngarkua. Provo përsëri.', true);
        return;
      }
      forma.hidden = false;
      butoniRezervo.hidden = true;
      forma.scrollIntoView({ behavior: 'smooth', block: 'start' });
      forma.elements.dataRezervimit.focus();
    };
  }
  if (merr('hap-qr-vendi')) {
    merr('hap-qr-vendi').onclick = function () { hapQR(imi.id); };
  }
  if (merr('largohu-nga-vendi')) {
    lidheButoninLargimit(merr('largohu-nga-vendi'), sesioniImNePerdorim.id);
  }
  if (merr('anulo-rezervimin-vendit')) {
    dyKlikime(merr('anulo-rezervimin-vendit'), 'Kliko prapë për ta anuluar', async function () {
      try {
        await thirr('POST', '/rezervimet/' + imi.id + '/anulo', { arsyeja: 'Anuluar nga paneli i vendit' });
        mesazh('Rezervimi u anulua.');
        await rifresko();
        mbyllPanelin();
      } catch (err) {
        mesazh(err.message, true);
      }
    });
  }
  if (merr('forma-rezervo-vendin')) {
    merr('forma-rezervo-vendin').onsubmit = async function (e) {
      e.preventDefault();
      const f = e.target;
      const intervali = kontrolloIntervalinERezervimit(
        f.elements.dataRezervimit.value,
        f.elements.oraFillimit.value,
        f.elements.oraMbarimit.value,
        rezervimetEVendit,
        tarifa
      );
      if (!intervali.iLire) {
        mesazh(intervali.mesazhi, true);
        return;
      }
      try {
        const r = await thirr('POST', '/rezervimet', {
          vendiId: vendiId,
          automjetiId: Number(f.elements.automjetiId.value),
          dataRezervimit: f.dataRezervimit.value,
          oraFillimit: f.oraFillimit.value,
          oraMbarimit: f.oraMbarimit.value,
        });
        mesazh('Vendi ' + v.numri + ' u rezervua për ' + r.oraFillimit + '–' + r.oraMbarimit + '. Çmimi: ' + euro(intervali.cmimi));
        await rifresko();
        hapPagesenERezervimit(r.id);
      } catch (err) {
        mesazh(err.message, true);
      }
    };
  }
}

function hapPagesenERezervimit(rezervimiId) {
  const r = rezervimiSipasId(rezervimiId);
  if (!r) return;
  const html = '<p>Automjeti: ' + pastro((automjetiSipasId(r.automjetiId) || {}).targa || '') + '</p>' +
    '<p class="shuma">Çmimi i rezervimit: ' + (r.cmimi === null || r.cmimi === undefined ? 'Nuk u përcaktua' : euro(r.cmimi)) + '</p>' +
    '<form id="forma-pageses-rezervimit" class="forma-paneli"><label class="fusha">Metoda<select name="metoda"><option value="CASH">Cash</option><option value="KARTELE">Card</option></select></label>' +
    '<label class="fusha fusha-karteles">4 shifrat e fundit të kartelës<input name="katerShifratEFundit" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" placeholder="4242"></label>' +
    '<button class="buton plote" type="submit">Konfirmo pagesën</button></form>';
  hapPanelin('pagesa', 'Pagesa e rezervimit', html);
  const forma = merr('forma-pageses-rezervimit');
  const fushaKarteles = forma.querySelector('.fusha-karteles');
  const shifrat = forma.elements.katerShifratEFundit;
  const ndryshoMetoden = function () {
    const meKartel = forma.elements.metoda.value === 'KARTELE';
    fushaKarteles.classList.toggle('fshehur', !meKartel);
    shifrat.required = meKartel;
    if (!meKartel) shifrat.value = '';
  };
  forma.elements.metoda.onchange = ndryshoMetoden;
  ndryshoMetoden();
  forma.onsubmit = async function (e) {
    e.preventDefault();
    const f = e.target;
    if (f.metoda.value === 'KARTELE' && !/^\d{4}$/.test(f.katerShifratEFundit.value)) {
      mesazh('Ju lutemi, vendosni 4 shifrat e fundit të kartelës.', true);
      return;
    }
    try {
      const teDhenat = { rezervimiId: rezervimiId, metoda: f.metoda.value };
      if (f.metoda.value === 'KARTELE') teDhenat.katerShifratEFundit = f.katerShifratEFundit.value;
      const p = await thirr('POST', '/pagesat/rezervim', teDhenat);
      mesazh(p.statusi === 'E_KRYER' ? 'Pagesa u krye me sukses.' : 'Pagesa nuk u krye.');
      mbyllPanelin();
      await rifresko();
    } catch (err) { mesazh(err.message, true); }
  };
}

// paneli me QR-ne e rezervimit; "Skano te sensori" e simulon sensorin qe e lexon
function hapQR(rezervimiId) {
  const r = rezervimiSipasId(rezervimiId);
  if (!r) return;
  const v = vendiSipasId(r.vendiId);
  const sesioni = r.statusi === 'NE_PERDORIM' && sesionet.find(function (s) {
    return s.gjendja === 'AKTIV' && s.rezervimiId === r.id;
  });
  let html = '<p class="nen">' + pastro(emriVendit(r.vendiId)) + ' · ' + r.dataRezervimit + ', ' + r.oraFillimit + '–' + r.oraMbarimit + '</p>';
  html += '<div class="kutia-qr">' + qrSvg('SMARTPARKING:' + r.kodi) + '<span class="kodi">' + pastro(r.kodi) + '</span></div>';
  html += '<p>Kur arrin te vendi <strong>' + pastro(v ? v.numri : '') + '</strong>, mbaje telefonin para sensorit. Sensori e lexon QR-në dhe e di që vendi është yti.</p>';
  if (r.statusi === 'AKTIV') {
    html += '<button type="button" class="buton plote" id="skano-qr">Skano te sensori i vendit ' + pastro(v ? v.numri : '') + '</button>';
    html += '<p class="ndihma-e-erret">Në këtë demo butoni e luan rolin e sensorit.</p>';
    html += '<button type="button" class="buton rrezik plote" id="anulo-rezervimin-qr">Anulo rezervimin</button>';
  } else if (r.statusi === 'NE_PERDORIM') {
    html += '<p class="bosh">Parkimi ka filluar dhe rezervimi nuk mund të anulohet.</p>';
    if (sesioni) {
      html += '<p class="ndihma-e-erret">Kur makina të jetë larguar, përfundo parkimin. Pagesa llogaritet deri në atë moment.</p>';
      html += '<button type="button" class="buton rrezik plote" id="largohu-nga-vendi">Largohu nga parkingu</button>';
    } else {
      html += '<p class="bosh">Sesioni aktiv nuk u gjet. Rifresko faqen dhe provo përsëri.</p>';
    }
  } else {
    html += '<p class="bosh">Ky rezervim është ' + tekstiGjendjes(r.statusi, true) + '.</p>';
  }
  hapPanelin('qr', 'QR e rezervimit', html);

  if (merr('skano-qr')) {
    merr('skano-qr').onclick = async function () {
      try {
        await thirr('POST', '/sesionet/skano', { vendiId: r.vendiId, kodi: r.kodi }, { 'x-sensor-key': CELESI_SENSORIT });
        mesazh('Sensori e njohu QR-në: vendi ' + (v ? v.numri : '') + ' është yti. Je i parkuar.');
        mbyllPanelin();
        rifresko();
      } catch (err) {
        mesazh(err.message, true);
      }
    };
  }
  if (merr('anulo-rezervimin-qr')) {
    dyKlikime(merr('anulo-rezervimin-qr'), 'Kliko prapë për ta anuluar', async function () {
      try {
        await thirr('POST', '/rezervimet/' + r.id + '/anulo', { arsyeja: 'Anuluar nga QR-ja' });
        mesazh('Rezervimi u anulua.');
        await rifresko();
        mbyllPanelin();
      } catch (err) {
        mesazh(err.message, true);
      }
    });
  }
  if (merr('largohu-nga-vendi')) {
    lidheButoninLargimit(merr('largohu-nga-vendi'), sesioni.id);
  }
}

// lista "Rezervimet e mia"
function shfaqRezervimetEMia() {
  const lista = merr('lista-rezervimeve');
  const teMiat = rezervimet.filter(function (r) { return r.perdoruesiId === perdoruesi.id; }).reverse();
  if (teMiat.length === 0) {
    lista.innerHTML = '<li class="bosh">Nuk ke rezervime. Hap "Gjej parking" dhe kliko një vend.</li>';
    return;
  }
  // mos e rishkruaj listen derisa shoferi po zgjedh vonesen
  if (lista.contains(document.activeElement) && document.activeElement.matches('select')) return;

  let html = '';
  for (const r of teMiat) {
    html += '<li><span class="kryesor">' + pastro(emriVendit(r.vendiId)) + ' ' + tekstiGjendjes(r.statusi, true) + '</span>';
    html += '<div class="veprimet">';
    if (r.statusi === 'AKTIV') {
      html += '<button type="button" class="buton vogel" data-qr="' + r.id + '">QR</button>';
      html += zgjedhjaEVonese(r);
      html += '<button type="button" class="buton rrezik vogel" data-anulo="' + r.id + '">Anulo</button>';
    }
    html += '</div>';
    let koha = r.dataRezervimit + ', ' + r.oraFillimit + '–' + r.oraMbarimit;
    if (r.minutaVonese > 0) koha += ' · vonohet ' + r.minutaVonese + ' min';
    html += '<span class="dyte">' + koha + '</span></li>';
  }
  lista.innerHTML = html;

  lista.querySelectorAll('[data-qr]').forEach(function (b) {
    b.onclick = function () { hapQR(Number(b.dataset.qr)); };
  });
  lista.querySelectorAll('[data-vonesa]').forEach(function (zgjedhja) {
    zgjedhja.onchange = async function () {
      zgjedhja.blur();
      try {
        await thirr('POST', '/rezervimet/' + zgjedhja.dataset.vonesa + '/vonesa', { minuta: Number(zgjedhja.value) });
        mesazh(zgjedhja.value === '0' ? 'Vonesa u hoq.' : 'U njoftua vonesa: ' + zgjedhja.value + ' minuta.');
      } catch (err) {
        mesazh(err.message, true);
      }
      rifresko();
    };
  });
  lista.querySelectorAll('[data-anulo]').forEach(function (b) {
    dyKlikime(b, 'Kliko prapë', async function () {
      try {
        await thirr('POST', '/rezervimet/' + b.dataset.anulo + '/anulo', { arsyeja: 'Anuluar nga faqja' });
        mesazh('Rezervimi u anulua.');
        rifresko();
      } catch (err) {
        mesazh(err.message, true);
      }
    });
  });
}

// lista me minutat e vonese (max 2 ore)
function zgjedhjaEVonese(r) {
  const minutat = [0, 15, 30, 45, 60, 90, 120];
  let html = '<select class="vonesa" data-vonesa="' + r.id + '" aria-label="Sa do të vonohesh">';
  for (const m of minutat) {
    const teksti = m === 0 ? 'Pa vonesë' : 'Vonohem ' + m + ' min';
    const zgjedhur = (r.minutaVonese || 0) === m ? ' selected' : '';
    html += '<option value="' + m + '"' + zgjedhur + '>' + teksti + '</option>';
  }
  html += '</select>';
  return html;
}

// STAFI pasqyra me harte dhe paneli i vendit

function shfaqParkingjetPerStafin() {
  if (!parkinguStafit || !parkinguSipasId(parkinguStafit)) parkinguStafit = parkingjet.length > 0 ? parkingjet[0].id : null;

  let html = '';
  for (const p of parkingjet) {
    const pm = permbledhjaEParkingut(p);
    html += '<button type="button" class="cipi' + (p.id === parkinguStafit ? ' aktive' : '') + '" data-parkingu="' + p.id + '" aria-pressed="' + (p.id === parkinguStafit) + '">' +
      pastro(p.emri) + ' <small>' + pastro(p.lagjja || '') + ' · ' + pm.lira + '/' + pm.gjithsej + '</small></button>';
  }
  merr('parkingjet-staf').innerHTML = html || '<p class="bosh">S\'ka parkingje. Shtoji te "Administrimi".</p>';
  merr('parkingjet-staf').querySelectorAll('[data-parkingu]').forEach(function (b) {
    b.onclick = function () {
      parkinguStafit = Number(b.dataset.parkingu);
      mbyllPanelin();
      shfaqPasqyren();
    };
  });
}

function shfaqPasqyren() {
  shfaqParkingjetPerStafin();
  const p = parkinguSipasId(parkinguStafit);
  merr('titulli-hartes').textContent = p ? p.emri : 'Harta e parkingut';
  merr('adresa-hartes').textContent = p ? p.adresa + ', ' + (p.lagjja || '') + ' · kapaciteti ' + p.kapaciteti + ' · orari ' + p.orari : '';
  merr('shto-zone').disabled = !p;

  // treguesit per parkingun e zgjedhur
  const pm = p ? permbledhjaEParkingut(p) : { lira: 0, gjithsej: 0, zonat: [] };
  let rez = 0, zene = 0, prish = 0;
  for (const z of pm.zonat) {
    rez += z.teRezervuara;
    zene += z.teZena;
    prish += z.jashteFunksionit;
  }
  merr('t-lira').innerHTML = pm.lira + '<small> / ' + pm.gjithsej + '</small>';
  merr('t-lira-shenim').textContent = pm.zonaMeVend + ' nga ' + pm.zonat.length + ' zona kanë vend';
  merr('t-rez').textContent = rez;
  merr('t-rez-shenim').textContent = 'me rezervim aktiv';
  merr('t-brenda').textContent = zene;
  merr('t-brenda-shenim').textContent = 'makina në vend tani';
  merr('t-prish').textContent = prish;
  merr('t-prish-shenim').textContent = prish > 0 ? 'sensorë për t\'u rregulluar' : 'Të gjithë sensorët punojnë';

  if (p) vizatoHarten('harta-staf', p.id, true);
  else merr('harta-staf').innerHTML = '';
}

// paneli anash kur stafi klikon nje vend (A1, B2...)
function hapVendinPerStafin(vendiId) {
  const v = vendiSipasId(vendiId);
  if (!v) {
    mbyllPanelin();
    return;
  }
  vendiZgjedhur = vendiId;
  vizatoHarten('harta-staf', parkinguStafit, true);

  const z = zonaSipasId(v.zonaId);
  const p = parkinguIVendit(v);
  const s = sesioniAktivIVendit(v.id);

  let html = '<p class="nen">' + pastro(p ? p.emri : '') + ' · Zona ' + pastro(z ? z.emri : '') + ' · sensori #' + v.sensoriId + '</p>';
  html += '<dl class="te-dhenat"><dt>Gjendja</dt><dd>' + tekstiGjendjes(v.statusi) + '</dd>' +
    '<dt>Lloji</dt><dd>' + tekstiLlojit(v.lloji) + '</dd>' +
    '<dt>Sensori</dt><dd>' + (v.statusi === 'JASHTE_FUNKSIONIT' ? '<span class="gjendja E_DESHTUAR">me defekt</span>' : '<span class="gjendja AKTIV">punon</span>') + '</dd></dl>';

  // makina qe eshte brenda tani
  if (s) {
    const a = s.automjetiId ? automjetiSipasId(s.automjetiId) : null;
    const pr = s.perdoruesiId ? perdoruesiSipasId(s.perdoruesiId) : null;
    const r = s.rezervimiId ? rezervimiSipasId(s.rezervimiId) : null;
    html += '<h3>Kush është brenda</h3><dl class="te-dhenat">' +
      '<dt>Makina</dt><dd>' + (a ? pastro(a.targa) + (a.marka ? ', ' + pastro(a.marka) : '') + (a.ngjyra ? ', ' + pastro(a.ngjyra) : '') : 'e panjohur (pa rezervim)') + '</dd>' +
      '<dt>Shoferi</dt><dd>' + (pr ? pastro(pr.emri + ' ' + pr.mbiemri) : '–') + '</dd>' +
      '<dt>Erdhi</dt><dd>' + dataDheOra(s.hyrja) + '</dd>' +
      '<dt>Ka qëndruar</dt><dd><strong>' + kohezgjatja(minutatMes(s.hyrja)) + '</strong></dd>' +
      '<dt>Do të qëndrojë deri</dt><dd>' + (r ? r.oraMbarimit + ' (sipas rezervimit)' : 'pa orar të caktuar') + '</dd></dl>';
  }

  // rezervimet e vendit
  const teVendit = rezervimet.filter(function (r) { return r.vendiId === v.id && (r.statusi === 'AKTIV' || r.statusi === 'NE_PERDORIM'); });
  html += '<h3>Rezervimet e vendit</h3>';
  if (teVendit.length === 0) {
    html += '<p class="bosh">Asnjë rezervim i hapur.</p>';
  } else {
    html += '<ul class="lista-e-vogel">';
    for (const r of teVendit) {
      const pr = perdoruesiSipasId(r.perdoruesiId);
      html += '<li><strong>' + r.dataRezervimit + ', ' + r.oraFillimit + '–' + r.oraMbarimit + '</strong> ' + tekstiGjendjes(r.statusi, true) +
        '<br><span class="zbehte">' + (pr ? pastro(pr.emri + ' ' + pr.mbiemri) : 'Shoferi #' + r.perdoruesiId) + (r.minutaVonese ? ' · vonohet ' + r.minutaVonese + ' min' : '') + '</span></li>';
    }
    html += '</ul>';
  }

  // veprimet
  html += '<h3>Çka do të bësh?</h3><div class="rrjeta-veprimeve">';
  if (v.statusi !== 'I_ZENE' && v.statusi !== 'JASHTE_FUNKSIONIT') {
    html += '<button type="button" class="buton vije" id="v-zene">Shëno të zënë</button>';
  }
  if (v.statusi === 'I_ZENE') {
    html += '<button type="button" class="buton vije" id="v-lire">Shëno të lirë</button>';
  }
  if (v.statusi !== 'JASHTE_FUNKSIONIT') {
    html += '<button type="button" class="buton vije rrezik" id="v-defekt">Sensori u prish</button>';
  } else {
    html += '<button type="button" class="buton vije" id="v-riparim">Sensori u rregullua</button>';
  }
  html += '</div>';

  if (eshteAdmin()) {
    html += '<form id="forma-vendit" class="forma-paneli">' +
      '<h3>Ndrysho vendin</h3>' +
      '<div class="rresht">' +
      '<label class="fusha">Numri<input name="numri" value="' + pastro(v.numri) + '" required></label>' +
      '<label class="fusha">Lloji<select name="lloji">' +
      '<option value="STANDARD"' + (v.lloji === 'STANDARD' ? ' selected' : '') + '>Standard</option>' +
      '<option value="ELEKTRIK"' + (v.lloji === 'ELEKTRIK' ? ' selected' : '') + '>Elektrik</option>' +
      '<option value="AFTESI_TE_KUFIZUARA"' + (v.lloji === 'AFTESI_TE_KUFIZUARA' ? ' selected' : '') + '>Aftësi të kufizuara</option>' +
      '</select></label></div>' +
      '<button class="buton vije plote" type="submit">Ruaj ndryshimet</button>' +
      '</form>' +
      '<button type="button" class="buton rrezik plote" id="v-fshi">Fshi vendin ' + pastro(v.numri) + '</button>';
  }

  hapPanelin('vendi', 'Vendi ' + v.numri, html);

  // te gjitha veprimet perfundojne njesoj: rifresko dhe rihap panelin
  async function bej(veprimi, mesazhi) {
    try {
      await veprimi();
      mesazh(mesazhi);
      await rifresko();
      if (vendiSipasId(vendiId)) hapVendinPerStafin(vendiId);
      else mbyllPanelin();
    } catch (err) {
      mesazh(err.message, true);
    }
  }

  if (merr('v-zene')) merr('v-zene').onclick = function () {
    bej(function () { return thirr('POST', '/vendet/' + v.id + '/zenia', { iZene: true }); }, 'Vendi ' + v.numri + ' u shënua i zënë.');
  };
  if (merr('v-lire')) merr('v-lire').onclick = function () {
    bej(function () { return thirr('POST', '/vendet/' + v.id + '/zenia', { iZene: false }); }, 'Vendi ' + v.numri + ' u lirua.');
  };
  if (merr('v-defekt')) merr('v-defekt').onclick = function () {
    bej(function () { return thirr('POST', '/vendet/sensoret/' + v.sensoriId + '/defekt'); }, 'Vendi ' + v.numri + ' doli jashtë funksionit.');
  };
  if (merr('v-riparim')) merr('v-riparim').onclick = function () {
    bej(function () { return thirr('POST', '/vendet/sensoret/' + v.sensoriId + '/riparim'); }, 'Sensori i vendit ' + v.numri + ' u rregullua.');
  };
  if (merr('forma-vendit')) merr('forma-vendit').onsubmit = function (e) {
    e.preventDefault();
    const f = e.target;
    bej(function () { return thirr('PATCH', '/vendet/' + v.id, { numri: f.numri.value, lloji: f.lloji.value }); }, 'Vendi u ndryshua.');
  };
  if (merr('v-fshi')) {
    dyKlikime(merr('v-fshi'), 'Kliko prapë për ta fshirë', function () {
      bej(function () { return thirr('DELETE', '/vendet/' + v.id); }, 'Vendi ' + v.numri + ' u fshi.');
    });
  }
}

// admini shton nje vend ne fund te zones (p.sh. A5)
async function shtoVendNeZone(zonaId) {
  const z = zonaSipasId(zonaId);
  const ekzistuese = vendet.filter(function (v) { return v.zonaId === zonaId; });
  let maks = 0;
  for (const v of ekzistuese) {
    const n = parseInt(String(v.numri).replace(/\D/g, ''), 10);
    if (n > maks) maks = n;
  }
  try {
    const v = await thirr('POST', '/vendet', { zonaId: zonaId, numri: z.emri + (maks + 1) });
    mesazh('U shtua vendi ' + v.numri + '.');
    rifresko();
  } catch (err) {
    mesazh(err.message, true);
  }
}

// paneli per zone te re: emri, kati dhe sa vende
merr('shto-zone').onclick = function () {
  const p = parkinguSipasId(parkinguStafit);
  if (!p) return;
  const shkronjat = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const teZena = p.zonat.map(function (z) { return z.emri; });
  let emri = '';
  for (const s of shkronjat) {
    if (!teZena.includes(s)) {
      emri = s;
      break;
    }
  }

  const html = '<p class="nen">' + pastro(p.emri) + '</p>' +
    '<form id="forma-zones" class="forma-paneli">' +
    '<div class="rresht">' +
    '<label class="fusha">Emri i zonës<input name="emri" value="' + emri + '" required></label>' +
    '<label class="fusha">Kati<input name="kati" type="number" value="0"></label>' +
    '</div>' +
    '<div class="rresht">' +
    '<label class="fusha">Sa vende<input name="sa" type="number" min="1" max="20" value="4" required></label>' +
    '<label class="fusha">Lloji<select name="lloji"><option value="STANDARD">Standard</option><option value="ELEKTRIK">Elektrik</option><option value="AFTESI_TE_KUFIZUARA">Aftësi të kufizuara</option></select></label>' +
    '</div>' +
    '<button class="buton plote" type="submit">Shto zonën</button>' +
    '</form>';
  hapPanelin('zona', 'Zonë e re', html);

  merr('forma-zones').onsubmit = async function (e) {
    e.preventDefault();
    const f = e.target;
    try {
      const zona = await thirr('POST', '/vendet/zonat', { parkinguId: p.id, emri: f.emri.value, kati: Number(f.kati.value) });
      const sa = Number(f.sa.value);
      for (let i = 1; i <= sa; i++) {
        await thirr('POST', '/vendet', { zonaId: zona.id, numri: zona.emri + i, lloji: f.lloji.value });
      }
      mesazh('Zona ' + zona.emri + ' u shtua me ' + sa + ' vende.');
      mbyllPanelin();
      rifresko();
    } catch (err) {
      mesazh(err.message, true);
      rifresko();
    }
  };
};

// tabela e te gjitha rezervimeve per stafin
merr('filtri-rezervimeve').onchange = function () { shfaqRezervimetPerStafin(); };

function shfaqRezervimetPerStafin() {
  const tabela = merr('tabela-rezervimeve');
  const filtri = merr('filtri-rezervimeve').value;
  const lista = rezervimet.filter(function (r) { return !filtri || r.statusi === filtri; }).reverse();
  if (lista.length === 0) {
    tabela.innerHTML = '<tbody><tr><td class="bosh">Asnjë rezervim.</td></tr></tbody>';
    return;
  }
  let html = '<thead><tr><th>Shoferi</th><th>Makina</th><th>Vendi</th><th>Data</th><th>Ora</th><th>Vonesa</th><th>Statusi</th><th></th></tr></thead><tbody>';
  for (const r of lista) {
    const p = perdoruesiSipasId(r.perdoruesiId);
    const a = automjetet.find(function (x) { return x.perdoruesiId === r.perdoruesiId; });
    html += '<tr><td>' + (p ? pastro(p.emri + ' ' + p.mbiemri) : '#' + r.perdoruesiId) + '</td>' +
      '<td>' + (a ? pastro(a.targa) : '–') + '</td>' +
      '<td>' + pastro(emriVendit(r.vendiId)) + '</td>' +
      '<td>' + r.dataRezervimit + '</td>' +
      '<td>' + r.oraFillimit + '–' + r.oraMbarimit + '</td>' +
      '<td>' + (r.minutaVonese ? r.minutaVonese + ' min' : '–') + '</td>' +
      '<td>' + tekstiGjendjes(r.statusi, true) + '</td><td class="veprimi">';
    if (r.statusi === 'AKTIV') html += '<button type="button" class="buton vogel rrezik" data-anulo="' + r.id + '">Anulo</button>';
    html += '</td></tr>';
  }
  tabela.innerHTML = html + '</tbody>';
  tabela.querySelectorAll('[data-anulo]').forEach(function (b) {
    dyKlikime(b, 'Kliko prapë', async function () {
      try {
        await thirr('POST', '/rezervimet/' + b.dataset.anulo + '/anulo', { arsyeja: 'Anuluar nga stafi' });
        mesazh('Rezervimi u anulua.');
        rifresko();
      } catch (err) {
        mesazh(err.message, true);
      }
    });
  });
}

// ADMINI: parkingjet (perdoruesit jane te llogaria.js)

function shfaqParkingjetPerAdminin() {
  const tabela = merr('tabela-parkingjeve');
  let html = '<thead><tr><th>Emri</th><th>Lagjja</th><th>Adresa</th><th>Zonat</th><th>Vende të lira</th><th>Orari</th><th></th></tr></thead><tbody>';
  for (const p of parkingjet) {
    const pm = permbledhjaEParkingut(p);
    html += '<tr><td><strong>' + pastro(p.emri) + '</strong></td><td>' + pastro(p.lagjja || '–') + '</td><td>' + pastro(p.adresa) + '</td>' +
      '<td>' + pm.zonat.map(function (z) { return pastro(z.zona); }).join(', ') + '</td>' +
      '<td>' + pm.lira + ' / ' + pm.gjithsej + ' <span class="zbehte">(kap. ' + p.kapaciteti + ')</span></td>' +
      '<td>' + pastro(p.orari) + '</td>' +
      '<td class="veprimi"><button type="button" class="buton vogel vije" data-shiko="' + p.id + '">Harta</button>' +
      '<button type="button" class="buton vogel rrezik" data-fshi="' + p.id + '">Fshi</button></td></tr>';
  }
  tabela.innerHTML = html + '</tbody>';

  tabela.querySelectorAll('[data-shiko]').forEach(function (b) {
    b.onclick = function () {
      parkinguStafit = Number(b.dataset.shiko);
      hapFaqen('pasqyra');
      shfaqPasqyren();
    };
  });
  tabela.querySelectorAll('[data-fshi]').forEach(function (b) {
    dyKlikime(b, 'Kliko prapë', async function () {
      try {
        await thirr('DELETE', '/vendet/parkingjet/' + b.dataset.fshi);
        mesazh('Parkingu u fshi.');
        rifresko();
      } catch (err) {
        mesazh(err.message, true);
      }
    });
  });

  merr('lista-lagjeve').innerHTML = lagjet().map(function (l) { return '<option value="' + pastro(l) + '">'; }).join('');
}

merr('forma-parkingut').onsubmit = async function (e) {
  e.preventDefault();
  const f = e.target;
  try {
    const p = await thirr('POST', '/vendet/parkingjet', {
      emri: f.emri.value,
      adresa: f.adresa.value,
      lagjja: f.lagjja.value,
      kapaciteti: Number(f.kapaciteti.value),
      orari: f.orari.value || undefined,
    });
    // tarifa standarde, qe parkingu te mund te paguhet menjehere
    await thirr('PUT', '/pagesat/tarifat/' + p.id, { emertimi: 'Standarde', cmimiPerOre: 1, cmimiDitor: 8, cmimiMujor: 120 });
    mesazh('Parkingu ' + p.emri + ' u shtua. Hap hartën dhe shto zonat.');
    f.reset();
    parkinguStafit = p.id;
    rifresko();
  } catch (err) {
    mesazh(err.message, true);
  }
};
