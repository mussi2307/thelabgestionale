var test = require('node:test');
var assert = require('node:assert');
var loadTestable = require('./extract').loadTestable;

var M = loadTestable();

function somma(o) {
  var t = 0;
  Object.keys(o || {}).forEach(function(k){ t += o[k]; });
  return Math.round(t * 100) / 100;
}
function r2(n) { return Math.round(n * 100) / 100; }

// ── Comportamento storico da NON rompere ─────────────────────
// Il denominatore della ripartizione per voce e' la somma delle sole voci
// PARTECIPANTI, non di tutte. Una voce senza operatore ne' compensi non
// diluisce la quota delle altre. E' come si comporta l'app oggi sui ~90
// progetti gia' a sistema: cambiarlo riscriverebbe la contabilita' passata.

test('storico: voce senza operatore non diluisce quella con operatore', function() {
  var voci = [
    { nome: 'A', prezzo: 100, operatore: 'Mussi' },
    { nome: 'B', prezzo: 100, operatore: '' }
  ];
  var a = M.allocaVoci(voci, 100);
  assert.strictEqual(r2(a.Mussi), 100, 'Mussi prende tutto, non la meta');
  assert.strictEqual(somma(a), 100);
});

test('storico: due voci con operatore si ripartiscono in proporzione al prezzo', function() {
  var voci = [
    { nome: 'A', prezzo: 150, operatore: 'Mussi' },
    { nome: 'B', prezzo: 50,  operatore: 'Cream' }
  ];
  var a = M.allocaVoci(voci, 200);
  assert.strictEqual(r2(a.Mussi), 150);
  assert.strictEqual(r2(a.Cream), 50);
  assert.strictEqual(somma(a), 200);
});

test('storico: nessuna voce partecipante restituisce null', function() {
  assert.strictEqual(M.allocaVoci([{ nome: 'A', prezzo: 100, operatore: '' }], 100), null);
  assert.strictEqual(M.allocaVoci([], 100), null);
  assert.strictEqual(M.allocaVoci(null, 100), null);
});

test('storico: voce con prezzo zero non partecipa', function() {
  var voci = [
    { nome: 'A', prezzo: 0,   operatore: 'Mussi' },
    { nome: 'B', prezzo: 100, operatore: 'Cream' }
  ];
  var a = M.allocaVoci(voci, 100);
  assert.strictEqual(r2(a.Cream), 100);
  assert.strictEqual(a.Mussi || 0, 0);
});

test('storico: il campo compenso vale come prezzo quando prezzo manca', function() {
  var a = M.allocaVoci([{ nome: 'A', compenso: 100, operatore: 'Mussi' }], 100);
  assert.strictEqual(r2(a.Mussi), 100);
});

// ── Compensi espliciti ───────────────────────────────────────

test('compensi: una parte al tecnico, il resto allo Studio', function() {
  var voci = [{ nome: 'Registrazione', prezzo: 100, compensi: [{ nome: 'Luca', importo: 30 }] }];
  var a = M.allocaVoci(voci, 100);
  assert.strictEqual(r2(a.Luca), 30);
  assert.strictEqual(r2(a.TheLab), 70);
  assert.strictEqual(somma(a), 100);
});

test('compensi: distribuzione completa non lascia nulla allo Studio', function() {
  var voci = [{ nome: 'Registrazione', prezzo: 100, compensi: [
    { nome: 'Luca', importo: 30 }, { nome: 'Mussi', importo: 70 }
  ] }];
  var a = M.allocaVoci(voci, 100);
  assert.strictEqual(r2(a.Luca), 30);
  assert.strictEqual(r2(a.Mussi), 70);
  assert.strictEqual(a.TheLab || 0, 0);
  assert.strictEqual(somma(a), 100);
});

test('compensi: incasso parziale riduce tutti in proporzione', function() {
  var voci = [{ nome: 'Registrazione', prezzo: 100, compensi: [
    { nome: 'Luca', importo: 30 }, { nome: 'Mussi', importo: 70 }
  ] }];
  var a = M.allocaVoci(voci, 50);
  assert.strictEqual(r2(a.Luca), 15, 'le proporzioni decise si mantengono');
  assert.strictEqual(r2(a.Mussi), 35);
  assert.strictEqual(somma(a), 50);
});

test('compensi: somma superiore al prezzo voce non si scala, lo Studio va in negativo', function() {
  var voci = [{ nome: 'Registrazione', prezzo: 100, compensi: [
    { nome: 'Luca', importo: 80 }, { nome: 'Mussi', importo: 80 }
  ] }];
  var a = M.allocaVoci(voci, 100);
  assert.strictEqual(r2(a.Luca), 80, 'i compensi sono euro fissi');
  assert.strictEqual(r2(a.Mussi), 80);
  assert.strictEqual(r2(a.TheLab), -60, 'lo scoperto resta visibile');
  assert.strictEqual(somma(a), 100, 'il movimento torna comunque');
});

test('compensi: voci miste, una con compensi e una con operatore', function() {
  var voci = [
    { nome: 'A', prezzo: 100, compensi: [{ nome: 'Luca', importo: 30 }] },
    { nome: 'B', prezzo: 100, operatore: 'Cream' }
  ];
  var a = M.allocaVoci(voci, 200);
  assert.strictEqual(r2(a.Luca), 30);
  assert.strictEqual(r2(a.TheLab), 70, 'il resto della voce A');
  assert.strictEqual(r2(a.Cream), 100, 'la voce B invariata');
  assert.strictEqual(somma(a), 200);
});

test('compensi: una voce con compensi rende partecipante anche senza operatore', function() {
  var voci = [
    { nome: 'A', prezzo: 100, operatore: '', compensi: [{ nome: 'Luca', importo: 40 }] },
    { nome: 'B', prezzo: 100, operatore: '' }
  ];
  var a = M.allocaVoci(voci, 100);
  assert.strictEqual(r2(a.Luca), 40, 'B non partecipa, quindi A prende tutto l incasso');
  assert.strictEqual(r2(a.TheLab), 60);
  assert.strictEqual(somma(a), 100);
});

test('compensi: i compensi vincono sull operatore sulla stessa voce', function() {
  var voci = [{ nome: 'A', prezzo: 100, operatore: 'Mussi', compensi: [{ nome: 'Luca', importo: 40 }] }];
  var a = M.allocaVoci(voci, 100);
  assert.strictEqual(r2(a.Luca), 40);
  assert.strictEqual(r2(a.TheLab), 60);
  assert.strictEqual(a.Mussi || 0, 0, 'l operatore non riceve quando ci sono compensi espliciti');
});

test('compensi: righe senza nome o con importo zero sono ignorate', function() {
  var voci = [{ nome: 'A', prezzo: 100, operatore: 'Mussi', compensi: [
    { nome: '', importo: 50 }, { nome: 'Luca', importo: 0 }, { nome: 'Pana', importo: 25 }
  ] }];
  var a = M.allocaVoci(voci, 100);
  assert.strictEqual(r2(a.Pana), 25);
  assert.strictEqual(r2(a.TheLab), 75);
  assert.strictEqual(a.Luca || 0, 0);
  assert.strictEqual(somma(a), 100);
});

test('compensi: array vuoto equivale a nessun compenso, torna l operatore', function() {
  var a = M.allocaVoci([{ nome: 'A', prezzo: 100, operatore: 'Mussi', compensi: [] }], 100);
  assert.strictEqual(r2(a.Mussi), 100);
  assert.strictEqual(a.TheLab || 0, 0);
});

test('compensi: importi negativi non generano quote negative', function() {
  var voci = [{ nome: 'A', prezzo: 100, operatore: 'Mussi', compensi: [{ nome: 'Luca', importo: -50 }] }];
  var a = M.allocaVoci(voci, 100);
  Object.keys(a).forEach(function(k){ assert.ok(a[k] >= 0, 'quota negativa per ' + k); });
  assert.strictEqual(r2(a.Mussi), 100, 'compenso invalido ignorato, vale l operatore');
});

test('compensi: incassato zero alloca zero a tutti senza esplodere', function() {
  var voci = [{ nome: 'A', prezzo: 100, compensi: [{ nome: 'Luca', importo: 30 }] }];
  var a = M.allocaVoci(voci, 0);
  assert.strictEqual(somma(a), 0);
});

test('invariante: su una batteria di combinazioni la somma resta pari all incassato', function() {
  var prezzi = [50, 100, 333.33];
  var importi = [0, 10, 30, 100, 500];
  var incassi = [0, 25, 100, 200];
  prezzi.forEach(function(p) {
    importi.forEach(function(i) {
      incassi.forEach(function(inc) {
        var voci = [
          { nome: 'A', prezzo: p, compensi: [{ nome: 'Luca', importo: i }] },
          { nome: 'B', prezzo: 100, operatore: 'Cream' }
        ];
        var a = M.allocaVoci(voci, inc);
        var etichetta = 'p=' + p + ' i=' + i + ' inc=' + inc;
        assert.strictEqual(somma(a), r2(inc), etichetta + ': somma != incassato');
        // [v8.7] Solo lo Studio puo' andare in negativo (scoperto).
        Object.keys(a).forEach(function(k) {
          if (k === 'TheLab') return;
          assert.ok(a[k] >= 0, etichetta + ': quota negativa per ' + k);
        });
      });
    });
  });
});

// ── Prezzo effettivo: i compensi sono euro, non quote del listino (01/12/2026) ──

test('caso Marco: listino 80, pagato 65, compensi 20+45 -> Studio 0', function() {
  var prj = { Prezzo_Listino: 80, Acconto: 40, Saldo: 25, Stato: 'CHIUSO' };
  var voci = [M.voceSingolo('Session', prj, [{ nome: 'Nicola', importo: 20 }, { nome: 'Mussi', importo: 45 }])];
  var T = M.prezzoEffettivoProgetto(prj);
  assert.strictEqual(T, 65);
  var tot = {};
  [40, 25].forEach(function(imp) {
    var a = M.allocaVoci(voci, imp, T);
    assert.strictEqual(somma(a), imp, 'ogni movimento allocato per intero');
    Object.keys(a).forEach(function(k){ tot[k] = (tot[k] || 0) + a[k]; });
  });
  assert.strictEqual(r2(tot.Nicola), 20);
  assert.strictEqual(r2(tot.Mussi), 45);
  assert.strictEqual(r2(tot.TheLab || 0), 0);
});

test('caso Marco, acconto: le quote seguono la proporzione del pagato', function() {
  var voci = [{ nome: 'Session', prezzo: 80, compensi: [{ nome: 'Nicola', importo: 20 }, { nome: 'Mussi', importo: 45 }] }];
  var a = M.allocaVoci(voci, 40, 65);
  assert.strictEqual(r2(a.Nicola), 12.31);
  assert.strictEqual(r2(a.Mussi), 27.69);
  assert.strictEqual(r2(a.TheLab || 0), 0);
});

test('pagato sotto i compensi: Studio negativo (scoperto)', function() {
  var voci = [{ nome: 'Session', prezzo: 80, compensi: [{ nome: 'Nicola', importo: 20 }, { nome: 'Mussi', importo: 45 }] }];
  var a = M.allocaVoci(voci, 60, 60);
  assert.strictEqual(r2(a.Nicola), 20);
  assert.strictEqual(r2(a.Mussi), 45);
  assert.strictEqual(r2(a.TheLab), -5);
  assert.strictEqual(somma(a), 60);
});

test('pagato sopra i compensi: il resto vero va allo Studio', function() {
  var voci = [{ nome: 'Session', prezzo: 80, compensi: [{ nome: 'Nicola', importo: 20 }] }];
  var a = M.allocaVoci(voci, 80, 80);
  assert.strictEqual(r2(a.Nicola), 20);
  assert.strictEqual(r2(a.TheLab), 60);
});

test('bundle scontato: lo sconto si divide fra le voci, i compensi restano fissi', function() {
  var voci = [
    { nome: 'Rec', prezzo: 100, compensi: [{ nome: 'Luca', importo: 20 }] },
    { nome: 'Mix', prezzo: 100, compensi: [{ nome: 'Mussi', importo: 60 }] }
  ];
  var a = M.allocaVoci(voci, 160, 160);
  assert.strictEqual(r2(a.Luca), 20);
  assert.strictEqual(r2(a.Mussi), 60);
  assert.strictEqual(r2(a.TheLab), 80, '(80-20) + (80-60)');
  assert.strictEqual(somma(a), 160);
});

test('senza totale il comportamento resta quello di prima', function() {
  var voci = [{ nome: 'A', prezzo: 100, compensi: [{ nome: 'Luca', importo: 30 }, { nome: 'Mussi', importo: 70 }] }];
  var a = M.allocaVoci(voci, 50);
  assert.strictEqual(r2(a.Luca), 15);
  assert.strictEqual(r2(a.Mussi), 35);
});

test('prezzoEffettivoProgetto: chiuso -> pagato vero', function() {
  assert.strictEqual(M.prezzoEffettivoProgetto({ Prezzo_Listino: 80, Acconto: 65, Saldo: 0, Stato: 'CHIUSO' }), 65);
});

test('prezzoEffettivoProgetto: saldo inserito -> pagato vero anche se aperto', function() {
  assert.strictEqual(M.prezzoEffettivoProgetto({ Prezzo_Listino: 80, Acconto: 40, Saldo: 25, Stato: 'IN_LAVORAZIONE' }), 65);
});

test('prezzoEffettivoProgetto: aperto con solo acconto -> listino come stima', function() {
  assert.strictEqual(M.prezzoEffettivoProgetto({ Prezzo_Listino: 80, Acconto: 40, Saldo: 0, Stato: 'IN_LAVORAZIONE' }), 80);
});

test('prezzoEffettivoProgetto: senza listino -> pagato', function() {
  assert.strictEqual(M.prezzoEffettivoProgetto({ Prezzo_Listino: 0, Acconto: 40, Saldo: 0, Stato: 'IN_LAVORAZIONE' }), 40);
});
