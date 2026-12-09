# Sistem për menaxhimin e Smart Parking

Projekti i lëndës **Dizajni i Sistemit të Softuerit** .

## Tabela e përgjegjësive

| Anëtari | Moduli | Paketat | Klasat |
|---|---|---|---|
| Era Jusufi | **Vendet & Sensorët** | `src/presentation/vendet`, `src/business/vendet`, `src/data/vendet`, `test/vendet.test.js` | `VendetController`, `vendetRoutes`, `VendetService`, `VendParkimi`, `VendetRepository` |
| Elionë Tahiraj | **Rezervimet & Sesionet** | `src/presentation/rezervimet`, `src/business/rezervimet`, `src/data/rezervimet`, `test/rezervimet.test.js` | `RezervimetController`, `rezervimetRoutes`, `RezervimetService`, `Rezervimi`, `SesioniParkimit`, `RezervimetRepository` |
| Ema Limani | **Tarifat & Pagesat** | `src/presentation/pagesat`, `src/business/pagesat`, `src/data/pagesat`, `test/pagesat.test.js` | `PagesatController`, `pagesatRoutes`, `PagesatService`, `Pagesa`, `StrategjiteTarifes`, `ProcesoriPagesesFactory`, `PagesatRepository` |
| Të gjithë | Pjesa e përbashkët: skeleti, **autentifikimi**, konfigurimi | `src/startup`, `src/presentation/middleware`, `src/presentation/autentifikimi`, `src/business/autentifikimi`, `src/business/shared`, `src/data/Databaza.js`, `src/data/perdoruesit`, `test/autentifikimi.test.js`, `test/arkitektura.test.js`, `test/api.test.js`, `docs/` | `Konfiguruesi`, `AuthService`, `TokenService`, `Fjalekalimi`, `PerdoruesitRepository`, `NgjarjetBus`, `Databaza` |


## Modelet e projektimit

| Modeli | Ku |
|---|---|
| Strategy | `src/business/pagesat/StrategjiteTarifes.js` (orare, ditore, mujore) |
| Factory | `src/business/pagesat/ProcesoriPagesesFactory.js` (kartelë, cash, mobile) |
| Observer | `src/business/shared/NgjarjetBus.js` (Vendet publikon, Rezervimet abonohet) |
| Singleton | `src/data/Databaza.js` |
| Facade | `VendetService`, `RezervimetService`, `PagesatService`, `AuthService` |

## Si ekzekutohet

Kërkohet Node.js 18 ose më i ri.

```bash
npm install
npm test      # 27 teste: tre modulet, autentifikimi, rregulli i shtresave, rrjedha e plotë HTTP
npm start     # Ndërfaqja web në http://localhost:3000
npm run start:api  # API në http://localhost:3000/api me të dhëna demonstruese
```

Ndërfaqja web është për momentin vetëm pamje vizuale; rezervimet dhe pagesat nuk ruhen derisa të lidhen me API-në. API-ja kërkon që modulet përkatëse të jenë të pranishme.

Llogaritë demonstruese:

- administratori: `admin@smartparking.local` / `Admin12345`
- operatori: `operator@smartparking.local` / `Operator123`
- çelësi i sensorëve: `sensor-demo-key`

Shembull i një rrjedhe të plotë (bash):

```bash
API=http://localhost:3000/api; J='Content-Type: application/json'
curl -s -H "$J" -d '{"emri":"Filan","mbiemri":"Fisteku","email":"filani@test.com","fjalekalimi":"Fjalekalim1"}' $API/auth/regjistrohu
TOKEN=$(curl -s -H "$J" -d '{"email":"filani@test.com","fjalekalimi":"Fjalekalim1"}' $API/auth/kycu | node -pe 'JSON.parse(require("fs").readFileSync(0)).token')
A="Authorization: Bearer $TOKEN"
curl -s -H "$J" -H "$A" -d '{"targa":"01-123-AB","marka":"VW"}' $API/rezervimet/automjeti
curl -s -H "$J" -H "$A" -d '{"dataRezervimit":"2026-12-08","oraFillimit":"09:00","oraMbarimit":"11:00","zonaId":1}' $API/rezervimet
curl -s -H "$J" -H 'x-sensor-key: sensor-demo-key' -d '{"iZene":true}'  $API/vendet/sensoret/1/lexime
curl -s -H "$J" -H 'x-sensor-key: sensor-demo-key' -d '{"iZene":false}' $API/vendet/sensoret/1/lexime
curl -s -H "$A" $API/sesionet
curl -s -H "$A" $API/pagesat/llogarit/1
curl -s -H "$J" -H "$A" -d '{"sesioniId":1,"metoda":"KARTELE","katerShifratEFundit":"4242"}' $API/pagesat
```

Me `DATA_FILE=./data/db.json npm start` të dhënat ruhen në skedar dhe rikthehen pas restartimit. Në produksion vendosni `TOKEN_SECRET`, `ADMIN_PASSWORD` dhe `SENSOR_KEYS`.

## Struktura

```
src/
  startup/       server.js  app.js  Konfiguruesi.js  config.js  seed.js
  presentation/  vendet/  rezervimet/  pagesat/  autentifikimi/  middleware/
  business/      vendet/  rezervimet/  pagesat/  autentifikimi/  shared/
  data/          vendet/  rezervimet/  pagesat/  perdoruesit/    Databaza.js
test/
docs/
```
