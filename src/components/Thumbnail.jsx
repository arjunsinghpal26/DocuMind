import { useEffect, useState } from 'react';
import { getFile } from '../lib/db.js';
import { openPdf } from '../lib/pdf.js';

const cache = new Map(); // document id -> promise of an image address
let queue = Promise.resolve(); // draw one at a time, so a large library stays smooth

async function draw(docId) {
  const file = await getFile(docId);
  if (!file) return null;
  const task = await openPdf(file);
  try {
    const page = await (await task.promise).getPage(1);
    const viewport = page.getViewport({ scale: 480 / page.getViewport({ scale: 1 }).width });
    const canvas = document.createElement('canvas');
    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);
    await page.render({ canvas, viewport }).promise;
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', 0.85));
    return blob && URL.createObjectURL(blob);
  } finally {
    task.destroy();
  }
}

function load(docId) {
  if (!cache.has(docId)) {
    const image = queue.then(() => draw(docId)).catch(() => null);
    queue = image;
    cache.set(docId, image);
  }
  return cache.get(docId);
}

/** The real first page of a PDF. */
export default function Thumbnail({ docId, className = '' }) {
  const [src, setSrc] = useState(null);
  useEffect(() => {
    let current = true;
    load(docId).then((url) => current && setSrc(url));
    return () => {
      current = false;
    };
  }, [docId]);
  return (
    <span className={`block overflow-hidden bg-white ${className}`}>
      {src && <img src={src} alt="" className="block w-full animate-enter" />}
    </span>
  );
}
