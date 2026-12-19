import { writeFile } from 'node:fs/promises';
import path from 'node:path';

import sharp from 'sharp';

const publicDirectory = path.resolve('public');
const sourceLogo = path.join(publicDirectory, 'guerrilla-gardens-logo-simple.png');

async function createSquareIcon(size: number) {
  return sharp(sourceLogo)
    .resize(size, size, { fit: 'cover', kernel: sharp.kernel.lanczos3 })
    .png({ compressionLevel: 9 })
    .toBuffer();
}

function createIco(images: { size: number; data: Buffer }[]) {
  const headerSize = 6;
  const directoryEntrySize = 16;
  let imageOffset = headerSize + directoryEntrySize * images.length;
  const header = Buffer.alloc(headerSize);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);

  const entries = images.map(({ size, data }) => {
    const entry = Buffer.alloc(directoryEntrySize);
    entry.writeUInt8(size === 256 ? 0 : size, 0);
    entry.writeUInt8(size === 256 ? 0 : size, 1);
    entry.writeUInt8(0, 2);
    entry.writeUInt8(0, 3);
    entry.writeUInt16LE(1, 4);
    entry.writeUInt16LE(32, 6);
    entry.writeUInt32LE(data.length, 8);
    entry.writeUInt32LE(imageOffset, 12);
    imageOffset += data.length;
    return entry;
  });

  return Buffer.concat([header, ...entries, ...images.map(({ data }) => data)]);
}

async function createMaskableIcon() {
  const safeLogo = await sharp(sourceLogo)
    .resize(320, 320, { fit: 'contain', kernel: sharp.kernel.lanczos3 })
    .png()
    .toBuffer();

  return sharp({
    create: { width: 512, height: 512, channels: 4, background: '#315642' },
  })
    .composite([
      {
        input: Buffer.from(
          '<svg width="360" height="360"><rect width="360" height="360" rx="80" fill="#ffffff"/></svg>',
        ),
        left: 76,
        top: 76,
      },
      { input: safeLogo, left: 96, top: 96 },
    ])
    .png({ compressionLevel: 9 })
    .toBuffer();
}

async function createSocialCard() {
  const logo = await sharp(sourceLogo)
    .resize(350, 350, { fit: 'contain', kernel: sharp.kernel.lanczos3 })
    .png()
    .toBuffer();
  const background = Buffer.from(`
    <svg width="1200" height="630" xmlns="http://www.w3.org/2000/svg">
      <rect width="1200" height="630" fill="#f8faf2"/>
      <circle cx="1100" cy="80" r="210" fill="#e2eedc"/>
      <circle cx="1120" cy="600" r="290" fill="#edf4e8"/>
      <rect x="65" y="115" width="400" height="400" rx="72" fill="#ffffff" stroke="#d5e2cf" stroke-width="3"/>
      <rect x="520" y="142" width="255" height="42" rx="21" fill="#e2eedc"/>
      <text x="648" y="169" text-anchor="middle" font-family="Arial, sans-serif" font-size="19" font-weight="700" letter-spacing="1" fill="#356c49">MADRID · MAPA VECINAL</text>
      <text x="520" y="260" font-family="Arial, sans-serif" font-size="62" font-weight="700" fill="#183e2a">Guerrilla Gardens</text>
      <text x="520" y="322" font-family="Arial, sans-serif" font-size="42" font-weight="600" fill="#5d8e53">Madrid</text>
      <text x="520" y="400" font-family="Arial, sans-serif" font-size="29" fill="#456250">Jardines de guerrilla, urbanos</text>
      <text x="520" y="440" font-family="Arial, sans-serif" font-size="29" fill="#456250">y vecinales en un solo mapa.</text>
      <text x="520" y="510" font-family="Arial, sans-serif" font-size="22" font-weight="700" fill="#315642">madggardens.ginkgosoft.es</text>
    </svg>
  `);

  return sharp(background)
    .composite([{ input: logo, left: 90, top: 140 }])
    .png({ compressionLevel: 9 })
    .toBuffer();
}

const iconSizes = [16, 32, 48, 180, 192, 512];
const icons = await Promise.all(
  iconSizes.map(async (size) => ({ size, data: await createSquareIcon(size) })),
);

await Promise.all([
  ...icons.map(({ size, data }) => {
    const filenames: Record<number, string> = {
      16: 'favicon-16x16.png',
      32: 'favicon-32x32.png',
      48: 'favicon-48x48.png',
      180: 'apple-touch-icon.png',
      192: 'android-chrome-192x192.png',
      512: 'android-chrome-512x512.png',
    };
    return writeFile(path.join(publicDirectory, filenames[size]), data);
  }),
  writeFile(
    path.join(publicDirectory, 'favicon.ico'),
    createIco(icons.filter(({ size }) => size <= 48)),
  ),
  writeFile(path.join(publicDirectory, 'maskable-icon-512x512.png'), await createMaskableIcon()),
  writeFile(path.join(publicDirectory, 'mstile-150x150.png'), await createSquareIcon(150)),
  writeFile(path.join(publicDirectory, 'social-card.png'), await createSocialCard()),
]);

console.log('Brand icons and social card generated in public/.');
