export class PhotoError extends Error {}

/**
 * Makes a photo small enough to keep inside the data: at most `max` pixels on
 * its longest side, or a centered square of that size. Returns a data URL.
 */
export async function shrinkPhoto(file, { max = 1600, square = false } = {}) {
  let picture
  try {
    picture = await createImageBitmap(file)
  } catch {
    throw new PhotoError(`“${file.name}” can’t be opened as a photo. Use a JPG, PNG or WebP file.`)
  }

  const { width, height } = picture
  const side = Math.min(width, height)
  const source = square
    ? { x: (width - side) / 2, y: (height - side) / 2, w: side, h: side }
    : { x: 0, y: 0, w: width, h: height }
  const scale = Math.min(1, max / Math.max(source.w, source.h))

  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(source.w * scale))
  canvas.height = Math.max(1, Math.round(source.h * scale))
  const context = canvas.getContext('2d')
  context.imageSmoothingQuality = 'high'
  context.drawImage(picture, source.x, source.y, source.w, source.h, 0, 0, canvas.width, canvas.height)
  picture.close()

  const webp = canvas.toDataURL('image/webp', 0.82)
  if (webp.startsWith('data:image/webp')) return webp
  // Browsers that can't write WebP give back a huge PNG. JPEG has no
  // transparency, so put white behind it.
  context.globalCompositeOperation = 'destination-over'
  context.fillStyle = '#ffffff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  return canvas.toDataURL('image/jpeg', 0.85)
}
