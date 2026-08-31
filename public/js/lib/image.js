/**
 * Client-side image handling.
 *
 * Photos are compressed in the browser before they ever hit the network.
 * On Liberian mobile data a 4MB phone photo is a real cost to the user, and
 * uploads over a weak signal fail often — shrinking first fixes both.
 */

/**
 * Downscale and re-encode an image file.
 * @param {File|Blob} file
 * @param {{maxDim?: number, quality?: number, mime?: string}} [opts]
 * @returns {Promise<{blob: Blob, dataUrl: string, width: number, height: number}>}
 */
export async function compressImage(file, opts = {}) {
  const { maxDim = 1280, quality = 0.72, mime = 'image/jpeg' } = opts
  const bitmap = await loadBitmap(file)

  const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height))
  const width = Math.round(bitmap.width * scale)
  const height = Math.round(bitmap.height * scale)

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  ctx.drawImage(bitmap, 0, 0, width, height)
  bitmap.close?.()

  const blob = await new Promise((resolve) => canvas.toBlob(resolve, mime, quality))
  const dataUrl = canvas.toDataURL(mime, quality)
  return { blob: blob || file, dataUrl, width, height }
}

/** Small square version, for chat thumbnails and avatars. */
export function thumbnail(file) {
  return compressImage(file, { maxDim: 320, quality: 0.62 })
}

async function loadBitmap(file) {
  if ('createImageBitmap' in window) {
    try {
      return await createImageBitmap(file)
    } catch {
      /* fall through to the <img> path */
    }
  }
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.decoding = 'async'
    await new Promise((resolve, reject) => {
      img.onload = resolve
      img.onerror = () => reject(new Error('Could not read that image'))
      img.src = url
    })
    return img
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 0)
  }
}

/** Opens the camera/gallery picker and returns the chosen files. */
export function pickImages({ multiple = false, capture = null } = {}) {
  return new Promise((resolve) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = 'image/*'
    input.multiple = multiple
    if (capture) input.capture = capture
    input.style.display = 'none'
    input.addEventListener('change', () => {
      resolve(Array.from(input.files || []))
      input.remove()
    })
    // Safari needs the input in the document for the picker to open.
    document.body.append(input)
    input.click()
  })
}

export function bytes(n) {
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`
  return `${(n / 1024 / 1024).toFixed(1)} MB`
}
