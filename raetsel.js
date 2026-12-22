// Gewinnspiel: crossword, picture riddle, syllable riddle, open question and the entry form.
// The page never gets the solutions; it only collects answers. Progress stays on the device until it is sent.
import { api, bild, fehlerfeld, gastDialog, h, mach, S, store, zeit } from "./basis.js";

export function gewinnspiel(b, a, x) {
  const key = `gewinnspiel.${x.id}`, g = x.gewinnspiel, sent = g?.meine?.answers;
  const st = { kreuz: {}, silben: {}, seiten: {}, frage: "", ...store.json(key, {}) };
  // Opened on another device: start with what was sent in.
  if (sent) { if (!Object.values(st.seiten).some(Boolean)) st.seiten = { ...sent.seiten }; st.frage ||= sent.frage; }
  const listeners = [];
  const save = () => { store.set(key, JSON.stringify(st)); listeners.forEach((f) => f()); };

  const kreuz = kreuzwort(b.kreuzwort, st, save), silben = silbenraetsel(b.silben, st, save);
  const wort1 = () => kreuz.wort() || sent?.wort1 || "", wort2 = () => silben.wort() || sent?.wort2 || "";

  const bilder = h("div", { class: "ausschnitte" }, b.bilder.map((f, i) => {
    const l = "ABC"[i];
    return h("figure", {}, bild(f, "Ausschnitt " + l, { url: x.bilder, sizes: "(min-width: 760px) 300px, 100vw", zoom: true }),
      h("label", {}, h("strong", {}, l), " steht auf Seite ", h("input", { inputmode: "numeric", maxlength: 2, value: st.seiten[l] ?? "", oninput: (e) => { st.seiten[l] = e.target.value; save(); } })));
  }));

  return h("div", { class: "gewinnspiel" },
    h("section", {}, h("h3", {}, "Das Kreuzworträtsel"), h("p", { class: "deck" }, "Fünfzehn Wörter aus unserem Jahr, fünf von jedem. Die Buchstaben in den Kreisen ergeben, der Reihe nach, das erste Lösungswort."), kreuz.el),
    h("section", {}, h("h3", {}, "Das Bilderrätsel"), h("p", { class: "deck" }, "Drei Ausschnitte, aus den Fotos von jedem von uns einer. Auf welcher Seite steht das ganze Bild?"), bilder,
      x.druckseiten && h("p", {}, h("a", { class: "btn hell", href: `#/seiten/${x.id}` }, "In den Druckseiten blättern"))),
    h("section", {}, h("h3", {}, "Das Silbenrätsel"), h("p", { class: "deck" }, "Bildet aus den Silben elf Wörter, sie kommen alle in dieser Ausgabe vor. Die Anfangsbuchstaben ergeben von oben nach unten das zweite Lösungswort."), silben.el),
    h("section", {}, h("h3", {}, b.frage), h("p", { class: "deck" }, b.frageText),
      h("textarea", { rows: 4, maxlength: 3000, "aria-label": b.frage, value: st.frage, oninput: (e) => { st.frage = e.target.value; save(); } })),
    abgabe());

  function abgabe() {
    const box = h("section", { class: "kasten" }), err = fehlerfeld();
    let meine = g?.meine;
    const zeichne = () => {
      const zeile = (l, v) => h("div", {}, h("dt", {}, l), h("dd", { class: v ? "" : "fehlt" }, v || "noch offen"));
      const btn = h("button", { class: "btn", type: "button", onclick: async () => {
        if (!(await gastDialog())) return;
        await mach(btn, err, async () => {
          meine = await api("gewinnspiel", { ausgabe: x.id, wort1: wort1(), wort2: wort2(), seiten: st.seiten, frage: st.frage });
          g.meine = meine; zeichne();
        });
      } }, meine ? "Änderungen abschicken" : "Teilnehmen");
      box.replaceChildren(h("p", { class: "kicker" }, "Drei Rätsel, eine Einsendung"),
        h("h3", {}, meine ? "Ihr seid dabei!" : "Ab damit an die Redaktion"),
        h("dl", {}, zeile("Lösungswort 1", wort1()), zeile("Lösungswort 2", wort2()),
          zeile("Seiten", ["A", "B", "C"].filter((l) => st.seiten[l]).map((l) => `${l}: ${st.seiten[l]}`).join(", ")), zeile("Antwort", st.frage && (st.frage.length > 60 ? st.frage.slice(0, 60) + " …" : st.frage))),
        meine && h("p", {}, `Zuletzt abgeschickt am ${zeit(meine.updated_at)}${S.ich ? " als " + S.ich.name : ""}.`),
        err, g?.offen ? h("div", { class: "knoepfe" }, btn) : h("p", {}, h("b", {}, "Der Einsendeschluss ist vorbei.")),
        h("p", { class: "klein" }, `Einsendeschluss ${b.schluss}, bis dahin könnt ihr alles ändern. Auflösung und wer gewonnen hat: in der Jänner-Ausgabe.`));
    };
    zeichne(); listeners.push(zeichne);
    return box;
  }
}

function kreuzwort(k, st, save) {
  const id = (r, c) => r + "," + c, cells = new Map(), woerter = [...k.woerter].sort((a, b) => a.dir - b.dir || a.n - b.n);
  const zellenVon = (w) => Array.from({ length: w.len }, (_, i) => id(w.r + w.dir * i, w.c + (1 - w.dir) * i));
  let wort = woerter[0], pos = zellenVon(wort)[0];

  // One hidden field takes all typing, so phones keep their keyboard open while the cursor moves.
  const feld = h("input", { class: "tippfeld", "aria-label": "Buchstaben eingeben", autocomplete: "off", autocapitalize: "characters", autocorrect: "off", spellcheck: "false", value: " " });
  const gitter = h("div", { class: "gitter", style: `--cols:${k.cols};--rows:${k.rows}` }, feld);
  const loesung = h("div", { class: "loesungswort" }), frage = h("p", { class: "aktuell", "aria-live": "polite" });
  const richtung = ["waagrecht", "senkrecht"];

  for (const z of k.zellen) {
    const key = id(z.r, z.c);
    const el = h("button", { type: "button", tabindex: -1, class: "zelle" + (z.k ? " kreis" : ""), style: `grid-area:${z.r + 1}/${z.c + 1}`,
      onmousedown: (e) => e.preventDefault(), // keep the cursor (and the phone's keyboard) in the hidden field
      onclick: () => {
      const hier = woerter.filter((w) => zellenVon(w).includes(key));
      // Tapping the active cell again switches between across and down.
      wort = key === pos && hier.length > 1 && document.activeElement === feld ? hier.find((w) => w !== wort) : hier.includes(wort) ? wort : hier[0];
      pos = key; zeige(true);
    } }, z.n && h("small", {}, String(z.n)), h("span", {}), z.k && h("sub", {}, String(z.k)));
    cells.set(key, { ...z, el }); gitter.append(el);
  }
  const hinweise = woerter.map((w) => h("li", {}, h("button", { type: "button", onclick: () => { wort = w; pos = zellenVon(w).find((c) => !st.kreuz[c]) ?? zellenVon(w)[0]; zeige(true); } },
    h("b", {}, String(w.n)), h("span", {}, `${w.hinweis} (${w.len})`))));

  function zeige(fokus) {
    const aktiv = new Set(zellenVon(wort));
    for (const [key, c] of cells) {
      c.el.querySelector("span").textContent = st.kreuz[key] ?? "";
      c.el.classList.toggle("im-wort", aktiv.has(key)); c.el.classList.toggle("hier", key === pos);
      c.el.setAttribute("aria-label", `Zeile ${c.r + 1}, Spalte ${c.c + 1}${st.kreuz[key] ? ": " + st.kreuz[key] : ", leer"}`);
    }
    hinweise.forEach((li, i) => { li.classList.toggle("aktiv", woerter[i] === wort); li.classList.toggle("voll", zellenVon(woerter[i]).every((c) => st.kreuz[c])); });
    frage.replaceChildren(h("b", {}, `${wort.n} ${richtung[wort.dir]}`), ` ${wort.hinweis} (${wort.len})`);
    const [r, c] = pos.split(",").map(Number);
    feld.style.gridArea = `${r + 1}/${c + 1}`;
    if (fokus) { feld.focus({ preventScroll: true }); feld.setSelectionRange(1, 1); }
    loesung.replaceChildren(...schluessel().map(([key, n]) => h("span", { class: "zelle kreis" }, h("span", {}, st.kreuz[key] ?? ""), h("sub", {}, String(n)))));
  }
  const schluessel = () => [...cells].filter(([, c]) => c.k).sort((a, b) => a[1].k - b[1].k).map(([key, c]) => [key, c.k]);
  const schritt = (d) => { const z = zellenVon(wort), i = z.indexOf(pos) + d; if (z[i]) pos = z[i]; };

  feld.addEventListener("input", () => {
    const v = feld.value;
    feld.value = " "; // a space stays in the field, so deleting on a phone is noticed too
    if (v === "") { if (st.kreuz[pos]) delete st.kreuz[pos]; else { schritt(-1); delete st.kreuz[pos]; } }
    // Umlauts take two cells, as in every German crossword.
    else for (const ch of v.toUpperCase().replace(/Ä/g, "AE").replace(/Ö/g, "OE").replace(/Ü/g, "UE").replace(/[^A-Z]/g, "")) { st.kreuz[pos] = ch; schritt(1); }
    save(); zeige(true);
  });
  feld.addEventListener("keydown", (e) => {
    const move = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[e.key];
    if (move) {
      const [r, c] = pos.split(",").map(Number), key = id(r + move[0], c + move[1]);
      if (cells.has(key)) { pos = key; const hier = woerter.filter((w) => zellenVon(w).includes(key)); wort = hier.find((w) => w.dir === (move[0] ? 1 : 0)) ?? hier[0]; }
    } else if (e.key === "Enter") { wort = woerter[(woerter.indexOf(wort) + 1) % woerter.length]; pos = zellenVon(wort)[0]; } else return;
    e.preventDefault(); zeige(true);
  });
  feld.addEventListener("focus", () => gitter.classList.add("tippt"));
  feld.addEventListener("blur", () => gitter.classList.remove("tippt"));

  zeige(false);
  const liste = (dir) => [h("h4", { class: "box-head" }, dir ? "Senkrecht" : "Waagrecht"), h("ol", {}, hinweise.filter((_, i) => woerter[i].dir === dir))];
  return {
    // Only a complete word counts as an answer.
    wort: () => { const l = schluessel().map(([key]) => st.kreuz[key] ?? ""); return l.every(Boolean) ? l.join("") : ""; },
    el: h("div", { class: "kreuzwort" },
      h("div", { class: "brett" }, frage, gitter, h("p", { class: "label" }, "Lösungswort 1"), loesung, h("p", { class: "klein" }, "Ä = AE, Ö = OE, Ü = UE, ß = SS. Zweimal auf ein Feld tippen wechselt die Richtung.")),
      h("div", { class: "hinweise" }, liste(0), liste(1))),
  };
}

function silbenraetsel(s, st, save) {
  let zeile = 0;
  const el = h("div", { class: "silben" });
  const woerter = () => s.hinweise.map((_, i) => (st.silben[i] ?? []).map((j) => s.liste[j]).join(""));
  function zeichne() {
    const benutzt = new Set(Object.values(st.silben).flat());
    const w = woerter(), fertig = w.filter(Boolean).length;
    el.replaceChildren(
      // The clue being solved stands right above the syllables, so nobody has to scroll between the two.
      h("div", { class: "aktuell" }, h("div", {}, h("b", {}, `${zeile + 1}. ${s.hinweise[zeile]}`), h("span", { class: "bau" }, w[zeile] || "…")),
        h("button", { type: "button", class: "btn hell klein", onclick: () => { const n = s.hinweise.length; do zeile = (zeile + 1) % n; while (w[zeile] && fertig < n); zeichne(); } }, "Nächstes")),
      h("div", { class: "silbenliste" }, s.liste.map((t, j) => h("button", { type: "button", "aria-pressed": String(benutzt.has(j)), onclick: () => {
        const alt = Object.keys(st.silben).find((i) => st.silben[i].includes(j));
        if (alt != null) st.silben[alt] = st.silben[alt].filter((y) => y !== j); // tap again: take it back
        else st.silben[zeile] = [...(st.silben[zeile] ?? []), j];
        save(); zeichne();
      } }, t))),
      h("ol", {}, s.hinweise.map((hint, i) => h("li", { class: i === zeile ? "aktiv" : "" },
        h("button", { type: "button", class: "zeile", "aria-current": i === zeile ? "true" : null, onclick: () => { zeile = i; zeichne(); } },
          h("span", { class: "zelle kreis" }, h("span", {}, woerter()[i][0] ?? "")), h("span", { class: "hinweis" }, `${i + 1}. ${hint}`), h("span", { class: "wort" }, woerter()[i])),
        h("button", { type: "button", class: "link", ...(st.silben[i]?.length ? {} : { hidden: true }), "aria-label": `Wort ${i + 1} leeren`, onclick: () => { delete st.silben[i]; zeile = i; save(); zeichne(); } }, "Leeren")))));
  }
  zeichne();
  return { el, wort: () => { const w = woerter(); return w.every(Boolean) ? w.map((x) => x[0]).join("") : ""; } };
}
