// Copies the self-hosted Bai Jamjuree (brand font) and JetBrains Mono woff2 files (both OFL) into public/assets/fonts.
import { mkdirSync, copyFileSync, existsSync } from "node:fs";
const src = "node_modules/@fontsource/bai-jamjuree/files";
const out = "public/assets/fonts";
mkdirSync(out, { recursive: true });
for (const w of ["400", "600", "700"]) for (const sub of ["latin", "latin-ext"]) {
  const f = `bai-jamjuree-${sub}-${w}-normal.woff2`;
  if (existsSync(`${src}/${f}`)) copyFileSync(`${src}/${f}`, `${out}/${f}`);
  else console.warn("missing font file:", f);
}
for (const w of ["400", "700"]) {
  const f = `jetbrains-mono-latin-${w}-normal.woff2`;
  const from = `node_modules/@fontsource/jetbrains-mono/files/${f}`;
  if (existsSync(from)) copyFileSync(from, `${out}/${f}`);
  else console.warn("missing font file:", f);
}
console.log("fonts copied");
