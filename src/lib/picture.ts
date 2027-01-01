/** A picture the listener chose, cropped to the middle and shrunk so it fits in the library backup. */
export async function pictureData(file: File, [w, h]: [number, number]): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const k = Math.max(w / img.naturalWidth, h / img.naturalHeight);
    canvas.getContext('2d')!.drawImage(img, (w - img.naturalWidth * k) / 2, (h - img.naturalHeight * k) / 2, img.naturalWidth * k, img.naturalHeight * k);
    return canvas.toDataURL('image/jpeg', 0.72);
  } finally {
    URL.revokeObjectURL(url);
  }
}
