import { readFileSync } from "node:fs";

// Общие правила идут до стилей секций, чтобы БЭМ-миксы не зависели от специфичности.
const blocks = [
  "page",
  "section",
  "button",
  "header",
  "hero",
  "album",
  "services",
  "about",
  "contacts",
  "footer",
];
const source = (path) =>
  readFileSync(new URL("../blocks/" + path, import.meta.url), "utf8");

export const assets = {
  "/style.css": () =>
    blocks.map((name) => source(`${name}/${name}.css`)).join("\n"),
  "/album.js": () => source("album/album.js"),
};
