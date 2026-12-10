'use strict';
/**
 * Shërbimet e ofruara: regjistroAutomjetin, merrAutomjetin, krijoRezervimin, anuloRezervimin,
 *   merrRezervimin, listoRezervimet, skadoMosparaqitjet, merrSesionin, listoSesionet,
 *   regjistroPagesenESesionit (për Pagesat).
 * Shërbimet e kërkuara: VendetService (moduli Vendet), RezervimetRepository,
 *   NgjarjetBus (abonim — modeli Observer).
 */
const { Rezervimi, StatusiRezervimit, neDate } = require('./Rezervimi');
const { SesioniParkimit } = require('./SesioniParkimit');
const NgjarjetBus = require('../shared/NgjarjetBus');
const { Roli } = require('../autentifikimi/AuthService');
const {
  GabimValidimi, GabimNukUGjet, GabimGjendjeje, GabimAutorizimi,
} = require('../shared/gabimet');

const PARAZGJEDHJET = Object.freeze({
  minutaTolerance: 15,   // sa pret sistemi para se rezervimi të skadojë
  maksOre: 12,           // kohëzgjatja maksimale e një rezervimi
  maksDitePerpara: 7,    // sa ditë përpara mund të rezervohet
});

const eshteStaf = (p) => p && [Roli.OPERATOR, Roli.ADMIN].includes(p.roli);

class RezervimetService {
  constructor(rezervimetRepository, vendetService, ngjarjetBus, now = () => new Date(), opsionet = {}) {
    this.repo = rezervimetRepository;
    this.vendetService = vendetService;
    this.now = now;
    this.opsionet = { ...PARAZGJEDHJET, ...opsionet };

    // Observer: ky modul abonohet te ngjarjet që publikon moduli Vendet.
    ngjarjetBus.abonohu(NgjarjetBus.NGJARJET.VENDI_U_ZU, (e) => this.kurVendiZihet(e));
    ngjarjetBus.abonohu(NgjarjetBus.NGJARJET.VENDI_U_LIRUA, (e) => this.kurVendiLirohet(e));
    ngjarjetBus.abonohu(NgjarjetBus.NGJARJET.VENDI_JASHTE_FUNKSIONIT, (e) => this.kurVendiDelJashteFunksionit(e));
  }

  // ---------- Automjeti (Perdoruesi 1 — 0..1 Automjeti) ----------

  regjistroAutomjetin(perdoruesi, { targa, marka = null, modeli = null, ngjyra = null, lloji = 'VETURE' }) {
    if (!targa) throw new GabimValidimi('Targa është e detyrueshme');
    if (this.repo.gjejAutomjetinEPerdoruesit(perdoruesi.id)) throw new GabimGjendjeje('Ky përdorues ka tashmë një automjet të regjistruar');
    const t = String(targa).toUpperCase().trim();
    if (this.repo.gjejAutomjetinSipasTarges(t)) throw new GabimGjendjeje(`Targa ${t} është e regjistruar`);
    return this.repo.ruajAutomjetin({ perdoruesiId: perdoruesi.id, targa: t, marka, modeli, ngjyra, lloji });
  }

  merrAutomjetin(perdoruesi) {
    const a = this.repo.gjejAutomjetinEPerdoruesit(perdoruesi.id);
    if (!a) throw new GabimNukUGjet('Nuk keni automjet të regjistruar');
    return a;
  }

  // ---------- Rezervimi ----------

  /**
   * Krijon rezervimin dhe e rezervon vendin te moduli Vendet.
   * Para: përdoruesi ka automjet; data/ora të vlefshme; mbarimi pas fillimit; ≤ 12 orë;
   *       fillimi jo në të kaluarën dhe ≤ 7 ditë përpara; pa rezervim tjetër të hapur që mbivendoset;
   *       ka vend të lirë.
   * Pas: rezervim AKTIV; vendi I_REZERVUAR.
   */
  krijoRezervimin(perdoruesi, { dataRezervimit, oraFillimit, oraMbarimit, zonaId, llojiVendit }) {
    this.merrAutomjetin(perdoruesi);
    const fillimi = neDate(dataRezervimit, oraFillimit);
    const mbarimi = neDate(dataRezervimit, oraMbarimit);
    this._validoPeriudhen(fillimi, mbarimi);

    const perplasje = this.repo.gjejRezervimet({ perdoruesiId: perdoruesi.id })
      .map(Rezervimi.ngaRreshti)
      .find((r) => r.eshteEHapur() && r.mbivendoset(fillimi, mbarimi));
    if (perplasje) throw new GabimGjendjeje(`Keni tashmë rezervimin ${perplasje.id} në këtë kohë`);

    const vendi = this.vendetService.gjejVendTeLire({ zonaId, lloji: llojiVendit });
    if (!vendi) throw new GabimGjendjeje('Nuk ka vend të lirë që përputhet me kërkesën');
    this.vendetService.rezervoVendin(vendi.id);

    return this.repo.ruajRezervimin(new Rezervimi({
      perdoruesiId: perdoruesi.id, vendiId: vendi.id, dataRezervimit, oraFillimit, oraMbarimit,
    }).neRreshte());
  }

  /** Para: rezervimi AKTIV; kërkuesi është pronari ose stafi. Pas: ANULUAR dhe vendi I_LIRE. */
  anuloRezervimin(perdoruesi, id, arsyeja) {
    const r = this._ngarkoRezervimin(id);
    this._lejoPronarinOseStafin(perdoruesi, r.perdoruesiId);
    r.anulo(arsyeja);
    this.vendetService.liroVendin(r.vendiId);
    return this.repo.perditesoRezervimin(r.id, r.neRreshte());
  }

  merrRezervimin(perdoruesi, id) {
    const r = this._ngarkoRezervimin(id);
    this._lejoPronarinOseStafin(perdoruesi, r.perdoruesiId);
    return r.neRreshte();
  }

  /** Shoferi sheh vetëm rezervimet e veta; stafi i sheh të gjitha. */
  listoRezervimet(perdoruesi, filtri = {}) {
    const f = { ...filtri };
    if (!eshteStaf(perdoruesi)) f.perdoruesiId = perdoruesi.id;
    return this.repo.gjejRezervimet(f);
  }

  /** Rezervimet AKTIV ku shoferi nuk erdhi brenda tolerancës → SKADUAR, vendi lirohet. */
  skadoMosparaqitjet() {
    const kufiri = this.now().getTime() - this.opsionet.minutaTolerance * 60000;
    return this.repo.gjejRezervimet({ statusi: StatusiRezervimit.AKTIV })
      .map(Rezervimi.ngaRreshti)
      .filter((r) => r.fillimi().getTime() < kufiri)
      .map((r) => {
        r.skado();
        this.vendetService.liroVendin(r.vendiId);
        return this.repo.perditesoRezervimin(r.id, r.neRreshte());
      });
  }

  // ---------- SesioniParkimit ----------

  merrSesionin(perdoruesi, id) {
    const s = this._pamjaESesionit(this._ngarkoSesionin(id));
    if (perdoruesi) this._lejoPronarinOseStafin(perdoruesi, s.perdoruesiId);
    return s;
  }

  listoSesionet(perdoruesi) {
    if (eshteStaf(perdoruesi)) return this.repo.gjejSesionet().map((s) => this._pamjaESesionit(SesioniParkimit.ngaRreshti(s)));
    const a = this.repo.gjejAutomjetinEPerdoruesit(perdoruesi.id);
    if (!a) return [];
    return this.repo.gjejSesionet({ automjetiId: a.id }).map((s) => this._pamjaESesionit(SesioniParkimit.ngaRreshti(s)));
  }

  /**
   * Thirret nga moduli Tarifat & Pagesat pasi pagesa kryhet me sukses.
   * Para: sesioni është PERFUNDUAR (ka dalje, s'ka shumë). Pas: tarifaId dhe shumaTotale janë ruajtur.
   */
  regjistroPagesenESesionit(sesioniId, tarifaId, shuma) {
    const s = this._ngarkoSesionin(sesioniId);
    s.regjistroPagesen(tarifaId, shuma);
    return this._pamjaESesionit(SesioniParkimit.ngaRreshti(this.repo.perditesoSesionin(s.id, s.neRreshte())));
  }

  // ---------- Vëzhguesit (Observer) ----------

  /** Hapet sesioni. Nëse vendi ishte i rezervuar, rezervimi kalon NE_PERDORIM dhe lidhet me sesionin. */
  kurVendiZihet({ vendiId, koha }) {
    const r = Rezervimi.ngaRreshti(this.repo.gjejRezervimet({ vendiId, statusi: StatusiRezervimit.AKTIV })[0] || null);
    const automjeti = r ? this.repo.gjejAutomjetinEPerdoruesit(r.perdoruesiId) : null;
    const sesioni = this.repo.ruajSesionin(new SesioniParkimit({
      vendiId, automjetiId: automjeti ? automjeti.id : null, rezervimiId: r ? r.id : null, hyrja: koha.toISOString(),
    }).neRreshte());
    if (r) {
      r.filloPerdorimin(sesioni.id);
      this.repo.perditesoRezervimin(r.id, r.neRreshte());
    }
  }

  /** Mbyllet sesioni i hapur i vendit (dalja). Rezervimi i lidhur kalon PERFUNDUAR. */
  kurVendiLirohet({ vendiId, koha }) {
    const s = SesioniParkimit.ngaRreshti(this.repo.gjejSesionet({ vendiId, hapur: true })[0] || null);
    if (!s) return;
    s.mbyll(koha);
    this.repo.perditesoSesionin(s.id, s.neRreshte());
    if (s.rezervimiId) {
      const r = Rezervimi.ngaRreshti(this.repo.gjejRezervimin(s.rezervimiId));
      if (r && r.statusi === StatusiRezervimit.NE_PERDORIM) {
        r.perfundo();
        this.repo.perditesoRezervimin(r.id, r.neRreshte());
      }
    }
  }

  /** Vendi i rezervuar doli jashtë funksionit: kalo rezervimin në një vend tjetër, përndryshe anuloje. */
  kurVendiDelJashteFunksionit({ vendiId }) {
    const r = Rezervimi.ngaRreshti(this.repo.gjejRezervimet({ vendiId, statusi: StatusiRezervimit.AKTIV })[0] || null);
    if (!r) return;
    const iPrishur = this.vendetService.merrVendin(vendiId);
    const zevendesim = this.vendetService.gjejVendTeLire({ zonaId: iPrishur.zonaId, lloji: iPrishur.lloji })
      || this.vendetService.gjejVendTeLire({ lloji: iPrishur.lloji });
    if (zevendesim) {
      this.vendetService.rezervoVendin(zevendesim.id);
      this.repo.perditesoRezervimin(r.id, { vendiId: zevendesim.id });
    } else {
      r.anulo('Vendi doli jashtë funksionit dhe nuk ka vend zëvendësues');
      this.repo.perditesoRezervimin(r.id, r.neRreshte());
    }
  }

  // ---------- Ndihmëse ----------

  _validoPeriudhen(fillimi, mbarimi) {
    if (mbarimi <= fillimi) throw new GabimValidimi('Ora e mbarimit duhet të jetë pas orës së fillimit');
    if ((mbarimi - fillimi) / 3600000 > this.opsionet.maksOre) {
      throw new GabimValidimi(`Rezervimi nuk mund të jetë më i gjatë se ${this.opsionet.maksOre} orë`);
    }
    const tani = this.now().getTime();
    if (fillimi.getTime() < tani - 5 * 60000) throw new GabimValidimi('Fillimi nuk mund të jetë në të kaluarën');
    if (fillimi.getTime() > tani + this.opsionet.maksDitePerpara * 86400000) {
      throw new GabimValidimi(`Mund të rezervohet më së shumti ${this.opsionet.maksDitePerpara} ditë përpara`);
    }
  }

  _pamjaESesionit(s) {
    const automjeti = s.automjetiId ? this.repo.gjejAutomjetin(s.automjetiId) : null;
    return { ...s.neRreshte(), gjendja: s.gjendja(), perdoruesiId: automjeti ? automjeti.perdoruesiId : null };
  }

  _lejoPronarinOseStafin(perdoruesi, pronariId) {
    if (!eshteStaf(perdoruesi) && perdoruesi.id !== pronariId) {
      throw new GabimAutorizimi('Nuk keni qasje në këtë të dhënë');
    }
  }

  _ngarkoRezervimin(id) {
    const r = Rezervimi.ngaRreshti(this.repo.gjejRezervimin(id));
    if (!r) throw new GabimNukUGjet(`Rezervimi ${id} nuk ekziston`);
    return r;
  }

  _ngarkoSesionin(id) {
    const s = SesioniParkimit.ngaRreshti(this.repo.gjejSesionin(id));
    if (!s) throw new GabimNukUGjet(`Sesioni ${id} nuk ekziston`);
    return s;
  }
}

module.exports = RezervimetService;
