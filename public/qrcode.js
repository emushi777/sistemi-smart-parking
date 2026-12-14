// QR per faqen: perdor librarine qrcode-generator (Kazuhiko Arase, licenca MIT)
// krijoQR(teksti) kthen QR-ne si tabele me true (katror i zi) dhe false (katror i bardhe)
function krijoQR(teksti) {
  const qr = qrcode(0, 'M'); // 0 = madhesia zgjidhet vete, M = korrigjim gabimesh mesatar
  qr.addData(teksti);
  qr.make();

  const n = qr.getModuleCount();
  const tabela = [];
  for (let rreshti = 0; rreshti < n; rreshti++) {
    const katroret = [];
    for (let kolona = 0; kolona < n; kolona++) {
      katroret.push(qr.isDark(rreshti, kolona));
    }
    tabela.push(katroret);
  }
  return tabela;
}