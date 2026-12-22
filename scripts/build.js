import { assets } from "./assets.js";
import {
  writeFileSync,
  mkdirSync,
  copyFileSync,
  readdirSync,
  unlinkSync,
} from "node:fs";
import { render, read, root } from "./render.js";
const data = read(),
  html = render(data),
  out = root + "dist/";
const files = [
  ...new Set([
    "f0.ttf",
    "f2.ttf",
    "l0.ttf",
    "l1.ttf",
    "literata.txt",
    "golostext.txt",
    data.about.image,
    ...data.cards.map((c) => c.image),
  ]),
];
mkdirSync(out, { recursive: true });
for (const [url, build] of Object.entries(assets))
  writeFileSync(out + url.slice(1), build());
for (const file of files) copyFileSync(root + "public/" + file, out + file);
for (const name of readdirSync(out))
  if (/^[\w-]+\.(jpg|jpeg|png|webp)$/i.test(name) && !files.includes(name))
    unlinkSync(out + name);
writeFileSync(out + "index.html", html);
console.log("Готово. Сайт находится в dist/");
