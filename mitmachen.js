// Send something to the Redaktion, and see what arrived.
import { api, fehlerfeld, gastDialog, h, mach, melde, S, zeit } from "./basis.js";

export const ARTEN = {
  leserbrief: ["Leserbrief", "Lob, Beschwerden, Geschichten"], foto: ["Foto", "Mit einem Satz dazu"], kleinanzeige: ["Kleinanzeige", "Suche, biete, verschenke"],
  rezept: ["Rezept", "Zum Nachkochen für alle"], idee: ["Idee", "Was soll in die Zeitung?"],
};
const STATUS = { neu: "Angekommen", vorgemerkt: "Für die nächste Ausgabe vorgemerkt", gedruckt: "Gedruckt" };

/** Photos get a sensible size and lose their metadata (place!). Formats the browser can't open go up unchanged. */
async function verkleinern(file) {
  if (!file.type.startsWith("image/")) return file;
  try {
    const b = await createImageBitmap(file, { imageOrientation: "from-image" }), f = Math.min(1, 3000 / Math.max(b.width, b.height));
    const c = h("canvas", { width: Math.round(b.width * f), height: Math.round(b.height * f) });
    c.getContext("2d").drawImage(b, 0, 0, c.width, c.height);
    const blob = await new Promise((r) => c.toBlob(r, "image/jpeg", 0.9));
    return blob ? new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" }) : file;
  } catch { return file; }
}

export async function mitmachen(art) {
  let kind = ARTEN[art] ? art : "leserbrief", dateien = [];
  const err = fehlerfeld(), btn = h("button", { class: "btn" }, "An die Redaktion schicken");
  const titel = h("input", { id: "m-titel", maxlength: 120 }), text = h("textarea", { id: "m-text", rows: 7 }), titelLabel = h("label", { for: "m-titel" }), textLabel = h("label", { for: "m-text" });
  const vorschau = h("div", { class: "vorschau" }), liste = h("div", {});
  const wahl = h("div", { class: "arten", role: "radiogroup", "aria-label": "Was schickt ihr?" }, Object.entries(ARTEN).map(([k, [t, d]]) => h("label", {},
    h("input", { type: "radio", name: "art", ...(k === kind ? { checked: true } : {}), onchange: () => { kind = k; beschrifte(); } }), h("span", {}, h("strong", {}, t), d))));
  const feld = h("input", { type: "file", id: "m-datei", accept: "image/*,application/pdf", multiple: true, onchange: () => {
    dateien = [...dateien, ...feld.files].slice(0, 6); feld.value = ""; zeichne();
  } });
  function beschrifte() {
    titelLabel.textContent = { kleinanzeige: "Rubrik, zum Beispiel „Suche“ oder „Zu verschenken“", rezept: "Name des Gerichts" }[kind] ?? "Überschrift (freiwillig)";
    textLabel.textContent = { foto: "Wer, wo, wann?", kleinanzeige: "Anzeigentext", rezept: "Zutaten und Zubereitung" }[kind] ?? "Text";
    text.maxLength = kind === "kleinanzeige" ? 400 : 10000;
  }
  function zeichne() {
    vorschau.querySelectorAll("img").forEach((i) => URL.revokeObjectURL(i.src));
    vorschau.replaceChildren(...dateien.map((f) => h("figure", {}, f.type.startsWith("image/") && h("img", { src: URL.createObjectURL(f), alt: "" }), h("figcaption", {}, f.name),
      h("button", { type: "button", class: "link", onclick: () => { dateien = dateien.filter((x) => x !== f); zeichne(); } }, "Entfernen"))));
  }
  const zeigeListe = (rows) => liste.replaceChildren(...(rows.length ? [h("h2", { class: "box-head" }, "Schon geschickt"), h("ul", { class: "geschickt" }, rows.map((s) => h("li", {},
    s.files[0]?.mime.startsWith("image/") && h("img", { src: s.files[0].url, alt: "", loading: "lazy" }),
    h("div", {}, h("p", { class: "kicker" }, `${ARTEN[s.kind][0]} · ${zeit(s.created_at)}`), h("p", {}, s.title || (s.text.length > 120 ? s.text.slice(0, 120) + " …" : s.text) || `${s.files.length} Foto(s)`), h("p", { class: "klein" }, STATUS[s.status])))))] : []));
  if (S.ich) api("einsendungen").then(zeigeListe).catch(() => {});
  beschrifte();
  return [h("header", { class: "flagge" }, h("div", {}, h("p", { class: "kicker" }, "Post an die Redaktion"), h("h1", {}, "Mitmachen")), h("p", { class: "note" }, "Annahmeschluss jeweils am 24.")),
    h("div", { class: "mitmachen" }, h("form", { onsubmit: async (e) => {
      e.preventDefault();
      if (!(await gastDialog())) return;
      await mach(btn, err, async () => {
        const f = new FormData();
        f.set("kind", kind); f.set("title", titel.value); f.set("text", text.value);
        for (const d of dateien) f.append("files", await verkleinern(d));
        zeigeListe(await api("einsendung", f));
        titel.value = text.value = ""; dateien = []; zeichne();
        melde("Danke, ist in der Redaktion angekommen!");
      });
    } }, h("p", { class: "label" }, "Was schickt ihr?"), wahl, titelLabel, titel, textLabel, text,
      h("label", { class: "btn hell dateiknopf" }, "Fotos hinzufügen", feld), vorschau, err, btn), liste)];
}
