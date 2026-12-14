import { writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const dir = join(process.cwd(), "test-images");
mkdirSync(dir, { recursive: true });

function makeGif(frames, colors) {
  const chunks = [];
  chunks.push(Buffer.from("GIF89a"));
  chunks.push(Buffer.from([0x10, 0x00, 0x10, 0x00, 0x91, 0x00, 0x00]));
  for (const c of colors) {
    chunks.push(Buffer.from(c));
  }
  chunks.push(Buffer.from([0x21, 0xff, 0x0b, ...Buffer.from("NETSCAPE2.0"), 0x03, 0x01, 0x00, 0x00, 0x00]));
  for (let f = 0; f < frames; f++) {
    chunks.push(Buffer.from([0x21, 0xf9, 0x04, 0x04, 0x10, 0x00, 0x00, 0x00]));
    chunks.push(Buffer.from([0x2c, 0, 0, 0, 0, 0x10, 0, 0x10, 0, 0]));
    chunks.push(Buffer.from([0x02, f === 0 ? 0x44 : 0x54, 0x01, 0x00]));
  }
  chunks.push(Buffer.from([0x3b]));
  return Buffer.concat(chunks);
}

writeFileSync(join(dir, "anim_sample.gif"), makeGif(6, [
  [0xff, 0x00, 0x00],
  [0x00, 0xff, 0x00],
  [0x00, 0x00, 0xff],
  [0xff, 0xff, 0x00],
]));

const svg = Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6366f1"/><stop offset="1" stop-color="#ec4899"/></linearGradient></defs><rect width="160" height="160" rx="24" fill="url(#g)"/><circle cx="80" cy="80" r="40" fill="#fff" opacity="0.85"/></svg>`
);
writeFileSync(join(dir, "vector_sample.svg"), svg);

const pngBuf = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAYAAACNMs+9AAAAFElEQVR42mNk+M9Qz0AEYBxVSF+FAP0CB/0YhM5jAAAAAElFTkSuQmCC",
  "base64"
);
writeFileSync(join(dir, "static_sample.png"), pngBuf);

console.log("test images written to", dir);
