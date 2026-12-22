// Redaktion: everything readers sent, for the editor only (the server checks that).
import { api, h, melde, S, sym, zeit } from "./basis.js";
import { ARTEN } from "./mitmachen.js";

const STATUS = { neu: "Neu", vorgemerkt: "Vorgemerkt", gedruckt: "Gedruckt", abgelehnt: "Nicht verwendet" };
const zahl = (n, eins, viele) => `${n} ${n === 1 ? eins : viele}`;
const von = (x) => h("span", { class: "von" }, sym(x.symbol), h("b", {}, x.name));

export async function redaktion(start) {
  let d = await api("redaktion"), tab = ["einsendungen", "gewinnspiel", "kommentare", "leser", "ausgaben"].includes(start) ? start : "einsendungen", filter = "";
  const box = h("div", {}), tabs = h("nav", { class: "filter", "aria-label": "Bereiche" });
  const tu = async (route, body) => {
    try { d = await api("redaktion/" + route, body); S.neu = d.einsendungen.filter((e) => e.status === "neu").length; dispatchEvent(new Event("kp-ich")); zeichne(); } catch (e) { melde(e.message); }
  };
  const ANSICHT = {
    einsendungen: () => [h("label", { class: "auswahl" }, "Anzeigen ", h("select", { onchange: (e) => { filter = e.target.value; zeichne(); } },
      [["", "Alle"], ...Object.entries(STATUS)].map(([k, l]) => h("option", { value: k, selected: k === filter }, l)))),
      ...leer(d.einsendungen.filter((e) => !filter || e.status === filter).map((e) => h("article", { class: "eintrag" },
        h("p", { class: "kicker" }, h("span", {}, `${ARTEN[e.kind][0]} · ${zeit(e.created_at)}`), von(e)), e.title && h("h2", {}, e.title), e.text && h("p", { class: "inhalt" }, e.text),
        e.files.length > 0 && h("div", { class: "vorschau" }, e.files.map((f) => h("a", { href: f.url, target: "_blank", rel: "noopener" }, f.mime.startsWith("image/") && !/hei[cf]/.test(f.mime) ? h("img", { src: f.url, alt: f.name, loading: "lazy" }) : f.name))),
        h("label", { class: "auswahl" }, "Status ", h("select", { onchange: (ev) => tu("status", { id: e.id, status: ev.target.value }) }, Object.entries(STATUS).map(([k, l]) => h("option", { value: k, selected: k === e.status }, l)))))))],
    gewinnspiel: () => d.ausgaben.filter((a) => a.bis).map((a) => {
      const alle = a.eintraege.filter((e) => e.richtig.wort1 && e.richtig.wort2 && e.richtig.seiten), los = h("p", { class: "gewinner", role: "status" });
      const ok = (r, t) => h("td", { class: r ? "richtig" : "" }, t || "–", r ? " ✓" : "");
      return h("section", {}, h("h2", { class: "box-head" }, a.kurz), h("p", {}, `${zahl(a.eintraege.length, "Einsendung", "Einsendungen")}, ${alle.length} mit allem richtig. Einsendeschluss ${zeit(a.bis)}.`),
        a.eintraege.length > 0 && h("div", { class: "tabelle" }, h("table", {}, h("thead", {}, h("tr", {}, ["Wer", "Lösungswort 1", "Lösungswort 2", "A · B · C", "Antwort"].map((t) => h("th", {}, t)))),
          h("tbody", {}, a.eintraege.map((e) => h("tr", {}, h("td", {}, von(e)), ok(e.richtig.wort1, e.answers.wort1), ok(e.richtig.wort2, e.answers.wort2), ok(e.richtig.seiten, ["A", "B", "C"].map((k) => e.answers.seiten[k] || "–").join(" · ")), h("td", { class: "inhalt" }, e.answers.frage || "–")))))),
        alle.length > 0 && h("p", {}, h("button", { class: "btn", type: "button", onclick: () => { los.replaceChildren("Gezogen: ", von(alle[crypto.getRandomValues(new Uint32Array(1))[0] % alle.length])); } }, "Aus allen Richtigen ziehen")), los);
    }),
    kommentare: () => leer(d.kommentare.map((k) => h("article", { class: "eintrag" + (k.hidden ? " weg" : "") }, h("p", { class: "kicker" }, h("a", { href: `#/artikel/${k.ausgabe}/${k.artikel}/kommentare` }, `${k.titel} · ${zeit(k.created_at)}`), von(k)),
      h("p", { class: "inhalt" }, k.text), h("button", { class: "link", type: "button", onclick: () => tu("kommentar", { id: k.id, hidden: !k.hidden }) }, k.hidden ? "Wieder anzeigen" : "Ausblenden")))),
    leser: () => leer(d.leser.map((g) => h("article", { class: "eintrag zeilig" + (g.blocked ? " weg" : "") }, von(g), h("span", {}, `${zahl(g.kommentare, "Kommentar", "Kommentare")}, ${zahl(g.einsendungen, "Einsendung", "Einsendungen")}`),
      !g.bruder && h("button", { class: "link", type: "button", onclick: () => tu("sperren", { id: g.id, blocked: !g.blocked }) }, g.blocked ? "Entsperren" : "Sperren")))),
    ausgaben: () => d.ausgaben.map((a) => h("article", { class: "eintrag zeilig" }, h("a", { href: "#/ausgabe/" + a.id }, a.kurz), h("span", {}, a.published ? "Für alle sichtbar" : "Entwurf, nur für dich sichtbar"),
      h("button", { class: a.published ? "link" : "btn klein", type: "button", onclick: () => { if (a.published ? confirm("Ausgabe für alle verstecken?") : confirm("Ausgabe jetzt für alle Leser veröffentlichen?")) tu("veroeffentlichen", { id: a.id, published: !a.published }); } }, a.published ? "Verstecken" : "Veröffentlichen"))),
  };
  const leer = (rows) => rows.length ? rows : [h("p", { class: "leer" }, "Noch nichts da.")];
  function zeichne() {
    const namen = { einsendungen: "Einsendungen", gewinnspiel: "Gewinnspiel", kommentare: "Kommentare", leser: "Leser", ausgaben: "Ausgaben" };
    tabs.replaceChildren(...Object.entries(namen).map(([k, l]) => h("a", { href: "#/redaktion/" + k, "aria-current": k === tab ? "true" : null }, l)));
    box.replaceChildren(...ANSICHT[tab]());
  }
  zeichne();
  return [h("header", { class: "flagge" }, h("div", {}, h("p", { class: "kicker" }, "Nur für dich"), h("h1", {}, "Redaktion"))), tabs, h("div", { class: "redaktion" }, box)];
}
