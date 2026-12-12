'use strict';
// Rregullat per automjetet dhe rezervimet e shofereve
// Moduli Sesionet & Pagesat e perdor kete sherbim kur makina hyn dhe del
const { Rezervimi, StatusiRezervimit, neDate } = require('./Rezervimi');
const NgjarjetBus = require('../shared/NgjarjetBus');
const { Roli } = require('../autentifikimi/AuthService');
const { GabimValidimi, GabimNukUGjet, GabimGjendjeje, GabimAutorizimi } = require('../shared/gabimet');

const PARAZGJEDHJET = {
  minutaTolerance: 15,   // sa minuta pritet shoferi para se rezervimi te skadoje
  maksOre: 12,           // sa ore mund te zgjase nje rezervim
  maksDitePerpara: 7,    // sa dite perpara mund te rezervohet
  maksMinutaVonese: 120, // sa mund te vonohet shoferi kur ka kolona (2 ore)
};

// operatori dhe admini i shohin te gjitha rezervimet
function eshteStaf(perdoruesi) {
  return perdoruesi && (perdoruesi.roli === Roli.OPERATOR || perdoruesi.roli === Roli.ADMIN);
}

class RezervimetService {
  constructor(rezervimetRepository, vendetService, ngjarjetBus, now, opsionet) {
    this.repo = rezervimetRepository;
    this.vendetService = vendetService;
    this.now = now || function () { return new Date(); };
    this.opsionet = Object.assign({}, PARAZGJEDHJET, opsionet);

    // kur prishet sensori i nje vendi te rezervuar, rezervimi kalon ne vend tjeter
    ngjarjetBus.abonohu(NgjarjetBus.NGJARJET.VENDI_JASHTE_FUNKSIONIT, (e) => this.kurVendiDelJashteFunksionit(e));
  }

  // Automjeti

  regjistroAutomjetin(perdoruesi, te_dhenat) {
    if (!te_dhenat.targa) {
      throw new GabimValidimi('Targa është e detyrueshme');
    }
    if (this.repo.gjejAutomjetinEPerdoruesit(perdoruesi.id)) {
      throw new GabimGjendjeje('Ky përdorues ka tashmë një automjet të regjistruar');
    }
    const targa = String(te_dhenat.targa).toUpperCase().trim();
    if (this.repo.gjejAutomjetinSipasTarges(targa)) {
      throw new GabimGjendjeje('Targa ' + targa + ' është e regjistruar');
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

  //Rezervimet 

  // krijon rezervimin dhe e rezervon nje vend te lire te moduli Vendet
  krijoRezervimin(perdoruesi, te_dhenat) {
    this.merrAutomjetin(perdoruesi); // pa automjet nuk mund te rezervosh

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

    const vendi = this.vendetService.gjejVendTeLire({ zonaId: te_dhenat.zonaId, lloji: te_dhenat.llojiVendit });
    if (!vendi) {
      throw new GabimGjendjeje('Nuk ka vend të lirë që përputhet me kërkesën');
    }
    this.vendetService.rezervoVendin(vendi.id);

    const rezervimi = new Rezervimi({
      perdoruesiId: perdoruesi.id,
      vendiId: vendi.id,
      dataRezervimit: te_dhenat.dataRezervimit,
      oraFillimit: te_dhenat.oraFillimit,
      oraMbarimit: te_dhenat.oraMbarimit,
    });
    return this.repo.ruajRezervimin(rezervimi.neRreshte());
  }

  // anulon rezervimin dhe e liron vendin
  anuloRezervimin(perdoruesi, id, arsyeja) {
    const r = this.ngarkoRezervimin(id);
    this.lejoPronarinOseStafin(perdoruesi, r.perdoruesiId);
    r.anulo(arsyeja);
    this.vendetService.liroVendin(r.vendiId);
    return this.repo.perditesoRezervimin(r.id, r.neRreshte());
  }

  merrRezervimin(perdoruesi, id) {
    const r = this.ngarkoRezervimin(id);
    this.lejoPronarinOseStafin(perdoruesi, r.perdoruesiId);
    return r.neRreshte();
  }

  // shoferi sheh vetem rezervimet e veta stafi i sheh te gjitha
  listoRezervimet(perdoruesi, filtri) {
    const f = Object.assign({}, filtri);
    if (!eshteStaf(perdoruesi)) {
      f.perdoruesiId = perdoruesi.id;
    }
    return this.repo.gjejRezervimet(f);
  }

  // shoferi njofton se do te vonohet (p.sh. kolona ne Prishtine), me se shumti 2 ore
  // mund ta ndryshoje vonesen sa here te doje, derisa rezervimi nuk ka skaduar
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
    // nuk ka kuptim te vish pasi te mbaroje rezervimi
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
        this.vendetService.liroVendin(r.vendiId);
        teSkaduara.push(this.repo.perditesoRezervimin(r.id, r.neRreshte()));
      }
    }
    return teSkaduara;
  }

  // rezervimi aktiv i vendit qe sesioni i ri te lidhet me te
  rezervimiAktivIVendit(vendiId) {
    const lista = this.repo.gjejRezervimet({ vendiId: Number(vendiId), statusi: StatusiRezervimit.AKTIV });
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

  //Kur vendi del jashte funksionit (thirret nga NgjarjetBus)

  kurVendiDelJashteFunksionit(ngjarja) {
    const vendiId = ngjarja.vendiId;
    const lista = this.repo.gjejRezervimet({ vendiId: vendiId, statusi: StatusiRezervimit.AKTIV });
    const r = Rezervimi.ngaRreshti(lista[0] || null);
    if (!r) return; // ky vend nuk kishte rezervim

    // provo nje vend te lire ne te njejten zone, pastaj kudo tjeter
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

  ngarkoRezervimin(id) {
    const r = Rezervimi.ngaRreshti(this.repo.gjejRezervimin(id));
    if (!r) {
      throw new GabimNukUGjet('Rezervimi ' + id + ' nuk ekziston');
    }
    return r;
  }
}

module.exports = RezervimetService;