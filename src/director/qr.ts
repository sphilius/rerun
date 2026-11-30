import qrcode from 'qrcode-generator';

/**
 * QR codes for share links (R6.7), drawn in the browser by qrcode-generator
 * (MIT, Kazuhiko Arase). Error correction M, the smallest version that fits.
 */
export function qrMatrix(text: string): boolean[][] {
  const qr = qrcode(0, 'M');
  qr.addData(text, 'Byte');
  qr.make();
  const n = qr.getModuleCount();
  return Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => qr.isDark(r, c)));
}

/** The QR code as an SVG of black squares on white with a four-module quiet zone, scaling to its box. */
export function qrSvg(text: string): string {
  const m = qrMatrix(text);
  const n = m.length + 8;
  let path = '';
  m.forEach((row, r) => row.forEach((dark, c) => (path += dark ? `M${c + 4} ${r + 4}h1v1h-1z` : '')));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges" role="img" aria-label="QR code of the share link"><rect width="${n}" height="${n}" fill="#fff"/><path d="${path}" fill="#000"/></svg>`;
}
