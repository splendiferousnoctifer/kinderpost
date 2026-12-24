// Kinderpost online: entrance, front page, whole issue, categories, printed pages, archive.
import { api, bild, BRUEDER, fehlerfeld, gastDialog, h, kontoDialog, leseransicht, mach, S, store, sym, tag, wechsleAnsicht, wer, zeit } from "./basis.js";
import { artikel, kommentare } from "./artikel.js";
import { mitmachen } from "./mitmachen.js";

const RUBRIKEN = {
  news: "News", highlights: "Highlights", steckbriefe: "Steckbriefe", reisen: "Reisen", rezepte: "Rezepte", fotos: "Fotos", musik: "Musik",
  raetsel: "Rätsel", wissen: "Wissen", throwback: "Throwback", zahlen: "Zahlen", anzeigen: "Kleinanzeigen",
};
const $ = (id) => document.getElementById(id);
const main = $("inhalt");
const alle = () => S.ausgaben.flatMap((x) => x.artikel.map((a) => ({ ...a, ausgabe: x })));
const rubriken = () => Object.keys(RUBRIKEN).filter((r) => alle().some((a) => a.rubrik === r));

// ---------- personal links: #c=<family code>, &g=<guest profile>, #t=<token of a brother>
function ausLink() {
  if (!/^#[cgt]=/.test(location.hash)) return;
  const q = new URLSearchParams(location.hash.slice(1));
  if (q.get("c")) store.set("code", q.get("c"));
  if (q.get("g")) store.set("gast", q.get("g"));
  if (q.get("t")) { store.set("bruder", q.get("t")); store.set("ansicht", null); }
  history.replaceState(null, "", location.pathname + location.search + "#/");
}

async function laden() {
  Object.assign(S, await api("start"));
  if (S.code) store.set("code", S.code); // brothers get the family code, so the reader view works on their device too
}
async function ausgabe(id) {
  if (!S.voll.has(id)) S.voll.set(id, await api("ausgabe?id=" + encodeURIComponent(id)));
  return S.voll.get(id);
}

// ---------- header and footer
function kopf(route) {
  if (!S.ausgaben) return;
  const aktuell = S.ausgaben[0], link = (href, text, an, extra) => h("a", { href, "aria-current": an ? "page" : null }, text, extra);
  const links = [
    link("#/", "Titelseite", route[0] === ""),
    aktuell && link(`#/ausgabe/${aktuell.id}`, "Ganze Ausgabe", route[0] === "ausgabe"),
    ...rubriken().map((r) => link("#/rubrik/" + r, RUBRIKEN[r], route[0] === "rubrik" && route[1] === r)),
    link("#/spiele", "Spiele", route[0] === "spiele"),
    S.ausgaben.length > 1 && link("#/archiv", "Alle Ausgaben", route[0] === "archiv"),
    link("#/mitmachen", "Mitmachen", route[0] === "mitmachen"),
    S.ich?.redaktion && link("#/redaktion", "Redaktion", route[0] === "redaktion", S.neu ? h("b", { class: "zahl" }, String(S.neu)) : null),
  ].filter(Boolean);
  const menue = h("dialog", { class: "menue", "aria-label": "Menü", onclick: (e) => { if (e.target === menue || e.target.closest("a")) menue.close(); } },
    h("nav", {}, links.map((l) => l.cloneNode(true))), h("button", { class: "btn hell", type: "button", onclick: () => menue.close() }, "Schließen"));
  $("kopf").replaceChildren(h("header", { class: "kopf" },
    h("div", { class: "leiste" },
      h("button", { class: "menueknopf", type: "button", onclick: () => menue.showModal() }, "Menü"),
      route[0] !== "" && h("a", { class: "marke", href: "#/" }, "Kinderpost"),
      S.ich ? h("button", { class: "ich", type: "button", onclick: () => S.ich.bruder ? kontoDialog() : gastDialog(true) }, sym(S.ich.symbol), h("span", {}, S.ich.name))
        : h("button", { class: "ich", type: "button", onclick: () => gastDialog() }, "Profil")),
    h("nav", { class: "rubrikleiste", "aria-label": "Rubriken" }, links)), menue,
    ...(leseransicht() ? [h("div", { class: "ansicht" }, h("span", {}, "Leseransicht"), h("button", { type: "button", onclick: wechsleAnsicht }, "Zurück"))] : []));
  $("fuss").replaceChildren(h("footer", { class: "fuss" }, h("p", {}, "Kinderpost, die Familienzeitung von Samuel, Simon und Severin. Nur für die Familie, bitte den Code nicht weitergeben."),
    h("p", {}, "Gespeichert werden nur euer Name, eure Kommentare, Einsendungen und Rätsellösungen. Auf Wunsch löscht die Redaktion alles."),
    !store.get("bruder") && h("p", {}, h("a", { href: "#/redaktion" }, "Redaktion anmelden"))));
}

function eintritt(fehler = "") {
  $("kopf").replaceChildren(); $("fuss").replaceChildren();
  const err = fehlerfeld(), btn = h("button", { class: "btn" }, "Aufschlagen");
  err.textContent = fehler;
  const feld = h("input", { id: "code", autocomplete: "off", autocapitalize: "none", spellcheck: "false", required: true });
  main.replaceChildren(h("div", { class: "eintritt" }, h("h1", { class: "nameplate" }, "Kinderpost"), h("div", { class: "doppelt" }),
    h("p", { class: "deck" }, "Diese Zeitung ist nur für die Familie. Den Code bekommt ihr von Samuel, Simon oder Severin."),
    h("form", { onsubmit: (e) => { e.preventDefault(); mach(btn, err, async () => {
      store.set("code", feld.value.trim());
      try { await laden(); } catch (x) { store.set("code", null); throw x; }
      location.hash = "#/"; zeige();
    }); } }, h("label", { for: "code" }, "Familiencode"), feld, err, btn)));
}

/** Log-in for the brothers; the browser can save the key like a password. */
function anmelden() {
  const err = fehlerfeld(), btn = h("button", { class: "btn" }, "Anmelden");
  const feld = h("input", { id: "schluessel", type: "password", name: "password", autocomplete: "current-password", required: true });
  return [h("div", { class: "eintritt" }, h("h1", {}, "Redaktion"), h("p", { class: "deck" }, "Nur für Samuel, Simon und Severin: persönlichen Link oder Schlüssel einfügen."),
    h("form", { onsubmit: (e) => { e.preventDefault(); mach(btn, err, async () => {
      const key = feld.value.match(/[0-9a-f]{36}/)?.[0], falsch = new Error("Dieser Schlüssel stimmt nicht.");
      if (!key) throw falsch;
      store.set("bruder", key); store.set("ansicht", null);
      const r = await api("start").catch((x) => { store.set("bruder", null); throw x.status === 401 ? falsch : x; });
      if (!r.ich?.bruder) { store.set("bruder", null); throw falsch; }
      location.reload();
    }); } }, h("input", { type: "text", name: "username", autocomplete: "username", value: "Redaktion", hidden: true }), h("label", { for: "schluessel" }, "Link oder Schlüssel"), feld, err, btn),
    h("p", {}, h("a", { href: "#/" }, "Zur Zeitung")))];
}

// ---------- views
const titelleiste = (kicker, titel, note) => h("header", { class: "flagge" }, h("div", {}, kicker && h("p", { class: "kicker" }, kicker), h("h1", {}, titel)), note && h("p", { class: "note" }, note));
const seite = (n) => n ? h("span", { class: "seite" }, "Seite " + n) : null;

function kopfzeile(x) {
  return h("header", { class: "titelkopf" },
    h("div", { class: "reihe" }, h("p", { class: "ohr" }, "„Alles, was die Familie wissen muss.“"), h("h1", { class: "nameplate" }, "Kinderpost"),
      h("p", { class: "ohr" }, x.ohr && [h("b", {}, x.ohr[0]), h("br"), x.ohr[1]])),
    h("p", { class: "datumszeile" }, h("span", {}, x.nummer), h("span", {}, x.datumszeile), h("span", {}, "Preis: unbezahlbar")));
}

function karte(a) {
  return h("article", { class: "karte" }, h("a", { href: `#/artikel/${a.ausgabe.id}/${a.id}` },
    a.vorschau && bild(a.vorschau, "", { url: S.bilder, ratio: "3/2" }),
    h("p", { class: "kicker" }, h("span", {}, a.kicker), wer(a.wer)), h("h2", {}, a.titel), a.deck && h("p", { class: "deck" }, a.deck),
    a.kommentare > 0 && h("p", { class: "klein" }, `${a.kommentare} ${a.kommentare === 1 ? "Kommentar" : "Kommentare"}`)));
}

function titelseite() {
  const x = S.ausgaben[0];
  if (!x) return [h("div", { class: "eintritt" }, h("h1", { class: "nameplate" }, "Kinderpost"), h("p", { class: "deck" }, "Die erste Ausgabe erscheint in Kürze."))];
  const lead = x.artikel.find((a) => a.id === x.aufmacher), raetsel = x.artikel.find((a) => a.rubrik === "raetsel");
  const text = h("div", { class: "text spalten" });
  // The lead text belongs to the full issue; it follows as soon as that is here.
  ausgabe(x.id).then((v) => text.replaceChildren(...(v.artikel.find((a) => a.id === lead.id).bloecke.find((b) => b.t === "text").absaetze.map((p, i) => h("p", { class: i ? null : "initial" }, p))))).catch(() => {});
  return [kopfzeile(x),
    h("div", { class: "front" },
      h("article", { class: "aufmacher" }, h("p", { class: "kicker" }, lead.kicker), h("h2", {}, h("a", { href: `#/artikel/${x.id}/${lead.id}` }, lead.titel)), h("p", { class: "deck" }, lead.deck),
        bild(lead.vorschau, "Die drei Brüder als Kinder", { url: S.bilder, ratio: "16/9", eager: true }), text),
      h("aside", {}, h("h2", { class: "kicker" }, "In dieser Ausgabe"),
        h("ol", { class: "inhaltsliste" }, x.teile.slice(1).map((t) => h("li", {}, h("a", { href: `#/ausgabe/${x.id}/${t.id}` }, h("span", { class: "pg" }, String(t.seite ?? "")), h("strong", {}, t.titel))))),
        h("p", { class: "knoepfe" }, h("a", { class: "btn", href: `#/ausgabe/${x.id}` }, "Ganze Ausgabe lesen"), h("a", { class: "btn hell", href: `#/seiten/${x.id}` }, "Druckseiten ansehen")))),
    h("section", { class: "anreisser" }, x.anreisser.map((a) => h("article", {}, h("a", { href: `#/artikel/${x.id}/${a.artikel}` },
      h("p", { class: "kicker" }, a.kicker), bild(a.foto, "", { url: S.bilder, ratio: "16/9" }), h("h2", {}, a.titel), h("p", {}, a.text))))),
    h("section", { class: "abschnitt" }, h("h2", { class: "box-head" }, "Nach Rubrik"),
      h("ul", { class: "rubriken" + (rubriken().length % 4 ? " zu-dritt" : "") }, rubriken().map((r) => { const n = alle().filter((a) => a.rubrik === r); return h("li", {}, h("a", { href: "#/rubrik/" + r }, h("strong", {}, RUBRIKEN[r]), h("span", {}, n.length === 1 ? (n[0].titel === RUBRIKEN[r] ? "1 Beitrag" : n[0].titel) : `${n.length} Beiträge`))); }))),
    h("div", { class: "unten" },
      raetsel && h("section", { class: "kasten" }, h("p", { class: "kicker" }, raetsel.kicker), h("h2", {}, raetsel.titel), h("p", {}, raetsel.deck), h("p", {}, h("a", { class: "btn", href: `#/artikel/${x.id}/${raetsel.id}` }, "Rätseln"))),
      h("section", { class: "kasten" }, h("p", { class: "kicker" }, "Post an die Redaktion"), h("h2", {}, "Schickt uns etwas"), h("p", {}, "Fotos, Leserbriefe, Rezepte oder eine Kleinanzeige für die nächste Ausgabe."), h("p", {}, h("a", { class: "btn", href: "#/mitmachen" }, "Mitmachen")))),
    S.stimmen.length > 0 && h("section", { class: "abschnitt" }, h("h2", { class: "box-head" }, "Leserstimmen"), h("div", { class: "drei" }, S.stimmen.map((k) => {
      const a = alle().find((y) => y.id === k.article_id && y.ausgabe.id === k.issue_id);
      return a && h("a", { class: "zitat", href: `#/artikel/${k.issue_id}/${k.article_id}/kommentare` }, h("q", {}, k.text.length > 160 ? k.text.slice(0, 160) + " …" : k.text), h("span", {}, sym(k.symbol), ` ${k.name} zu „${a.titel}“`));
    })))];
}

async function ganzeAusgabe(id, ziel) {
  const x = await ausgabe(id), finde = (aid) => x.artikel.find((a) => a.id === aid);
  const liste = () => h("ol", { class: "inhaltsliste" }, x.teile.map((t) => h("li", {}, h("a", { href: `#/ausgabe/${id}/${t.id}` }, h("span", { class: "pg" }, String(finde(t.artikel[0]).seite ?? "")), h("strong", {}, t.titel || "Titelseite")))));
  const aufklapp = h("details", { class: "mobilinhalt" }, h("summary", {}, "Inhalt"), liste());
  aufklapp.addEventListener("click", (e) => { if (e.target.closest("a")) aufklapp.open = false; });
  return [h("div", { class: "ausgabe" },
    h("aside", {}, h("p", { class: "kicker" }, "In dieser Ausgabe"), liste(), x.druckseiten && h("p", {}, h("a", { class: "btn hell klein", href: "#/seiten/" + id }, "Druckseiten ansehen"))),
    h("div", {}, x.entwurf && h("p", { class: "entwurf" }, "Entwurf, nur für die Redaktion sichtbar"), aufklapp,
      x.teile.map((t, i) => {
        let monat;
        return h("section", { class: "teil", id: "teil-" + t.id },
          i === 0 ? h("div", { class: "ausgabenzeile" }, h("h1", {}, x.ausgabe.kurz), h("span", {}, x.ausgabe.nummer)) : h("header", { class: "flagge" }, h("div", {}, h("p", { class: "kicker" }, t.kicker), h("h2", {}, t.titel)), t.note && h("p", { class: "note" }, t.note)),
          t.artikel.map((aid) => { const a = finde(aid), neu = a.monat && a.monat !== monat; monat = a.monat; return [neu && h("p", { class: "monat" }, a.monat), artikel(a, x)]; }));
      })))];
}

async function einArtikel(id, aid) {
  const x = await ausgabe(id), i = x.artikel.findIndex((a) => a.id === aid), a = x.artikel[i];
  if (!a) throw new Error("Diesen Artikel gibt es nicht.");
  const nachbar = (n, label) => n ? h("a", { href: `#/artikel/${id}/${n.id}` }, h("span", { class: "kicker" }, label), h("strong", {}, n.titel)) : h("span");
  return [h("div", { class: "einzeln" },
    h("p", { class: "ausgabenzeile" }, h("a", { href: "#/rubrik/" + a.rubrik }, RUBRIKEN[a.rubrik] ?? a.rubrik), h("a", { href: `#/ausgabe/${id}` }, x.ausgabe.kurz), x.druckseiten && a.seite ? h("a", { href: `#/seiten/${id}/${a.seite}` }, "Seite " + a.seite) : seite(a.seite)),
    artikel(a, x, { solo: true }), kommentare(a, x),
    h("nav", { class: "nachbarn", "aria-label": "Weitere Artikel" }, nachbar(x.artikel[i - 1], "Davor"), nachbar(x.artikel[i + 1], "Danach")))];
}

function rubrik(r, person) {
  const list = alle().filter((a) => a.rubrik === r), namen = Object.keys(BRUEDER).filter((n) => list.some((a) => a.wer.includes(n)));
  const zeigt = list.filter((a) => !person || a.wer.includes(person));
  return [titelleiste("Rubrik", RUBRIKEN[r] ?? r),
    namen.length > 1 && h("nav", { class: "filter", "aria-label": "Nach Person" }, h("a", { href: "#/rubrik/" + r, "aria-current": person ? null : "true" }, "Alle"),
      namen.map((n) => h("a", { href: `#/rubrik/${r}/${n}`, "aria-current": n === person ? "true" : null }, sym(BRUEDER[n]), " " + n))),
    S.ausgaben.filter((x) => zeigt.some((a) => a.ausgabe.id === x.id)).map((x) => h("section", {}, S.ausgaben.length > 1 && h("h2", { class: "box-head" }, x.kurz),
      h("div", { class: "karten" }, zeigt.filter((a) => a.ausgabe.id === x.id).map(karte)))),
    zeigt.length === 0 && h("p", { class: "leer" }, "Hier steht noch nichts.")];
}

async function druckseiten(id, start) {
  const x = await ausgabe(id);
  if (!x.druckseiten) throw new Error("Für diese Ausgabe gibt es keine Druckseiten.");
  return [titelleiste(x.ausgabe.kurz, "Druckseiten", h("a", { href: `#/ausgabe/${id}` }, "Zur Leseansicht")),
    h("div", { class: "druckseiten" }, x.druckseiten.map((f, i) => h("figure", { id: "seite-" + (i + 1) }, bild(f, `Druckseite ${i + 1}`, { url: x.bilder, zoom: true, sizes: "(min-width: 900px) 560px, 100vw" }), h("figcaption", {}, "Seite " + (i + 1)))))];
}

const archiv = () => [titelleiste("Archiv", "Alle Ausgaben"), h("div", { class: "karten" }, S.ausgaben.map((x) => {
  const a = x.artikel.find((y) => y.id === x.aufmacher);
  return h("article", { class: "karte" }, h("a", { href: "#/ausgabe/" + x.id }, a?.vorschau && bild(a.vorschau, "", { url: S.bilder, ratio: "3/2" }), h("p", { class: "kicker" }, h("span", {}, x.entwurf ? "Entwurf" : tag(x.datum))), h("h2", {}, x.titel), h("p", { class: "deck" }, a?.titel)));
}))];

// ---------- routing
let letzte = "";
async function zeige() {
  const teile = decodeURIComponent(location.hash).replace(/^#\/?/, "").split("/"), [a, b, c, d] = teile;
  const stelle = teile.join("/"), basis = [a, b, a === "artikel" ? c : ""].join("/");
  kopf(teile);
  const sprung = () => {
    const el = a === "ausgabe" && c ? $("teil-" + c) : a === "seiten" && c ? $("seite-" + c) : d === "kommentare" ? $("kommentare") : null;
    el ? el.scrollIntoView() : scrollTo(0, 0);
  };
  if (basis === letzte && a !== "rubrik" && a !== "redaktion" && a !== "mitmachen" && a !== "spiele") return sprung(); // same page, other spot
  letzte = basis;
  try {
    main.classList.add("laedt");
    const inhalt = a === "ausgabe" ? await ganzeAusgabe(b) : a === "artikel" ? await einArtikel(b, c) : a === "rubrik" ? rubrik(b, c) : a === "seiten" ? await druckseiten(b)
      : a === "archiv" ? archiv() : a === "mitmachen" ? await mitmachen(b) : a === "spiele" ? (await import("./spiele.js")).spiele(b) : a === "redaktion" && S.ich?.redaktion ? await (await import("./redaktion.js")).redaktion(b) : a === "redaktion" && !S.ich?.bruder ? anmelden() : titelseite();
    if (basis !== letzte) return; // someone has already moved on
    main.replaceChildren(...inhalt.flat(3).filter(Boolean));
    main.className = "v-" + (a || "titel");
    const h1 = main.querySelector("h1")?.textContent;
    document.title = a && h1 && h1 !== "Kinderpost" ? `${h1} · Kinderpost` : "Kinderpost";
    sprung();
  } catch (e) {
    if (e.status === 401) return eintritt(e.message);
    letzte = "";
    main.className = "";
    main.replaceChildren(h("div", { class: "eintritt" }, h("h1", {}, "Das hat nicht geklappt"), h("p", { class: "deck" }, e.message), h("p", {}, h("a", { class: "btn", href: "#/" }, "Zur Titelseite"))));
  }
}

async function los() {
  ausLink();
  if (!store.get("code") && !store.get("bruder")) {
    if (location.hash !== "#/redaktion") return eintritt();
    $("kopf").replaceChildren(); $("fuss").replaceChildren(); main.className = "";
    return main.replaceChildren(...anmelden());
  }
  try { await laden(); } catch (e) {
    if (e.status === 401) { store.set("code", null); store.set("bruder", null); }
    return eintritt(e.message);
  }
  zeige();
}
document.querySelector(".skip").addEventListener("click", (e) => { e.preventDefault(); main.focus(); });
addEventListener("hashchange", () => { if (/^#[cgt]=/.test(location.hash)) { letzte = ""; S.voll.clear(); return los(); } if (store.get("code") || store.get("bruder")) zeige(); else los(); });
// Alt/Option + R: brothers switch between their own and the reader view; logged off, it opens the log-in.
addEventListener("keydown", (e) => {
  if (e.code !== "KeyR" || !e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.target.closest?.("input:not(.tippfeld), textarea")) return;
  e.preventDefault();
  if (store.get("bruder")) wechsleAnsicht(); else location.hash = "#/redaktion";
});
addEventListener("kp-ich", () => kopf(location.hash.replace(/^#\/?/, "").split("/")));
// Photo links are valid for a day: reload when the page was left open longer.
const geladen = Date.now();
addEventListener("visibilitychange", () => { if (!document.hidden && Date.now() - geladen > 10 * 3600_000) location.reload(); });
los();
