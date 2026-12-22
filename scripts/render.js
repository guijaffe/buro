import { template } from "./template.js";
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
export const root = fileURLToPath(new URL("../", import.meta.url));
export const read = () =>
  JSON.parse(readFileSync(root + "content.json", "utf8"));
function social(data, base, path = "") {
  const title = path ? "Запись · " + data.home.pageTitle : data.home.pageTitle;
  const description = data.home.intro.replace(/\s+/g, " ").trim();
  if (!base) return { title, description, url: "", image: "og-image.png" };
  const site = new URL(base);
  if (
    !["http:", "https:"].includes(site.protocol) ||
    site.username ||
    site.password ||
    site.search ||
    site.hash
  )
    throw Error("SITE_URL должен содержать адрес сайта без параметров.");
  if (!site.pathname.endsWith("/")) site.pathname += "/";
  return {
    title,
    description,
    url: new URL(path, site).href,
    image: new URL("og-image.png", site).href,
  };
}

export function renderBooking(data, base, path) {
  return template(readFileSync(root + "booking/index.html", "utf8"), {
    brand: data.home.first + " " + data.home.second,
    social: social(data, base, path),
  });
}

export function render(data, local = true, base = process.env.SITE_URL) {
  const { home, cards, catalog, services, about, opening, colors } = data;
  if (!cards.length || !services.length)
    throw Error("Нужны хотя бы одна фотография и одна услуга.");
  for (const item of about.image ? [...cards, about] : cards) {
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
  const bookingUrl = opening.booking || (local ? "/book" : "");
  const useMark =
    (home.first + " " + home.second).trim().toLowerCase() === "бюро стрижек";
  return template(readFileSync(root + "index.html", "utf8"), {
    ...data,
    social: social(data, base),
    nextCity:
      home.city.trim().toLowerCase() === "санкт-петербург"
        ? ""
        : "Санкт-Петербург",
    showStudio: !about.image,
    useMark,
    textMark: !useMark,
    canBook: Boolean(bookingUrl),
    bookingUrl: bookingUrl || "#services",
    home: bookingUrl ? home : { ...home, button: "Услуги и цены" },
    services: services.map((s, i) => ({
      ...s,
      duration: s.duration ?? "60",
      url: opening.booking || (local ? "/book?service=" + i : ""),
    })),
    brand: home.first + " " + home.second,
    phoneNumber: opening.phone.replace(/[^+0-9]/g, ""),
    albumData: { cards, catalog },
  });
}

export function renderLegal(data, local = true) {
  const profile = JSON.parse(
    readFileSync(root + "blocks/legal/profile.json", "utf8"),
  );
  const values = { ...profile, ...data.opening };
  const labels = {
    owner: "Владелец сайта и исполнитель",
    inn: "ИНН",
    ogrnip: "ОГРНИП",
    authority: "Регистрирующий орган",
    registeredAddress: "Адрес для обращений",
    address: "Место оказания услуг",
    hours: "Режим работы",
    phone: "Телефон",
    email: "Электронная почта",
  };
  const details = Object.entries(labels)
    .filter(([key]) => values[key]?.trim())
    .map(([key, label]) => ({ label, value: values[key] }));
  return template(readFileSync(root + "blocks/legal/legal.html", "utf8"), {
    brand: data.home.first + " " + data.home.second,
    colors: data.colors,
    details,
    local,
    showcase: !local,
  });
}
