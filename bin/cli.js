#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const { 
  resize, convert, optimize, watermark, 
  info, thumbnail, rotate, grayscale, blur
} = require('../src/index');

const args = process.argv.slice(2);
const command = args[0];

const HELP = `
imgbatch - Batch Image Processing

COMMANDS
  resize <pattern> <width>x<height>     Resize images
  convert <pattern> <format>            Convert format (jpg, png, webp, avif)
  optimize <pattern>                    Optimize file size
  thumbnail <pattern> <size>            Generate thumbnails
  watermark <pattern> <image>           Add watermark
  rotate <pattern> <degrees>            Rotate images
  grayscale <pattern>                   Convert to grayscale
  blur <pattern> <amount>               Apply blur
  info <file>                           Show image info

OPTIONS
  -o, --output <dir>       Output directory (default: ./output)
  -q, --quality <n>        Quality 1-100 (default: 80)
  -p, --prefix <str>       Output filename prefix
  -s, --suffix <str>       Output filename suffix
  --fit <mode>             Resize fit: cover, contain, fill, inside, outside
  --position <pos>         Position: center, top, bottom, left, right
  --keep                   Keep original files (don't overwrite)
  -h, --help               Show help

EXAMPLES
  imgbatch resize "images/*.jpg" 800x600
  imgbatch convert "photos/*.png" webp -q 85
  imgbatch optimize "uploads/**/*.jpg"
  imgbatch thumbnail "gallery/*.jpg" 200 -o thumbs/
  imgbatch watermark "*.jpg" logo.png --position southeast
  imgbatch rotate "*.jpg" 90

LXGIC Studios | https://lxgicstudios.com
`;

function getOption(flag, short, def = null) {
  const idx = args.indexOf(flag);
  const shortIdx = args.indexOf(short);
  const i = idx !== -1 ? idx : shortIdx;
  return i !== -1 && args[i + 1] ? args[i + 1] : def;
}

function hasFlag(flag, short) {
  return args.includes(flag) || args.includes(short);
}

// Simple glob pattern matching
function globMatch(pattern, filePath) {
  const regexPattern = pattern
    .replace(/\*\*/g, '{{GLOBSTAR}}')
    .replace(/\*/g, '[^/]*')
    .replace(/\?/g, '.')
    .replace(/{{GLOBSTAR}}/g, '.*');
  return new RegExp(`^${regexPattern}$`).test(filePath);
}

function findFiles(pattern) {
  const dir = path.dirname(pattern);
  const baseDir = dir.includes('*') ? '.' : (dir || '.');
  const files = [];

  function walk(currentDir) {
    const entries = fs.readdirSync(currentDir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(currentDir, entry.name);
      if (entry.isDirectory()) {
        if (pattern.includes('**')) {
          walk(fullPath);
        }
      } else if (entry.isFile()) {
        const relPath = fullPath.startsWith('./') ? fullPath.slice(2) : fullPath;
        if (globMatch(pattern, relPath) || globMatch(pattern, fullPath)) {
          files.push(fullPath);
        }
      }
    }
  }

  try {
    walk(baseDir);
  } catch (e) {
    // If pattern is exact file
    if (fs.existsSync(pattern)) {
      files.push(pattern);
    }
  }

  return files;
}

async function main() {
  if (!command || command === '-h' || command === '--help' || command === 'help') {
    console.log(HELP);
    process.exit(0);
  }

  const outputDir = getOption('--output', '-o', './output');
  const quality = parseInt(getOption('--quality', '-q', '80'));
  const prefix = getOption('--prefix', '-p', '');
  const suffix = getOption('--suffix', '-s', '');
  const fit = getOption('--fit', null, 'cover');
  const position = getOption('--position', null, 'center');
  const keep = hasFlag('--keep', null);

  try {
    switch (command) {
      case 'resize': {
        const [, pattern, dimensions] = args;
        if (!pattern || !dimensions) {
          console.error('Usage: imgbatch resize <pattern> <width>x<height>');
          process.exit(1);
        }
        const [width, height] = dimensions.split('x').map(Number);
        const files = findFiles(pattern);
        
        if (files.length === 0) {
          console.error('No files found matching:', pattern);
          process.exit(1);
        }

        if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir, { recursive: true });
        
        console.log(`Resizing ${files.length} images to ${width}x${height}...`);
        for (const file of files) {
          const outName = prefix + path.basename(file, path.extname(file)) + suffix + path.extname(file);
          const outPath = keep ? path.join(outputDir, outName) : file;
          await resize(file, outPath, { width, height, fit });
          console.log(`✓ ${path.basename(file)}`);
        }
        break;
      }

      case 'convert': {
        const [, pattern, format] = args;
        if (!pattern || !format) {
          console.error('Usage: imgbatch convert <pattern> <format>');
          process.exit(1);
        }
        const files = findFiles(pattern);
        
        if (files.length === 0) {
          console.error('No files found matching:', pattern);
          process.exit(1);
        }

        if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir, { recursive: true });
        
        console.log(`Converting ${files.length} images to ${format}...`);
        for (const file of files) {
          const outName = prefix + path.basename(file, path.extname(file)) + suffix + '.' + format;
          const outPath = path.join(outputDir, outName);
          await convert(file, outPath, { format, quality });
          console.log(`✓ ${path.basename(file)} → ${outName}`);
        }
        break;
      }

      case 'optimize': {
        const [, pattern] = args;
        if (!pattern) {
          console.error('Usage: imgbatch optimize <pattern>');
          process.exit(1);
        }
        const files = findFiles(pattern);
        
        if (files.length === 0) {
          console.error('No files found matching:', pattern);
          process.exit(1);
        }

        console.log(`Optimizing ${files.length} images...`);
        let totalSaved = 0;
        for (const file of files) {
          const before = fs.statSync(file).size;
          await optimize(file, file, { quality });
          const after = fs.statSync(file).size;
          const saved = before - after;
          totalSaved += saved;
          console.log(`✓ ${path.basename(file)} (-${(saved / 1024).toFixed(1)}KB)`);
        }
        console.log(`\nTotal saved: ${(totalSaved / 1024).toFixed(1)}KB`);
        break;
      }

      case 'thumbnail': {
        const [, pattern, size] = args;
        if (!pattern || !size) {
          console.error('Usage: imgbatch thumbnail <pattern> <size>');
          process.exit(1);
        }
        const thumbSize = parseInt(size);
        const files = findFiles(pattern);
        
        if (files.length === 0) {
          console.error('No files found matching:', pattern);
          process.exit(1);
        }

        if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir, { recursive: true });
        
        console.log(`Creating ${thumbSize}px thumbnails for ${files.length} images...`);
        for (const file of files) {
          const outName = prefix + path.basename(file, path.extname(file)) + (suffix || '_thumb') + path.extname(file);
          const outPath = path.join(outputDir, outName);
          await thumbnail(file, outPath, { size: thumbSize });
          console.log(`✓ ${path.basename(file)}`);
        }
        break;
      }

      case 'watermark': {
        const [, pattern, wmImage] = args;
        if (!pattern || !wmImage) {
          console.error('Usage: imgbatch watermark <pattern> <watermark-image>');
          process.exit(1);
        }
        const files = findFiles(pattern);
        
        if (files.length === 0) {
          console.error('No files found matching:', pattern);
          process.exit(1);
        }

        if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir, { recursive: true });
        
        console.log(`Adding watermark to ${files.length} images...`);
        for (const file of files) {
          const outName = prefix + path.basename(file, path.extname(file)) + suffix + path.extname(file);
          const outPath = keep ? path.join(outputDir, outName) : file;
          await watermark(file, outPath, { watermark: wmImage, position });
          console.log(`✓ ${path.basename(file)}`);
        }
        break;
      }

      case 'rotate': {
        const [, pattern, degrees] = args;
        if (!pattern || !degrees) {
          console.error('Usage: imgbatch rotate <pattern> <degrees>');
          process.exit(1);
        }
        const files = findFiles(pattern);
        
        if (files.length === 0) {
          console.error('No files found matching:', pattern);
          process.exit(1);
        }

        console.log(`Rotating ${files.length} images by ${degrees}°...`);
        for (const file of files) {
          await rotate(file, file, { angle: parseInt(degrees) });
          console.log(`✓ ${path.basename(file)}`);
        }
        break;
      }

      case 'grayscale': {
        const [, pattern] = args;
        if (!pattern) {
          console.error('Usage: imgbatch grayscale <pattern>');
          process.exit(1);
        }
        const files = findFiles(pattern);
        
        if (files.length === 0) {
          console.error('No files found matching:', pattern);
          process.exit(1);
        }

        if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir, { recursive: true });
        
        console.log(`Converting ${files.length} images to grayscale...`);
        for (const file of files) {
          const outName = prefix + path.basename(file, path.extname(file)) + (suffix || '_gray') + path.extname(file);
          const outPath = path.join(outputDir, outName);
          await grayscale(file, outPath);
          console.log(`✓ ${path.basename(file)}`);
        }
        break;
      }

      case 'blur': {
        const [, pattern, amount] = args;
        if (!pattern || !amount) {
          console.error('Usage: imgbatch blur <pattern> <amount>');
          process.exit(1);
        }
        const files = findFiles(pattern);
        
        if (files.length === 0) {
          console.error('No files found matching:', pattern);
          process.exit(1);
        }

        if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir, { recursive: true });
        
        console.log(`Blurring ${files.length} images...`);
        for (const file of files) {
          const outName = prefix + path.basename(file, path.extname(file)) + (suffix || '_blur') + path.extname(file);
          const outPath = path.join(outputDir, outName);
          await blur(file, outPath, { sigma: parseFloat(amount) });
          console.log(`✓ ${path.basename(file)}`);
        }
        break;
      }

      case 'info': {
        const [, file] = args;
        if (!file) {
          console.error('Usage: imgbatch info <file>');
          process.exit(1);
        }
        const i = await info(file);
        console.log(`File: ${path.basename(file)}`);
        console.log(`Format: ${i.format}`);
        console.log(`Size: ${i.width}x${i.height}`);
        console.log(`Space: ${i.space}`);
        console.log(`Channels: ${i.channels}`);
        console.log(`File size: ${(fs.statSync(file).size / 1024).toFixed(1)}KB`);
        break;
      }

      default:
        console.error(`Unknown command: ${command}`);
        console.log('Run "imgbatch --help" for usage');
        process.exit(1);
    }

    console.log('\n✓ Done');

  } catch (err) {
    console.error(`Error: ${err.message}`);
    process.exit(1);
  }
}

main();
