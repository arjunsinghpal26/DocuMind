// The "legacy" build supports older phones and browsers.
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

const ASSETS = `https://cdn.jsdelivr.net/npm/pdfjs-dist@${pdfjs.version}`;

export const TextLayer = pdfjs.TextLayer;

/** Start opening a PDF from a File or Blob. Use `.promise` for the document. */
export async function openPdf(blob) {
  return pdfjs.getDocument({
    data: await blob.arrayBuffer(),
    cMapUrl: `${ASSETS}/cmaps/`,
    cMapPacked: true,
    standardFontDataUrl: `${ASSETS}/standard_fonts/`,
    wasmUrl: `${ASSETS}/wasm/`,
  });
}
