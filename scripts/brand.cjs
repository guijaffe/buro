// Разовый экспорт. Для обычной сборки используются готовые файлы из public.
const { readFileSync, writeFileSync } = require("node:fs");
const { resolve } = require("node:path");
const { Resvg } = require("@resvg/resvg-js");
const root = resolve(__dirname, "..");
const read = (name) => readFileSync(resolve(root, name), "utf8");
const write = (name, bytes) =>
  writeFileSync(resolve(root, "public", name), bytes);
const {
  colors: { paper, green, red },
} = JSON.parse(read("content.json"));
const mark = read("blocks/wordmark/wordmark.html")
  .split(">\n")
  .slice(1)
  .join(">\n")
  .split("</svg>")[0];
const letter = mark.match(/<path[^>]+>/)[0];
const album = read("blocks/album/album.html");
const star = album
  .match(/<polygon[\s\S]*?\/>/)[0]
  .replace("var(--accent)", red);
const blades = album
  .match(/<svg class="album__scissors"[^>]*>([\s\S]*?)<\/svg>/)[1]
  .replaceAll("currentColor", green)
  .replaceAll("var(--accent)", red);
const trim = decodeURIComponent(
  read("blocks/page/page.css").match(
    /data:image\/svg\+xml,([^"]*480 60[^"]*)"/,
  )[1],
).match(/<svg[^>]*>(.*)<\/svg>/)[1];
const icon = (
  radius,
) => `<svg xmlns="http://www.w3.org/2000/svg" width="192" height="192" viewBox="0 0 192 192">
<rect width="192" height="192" rx="${radius}" fill="${red}"/>
<g fill="${green}" fill-rule="evenodd" transform="translate(28 20)">${letter}</g></svg>`;
function raster(svg, width) {
  return new Resvg(svg, {
    fitTo: { mode: "width", value: width },
    font: {
      fontFiles: [resolve(root, "public/f0.ttf")],
      loadSystemFonts: false,
    },
  })
    .render()
    .asPng();
}
write("favicon.svg", icon(40));
write("favicon.png", raster(icon(40), 32));
write("apple-touch-icon.png", raster(icon(0), 180));
const sizes = [16, 32, 48];
const header = Buffer.alloc(6 + 16 * sizes.length);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(sizes.length, 4);
let offset = header.length;
const images = sizes.map((size, i) => {
  const bytes = raster(icon(40), size),
    base = 6 + i * 16;
  header[base] = header[base + 1] = size;
  header.writeUInt16LE(1, base + 4);
  header.writeUInt16LE(32, base + 6);
  header.writeUInt32LE(bytes.length, base + 8);
  header.writeUInt32LE(offset, base + 12);
  offset += bytes.length;
  return bytes;
});
write("favicon.ico", Buffer.concat([header, ...images]));
const card = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
<rect width="1200" height="630" fill="${green}"/>
<g transform="translate(133 132) scale(1.45)" fill="${paper}" fill-rule="evenodd">${mark}</g>
<g transform="translate(955 43) scale(1.74)">${star}<g transform="translate(50 50) rotate(-32) scale(.71) translate(-45 -27.5)">${blades}</g></g>
<text x="600" y="514" font-family="Golos Text" text-anchor="middle" fill="${paper}" font-size="39" letter-spacing="-.8">Мужская парикмахерская · Всеволожск</text>
<rect y="570" width="1200" height="60" fill="${paper}"/>
${[-120, 360, 840].map((x) => `<g transform="translate(${x} 570)">${trim}</g>`).join("")}
</svg>`;
write("og-image.png", raster(card, 1200));
