// Draws an article from its blocks; the same look as in print, but flowing.
import { api, bild, BRUEDER, fehlerfeld, gastDialog, h, mach, melde, S, store, sym, wer, zeit } from "./basis.js";
import { gewinnspiel } from "./raetsel.js";

const absaetze = (list, initial) => list.map((p, i) => h("p", { class: initial && i === 0 ? "initial" : null }, p));

const BLOECKE = {
  text: (b) => h("div", { class: "text" + (b.spalten ? " spalten" : "") }, absaetze(b.absaetze, b.initial)),

  fotos: (b, a, x) => h("div", { class: `fotos n${Math.min(b.fotos.length, 2)}${b.nebeneinander ? " neben" : ""}` }, b.fotos.map((f) =>
    h("figure", { style: b.fotos.length === 2 ? `flex-grow:${b.fotos.some((y) => y.ganz) ? (f.ganz ? 1.7 : 0.9) : 1}` : null },
      bild(f.foto, f.text || a.titel, { url: x.bilder, zoom: true, ratio: b.fotos.length > 1 ? null : `${f.foto.w}/${Math.min(f.foto.h, f.foto.w * 1.25)}` }), f.text && h("figcaption", {}, f.text)))),

  steckbrief: (b, a, x) => h("div", { class: "profil" },
    h("figure", {}, bild(b.foto, "Porträt " + a.wer[0], { url: x.bilder, ratio: "3/4", sizes: "(min-width: 760px) 340px, 100vw", zoom: true })),
    h("div", {}, h("dl", { class: "fakten" }, b.fakten.map(([k, v]) => [h("dt", {}, k), h("dd", {}, v)])), h("div", { class: "text" }, absaetze(b.absaetze, true)))),

  fragen: (b) => h("section", { class: "block" }, h("h3", { class: "box-head" }, b.titel),
    h("dl", { class: "fragen" }, b.fragen.map(([q, r]) => h("div", {}, h("dt", {}, q), h("dd", {}, r))))),

  song: (b) => h("div", { class: "song" },
    h("div", {}, h("p", { class: "artist" }, b.artist), h("div", { class: "text" }, absaetze(b.absaetze))),
    h("div", {}, h("h3", { class: "kicker" }, "Spotify Wrapped 2026 in Zahlen"),
      h("dl", { class: "wrapped" }, b.wrapped.map(([v, l]) => h("div", {}, h("dt", {}, l), h("dd", {}, v)))))),

  rezept(b, a, x) {
    const key = `zutaten.${x.id}.${a.id}`, done = new Set(store.json(key, []));
    return h("div", { class: "rezept" },
      h("div", { class: "zutaten" }, h("h3", { class: "box-head" }, "Zutaten"),
        h("p", { class: "meta" }, [["Zeit", b.zeit], ["Portionen", b.portionen]].filter(([, v]) => v).map(([k, v]) => h("span", {}, h("b", {}, k), " " + v))),
        h("ul", {}, b.zutaten.map((z, i) => z.endsWith(":") ? h("li", { class: "sub" }, z.slice(0, -1)) : h("li", {}, h("label", {},
          h("input", { type: "checkbox", ...(done.has(i) ? { checked: true } : {}), onchange: (e) => { e.target.checked ? done.add(i) : done.delete(i); store.set(key, JSON.stringify([...done])); } }), h("span", {}, z)))))),
      h("div", {}, b.foto && bild(b.foto, a.titel, { url: x.bilder, ratio: "16/9", zoom: true }),
        h("h3", { class: "box-head" }, "Zubereitung"), h("ol", { class: "schritte" }, b.schritte.map((s) => h("li", {}, s)))));
  },

  vergleich: (b, a, x) => h("div", { class: "vergleich" }, b.reihen.map((r) => h("section", {},
    h("h3", {}, sym(BRUEDER[r.name]), " " + r.name),
    h("div", { class: "paar" }, r.bilder.map((p) => h("figure", {}, h("p", { class: "kicker" }, p.wann),
      bild(p.foto, `${r.name}, ${p.wann}`, { url: x.bilder, ratio: "4/3", sizes: "(min-width: 900px) 440px, 50vw", zoom: true }), h("figcaption", {}, p.text))))))),

  anzeigen: (b) => h("div", {}, h("div", { class: "anzeigen" }, b.anzeigen.map((z) => h("div", { class: "anzeige" },
    h("h3", {}, z.rubrik), h("p", {}, z.text), h("p", { class: "chiffre" }, "Chiffre: " + z.von)))),
    h("p", {}, h("a", { class: "btn", href: "#/mitmachen/kleinanzeige" }, "Anzeige aufgeben"))),

  rubriken: (b) => h("section", { class: "block" }, h("h3", { class: "box-head" }, b.titel),
    h("dl", { class: "rubriken" }, b.eintraege.map(([t, d]) => h("div", {}, h("dt", {}, t), h("dd", {}, d))))),

  /** Question to the readers (the headline): the answer arrives in the Redaktion as a Leserbrief with the question as its title. */
  frage(b, a, x) {
    const key = `frage.${x.id}`, err = fehlerfeld(), btn = h("button", { class: "btn" }, "An die Redaktion schicken");
    const text = h("textarea", { rows: 5, maxlength: 3000, required: true, "aria-label": "Eure Antwort", value: store.json(key, ""), oninput: () => store.set(key, JSON.stringify(text.value)) });
    return h("form", { class: "leserfrage", onsubmit: async (e) => {
      e.preventDefault();
      if (!(await gastDialog())) return;
      await mach(btn, err, async () => {
        const f = new FormData();
        f.set("kind", "leserbrief"); f.set("title", a.titel.slice(0, 120)); f.set("text", text.value);
        await api("einsendung", f);
        text.value = ""; store.set(key, JSON.stringify(""));
        melde("Danke, eure Antwort ist in der Redaktion angekommen!");
      });
    } }, text, err, btn);
  },

  statistik,
  gewinnspiel,
};

// ---------- Unser Jahr in Zahlen: halftone bars; readers can add their own
/** "ca. 18.000" → 18000, "10 h 20 min" → 620, "" → null (same rules as the print layout) */
function zahl(s, einheit) {
  const t = String(s ?? "").trim();
  if (!t) return null;
  const hm = t.match(/^(\d+)\s*(?:h|std|stunden|:)(?:\D*(\d+))?/i);
  if (hm) return Number(hm[1]) * 60 + Number(hm[2] ?? 0);
  const n = parseFloat(t.replace(/[^\d,]/g, "").replace(",", "."));
  return Number.isFinite(n) ? (einheit === "min" ? n * 60 : n) : null;
}
const fmt = (x, e) => e === "min" ? `${Math.floor(x / 60)} h${x % 60 ? ` ${Math.round(x % 60)} min` : ""}` : (Math.round(x * 10) / 10).toLocaleString("de-DE");

function statistik(b, a, x) {
  const key = `zahlen.${x.id}`, mine = store.json(key, {});
  const kachel = (s) => {
    const plot = h("div", { class: "plot" });
    const zeichne = () => {
      const ihr = zahl(mine[s.key], s.einheit), rows = s.werte.map(([n, raw]) => [n, zahl(raw) ?? 0]);
      const max = Math.max(s.schnitt ?? 0, ihr ?? 0, ...rows.map((r) => r[1])) || 1;
      const reihe = (name, icon, v, cls) => h("div", { class: "reihe" }, h("span", { class: "name" }, icon, name),
        h("span", { class: "spur" }, v === 0 && s.keiner && cls !== "ihr" ? h("i", {}, s.keiner) : v == null ? null
          : [h("span", { class: `balken ${cls}`, style: `width:calc((100% - 92px) * ${v / max})` }), h("b", {}, fmt(v, s.einheit))]));
      plot.replaceChildren(...rows.map(([n, v]) => reihe(n, sym(BRUEDER[n]), v, "p-" + n)), reihe("Ihr", h("span", { class: "ring" }), ihr, "ihr"),
        ...(s.schnitt != null ? [h("span", { class: "schnitt", style: `left:calc(92px + (100% - 184px) * ${s.schnitt / max})` })] : []));
    };
    zeichne();
    return h("section", { class: "kachel" }, h("h3", {}, s.titel), plot,
      h("label", { class: "eigene" }, h("span", {}, "Eure Zahl"), h("input", { inputmode: s.einheit ? "text" : "decimal", maxlength: 12, placeholder: s.einheit ? "z. B. 4 h 30" : "", value: mine[s.key] ?? "",
        oninput: (e) => { mine[s.key] = e.target.value; store.set(key, JSON.stringify(mine)); zeichne(); } })),
      h("p", { class: "quelle" }, s.schnitt != null && [h("span", { class: "strich" }), h("b", {}, "Österreich-Schnitt: ")], s.schnittText), h("p", { class: "fazit" }, s.fazit));
  };
  return h("div", {}, h("div", { class: "kacheln" }, b.werte.map(kachel)), h("p", { class: "quelle" }, "Eure Zahlen bleiben auf diesem Gerät. Quellen: " + b.quellen));
}

// ---------- article
/** `x` = the full issue. `solo` = own page with comments; otherwise part of the whole issue. */
export function artikel(a, x, { solo = false } = {}) {
  const H = solo ? "h1" : "h2", n = S.ausgaben.find((i) => i.id === x.id)?.artikel.find((y) => y.id === a.id)?.kommentare ?? 0;
  const url = `#/artikel/${x.id}/${a.id}`, titel = solo || !(a.wieTeil);
  const kopf = h("header", {}, 
    h("p", { class: "kicker" }, h("span", {}, a.kicker), wer(a.wer)),
    titel && h(H, {}, solo ? a.titel : h("a", { href: url }, a.titel)), a.deck && h("p", { class: "deck" }, a.deck));
  // One photo and a text: side by side on wide screens, as in the Reisejahr.
  const neben = a.rubrik === "reisen" && a.bloecke[0].t === "fotos" && a.bloecke[0].fotos.length === 1;
  const teile = a.bloecke.map((b) => BLOECKE[b.t]?.(b, a, x) ?? null);
  return h("article", { class: `artikel r-${a.rubrik}${neben ? " neben-bild" : ""}${a.gross ? " gross" : ""}`, id: solo ? null : "a-" + a.id }, kopf, ...teile,
    !solo && h("p", { class: "fusszeile" }, h("a", { href: url + "/kommentare" }, n ? `${n} ${n === 1 ? "Kommentar" : "Kommentare"}` : "Kommentieren")));
}

// ---------- comments
export function kommentare(a, x) {
  const list = h("div", { class: "stimmen" }), err = fehlerfeld(), btn = h("button", { class: "btn" }, "Abschicken");
  const feld = h("textarea", { id: "k-text", rows: 3, maxlength: 2000, required: true });
  const setze = (rows) => {
    const i = S.ausgaben.find((y) => y.id === x.id)?.artikel.find((y) => y.id === a.id);
    if (i) i.kommentare = rows.length;
    list.replaceChildren(...(rows.length ? rows.map((k) => h("div", { class: "stimme" },
      h("p", { class: "von" }, sym(k.symbol), h("b", {}, k.name), k.bruder && h("span", {}, "Redaktion"), h("time", { datetime: k.created_at }, zeit(k.created_at))),
      h("p", { class: "inhalt" }, k.text),
      k.meins && h("button", { class: "link", type: "button", onclick: async () => {
        if (!confirm("Diesen Kommentar löschen?")) return;
        try { setze(await api("kommentar/loeschen", { id: k.id })); } catch (e) { melde(e.message); }
      } }, "Löschen"))) : [h("p", { class: "leer" }, "Noch keine Kommentare.")]));
  };
  api(`kommentare?ausgabe=${encodeURIComponent(x.id)}&artikel=${encodeURIComponent(a.id)}`).then(setze, (e) => { list.replaceChildren(h("p", { class: "fehler" }, e.message)); });
  return h("section", { class: "kommentare", id: "kommentare" }, h("h2", {}, "Leserstimmen"), list,
    h("form", { onsubmit: async (e) => {
      e.preventDefault();
      if (!(await gastDialog())) return;
      mach(btn, err, async () => { setze(await api("kommentar", { ausgabe: x.id, artikel: a.id, text: feld.value })); feld.value = ""; });
    } }, h("label", { for: "k-text" }, "Euer Kommentar"), feld, err, btn));
}
