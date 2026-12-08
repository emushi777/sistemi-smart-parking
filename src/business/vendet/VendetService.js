'use strict';
// rregullat: si krijohet nje parking, zone/vend, si gjendet nje vend i lire,
// çka ndodh kur sensori thot qe nje makine hyri/doli.

const { VendParkimi, StatusiVendit, LlojiVendit, StatusiSensorit } = require('./VendParkimi');
const NgjarjetBus = require('../shared/NgjarjetBus');
const { GabimValidimi, GabimNukUGjet, GabimGjendjeje } = require('../shared/gabimet');

class VendetService {
  constructor(vendetRepository, ngjarjetBus, now = () => new Date()) {
    this.repo = vendetRepository;
    this.bus = ngjarjetBus;
    this.now = now;
  }

  // Krijimi i parkingut, zonave dhe vendeve 

  krijoParkingun({ emri, adresa, lagjja = null, kapaciteti, orari = '00:00-24:00' }) {
    if (!emri || !adresa) throw new GabimValidimi('Emri dhe adresa e parkingut janë të detyrueshme');
    if (!Number.isInteger(kapaciteti) || kapaciteti < 1) throw new GabimValidimi('Kapaciteti duhet të jetë numër i plotë > 0');
    return this.repo.ruajParkingun({ emri, adresa, lagjja, kapaciteti, orari });
  }

  krijoZonen({ parkinguId, emri, kati = 0 }) {
    if (!this.repo.gjejParkingun(parkinguId)) throw new GabimNukUGjet(`Parkingu ${parkinguId} nuk ekziston`);
    if (!emri) throw new GabimValidimi('Emri i zonës është i detyrueshëm');
    return this.repo.ruajZonen({ parkinguId: Number(parkinguId), emri, kati, numriVendeve: 0 });
  }

  // e krijon vendin bashk me sensor, e kontrollon a eksizton zona edhe a eshte i lire parkingu

  krijoVendin({ zonaId, numri, lloji = LlojiVendit.STANDARD, llojiSensorit = 'ULTRASONIK' }) {
    const zona = this.repo.gjejZonen(zonaId);
    if (!zona) throw new GabimNukUGjet(`Zona ${zonaId} nuk ekziston`);
    if (!numri) throw new GabimValidimi('Numri i vendit është i detyrueshëm');
    if (!Object.values(LlojiVendit).includes(lloji)) throw new GabimValidimi(`Lloj vendi i panjohur: ${lloji}`);
    if (this.repo.gjejVendet({ zonaId: zona.id }).some((v) => v.numri === numri)) {
      throw new GabimGjendjeje(`Vendi ${numri} ekziston në zonën ${zona.emri}`);
    }
    const parkingu = this.repo.gjejParkingun(zona.parkinguId);
    const teGjitha = this.repo.gjejZonat(parkingu.id).reduce((s, z) => s + z.numriVendeve, 0);
    if (teGjitha >= parkingu.kapaciteti) throw new GabimGjendjeje(`Parkingu ka arritur kapacitetin (${parkingu.kapaciteti})`);

    const vendi = this.repo.ruajVendin(new VendParkimi({ zonaId: zona.id, numri, lloji }).neRreshte());
    const sensori = this.repo.ruajSensorin({
      vendiId: vendi.id, lloji: llojiSensorit, statusi: StatusiSensorit.AKTIV,
      dataInstalimit: this.now().toISOString().slice(0, 10),
    });
    this.repo.perditesoZonen(zona.id, { numriVendeve: zona.numriVendeve + 1 });
    return this.repo.perditesoVendin(vendi.id, { sensoriId: sensori.id });
  }


  merrVendin(vendiId) {
    const v = this.repo.gjejVendin(vendiId);
    if (!v) throw new GabimNukUGjet(`Vendi ${vendiId} nuk ekziston`);
    return v;
  }

  listoVendet(filtri = {}) { return this.repo.gjejVendet(filtri); }

  // tregon pper secilen zone sa vene jon te lira rezervume tzena jasht funksioni
  disponueshmeria() {
    return this.repo.gjejZonat().map((zona) => {
      const vendet = this.repo.gjejVendet({ zonaId: zona.id });
      const sa = (s) => vendet.filter((v) => v.statusi === s).length;
      return {
        zonaId: zona.id, zona: zona.emri, gjithsej: vendet.length,
        teLira: sa(StatusiVendit.I_LIRE), teRezervuara: sa(StatusiVendit.I_REZERVUAR),
        teZena: sa(StatusiVendit.I_ZENE), jashteFunksionit: sa(StatusiVendit.JASHTE_FUNKSIONIT),
      };
    });
  }

  merrParkingun(parkinguId) {
    const p = this.repo.gjejParkingun(parkinguId);
    if (!p) throw new GabimNukUGjet(`Parkingu ${parkinguId} nuk ekziston`);
    return p;
  }

  // e gjen vendin e parkingut 
  merrParkinguneVendit(vendiId) {
    const vendi = this.merrVendin(vendiId);
    return this.repo.gjejParkingun(this.repo.gjejZonen(vendi.zonaId).parkinguId);
  }

  // per modulin Rezervimet

  // Gjen vendin e pare te lire (mund te zgjidhet zona ose lloji) nese ska kthen null.
  gjejVendTeLire({ zonaId, lloji } = {}) {
    const filtri = { statusi: StatusiVendit.I_LIRE };
    if (zonaId !== undefined && zonaId !== null) filtri.zonaId = Number(zonaId);
    if (lloji) filtri.lloji = lloji;
    return this.repo.gjejVendet(filtri).sort((a, b) => a.id - b.id)[0] || null;
  }

  rezervoVendin(vendiId) { return this._ndrysho(vendiId, (v) => v.rezervo()); }

  liroVendin(vendiId) { return this._ndrysho(vendiId, (v) => v.liro()); }

  // Sensoret

  //sensori lajmeron vendi u zu ose u liru, ndryshon gjendja e vendit, njoftohet moduli i rezervimev

  regjistroLeximin(sensoriId, iZene) {
    if (typeof iZene !== 'boolean') throw new GabimValidimi('iZene duhet të jetë true ose false');
    const sensori = this.repo.gjejSensorin(sensoriId);
    if (!sensori) throw new GabimNukUGjet(`Sensori ${sensoriId} nuk ekziston`);
    if (sensori.statusi !== StatusiSensorit.AKTIV) throw new GabimGjendjeje(`Sensori ${sensoriId} ka defekt; leximi refuzohet`);

    const koha = this.now();
    const vendi = VendParkimi.ngaRreshti(this.repo.gjejVendin(sensori.vendiId));
    const para = vendi.statusi;

    if (iZene && para !== StatusiVendit.I_ZENE) {
      vendi.ze();
      this.repo.perditesoVendin(vendi.id, { statusi: vendi.statusi });
      this.bus.publiko(NgjarjetBus.NGJARJET.VENDI_U_ZU, { vendiId: vendi.id, ishteIRezervuar: para === StatusiVendit.I_REZERVUAR, koha });
    } else if (!iZene && para === StatusiVendit.I_ZENE) {
      vendi.lirohet();
      this.repo.perditesoVendin(vendi.id, { statusi: vendi.statusi });
      this.bus.publiko(NgjarjetBus.NGJARJET.VENDI_U_LIRUA, { vendiId: vendi.id, koha });
    }
    return this.repo.gjejVendin(vendi.id);
  }

  // nese Sensori u prish vendi del jashtë funksionit dhe nuk u ofrohet me shofereve

  raportoDefektin(sensoriId) {
    const sensori = this.repo.gjejSensorin(sensoriId);
    if (!sensori) throw new GabimNukUGjet(`Sensori ${sensoriId} nuk ekziston`);
    this.repo.perditesoSensorin(sensori.id, { statusi: StatusiSensorit.DEFEKT });
    const vendi = this._ndrysho(sensori.vendiId, (v) => v.nxirrJashteFunksionit());
    this.bus.publiko(NgjarjetBus.NGJARJET.VENDI_JASHTE_FUNKSIONIT, { vendiId: vendi.id, koha: this.now() });
    return vendi;
  }

  // nese sensori u rregullua vendi kthehet perseri i lire
  riparoSensorin(sensoriId) {
    const sensori = this.repo.gjejSensorin(sensoriId);
    if (!sensori) throw new GabimNukUGjet(`Sensori ${sensoriId} nuk ekziston`);
    this.repo.perditesoSensorin(sensori.id, { statusi: StatusiSensorit.AKTIV });
    return this._ndrysho(sensori.vendiId, (v) => v.riktheFunksionin());
  }

  // ndryshon gjendjen e lire e rezervume dhe e ruan
  _ndrysho(vendiId, ndryshimi) {
    const vendi = VendParkimi.ngaRreshti(this.repo.gjejVendin(vendiId));
    if (!vendi) throw new GabimNukUGjet(`Vendi ${vendiId} nuk ekziston`);
    ndryshimi(vendi);
    return this.repo.perditesoVendin(vendi.id, { statusi: vendi.statusi });
  }
}

module.exports = VendetService;