// Spiele: word of the day, small crossword, Sudoku. A new one of each every day, picked by the date on the device.
// Nothing to win and nothing is sent to the server; today's progress stays on the device.
import { h, store } from "./basis.js";
import { kreuzwort } from "./raetsel.js";
import * as D from "./spiele-daten.js"; // generated: scripts/spiele/bauen.mjs

const SPIELE = { wort: ["Wort des Tages", wortspiel], kreuzwort: ["Kreuzworträtsel", kreuzwortspiel], sudoku: ["Sudoku", sudokuspiel] };

const heute = () => { const d = new Date(); return [d.getFullYear(), d.getMonth(), d.getDate()]; };
const nummer = ([y, m, d]) => { const n = Math.round((Date.UTC(y, m, d) - Date.parse(D.START)) / 86400_000) % D.TAGE; return (n + D.TAGE) % D.TAGE; };

/** Saved progress of a game; yesterday's is dropped. */
function stand(art, tag, leer) {
  const st = store.json("spiel." + art, null);
  return st?.tag === tag ? st : { tag, ...leer };
}

let gezeigt = "";
export function spiele(art) {
  if (!SPIELE[art]) art = "wort";
  const d = heute(), tag = d.join("-"), n = nummer(d);
  gezeigt = tag;
  const fertig = (a) => !!stand(a, tag, {}).fertig;
  const nav = h("nav", { class: "filter", "aria-label": "Spiel auswählen" });
  const zeichne = () => nav.replaceChildren(...Object.entries(SPIELE).map(([k, [name]]) => h("a", { href: "#/spiele/" + k, "aria-current": k === art ? "true" : null }, name, fertig(k) && h("span", { "aria-label": "gelöst" }, " ✓"))));
  const st = (leer) => stand(art, tag, leer);
  const save = (s) => { store.set("spiel." + art, JSON.stringify(s)); zeichne(); };
  zeichne();
  return [h("header", { class: "flagge" }, h("div", {}, h("p", { class: "kicker" }, "Jeden Tag neu"), h("h1", {}, "Spiele")),
    h("p", { class: "note" }, new Date(...d).toLocaleDateString("de-AT", { weekday: "long", day: "numeric", month: "long" }))),
    nav, h("div", { class: "spiel" }, SPIELE[art][1](n, st, save))];
}
// Left open overnight: show the new day's games.
addEventListener("visibilitychange", () => { if (!document.hidden && location.hash.startsWith("#/spiele") && gezeigt !== heute().join("-")) dispatchEvent(new Event("hashchange")); });

const ergebnis = () => h("p", { class: "ergebnis", role: "status" });
const knopf = (text, onclick, hell = true) => h("button", { class: "btn klein" + (hell ? " hell" : ""), type: "button", onclick }, text);

/** Listens to the physical keyboard for as long as the game is on the page. */
function tastatur(el, fn) {
  const f = (e) => {
    if (!el.isConnected) return removeEventListener("keydown", f);
    if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector("dialog[open]")) return;
    if (!el.contains(e.target) && e.target.closest?.("a, button, input, textarea")) return;
    if (fn(e.key) !== false) e.preventDefault();
  };
  addEventListener("keydown", f);
}

// ---------- Wort des Tages
function wortspiel(n, stand, save) {
  const loesung = D.WORT[n], st = stand({ versuche: [], jetzt: "" }), MAX = 6;
  const raster = h("div", { class: "wortraster" }), tasten = h("div", { class: "tasten" }), text = ergebnis();

  /** Each letter counts only as often as it is in the word. */
  function werte(wort) {
    const w = [...wort], rest = [...loesung], aus = w.map((l, i) => { if (rest[i] !== l) return "nicht"; rest[i] = null; return "da"; });
    w.forEach((l, i) => { if (aus[i] === "nicht" && rest.includes(l)) { aus[i] = "woanders"; rest[rest.indexOf(l)] = null; } });
    return aus;
  }
  const SAGE = { da: "richtig", woanders: "kommt woanders vor", nicht: "kommt nicht vor" };
  function zeichne(hinweis) {
    const beste = {};
    raster.replaceChildren(...Array.from({ length: MAX }, (_, z) => {
      const wort = st.versuche[z] ?? (z === st.versuche.length && !st.fertig ? st.jetzt : ""), art = st.versuche[z] ? werte(wort) : [];
      return Array.from({ length: 5 }, (_, i) => {
        const l = [...wort][i] ?? "", a = art[i];
        if (a && (beste[l] !== "da") && !(beste[l] === "woanders" && a === "nicht")) beste[l] = a;
        return h("span", { class: "feld " + (a ?? (l ? "neu" : "")), role: "img", "aria-label": l ? l + (a ? ", " + SAGE[a] : "") : "leer" }, l);
      });
    }).flat());
    tasten.replaceChildren(...["QWERTZUIOPÜ", "ASDFGHJKLÖÄ", "<YXCVBNM>"].map((r) => h("div", {}, [...r].map((l) =>
      l === "<" ? h("button", { type: "button", class: "breit", "aria-label": "Buchstabe löschen", onclick: () => taste("Backspace") }, "⌫")
      : l === ">" ? h("button", { type: "button", class: "breit", onclick: () => taste("Enter") }, "OK")
      : h("button", { type: "button", class: beste[l] ?? "", "aria-label": beste[l] ? `${l}, ${SAGE[beste[l]]}` : l, onclick: () => taste(l) }, l)))));
    const gewonnen = st.versuche.at(-1) === loesung;
    text.textContent = hinweis ?? (gewonnen ? `Geschafft, im ${st.versuche.length}. Versuch! Morgen gibt es ein neues Wort.` : st.fertig ? `Das Wort war ${loesung}. Morgen gibt es ein neues.` : "");
  }
  function taste(k) {
    if (st.fertig) return false;
    const l = k.length === 1 ? k.toUpperCase() : k;
    let hinweis;
    if (/^[A-ZÄÖÜ]$/.test(l)) { if (st.jetzt.length < 5) st.jetzt += l; }
    else if (l === "Backspace") st.jetzt = st.jetzt.slice(0, -1);
    else if (l === "Enter") {
      if (st.jetzt.length < 5) hinweis = "Das Wort braucht fünf Buchstaben.";
      else { st.versuche.push(st.jetzt); st.fertig = st.jetzt === loesung || st.versuche.length === MAX; st.jetzt = ""; }
    } else return false;
    save(st); zeichne(hinweis);
  }
  zeichne();
  const el = h("div", { class: "wortspiel" },
    h("div", {}, h("p", { class: "deck" }, "Ein Wort mit fünf Buchstaben, sechs Versuche."),
      h("dl", { class: "legende" }, [["da", "Der Buchstabe steht an der richtigen Stelle."], ["woanders", "Er kommt vor, aber an einer anderen Stelle."], ["nicht", "Er kommt nicht vor."]].map(([a, t]) => h("div", {}, h("dt", {}, h("span", { class: "feld " + a, "aria-hidden": "true" }, "A")), h("dd", {}, t)))),
      h("p", { class: "klein" }, "Ä, Ö und Ü sind eigene Buchstaben.")),
    h("div", {}, raster, text, tasten));
  tastatur(el, taste);
  return el;
}

// ---------- Kreuzworträtsel: the same grid as in the Gewinnspiel, but it can be checked
function kreuzwortspiel(n, stand, save) {
  const st = stand({ kreuz: {} }), text = ergebnis(), felder = new Map(), start = new Map();
  const woerter = D.KREUZWORT[n].split(";").map((x) => { const [i, r, c, dir] = x.split(",").map(Number); return { wort: D.BANK[i][0], hinweis: D.BANK[i][1], r, c, dir, len: D.BANK[i][0].length }; });
  for (const w of woerter) [...w.wort].forEach((l, m) => felder.set(`${w.r + w.dir * m},${w.c + (1 - w.dir) * m}`, l));
  // Numbers from left to right, top to bottom; two words can share one.
  [...new Set(woerter.map((w) => w.r * 100 + w.c))].sort((a, b) => a - b).forEach((k, i) => start.set(k, i + 1));
  const zellen = [...felder.keys()].map((k) => { const [r, c] = k.split(",").map(Number); return { r, c, n: start.get(r * 100 + c) }; });
  const max = (f) => Math.max(...zellen.map(f)) + 1;

  const pruefe = () => {
    st.fertig = [...felder].every(([k, l]) => st.kreuz[k] === l);
    save(st);
    text.textContent = st.fertig ? "Geschafft! Morgen gibt es ein neues Kreuzworträtsel." : "";
  };
  const k = kreuzwort({ rows: max((z) => z.r), cols: max((z) => z.c), zellen, woerter: woerter.map(({ hinweis, r, c, dir, len }) => ({ n: start.get(r * 100 + c), hinweis, r, c, dir, len })) }, st, pruefe,
    h("div", { class: "knoepfe" },
      knopf("Prüfen", () => {
        const falsch = [...felder].filter(([z, l]) => st.kreuz[z] && st.kreuz[z] !== l).map(([z]) => z), offen = [...felder.keys()].filter((z) => !st.kreuz[z]).length;
        k.markiere(falsch);
        if (!st.fertig) text.textContent = falsch.length ? (falsch.length === 1 ? "Ein Buchstabe stimmt nicht, er ist durchgestrichen." : `${falsch.length} Buchstaben stimmen nicht, sie sind durchgestrichen.`) : offen === felder.size ? "Es ist noch nichts eingetragen." : "Bis hierher stimmt alles.";
      }),
      knopf("Buchstabe verraten", () => { const z = k.stelle(); st.kreuz[z] = felder.get(z); pruefe(); k.neu(); })), text);
  if (st.fertig) pruefe();
  return h("div", {}, h("p", { class: "deck" }, "Klein genug für eine Tasse Kaffee."), k.el);
}

// ---------- Sudoku
function sudokuspiel(n, stand, save) {
  const code = [...D.SUDOKU[n]], fest = code.map((z) => /\d/.test(z)), loesung = code.map((z) => /\d/.test(z) ? Number(z) : z.charCodeAt(0) - 96);
  const st = stand({ werte: {}, notizen: {} }), text = ergebnis();
  let pos = fest.indexOf(false), notiz = false, falsch = new Set();
  const wert = (i) => fest[i] ? loesung[i] : st.werte[i] ?? 0;
  const ort = (i) => [Math.floor(i / 9), i % 9, Math.floor(i / 27) * 3 + Math.floor((i % 9) / 3)];

  const zellen = code.map((_, i) => h("button", { type: "button", onclick: () => { pos = i; zeichne(); } }));
  const notizknopf = knopf("Notizen", () => { notiz = !notiz; zeichne(); });
  const ziffern = Array.from({ length: 9 }, (_, i) => h("button", { type: "button", onclick: () => setze(i + 1) }, String(i + 1)));

  function setze(d) {
    if (fest[pos] || st.fertig) return;
    falsch.delete(pos);
    if (notiz && d && !st.werte[pos]) {
      const alt = st.notizen[pos] ?? [];
      st.notizen[pos] = alt.includes(d) ? alt.filter((x) => x !== d) : [...alt, d];
    } else if (!d || st.werte[pos] === d) { if (!st.werte[pos]) delete st.notizen[pos]; delete st.werte[pos]; }
    else { st.werte[pos] = d; delete st.notizen[pos]; }
    st.fertig = loesung.every((l, i) => wert(i) === l);
    save(st); zeichne();
    text.textContent = st.fertig ? "Geschafft! Morgen gibt es ein neues Sudoku." : loesung.every((_, i) => wert(i)) ? "Alles ausgefüllt, aber etwas stimmt noch nicht. „Prüfen“ zeigt, wo." : "";
  }
  function zeichne() {
    const [r, c, b] = ort(pos), aktiv = wert(pos);
    zellen.forEach((el, i) => {
      const [r2, c2, b2] = ort(i), w = wert(i), notizen = !w && st.notizen[i]?.length ? st.notizen[i] : null;
      el.className = [fest[i] && "fest", (r2 === r || c2 === c || b2 === b) && "reihe", w && w === aktiv && "gleich", i === pos && "hier", falsch.has(i) && "falsch", r2 % 3 === 0 && "oben", c2 % 3 === 0 && "links"].filter(Boolean).join(" ");
      el.tabIndex = i === pos ? 0 : -1;
      el.setAttribute("aria-label", `Zeile ${r2 + 1}, Spalte ${c2 + 1}: ${w ? w + (fest[i] ? ", vorgegeben" : "") + (falsch.has(i) ? ", falsch" : "") : notizen ? "Notizen " + [...notizen].sort().join(", ") : "leer"}`);
      el.replaceChildren(...(notizen ? [h("small", {}, Array.from({ length: 9 }, (_, k) => h("i", {}, notizen.includes(k + 1) ? String(k + 1) : "")))] : w ? [String(w)] : []));
    });
    // A digit that is on the board nine times is done.
    ziffern.forEach((z, k) => z.classList.toggle("voll", loesung.filter((_, i) => wert(i) === k + 1).length >= 9));
    notizknopf.setAttribute("aria-pressed", String(notiz));
    notizknopf.classList.toggle("hell", !notiz);
  }
  zeichne();
  if (st.fertig) text.textContent = "Geschafft! Morgen gibt es ein neues Sudoku.";
  const brett = h("div", { class: "sudoku", role: "group", "aria-label": "Sudoku" }, zellen);
  const el = h("div", { class: "sudokuspiel" }, brett,
    h("div", {}, h("div", { class: "ziffern" }, ziffern),
      h("div", { class: "knoepfe" }, knopf("Löschen", () => setze(0)), notizknopf, knopf("Prüfen", () => {
        falsch = new Set(code.map((_, i) => i).filter((i) => st.werte[i] && st.werte[i] !== loesung[i])); zeichne();
        if (!st.fertig) text.textContent = falsch.size ? (falsch.size === 1 ? "Eine Ziffer stimmt nicht, sie ist durchgestrichen." : `${falsch.size} Ziffern stimmen nicht, sie sind durchgestrichen.`) : Object.keys(st.werte).length ? "Bis hierher stimmt alles." : "Es ist noch nichts eingetragen.";
      })), text, h("p", {}, "In jeder Zeile, jeder Spalte und jedem dicken Kasten kommt jede Ziffer von 1 bis 9 genau einmal vor."), h("p", { class: "klein" }, `Heute ${fest.filter(Boolean).length > 34 ? "leicht" : "etwas schwerer"}. Mit „Notizen“ merkt ihr euch mögliche Ziffern klein im Feld.`)));
  tastatur(el, (k) => {
    const schritt = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -9, ArrowDown: 9 }[k];
    if (schritt) {
      const [r, c] = ort(pos);
      if ((k === "ArrowLeft" && c === 0) || (k === "ArrowRight" && c === 8) || (k === "ArrowUp" && r === 0) || (k === "ArrowDown" && r === 8)) return;
      pos += schritt; zeichne(); if (brett.contains(document.activeElement)) zellen[pos].focus();
    } else if (/^[1-9]$/.test(k)) setze(Number(k));
    else if (["Backspace", "Delete", "0"].includes(k)) setze(0);
    else return false;
  });
  return el;
}
