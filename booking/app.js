const $ = (s) => document.querySelector(s),
  screen = $("#screen"),
  dialog = $("dialog"),
  edit = $("#edit");
const master = location.pathname === "/schedule";
const esc = (v) =>
  String(v)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const time = (n) =>
  [Math.floor(n / 60), n % 60].map((v) => String(v).padStart(2, "0")).join(":");
const minutes = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
const stamp = (
  d,
  options = { day: "numeric", month: "long", weekday: "short" },
) => new Date(d + "T12:00:00").toLocaleDateString("ru", options);
const range = (a, b) => time(a) + " – " + time(b);
const btn = (a, t, c = "", v = "") =>
  `<button type="button" class="${c}" data-action="${a}" data-value="${v}">${t}</button>`;
let date,
  index = Number(new URLSearchParams(location.search).get("service")) || 0,
  start,
  state,
  seq = 0,
  done = false,
  busy = false;
const contactFields = (v) =>
  `<label>Имя<input name="name" required maxlength="80" autocomplete="off" placeholder="Например, Саша" value="${esc(v?.name ?? "")}"></label><label>Телефон${master ? " · необязательно" : ""}<input name="phone" type="tel" autocomplete="off" ${master ? "" : "required"} maxlength="30" placeholder="+7 000 000-00-00" value="${esc(v?.phone ?? "")}"></label>`;
const serviceOptions = (selected = index) =>
  state.services
    .map(
      (s, i) =>
        `<option value="${i}" ${selected === i ? "selected" : ""}>${esc(s.name)} · ${s.duration} мин · ${esc(s.price)}</option>`,
    )
    .join("");
async function api(action, params = {}, path = "/api/calendar") {
  const r = await fetch(path, {
    method: "POST",
    headers: { "X-Buro": "editor", "Content-Type": "application/json" },
    body: JSON.stringify({ action, ...params }),
  });
  if (!r.ok) throw Error(await r.text());
  return r.json();
}
function error(e) {
  $(dialog.open ? "#edit [role=alert]" : "#error").textContent =
    e?.message || "";
}
function dates(days, counts) {
  return (
    '<div class="dates">' +
    days
      .map((d, i) =>
        btn(
          "date",
          `<small>${stamp(d, { weekday: "short" })}</small>${stamp(d, { day: "numeric", month: "short" })}${counts ? `<small>${state.hours[d] ? counts[i] + " зап." : counts[i] ? "закр. · " + counts[i] : "закрыто"}</small>` : ""}`,
          "dates__day" +
            (counts && state.hours[d] ? " dates__day--open" : "") +
            (d === date ? " is-active" : ""),
          d,
        ),
      )
      .join("") +
    "</div>"
  );
}
function renderClient() {
  const { services, slots, city, address } = state;
  const days = Object.keys(slots);
  if (!slots[date]) {
    date = days[0];
    start = undefined;
  }
  if (!slots[date]?.includes(start)) start = undefined;
  const s = services[index];
  screen.innerHTML = `<h1>Запись <i>на визит</i></h1><p>${esc([city, address].filter(Boolean).join(" · "))} · Московское время</p>
 <div class="layout"><section><h2>01 &nbsp; Услуга</h2><div class="offers__compact"><select aria-label="Выбрать услугу" id="choose-service">${services.map((item, i) => `<option value="${i}" ${index === i ? "selected" : ""}>${esc(item.name)}</option>`).join("")}</select><p>${s.duration} мин · ${esc(s.price)}</p></div><div class="offers__list">${services.map((v, i) => btn("service", `<span>${esc(v.name)}<small>${v.duration} мин</small></span><b>${esc(v.price)}</b>`, "offer" + (i === index ? " is-active" : ""), i)).join("")}</div></section>
 <section><h2>02 &nbsp; День и время</h2>${days.length ? dates(days) + `<h3>${stamp(date)}</h3><div class="times">${slots[date].map((t) => btn("time", time(t), t === start ? "is-active" : "", t)).join("")}</div>` : "<p>Пока нет свободного времени для этой услуги.</p>"}
 ${start == null ? "" : `<form id="confirm"><h2>03 &nbsp; Пробная запись</h2><p>${esc(s.name)} · ${stamp(date)} · ${range(start, start + s.duration)}</p><p>Для проверки используем вымышленного клиента «Тест». Телефон указывать не нужно. <a class="link" href="/legal.html#privacy" target="_blank" rel="noopener">Как хранятся данные</a></p><button class="primary">Проверить запись · ${esc(s.price)}</button></form>`}</section></div>`;
}
function earliest() {
  if (date !== state.days[0]) return 0;
  const now = new Date(Date.now() + 10800000);
  return (
    Math.ceil((now.getUTCHours() * 60 + now.getUTCMinutes() + 1) / 15) * 15
  );
}
function renderJournal() {
  const { visits, hours, days, counts } = state;
  const shift = hours[date],
    total = visits.filter((v) => !v.pause).length;
  let cursor = shift?.[0];
  function gap(until) {
    if (!shift) return "";
    const from = Math.max(cursor, earliest());
    cursor = until;
    return until > from
      ? btn(
          "manual",
          `<b>${range(from, until)}</b><span>Свободно</span><strong>＋</strong>`,
          "visit visit--free",
          from,
        )
      : "";
  }
  screen.innerHTML = `<div class="row"><h1>Журнал <i>записи</i></h1>${btn("plan", "Рабочие дни", "primary")}${shift ? btn("manual", "+ Записать", "outline journal__new") : ""}</div>
 <div class="row"><input aria-label="Дата журнала" id="day" type="date" min="${days[0]}" max="${days.at(-1)}" value="${date}">${btn("today", "Сегодня", "link")}${btn("refresh", "Обновить", "link")}</div>
 ${dates(days, counts)}
 <div class="layout layout--journal"><section><h2>${stamp(date)} · Записей ${total}</h2>
 ${
   shift || visits.length
     ? visits
         .map((v) => {
           const before = gap(v.start);
           cursor = v.end;
           return (
             before +
             `<div class="visit"><b>${range(v.start, v.end)}</b><div>${v.pause ? "Перерыв" : `<strong>${esc(v.name)}</strong><small>${esc(v.service)} · ${v.source}</small><small>${esc(v.phone)}</small><div class="visit__price">${v.listPrice && v.price !== v.listPrice ? `<s>${esc(v.listPrice)}</s> ` : ""}${btn("price", esc(v.price) + " · Изменить цену", "link", v.id)}</div>`}</div><div>${v.pause ? btn("move", "Перенести", "link", v.id) : btn("edit", "Изменить", "link", v.id)} ${btn("cancel", v.pause ? "Убрать" : "Отменить", "link", v.id)}</div></div>`
           );
         })
         .join("") + gap(shift?.[1])
     : "<p>Запись закрыта. Открой смену на этот день или выбери несколько дат в разделе «Рабочие дни».</p>"
 }</section>
 <aside><h2>Рабочий день</h2><h3>${shift ? range(...shift) : "Запись закрыта"}</h3><p>Московское время</p>
 ${btn("hours", shift ? "Изменить смену" : "Открыть смену", "outline")}
 ${shift ? btn("pause", "+ Перерыв", "outline") + btn("shut", "Закрыть день", "link") : ""}
 <hr><h2>Telegram</h2><small>${state.telegram ? "Подключён @" + esc(state.telegram.username) : "Уведомления отключены"}${state.pending ? " · В очереди " + state.pending : ""}</small>
 ${btn("telegram", state.telegram ? "Настроить уведомления" : "Подключить бота", "link")}
 <hr><a href="/admin#services">Услуги и цены ↗</a><a href="/book" target="_blank">Запись глазами клиента ↗</a>
 <small>Адрес /book работает только на этом компьютере.</small></aside></div>`;
}
async function refresh() {
  const n = ++seq;
  const result = await api(
    master ? "journal" : "slots",
    master ? { date } : { index },
  );
  if (n !== seq || done) return;
  state = result;
  if (!state.services[index]) index = 0;
  if (master) {
    date = state.date;
    renderJournal();
  } else renderClient();
  const selected = $(".dates__day.is-active");
  if (selected)
    selected.parentElement.scrollLeft =
      selected.offsetLeft - selected.parentElement.offsetLeft - 90;
}
function priceFields(v) {
  const base = v?.listPrice ?? v?.price;
  const amount = v && v.price !== base ? v.price.replace(/[^0-9]/g, "") : "";
  return `<fieldset class="rate">
 <legend>Цена визита</legend>
 ${v ? `<small>${esc(v.service)} · по прайсу ${esc(base)}</small>` : ""}
 <label>К оплате, ₽<input name="amount" type="number" inputmode="numeric" min="0" max="999999" step="1" value="${amount}" placeholder="${v ? esc(base) : "Автоматически"}"></label>
 <small>${v ? "Оставь пустым для цены по прайсу." : "Без суммы применится сохранённая цена или общий прайс."} Для бесплатного визита введи 0.</small>
 ${!v || v.phone ? `<label><input type="checkbox" name="remember"> Запомнить для этой услуги по телефону</label>` : "<small>Без телефона цена действует только на этот визит.</small>"}
 ${v?.savedRate ? `<small>Сохранённая цена — ${esc(v.savedRate)}</small><label><input type="checkbox" name="forget"> Убрать сохранённую цену на будущее</label>` : ""}
 </fieldset>`;
}
function planner() {
  const months = new Map();
  for (const d of state.days) {
    const key = d.slice(0, 7);
    if (!months.has(key)) months.set(key, []);
    months.get(key).push(d);
  }
  return `<p>Выбери даты на ближайшие 90 дней. Остальные дни останутся без изменений.</p>
 <div class="plan">${Array.from(months.values())
   .map(
     (ds) => `<h3>${stamp(ds[0], { month: "long", year: "numeric" })}</h3>
 <div class="plan__grid">${"Пн Вт Ср Чт Пт Сб Вс"
   .split(" ")
   .map((w) => "<small>" + w + "</small>")
   .join("")}
 ${ds.map((d, i) => `<label class="plan__date ${state.hours[d] ? "plan__date--open" : ""}" ${i ? "" : 'style="grid-column:' + (((new Date(d).getUTCDay() + 6) % 7) + 1) + '"'}><input type="checkbox" name="dates" value="${d}" aria-label="${stamp(d)}${state.hours[d] ? ", открыто" : ""}"><span>${+d.slice(-2)}</span></label>`).join("")}</div>`,
   )
   .join("")}</div>
 <small>Зелёные дни открыты. Красным отмечен твой выбор.</small>
 <label>Для выбранных дат<select name="mode"><option value="open">Открыть или изменить часы</option><option value="closed">Закрыть для новых записей</option></select></label>`;
}
function telegramForm() {
  if (state.telegram)
    return `<p>Уведомления о новых записях с сайта приходят через @${esc(state.telegram.username)}.</p><button class="primary">Отправить проверку</button>${btn("disconnect", "Отключить уведомления", "link")}`;
  return `<p>Создай отдельного бота в <a class="link" href="https://t.me/BotFather" target="_blank" rel="noreferrer">@BotFather</a> командой <b>/newbot</b>. Задай имя и адрес, который заканчивается на bot.</p>
 <label>Токен от BotFather<input required type="password" name="token" autocomplete="off"></label>
 <small>Токен хранится на этом компьютере. Бот отправит тебе время, услугу и стоимость без имени и телефона клиента.</small>
 <button class="primary">Получить ссылку для подключения</button>`;
}
function modal(action, value) {
  const v = state.visits.find((x) => x.id === value);
  const shift = state.hours[date] || [600, 1200];
  const title = {
    plan: "Рабочие дни",
    shut: "Закрыть день?",
    telegram: "Уведомления в Telegram",
    price: "Изменить цену",
    hours: "Смена",
    manual: "Новая запись",
    edit: "Изменить запись",
    pause: "Перерыв",
    move: "Перенести визит",
    cancel: "Убрать из журнала?",
  }[action];
  let available = Math.max(shift[0], earliest());
  const duration = action === "pause" ? 30 : state.services[index].duration;
  for (const item of state.visits) {
    if (available + duration <= item.start) break;
    available = Math.max(available, item.end);
  }
  const first =
    v?.start ??
    (["plan", "hours"].includes(action)
      ? shift[0]
      : Math.min(1425, value ? +value : available));
  const clock = (key, label, t) =>
    `<label>${label}<input type="time" step="900" required name="${key}" value="${time(t)}"></label>`;
  edit.dataset.action = action;
  edit.dataset.id = v?.id || "";
  const head = `<div class="row"><h2>${title}</h2>${btn("close", "Закрыть", "link")}</div>`;
  if (["manual", "edit"].includes(action)) {
    const pos = v
      ? state.services.findIndex((s) => s.name === v.service)
      : index;
    edit.innerHTML =
      head +
      `
    <label>Услуга<select name="index">${pos < 0 ? `<option value="-1" selected>${esc(v.service)} · из старого прайса</option>` : ""}${serviceOptions(pos)}</select></label>
    <div class="row"><label>Дата<input type="date" required name="date" value="${date}" min="${state.days[0]}" max="${state.days.at(-1)}"></label><label>Начало<input type="time" step="60" required name="start" value="${time(first)}"></label></div>
    <div class="duration">${btn("shorten", "−15 мин", "outline")}<label>Минуты<input type="number" min="5" max="720" name="duration" required value="${v ? v.end - v.start : duration}"></label>${btn("extend", "+15 мин", "outline")}</div>
    <strong id="ends"></strong>
    ${contactFields(v)}
    <div id="visit-price">${priceFields(v)}</div>
    <p role="alert"></p><button class="primary">Сохранить</button>`;
    updateEnd();
    dialog.showModal();
    return;
  }
  if (action === "telegram") {
    edit.dataset.action = state.telegram ? "test" : "connect";
    edit.innerHTML = head + telegramForm() + '<p role="alert"></p>';
    return dialog.showModal();
  }
  if (action === "shut") {
    edit.innerHTML =
      head +
      `<p>${stamp(date)} станет недоступным для новых записей. Все назначенные визиты сохранятся.</p><p role="alert"></p><button class="primary">Закрыть запись</button>`;
    return dialog.showModal();
  }
  edit.innerHTML = `${head}
 ${action === "plan" ? planner() : ""}
 <p ${action === "plan" ? "hidden" : ""}>${stamp(date)}${v ? " · " + esc(v.name || "Перерыв") + " · " + range(v.start, v.end) : ""}</p>

 ${action === "move" ? `<label>Дата<input type="date" required name="date" value="${date}" min="${state.days[0]}" max="${state.days.at(-1)}"></label>` : ""}
 ${["price", "cancel"].includes(action) ? "" : `<div class="row">${clock("start", "Начало", first)}${["pause", "hours", "plan"].includes(action) ? clock("end", "Конец", action !== "pause" ? shift[1] : Math.min(1425, first + 30)) : ""}</div><small>Время с шагом 15 минут</small>`}
 ${action === "plan" ? "<small>При закрытии дня все визиты сохранятся.</small>" : ""}
 ${action === "price" ? priceFields(v) : ""}
 <p role="alert"></p><button class="primary">${action === "cancel" ? "Подтвердить отмену" : "Сохранить"}</button>`;
  dialog.showModal();
}
function updateEnd() {
  const fields = edit.elements;
  const end = minutes(fields.start.value) + Number(fields.duration.value);
  $("#ends").textContent =
    fields.start.value && fields.duration.value
      ? end <= 1440
        ? "Окончание в " + time(end)
        : "Визит выходит за границы дня"
      : "";
}
document.addEventListener("change", (e) => {
  if (e.target.id !== "choose-service" || busy) return;
  index = Number(e.target.value);
  start = undefined;
  error();
  refresh().catch(error);
});
document.addEventListener("input", (e) => {
  if (e.target.form === edit && edit.elements.duration) {
    if (e.target.name === "index") {
      const offer = state.services[+e.target.value];
      const v = state.visits.find((x) => x.id === edit.dataset.id);
      const original = v && (!offer || offer.name === v.service);
      edit.elements.duration.value = original
        ? v.end - v.start
        : offer.duration;
      $("#visit-price").innerHTML = priceFields(original ? v : undefined);
    }
    updateEnd();
  }
  if (e.target.name === "mode") {
    for (const k of ["start", "end"])
      edit.elements[k].disabled = e.target.value === "closed";
  }
  if (e.target.checked && ["remember", "forget"].includes(e.target.name)) {
    const other =
      edit.elements[e.target.name === "remember" ? "forget" : "remember"];
    if (other) other.checked = false;
  }

  if (e.target.id === "day" && e.target.value) {
    date = e.target.value;
    refresh().catch(error);
  }
});
document.addEventListener("click", async (e) => {
  const b = e.target.closest("button[data-action]");
  if (!b || busy) return;
  const { action, value } = b.dataset;
  error();
  try {
    if (action === "close") return dialog.close();
    if (["shorten", "extend"].includes(action)) {
      const field = edit.elements.duration;
      field.value = Math.min(
        720,
        Math.max(5, Number(field.value) + (action === "extend" ? 15 : -15)),
      );
      updateEnd();
      return;
    }
    if (action === "disconnect") {
      await api("disconnect", {}, "/api/telegram");
      dialog.close();
      await refresh();
      return;
    }
    if (action === "date") {
      date = value;
      start = undefined;
    } else if (action === "today") date = undefined;
    else if (action === "service") {
      index = +value;
      start = undefined;
    } else if (action === "time") start = +value;
    else if (action !== "refresh") return modal(action, value);
    await refresh();
    if (action === "time" && start == null)
      throw Error("Это время уже занято. Выберите другое.");
    if (action === "time")
      $("#confirm")?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  } catch (e) {
    error(e);
  }
});
document.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (busy) return;
  busy = true;
  error();
  const form = e.target,
    p = Object.fromEntries(new FormData(form)),
    action = form.dataset.action || "book";
  const i = +(p.index ?? index),
    s = state.services[i];
  try {
    if (["connect", "verify", "test"].includes(action)) {
      const result = await api(
        action,
        { token: p.token?.trim() },
        "/api/telegram",
      );
      if (!dialog.open) return;
      if (action === "connect") {
        edit.dataset.action = "verify";
        edit.innerHTML = `<div class="row"><h2>Привяжи личный чат</h2>${btn("close", "Закрыть", "link")}</div><p><a class="link" href="${esc(result.link)}" target="_blank" rel="noreferrer">Открыть бота в Telegram ↗</a></p><p>Нажми «Старт», затем вернись сюда. Ссылка действует 10 минут. Никому её не пересылай.</p><p role="alert"></p><button class="primary">Проверить и подключить</button>`;
      } else if (action === "test")
        edit.querySelector("[role=alert]").textContent = "Проверка отправлена.";
      else {
        dialog.close();
        await refresh();
      }
      return;
    }
    const selected = new FormData(form).getAll("dates");
    if (action === "plan" || action === "shut") {
      await api("hours", {
        date,
        dates: action === "plan" ? selected : [date],
        closed: action === "shut" || p.mode === "closed",
        start: p.start ? minutes(p.start) : undefined,
        end: p.end ? minutes(p.end) : undefined,
      });
      date = selected[0] || date;
      dialog.close();
      await refresh();
      return;
    }
    await api(action, {
      ...p,
      date: p.date || date,
      id: form.dataset.id,
      index: i,
      offer: JSON.stringify(s),
      start: p.start ? minutes(p.start) : start,
      end: p.end ? minutes(p.end) : undefined,
    });
    if (master) {
      dialog.close();
      date = p.date || date;
      await refresh();
    } else {
      done = true;
      screen.innerHTML = `<h1>Пробная запись <i>создана</i></h1><h2>${stamp(date)} · ${range(start, start + s.duration)}</h2><p>${esc(s.name)} · ${esc(s.price)}</p><p>Это пробная запись. Реальный визит не назначен.</p><a class="link" href="/book">Записаться ещё раз</a>`;
      window.scrollTo(0, 0);
    }
  } catch (e) {
    if (!master) await refresh().catch(() => {});
    error(e);
  } finally {
    busy = false;
  }
});
$("nav").innerHTML = master
  ? '<a href="/admin">Редактор</a><a href="/book" target="_blank">Клиентская запись ↗</a>'
  : '<a href="/">На сайт</a>';
if (master) document.title = "Журнал · Бюро стрижек";
window.addEventListener("focus", () => {
  if (master && !dialog.open && !busy) refresh().catch(error);
});
refresh().catch(error);
