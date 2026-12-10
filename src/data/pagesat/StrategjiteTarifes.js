'use strict';
/**
 * Modeli i projektimit: STRATEGY.
 * Tarifa e modelit konceptual ka tre çmime (cmimiPerOre, cmimiDitor, cmimiMujor).
 * Çdo strategji di të llogarisë shumën me njërin prej tyre; PagesatService nuk e njeh formulën.
 * Një mënyrë e re tarifimi (p.sh. tarifë nate) shtohet me një klasë të re.
 */
const rrumbullako = (x) => Math.round(x * 100) / 100;

const MINUTA_DITE = 24 * 60;
const MINUTA_MUAJ = 30 * MINUTA_DITE;

class StrategjiaTarifes {
  constructor(tarifa) { this.tarifa = tarifa; }

  /** @returns {{ shuma: number, pershkrimi: string }} */
  llogarit(/* minutat */) { throw new Error('llogarit() duhet implementuar'); }
}

/** Qëndrim nën 24 orë: çdo orë e filluar × cmimiPerOre, por jo më shumë se cmimiDitor. */
class TarifaOrare extends StrategjiaTarifes {
  llogarit(minutat) {
    const oret = Math.ceil(minutat / 60);
    const shuma = Math.min(oret * this.tarifa.cmimiPerOre, this.tarifa.cmimiDitor);
    return { shuma: rrumbullako(shuma), pershkrimi: `${oret} orë × ${this.tarifa.cmimiPerOre} € (maks. ${this.tarifa.cmimiDitor} €/ditë)` };
  }
}

/** Qëndrim 1–30 ditë: çdo ditë e filluar × cmimiDitor, por jo më shumë se cmimiMujor. */
class TarifaDitore extends StrategjiaTarifes {
  llogarit(minutat) {
    const ditet = Math.ceil(minutat / MINUTA_DITE);
    const shuma = Math.min(ditet * this.tarifa.cmimiDitor, this.tarifa.cmimiMujor);
    return { shuma: rrumbullako(shuma), pershkrimi: `${ditet} ditë × ${this.tarifa.cmimiDitor} € (maks. ${this.tarifa.cmimiMujor} €/muaj)` };
  }
}

/** Qëndrim mbi 30 ditë: çdo muaj i filluar × cmimiMujor. */
class TarifaMujore extends StrategjiaTarifes {
  llogarit(minutat) {
    const muajt = Math.ceil(minutat / MINUTA_MUAJ);
    return { shuma: rrumbullako(muajt * this.tarifa.cmimiMujor), pershkrimi: `${muajt} muaj × ${this.tarifa.cmimiMujor} €` };
  }
}

/** Zgjedh strategjinë sipas kohëzgjatjes së qëndrimit. */
function zgjidhStrategjine(minutat, tarifa) {
  if (minutat < MINUTA_DITE) return new TarifaOrare(tarifa);
  if (minutat <= MINUTA_MUAJ) return new TarifaDitore(tarifa);
  return new TarifaMujore(tarifa);
}

module.exports = {
  StrategjiaTarifes, TarifaOrare, TarifaDitore, TarifaMujore, zgjidhStrategjine, rrumbullako,
};
