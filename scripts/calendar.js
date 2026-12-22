import {
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
  renameSync,
} from "node:fs";
import { randomUUID } from "node:crypto";
import { root } from "./render.js";
const dir = root + ".schedule/",
  file = dir + "demo.json";
const requireThat = (ok, message) => {
  if (!ok) throw Error(message);
};
const validMinutes = (n) =>
  Number.isInteger(n) && n >= 0 && n <= 1440 && n % 15 === 0;
export function validateServices(list) {
  for (const s of list)
    requireThat(
      s.name.trim() &&
        s.price.trim() &&
        validMinutes(+s.duration) &&
        +s.duration >= 15 &&
        +s.duration <= 720,
      "Укажите название, цену и длительность от 15 до 720 минут с шагом 15.",
    );
}
function save(state) {
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  writeFileSync(file + ".tmp", JSON.stringify(state), { mode: 0o600 });
  renameSync(file + ".tmp", file);
}
function contacts(input, action) {
  if (action === "book") {
    requireThat(
      !("name" in input || "phone" in input),
      "В превью контакты не принимаются. Обновите страницу.",
    );
    return { name: "Тест", phone: "+70000000000" };
  }
  const name = String(input.name || "").trim(),
    phone = String(input.phone || "").trim();
  requireThat(name.length > 0 && name.length <= 80, "Укажите имя.");
  requireThat(
    !phone ||
      (/^[+0-9 ()-]{7,30}$/.test(phone) &&
        /^[0-9]{10,15}$/.test(phone.replace(/\D/g, ""))),
    "Проверьте номер телефона.",
  );
  return { name, phone };
}
function visitLength(input, fallback) {
  const n = Number(input.duration ?? fallback);
  requireThat(
    Number.isInteger(n) && n >= 5 && n <= 720,
    "Укажите длительность от 5 до 720 минут.",
  );
  return n;
}
function rateKey(v) {
  let number = v.phone.replace(/\D/g, "");
  if (number.length === 10) number = "7" + number;
  if (number.length === 11) number = number.replace(/^8/, "7");
  return number
    ? JSON.stringify([number, v.service.trim().toLowerCase()])
    : null;
}
function setPrice(v, input, rates) {
  const key = rateKey(v);
  v.listPrice ??= v.price;
  const amount = String(input.amount ?? "").trim();
  requireThat(
    !amount || /^\d{1,6}$/.test(amount),
    "Введите целое число от 0 до 999 999 ₽.",
  );
  requireThat(
    !input.remember || key,
    "Чтобы запомнить цену, укажите телефон клиента.",
  );
  if (input.forget && key) delete rates[key];
  if (amount) {
    v.price =
      Number(amount).toLocaleString("ru-RU").replaceAll("\u00a0", " ") + " ₽";
    if (input.remember) rates[key] = v.price;
  } else {
    requireThat(!input.remember, "Укажите цену, которую нужно запомнить.");
    v.price = input.useList ? v.listPrice : (rates[key] ?? v.listPrice);
  }
}
// Один локальный процесс. Между проверкой занятости и заменой файла нет await.
export function calendar(input, data, bot) {
  const now = new Date(Date.now() + 10800000);
  const today = now.toISOString().slice(0, 10);
  const days = Array.from({ length: 90 }, (_, i) =>
    new Date(+now + i * 86400000).toISOString().slice(0, 10),
  );
  const services = data.services.map(({ name, price, duration }) => ({
    name,
    price,
    duration: +duration,
  }));
  if (!existsSync(file)) save({ hours: {}, visits: [], manualDays: true });
  const state = JSON.parse(readFileSync(file, "utf8"));
  // При переходе со старого демо убираем открытые смены, сохраняя все визиты.
  if (!state.manualDays) {
    state.hours = {};
    state.manualDays = true;
    save(state);
  }
  const { hours, visits } = state;
  const rates = (state.rates ??= {});
  const { action, date = today, start, end, id } = input;
  requireThat(days.includes(date), "Выберите дату в ближайшие 90 дней.");
  const day = (d) => visits.filter((v) => v.date === d);
  const free = (d, a, b, skip) =>
    hours[d] &&
    a >= hours[d][0] &&
    b <= hours[d][1] &&
    (d !== today || a > now.getUTCHours() * 60 + now.getUTCMinutes()) &&
    !day(d).some((v) => v.id !== skip && v.start < b && v.end > a);
  if (action === "journal")
    return {
      telegram: bot?.status() ?? null,
      pending: visits.filter((v) => v.delivery && v.delivery === bot?.key())
        .length,
      days,
      date,
      hours,
      services,
      visits: day(date)
        .map((v) => (v.pause ? v : { ...v, savedRate: rates[rateKey(v)] }))
        .sort((a, b) => a.start - b.start),
      counts: days.map((d) => day(d).filter((v) => !v.pause).length),
    };
  const s = services[input.index ?? 0];
  if (action === "slots") {
    const slots = {};
    for (const d of days)
      if (hours[d]) {
        const times = [];
        for (let a = hours[d][0]; a < hours[d][1]; a += 15)
          if (free(d, a, a + (s || services[0]).duration)) times.push(a);
        if (times.length) slots[d] = times;
      }
    return {
      slots,
      services,
      city: data.home.city,
      address: data.opening.address,
      phone: data.opening.phone,
    };
  }
  if (action === "price") {
    const v = day(date).find((v) => v.id === id && !v.pause);
    requireThat(v, "Запись не найдена. Обновите журнал.");
    setPrice(v, { ...input, useList: true }, rates);
  } else if (action === "hours") {
    const batch =
      input.dates ??
      (input.week
        ? days.slice(days.indexOf(date), days.indexOf(date) + 7)
        : [date]);
    requireThat(
      Array.isArray(batch) &&
        batch.length > 0 &&
        batch.length <= 90 &&
        batch.every((d) => days.includes(d)),
      "Выбери рабочие дни.",
    );
    requireThat(
      input.closed || (validMinutes(start) && validMinutes(end) && end > start),
      "Проверьте начало и конец смены.",
    );
    for (const d of batch) {
      requireThat(
        input.closed || day(d).every((v) => v.start >= start && v.end <= end),
        "Уже есть визиты или перерывы за пределами смены. Расширь часы или перенеси их.",
      );
      if (input.closed) delete hours[d];
      else hours[d] = [start, end];
    }
  } else if (action === "edit") {
    const v = visits.find((v) => v.id === id && !v.pause);
    requireThat(v, "Визит больше не существует.");
    const finish = start + visitLength(input, v.end - v.start);
    const unchanged = date === v.date && start === v.start && finish === v.end;
    const inPlace = date === v.date && start === v.start;
    requireThat(
      Number.isInteger(start) &&
        start >= 0 &&
        finish <= 1440 &&
        (unchanged ||
          (inPlace &&
            (!hours[date] || finish <= hours[date][1]) &&
            !day(date).some(
              (x) => x.id !== id && x.start < finish && x.end > start,
            )) ||
          free(date, start, finish, id)),
      "Новое время пересекается с другой записью, перерывом или выходит за смену.",
    );
    const person = contacts(input, action);
    if (input.index !== -1) {
      requireThat(
        s && input.offer === JSON.stringify(s),
        "Услуги изменились. Обновите журнал.",
      );
      if (v.service !== s.name) {
        Object.assign(v, {
          service: s.name,
          listPrice: s.price,
          price: s.price,
        });
      }
    }
    Object.assign(v, person, { date, start, end: finish });
    if (input.amount !== undefined)
      setPrice(v, { ...input, useList: true }, rates);
  } else if (action === "cancel" || action === "move") {
    const v = visits.find((v) => v.id === id);
    requireThat(v, "Запись уже удалена.");
    if (action === "cancel") visits.splice(visits.indexOf(v), 1);
    else {
      const finish = start + (v.end - v.start);
      requireThat(
        validMinutes(start) && free(date, start, finish, id),
        "Время недоступно. Проверьте смену и другие записи.",
      );
      Object.assign(v, { date, start, end: finish });
    }
  } else {
    const pause = action === "pause";
    requireThat(
      pause || ["book", "manual"].includes(action),
      "Неизвестная операция.",
    );
    requireThat(
      pause || (s && JSON.stringify(s) === input.offer),
      "Услуга изменилась. Обновите страницу.",
    );
    const finish = pause
      ? end
      : start +
        (action === "manual" ? visitLength(input, s.duration) : s.duration);
    requireThat(
      (action === "manual" ? Number.isInteger(start) : validMinutes(start)) &&
        Number.isInteger(finish) &&
        finish > start &&
        free(date, start, finish),
      "Время уже недоступно. Выберите другое.",
    );
    const item = { id: randomUUID(), date, start, end: finish, pause };
    if (!pause) {
      const { name, phone } = contacts(input, action);
      Object.assign(item, {
        name,
        phone,
        service: s.name,
        price: s.price,
        source: action === "book" ? "С сайта" : "Вручную",
      });
      setPrice(item, action === "manual" ? input : {}, rates);
    }
    if (action === "book" && bot?.key()) item.delivery = bot.key();
    visits.push(item);
  }
  save(state);
  return { ok: true };
}

// Перечитываем журнал после сети, чтобы не потерять параллельные правки.
export async function deliver(bot) {
  if (!bot.key() || !existsSync(file)) return;
  const load = () => JSON.parse(readFileSync(file, "utf8"));
  const ids = load()
    .visits.filter((v) => v.delivery === bot.key())
    .map((v) => v.id);
  for (const id of ids) {
    const v = load().visits.find((v) => v.id === id);
    if (!v || !bot.key() || v.delivery !== bot.key()) continue;
    await bot.notify(v);
    const state = load();
    const saved = state.visits.find((x) => x.id === id);
    if (saved?.delivery === v.delivery) {
      delete saved.delivery;
      save(state);
    }
  }
}
