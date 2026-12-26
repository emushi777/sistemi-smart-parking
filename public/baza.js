// Pjeset e perbashketa te faqes: te dhenat, funksionet ndihmese, thirrjet ne API,
// menyja, paneli anash, QR dhe rifreskimi cdo 5 sekonda.
// Faqet e moduleve jane te app.js dhe te llogaria.js, pagesat.js.

const API = '/api';
const CELESI_SENSORIT = 'sensor-demo-key'; // sensori demo (ne realitet celesin e ka pajisja)

let token = null;
let perdoruesi = null;

// te dhenat qe vijne nga serveri
let parkingjet = [];
let vendet = [];
let zonat = [];          // disponueshmeria per secilen zone
let rezervimet = [];
let sesionet = [];
let pagesat = [];
let perdoruesit = [];    // vetem per stafin
let automjetet = [];     // vetem per stafin
let automjetiIm = null;  // vetem per shoferin

// cka ka zgjedhur perdoruesi ne faqe
let lagjjaZgjedhur = null;
let parkinguShoferit = null;
let parkinguStafit = null;
let vendiZgjedhur = null;
let paneliHapur = null;      // 'vendi', 'qr', 'pagesa', 'zona'
let statusetEVjetra = {};    // per animacionin kur hyn makina

// ----- funksione ndihmese -----

function merr(id) {
  return document.getElementById(id);
}

// e ruan tekstin qe te mos futet html i panjohur ne faqe
function pastro(tekst) {
  if (tekst === null || tekst === undefined) return '';
  return String(tekst).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function eshteStaf() {
  return perdoruesi && perdoruesi.roli === 'ADMIN';
}

function eshteAdmin() {
  return perdoruesi && perdoruesi.roli === 'ADMIN';
}

function mundTeRezervoje() {
  return perdoruesi && perdoruesi.roli === 'SHOFER';
}

function dyShifra(n) {
  return n < 10 ? '0' + n : '' + n;
}

function ora(data) {
  if (!data) return '';
  const d = new Date(data);
  return dyShifra(d.getHours()) + ':' + dyShifra(d.getMinutes());
}

function dataDheOra(data) {
  if (!data) return '';
  const d = new Date(data);
  return dyShifra(d.getDate()) + '.' + dyShifra(d.getMonth() + 1) + ' ' + ora(data);
}

function dataSot() {
  const d = new Date();
  return d.getFullYear() + '-' + dyShifra(d.getMonth() + 1) + '-' + dyShifra(d.getDate());
}

function euro(shuma) {
  return (Math.round(shuma * 100) / 100).toFixed(2) + ' €';
}

// sa minuta ka mes dy kohe (nese s'ka dalje, deri tani)
function minutatMes(nga, deri) {
  const fund = deri ? new Date(deri) : new Date();
  return Math.max(0, Math.round((fund - new Date(nga)) / 60000));
}

// 135 -> "2 orë 15 min"
function kohezgjatja(minuta) {
  if (minuta < 60) return minuta + ' min';
  const oret = Math.floor(minuta / 60);
  const min = minuta % 60;
  return oret + ' orë' + (min > 0 ? ' ' + min + ' min' : '');
}

function tekstiGjendjes(g, eshteRezervim) {
  // PERFUNDUAR te rezervimi do me thene qe u krye, te qendrimi qe s'eshte paguar ende
  if (eshteRezervim && g === 'PERFUNDUAR') {
    return '<span class="gjendja I_PAGUAR">përfunduar</span>';
  }
  const tekstet = {
    AKTIV: 'aktiv', NE_PERDORIM: 'në përdorim', PERFUNDUAR: 'pa paguar', ANULUAR: 'anuluar',
    SKADUAR: 'skaduar', I_PAGUAR: 'paguar', E_KRYER: 'e kryer', E_DESHTUAR: 'dështoi',
    E_RIMBURSUAR: 'rimbursuar', NE_PRITJE: 'në pritje',
    I_LIRE: 'i lirë', I_REZERVUAR: 'i rezervuar', I_ZENE: 'i zënë', JASHTE_FUNKSIONIT: 'jashtë funksionit',
  };
  return '<span class="gjendja ' + g + '">' + (tekstet[g] || g) + '</span>';
}

function tekstiLlojit(lloji) {
  if (lloji === 'ELEKTRIK') return 'Për makina elektrike';
  if (lloji === 'AFTESI_TE_KUFIZUARA') return 'Për persona me aftësi të kufizuara';
  return 'Standard';
}

// ----- kerkimet ne te dhenat qe i kemi -----

function vendiSipasId(id) {
  return vendet.find(function (v) { return v.id === id; }) || null;
}

function zonaSipasId(id) {
  for (const p of parkingjet) {
    for (const z of p.zonat) {
      if (z.id === id) return z;
    }
  }
  return null;
}

function parkinguSipasId(id) {
  return parkingjet.find(function (p) { return p.id === id; }) || null;
}

function parkinguIVendit(vendi) {
  const zona = zonaSipasId(vendi.zonaId);
  return zona ? parkinguSipasId(zona.parkinguId) : null;
}

// "Parkingu Qendror · A2"
function emriVendit(vendiId) {
  const v = vendiSipasId(vendiId);
  if (!v) return 'Vendi #' + vendiId;
  const p = parkinguIVendit(v);
  return (p ? p.emri + ' · ' : '') + v.numri;
}

function automjetiSipasId(id) {
  return automjetet.find(function (a) { return a.id === id; }) || null;
}

function perdoruesiSipasId(id) {
  return perdoruesit.find(function (p) { return p.id === id; }) || null;
}

function rezervimiSipasId(id) {
  return rezervimet.find(function (r) { return r.id === id; }) || null;
}

function sesioniAktivIVendit(vendiId) {
  return sesionet.find(function (s) { return s.vendiId === vendiId && s.gjendja === 'AKTIV'; }) || null;
}

// mesazhi i vogel poshte ne faqe
let kohaMesazhit;
function mesazh(tekst, gabim) {
  const div = merr('njoftimi');
  div.textContent = tekst;
  div.classList.toggle('gabim', !!gabim);
  div.classList.add('shfaq');
  clearTimeout(kohaMesazhit);
  kohaMesazhit = setTimeout(function () { div.classList.remove('shfaq'); }, 4000);
}

// thirrja e API-se
async function thirr(metoda, url, te_dhenat, headers) {
  const opsionet = { method: metoda, headers: headers || {} };
  if (token) opsionet.headers['Authorization'] = 'Bearer ' + token;
  if (te_dhenat) {
    opsionet.headers['Content-Type'] = 'application/json';
    opsionet.body = JSON.stringify(te_dhenat);
  }

  const pergjigja = await fetch(API + url, opsionet);
  let rezultati = {};
  try {
    rezultati = await pergjigja.json();
  } catch (e) {
    rezultati = {};
  }

  if (pergjigja.status === 401 && token && !url.startsWith('/auth') && !headers) {
    dil();
    throw new Error('Sesioni skadoi, kyçu përsëri.');
  }
  // 402 = pagesa deshtoi, ate e trajtojme vete
  if (!pergjigja.ok && pergjigja.status !== 402) {
    throw new Error(rezultati.gabim || 'Gabim ' + pergjigja.status);
  }
  return rezultati;
}

// kycja, regjistrimi dhe dalja jane te llogaria.js (Ema)

// ----- faqja kryesore dhe menyja -----

const titujt = {
  gjej: ['Gjej parking', 'Zgjidh lagjen, parkingun dhe vendin.'],
  pasqyra: ['Parkingjet', 'Shiko gjendjen e parkingjeve tani. Kliko një vend për ta ndryshuar.'],
  rezervimet: ['Rezervimet', ''],
  pagesat: ['Qëndrimet & pagesat', ''],
  statistikat: ['Statistikat', 'Zënia, rezervimet dhe të ardhurat.'],
  administrimi: ['Administrimi', 'Parkingjet dhe përdoruesit.'],
};

function shfaqFaqen() {
  const kycur = token !== null;
  merr('hyrja').classList.toggle('fshehur', kycur);
  merr('aplikacioni').classList.toggle('fshehur', !kycur);
  if (!kycur) return;

  merr('emri-perdoruesit').textContent = perdoruesi.emri + ' ' + perdoruesi.mbiemri;
  const rolet = { SHOFER: 'Shofer', ADMIN: 'Administrator' };
  merr('roli').textContent = rolet[perdoruesi.roli];

  // cka sheh secili rol
  document.querySelectorAll('.vetem-shofer').forEach(function (el) { el.classList.toggle('fshehur', !mundTeRezervoje()); });
  document.querySelectorAll('.vetem-stafi').forEach(function (el) { el.classList.toggle('fshehur', !eshteStaf()); });
  document.querySelectorAll('.vetem-admin').forEach(function (el) { el.classList.toggle('fshehur', !eshteAdmin()); });

  hapFaqen(eshteStaf() ? 'pasqyra' : 'gjej');
  rifresko();
}

function hapFaqen(emri) {
  document.querySelectorAll('.menyja').forEach(function (b) {
    b.classList.toggle('aktive', b.dataset.pamja === emri);
  });
  document.querySelectorAll('.pamja').forEach(function (faqja) {
    faqja.classList.toggle('aktive', faqja.id === emri);
  });
  merr('titulli-faqes').textContent = titujt[emri][0];
  let nentitulli = titujt[emri][1];
  if (emri === 'rezervimet') nentitulli = eshteStaf() ? 'Rezervimet e të gjithë shoferëve.' : 'Rezervimet e tua dhe kodet QR.';
  if (emri === 'pagesat') nentitulli = eshteStaf() ? 'Sa qëndroi çdo makinë dhe sa u pagua.' : 'Sa ke qëndruar dhe sa ke paguar.';
  merr('nentitulli-faqes').textContent = nentitulli;
  mbyllPanelin();
  window.scrollTo(0, 0);
}

document.querySelectorAll('[data-pamja]').forEach(function (b) {
  b.onclick = function () { hapFaqen(b.dataset.pamja); };
});

merr('logo-kryesore').onclick = function () {
  hapFaqen(eshteStaf() ? 'pasqyra' : 'gjej');
};

// ----- paneli anash (djathtas) -----

function hapPanelin(lloji, titulli, html) {
  paneliHapur = lloji;
  merr('titulli-panelit').textContent = titulli;
  merr('permbajtja-panelit').innerHTML = html;
  merr('paneli-anash').hidden = false;
  document.body.classList.add('me-panel');
}

function mbyllPanelin() {
  paneliHapur = null;
  vendiZgjedhur = null;
  merr('paneli-anash').hidden = true;
  document.body.classList.remove('me-panel');
  document.querySelectorAll('.vendi.zgjedhur').forEach(function (b) { b.classList.remove('zgjedhur'); });
}

merr('mbyll-panelin').onclick = mbyllPanelin;
document.addEventListener('keydown', function (e) {
  if (e.key === 'Escape' && paneliHapur) mbyllPanelin();
});

// butoni qe kerkon dy klikime (p.sh. fshirja), pa dritare konfirmimi
function dyKlikime(butoni, tekstiIDyte, veprimi) {
  butoni.onclick = function () {
    if (butoni.dataset.gati === 'po') {
      veprimi();
      return;
    }
    butoni.dataset.gati = 'po';
    butoni.textContent = tekstiIDyte;
    setTimeout(function () {
      butoni.dataset.gati = '';
    }, 4000);
  };
}

// ----- QR -----

// vizaton QR-ne si SVG nga teksti
function qrSvg(teksti) {
  if (!window.krijoQR) return '<p class="bosh">QR nuk u ngarkua.</p>';
  const m = window.krijoQR(teksti);
  const n = m.length;
  let katroret = '';
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (m[r][c]) katroret += 'M' + (c + 4) + ' ' + (r + 4) + 'h1v1h-1z';
    }
  }
  return '<svg class="qr" viewBox="0 0 ' + (n + 8) + ' ' + (n + 8) + '" role="img" aria-label="Kodi QR ' + pastro(teksti) + '">' +
    '<rect width="100%" height="100%" fill="#fff"/><path d="' + katroret + '" fill="#111"/></svg>';
}

// =====================================================================
// RIFRESKIMI
// =====================================================================

function numeruesit() {
  const aktive = rezervimet.filter(function (r) { return r.statusi === 'AKTIV'; }).length;
  const paPaguar = sesionet.filter(function (s) {
    return s.gjendja === 'PERFUNDUAR' && !pagesat.some(function (p) { return p.sesioniId === s.id && p.statusi === 'E_KRYER'; });
  }).length + pagesat.filter(function (p) { return p.statusi === 'NE_PRITJE'; }).length;
  merr('nr-rezervimeve').textContent = aktive;
  merr('nr-rezervimeve').classList.toggle('fshehur', aktive === 0);
  merr('nr-per-pagese').textContent = paPaguar;
  merr('nr-per-pagese').classList.toggle('fshehur', paPaguar === 0);
}

let dukeRifreskuar = false;

async function rifresko() {
  if (!token || dukeRifreskuar) return;
  dukeRifreskuar = true;
  try {
    parkingjet = await thirr('GET', '/vendet/parkingjet');
    vendet = await thirr('GET', '/vendet');
    zonat = await thirr('GET', '/vendet/disponueshmeria');
    rezervimet = await thirr('GET', '/rezervimet');
    sesionet = await thirr('GET', '/sesionet');
    pagesat = await thirr('GET', '/pagesat');

    if (eshteStaf()) {
      perdoruesit = await thirr('GET', '/auth/perdoruesit');
      automjetet = await thirr('GET', '/rezervimet/automjetet');
      shfaqPasqyren();
      shfaqRezervimetPerStafin();
      if (eshteAdmin()) {
        shfaqParkingjetPerAdminin();
        shfaqPerdoruesit();
      } else if (mundTeRezervoje()) {
        try {
          automjetiIm = await thirr('GET', '/rezervimet/automjeti');
        } catch (e) {
          automjetiIm = null;
          if (e.message !== 'Nuk keni automjet të regjistruar') mesazh(e.message, true);
        }
        shfaqPerShoferin();
        shfaqRezervimetEMia();
      }
    } else {
      try {
        automjetet = await thirr('GET', '/rezervimet/automjetet-e-mia');
        automjetiIm = automjetet[0] || null;
      } catch (e) {
        automjetiIm = null;
        if (e.message !== 'Nuk keni automjet të regjistruar') mesazh(e.message, true);
      }
      automjetet = automjetet || [];
      shfaqPerShoferin();
      shfaqRezervimetEMia();
    }
    if (typeof shfaqSesionet === 'function') shfaqSesionet();
    if (typeof shfaqPagesat === 'function') shfaqPagesat();
    numeruesit();

    // ruajme statuset per animacionin heren tjeter
    statusetEVjetra = {};
    for (const v of vendet) statusetEVjetra[v.id] = v.statusi;
  } catch (err) {
    if (token) mesazh(err.message, true);
  }
  dukeRifreskuar = false;
}

// sensoret ndryshojne gjendjen vete, prandaj rifreskojme cdo 5 sekonda,
// por jo kur perdoruesi po shkruan ne nje forme
setInterval(function () {
  const fokusi = document.activeElement;
  const poShkruan = fokusi && (fokusi.tagName === 'INPUT' || fokusi.tagName === 'SELECT' || fokusi.tagName === 'TEXTAREA');
  if (!document.hidden && !poShkruan && paneliHapur !== 'pagesa' && paneliHapur !== 'zona') rifresko();
}, 5000);

// fillojme kur te jene ngarkuar te gjitha skriptat (app.js, llogaria.js, pagesat.js)
document.addEventListener('DOMContentLoaded', function () {
  // nese ishe kycur me pare (pa e mbyll tab-in), vazhdo
  if (sessionStorage.getItem('token')) {
    token = sessionStorage.getItem('token');
    perdoruesi = JSON.parse(sessionStorage.getItem('perdoruesi'));
  }
  shfaqFaqen();
});
