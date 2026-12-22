import { template } from "./template.js";
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
export const root = fileURLToPath(new URL("../", import.meta.url));
export const read = () =>
  JSON.parse(readFileSync(root + "content.json", "utf8"));
export function render(data) {
  const { home, cards, catalog, services, about, opening, colors } = data;
  if (!cards.length || !services.length)
    throw Error("Нужны хотя бы одна фотография и одна услуга.");
  for (const item of [...cards, about]) {
    if (
      !/^[a-zA-Z0-9_-]+\.(jpg|jpeg|webp|png)$/i.test(item.image) ||
      !existsSync(root + "public/" + item.image)
    )
      throw Error("Выберите фотографию из проекта.");
  }
  if (
    !["paper", "ink", "red", "green"].every((key) =>
      /^#[0-9a-f]{6}$/i.test(colors[key]),
    )
  )
    throw Error("Проверьте цвета.");
  if (opening.booking && !/^https?:\/\//i.test(opening.booking))
    throw Error("Ссылка на запись должна начинаться с https://");
  return template(readFileSync(root + "index.html", "utf8"), {
    ...data,
    brand: home.first + " " + home.second,
    phoneNumber: opening.phone.replace(/[^+0-9]/g, ""),
    albumData: { cards, catalog },
  });
}
