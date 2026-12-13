'use strict';
// Rregullat per parkingjet zonat dhe vendet si krijohen ndryshohen dhe fshihen
// si gjendet nje vend i lire, dhe cka ndodh kur nje makine hyn ose del

const { VendParkimi, StatusiVendit, LlojiVendit, StatusiSensorit } = require('./VendParkimi');
const NgjarjetBus = require('../shared/NgjarjetBus');
const { GabimValidimi, GabimNukUGjet, GabimGjendjeje } = require('../shared/gabimet');

class VendetService {
  constructor(vendetRepository, ngjarjetBus, now) {
    this.repo = vendetRepository;
    this.bus = ngjarjetBus;
    this.now = now || function () { return new Date(); };
  }

  //  Parkingjet 

  krijoParkingun(te_dhenat) {
    const t = te_dhenat || {};
    if (!t.emri || !t.adresa) {
      throw new GabimValidimi('Emri dhe adresa e parkingut janë të detyrueshme');
    }
    const kapaciteti = Number(t.kapaciteti);
    if (!Number.isInteger(kapaciteti) || kapaciteti < 1) {
      throw new GabimValidimi('Kapaciteti duhet të jetë numër i plotë më i madh se 0');
    }
    return this.repo.ruajParkingun({
      emri: t.emri,
      adresa: t.adresa,
      lagjja: t.lagjja || null,
      kapaciteti: kapaciteti,
      orari: t.orari || '00:00-24:00',
    });
  }

  merrParkingun(parkinguId) {
    const p = this.repo.gjejParkingun(parkinguId);
    if (!p) {
      throw new GabimNukUGjet('Parkingu ' + parkinguId + ' nuk ekziston');
    }
    return p;
  }

  // lista e parkingjeve secili me zonat e veta
  listoParkingjet() {
    const parkingjet = this.repo.gjejParkingjet();
    for (const p of parkingjet) {
      p.zonat = this.repo.gjejZonat(p.id);
    }
    return parkingjet;
  }

  // parkingu fshihet vetem kur asnje vend nuk eshte i zene ose i rezervuar
  fshiParkingun(parkinguId) {
    const parkingu = this.merrParkingun(parkinguId);
    const zonat = this.repo.gjejZonat(parkingu.id);

    for (const zona of zonat) {
      for (const v of this.repo.gjejVendet({ zonaId: zona.id })) {
        if (v.statusi === StatusiVendit.I_ZENE || v.statusi === StatusiVendit.I_REZERVUAR) {
          throw new GabimGjendjeje('Parkingu nuk mund të fshihet: vendi ' + v.numri + ' është i zënë ose i rezervuar');
        }
      }
    }

    for (const zona of zonat) {
      for (const v of this.repo.gjejVendet({ zonaId: zona.id })) {
        if (v.sensoriId) this.repo.fshiSensorin(v.sensoriId);
        this.repo.fshiVendin(v.id);
      }
      this.repo.fshiZonen(zona.id);
    }
    this.repo.fshiParkingun(parkingu.id);
    return { uFshi: parkingu.id };
  }

  //  Zonat 

  krijoZonen(te_dhenat) {
    const t = te_dhenat || {};
    this.merrParkingun(t.parkinguId);
    if (!t.emri) {
      throw new GabimValidimi('Emri i zonës është i detyrueshëm');
    }
    const ekziston = this.repo.gjejZonat(t.parkinguId).some(function (z) { return z.emri === t.emri; });
    if (ekziston) {
      throw new GabimGjendjeje('Zona ' + t.emri + ' ekziston në këtë parking');
    }
    return this.repo.ruajZonen({
      parkinguId: Number(t.parkinguId),
      emri: t.emri,
      kati: t.kati || 0,
      numriVendeve: 0,
    });
  }

  //  Vendet 

  // krijon vendin bashke me sensorin e vet, kontrollon zonen, numrin dhe kapacitetin e parkingut
  krijoVendin(te_dhenat) {
    const t = te_dhenat || {};
    const lloji = t.lloji || LlojiVendit.STANDARD;
    const zona = this.repo.gjejZonen(t.zonaId);
    if (!zona) {
      throw new GabimNukUGjet('Zona ' + t.zonaId + ' nuk ekziston');
    }
    if (!t.numri) {
      throw new GabimValidimi('Numri i vendit është i detyrueshëm');
    }
    this.kontrolloLlojin(lloji);
    this.kontrolloNumrin(zona, t.numri, null);

    const parkingu = this.repo.gjejParkingun(zona.parkinguId);
    let teGjitha = 0;
    for (const z of this.repo.gjejZonat(parkingu.id)) teGjitha += z.numriVendeve;
    if (teGjitha >= parkingu.kapaciteti) {
      throw new GabimGjendjeje('Parkingu ka arritur kapacitetin (' + parkingu.kapaciteti + ')');
    }

    const vendi = this.repo.ruajVendin(new VendParkimi({ zonaId: zona.id, numri: t.numri, lloji: lloji }).neRreshte());
    const sensori = this.repo.ruajSensorin({
      vendiId: vendi.id,
      lloji: t.llojiSensorit || 'ULTRASONIK',
      statusi: StatusiSensorit.AKTIV,
      dataInstalimit: this.now().toISOString().slice(0, 10),
    });
    this.repo.perditesoZonen(zona.id, { numriVendeve: zona.numriVendeve + 1 });
    return this.repo.perditesoVendin(vendi.id, { sensoriId: sensori.id });
  }

  // admini ndryshon numrin ose llojin e vendit
  ndryshoVendin(vendiId, te_dhenat) {
    const t = te_dhenat || {};
    const vendi = this.merrVendin(vendiId);
    const ndryshimet = {};

    if (t.numri !== undefined && t.numri !== vendi.numri) {
      if (!t.numri) throw new GabimValidimi('Numri i vendit është i detyrueshëm');
      this.kontrolloNumrin(this.repo.gjejZonen(vendi.zonaId), t.numri, vendi.id);
      ndryshimet.numri = t.numri;
    }
    if (t.lloji !== undefined) {
      this.kontrolloLlojin(t.lloji);
      ndryshimet.lloji = t.lloji;
    }
    return this.repo.perditesoVendin(vendi.id, ndryshimet);
  }

  // vendi fshihet vetem kur nuk eshte i zene ose i rezervuar
  fshiVendin(vendiId) {
    const vendi = this.merrVendin(vendiId);
    if (vendi.statusi === StatusiVendit.I_ZENE || vendi.statusi === StatusiVendit.I_REZERVUAR) {
      throw new GabimGjendjeje('Vendi ' + vendi.numri + ' është i zënë ose i rezervuar dhe nuk mund të fshihet');
    }
    if (vendi.sensoriId) this.repo.fshiSensorin(vendi.sensoriId);
    this.repo.fshiVendin(vendi.id);
    const zona = this.repo.gjejZonen(vendi.zonaId);
    this.repo.perditesoZonen(zona.id, { numriVendeve: Math.max(0, zona.numriVendeve - 1) });
    return { uFshi: vendi.id };
  }

  merrVendin(vendiId) {
    const v = this.repo.gjejVendin(vendiId);
    if (!v) {
      throw new GabimNukUGjet('Vendi ' + vendiId + ' nuk ekziston');
    }
    return v;
  }

  listoVendet(filtri) {
    return this.repo.gjejVendet(filtri);
  }

  // per secilen zone: sa vende jane te lira, te rezervuara, te zena dhe jashte funksionit
  // me parkinguId tregon vetem zonat e atij parkingu
  disponueshmeria(parkinguId) {
    const rezultati = [];
    for (const zona of this.repo.gjejZonat(parkinguId)) {
      const vendet = this.repo.gjejVendet({ zonaId: zona.id });
      const sa = function (statusi) {
        return vendet.filter(function (v) { return v.statusi === statusi; }).length;
      };
      rezultati.push({
        parkinguId: zona.parkinguId,
        zonaId: zona.id,
        zona: zona.emri,
        gjithsej: vendet.length,
        teLira: sa(StatusiVendit.I_LIRE),
        teRezervuara: sa(StatusiVendit.I_REZERVUAR),
        teZena: sa(StatusiVendit.I_ZENE),
        jashteFunksionit: sa(StatusiVendit.JASHTE_FUNKSIONIT),
      });
    }
    return rezultati;
  }

  // parkingu ku ndodhet vendi (per tarifen e pageses)
  merrParkinguneVendit(vendiId) {
    const vendi = this.merrVendin(vendiId);
    return this.repo.gjejParkingun(this.repo.gjejZonen(vendi.zonaId).parkinguId);
  }


  // vendi i pare i lire nese skaa kthen null
  gjejVendTeLire(filtri) {
    const f = filtri || {};
    const kerko = { statusi: StatusiVendit.I_LIRE };
    if (f.zonaId !== undefined && f.zonaId !== null) kerko.zonaId = Number(f.zonaId);
    if (f.lloji) kerko.lloji = f.lloji;
    let vendet = this.repo.gjejVendet(kerko).sort(function (a, b) { return a.id - b.id; });

    if (f.parkinguId) {
      const zonatEParkingut = this.repo.gjejZonat(f.parkinguId).map(function (z) { return z.id; });
      vendet = vendet.filter(function (v) { return zonatEParkingut.includes(v.zonaId); });
    }
    return vendet[0] || null;
  }

  rezervoVendin(vendiId) {
    return this.ndrysho(vendiId, function (v) { v.rezervo(); });
  }

  liroVendin(vendiId) {
    return this.ndrysho(vendiId, function (v) { v.liro(); });
  }
  // sensori lajmeron qe vendi u zu ose u lirua
  regjistroLeximin(sensoriId, iZene) {
    if (typeof iZene !== 'boolean') {
      throw new GabimValidimi('iZene duhet të jetë true ose false');
    }
    const sensori = this.repo.gjejSensorin(sensoriId);
    if (!sensori) {
      throw new GabimNukUGjet('Sensori ' + sensoriId + ' nuk ekziston');
    }
    if (sensori.statusi !== StatusiSensorit.AKTIV) {
      throw new GabimGjendjeje('Sensori ' + sensoriId + ' ka defekt; leximi refuzohet');
    }
    return this.ndryshoZenien(sensori.vendiId, iZene, null);
  }

  // operatori ose admini e shenon vendin te zene ose te lire nga paneli
  vendosZenien(vendiId, iZene) {
    if (typeof iZene !== 'boolean') {
      throw new GabimValidimi('iZene duhet të jetë true ose false');
    }
    const vendi = this.merrVendin(vendiId);
    if (vendi.statusi === StatusiVendit.JASHTE_FUNKSIONIT) {
      throw new GabimGjendjeje('Vendi ' + vendi.numri + ' është jashtë funksionit');
    }
    return this.ndryshoZenien(vendiId, iZene, null);
  }

  // e perbashketa per sensorin stafin dhe shoferin ndryshon gjendjen dhe njofton modulet tjera
  ndryshoZenien(vendiId, iZene, automjetiId) {
    const vendi = VendParkimi.ngaRreshti(this.repo.gjejVendin(vendiId));
    if (!vendi) {
      throw new GabimNukUGjet('Vendi ' + vendiId + ' nuk ekziston');
    }
    const para = vendi.statusi;
    const koha = this.now();

    if (iZene && para !== StatusiVendit.I_ZENE) {
      vendi.ze();
      this.repo.perditesoVendin(vendi.id, { statusi: vendi.statusi });
      this.bus.publiko(NgjarjetBus.NGJARJET.VENDI_U_ZU, {
        vendiId: vendi.id,
        ishteIRezervuar: para === StatusiVendit.I_REZERVUAR,
        automjetiId: automjetiId || null,
        koha: koha,
      });
    } else if (!iZene && para === StatusiVendit.I_ZENE) {
      vendi.lirohet();
      this.repo.perditesoVendin(vendi.id, { statusi: vendi.statusi });
      this.bus.publiko(NgjarjetBus.NGJARJET.VENDI_U_LIRUA, { vendiId: vendi.id, koha: koha });
    }
    return this.repo.gjejVendin(vendi.id);
  }

  //  Sensoret 

  // sensori u prish vendi del jashte funksionit dhe nuk u ofrohet me shofereve
  raportoDefektin(sensoriId) {
    const sensori = this.repo.gjejSensorin(sensoriId);
    if (!sensori) {
      throw new GabimNukUGjet('Sensori ' + sensoriId + ' nuk ekziston');
    }
    this.repo.perditesoSensorin(sensori.id, { statusi: StatusiSensorit.DEFEKT });
    const vendi = this.ndrysho(sensori.vendiId, function (v) { v.nxirrJashteFunksionit(); });
    this.bus.publiko(NgjarjetBus.NGJARJET.VENDI_JASHTE_FUNKSIONIT, { vendiId: vendi.id, koha: this.now() });
    return vendi;
  }

  // sensori u rregullua vendi kthehet i lire
  riparoSensorin(sensoriId) {
    const sensori = this.repo.gjejSensorin(sensoriId);
    if (!sensori) {
      throw new GabimNukUGjet('Sensori ' + sensoriId + ' nuk ekziston');
    }
    this.repo.perditesoSensorin(sensori.id, { statusi: StatusiSensorit.AKTIV });
    return this.ndrysho(sensori.vendiId, function (v) { v.riktheFunksionin(); });
  }

  //  Ndihmese 

  kontrolloLlojin(lloji) {
    if (!Object.values(LlojiVendit).includes(lloji)) {
      throw new GabimValidimi('Lloj vendi i panjohur: ' + lloji);
    }
  }

  // numri i vendit duhet te jete unik brenda zones 
  kontrolloNumrin(zona, numri, perjashtimiId) {
    const ekziston = this.repo.gjejVendet({ zonaId: zona.id }).some(function (v) {
      return v.numri === numri && v.id !== perjashtimiId;
    });
    if (ekziston) {
      throw new GabimGjendjeje('Vendi ' + numri + ' ekziston në zonën ' + zona.emri);
    }
  }

  // ngarkon vendin e ndryshon gjendjen dhe e ruan
  ndrysho(vendiId, ndryshimi) {
    const vendi = VendParkimi.ngaRreshti(this.repo.gjejVendin(vendiId));
    if (!vendi) {
      throw new GabimNukUGjet('Vendi ' + vendiId + ' nuk ekziston');
    }
    ndryshimi(vendi);
    return this.repo.perditesoVendin(vendi.id, { statusi: vendi.statusi });
  }
}

module.exports = VendetService;