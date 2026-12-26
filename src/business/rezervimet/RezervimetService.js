'use strict';
// Rregullat per automjetet dhe rezervimet e shofereve
// Moduli Sesionet & Pagesat e perdor kete sherbim kur makina hyn dhe del
const { Rezervimi, StatusiRezervimit, neDate } = require('./Rezervimi');
const crypto = require('crypto');
const NgjarjetBus = require('../shared/NgjarjetBus');
const { Roli } = require('../autentifikimi/AuthService');
const { GabimValidimi, GabimNukUGjet, GabimGjendjeje, GabimAutorizimi } = require('../shared/gabimet');

const PARAZGJEDHJET = {
  minutaTolerance: 15,   // sa minuta pritet shoferi para se rezervimi te skadoje
  maksOre: 12,           // sa ore mund te zgjase nje rezervim
  maksDitePerpara: 7,    // sa dite perpara mund te rezervohet
  maksMinutaVonese: 120, // sa mund te vonohet shoferi kur ka kolona (2 ore)
};

// admini i sheh te gjitha rezervimet
function eshteStaf(perdoruesi) {
  return perdoruesi && perdoruesi.roli === Roli.ADMIN;
}

class RezervimetService {
  constructor(rezervimetRepository, vendetService, ngjarjetBus, now, opsionet) {
    this.repo = rezervimetRepository;
    this.vendetService = vendetService;
    this.now = now || function () { return new Date(); };
    this.opsionet = Object.assign({}, PARAZGJEDHJET, opsionet);
    this.pagesatService = null;

    // kur prishet sensori i nje vendi te rezervuar, rezervimi kalon ne vend tjeter
    ngjarjetBus.abonohu(NgjarjetBus.NGJARJET.VENDI_JASHTE_FUNKSIONIT, (e) => this.kurVendiDelJashteFunksionit(e));

    // kur makina del nga nje vend qe ka rezervim me vone, vendi kthehet "i rezervuar"
    ngjarjetBus.abonohu(NgjarjetBus.NGJARJET.VENDI_U_LIRUA, (e) => this.kurVendiLirohet(e));
  }

  // Automjeti

  regjistroAutomjetin(perdoruesi, te_dhenat) {
    if (!te_dhenat.targa) {
      throw new GabimValidimi('Targa është e detyrueshme');
    }
    const targa = String(te_dhenat.targa).toUpperCase().trim();
    if (this.repo.gjejAutomjetinSipasTarges(targa)) {
      throw new GabimGjendjeje('Automjeti me k\u00ebto targa \u00ebsht\u00eb tashm\u00eb i regjistruar.');
    }
    return this.repo.ruajAutomjetin({
      perdoruesiId: perdoruesi.id,
      targa: targa,
      marka: te_dhenat.marka || null,
      modeli: te_dhenat.modeli || null,
      ngjyra: te_dhenat.ngjyra || null,
      lloji: te_dhenat.lloji || 'VETURE',
    });
  }

  merrAutomjetin(perdoruesi) {
    const automjeti = this.repo.gjejAutomjetinEPerdoruesit(perdoruesi.id);
    if (!automjeti) {
      throw new GabimNukUGjet('Nuk keni automjet të regjistruar');
    }
    return automjeti;
  }

  listoAutomjetetPer(perdoruesi) {
    return this.repo.gjejAutomjetetEPerdoruesit(perdoruesi.id);
  }

  gjejAutomjetinPerRezervim(perdoruesi, automjetiId) {
    const lista = this.repo.gjejAutomjetetEPerdoruesit(perdoruesi.id);
    if (automjetiId !== undefined && automjetiId !== null) {
      const automjeti = lista.find((a) => a.id === Number(automjetiId));
      if (!automjeti) throw new GabimAutorizimi('Ky automjet nuk i perket llogarise tuaj');
      return automjeti;
    }
    if (lista.length === 1) return lista[0];
    if (lista.length === 0) throw new GabimNukUGjet('Nuk keni automjet te regjistruar');
    throw new GabimValidimi('Zgjidhni automjetin per rezervim');
  }

  //Rezervimet 

  krijoRezervimin(perdoruesi, te_dhenat) {
    const automjeti = this.gjejAutomjetinPerRezervim(perdoruesi, te_dhenat.automjetiId);

    const fillimi = neDate(te_dhenat.dataRezervimit, te_dhenat.oraFillimit);
    const mbarimi = neDate(te_dhenat.dataRezervimit, te_dhenat.oraMbarimit);
    this.kontrolloKohen(fillimi, mbarimi);

    // shoferi nuk mund te kete dy rezervime ne te njejten kohe
    const teMia = this.repo.gjejRezervimet({ perdoruesiId: perdoruesi.id });
    for (const rreshti of teMia) {
      const r = Rezervimi.ngaRreshti(rreshti);
      if (r.eshteEHapur() && r.mbivendoset(fillimi, mbarimi)) {
        throw new GabimGjendjeje('Keni tashmë rezervimin ' + r.id + ' në këtë kohë');
      }
    }

    // shoferi mund ta zgjedhe vendin ne harte (vendiId), ose sistemi e gjen te parin te lire
    // Nje vend i rezervuar mund te rezervohet prape per nje kohe tjeter nese kohet nuk perputhen
    let vendi;
    if (te_dhenat.vendiId) {
      vendi = this.vendetService.merrVendin(te_dhenat.vendiId);
      if (vendi.statusi === 'JASHTE_FUNKSIONIT') {
        throw new GabimGjendjeje('Vendi ' + vendi.numri + ' është jashtë funksionit');
      }
      for (const rreshti of this.rezervimetEHapuraTeVendit(vendi.id)) {
        const tjetri = Rezervimi.ngaRreshti(rreshti);
        if (tjetri.mbivendoset(fillimi, mbarimi)) {
          throw new GabimGjendjeje('Vendi ' + vendi.numri + ' është i rezervuar nga ' + tjetri.oraFillimit + ' deri ' + tjetri.oraMbarimit + ' (' + tjetri.dataRezervimit + ')');
        }
      }
    } else {
      const kandidatet = this.vendetService.listoVendet({ zonaId: te_dhenat.zonaId, lloji: te_dhenat.llojiVendit })
        .filter((v) => v.statusi !== 'JASHTE_FUNKSIONIT' && v.statusi !== 'I_ZENE');
      vendi = kandidatet.find((kandidat) => {
        if (te_dhenat.parkinguId && this.vendetService.merrParkinguneVendit(kandidat.id).id !== Number(te_dhenat.parkinguId)) return false;
        return !this.rezervimetEHapuraTeVendit(kandidat.id).some((rreshti) => Rezervimi.ngaRreshti(rreshti).mbivendoset(fillimi, mbarimi));
      }) || null;
      if (!vendi) {
        throw new GabimGjendjeje('Nuk ka vend të lirë që përputhet me kërkesën');
      }
    }
    if (vendi.statusi === 'I_LIRE') {
      this.vendetService.rezervoVendin(vendi.id);
    }

    const rezervimi = new Rezervimi({
      perdoruesiId: perdoruesi.id,
      automjetiId: automjeti.id,
      vendiId: vendi.id,
      dataRezervimit: te_dhenat.dataRezervimit,
      oraFillimit: te_dhenat.oraFillimit,
      oraMbarimit: te_dhenat.oraMbarimit,
      kodi: this.kodiIRi(),
      cmimi: this.llogaritCmimin(fillimi, mbarimi, vendi.id),
    });
    return this.repo.ruajRezervimin(rezervimi.neRreshte());
  }

  cmimiRezervimi(perdoruesi, te_dhenat) {
    const automjeti = this.gjejAutomjetinPerRezervim(perdoruesi, te_dhenat.automjetiId);
    const fillimi = neDate(te_dhenat.dataRezervimit, te_dhenat.oraFillimit);
    const mbarimi = neDate(te_dhenat.dataRezervimit, te_dhenat.oraMbarimit);
    this.kontrolloKohen(fillimi, mbarimi);
    const vendi = this.vendetService.merrVendin(te_dhenat.vendiId);
    if (this.rezervimetEHapuraTeVendit(vendi.id).some((r) => Rezervimi.ngaRreshti(r).mbivendoset(fillimi, mbarimi))) {
      throw new GabimGjendjeje('Nuk ka termine t\u00eb lira p\u00ebr intervalin e zgjedhur. Ju lutemi, zgjidhni nj\u00eb interval tjet\u00ebr kohor.');
    }
    return { automjetiId: automjeti.id, cmimi: this.llogaritCmimin(fillimi, mbarimi, vendi.id) };
  }

  // anulon rezervimin dhe e liron vendin
  anuloRezervimin(perdoruesi, id, arsyeja) {
    const r = this.ngarkoRezervimin(id);
    this.lejoPronarinOseStafin(perdoruesi, r.perdoruesiId);
    r.anulo(arsyeja);
    const rreshti = this.repo.perditesoRezervimin(r.id, r.neRreshte());
    if (this.pagesatService) this.pagesatService.rimbursoRezervimin(r.id);
    this.liroNeseSKaTjeter(r.vendiId);
    return rreshti;
  }

  merrRezervimin(perdoruesi, id) {
    const r = this.ngarkoRezervimin(id);
    this.lejoPronarinOseStafin(perdoruesi, r.perdoruesiId);
    if (r.cmimi === null || r.cmimi === undefined || !Number.isFinite(Number(r.cmimi))) {
      const cmimi = this.llogaritCmimin(r.fillimi(), r.mbarimi(), r.vendiId);
      if (!Number.isFinite(Number(cmimi))) throw new GabimGjendjeje('Cmimi i rezervimit nuk mund te percaktohet');
      r.cmimi = cmimi;
      this.repo.perditesoRezervimin(r.id, { cmimi });
    }
    return r.neRreshte();
  }

  // shoferi sheh vetem rezervimet e veta stafi i sheh te gjitha
  listoRezervimet(perdoruesi, filtri) {
    const f = Object.assign({}, filtri);
    if (!eshteStaf(perdoruesi)) {
      f.perdoruesiId = perdoruesi.id;
    }
    return this.repo.gjejRezervimet(f).map((rreshti) => {
      if (rreshti.cmimi !== null && rreshti.cmimi !== undefined && Number.isFinite(Number(rreshti.cmimi))) return rreshti;
      const r = Rezervimi.ngaRreshti(rreshti);
      const cmimi = this.llogaritCmimin(r.fillimi(), r.mbarimi(), r.vendiId);
      if (!Number.isFinite(Number(cmimi))) throw new GabimGjendjeje('Cmimi i rezervimit nuk mund te percaktohet');
      return { ...rreshti, cmimi };
    });
  }

  vendosPagesatService(pagesatService) { this.pagesatService = pagesatService; }

  llogaritCmimin(fillimi, mbarimi, vendiId) {
    if (!this.pagesatService) return null;
    const parkingu = this.vendetService.merrParkinguneVendit(vendiId);
    const tarifa = this.pagesatService.merrTarifen(parkingu.id);
    const oret = Math.ceil((mbarimi - fillimi) / 3600000);
    return Math.min(oret * tarifa.cmimiPerOre, tarifa.cmimiDitor);
  }

  // shoferi njofton se do te vonohet  me se shumti 2 ore
  // mund ta ndryshoje vonesen sa here te doje derisa rezervimi nuk ka skaduar
  njoftoVonesen(perdoruesi, id, minuta) {
    const r = this.ngarkoRezervimin(id);
    if (perdoruesi.id !== r.perdoruesiId) {
      throw new GabimAutorizimi('Vetëm shoferi i rezervimit mund ta njoftojë vonesën');
    }

    const maks = this.opsionet.maksMinutaVonese;
    if (!Number.isInteger(minuta) || minuta < 0 || minuta > maks) {
      throw new GabimValidimi('Vonesa duhet të jetë nga 0 deri në ' + maks + ' minuta');
    }
    if (this.kaSkaduar(r)) {
      throw new GabimGjendjeje('Rezervimi ka skaduar, vonesa nuk mund të ndryshohet');
    }
    const mberritja = r.fillimi().getTime() + minuta * 60000;
    if (mberritja >= r.mbarimi().getTime()) {
      throw new GabimValidimi('Me këtë vonesë do të arrish pasi të mbarojë rezervimi (' + r.oraMbarimit + ')');
    }

    r.vendosVonesen(minuta);
    return this.repo.perditesoRezervimin(r.id, r.neRreshte());
  }

  // rezervimi skadon kur kalojne 15 minuta tolerance + vonesa qe ka njoftuar shoferi
  kaSkaduar(r) {
    const minutat = this.opsionet.minutaTolerance + r.minutaVonese;
    const kufiri = r.fillimi().getTime() + minutat * 60000;
    return this.now().getTime() > kufiri;
  }

  // rezervimet ku shoferi nuk erdhi ne kohe skadojne dhe vendi lirohet
  skadoMosparaqitjet() {
    const teSkaduara = [];
    const aktivet = this.repo.gjejRezervimet({ statusi: StatusiRezervimit.AKTIV });

    for (const rreshti of aktivet) {
      const r = Rezervimi.ngaRreshti(rreshti);
      if (this.kaSkaduar(r)) {
        r.skado();
        teSkaduara.push(this.repo.perditesoRezervimin(r.id, r.neRreshte()));
        this.liroNeseSKaTjeter(r.vendiId);
        if (this.pagesatService) this.pagesatService.regjistroMosparaqitjen(r.id);
      }
    }
    return teSkaduara;
  }

  // rezervimi aktiv i vendit qe sesioni i ri te lidhet me te
  rezervimiAktivIVendit(vendiId) {
    const lista = this.repo.gjejRezervimet({ vendiId: Number(vendiId), statusi: StatusiRezervimit.AKTIV });
    lista.sort(function (a, b) {
      return (a.dataRezervimit + a.oraFillimit).localeCompare(b.dataRezervimit + b.oraFillimit);
    });
    return lista[0] || null;
  }

  // shoferi erdhi: rezervimi kalon NE_PERDORIM
  filloPerdorimin(rezervimiId, sesioniId) {
    const r = this.ngarkoRezervimin(rezervimiId);
    r.filloPerdorimin(sesioniId);
    return this.repo.perditesoRezervimin(r.id, r.neRreshte());
  }

  // shoferi doli: rezervimi kalon PERFUNDUAR
  perfundoPerdorimin(rezervimiId) {
    const r = Rezervimi.ngaRreshti(this.repo.gjejRezervimin(rezervimiId));
    if (!r || r.statusi !== StatusiRezervimit.NE_PERDORIM) {
      return null;
    }
    r.perfundo();
    return this.repo.perditesoRezervimin(r.id, r.neRreshte());
  }

  automjetiSipasId(id) {
    return this.repo.gjejAutomjetin(id);
  }

  automjetiIPerdoruesit(perdoruesiId) {
    return this.repo.gjejAutomjetinEPerdoruesit(perdoruesiId);
  }


  rezervimetEVendit(perdoruesi, vendiId) {
    const lista = this.rezervimetEHapuraTeVendit(Number(vendiId));
    lista.sort(function (a, b) {
      return (a.dataRezervimit + a.oraFillimit).localeCompare(b.dataRezervimit + b.oraFillimit);
    });
    return lista.map(function (r) {
      const eshteImi = perdoruesi && r.perdoruesiId === perdoruesi.id;
      return {
        id: r.id,
        dataRezervimit: r.dataRezervimit,
        oraFillimit: r.oraFillimit,
        oraMbarimit: r.oraMbarimit,
        statusi: r.statusi,
        eshteImi: eshteImi,
      };
    });
  }

  // gjen rezervimin aktiv me kodin e QR-se 
  gjejRezerviminMeKod(kodi) {
    if (!kodi) {
      throw new GabimValidimi('Kodi i QR-së mungon');
    }
    const lista = this.repo.gjejRezervimet({ kodi: String(kodi).toUpperCase().trim(), statusi: StatusiRezervimit.AKTIV });
    if (!lista[0]) {
      throw new GabimNukUGjet('Ky kod nuk i takon asnjë rezervimi aktiv');
    }
    return lista[0];
  }

  //te gjitha makinat e regjistruara
  listoAutomjetet() {
    return this.repo.gjejAutomjetet();
  }

  // makina doli: nese vendi ka ende rezervim aktiv per me vone shenohet prape i rezervuar
  kurVendiLirohet(ngjarja) {
    if (this.rezervimetEHapuraTeVendit(ngjarja.vendiId).some(function (r) { return r.statusi === StatusiRezervimit.AKTIV; })) {
      this.vendetService.rezervoVendin(ngjarja.vendiId);
    }
  }

  //Kur vendi del jashte funksionit

  kurVendiDelJashteFunksionit(ngjarja) {
    const vendiId = ngjarja.vendiId;
    const lista = this.repo.gjejRezervimet({ vendiId: vendiId, statusi: StatusiRezervimit.AKTIV });
    const r = Rezervimi.ngaRreshti(lista[0] || null);
    if (!r) return; 

    // provo nje vend te lire ne te njejten zone pastaj kudo tjeter
    const vendiIPrishur = this.vendetService.merrVendin(vendiId);
    let vendiIRi = this.vendetService.gjejVendTeLire({ zonaId: vendiIPrishur.zonaId, lloji: vendiIPrishur.lloji });
    if (!vendiIRi) {
      vendiIRi = this.vendetService.gjejVendTeLire({ lloji: vendiIPrishur.lloji });
    }

    if (vendiIRi) {
      this.vendetService.rezervoVendin(vendiIRi.id);
      this.repo.perditesoRezervimin(r.id, { vendiId: vendiIRi.id });
    } else {
      r.anulo('Vendi doli jashtë funksionit dhe nuk ka vend zëvendësues');
      this.repo.perditesoRezervimin(r.id, r.neRreshte());
    }
  }

  //Ndihmese 

  kontrolloKohen(fillimi, mbarimi) {
    if (mbarimi <= fillimi) {
      throw new GabimValidimi('Ora e mbarimit duhet të jetë pas orës së fillimit');
    }
    const oret = (mbarimi - fillimi) / 3600000;
    if (oret > this.opsionet.maksOre) {
      throw new GabimValidimi('Rezervimi nuk mund të jetë më i gjatë se ' + this.opsionet.maksOre + ' orë');
    }
    const tani = this.now().getTime();
    if (fillimi.getTime() < tani - 5 * 60000) {
      throw new GabimValidimi('Fillimi nuk mund të jetë në të kaluarën');
    }
    if (fillimi.getTime() > tani + this.opsionet.maksDitePerpara * 86400000) {
      throw new GabimValidimi('Mund të rezervohet më së shumti ' + this.opsionet.maksDitePerpara + ' ditë përpara');
    }
  }

  lejoPronarinOseStafin(perdoruesi, pronariId) {
    if (!eshteStaf(perdoruesi) && perdoruesi.id !== pronariId) {
      throw new GabimAutorizimi('Nuk keni qasje në këtë të dhënë');
    }
  }

  rezervimetEHapuraTeVendit(vendiId) {
    return this.repo.gjejRezervimet({ vendiId: Number(vendiId) }).filter(function (r) {
      return r.statusi === StatusiRezervimit.AKTIV || r.statusi === StatusiRezervimit.NE_PERDORIM;
    });
  }

  // vendi lirohet vetem kur nuk ka me asnje rezervim aktiv dhe askush seshte brenda
  liroNeseSKaTjeter(vendiId) {
    const vendi = this.vendetService.merrVendin(vendiId);
    if (vendi.statusi !== 'I_REZERVUAR') return;
    if (this.rezervimetEHapuraTeVendit(vendiId).length === 0) {
      this.vendetService.liroVendin(vendiId);
    }
  }

  // kod i shkurter per QR 
  kodiIRi() {
    const shenjat = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let kodi = '';
    for (const b of crypto.randomBytes(6)) kodi += shenjat[b % shenjat.length];
    return kodi;
  }

  ngarkoRezervimin(id) {
    const r = Rezervimi.ngaRreshti(this.repo.gjejRezervimin(id));
    if (!r) {
      throw new GabimNukUGjet('Rezervimi ' + id + ' nuk ekziston');
    }
    return r;
  }
}

module.exports = RezervimetService;
