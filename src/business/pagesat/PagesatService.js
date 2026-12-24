'use strict';
/**
 * Shtresa e biznesit — moduli SESIONET & PAGESAT (Anëtari C)
 * PagesatService është fasada (Facade) e modulit.
 *
 * Shërbimet e ofruara: vendosTarifen, merrTarifen, llogaritShumen, paguaj, rimburso,
 *   merrPagesen, listoPagesat.
 * Shërbimet e kërkuara: RezervimetService (merrSesionin, regjistroPagesenESesionit),
 *   VendetService (merrParkingun, merrParkinguneVendit), PagesatRepository,
 *   strategjitë e tarifave (Strategy) dhe ProcesoriPagesesFactory (Factory).
 */
const { zgjidhStrategjine } = require('./StrategjiteTarifes');
const { ProcesoriPagesesFactory } = require('./ProcesoriPagesesFactory');
const { Pagesa, StatusiPageses } = require('./Pagesa');
const { GabimValidimi, GabimNukUGjet, GabimGjendjeje } = require('../shared/gabimet');

const pozitiv = (x) => typeof x === 'number' && x > 0;

class PagesatService {
  constructor(pagesatRepository, sesionetService, vendetService, now = () => new Date()) {
    this.repo = pagesatRepository;
    this.sesionetService = sesionetService;
    this.vendetService = vendetService;
    this.now = now;
  }

  // ---------- Tarifa (Parkingu 1 — 1 Tarifa) ----------

  /**
   * Para: parkingu ekziston; çmimet > 0 dhe cmimiPerOre ≤ cmimiDitor ≤ cmimiMujor.
   * Pas: parkingu ka saktësisht një tarifë me këto vlera (krijohet ose përditësohet).
   */
  vendosTarifen(parkinguId, { emertimi, cmimiPerOre, cmimiDitor, cmimiMujor }) {
    this.vendetService.merrParkingun(parkinguId);
    if (!emertimi) throw new GabimValidimi('Emërtimi i tarifës është i detyrueshëm');
    if (![cmimiPerOre, cmimiDitor, cmimiMujor].every(pozitiv)) throw new GabimValidimi('Të gjitha çmimet duhet të jenë > 0');
    if (!(cmimiPerOre <= cmimiDitor && cmimiDitor <= cmimiMujor)) {
      throw new GabimValidimi('Duhet: cmimiPerOre ≤ cmimiDitor ≤ cmimiMujor');
    }
    const te_dhenat = { parkinguId: Number(parkinguId), emertimi, cmimiPerOre, cmimiDitor, cmimiMujor };
    const ekzistuese = this.repo.gjejTarifenEParkingut(parkinguId);
    return ekzistuese ? this.repo.perditesoTarifen(ekzistuese.id, te_dhenat) : this.repo.ruajTarifen(te_dhenat);
  }

  merrTarifen(parkinguId) {
    const t = this.repo.gjejTarifenEParkingut(parkinguId);
    if (!t) throw new GabimNukUGjet(`Parkingu ${parkinguId} nuk ka tarifë`);
    return t;
  }

  // ---------- Llogaritja dhe pagesa ----------

  /**
   * Para: sesioni ekziston, kërkuesi ka qasje, sesioni është PERFUNDUAR; parkingu ka tarifë.
   * Pas: kthen { sesioniId, minutat, shuma, pershkrimi, tarifaId }. Nuk ndryshon asgjë.
   */
  llogaritShumen(perdoruesi, sesioniId) {
    const sesioni = this.sesionetService.merrSesionin(perdoruesi, sesioniId);
    if (sesioni.gjendja !== 'PERFUNDUAR') {
      throw new GabimGjendjeje(`Shuma llogaritet vetëm për sesion të përfunduar e të papaguar (gjendja: ${sesioni.gjendja})`);
    }
    const parkingu = this.vendetService.merrParkinguneVendit(sesioni.vendiId);
    const tarifa = this.merrTarifen(parkingu.id);
    const minutat = Math.max(1, Math.ceil((new Date(sesioni.dalja) - new Date(sesioni.hyrja)) / 60000));
    const { shuma, pershkrimi } = zgjidhStrategjine(minutat, tarifa).llogarit(minutat);
    return { sesioniId: sesioni.id, minutat, shuma, pershkrimi, tarifaId: tarifa.id };
  }

  /**
   * Para: para-kushtet e llogaritShumen; sesioni nuk ka pagesë E_KRYER; metoda e njohur.
   * Pas: pagesa e sesionit (më së shumti një) është E_KRYER dhe sesioni ka shumaTotale;
   *      ose pagesa është E_DESHTUAR dhe sesioni mbetet i papaguar (mund të riprovohet).
   */
  paguaj(perdoruesi, sesioniId, metoda, detajet = {}) {
    const llogaritja = this.llogaritShumen(perdoruesi, sesioniId);
    const procesori = ProcesoriPagesesFactory.krijo(metoda);

    const ekzistuese = Pagesa.ngaRreshti(this.repo.gjejPagesenESesionit(sesioniId));
    let pagesa;
    if (ekzistuese) {
      ekzistuese.riprovo(metoda, llogaritja.shuma); // vetëm nga E_DESHTUAR; përndryshe GabimGjendjeje
      pagesa = ekzistuese;
    } else {
      pagesa = new Pagesa(this.repo.ruajPagesen(new Pagesa({ sesioniId: Number(sesioniId), shuma: llogaritja.shuma, metoda }).neRreshte()));
    }

    let rezultati;
    try {
      rezultati = procesori.proceso(llogaritja.shuma, detajet);
    } catch (gabimi) {
      // Të dhëna të gabuara të metodës: pagesa nuk mbetet "NE_PRITJE" dhe mund të riprovohet.
      pagesa.deshtoi(gabimi.message);
      this.repo.perditesoPagesen(pagesa.id, pagesa.neRreshte());
      throw gabimi;
    }
    if (rezultati.sukses) {
      pagesa.kryej(rezultati.referenca, rezultati.mesazhi, this.now());
    } else {
      pagesa.deshtoi(rezultati.mesazhi);
    }
    const ruajtur = this.repo.perditesoPagesen(pagesa.id, pagesa.neRreshte());
    if (rezultati.sukses) this.sesionetService.regjistroPagesenESesionit(sesioniId, llogaritja.tarifaId, llogaritja.shuma);
    return { ...ruajtur, pershkrimi: llogaritja.pershkrimi, minutat: llogaritja.minutat };
  }

  /** Para: pagesa E_KRYER. Pas: E_RIMBURSUAR. (Lejohet vetëm për stafin — kontrollohet te rruga.) */
  rimburso(pagesaId) {
    const p = Pagesa.ngaRreshti(this.repo.gjejPagesen(pagesaId));
    if (!p) throw new GabimNukUGjet(`Pagesa ${pagesaId} nuk ekziston`);
    p.rimburso();
    return this.repo.perditesoPagesen(p.id, p.neRreshte());
  }

  merrPagesen(perdoruesi, pagesaId) {
    const p = this.repo.gjejPagesen(pagesaId);
    if (!p) throw new GabimNukUGjet(`Pagesa ${pagesaId} nuk ekziston`);
    this.sesionetService.merrSesionin(perdoruesi, p.sesioniId); // kontrollon qasjen
    return p;
  }

  listoPagesat(filtri = {}) { return this.repo.gjejPagesat(filtri); }

  // stafi i sheh te gjitha pagesat, shoferi vetem ato te qendrimeve te veta
  listoPagesatPer(perdoruesi, filtri = {}) {
    const pagesat = this.repo.gjejPagesat(filtri);
    if (perdoruesi && (perdoruesi.roli === 'OPERATOR' || perdoruesi.roli === 'ADMIN')) return pagesat;
    const sesionetEMia = this.sesionetService.listoSesionet(perdoruesi).map((s) => s.id);
    return pagesat.filter((p) => sesionetEMia.includes(p.sesioniId));
  }
}

module.exports = { PagesatService, StatusiPageses };
