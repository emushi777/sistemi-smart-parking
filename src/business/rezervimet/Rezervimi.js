'use strict';
// Rezervimi i nje vendi parkimi dhe gjendjet e tij.
// AKTIV -> NE PERDORIM -> PERFUNDUAR 
// AKTIV -> ANULUAR 
// AKTIV -> SKADUAR 
// Kur ka kolona, shoferi mund te njoftoje se vonohet (minutaVonese), qe rezervimi te mos skadoje
const { GabimGjendjeje, GabimValidimi } = require('../shared/gabimet');

const StatusiRezervimit = Object.freeze({
  AKTIV: 'AKTIV',
  NE_PERDORIM: 'NE_PERDORIM',
  PERFUNDUAR: 'PERFUNDUAR',
  ANULUAR: 'ANULUAR',
  SKADUAR: 'SKADUAR',
});


function neDate(data, ora) {
  const dataOk = /^\d{4}-\d{2}-\d{2}$/.test(data || '');
  const oraOk = /^([01]\d|2[0-3]):[0-5]\d$/.test(ora || '');
  if (!dataOk || !oraOk) {
    throw new GabimValidimi('Data duhet të jetë VVVV-MM-DD dhe ora OO:MM');
  }
  const d = new Date(data + 'T' + ora + ':00');
  if (isNaN(d.getTime())) {
    throw new GabimValidimi('Data e pavlefshme');
  }
  return d;
}

class Rezervimi {
  constructor(t) {
    this.id = t.id;
    this.perdoruesiId = t.perdoruesiId;
    this.automjetiId = t.automjetiId || null;
    this.vendiId = t.vendiId;
    this.dataRezervimit = t.dataRezervimit;
    this.oraFillimit = t.oraFillimit;
    this.oraMbarimit = t.oraMbarimit;
    this.statusi = t.statusi || StatusiRezervimit.AKTIV;
    this.sesioniId = t.sesioniId || null;
    this.arsyejaAnulimit = t.arsyejaAnulimit || null;
    this.minutaVonese = t.minutaVonese || 0;
    this.kodi = t.kodi || null;
    this.cmimi = t.cmimi ?? null;
  }

  // krijon rezervimin nga rreshti i databazes
  static ngaRreshti(rreshti) {
    if (!rreshti) return null;
    return new Rezervimi(rreshti);
  }

  // e kthen rezervimin si objekt te thjeshte per databaze
  neRreshte() {
    return {
      id: this.id,
      perdoruesiId: this.perdoruesiId,
      automjetiId: this.automjetiId,
      vendiId: this.vendiId,
      dataRezervimit: this.dataRezervimit,
      oraFillimit: this.oraFillimit,
      oraMbarimit: this.oraMbarimit,
      statusi: this.statusi,
      sesioniId: this.sesioniId,
      arsyejaAnulimit: this.arsyejaAnulimit,
      minutaVonese: this.minutaVonese,
      kodi: this.kodi,
      cmimi: this.cmimi,
    };
  }

  fillimi() {
    return neDate(this.dataRezervimit, this.oraFillimit);
  }

  mbarimi() {
    return neDate(this.dataRezervimit, this.oraMbarimit);
  }

  // a perputhet koha e ketij rezervimi me nje kohe tjeter
  mbivendoset(fillimi, mbarimi) {
    return this.fillimi() < mbarimi && fillimi < this.mbarimi();
  }

  eshteEHapur() {
    return this.statusi === StatusiRezervimit.AKTIV || this.statusi === StatusiRezervimit.NE_PERDORIM;
  }

  // shoferi erdhi ne parking
  filloPerdorimin(sesioniId) {
    this.kontrolloGjendjen(StatusiRezervimit.AKTIV, 'fillojë');
    this.statusi = StatusiRezervimit.NE_PERDORIM;
    this.sesioniId = sesioniId;
  }

  // shoferi doli nga parkingu
  perfundo() {
    this.kontrolloGjendjen(StatusiRezervimit.NE_PERDORIM, 'përfundojë');
    this.statusi = StatusiRezervimit.PERFUNDUAR;
  }

  anulo(arsyeja) {
    this.kontrolloGjendjen(StatusiRezervimit.AKTIV, 'anulohet');
    this.statusi = StatusiRezervimit.ANULUAR;
    this.arsyejaAnulimit = arsyeja || 'Anuluar nga përdoruesi';
  }

  // shoferi njofton se vonohet (p.sh. ka kolona), vlera e re zevendeson te vjetren
  vendosVonesen(minuta) {
    this.kontrolloGjendjen(StatusiRezervimit.AKTIV, 'ndryshojë vonesën');
    this.minutaVonese = minuta;
  }

  // shoferi nuk erdhi ne kohe
  skado() {
    this.kontrolloGjendjen(StatusiRezervimit.AKTIV, 'skadojë');
    this.statusi = StatusiRezervimit.SKADUAR;
  }

  // nese rezervimi nuk eshte ne gjendjen e duhur, kthen gabim
  kontrolloGjendjen(gjendjaEDuhur, veprimi) {
    if (this.statusi !== gjendjaEDuhur) {
      throw new GabimGjendjeje('Rezervimi ' + this.id + ' nuk mund të ' + veprimi + ' nga gjendja ' + this.statusi);
    }
  }
}

module.exports = { Rezervimi, StatusiRezervimit, neDate };
