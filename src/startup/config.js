'use strict';
module.exports = {
  porti: Number(process.env.PORT) || 3000,
  skedariIDhenave: process.env.DATA_FILE || null,
  sekretiToken: process.env.TOKEN_SECRET || 'ndrysho-kete-sekret-ne-produksion',
  kohezgjatjaTokenMinuta: 120,
  celesatESensoreve: (process.env.SENSOR_KEYS || 'sensor-demo-key').split(','),
  rezervimet: { minutaTolerance: 15, maksOre: 12, maksDitePerpara: 7 },
  kontrolliSkadimitSekonda: 60,
  tarifaMosparaqitjesOre: 1,
  administratori: {
    emri: 'Admin', mbiemri: 'Smart Parking',
    email: process.env.ADMIN_EMAIL || 'admin@smartparking.local',
    fjalekalimi: process.env.ADMIN_PASSWORD || 'Admin12345',
  },
};
