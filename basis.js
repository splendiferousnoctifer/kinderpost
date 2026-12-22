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

export async function api(route, body) {
  const headers = {};
  if (store.get("code")) headers["x-kp-code"] = encodeURIComponent(store.get("code"));
  if (store.get("gast")) headers["x-kp-guest"] = store.get("gast");
  if (store.get("bruder")) headers["x-kp-token"] = store.get("bruder");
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

// ---------- symbols: the brothers' three from the paper, eight for the readers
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
};
export const SYMBOLE = { kreis: "Kreis", mond: "Mond", blume: "Blume", baum: "Baum", fisch: "Fisch", haus: "Haus", wolke: "Wolke", blitz: "Blitz" };
export const BRUEDER = { Samuel: "herz", Simon: "quadrat", Severin: "stern" };

export function sym(name) {
  const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("class", "sym"); s.setAttribute("aria-hidden", "true");
  const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
  p.setAttribute("d", PATHS[name] ?? PATHS.kreis);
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
    let zeichen = S.ich?.symbol ?? Object.keys(SYMBOLE)[Math.floor(Math.random() * 8)];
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
        d.close(); dispatchEvent(new Event("kp-ich"));
      }); } },
        h("h2", { id: "g-titel" }, aendern ? "Euer Profil" : "Wer schreibt?"),
        h("p", { class: "deck" }, "Name und Zeichen genügen, ohne Anmeldung und ohne Passwort."),
        h("label", { for: "g-name" }, "Name"), name,
        h("p", { class: "label" }, "Zeichen"), wahl, err,
        h("div", { class: "knoepfe" }, btn, h("button", { class: "btn hell", type: "button", onclick: () => d.close() }, "Abbrechen")), aendern && link));
    document.body.append(d); d.showModal(); name.focus();
  });
}
