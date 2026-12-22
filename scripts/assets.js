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
  "legal",
];
const source = (path) =>
  readFileSync(new URL("../blocks/" + path, import.meta.url), "utf8");

export const assets = {
  "/style.css": () =>
    blocks.map((name) => source(`${name}/${name}.css`)).join("\n"),
  "/trim.js": () => source("page/trim.js"),
  "/services.js": () => source("services/services.js"),
  "/about.js": () => source("about/about.js"),
  "/header.js": () => source("header/header.js"),
  "/album.js": () => source("album/album.js"),
};
