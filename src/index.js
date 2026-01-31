const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

/**
 * Resize an image
 */
async function resize(input, output, options = {}) {
  const { width, height, fit = 'cover' } = options;
  
  await sharp(input)
    .resize(width, height, { fit })
    .toFile(output);
  
  return output;
}

/**
 * Convert image format
 */
async function convert(input, output, options = {}) {
  const { format, quality = 80 } = options;
  
  let pipeline = sharp(input);
  
  switch (format.toLowerCase()) {
    case 'jpg':
    case 'jpeg':
      pipeline = pipeline.jpeg({ quality });
      break;
    case 'png':
      pipeline = pipeline.png({ quality });
      break;
    case 'webp':
      pipeline = pipeline.webp({ quality });
      break;
    case 'avif':
      pipeline = pipeline.avif({ quality });
      break;
    case 'gif':
      pipeline = pipeline.gif();
      break;
    case 'tiff':
      pipeline = pipeline.tiff({ quality });
      break;
    default:
      throw new Error(`Unsupported format: ${format}`);
  }
  
  await pipeline.toFile(output);
  return output;
}

/**
 * Optimize image (reduce file size)
 */
async function optimize(input, output, options = {}) {
  const { quality = 80 } = options;
  const meta = await sharp(input).metadata();
  
  let pipeline = sharp(input);
  
  switch (meta.format) {
    case 'jpeg':
      pipeline = pipeline.jpeg({ quality, mozjpeg: true });
      break;
    case 'png':
      pipeline = pipeline.png({ quality, compressionLevel: 9 });
      break;
    case 'webp':
      pipeline = pipeline.webp({ quality });
      break;
    default:
      pipeline = pipeline.jpeg({ quality, mozjpeg: true });
  }
  
  const buffer = await pipeline.toBuffer();
  fs.writeFileSync(output, buffer);
  return output;
}

/**
 * Generate thumbnail
 */
async function thumbnail(input, output, options = {}) {
  const { size = 200 } = options;
  
  await sharp(input)
    .resize(size, size, { fit: 'cover', position: 'center' })
    .toFile(output);
  
  return output;
}

/**
 * Add watermark
 */
async function watermark(input, output, options = {}) {
  const { watermark: wmPath, position = 'southeast', opacity = 0.5 } = options;
  
  const inputMeta = await sharp(input).metadata();
  
  // Resize watermark to max 20% of image size
  const maxWmSize = Math.min(inputMeta.width, inputMeta.height) * 0.2;
  const wmBuffer = await sharp(wmPath)
    .resize(Math.round(maxWmSize), Math.round(maxWmSize), { fit: 'inside' })
    .ensureAlpha(opacity)
    .toBuffer();
  
  // Map position string to gravity
  const gravityMap = {
    'center': 'center',
    'north': 'north',
    'south': 'south',
    'east': 'east',
    'west': 'west',
    'northeast': 'northeast',
    'northwest': 'northwest',
    'southeast': 'southeast',
    'southwest': 'southwest'
  };
  
  await sharp(input)
    .composite([{
      input: wmBuffer,
      gravity: gravityMap[position] || 'southeast'
    }])
    .toFile(output);
  
  return output;
}

/**
 * Get image info
 */
async function info(input) {
  return sharp(input).metadata();
}

/**
 * Rotate image
 */
async function rotate(input, output, options = {}) {
  const { angle = 90 } = options;
  
  const buffer = await sharp(input)
    .rotate(angle)
    .toBuffer();
  
  fs.writeFileSync(output, buffer);
  return output;
}

/**
 * Convert to grayscale
 */
async function grayscale(input, output) {
  await sharp(input)
    .grayscale()
    .toFile(output);
  
  return output;
}

/**
 * Apply blur
 */
async function blur(input, output, options = {}) {
  const { sigma = 5 } = options;
  
  await sharp(input)
    .blur(sigma)
    .toFile(output);
  
  return output;
}

/**
 * Crop image
 */
async function crop(input, output, options = {}) {
  const { left = 0, top = 0, width, height } = options;
  
  await sharp(input)
    .extract({ left, top, width, height })
    .toFile(output);
  
  return output;
}

/**
 * Flip image
 */
async function flip(input, output, options = {}) {
  const { horizontal = false } = options;
  
  let pipeline = sharp(input);
  
  if (horizontal) {
    pipeline = pipeline.flop();
  } else {
    pipeline = pipeline.flip();
  }
  
  await pipeline.toFile(output);
  return output;
}

module.exports = {
  resize,
  convert,
  optimize,
  thumbnail,
  watermark,
  info,
  rotate,
  grayscale,
  blur,
  crop,
  flip
};
