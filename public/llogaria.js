'use strict';

// Kyçja, regjistrimi dhe dalja nga sistemi.
let regjistrimiAktiv = false;

function vendosSesionin(rezultati) {
  token = rezultati.token;
  perdoruesi = rezultati.perdoruesi;
  sessionStorage.setItem('token', token);
  sessionStorage.setItem('perdoruesi', JSON.stringify(perdoruesi));
  shfaqFaqen();
}

function vendosModalitetin(regjistrim) {
  regjistrimiAktiv = regjistrim;
  merr('titulli-formes').textContent = regjistrim ? 'Regjistrohu' : 'Kyçu';
  merr('butoni-kycjes').textContent = regjistrim ? 'Regjistrohu' : 'Kyçu';
  merr('nderro-formen').textContent = regjistrim ? 'Ke llogari? Kyçu' : 'S\'ke llogari? Regjistrohu';

  merr('fushat-regjistrimit').classList.toggle('fshehur', !regjistrim);
  merr('fushat-makines').classList.toggle('fshehur', !regjistrim);

  const forma = merr('forma-kycjes');
  const targa = forma.elements.targa;
  if (targa) targa.required = regjistrim;
  forma.elements.emri.required = regjistrim;
  forma.elements.mbiemri.required = regjistrim;
  forma.elements.fjalekalimi.setAttribute('autocomplete', regjistrim ? 'new-password' : 'current-password');
}

merr('nderro-formen').onclick = function () {
  vendosModalitetin(!regjistrimiAktiv);
};

merr('forma-kycjes').onsubmit = async function (event) {
  event.preventDefault();
  const forma = event.target;

  try {
    if (!regjistrimiAktiv) {
      const rezultati = await thirr('POST', '/auth/kycu', {
        email: forma.elements.email.value.trim().toLowerCase(),
        fjalekalimi: forma.elements.fjalekalimi.value,
      });
      vendosSesionin(rezultati);
      mesazh('U kyçët me sukses.');
      return;
    }

    await thirr('POST', '/auth/regjistrohu', {
      emri: forma.elements.emri.value.trim(),
      mbiemri: forma.elements.mbiemri.value.trim(),
      email: forma.elements.email.value.trim().toLowerCase(),
      fjalekalimi: forma.elements.fjalekalimi.value,
    });

    const rezultati = await thirr('POST', '/auth/kycu', {
      email: forma.elements.email.value.trim().toLowerCase(),
      fjalekalimi: forma.elements.fjalekalimi.value,
    });
    vendosSesionin(rezultati);

    if (forma.elements.targa.value.trim()) {
      await thirr('POST', '/rezervimet/automjeti', {
        targa: forma.elements.targa.value,
        marka: forma.elements.marka.value,
        modeli: forma.elements.modeli.value,
        ngjyra: forma.elements.ngjyra.value,
        lloji: forma.elements.lloji.value,
      });
    }

    mesazh('Regjistrimi u krye me sukses.');
  } catch (gabimi) {
    mesazh(gabimi.message, true);
  }
};

function dil() {
  token = null;
  perdoruesi = null;
  sessionStorage.removeItem('token');
  sessionStorage.removeItem('perdoruesi');
  if (typeof mbyllPanelin === 'function') mbyllPanelin();
  merr('forma-kycjes').reset();
  vendosModalitetin(false);
  shfaqFaqen();
}

merr('dil').onclick = dil;

// Klikimi nga rifreskimi i administrimit kërkon këtë funksion; admini aktualisht
// menaxhon përdoruesit nga të dhënat e tjera të sistemit.
function shfaqPerdoruesit() {}
