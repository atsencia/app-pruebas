// Firma a mano del SignaturePad → archivo SVG para subir.
// El pad guarda los trazos como paths SVG ("M10,20 L11,22 …") separados por
// "|", en coordenadas del pad (en la tablet mide más de 1000 px de ancho).
// El viewBox se calcula con los trazos, así la firma sale completa y
// centrada sin importar el tamaño del pad.

/** true si el valor es una firma a mano (paths), no una imagen ni una URL. */
export function esFirmaATrazos(v: unknown): v is string {
  if (typeof v !== "string" || !v) return false;
  if (/^(data:|https?:|file:|content:|<)/.test(v)) return false;
  return /^\s*M\s*-?[\d.]+[ ,]+-?[\d.]+/.test(v);
}

export function trazosASvg(valor: string): string | null {
  const paths = valor.split("|").map((p) => p.trim()).filter(Boolean);
  const nums = paths.join(" ").match(/-?\d+(?:\.\d+)?/g)?.map(Number) ?? [];
  if (paths.length === 0 || nums.length < 2) return null;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (let i = 0; i + 1 < nums.length; i += 2) {
    const x = nums[i], y = nums[i + 1];
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  const ancho = Math.max(maxX - minX, 1);
  const alto = Math.max(maxY - minY, 1);
  const margen = Math.max(ancho, alto) * 0.05 + 4;
  const trazo = Math.max(2.5, Math.max(ancho, alto) / 250);
  const vb = [minX - margen, minY - margen, ancho + 2 * margen, alto + 2 * margen].map((n) => +n.toFixed(1));
  // Ancho/alto en px (proporcional) para que <img> lo muestre con buen tamaño.
  const w = 600;
  const h = Math.round((w * vb[3]) / vb[2]);
  const cuerpo = paths
    .map((d) => `<path d="${d.replace(/[^MLml\d\s.,-]/g, "")}"/>`)
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${vb.join(" ")}">`
    + `<g fill="none" stroke="#000" stroke-width="${trazo.toFixed(1)}" stroke-linecap="round" stroke-linejoin="round">${cuerpo}</g></svg>`;
}
