'use strict';
// Sesionet e parkimit: sa qendroi realisht nje makine ne vend, nga hyrja deri te dalja.
// Sesioni hapet kur vendi zihet dhe mbyllet kur lirohet (ngjarjet vijne nga moduli Vendet, Observer).
// Shoferi mund edhe te parkoje vete ("Parko tani") dhe te largohet ("Largohu") nga faqja.
const { SesioniParkimit, GjendjaSesionit } = require('./SesioniParkimit');
const NgjarjetBus = require('../shared/NgjarjetBus');
const { Roli } = require('../autentifikimi/AuthService');
const { GabimNukUGjet, GabimAutorizimi, GabimGjendjeje } = require('../shared/gabimet');

// operatori dhe admini i shohin te gjitha sesionet
function eshteStaf(perdoruesi) {
  return perdoruesi && (perdoruesi.roli === Roli.OPERATOR || perdoruesi.roli === Roli.ADMIN);
}

class SesionetService {
  constructor(sesionetRepository, rezervimetService, ngjarjetBus, vendetService, now) {
    this.repo = sesionetRepository;
    this.now = now || function () { return new Date(); };
    this.rezervimetService = rezervimetService;
    this.vendetService = vendetService;

    // kur vendi zihet hapet sesioni, kur lirohet mbyllet
    ngjarjetBus.abonohu(NgjarjetBus.NGJARJET.VENDI_U_ZU, (e) => this.kurVendiZihet(e));
    ngjarjetBus.abonohu(NgjarjetBus.NGJARJET.VENDI_U_LIRUA, (e) => this.kurVendiLirohet(e));
  }

  merrSesionin(perdoruesi, id) {
    const s = this.pamja(this.ngarko(id));
    if (perdoruesi && !eshteStaf(perdoruesi) && perdoruesi.id !== s.perdoruesiId) {
      throw new GabimAutorizimi('Nuk keni qasje në këtë të dhënë');
    }
    return s;
  }

  // stafi i sheh te gjitha sesionet, shoferi vetem ato te makines se vet
  listoSesionet(perdoruesi) {
    let rreshtat;
    if (eshteStaf(perdoruesi)) {
      rreshtat = this.repo.gjejSesionet();
    } else {
      const automjeti = this.rezervimetService.automjetiIPerdoruesit(perdoruesi.id);
      if (!automjeti) return [];
      rreshtat = this.repo.gjejSesionet({ automjetiId: automjeti.id });
    }
    return rreshtat.map((r) => this.pamja(SesioniParkimit.ngaRreshti(r)));
  }

  // ----- Shoferi parkon vete nga faqja -----

  // "Parko tani": vendi duhet te jete i lire, ose i rezervuar nga ky shofer
  parkoTani(perdoruesi, vendiId) {
    const automjeti = this.rezervimetService.automjetiIPerdoruesit(perdoruesi.id);
    if (!automjeti) {
      throw new GabimGjendjeje('Regjistro së pari makinën tënde');
    }
    if (this.repo.gjejSesionet({ automjetiId: automjeti.id, hapur: true }).length > 0) {
      throw new GabimGjendjeje('Makina jote është tashmë e parkuar');
    }

    const vendi = this.vendetService.merrVendin(vendiId);
    if (vendi.statusi === 'I_REZERVUAR') {
      // lejohet nese rezervimi eshte i yti, ose nese rezervimi i tjetrit fillon me vone
      const r = this.rezervimetService.rezervimiAktivIVendit(vendi.id);
      if (r && r.perdoruesiId !== perdoruesi.id) {
        const fillimi = new Date(r.dataRezervimit + 'T' + r.oraFillimit + ':00');
        if (fillimi.getTime() <= this.now().getTime()) {
          throw new GabimGjendjeje('Vendi ' + vendi.numri + ' është i rezervuar nga dikush tjetër tani');
        }
      }
    } else if (vendi.statusi !== 'I_LIRE') {
      throw new GabimGjendjeje('Vendi ' + vendi.numri + ' nuk është i lirë');
    }

    this.vendetService.ndryshoZenien(vendi.id, true, automjeti.id);
    const sesioni = this.repo.gjejSesionet({ vendiId: vendi.id, hapur: true })[0];
    return this.pamja(SesioniParkimit.ngaRreshti(sesioni));
  }

  // "Largohu": vendi lirohet dhe sesioni mbyllet (pastaj paguhet)
  largohu(perdoruesi, sesioniId) {
    const s = this.ngarko(sesioniId);
    const pamja = this.pamja(s);
    if (pamja.perdoruesiId !== perdoruesi.id) {
      throw new GabimAutorizimi('Ky nuk është qëndrimi yt');
    }
    if (s.gjendja() !== GjendjaSesionit.AKTIV) {
      throw new GabimGjendjeje('Ke dalë tashmë nga ky vend');
    }
    this.vendetService.ndryshoZenien(s.vendiId, false, null);
    return this.pamja(this.ngarko(sesioniId));
  }

  // thirret nga PagesatService pasi pagesa kalon
  // Sensori e skanon QR-ne e rezervimit kur shoferi arrin.
  // Nese kodi eshte per kete vend, vendi zihet dhe sesioni hapet vete (kurVendiZihet).
  skanoQR(vendiId, kodi) {
    const r = this.rezervimetService.gjejRezerviminMeKod(kodi);
    if (r.vendiId !== Number(vendiId)) {
      const vendi = this.vendetService.merrVendin(r.vendiId);
      throw new GabimAutorizimi('Ky vend nuk është për ty. Vendi yt është ' + vendi.numri);
    }
    const automjeti = this.rezervimetService.automjetiIPerdoruesit(r.perdoruesiId);
    this.vendetService.ndryshoZenien(r.vendiId, true, automjeti ? automjeti.id : null);
    return { rezervimiId: r.id, vendiId: r.vendiId };
  }

  regjistroPagesenESesionit(sesioniId, tarifaId, shuma) {
    const s = this.ngarko(sesioniId);
    s.regjistroPagesen(tarifaId, shuma);
    const rreshti = this.repo.perditesoSesionin(s.id, s.neRreshte());
    return this.pamja(SesioniParkimit.ngaRreshti(rreshti));
  }

  // ----- Vezhguesit (Observer) -----

  // makina hyri: hapet sesioni; nese vendi ishte i rezervuar, lidhet me rezervimin
  kurVendiZihet(ngjarja) {
    let r = this.rezervimetService.rezervimiAktivIVendit(ngjarja.vendiId);
    let automjetiId = ngjarja.automjetiId || null;
    // nese e dime cila makine hyri dhe rezervimi eshte i dikujt tjeter, sesioni nuk lidhet me te
    if (r && automjetiId) {
      const pronari = this.rezervimetService.automjetiIPerdoruesit(r.perdoruesiId);
      if (!pronari || pronari.id !== automjetiId) r = null;
    }
    if (r) {
      const automjeti = this.rezervimetService.automjetiIPerdoruesit(r.perdoruesiId);
      if (automjeti) automjetiId = automjeti.id;
    }

    const sesioni = this.repo.ruajSesionin(new SesioniParkimit({
      vendiId: ngjarja.vendiId,
      automjetiId: automjetiId,
      rezervimiId: r ? r.id : null,
      hyrja: ngjarja.koha.toISOString(),
    }).neRreshte());

    if (r) this.rezervimetService.filloPerdorimin(r.id, sesioni.id);
  }

  // makina doli: mbyllet sesioni i hapur i vendit dhe rezervimi perfundon
  kurVendiLirohet(ngjarja) {
    const rreshti = this.repo.gjejSesionet({ vendiId: ngjarja.vendiId, hapur: true })[0] || null;
    const s = SesioniParkimit.ngaRreshti(rreshti);
    if (!s) return;
    s.mbyll(ngjarja.koha);
    this.repo.perditesoSesionin(s.id, s.neRreshte());
    if (s.rezervimiId) this.rezervimetService.perfundoPerdorimin(s.rezervimiId);
  }

  // ----- Ndihmese -----

  // sesioni bashke me gjendjen dhe pronarin e makines
  pamja(s) {
    const automjeti = s.automjetiId ? this.rezervimetService.automjetiSipasId(s.automjetiId) : null;
    const rreshti = s.neRreshte();
    rreshti.gjendja = s.gjendja();
    rreshti.perdoruesiId = automjeti ? automjeti.perdoruesiId : null;
    return rreshti;
  }

  ngarko(id) {
    const s = SesioniParkimit.ngaRreshti(this.repo.gjejSesionin(id));
    if (!s) {
      throw new GabimNukUGjet('Sesioni ' + id + ' nuk ekziston');
    }
    return s;
  }
}

module.exports = SesionetService;
