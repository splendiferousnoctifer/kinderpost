// Shared by all parts of the page: DOM builder, server access, symbols, dialogs.

/** Tiny DOM builder (same as in the print layout); text is set via text nodes only. */
export function h(tag, props = {}, ...children) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v == null || v === false) continue;
    if (k === "class") n.className = v;
    else if (k === "text") n.textContent = v;
    else if (k === "value") n.value = v;
    else if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v === true ? "" : v);
  }
  n.append(...children.flat(3).filter((c) => c != null && c !== false));
  return n;
}

// ---------- server
const LOCAL = ["localhost", "127.0.0.1"].includes(location.hostname);
const API = LOCAL ? "/api/" : "https://xjqkfbprevuvqbgdrgcx.supabase.co/functions/v1/kinderpost/api/";

// Private windows can refuse localStorage; the page then works until it is closed.
const memory = {};
export const store = {
  get(k) { try { return localStorage.getItem("kp." + k); } catch { return memory[k] ?? null; } },
  set(k, v) { memory[k] = v; try { v == null ? localStorage.removeItem("kp." + k) : localStorage.setItem("kp." + k, v); } catch { /* memory only */ } },
  json(k, fallback) { try { return JSON.parse(this.get(k)) ?? fallback; } catch { return fallback; } },
};

/** A brother looking at the page the way readers see it (his token stays in the browser). */
export const leseransicht = () => !!store.get("bruder") && store.get("ansicht") === "leser";
export function wechsleAnsicht() {
  store.set("ansicht", leseransicht() ? null : "leser");
  if (leseransicht() && location.hash.startsWith("#/redaktion")) history.replaceState(null, "", "#/");
  location.reload();
}

export async function api(route, body) {
  const headers = {};
  if (store.get("code")) headers["x-kp-code"] = encodeURIComponent(store.get("code"));
  if (store.get("gast")) headers["x-kp-guest"] = store.get("gast");
  if (store.get("bruder") && !leseransicht()) headers["x-kp-token"] = store.get("bruder");
  const form = body instanceof FormData;
  if (body && !form) headers["content-type"] = "application/json";
  let res;
  try {
    res = await fetch(API + route, { method: body ? "POST" : "GET", headers, body: form ? body : body && JSON.stringify(body) });
  } catch { throw new Error("Keine Verbindung. Bitte Internet prüfen und noch einmal versuchen."); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error ?? "Da ist etwas schiefgegangen."), { status: res.status });
  return data;
}

// ---------- state shared by the views
export const S = { ich: null, ausgaben: [], stimmen: [], neu: 0, bilder: {}, voll: new Map() };

// ---------- symbols: the brothers' three from the paper, the others for the readers (same list as SYMBOLS in api.ts)
const PATHS = {
  herz: "M12 21.6 2.6 12.4A5.6 5.6 0 0 1 12 4.9a5.6 5.6 0 0 1 9.4 7.5Z",
  stern: "M12 1.5l3.1 6.9 7.4.7-5.6 5 1.7 7.4L12 17.7l-6.6 3.8 1.7-7.4-5.6-5 7.4-.7Z",
  quadrat: "M3 3h18v18H3Z",
  kreis: "M12 2.5a9.5 9.5 0 1 0 0 19 9.5 9.5 0 0 0 0-19Z",
  mond: "M15.5 2A10.2 10.2 0 1 0 21.6 16.6 8.6 8.6 0 0 1 15.5 2Z",
  blume: "M12 8.2C9 5 9.6 1.8 12 1.8S15 5 12 8.2ZM15.6 10.8c1-4.200 4.200-5.200 5.700-3.200s-1.300 4.600-5.700 3.200ZM14.200 15c4.300.4 5.500 3.500 3.600 5s-4.900-1-3.600-5ZM9.800 15c1.300 4-1.700 6.500-3.600 5s-.7-4.600 3.600-5ZM8.400 10.800c-4.400 1.400-7.200-1.200-5.700-3.200s4.700-1 5.700 3.200ZM12 9.300a2.900 2.900 0 1 0 0 5.800 2.900 2.900 0 0 0 0-5.800Z",
  baum: "M12 1.500 18.500 10h-3l4.500 7h-6.500v5.500h-3V17H4l4.500-7h-3Z",
  fisch: "M1.500 12C5 6.500 11.500 5.500 16 10l6-4.500v13L16 14c-4.500 4.500-11 3.500-14.500-2Z",
  haus: "M12 2 22 11h-3v10.500h-5.200V15h-3.600v6.500H5V11H2Z",
  wolke: "M7 19.500a5 5 0 0 1-.6-9.960 6 6 0 0 1 11.500-1A5.500 5.500 0 0 1 17.500 19.500Z",
  blitz: "M14.500 1.500 4 13.500h6.500L8.500 22.500 20 9.500h-7Z",
  sonne: "M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10ZM11 1h2v4h-2ZM11 19h2v4h-2ZM1 11h4v2H1ZM19 11h4v2h-4ZM4.9 3.5 7.7 6.3 6.3 7.7 3.5 4.9ZM19.1 3.5 20.5 4.9 17.7 7.7 16.3 6.3ZM3.5 19.1 6.3 16.3 7.7 17.7 4.9 20.5ZM17.7 16.3 20.5 19.1 19.1 20.5 16.3 17.7Z",
  berg: "M1 21 9 5l4.5 8L16 9l7 12ZM9 9.2 7.100 13l1.900-.9 2 1.200Z",
  boot: "M11 2v13H3.5ZM13 5l7 10h-7ZM2 17h20l-3 5H5Z",
  katze: "M4 2.5 9 7a11 11 0 0 1 6 0l5-4.500V14a8 8 0 0 1-16 0ZM8.500 11.500a1.300 1.300 0 1 0 0 2.600 1.300 1.300 0 0 0 0-2.600ZM15.500 11.500a1.300 1.300 0 1 0 0 2.600 1.300 1.300 0 0 0 0-2.600ZM10.700 16.500h2.600L12 18Z",
  apfel: "M12 7.500C9 5.500 3.500 6.500 3.500 13c0 5 3.500 9.500 6 9.500 1 0 1.500-.5 2.500-.5s1.500.5 2.500.5c2.500 0 6-4.500 6-9.500 0-6.500-5.500-7.500-8.500-5.500ZM12 6c0-3 2-5 5-5 0 3-2 5-5 5Z",
  pilz: "M12 2C6 2 1.500 6.500 1.500 12.500h21C22.500 6.500 18 2 12 2ZM8.500 14.500h7c0 3 .8 5 1.500 7.500H7c.7-2.500 1.500-4.500 1.500-7.500ZM8 6.500a1.500 1.500 0 1 0 0 3 1.500 1.500 0 0 0 0-3ZM15 5.500a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z",
  blatt: "M21.500 2.500C10 2.500 3.500 7 3.500 14c0 1.500.3 2.800.9 4L2 21.500 3.500 22.800 6 19.700c1.300.8 2.800 1.300 4.500 1.300 8 0 11-8 11-18.500ZM7.500 17 16.500 8 8.800 18Z",
  tasse: "M3 7h14v2h1.500a4 4 0 0 1 0 8H16.200A6 6 0 0 1 11 20H9a6 6 0 0 1-6-6ZM17 11v4h1.500a2 2 0 0 0 0-4ZM6 2h1.600v3.500H6ZM11 2h1.600v3.500H11Z",
  krone: "M2 6l5 5 5-8 5 8 5-5-2 12H4ZM4 19.500h16V22H4Z",
  glocke: "M12 1.500a2 2 0 0 1 2 2.200c3 1 4.500 3.500 4.500 6.800 0 4 1 5.500 2.500 7.500H3c1.500-2 2.500-3.500 2.500-7.500 0-3.300 1.500-5.800 4.500-6.800a2 2 0 0 1 2-2.200ZM9 19.500h6a3 3 0 0 1-6 0Z",
  kerze: "M12 1c2 2.500 2.800 3.800 2.800 5.200a2.800 2.800 0 0 1-5.600 0C9.200 4.800 10 3.500 12 1ZM8 10.500h8V20H8ZM4.500 20.500h15V23h-15Z",
  buch: "M11 5C9 3.500 5.500 3 1.500 3v15c4 0 7.500.5 9.500 2ZM13 5c2-1.500 5.500-2 9.500-2v15c-4 0-7.500.5-9.500 2Z",
  note: "M8 3.500 21 1v15.500a3.700 3.200 0 1 1-2.200-2.900V6.500L10.200 8v11a3.700 3.200 0 1 1-2.200-2.900Z",
  schirm: "M11 2.600V1h2v1.600A10.500 10.500 0 0 1 22.500 13H13v6.500a3.500 3.500 0 0 1-7 0h2a1.500 1.500 0 0 0 3 0V13H1.500A10.500 10.500 0 0 1 11 2.600Z",
  schluessel: "M7 6.500a5.500 5.500 0 1 0 5.200 7.300H15v3h3v-3h1.500v3H23v-6H12.200A5.500 5.500 0 0 0 7 6.500ZM7 10a2 2 0 1 1 0 4 2 2 0 0 1 0-4Z",
  flugzeug: "M12 1c1.200 0 1.800 1.500 1.800 3v5L23 14.500v2.200l-9.200-2.700v5l2.700 2v1.500L12 21.500 7.500 22.500V21l2.700-2v-5L1 16.700v-2.200L10.200 9V4c0-1.500.6-3 1.800-3Z",
};
export const SYMBOLE = { kreis: "Kreis", mond: "Mond", blume: "Blume", baum: "Baum", fisch: "Fisch", haus: "Haus", wolke: "Wolke", blitz: "Blitz",
  sonne: "Sonne", berg: "Berg", boot: "Boot", katze: "Katze", apfel: "Apfel", pilz: "Pilz", blatt: "Blatt", tasse: "Tasse", krone: "Krone", glocke: "Glocke", kerze: "Kerze", buch: "Buch", note: "Note", schirm: "Schirm", schluessel: "Schlüssel", flugzeug: "Flugzeug" };
export const BRUEDER = { Samuel: "herz", Simon: "quadrat", Severin: "stern" };

export function sym(name) {
  const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("class", "sym"); s.setAttribute("aria-hidden", "true");
  const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
  p.setAttribute("d", PATHS[name] ?? PATHS.kreis); p.setAttribute("fill-rule", "evenodd");
  s.append(p);
  return s;
}
/** "♥ Samuel", or all three symbols and "Alle drei". */
export const wer = (names) => !names?.length ? null
  : h("span", { class: "who" }, names.length === 3
    ? h("span", {}, names.map((n) => sym(BRUEDER[n])), " Alle drei")
    : names.map((n) => h("span", {}, sym(BRUEDER[n]), " " + n)));

// ---------- dates
export const zeit = (iso) => new Date(iso).toLocaleString("de-AT", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
export const tag = (iso) => new Date(iso + "T12:00").toLocaleDateString("de-AT", { day: "numeric", month: "long", year: "numeric" });

// ---------- photos
/** Photo from an issue: small and large version, right crop, no jump while loading. `url` = map of signed links. */
export function bild(f, alt, { url, sizes = "(min-width: 900px) 700px, 100vw", ratio, zoom = false, eager = false } = {}) {
  if (!f) return null;
  const k = f.src.replace(/\.webp$/, "-k.webp"), big = url[f.src], little = url[k];
  const kw = Math.round(Math.min(800, 800 * f.w / Math.max(f.w, f.h)));
  const img = h("img", {
    src: big ?? little, srcset: big && little ? `${little} ${kw}w, ${big} ${f.w}w` : null, sizes: big && little ? sizes : null,
    width: f.w, height: f.h, alt, loading: eager ? null : "lazy", decoding: "async",
    style: `aspect-ratio:${ratio ?? `${f.w}/${f.h}`};${f.pos ? `object-position:${f.pos}` : ""}`,
  });
  return zoom && big
    ? h("button", { class: "photo", type: "button", "aria-label": `Foto vergrößern: ${alt}`, onclick: () => gross(big, alt) }, img)
    : h("span", { class: "photo" }, img);
}
function gross(src, alt) {
  const d = h("dialog", { class: "lichtbild", "aria-label": alt, onclick: () => d.close(), onclose: () => d.remove() },
    h("img", { src, alt }), h("button", { type: "button", class: "btn klein" }, "Schließen"));
  document.body.append(d); d.showModal();
}

// ---------- messages and dialogs
let timer;
export function melde(text) {
  const m = document.getElementById("meldung");
  m.textContent = text; m.classList.add("an");
  clearTimeout(timer); timer = setTimeout(() => m.classList.remove("an"), 4500);
}

/** Runs an action of a button/form: locked while running, errors next to it. */
export async function mach(btn, fehler, fn) {
  const label = btn.textContent;
  btn.disabled = true; btn.textContent = "Moment …"; fehler.textContent = "";
  try { return await fn(); } catch (e) { fehler.textContent = e.message; } finally { btn.disabled = false; btn.textContent = label; }
}
export const fehlerfeld = () => h("p", { class: "fehler", role: "alert" });

/** Name and symbol; resolves true once there is a profile. Asked only when someone wants to write something. */
export function gastDialog(aendern = false) {
  if (S.ich && !aendern) return Promise.resolve(true);
  return new Promise((done) => {
    let zeichen = S.ich?.symbol ?? Object.keys(SYMBOLE)[Math.floor(Math.random() * Object.keys(SYMBOLE).length)];
    const err = fehlerfeld(), btn = h("button", { class: "btn" }, aendern ? "Speichern" : "Weiter");
    const name = h("input", { id: "g-name", autocomplete: "given-name", maxlength: 40, required: true, value: S.ich?.name ?? "" });
    const wahl = h("div", { class: "zeichen", role: "radiogroup", "aria-label": "Zeichen" }, Object.entries(SYMBOLE).map(([k, l]) =>
      h("label", {}, h("input", { type: "radio", name: "zeichen", ...(k === zeichen ? { checked: true } : {}), onchange: () => { zeichen = k; } }), h("span", {}, sym(k), l))));
    const link = store.get("gast") && h("div", { class: "geraet" }, h("p", {}, "Auch am anderen Gerät als " + (S.ich?.name ?? "") + " schreiben: diesen Link dort öffnen, aber nicht weitergeben."),
      h("button", { class: "btn hell klein", type: "button", onclick: async () => {
        const url = `${location.origin}${location.pathname}#c=${encodeURIComponent(store.get("code") ?? "")}&g=${store.get("gast")}`;
        try { await navigator.clipboard.writeText(url); melde("Link kopiert."); } catch { prompt("Link zum Kopieren:", url); }
      } }, "Meinen Link kopieren"));
    let ok = false;
    const d = h("dialog", { class: "dialog", "aria-labelledby": "g-titel", onclose: () => { d.remove(); done(ok); } },
      h("form", { onsubmit: (e) => { e.preventDefault(); mach(btn, err, async () => {
        const r = await api("gast", { name: name.value, symbol: zeichen });
        store.set("gast", r.token); S.ich = r.ich; ok = true;
        navigator.storage?.persist?.().catch(() => {}); // asks the browser not to clear the profile
        d.close(); dispatchEvent(new Event("kp-ich"));
      }); } },
        h("h2", { id: "g-titel" }, aendern ? "Euer Profil" : "Wer schreibt?"),
        h("p", { class: "deck" }, "Name und Zeichen genügen, ohne Anmeldung und ohne Passwort. Beides bleibt in diesem Browser gespeichert."),
        h("label", { for: "g-name" }, "Name"), name,
        h("p", { class: "label" }, "Zeichen"), wahl, err,
        h("div", { class: "knoepfe" }, btn, h("button", { class: "btn hell", type: "button", onclick: () => d.close() }, "Abbrechen")), aendern && link));
    document.body.append(d); d.showModal(); name.focus();
  });
}

/** For the brothers: see the page as a reader, copy the personal link, log off. */
export function kontoDialog() {
  const link = `${location.origin}${location.pathname}#t=${store.get("bruder")}`;
  const d = h("dialog", { class: "dialog", "aria-labelledby": "k-titel", onclose: () => d.remove() },
    h("h2", { id: "k-titel" }, `Angemeldet als ${S.ich.name}`),
    h("p", { class: "deck" }, "In der Leseransicht seht ihr die Seite so wie alle anderen. Am Computer wechselt ihr auch mit Alt\u00A0+\u00A0R (am Mac: Option\u00A0+\u00A0R)."),
    h("div", { class: "knoepfe" }, h("button", { class: "btn", type: "button", onclick: wechsleAnsicht }, "Als Leser ansehen"),
      h("button", { class: "btn hell", type: "button", onclick: () => { store.set("bruder", null); store.set("ansicht", null); history.replaceState(null, "", "#/"); location.reload(); } }, "Abmelden"),
      h("button", { class: "btn hell", type: "button", onclick: () => d.close() }, "Schließen")),
    h("div", { class: "geraet" }, h("p", {}, "Euer persönlicher Link meldet euch auf jedem Gerät an. Vor dem Abmelden aufheben und nicht weitergeben."),
      h("button", { class: "btn hell klein", type: "button", onclick: async () => { try { await navigator.clipboard.writeText(link); melde("Link kopiert."); } catch { prompt("Link zum Kopieren:", link); } } }, "Meinen Link kopieren")));
  document.body.append(d); d.showModal();
}
