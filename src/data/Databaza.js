'use strict';
const fs = require('fs');
const path = require('path');

const TABELAT = [
  'perdoruesit', 'automjetet',
  'parkingjet', 'zonat', 'vendet', 'sensoret',
  'rezervimet', 'sesionet',
  'tarifat', 'pagesat',
];

let instanca = null;

class Databaza {
  constructor(skedari) {
    if (instanca) throw new Error('Databaza është Singleton: përdor Databaza.merrInstancen()');
    this.skedari = skedari || null;
    this.tabelat = {};
    this.numeruesit = {};
    TABELAT.forEach((t) => { this.tabelat[t] = new Map(); this.numeruesit[t] = 0; });
    this._ngarko();
  }

  // Kthen gjithmone te njejten instance.
  static merrInstancen(skedari) {
    if (!instanca) instanca = new Databaza(skedari);
    return instanca;
  }

  // Rivendos instancen e databazes qe testet me ja nis te zbrazeta
  static rivendosPerTeste() { instanca = null; }

  tabela(emri) {
    const t = this.tabelat[emri];
    if (!t) throw new Error(`Tabelë e panjohur: ${emri}`);
    return t;
  }

  shto(tabela, rreshti) {
    this.numeruesit[tabela] += 1;
    const id = this.numeruesit[tabela];
    const ri = { ...rreshti, id };
    this.tabela(tabela).set(id, ri);
    this._ruaj();
    return { ...ri };
  }

  perditeso(tabela, id, ndryshimet) {
    const t = this.tabela(tabela);
    const ekzistues = t.get(Number(id));
    if (!ekzistues) return null;
    const ri = { ...ekzistues, ...ndryshimet, id: ekzistues.id };
    t.set(ri.id, ri);
    this._ruaj();
    return { ...ri };
  }
    // fshin nje rresht 
  fshi(tabela, id) {
    const uFshi = this.tabela(tabela).delete(Number(id));
    if (uFshi) this._ruaj();
    return uFshi;
  }

  gjejSipasId(tabela, id) {
    const r = this.tabela(tabela).get(Number(id));
    return r ? { ...r } : null;
  }

  gjejTeGjitha(tabela, kushti = () => true) {
    return [...this.tabela(tabela).values()].filter(kushti).map((r) => ({ ...r }));
  }

  _ngarko() {
    if (!this.skedari || !fs.existsSync(this.skedari)) return;
    const json = JSON.parse(fs.readFileSync(this.skedari, 'utf8'));
    TABELAT.forEach((t) => {
      (json.tabelat[t] || []).forEach((r) => this.tabelat[t].set(r.id, r));
      this.numeruesit[t] = json.numeruesit[t] || 0;
    });
  }

  _ruaj() {
    if (!this.skedari) return;
    const dalja = { tabelat: {}, numeruesit: this.numeruesit };
    TABELAT.forEach((t) => { dalja.tabelat[t] = [...this.tabelat[t].values()]; });
    fs.mkdirSync(path.dirname(this.skedari), { recursive: true });
    fs.writeFileSync(this.skedari, JSON.stringify(dalja, null, 2));
  }
}

module.exports = Databaza;
