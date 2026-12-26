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
const { GabimValidimi, GabimNukUGjet, GabimGjendjeje, GabimAutorizimi } = require('../shared/gabimet');

const pozitiv = (x) => typeof x === 'number' && x > 0;

class PagesatService {
  constructor(pagesatRepository, sesionetService, vendetService, now = () => new Date(), rezervimetService = null, opsione = {}) {
    this.repo = pagesatRepository;
    this.sesionetService = sesionetService;
    this.vendetService = vendetService;
    this.now = now;
    this.rezervimetService = rezervimetService;
    this.tarifaMosparaqitjesOre = opsione.tarifaMosparaqitjesOre || 1;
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

  verifikoShumenEDorezuar(shuma, detajet = {}) {
    const eDorezuar = detajet.shuma ?? detajet.shumaEDhene;
    if (eDorezuar === undefined || eDorezuar === '') return;
    const shumaNumerike = Number(eDorezuar);
    if (!Number.isFinite(shumaNumerike) || Math.round(shumaNumerike * 100) !== Math.round(shuma * 100)) {
      throw new GabimValidimi(`Shuma e pagesës duhet të jetë saktësisht ${shuma} €`);
    }
  }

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
    const { shuma: shumaBruto, pershkrimi } = zgjidhStrategjine(minutat, tarifa).llogarit(minutat);
    const rezervimi = sesioni.rezervimiId && this.rezervimetService
      ? this.rezervimetService.ngarkoRezervimin(sesioni.rezervimiId) : null;
    const parapagimi = rezervimi && this.repo.gjejPagesenERezervimit(rezervimi.id);
    const shuma = parapagimi && parapagimi.statusi === StatusiPageses.E_KRYER
      ? Math.max(0, shumaBruto - parapagimi.shuma) : shumaBruto;
    return { sesioniId: sesioni.id, minutat, shuma, shumaBruto, shumaPrepaguar: parapagimi ? parapagimi.shuma : 0, pershkrimi, tarifaId: tarifa.id };
  }

  /**
   * Para: para-kushtet e llogaritShumen; sesioni nuk ka pagesë E_KRYER; metoda e njohur.
   * Pas: pagesa e sesionit (më së shumti një) është E_KRYER dhe sesioni ka shumaTotale;
   *      ose pagesa është E_DESHTUAR dhe sesioni mbetet i papaguar (mund të riprovohet).
   */
  paguaj(perdoruesi, sesioniId, metoda, detajet = {}) {
    const llogaritja = this.llogaritShumen(perdoruesi, sesioniId);
    this.verifikoShumenEDorezuar(llogaritja.shuma, detajet);
    const sesioni = this.sesionetService.merrSesionin(perdoruesi, sesioniId);
    const parapagimi = sesioni.rezervimiId && this.repo.gjejPagesenERezervimit(sesioni.rezervimiId);
    if (parapagimi && parapagimi.statusi === StatusiPageses.E_KRYER && llogaritja.shuma === 0) {
      this.sesionetService.regjistroPagesenESesionit(sesioniId, llogaritja.tarifaId, llogaritja.shumaBruto);
      return { ...parapagimi, pershkrimi: llogaritja.pershkrimi, minutat: llogaritja.minutat, shuma: 0, shumaBruto: llogaritja.shumaBruto, shumaPrepaguar: parapagimi.shuma };
    }
    const ekzistuese = Pagesa.ngaRreshti(this.repo.gjejPagesenESesionit(sesioniId));
    
    let pagesa;
    if (ekzistuese) {
      if (ekzistuese.statusi === StatusiPageses.E_KRYER) return ekzistuese;
      if (ekzistuese.statusi === StatusiPageses.E_DESHTUAR) ekzistuese.riprovo(metoda, llogaritja.shuma);
      pagesa = ekzistuese;
    } else {
      pagesa = new Pagesa(this.repo.ruajPagesen(new Pagesa({ sesioniId: Number(sesioniId), shuma: llogaritja.shuma, metoda }).neRreshte()));
    }

    if (metoda === 'CASH') {
      pagesa.metoda = metoda;
      pagesa.shuma = llogaritja.shuma;
      pagesa.kryej(`CASH-${Date.now()}`, `Pagesa Cash u simulua me sukses: ${llogaritja.shuma} €`, this.now());
      this.sesionetService.regjistroPagesenESesionit(sesioniId, llogaritja.tarifaId, llogaritja.shuma);
      return this.repo.perditesoPagesen(pagesa.id, pagesa.neRreshte());
    }

    const procesori = ProcesoriPagesesFactory.krijo(metoda);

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

  paguajRezervimin(perdoruesi, rezervimiId, metoda, detajet = {}) {
    if (!this.rezervimetService) throw new GabimGjendjeje('Pagesa e rezervimit nuk eshte e konfiguruar');
    const r = this.rezervimetService.merrRezervimin(perdoruesi, rezervimiId);
    const ekzistuese = this.repo.gjejPagesenERezervimit(rezervimiId);
    if (ekzistuese && ekzistuese.statusi === StatusiPageses.E_KRYER) return ekzistuese;
    const automjeti = this.rezervimetService.automjetiSipasId(r.automjetiId);
    this.verifikoShumenEDorezuar(r.cmimi, detajet);
    const pagesa = ekzistuese ? Pagesa.ngaRreshti(ekzistuese) : new Pagesa({
      rezervimiId: Number(rezervimiId), perdoruesiId: r.perdoruesiId, automjetiId: r.automjetiId,
      lloji: 'REZERVIM', shuma: r.cmimi, shumaFillestare: r.cmimi, metoda,
    });
    if (!automjeti || automjeti.perdoruesiId !== perdoruesi.id) throw new GabimAutorizimi('Nuk keni qasje ne kete rezervim');
    if (pagesa.id && pagesa.statusi === StatusiPageses.E_DESHTUAR) pagesa.riprovo(metoda, r.cmimi);
    if (metoda === 'CASH') {
      pagesa.metoda = metoda;
      pagesa.shuma = r.cmimi;
      pagesa.kryej(`CASH-${Date.now()}`, `Pagesa Cash u simulua me sukses: ${r.cmimi} €`, this.now());
      return pagesa.id ? this.repo.perditesoPagesen(pagesa.id, pagesa.neRreshte()) : this.repo.ruajPagesen(pagesa.neRreshte());
    }
    const procesori = ProcesoriPagesesFactory.krijo(metoda);
    if (!pagesa.id) Object.assign(pagesa, this.repo.ruajPagesen(pagesa.neRreshte()));
    try {
      const rezultati = procesori.proceso(r.cmimi, detajet);
      if (rezultati.sukses) pagesa.kryej(rezultati.referenca, rezultati.mesazhi, this.now());
      else pagesa.deshtoi(rezultati.mesazhi);
    } catch (gabimi) {
      pagesa.deshtoi(gabimi.message);
      this.repo.perditesoPagesen(pagesa.id, pagesa.neRreshte());
      throw gabimi;
    }
    return this.repo.perditesoPagesen(pagesa.id, pagesa.neRreshte());
  }

  regjistroMosparaqitjen(rezervimiId) {
    const ekzistuese = this.repo.gjejPagesenEMosparaqitjes(rezervimiId);
    if (ekzistuese) return ekzistuese;
    const r = this.rezervimetService.merrRezervimin({ roli: 'ADMIN' }, rezervimiId);
    const tarifa = this.merrTarifen(this.vendetService.merrParkinguneVendit(r.vendiId).id);
    const shuma = tarifa.cmimiPerOre * this.tarifaMosparaqitjesOre;
    const parapagimi = Pagesa.ngaRreshti(this.repo.gjejPagesenERezervimit(rezervimiId));
    if (parapagimi && parapagimi.statusi === StatusiPageses.E_KRYER) {
      const mbetja = Math.max(0, parapagimi.shuma - shuma);
      parapagimi.rimbursimi = mbetja;
      parapagimi.tarifaMosparaqitjes = shuma;
      parapagimi.mesazhi = 'Tarifa e mosparaqitjes u zbrit nga parapagimi';
      return this.repo.perditesoPagesen(parapagimi.id, parapagimi.neRreshte());
    }
    return this.repo.ruajPagesen(new Pagesa({
      rezervimiId: Number(rezervimiId), perdoruesiId: r.perdoruesiId, automjetiId: r.automjetiId,
      lloji: 'MOSPARAQITJE', shuma, shumaFillestare: shuma, metoda: 'CASH',
      mesazhi: 'Tarife mosparaqitjeje ne pritje',
    }).neRreshte());
  }

  rimbursoRezervimin(rezervimiId) {
    const p = this.repo.gjejPagesenERezervimit(rezervimiId);
    if (!p || p.statusi !== StatusiPageses.E_KRYER) return p;
    return this.repo.perditesoPagesen(p.id, { statusi: StatusiPageses.E_RIMBURSUAR, rimbursimi: p.shuma, mesazhi: 'Parapagimi u rimbursua' });
  }

  konfirmoPagesen(pagesaId) {
    const pagesa = Pagesa.ngaRreshti(this.repo.gjejPagesen(pagesaId));
    if (!pagesa) throw new GabimNukUGjet(`Pagesa ${pagesaId} nuk ekziston`);
    if (pagesa.metoda !== 'CASH') throw new GabimGjendjeje('Vetëm pagesat Cash mund të konfirmohen nga administratori');
    pagesa.kryej(`CASH-${Date.now()}`, 'Pagesa cash u konfirmua', this.now());
    return this.repo.perditesoPagesen(pagesa.id, pagesa.neRreshte());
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
    if (perdoruesi && perdoruesi.roli === 'ADMIN') return pagesat;
    const sesionetEMia = this.sesionetService.listoSesionet(perdoruesi).map((s) => s.id);
    return pagesat.filter((p) => p.perdoruesiId === perdoruesi.id || sesionetEMia.includes(p.sesioniId));
  }
}

module.exports = { PagesatService, StatusiPageses };
