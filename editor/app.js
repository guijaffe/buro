import { setupPreview } from "./preview.js";
const $ = (id) => document.getElementById(id);
const frame = document.querySelector("iframe");
const names = {
  home: "Главная",
  cards: "Стрижки",
  services: "Услуги",
  about: "О нас",
  opening: "Контакты",
  colors: "Цвета",
};
const groups = {
  home: {
    first: "Название, первая строка",
    second: "Вторая строка",
    category: "Подпись у логотипа",
    intro: "Описание",
    button: "Кнопка к прайсу",
    city: "Город",
    pageTitle: "Заголовок вкладки",
  },
  cards: {
    image: "Фотография",
    title: "Название стрижки",
    summary: "Коротко о стрижке",
    alt: "Описание фотографии",
    request: "Что сказать мастеру",
    tip: "Подсказка",
  },
  catalog: {
    front: "Ссылка под фото",
    back: "Ссылка на обороте",
    caption: "Заголовок на обороте",
  },
  services: {
    name: "Название услуги",
    price: "Цена с валютой",
    duration: "Длительность в минутах (шаг 15)",
    description: "Что входит",
  },
  prices: {
    title: "Заголовок",
    accent: "Продолжение курсивом",
    note: "Примечание",
  },
  about: {
    title: "Заголовок",
    accent: "Продолжение курсивом",
    image: "Фотография",
    alt: "Описание фотографии",
    text: "Текст",
    before: "Текст перед ссылкой",
    link: "Ссылка на каталог",
    after: "Текст после ссылки",
  },
  opening: {
    text: "Текст о работе",
    address: "Адрес",
    hours: "Часы работы",
    phone: "Телефон",
    booking: "Внешняя запись (пусто — свой календарь)",
    button: "Кнопка записи",
    top: "Ссылка внизу страницы",
  },
  colors: {
    paper: "Фон",
    ink: "Текст",
    red: "Акцент",
    green: "Фон обложки и раздела «О нас»",
  },
};
const multi = [
  "category",
  "intro",
  "request",
  "tip",
  "description",
  "note",
  "text",
  "hours",
  "before",
  "after",
];
const indices = { cards: 0, services: 0 };
let tab = location.hash === "#services" ? "services" : "home",
  state,
  draft,
  mobile = innerWidth < 850,
  timer,
  sequence = 0,
  back = false,
  busy = false;
const dirty = () => JSON.stringify(state.data) !== JSON.stringify(draft);
function status(text, error = false) {
  $("status").textContent = text;
  $("status").classList.toggle("error", error);
}
function report(e) {
  status(e.message, true);
}
async function api(path, body) {
  const response = await fetch(
    "/api/" + path,
    body
      ? {
          method: "POST",
          headers: { "X-Buro": "editor" },
          body: body instanceof File ? body : JSON.stringify(body),
        }
      : {},
  );
  if (!response.ok) throw Error(await response.text());
  return path === "preview" ? response.text() : response.json();
}
function resize() {
  const box = frame.parentElement;
  const w = mobile ? 390 : Math.max(box.clientWidth, 1200);
  const scale = Math.min(1, box.clientWidth / w);
  Object.assign(frame.style, {
    width: w + "px",
    height:
      (mobile
        ? Math.min(844, box.clientHeight / scale)
        : Math.min(1000, box.clientHeight / scale)) + "px",
    transform: "scale(" + scale + ") translateX(-50%)",
  });
}
new ResizeObserver(resize).observe(frame.parentElement);
for (const id of ["desktop", "mobile"])
  $(id).onclick = () => {
    mobile = id === "mobile";
    $("desktop").setAttribute("aria-pressed", !mobile);
    $("mobile").setAttribute("aria-pressed", mobile);
    resize();
  };
$("desktop").setAttribute("aria-pressed", !mobile);
$("mobile").setAttribute("aria-pressed", mobile);
function preview() {
  clearTimeout(timer);
  const ticket = ++sequence;
  timer = setTimeout(async () => {
    try {
      const html = await api("preview", { data: draft });
      if (ticket !== sequence) return;
      frame.onload = () => {
        if (ticket === sequence) setupPreview(frame, { tab, indices, back });
      };
      frame.srcdoc = html.replace("<head>", '<head><base href="/">');
    } catch (e) {
      if (ticket === sequence) report(e);
    }
  }, 140);
}
function update(redraw = true) {
  const changed = dirty();
  $("reset").disabled = !changed || busy;
  $("save").disabled = !changed || busy;
  status(changed ? "Есть несохранённые правки" : "Сохранено на этом Mac");
  if (redraw) preview();
}
function node(tag, parent, text) {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = text;
  parent.append(element);
  return element;
}
function button(parent, text, action) {
  const el = node("button", parent, text);
  el.onclick = action;
  return el;
}
function choose(input, choices, selected, action) {
  for (const [value, name] of choices) input.add(new Option(name, value));
  input.value = selected;
  input.onchange = () => action(input.value);
}
function photo(parent, item) {
  const row = node("div", parent);
  row.className = "row";
  const img = node("img", row);
  if (item.image) img.src = "/" + item.image;
  else img.hidden = true;
  img.alt = "";
  const label = node("label", row, "Загрузить фото до 12 МБ");
  label.className = "upload";
  const input = node("input", label);
  input.type = "file";
  input.accept = "image/jpeg,image/png,image/webp";
  input.onchange = async () => {
    if (!input.files.length) return;
    input.disabled = true;
    try {
      const { name } = await api("photo", input.files[0]);
      if (!state.photos.includes(name)) state.photos.push(name);
      item.image = name;
      back = false;
      draw();
    } catch (e) {
      report(e);
    } finally {
      input.disabled = false;
    }
  };
  const list = node("select", parent);
  list.setAttribute("aria-label", "Фото из проекта");
  choose(
    list,
    [
      ...(item === draft.about ? [["", "Иллюстрация с тремя креслами"]] : []),
      ...state.photos.map((n) => [n, n]),
    ],
    item.image,
    (n) => {
      item.image = n;
      img.hidden = !n;
      if (n) img.src = "/" + n;
      back = false;
      update();
    },
  );
}
function fields(group, item) {
  for (const [key, name] of Object.entries(groups[group])) {
    if (key === "image") {
      photo($("fields"), item);
      continue;
    }
    const label = node("label", $("fields"), name);
    const input = node(multi.includes(key) ? "textarea" : "input", label);
    if (group === "colors") input.type = "color";
    if (input.tagName === "TEXTAREA")
      input.rows = Math.max(2, Math.ceil(item[key].length / 37));
    input.value = item[key] ?? "";
    input.oninput = () => {
      item[key] = input.value;
      if (
        (tab === "cards" && key === "title") ||
        (tab === "services" && key === "name")
      ) {
        const index = indices[tab];
        $("fields").querySelector("select").options[index].text =
          index + 1 + ". " + (input.value || "Без названия");
      }
      back = ["request", "tip", "caption", "back"].includes(key);
      if (group === "services") {
        const row =
          frame.contentDocument?.querySelectorAll("[data-service]")[
            indices.services
          ];
        if (row) {
          row.querySelector("summary").firstChild.textContent = item.name + " ";
          row.querySelector(".services__price").textContent = item.price;
          row.querySelector(".services__description").textContent =
            item.description + " · " + item.duration + " мин";
        }
        update(false);
      } else update();
    };
  }
}
function collection(parent) {
  const list = draft[tab],
    i = indices[tab],
    item = list[i],
    cards = tab === "cards";
  const row = node("div", parent);
  row.className = "row";
  const sel = node("select", row);
  sel.setAttribute("aria-label", "Выбрать элемент");
  choose(
    sel,
    list.map((x, j) => [
      j,
      j + 1 + ". " + (x.name || x.title || "Без названия"),
    ]),
    i,
    (n) => {
      indices[tab] = Number(n);
      back = false;
      draw();
    },
  );
  for (const step of [-1, 1]) {
    const btn = button(row, step === 1 ? "↓" : "↑", () => {
      list.splice(i, 1);
      list.splice(i + step, 0, item);
      indices[tab] += step;
      draw();
    });
    btn.title = step === 1 ? "Переместить ниже" : "Переместить выше";
    btn.disabled = !list[i + step];
  }
  fields(tab, item);
  const actions = node("div", parent);
  actions.className = "row";
  if (cards)
    button(actions, "Добавить стрижку", () => {
      indices.cards = list.length;
      list.push({
        image: item.image,
        title: "Новая стрижка",
        summary: "",
        alt: "",
        request: "",
        tip: "",
      });
      back = false;
      draw();
    }).className = "primary";
  else {
    const add = button(parent, "+ Добавить услугу", () => {
      $("create-service").reset();
      $("new-service").querySelector("[role=alert]").textContent = "";
      $("new-service").showModal();
    });
    add.className = "primary";
    parent.insertBefore(add, row);
    button(actions, "Сохранить изменения", () => $("save").click()).className =
      "primary";
  }
  const del = button(actions, "Удалить", () => {
    if (!confirm("Убрать «" + (item.name || item.title) + "» из списка?"))
      return;
    list.splice(i, 1);
    indices[tab] = Math.min(i, list.length - 1);
    back = false;
    draw();
  });
  del.className = "remove";
  del.disabled = list.length === 1;
  node("h2", parent, cards ? "Подписи каталога" : "Заголовок прайса");
  const extra = cards ? "catalog" : "prices";
  fields(extra, draft[extra]);
}
function draw() {
  const parent = $("fields");
  parent.replaceChildren();
  $("tabs").replaceChildren();
  for (const [key, title] of Object.entries(names))
    button($("tabs"), title, () => {
      tab = key;
      back = false;
      draw();
    }).setAttribute("aria-pressed", key === tab);
  node("h2", parent, names[tab]);
  if (tab in indices) collection(parent);
  else fields(tab, draft[tab]);
  parent.scrollTop = 0;
  update();
}
function load(data) {
  draft = structuredClone(data);
  for (const s of draft.services) s.duration ??= "60";
  for (const card of draft.cards) card.summary ??= "";
  indices.services = indices.cards = 0;
  back = false;
  draw();
}
$("save").onclick = async () => {
  busy = true;
  update();
  try {
    const result = await api("save", { data: draft, version: state.version });
    state = result;
  } catch (e) {
    busy = false;
    update();
    report(e);
    return;
  }
  busy = false;
  update();
};
$("reset").onclick = () => {
  if (confirm("Отменить все несохранённые правки?")) load(state.data);
};
$("history").onclick = () => {
  const el = $("versions");
  el.replaceChildren();
  if (!state.history.length)
    node("p", el, "После первого сохранения здесь появится предыдущая версия.");
  for (const file of state.history)
    button(
      el,
      new Date(Number(file.split(".")[0])).toLocaleString("ru-RU"),
      async () => {
        if (dirty() && !confirm("Заменить текущий черновик выбранной версией?"))
          return;
        try {
          load(await api("history/" + file));
          document.querySelector("dialog").close();
        } catch (e) {
          report(e);
        }
      },
    );
  document.querySelector("dialog").showModal();
};
window.onbeforeunload = (e) => {
  if (state && dirty()) {
    e.preventDefault();
    e.returnValue = "";
  }
};
try {
  state = await api("state");
  load(state.data);
} catch (e) {
  report(e);
}

$("dismiss-service").onclick = () => $("new-service").close();
$("create-service").onsubmit = async (e) => {
  e.preventDefault();
  if (busy) return;
  const form = e.target;
  const values = Object.fromEntries(new FormData(form));
  const item = {
    name: values.title.trim(),
    price:
      Number(values.cost).toLocaleString("ru-RU").replaceAll("\u00a0", " ") +
      " ₽",
    duration: values.minutes,
    description: values.details.trim(),
  };
  const warning = form.querySelector("[role=alert]");
  if (
    !item.name ||
    draft.services.some(
      (s) => s.name.trim().toLowerCase() === item.name.toLowerCase(),
    )
  ) {
    warning.textContent = "Укажи уникальное название услуги.";
    return;
  }
  busy = true;
  form.querySelector("[type=submit]").disabled = true;
  try {
    const data = structuredClone(state.data);
    data.services.push(item);
    state = await api("save", { data, version: state.version });
    draft.services.push(item);
    indices.services = draft.services.length - 1;
    $("new-service").close();
    draw();
    status(
      "Услуга добавлена" + (dirty() ? ". Остались несохранённые правки" : ""),
    );
  } catch (err) {
    warning.textContent = err.message;
  } finally {
    busy = false;
    form.querySelector("[type=submit]").disabled = false;
    update(false);
  }
};
