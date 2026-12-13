'use strict';
/**
 * SesionetService: qëndrimi real i makinës në vend, nga hyrja deri te dalja.
 * Shërbimet e ofruara: merrSesionin, listoSesionet, regjistroPagesenESesionit (për Pagesat).
 * Shërbimet e kërkuara: SesionetRepository, RezervimetService (moduli Vendet & Rezervimet),
 */
const { SesioniParkimit } = require('./SesioniParkimit');
const NgjarjetBus = require('../shared/NgjarjetBus');
const { Roli } = require('../autentifikimi/AuthService');
const { GabimNukUGjet, GabimAutorizimi } = require('../shared/gabimet');

const eshteStaf = (p) => p && [Roli.OPERATOR, Roli.ADMIN].includes(p.roli);

class SesionetService {
  constructor(sesionetRepository, rezervimetService, ngjarjetBus) {
    this.repo = sesionetRepository;
    this.rezervimetService = rezervimetService;

    // Observer: sensori i modulit Vendet hap dhe mbyll sesionet.
    ngjarjetBus.abonohu(NgjarjetBus.NGJARJET.VENDI_U_ZU, (e) => this.kurVendiZihet(e));
    ngjarjetBus.abonohu(NgjarjetBus.NGJARJET.VENDI_U_LIRUA, (e) => this.kurVendiLirohet(e));
  }

  merrSesionin(perdoruesi, id) {
    const s = this._pamja(this._ngarko(id));
    if (perdoruesi && !eshteStaf(perdoruesi) && perdoruesi.id !== s.perdoruesiId) {
      throw new GabimAutorizimi('Nuk keni qasje në këtë të dhënë');
    }
    return s;
  }

  /** Stafi i sheh të gjitha sesionet; shoferi vetëm ato të automjetit të vet. */
  listoSesionet(perdoruesi) {
    if (eshteStaf(perdoruesi)) return this.repo.gjejSesionet().map((s) => this._pamja(SesioniParkimit.ngaRreshti(s)));
    const a = this.rezervimetService.automjetiIPerdoruesit(perdoruesi.id);
    if (!a) return [];
    return this.repo.gjejSesionet({ automjetiId: a.id }).map((s) => this._pamja(SesioniParkimit.ngaRreshti(s)));
  }

  /**
   * Thirret nga PagesatService pasi pagesa kryhet me sukses.
   * Para: sesioni është PERFUNDUAR. Pas: tarifaId dhe shumaTotale janë ruajtur (I_PAGUAR).
   */
  regjistroPagesenESesionit(sesioniId, tarifaId, shuma) {
    const s = this._ngarko(sesioniId);
    s.regjistroPagesen(tarifaId, shuma);
    return this._pamja(SesioniParkimit.ngaRreshti(this.repo.perditesoSesionin(s.id, s.neRreshte())));
  }

  // ---------- Vëzhguesit (Observer) ----------

  /** Makina hyri: hapet sesioni. Nëse vendi ishte i rezervuar, rezervimi lidhet me sesionin. */
  kurVendiZihet({ vendiId, koha }) {
    const r = this.rezervimetService.rezervimiAktivIVendit(vendiId);
    const automjeti = r ? this.rezervimetService.automjetiIPerdoruesit(r.perdoruesiId) : null;
    const sesioni = this.repo.ruajSesionin(new SesioniParkimit({
      vendiId, automjetiId: automjeti ? automjeti.id : null, rezervimiId: r ? r.id : null, hyrja: koha.toISOString(),
    }).neRreshte());
    if (r) this.rezervimetService.filloPerdorimin(r.id, sesioni.id);
  }

  /** Makina doli: mbyllet sesioni i hapur i vendit dhe rezervimi i lidhur përfundon. */
  kurVendiLirohet({ vendiId, koha }) {
    const s = SesioniParkimit.ngaRreshti(this.repo.gjejSesionet({ vendiId, hapur: true })[0] || null);
    if (!s) return;
    s.mbyll(koha);
    this.repo.perditesoSesionin(s.id, s.neRreshte());
    if (s.rezervimiId) this.rezervimetService.perfundoPerdorimin(s.rezervimiId);
  }

  // ---------- Ndihmëse ----------

  _pamja(s) {
    const automjeti = s.automjetiId ? this.rezervimetService.automjetiSipasId(s.automjetiId) : null;
    return { ...s.neRreshte(), gjendja: s.gjendja(), perdoruesiId: automjeti ? automjeti.perdoruesiId : null };
  }

  _ngarko(id) {
    const s = SesioniParkimit.ngaRreshti(this.repo.gjejSesionin(id));
    if (!s) throw new GabimNukUGjet(`Sesioni ${id} nuk ekziston`);
    return s;
  }
}

module.exports = SesionetService;
