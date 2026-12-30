import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { crc32, deflateSync } from 'node:zlib';

// 產生 public/ 裡的圖示（PNG 和 favicon.svg）。圖是用幾何形狀算出來的，不依賴任何繪圖工具：
//   npx tsx scripts/make-icons.ts
// 產出的檔案進 git；改了圖形才需要重跑。
//
// 圖：藍底、白色對話框、框裡兩條線。內容都在中央 80% 的安全區裡，所以同一張圖也能當 maskable 圖示。

const BG = [0x2f, 0x4c, 0x9c] as const;
const FG = [0xff, 0xff, 0xff] as const;

// 以 512×512 為基準的幾何。
const BUBBLE = { x0: 112, y0: 128, x1: 400, y1: 336, r: 44 };
const TAIL: [number, number][] = [
  [176, 330],
  [236, 330],
  [168, 404],
];
const BARS = [
  { x0: 160, y0: 196, x1: 352, y1: 220, r: 12 },
  { x0: 160, y0: 248, x1: 304, y1: 272, r: 12 },
];

function inRoundRect(x: number, y: number, b: { x0: number; y0: number; x1: number; y1: number; r: number }): boolean {
  if (x < b.x0 || x > b.x1 || y < b.y0 || y > b.y1) return false;
  const cx = Math.min(Math.max(x, b.x0 + b.r), b.x1 - b.r);
  const cy = Math.min(Math.max(y, b.y0 + b.r), b.y1 - b.r);
  return (x - cx) ** 2 + (y - cy) ** 2 <= b.r ** 2;
}

function inTriangle(x: number, y: number, t: [number, number][]): boolean {
  const [a, b, c] = t as [[number, number], [number, number], [number, number]];
  const sign = (p: [number, number], q: [number, number]) => (x - q[0]) * (p[1] - q[1]) - (p[0] - q[0]) * (y - q[1]);
  const d1 = sign(a, b);
  const d2 = sign(b, c);
  const d3 = sign(c, a);
  const neg = d1 < 0 || d2 < 0 || d3 < 0;
  const pos = d1 > 0 || d2 > 0 || d3 > 0;
  return !(neg && pos);
}

/** 這一點是什麼顏色（座標在 512 的基準上）。 */
function colorAt(x: number, y: number): readonly [number, number, number] {
  if (BARS.some((bar) => inRoundRect(x, y, bar))) return BG;
  if (inRoundRect(x, y, BUBBLE) || inTriangle(x, y, TAIL)) return FG;
  return BG;
}

function png(size: number): Buffer {
  const SS = 4; // 每個像素取 4×4 個樣本，邊緣才平滑
  const scale = 512 / size;
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let py = 0; py < size; py++) {
    const row = py * (size * 4 + 1);
    raw[row] = 0; // 這一列不做濾波
    for (let px = 0; px < size; px++) {
      let r = 0;
      let g = 0;
      let b = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const c = colorAt((px + (sx + 0.5) / SS) * scale, (py + (sy + 0.5) / SS) * scale);
          r += c[0];
          g += c[1];
          b += c[2];
        }
      }
      const o = row + 1 + px * 4;
      raw[o] = Math.round(r / (SS * SS));
      raw[o + 1] = Math.round(g / (SS * SS));
      raw[o + 2] = Math.round(b / (SS * SS));
      raw[o + 3] = 255;
    }
  }

  const chunk = (type: string, data: Buffer): Buffer => {
    const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
    const out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE(crc32(body), body.length + 4);
    return out;
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header[8] = 8; // 每個色版 8 位元
  header[9] = 6; // RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function svg(): string {
  const hex = (c: readonly number[]) => `#${c.map((n) => n.toString(16).padStart(2, '0')).join('')}`;
  const rect = (b: { x0: number; y0: number; x1: number; y1: number; r: number }, fill: string) =>
    `<rect x="${b.x0}" y="${b.y0}" width="${b.x1 - b.x0}" height="${b.y1 - b.y0}" rx="${b.r}" fill="${fill}"/>`;
  return [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">',
    `<rect width="512" height="512" rx="96" fill="${hex(BG)}"/>`,
    rect(BUBBLE, hex(FG)),
    `<polygon points="${TAIL.map((p) => p.join(',')).join(' ')}" fill="${hex(FG)}"/>`,
    ...BARS.map((bar) => rect(bar, hex(BG))),
    '</svg>',
    '',
  ].join('\n');
}

const outDir = resolve('public');
mkdirSync(outDir, { recursive: true });
const files: [string, Buffer | string][] = [
  ['favicon.svg', svg()],
  ['apple-touch-icon.png', png(180)],
  ['pwa-192.png', png(192)],
  ['pwa-512.png', png(512)],
  ['pwa-maskable-512.png', png(512)],
];
for (const [name, data] of files) {
  writeFileSync(join(outDir, name), data);
  console.log(`${name}  ${typeof data === 'string' ? data.length : data.length} bytes`);
}
