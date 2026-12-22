import { readFileSync } from "node:fs";

const escapeHtml = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        char
      ],
  );

function field(data, path) {
  const value = path.split(".").reduce((object, key) => object?.[key], data);
  if (value === undefined) throw Error("Нет поля в шаблоне: " + path);
  return value;
}

// Разбираем только исходный шаблон. Введённый текст никогда не становится шаблоном.
const token =
  /{{> ([a-z-]+)}}|{{#(if|each) ([\w.]+)}}([\s\S]*?){{\/\2}}|{{([\w.]+)}}/g;

export function template(source, data) {
  return source.replace(token, (_, block, op, path, body, key) => {
    if (block) {
      const file = new URL(`../blocks/${block}/${block}.html`, import.meta.url);
      return template(readFileSync(file, "utf8").trim(), data);
    }
    if (op === "each")
      return field(data, path)
        .map((item) => template(body, item))
        .join("");
    if (op === "if") return field(data, path) ? template(body, data) : "";
    const value = field(data, key);
    if (key === "albumData")
      return JSON.stringify(value).replaceAll("<", "\\u003c");
    return escapeHtml(value);
  });
}
