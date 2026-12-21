// Plantilla del acta (acta.html + js/acta_data.js) tal cual la sirve el
// backend, guardada en el celular para la vista previa sin señal. Se
// actualiza cada vez que hay conexión, así el formato es siempre el del panel.
import * as FileSystem from "expo-file-system/legacy";
import { API_BASE } from "@/constants/api";
import { esFirmaATrazos, trazosASvg } from "@/lib/firmaSvg";

const DIR = `${FileSystem.documentDirectory}plantilla_acta/`;
const HTML = `${DIR}acta.html`;
const JS = `${DIR}acta_data.js`;
// Imágenes locales de la plantilla (src="img/..."): se guardan junto a ella.
// La vista previa usa documentDirectory como baseUrl, así que en el HTML
// quedan como "plantilla_acta/img/...".
const IMGS = ["logo-sencia.png"];

async function bajar(url: string, ms = 8000): Promise<string> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) throw new Error(`Error ${res.status}`);
    return await res.text();
  } finally {
    clearTimeout(t);
  }
}

/** Intenta bajar la versión del servidor; si no hay red, usa la guardada. null si nunca se bajó. */
export async function obtenerPlantillaActa(): Promise<{ html: string; js: string; deCache: boolean } | null> {
  try {
    const [html, js] = await Promise.all([bajar(`${API_BASE}/acta.html`), bajar(`${API_BASE}/js/acta_data.js`)]);
    await FileSystem.makeDirectoryAsync(DIR, { intermediates: true }).catch(() => {});
    await Promise.all([
      FileSystem.writeAsStringAsync(HTML, html),
      FileSystem.writeAsStringAsync(JS, js),
    ]);
    // Los logos no bloquean la vista previa: si fallan, sale sin ellos.
    await FileSystem.makeDirectoryAsync(`${DIR}img/`, { intermediates: true }).catch(() => {});
    await Promise.all(IMGS.map((n) =>
      FileSystem.downloadAsync(`${API_BASE}/img/${n}`, `${DIR}img/${n}`).catch(() => {})));
    return { html, js, deCache: false };
  } catch {
    try {
      const [html, js] = await Promise.all([
        FileSystem.readAsStringAsync(HTML),
        FileSystem.readAsStringAsync(JS),
      ]);
      return { html, js, deCache: true };
    } catch {
      return null;
    }
  }
}

/** Para llamar al abrir el formulario: deja la plantilla lista por si luego no hay señal. */
export const precargarPlantillaActa = () => { obtenerPlantillaActa().catch(() => {}); };

/**
 * Las firmas con el dedo se guardan como trazos ("M10,20 L11,22|M…"): al
 * subir se convierten en .svg, pero la vista previa recibía los trazos crudos
 * como src de <img> y no se veían. Aquí se pasan a data URI SVG, en todo el
 * objeto (dueño, personal en sitio, asistente…).
 */
export function firmasATrazosComoImagen<T>(v: T): T {
  if (esFirmaATrazos(v)) {
    const svg = trazosASvg(v);
    return (svg ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}` : v) as T;
  }
  if (Array.isArray(v)) return v.map(firmasATrazosComoImagen) as T;
  if (v && typeof v === "object") {
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, firmasATrazosComoImagen(x)])) as T;
  }
  return v;
}

/**
 * Arma el HTML de la vista previa: la plantilla del backend con los datos
 * del formulario en lugar de pedirlos a la API. Se intercepta el fetch de
 * acta_data.js a /api/registros/<id>/acta y se responde con `datosActa`
 * (misma forma que getActa del backend), así no hace falta tocar la plantilla.
 */
export function armarHtmlVistaPrevia(plantilla: { html: string; js: string }, datosActa: object): string {
  // </script> dentro del JSON cerraría la etiqueta antes de tiempo.
  const json = JSON.stringify(firmasATrazosComoImagen(datosActa)).replace(/</g, "\\u003c");
  const shim = `<script>
(function () {
  // acta.html lee ?id= de la URL; en la vista previa no hay URL.
  var USP = window.URLSearchParams;
  window.URLSearchParams = function (q) { return new USP(q || "?id=vista-previa"); };
  window.URLSearchParams.prototype = USP.prototype;
  var DATOS = ${json};
  var fetchOriginal = window.fetch;
  window.fetch = function (url, opts) {
    var u = String(url);
    if (u.indexOf("api/registros/") !== -1 && /\\/acta(\\?|$)/.test(u)) {
      return Promise.resolve(new Response(JSON.stringify(DATOS), {
        status: 200, headers: { "Content-Type": "application/json" }
      }));
    }
    if (u.indexOf("api/") !== -1) { // HEAD de documentos, etc.: sin servidor
      return Promise.resolve(new Response("", { status: 404 }));
    }
    return fetchOriginal ? fetchOriginal(url, opts) : Promise.reject(new Error("sin fetch"));
  };
})();
</script>`;
  const js = `<script>${plantilla.js.replace(/<\/script/gi, "<\\/script")}</script>`;

  let html = plantilla.html.replace(/(src=["'])img\//g, "$1plantilla_acta/img/");
  // El shim va antes que cualquier otro script de la página.
  html = /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, (m) => `${m}\n${shim}`) : shim + html;
  const etiquetaJs = /<script\s+src=["'][^"']*acta_data\.js["']\s*><\/script>/i;
  html = etiquetaJs.test(html) ? html.replace(etiquetaJs, () => js) : html.replace(/<\/body>/i, () => `${js}</body>`);
  return html;
}
