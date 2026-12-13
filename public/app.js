// kycja, harta e parkingut, rezervimet, pagesat dhe statistikat

const API = '/api';
const CELESI_SENSORIT = 'sensor-demo-key'; // celesi i sensorit demo

let token = null;
let perdoruesi = null;
let vendet = [];
let zonat = [];
let sesioniPerPagese = null; // id e qendrimit qe po paguhet
let statusetEVjetra = {};    // per animacionin kur hyn makina

// funksione ndihmese 

function merr(id) {
  return document.getElementById(id);
}

// e ruan tekstin qe te mos futet html i panjohur ne faqe
function pastro(tekst) {
  if (tekst === null || tekst === undefined) return '';
  return String(tekst).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function eshteStaf() {
  return perdoruesi && (perdoruesi.roli === 'OPERATOR' || perdoruesi.roli === 'ADMIN');
}

function ora(data) {
  if (!data) return '';
  return new Date(data).toLocaleTimeString('sq-AL', { hour: '2-digit', minute: '2-digit' });
}

function euro(shuma) {
  return Math.round(shuma * 100) / 100 + ' €';
}

function dyShifra(n) {
  return n < 10 ? '0' + n : '' + n;
}

function emriVendit(vendiId) {
  for (const v of vendet) {
    if (v.id === vendiId) return v.numri;
  }
  return '#' + vendiId;
}

function tekstiGjendjes(g) {
  const tekstet = {
    AKTIV: 'aktiv', NE_PERDORIM: 'në përdorim', PERFUNDUAR: 'përfunduar', ANULUAR: 'anuluar',
    SKADUAR: 'skaduar', I_PAGUAR: 'paguar', E_KRYER: 'e kryer', E_DESHTUAR: 'dështoi',
    E_RIMBURSUAR: 'rimbursuar', NE_PRITJE: 'në pritje',
  };
  return '<span class="gjendja ' + g + '">' + (tekstet[g] || g) + '</span>';
}

// mesazhi i vogel poshte ne faqe
let kohaMesazhit;
function mesazh(tekst, gabim) {
  const div = merr('njoftimi');
  div.textContent = tekst;
  if (gabim) div.classList.add('gabim');
  else div.classList.remove('gabim');
  div.classList.add('shfaq');
  clearTimeout(kohaMesazhit);
  kohaMesazhit = setTimeout(function () { div.classList.remove('shfaq'); }, 3500);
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

  if (pergjigja.status === 401 && token && !url.startsWith('/auth')) {
    dil();
    throw new Error('Sesioni skadoi, kyçu përsëri.');
  }
  // 402 = pagesa deshtoi, ate e trajtojme vete
  if (!pergjigja.ok && pergjigja.status !== 402) {
    throw new Error(rezultati.gabim || 'Gabim ' + pergjigja.status);
  }
  return rezultati;
}

//kycja 

let regjistrim = false;

merr('nderro-formen').onclick = function () {
  regjistrim = !regjistrim;
  merr('fushat-regjistrimit').classList.toggle('fshehur', !regjistrim);
  merr('titulli-formes').textContent = regjistrim ? 'Krijo llogari' : 'Kyçu';
  merr('butoni-kycjes').textContent = regjistrim ? 'Krijo llogarinë' : 'Kyçu';
  merr('nderro-formen').textContent = regjistrim ? 'Ke llogari? Kyçu' : "S'ke llogari? Regjistrohu";
};

merr('forma-kycjes').onsubmit = async function (e) {
  e.preventDefault();
  const forma = e.target;
  try {
    if (regjistrim) {
      await thirr('POST', '/auth/regjistrohu', {
        emri: forma.emri.value, mbiemri: forma.mbiemri.value,
        email: forma.email.value, fjalekalimi: forma.fjalekalimi.value,
      });
    }
    await kycu(forma.email.value, forma.fjalekalimi.value);
  } catch (err) {
    mesazh(err.message, true);
  }
};

async function kycu(email, fjalekalimi) {
  const r = await thirr('POST', '/auth/kycu', { email: email, fjalekalimi: fjalekalimi });
  token = r.token;
  perdoruesi = r.perdoruesi;
  sessionStorage.setItem('token', token);
  sessionStorage.setItem('perdoruesi', JSON.stringify(perdoruesi));
  shfaqFaqen();
  mesazh('Mirë se erdhe, ' + perdoruesi.emri + '.');
}

function dil() {
  token = null;
  perdoruesi = null;
  sesioniPerPagese = null;
  sessionStorage.clear();
  shfaqFaqen();
}

merr('dil').onclick = dil;

//home

function shfaqFaqen() {
  const kycur = token !== null;
  merr('hyrja').classList.toggle('fshehur', kycur);
  merr('aplikacioni').classList.toggle('fshehur', !kycur);
  if (!kycur) return;

  merr('emri-perdoruesit').textContent = perdoruesi.emri + ' ' + perdoruesi.mbiemri;
  const rolet = { SHOFER: 'Shofer', OPERATOR: 'Operator', ADMIN: 'Admin' };
  merr('roli').textContent = rolet[perdoruesi.roli];

  // disa gjera i sheh vetem stafi
  document.querySelectorAll('.vetem-stafi').forEach(function (el) {
    el.classList.toggle('fshehur', !eshteStaf());
  });
  document.querySelectorAll('#veprimi-sensorit [data-staf]').forEach(function (opsioni) {
    opsioni.hidden = !eshteStaf();
  });
  merr('stafi-rezervim').classList.toggle('fshehur', !eshteStaf());

  if (eshteStaf()) {
    merr('t-lista-rezervimeve').textContent = 'Të gjitha rezervimet';
    merr('t-fundit-rez').textContent = 'Rezervimet e fundit';
    merr('t-rez-emri').textContent = 'Rezervime aktive';
    merr('t-pag-emri').textContent = 'Të arkëtuara';
  } else {
    merr('t-lista-rezervimeve').textContent = 'Rezervimet e mia';
    merr('t-fundit-rez').textContent = 'Rezervimet e mia';
    merr('t-rez-emri').textContent = 'Rezervimet e mia aktive';
    merr('t-pag-emri').textContent = 'Për të paguar';
  }

  hapFaqen('pasqyra');
  rifresko();
}

// menyja anash
const titujt = {
  pasqyra: ['Pasqyra', 'Gjendja e parkingut tani.'],
  rezervimet: ['Rezervimet', 'Rezervo një vend para se të vish.'],
  pagesat: ['Qëndrimet & pagesat', 'Sa qëndroi secila makinë dhe sa u pagua.'],
  statistikat: ['Statistikat', 'Zënia, rezervimet dhe të ardhurat e parkingut.'],
};

function hapFaqen(emri) {
  document.querySelectorAll('.menyja').forEach(function (b) {
    b.classList.toggle('aktive', b.dataset.pamja === emri);
  });
  document.querySelectorAll('.pamja').forEach(function (faqja) {
    faqja.classList.toggle('aktive', faqja.id === emri);
  });
  merr('titulli-faqes').textContent = titujt[emri][0];
  merr('nentitulli-faqes').textContent = titujt[emri][1];
  if (emri === 'rezervimet' && eshteStaf()) {
    merr('nentitulli-faqes').textContent = 'Rezervimet e të gjithë shoferëve.';
  }
  window.scrollTo(0, 0);
}

document.querySelectorAll('[data-pamja]').forEach(function (b) {
  b.onclick = function () { hapFaqen(b.dataset.pamja); };
});
document.querySelectorAll('[data-shko]').forEach(function (b) {
  b.onclick = function () { hapFaqen(b.dataset.shko); };
});

// harta e parkingut 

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

function vizatoHarten() {
  const simulim = merr('simulo').checked;
  const harta = merr('harta');
  harta.classList.toggle('simulim', simulim);
  let html = '';

  for (const z of zonat) {
    html += '<div class="zona">';
    html += '<div class="tabela-udhezuese">' +
      '<span class="emri">Zona ' + pastro(z.zona) + '</span>' +
      '<span class="numri' + (z.teLira === 0 ? ' zero' : '') + '">' + z.teLira + '</span>' +
      '<span class="pershkrim">' + (z.teLira === 1 ? 'vend i lirë' : 'të lira nga ' + z.gjithsej) + '</span>' +
      '</div>';

    html += '<div class="rreshti-vendeve">';
    for (const v of vendet) {
      if (v.zonaId !== z.zonaId) continue;

      let simboli = '';
      if (v.statusi === 'I_REZERVUAR') simboli = 'R';
      else if (v.statusi === 'JASHTE_FUNKSIONIT') simboli = 'X';
      else if (v.lloji === 'ELEKTRIK') simboli = '⚡';
      else if (v.lloji === 'AFTESI_TE_KUFIZUARA') simboli = '♿';

      // animacion vetem kur vendi sapo u zu
      const sapoUZu = statusetEVjetra[v.id] !== undefined && statusetEVjetra[v.id] !== 'I_ZENE';

      html += '<button type="button" class="vendi ' + v.statusi + '" data-id="' + v.id + '"' +
        (simulim ? '' : ' disabled') + ' aria-label="Vendi ' + pastro(v.numri) + '">';
      if (simboli) html += '<span class="simbol">' + simboli + '</span>';
      if (v.statusi === 'I_ZENE') html += vizatoMakinen(v, sapoUZu);
      if (v.statusi === 'JASHTE_FUNKSIONIT') html += '<span class="kon">⚠</span>';
      html += '<span class="nr">' + pastro(v.numri) + '</span></button>';
    }
    html += '</div></div>';
  }
  harta.innerHTML = html;

  // ruajme statuset per heren tjeter
  statusetEVjetra = {};
  for (const v of vendet) statusetEVjetra[v.id] = v.statusi;

  harta.querySelectorAll('.vendi').forEach(function (butoni) {
    butoni.onclick = function () { klikoVendin(Number(butoni.dataset.id)); };
  });
}

merr('simulo').onchange = function () {
  merr('veprimi-sensorit').disabled = !merr('simulo').checked;
  vizatoHarten();
};

// kur klikohet nje vend ne simulim, i dergojme serverit si te ishte sensori
async function klikoVendin(vendiId) {
  const vendi = vendet.find(function (v) { return v.id === vendiId; });
  const veprimi = merr('veprimi-sensorit').value;
  try {
    if (veprimi === 'levizja') {
      if (vendi.statusi === 'JASHTE_FUNKSIONIT') {
        mesazh('Sensori i vendit ' + vendi.numri + ' ka defekt.', true);
        return;
      }
      const iZene = vendi.statusi !== 'I_ZENE';
      await thirr('POST', '/vendet/sensoret/' + vendi.sensoriId + '/lexime', { iZene: iZene }, { 'x-sensor-key': CELESI_SENSORIT });
      mesazh(iZene ? 'Një makinë hyri në vendin ' + vendi.numri + '.' : 'Makina doli nga vendi ' + vendi.numri + '.');
    } else if (veprimi === 'defekt') {
      await thirr('POST', '/vendet/sensoret/' + vendi.sensoriId + '/defekt');
      mesazh('Vendi ' + vendi.numri + ' doli jashtë funksionit.');
    } else {
      await thirr('POST', '/vendet/sensoret/' + vendi.sensoriId + '/riparim');
      mesazh('Sensori i vendit ' + vendi.numri + ' u rregullua.');
    }
    rifresko();
  } catch (err) {
    mesazh(err.message, true);
  }
}

//rezervimet 

function mbushFormenERezervimit() {
  const forma = merr('forma-rezervimit');
  if (!forma.dataRezervimit.value) {
    const tani = new Date();
    const pasNjeOre = new Date(tani.getTime() + 60 * 60 * 1000);
    forma.dataRezervimit.value = tani.getFullYear() + '-' + dyShifra(tani.getMonth() + 1) + '-' + dyShifra(tani.getDate());
    forma.oraFillimit.value = dyShifra(tani.getHours()) + ':' + dyShifra(tani.getMinutes());
    forma.oraMbarimit.value = dyShifra(pasNjeOre.getHours()) + ':' + dyShifra(pasNjeOre.getMinutes());
  }

  const zgjedhja = merr('zgjedh-zonen');
  const eZgjedhura = zgjedhja.value;
  let opsionet = '<option value="">Cilado</option>';
  for (const z of zonat) {
    opsionet += '<option value="' + z.zonaId + '">Zona ' + pastro(z.zona) + ' (' + z.teLira + ' të lira)</option>';
  }
  zgjedhja.innerHTML = opsionet;
  zgjedhja.value = eZgjedhura;
}

merr('forma-automjetit').onsubmit = async function (e) {
  e.preventDefault();
  const forma = e.target;
  try {
    await thirr('POST', '/rezervimet/automjeti', {
      targa: forma.targa.value, marka: forma.marka.value, modeli: forma.modeli.value,
    });
    mesazh('Makina u regjistrua.');
    rifresko();
  } catch (err) {
    mesazh(err.message, true);
  }
};

merr('forma-rezervimit').onsubmit = async function (e) {
  e.preventDefault();
  const forma = e.target;
  const rezervimi = {
    dataRezervimit: forma.dataRezervimit.value,
    oraFillimit: forma.oraFillimit.value,
    oraMbarimit: forma.oraMbarimit.value,
  };
  if (forma.zonaId.value) rezervimi.zonaId = Number(forma.zonaId.value);
  if (forma.llojiVendit.value) rezervimi.llojiVendit = forma.llojiVendit.value;

  try {
    const r = await thirr('POST', '/rezervimet', rezervimi);
    mesazh('Vendi ' + emriVendit(r.vendiId) + ' u rezervua për ' + r.oraFillimit + '–' + r.oraMbarimit + '.');
    rifresko();
  } catch (err) {
    mesazh(err.message, true);
  }
};

// lista me minutat e vonese (max 2 ore), e zgjedhur vonesa qe ka tash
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

// lista e rezervimeve (sa = sa me i shfaq, per pasqyren vetem 4)
function shfaqRezervimet(rezervimet, listaId, sa) {
  const lista = merr(listaId);
  const teFundit = rezervimet.slice().reverse().slice(0, sa || 1000);

  // mos e rishkruaj listen derisa shoferi po zgjedh vonesen (rifresko() thirret cdo 5 sekonda)
  if (lista.contains(document.activeElement) && document.activeElement.matches('select.vonesa')) return;

  if (teFundit.length === 0) {
    lista.innerHTML = '<li class="bosh">' + (eshteStaf() ? 'Asnjë rezervim ende.' : 'Nuk ke rezervime. Rezervo një vend te "Rezervimet".') + '</li>';
    return;
  }

  let html = '';
  for (const r of teFundit) {
    html += '<li><span class="kryesor">Vendi ' + pastro(emriVendit(r.vendiId)) + ' ' + tekstiGjendjes(r.statusi) + '</span>';
    html += '<div class="veprimet">';
    if (r.statusi === 'AKTIV' && !eshteStaf()) {
      html += zgjedhjaEVonese(r);
    }
    if (r.statusi === 'AKTIV') {
      html += '<button type="button" class="buton rrezik vogel" data-anulo="' + r.id + '">Anulo</button>';
    }
    html += '</div>';
    let koha = r.dataRezervimit + ', ' + r.oraFillimit + '–' + r.oraMbarimit;
    if (r.minutaVonese > 0) koha += ' · vonohet ' + r.minutaVonese + ' min';
    html += '<span class="dyte">' + koha + '</span></li>';
  }
  lista.innerHTML = html;

  // shoferi zgjedh sa do te vonohet (kur ka kolona)
  lista.querySelectorAll('[data-vonesa]').forEach(function (zgjedhja) {
    zgjedhja.onchange = async function () {
      zgjedhja.blur(); // qe lista te rifreskohet pas zgjedhjes
      try {
        await thirr('POST', '/rezervimet/' + zgjedhja.dataset.vonesa + '/vonesa', { minuta: Number(zgjedhja.value) });
        mesazh(zgjedhja.value === '0' ? 'Vonesa u hoq.' : 'U njoftua vonesa: ' + zgjedhja.value + ' minuta.');
        rifresko();
      } catch (err) {
        mesazh(err.message, true);
        rifresko();
      }
    };
  });

  lista.querySelectorAll('[data-anulo]').forEach(function (b) {
    b.onclick = async function () {
      try {
        await thirr('POST', '/rezervimet/' + b.dataset.anulo + '/anulo', { arsyeja: 'Anuluar nga faqja' });
        mesazh('Rezervimi u anulua.');
        rifresko();
      } catch (err) {
        mesazh(err.message, true);
      }
    };
  });
}

// qendrimet dhe pagesat

function shfaqSesionet(sesionet, listaId, sa) {
  const lista = merr(listaId);
  const teFundit = sesionet.slice().reverse().slice(0, sa || 1000);

  if (teFundit.length === 0) {
    lista.innerHTML = '<li class="bosh">' + (eshteStaf() ? 'Asnjë makinë nuk ka hyrë ende.' : 'Kur makina jote hyn në parking, qëndrimi shfaqet këtu.') + '</li>';
    return;
  }

  let html = '';
  for (const s of teFundit) {
    let koha = s.dalja ? ora(s.hyrja) + '–' + ora(s.dalja) : 'hyri në ' + ora(s.hyrja);
    if (s.shumaTotale !== null && s.shumaTotale !== undefined) koha += ', ' + euro(s.shumaTotale);
    if (!s.rezervimiId) koha += ', pa rezervim';

    html += '<li><span class="kryesor">Vendi ' + pastro(emriVendit(s.vendiId)) + ' ' + tekstiGjendjes(s.gjendja) + '</span>';
    html += '<div class="veprimet">';
    // shoferi paguan qendrimet e veta, stafi ato pa shofer (pa rezervim)
    if (s.gjendja === 'PERFUNDUAR' && (!eshteStaf() || s.perdoruesiId === null)) {
      html += '<button type="button" class="buton vogel" data-paguaj="' + s.id + '">Paguaj</button>';
    }
    html += '</div><span class="dyte">' + koha + '</span>';
    if (listaId === 'lista-sesioneve' && sesioniPerPagese === s.id) {
      html += formaEPageses();
    }
    html += '</li>';
  }
  lista.innerHTML = html;

  lista.querySelectorAll('[data-paguaj]').forEach(function (b) {
    b.onclick = function () {
      const id = Number(b.dataset.paguaj);
      sesioniPerPagese = sesioniPerPagese === id && listaId === 'lista-sesioneve' ? null : id;
      if (listaId !== 'lista-sesioneve') hapFaqen('pagesat');
      rifresko();
    };
  });

  if (listaId === 'lista-sesioneve' && sesioniPerPagese !== null && lista.querySelector('.pagesa')) {
    pergatitFormenEPageses();
  }
}

function formaEPageses() {
  return '<form class="pagesa" id="forma-pageses">' +
    '<div class="shuma" id="shuma-pageses">…</div>' +
    '<label class="fusha">Mënyra e pagesës<select name="metoda">' +
    '<option value="KARTELE">Kartelë</option><option value="CASH">Cash</option><option value="MOBILE">Me telefon</option>' +
    '</select></label>' +
    '<label class="fusha" data-per="KARTELE">4 shifrat e fundit të kartelës<input name="katerShifratEFundit" maxlength="4" placeholder="4242"></label>' +
    '<label class="fusha fshehur" data-per="CASH">Shuma që jep (€)<input name="shumaEDhene" type="number" min="0" step="0.5" placeholder="5"></label>' +
    '<label class="fusha fshehur" data-per="MOBILE">Numri i telefonit<input name="telefoni" placeholder="+38344123456"></label>' +
    '<button class="buton" type="submit">Paguaj tani</button>' +
    '</form>';
}

async function pergatitFormenEPageses() {
  const forma = merr('forma-pageses');
  const id = sesioniPerPagese;

  // sa kushton qendrimi
  try {
    const llogaria = await thirr('GET', '/pagesat/llogarit/' + id);
    merr('shuma-pageses').innerHTML = euro(llogaria.shuma) + ' <small>' + llogaria.minutat + ' minuta, ' + pastro(llogaria.pershkrimi) + '</small>';
  } catch (err) {
    merr('shuma-pageses').textContent = err.message;
  }

  // shfaq fushen sipas menyres se pageses
  forma.metoda.onchange = function () {
    forma.querySelectorAll('[data-per]').forEach(function (fusha) {
      fusha.classList.toggle('fshehur', fusha.dataset.per !== forma.metoda.value);
    });
  };

  forma.onsubmit = async function (e) {
    e.preventDefault();
    const pagesa = { sesioniId: id, metoda: forma.metoda.value };
    if (pagesa.metoda === 'KARTELE') pagesa.katerShifratEFundit = forma.katerShifratEFundit.value;
    if (pagesa.metoda === 'CASH') pagesa.shumaEDhene = Number(forma.shumaEDhene.value);
    if (pagesa.metoda === 'MOBILE') pagesa.telefoni = forma.telefoni.value;

    try {
      const p = await thirr('POST', '/pagesat', pagesa);
      if (p.statusi === 'E_KRYER') {
        mesazh(p.mesazhi || 'U paguan ' + euro(p.shuma) + '.');
        sesioniPerPagese = null;
      } else {
        mesazh(p.mesazhi || 'Pagesa dështoi, provo një mënyrë tjetër.', true);
      }
      rifresko();
    } catch (err) {
      mesazh(err.message, true);
    }
  };
}

function shfaqPagesat(pagesat) {
  const lista = merr('lista-pagesave');
  if (pagesat.length === 0) {
    lista.innerHTML = '<li class="bosh">Asnjë pagesë ende.</li>';
    return;
  }
  const metodat = { KARTELE: 'kartelë', CASH: 'cash', MOBILE: 'telefon' };
  let html = '';
  for (const p of pagesat.slice().reverse()) {
    html += '<li><span class="kryesor">' + euro(p.shuma) + ', ' + metodat[p.metoda] + ' ' + tekstiGjendjes(p.statusi) + '</span>';
    html += '<div class="veprimet">';
    if (p.statusi === 'E_KRYER' && perdoruesi.roli === 'ADMIN') {
      html += '<button type="button" class="buton vije vogel" data-rimburso="' + p.id + '">Rimburso</button>';
    }
    html += '</div><span class="dyte">Qëndrimi #' + p.sesioniId + (p.dataPageses ? ', ' + ora(p.dataPageses) : '') + '</span></li>';
  }
  lista.innerHTML = html;

  lista.querySelectorAll('[data-rimburso]').forEach(function (b) {
    b.onclick = async function () {
      try {
        await thirr('POST', '/pagesat/' + b.dataset.rimburso + '/rimburso');
        mesazh('Pagesa u rimbursua.');
        rifresko();
      } catch (err) {
        mesazh(err.message, true);
      }
    };
  });
}

//kartat e pasqyres 

function shfaqKartat(rezervimet, sesionet, pagesat) {
  let lira = 0, gjithsej = 0, jashte = 0;
  for (const z of zonat) {
    lira += z.teLira;
    gjithsej += z.gjithsej;
    jashte += z.jashteFunksionit;
  }
  merr('t-lira').innerHTML = lira + '<small> / ' + gjithsej + '</small>';
  merr('t-lira-shenim').textContent = jashte > 0 ? jashte + ' jashtë funksionit' : 'Të gjithë sensorët punojnë';

  const aktive = rezervimet.filter(function (r) { return r.statusi === 'AKTIV'; }).length;
  const neParking = rezervimet.filter(function (r) { return r.statusi === 'NE_PERDORIM'; }).length;
  merr('t-rez').textContent = aktive;
  merr('t-rez-shenim').textContent = neParking + ' në përdorim tani';

  const brenda = sesionet.filter(function (s) { return s.gjendja === 'AKTIV'; }).length;
  merr('t-brenda').textContent = brenda;
  merr('t-brenda-shenim').textContent = sesionet.length + ' qëndrime gjithsej';

  const paPaguar = sesionet.filter(function (s) { return s.gjendja === 'PERFUNDUAR'; }).length;
  if (eshteStaf()) {
    const kryera = pagesat.filter(function (p) { return p.statusi === 'E_KRYER'; });
    let shuma = 0;
    for (const p of kryera) shuma += p.shuma;
    merr('t-pag').textContent = euro(shuma);
    merr('t-pag-shenim').textContent = kryera.length + ' pagesa, ' + paPaguar + ' qëndrime pa paguar';
  } else {
    merr('t-pag').textContent = paPaguar;
    merr('t-pag-shenim').textContent = paPaguar > 0 ? 'Hap "Qëndrimet & pagesat" për të paguar' : 'Nuk ke asgjë për të paguar';
  }

  // numrat e verdhe te menyja
  merr('nr-rezervimeve').textContent = aktive;
  merr('nr-rezervimeve').classList.toggle('fshehur', aktive === 0);
  merr('nr-per-pagese').textContent = paPaguar;
  merr('nr-per-pagese').classList.toggle('fshehur', paPaguar === 0);
}

//  statistikat (vetem stafi) 

function rreshtGrafiku(emri, pjeset, totali, vlera) {
  let shiriti = '';
  for (const pjesa of pjeset) {
    if (pjesa[1] > 0) {
      shiriti += '<span class="' + pjesa[0] + '" style="width:' + (pjesa[1] / (totali || 1)) * 100 + '%"></span>';
    }
  }
  return '<li><span class="etiketa">' + emri + '</span><div class="shiriti" role="img" aria-label="' + emri + ': ' + vlera + '">' +
    shiriti + '</div><span class="sasia">' + vlera + '</span></li>';
}

function shfaqStatistikat(rezervimet, sesionet, pagesat) {
  let gjithsej = 0, teZena = 0;
  for (const z of zonat) {
    gjithsej += z.gjithsej;
    teZena += z.teZena;
  }
  const perqindja = gjithsej > 0 ? Math.round(teZena / gjithsej * 100) : 0;

  const kryera = pagesat.filter(function (p) { return p.statusi === 'E_KRYER'; });
  let teArdhurat = 0;
  for (const p of kryera) teArdhurat += p.shuma;
  const neParking = sesionet.filter(function (s) { return s.gjendja === 'AKTIV'; }).length;
  const paPaguar = sesionet.filter(function (s) { return s.gjendja === 'PERFUNDUAR'; }).length;
  const neRitje = rezervimet.filter(function (r) { return r.statusi === 'AKTIV'; }).length;

  // 4 numrat lart
  merr('shifrat').innerHTML =
    '<div class="shifra"><div class="vlera">' + perqindja + '%</div><div class="emri">Zënia tani</div>' +
    '<div class="detaje">' + teZena + ' nga ' + gjithsej + ' vende janë të zëna</div>' +
    '<div class="matesi"><span style="width:' + perqindja + '%"></span></div></div>' +
    '<div class="shifra"><div class="vlera">' + euro(teArdhurat) + '</div><div class="emri">Të ardhurat</div>' +
    '<div class="detaje">nga ' + kryera.length + ' pagesa</div></div>' +
    '<div class="shifra"><div class="vlera">' + sesionet.length + '</div><div class="emri">Qëndrime</div>' +
    '<div class="detaje">' + neParking + ' në parking tani, ' + paPaguar + ' pa paguar</div></div>' +
    '<div class="shifra"><div class="vlera">' + neRitje + '</div><div class="emri">Rezervime në pritje</div>' +
    '<div class="detaje">' + rezervimet.length + ' rezervime gjithsej</div></div>';

  // zonat
  let htmlZonat = '';
  for (const z of zonat) {
    htmlZonat += rreshtGrafiku('Zona ' + pastro(z.zona),
      [['c-lire', z.teLira], ['c-rez', z.teRezervuara], ['c-zene', z.teZena], ['c-prish', z.jashteFunksionit]],
      z.gjithsej, z.teLira + '/' + z.gjithsej);
  }
  merr('grafiku-zonave').innerHTML = htmlZonat;

  // rezervimet sipas statusit
  const statuset = [
    ['AKTIV', 'Në pritje', 'c-rez'], ['NE_PERDORIM', 'Në përdorim', 'c-blu'], ['PERFUNDUAR', 'Përfunduar', 'c-lire'],
    ['ANULUAR', 'Anuluar', 'c-zene'], ['SKADUAR', 'Skaduar', 'c-prish'],
  ];
  const sasite = statuset.map(function (st) {
    return rezervimet.filter(function (r) { return r.statusi === st[0]; }).length;
  });
  const maksR = Math.max(1, ...sasite);
  let htmlRez = '';
  for (let i = 0; i < statuset.length; i++) {
    htmlRez += rreshtGrafiku(statuset[i][1], [[statuset[i][2], sasite[i]]], maksR, sasite[i]);
  }
  merr('grafiku-rezervimeve').innerHTML = htmlRez;

  // te ardhurat sipas menyres se pageses
  const metodat = [['KARTELE', 'Kartelë'], ['CASH', 'Cash'], ['MOBILE', 'Telefon']];
  const shumat = metodat.map(function (m) {
    let s = 0;
    for (const p of kryera) if (p.metoda === m[0]) s += p.shuma;
    return s;
  });
  const maksP = Math.max(1, ...shumat);
  let htmlPag = '';
  for (let i = 0; i < metodat.length; i++) {
    htmlPag += rreshtGrafiku(metodat[i][1], [['c-blu', shumat[i]]], maksP, euro(shumat[i]));
  }
  merr('grafiku-pagesave').innerHTML = htmlPag;
  merr('nentitulli-pagesave').textContent = kryera.length > 0 ? 'Vetëm pagesat e kryera, ' + kryera.length + ' gjithsej.' : "Ende s'ka pagesa të kryera.";

  // qendrimet e fundit dhe mesatarja
  const teMbyllura = sesionet.filter(function (s) { return s.dalja; });
  if (teMbyllura.length > 0) {
    let minutaGjithsej = 0;
    for (const s of teMbyllura) {
      minutaGjithsej += Math.max(1, Math.round((new Date(s.dalja) - new Date(s.hyrja)) / 60000));
    }
    merr('qendrimi-mesatar').textContent = 'Qëndrimi mesatar: ' + Math.round(minutaGjithsej / teMbyllura.length) + ' min.';
  } else {
    merr('qendrimi-mesatar').textContent = "Ende s'ka qëndrime të përfunduara.";
  }
  shfaqSesionet(sesionet, 'qendrimet-e-fundit', 6);

  merr('koha-pasqyres').textContent = 'Përditësuar në ' + new Date().toLocaleTimeString('sq-AL') + '. Rifreskohet vetë çdo 5 sekonda.';
}

//  rifreskimi 

let dukeRifreskuar = false;

async function rifresko() {
  if (!token || dukeRifreskuar) return;
  dukeRifreskuar = true;
  try {
    vendet = await thirr('GET', '/vendet');
    zonat = await thirr('GET', '/vendet/disponueshmeria');
    const rezervimet = await thirr('GET', '/rezervimet');
    const sesionet = await thirr('GET', '/sesionet');

    vizatoHarten();
    shfaqRezervimet(rezervimet, 'lista-rezervimeve');
    shfaqRezervimet(rezervimet, 'pasqyra-rezervimet', 4);
    shfaqSesionet(sesionet, 'lista-sesioneve');
    shfaqSesionet(sesionet, 'pasqyra-sesionet', 4);
    mbushFormenERezervimit();

    let pagesat = [];
    if (eshteStaf()) {
      merr('forma-automjetit').classList.add('fshehur');
      merr('forma-rezervimit').classList.add('fshehur');
      pagesat = await thirr('GET', '/pagesat');
      shfaqPagesat(pagesat);
      shfaqStatistikat(rezervimet, sesionet, pagesat);
    } else {
      // shoferi duhet me pas makine te regjistruar para se me rezervu
      let automjeti = null;
      try {
        automjeti = await thirr('GET', '/rezervimet/automjeti');
      } catch (e) {
        automjeti = null;
      }
      merr('forma-automjetit').classList.toggle('fshehur', automjeti !== null);
      merr('forma-rezervimit').classList.toggle('fshehur', automjeti === null);
    }

    shfaqKartat(rezervimet, sesionet, pagesat);
  } catch (err) {
    if (token) mesazh(err.message, true);
  }
  dukeRifreskuar = false;
}

// sensoret ndryshojne gjendjen vete, prandaj rifreskojme cdo 5 sekonda
setInterval(function () {
  if (!document.hidden && sesioniPerPagese === null) rifresko();
}, 5000);

// nese ishe kycur me pare (pa e mbyll tab-in), vazhdo
if (sessionStorage.getItem('token')) {
  token = sessionStorage.getItem('token');
  perdoruesi = JSON.parse(sessionStorage.getItem('perdoruesi'));
}
shfaqFaqen();