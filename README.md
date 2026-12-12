# Sistem për menaxhimin e Smart Parking

Projekti i lëndës **Dizajni i Sistemit të Softuerit**.

## Tabela e përgjegjësive

Grupi ka dy anëtarë, prandaj sistemi ka dy module. Puna e anëtares që u largua (Rezervimet & Sesionet) u nda në mes: rezervimet i mori moduli Vendet, sesionet i mori moduli Pagesat.

| Anëtari | Moduli | Paketat | Klasat |
|---|---|---|---|
| Era Jusufi | **Vendet & Rezervimet** | `src/presentation/vendet`, `src/business/vendet`, `src/data/vendet`, `src/presentation/rezervimet`, `src/business/rezervimet`, `src/data/rezervimet`, `test/vendet.test.js`, `test/rezervimet.test.js` | `VendetController`, `vendetRoutes`, `VendetService`, `VendParkimi`, `VendetRepository`, `RezervimetController`, `rezervimetRoutes`, `RezervimetService`, `Rezervimi`, `RezervimetRepository` |
| Ema Limani | **Sesionet & Pagesat** | `src/presentation/sesionet`, `src/business/sesionet`, `src/data/sesionet`, `src/presentation/pagesat`, `src/business/pagesat`, `src/data/pagesat`, `test/sesionet.test.js`, `test/pagesat.test.js` | `SesionetController`, `sesionetRoutes`, `SesionetService`, `SesioniParkimit`, `SesionetRepository`, `PagesatController`, `pagesatRoutes`, `PagesatService`, `Pagesa`, `StrategjiteTarifes`, `ProcesoriPagesesFactory`, `PagesatRepository` |
| Të dyja | Pjesa e përbashkët: skeleti, **autentifikimi**, konfigurimi, faqja web | `public/` (index.html, style.css, app.js), `src/startup`, `src/presentation/middleware`, `src/presentation/autentifikimi`, `src/business/autentifikimi`, `src/business/shared`, `src/data/Databaza.js`, `src/data/perdoruesit`, `test/autentifikimi.test.js`, `test/arkitektura.test.js`, `test/api.test.js`, `docs/` | `Konfiguruesi`, `AuthService`, `TokenService`, `Fjalekalimi`, `PerdoruesitRepository`, `NgjarjetBus`, `Databaza` |


## Modelet e projektimit

| Modeli | Ku |
|---|---|
| Strategy | `src/business/pagesat/StrategjiteTarifes.js` (orare, ditore, mujore) |
| Factory | `src/business/pagesat/ProcesoriPagesesFactory.js` (kartelë, cash, mobile) |
| Observer | `src/business/shared/NgjarjetBus.js` (Vendet publikon; Sesionet dhe Rezervimet abonohen) |
| Singleton | `src/data/Databaza.js` |
| Facade | `VendetService`, `RezervimetService`, `SesionetService`, `PagesatService`, `AuthService` |

## Si ekzekutohet

Kërkohet Node.js 18 ose më i ri.

```bash
npm install
npm test      # 29 teste: dy modulet, autentifikimi, rregulli i shtresave, rrjedha e plotë HTTP
npm start     # Faqja web dhe API-ja në http://localhost:3000 (me të dhëna demonstruese)
```

Shoferi regjistrohet vetë në faqe; operatori dhe admini kyçen me llogaritë më poshtë. Aktivizo "Simulo sensorët" dhe kliko një vend: aty hyn një makinë, ose del nëse është e zënë. Kështu provohet e gjithë rrjedha: rezervimi, mbërritja, largimi dhe pagesa.

## Vonesa kur ka kolona

Rezervimi skadon 15 minuta pas fillimit nëse shoferi nuk vjen. Kur ka kolona (p.sh. në Prishtinë), shoferi mund të njoftojë sa do të vonohet, **deri në 2 orë**, dhe rezervimi skadon vetëm pas 15 minutave + vonesës. Vonesa mund të ndryshohet sa herë, derisa rezervimi nuk ka skaduar, por jo aq sa shoferi të arrijë pas mbarimit të rezervimit.

- Në faqe: te "Rezervimet", lista "Vonohem … min" pranë butonit "Anulo".
- Në API: `POST /api/rezervimet/:id/vonesa` me `{ "minuta": 30 }` (vetëm shoferi i rezervimit).
- Në kod: `RezervimetService.njoftoVonesen()` dhe `kaSkaduar()`, fusha `minutaVonese` te `Rezervimi`.

## Llogaritë demonstruese

- administratori: `admin@smartparking.local` / `Admin12345`
- operatori: `operator@smartparking.local` / `Operator123`
- çelësi i sensorëve: `sensor-demo-key`

## Shembull me curl

Një rrjedhë e plotë (bash), me rezervim për nesër:

```bash
API=http://localhost:3000/api; J='Content-Type: application/json'; D=$(date -d tomorrow +%F)
curl -s -H "$J" -d '{"emri":"Filan","mbiemri":"Fisteku","email":"filani@test.com","fjalekalimi":"Fjalekalim1"}' $API/auth/regjistrohu
TOKEN=$(curl -s -H "$J" -d '{"email":"filani@test.com","fjalekalimi":"Fjalekalim1"}' $API/auth/kycu | node -pe 'JSON.parse(require("fs").readFileSync(0)).token')
A="Authorization: Bearer $TOKEN"
curl -s -H "$J" -H "$A" -d '{"targa":"01-123-AB","marka":"VW"}' $API/rezervimet/automjeti
curl -s -H "$J" -H "$A" -d '{"dataRezervimit":"'$D'","oraFillimit":"09:00","oraMbarimit":"11:00","zonaId":1}' $API/rezervimet
curl -s -H "$J" -H "$A" -d '{"minuta":30}' $API/rezervimet/1/vonesa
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
  presentation/  vendet/  rezervimet/  sesionet/  pagesat/  autentifikimi/  middleware/
  business/      vendet/  rezervimet/  sesionet/  pagesat/  autentifikimi/  shared/
  data/          vendet/  rezervimet/  sesionet/  pagesat/  perdoruesit/    Databaza.js
public/          index.html  style.css  app.js  (faqja web)
test/
docs/
```