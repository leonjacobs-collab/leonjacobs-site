export interface Photo {
  id: string;
  /** JPEG as a data URL */
  src: string;
  alt: string;
}

// Vercel refuses requests over 4.5 MB, and three of these fit well inside it
const MAX_CHARS = 1_250_000;

/** Shrink a picture to a JPEG for the web. Redrawing it also drops the location phones store in photos. */
export async function toPhoto(file: File): Promise<Photo> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    for (const [edge, quality] of [[2000, 0.82], [1800, 0.74], [1500, 0.7], [1200, 0.6]]) {
      const scale = Math.min(1, edge / Math.max(img.naturalWidth, img.naturalHeight));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.naturalWidth * scale);
      canvas.height = Math.round(img.naturalHeight * scale);
      const ctx = canvas.getContext("2d")!;
      ctx.fillStyle = "#fff"; // JPEG has no transparency
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const src = canvas.toDataURL("image/jpeg", quality);
      if (src.length <= MAX_CHARS) return { id: crypto.randomUUID(), src, alt: "" };
    }
  } finally {
    URL.revokeObjectURL(url);
  }
  throw new Error("too big");
}
