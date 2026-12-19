const ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp']
const ALLOWED_EXTENSIONS = /\.(jpe?g|png|webp)$/i
const MAX_SOURCE_BYTES = 5 * 1024 * 1024
const TARGET_SIZE = 400
const MAX_DATA_URL_LENGTH = 340_000

function loadImageFromFile(file) {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file)
    const image = new Image()
    image.onload = () => {
      URL.revokeObjectURL(objectUrl)
      resolve(image)
    }
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl)
      reject(new Error('This file could not be read as an image. Choose another photo.'))
    }
    image.src = objectUrl
  })
}

export async function prepareProfilePhoto(file) {
  if (!file) {
    throw new Error('Select an image file to upload.')
  }
  const hasAllowedType = ALLOWED_TYPES.includes(file.type)
  const hasAllowedExtension = !file.type && ALLOWED_EXTENSIONS.test(file.name ?? '')
  if (!hasAllowedType && !hasAllowedExtension) {
    throw new Error('Choose a JPEG, PNG, or WebP image.')
  }
  if (file.size > MAX_SOURCE_BYTES) {
    throw new Error('Choose an image smaller than 5 MB.')
  }

  const image = await loadImageFromFile(file)
  const sourceWidth = image.naturalWidth || image.width
  const sourceHeight = image.naturalHeight || image.height
  if (!sourceWidth || !sourceHeight) {
    throw new Error('This image appears to be empty. Choose another photo.')
  }

  const canvas = document.createElement('canvas')
  canvas.width = TARGET_SIZE
  canvas.height = TARGET_SIZE
  const context = canvas.getContext('2d')
  if (!context) {
    throw new Error('Image processing is not available in this browser.')
  }

  // Fill with warm cream so transparent PNGs look cohesive.
  context.fillStyle = '#F6F4D2'
  context.fillRect(0, 0, TARGET_SIZE, TARGET_SIZE)

  // Center-crop to a square.
  const cropSize = Math.min(sourceWidth, sourceHeight)
  const sourceX = (sourceWidth - cropSize) / 2
  const sourceY = (sourceHeight - cropSize) / 2
  context.drawImage(
    image,
    sourceX,
    sourceY,
    cropSize,
    cropSize,
    0,
    0,
    TARGET_SIZE,
    TARGET_SIZE,
  )

  for (const quality of [0.85, 0.72, 0.58]) {
    const dataUrl = canvas.toDataURL('image/jpeg', quality)
    if (dataUrl.length <= MAX_DATA_URL_LENGTH) {
      return dataUrl
    }
  }

  throw new Error('Could not compress this photo enough. Try a simpler or smaller image.')
}
