// Phone photos are often 4-12 MB. Shrink to a JPEG that loads fast and fits the 5 MB bucket limit.
const STEPS: Array<[number, number]> = [
  [1600, 0.82],
  [1280, 0.78],
  [1024, 0.74],
  [800, 0.7],
];
const TARGET = 1_200_000;

export async function shrinkPhoto(file: File): Promise<Blob> {
  if (!/^image\//.test(file.type || '')) throw new Error("That file isn't a photo.");
  const bmp = await loadImage(file);
  try {
    let last: Blob | null = null;
    for (const [edge, quality] of STEPS) {
      const scale = Math.min(1, edge / Math.max(bmp.width, bmp.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(bmp.width * scale));
      canvas.height = Math.max(1, Math.round(bmp.height * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error("This browser can't resize photos.");
      ctx.drawImage(bmp.source, 0, 0, canvas.width, canvas.height);
      last = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
      if (last && last.size <= TARGET) return last;
    }
    if (last) return last;
    throw new Error("That photo couldn't be read.");
  } finally {
    bmp.done();
  }
}

interface Loaded {
  source: CanvasImageSource;
  width: number;
  height: number;
  done(): void;
}

async function loadImage(file: File): Promise<Loaded> {
  // createImageBitmap honours EXIF rotation, so sideways phone photos come out upright.
  if ('createImageBitmap' in window) {
    try {
      const b = await createImageBitmap(file, { imageOrientation: 'from-image' });
      return { source: b, width: b.width, height: b.height, done: () => b.close() };
    } catch {
      /* fall back to <img> (older Safari, HEIC it can't decode this way) */
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("That photo couldn't be read. Try a different one."));
      el.src = url;
    });
    return { source: img, width: img.naturalWidth, height: img.naturalHeight, done: () => URL.revokeObjectURL(url) };
  } catch (e) {
    URL.revokeObjectURL(url);
    throw e;
  }
}
