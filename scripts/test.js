import { assets } from "./assets.js";
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, cpSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { once } from "node:events";
import { spawn, execFileSync } from "node:child_process";
import { read, render, root } from "./render.js";
import { createServer } from "node:net";
test("Шаблон экранирует текст и проверяет ссылку", () => {
  const data = read();
  data.home.city = "<пример>";
  data.cards[0].request = "</script><script>alert(1)</script>";
  const html = render(data);
  assert.ok(html.includes("&lt;пример&gt;"));
  assert.ok(!html.includes("<script>alert"));
  assert.ok(!html.includes("{{"));
  data.opening.booking = "javascript:alert(1)";
  assert.throws(() => render(data));
});
test("Сохранение, перезапуск, резервная копия, откат и сборка", async (t) => {
  const cwd = mkdtempSync(tmpdir() + "/buro-test-");
  for (const entry of [
    "package.json",
    "index.html",
    "scripts",
    "public",
    "blocks",
    "booking",
    "content.json",
  ])
    cpSync(root + entry, cwd + "/" + entry, { recursive: true });
  const socket = createServer().listen(0, "127.0.0.1");
  await once(socket, "listening");
  const port = socket.address().port;
  socket.close();
  await once(socket, "close");
  const origin = "http://127.0.0.1:" + port;
  let child;
  async function startServer() {
    child = spawn(process.execPath, ["scripts/server.js"], {
      cwd,
      env: { ...process.env, PORT: String(port) },
      stdio: ["ignore", "pipe", "inherit"],
    });
    await once(child.stdout, "data", { signal: AbortSignal.timeout(4500) });
  }
  async function stop() {
    if (child?.exitCode === null && !child.killed) {
      child.kill();
      await once(child, "exit");
    }
  }
  t.after(async () => {
    await stop();
    rmSync(cwd, { recursive: true, force: true });
  });
  await startServer();
  const get = (path) => fetch(origin + "/api/" + path).then((r) => r.json());
  const post = (path, body) =>
    fetch(origin + "/api/" + path, {
      method: "POST",
      headers: { origin, "X-Buro": "editor" },
      body,
    });
  for (const name of [
    "style.css",
    "album.js",
    "header.js",
    "trim.js",
    "services.js",
    "about.js",
  ]) {
    const response = await fetch(origin + "/" + name);
    assert.equal(response.status, 200);
    assert.equal(await response.text(), assets["/" + name]());
  }
  for (const path of ["/", "/book", "/schedule", "/legal.html"]) {
    const res = await fetch(origin + path);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get("set-cookie"), null);
    const body = await res.text();
    assert.match(
      body,
      path === "/legal.html" ? /Файлы cookie/ : /legal.html#privacy/,
    );
    assert.doesNotMatch(body, /\{\{/);
  }
  for (const page of ["/", "/book"]) {
    const html = await fetch(origin + page).then((r) => r.text());
    assert.ok(
      html.includes(
        'property="og:image" content="' + origin + '/og-image.png"',
      ),
    );
    assert.ok(
      html.includes('property="og:url" content="' + origin + page + '"'),
    );
  }
  for (const name of [
    "favicon.ico",
    "favicon.svg",
    "favicon.png",
    "apple-touch-icon.png",
    "og-image.png",
  ]) {
    const res = await fetch(origin + "/" + name);
    assert.equal(res.status, 200);
    assert.match(res.headers.get("content-type"), /^image\//);
    assert.deepEqual(
      Buffer.from(await res.arrayBuffer()),
      readFileSync(cwd + "/public/" + name),
    );
  }
  const { data, version } = await get("state");
  const cal = async (action, body = {}) =>
    post("calendar", JSON.stringify({ action, ...body }));
  assert.deepEqual((await (await cal("slots")).json()).slots, {});
  const { days } = await (await cal("journal")).json();
  const dates = [days[1], days[3], days[5]];
  assert.equal(
    (await cal("hours", { dates, start: 600, end: 1200 })).status,
    200,
  );
  const slots = await (await cal("slots")).json();
  assert.deepEqual(Object.keys(slots.slots), dates);
  const date = Object.keys(slots.slots)[2],
    start = slots.slots[date][0];
  const booking = {
    date,
    start,
    index: 0,
    offer: JSON.stringify(slots.services[0]),
    name: "Тест",
    phone: "+70000000000",
  };
  const { name, phone, ...demo } = booking;
  assert.equal((await cal("book", booking)).status, 400);
  const results = await Promise.all([
    cal("book", demo),
    cal("manual", booking),
  ]);
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 400]);
  assert.equal(
    (await cal("pause", { date, start: start + 15, end: start + 45 })).status,
    400,
  );
  assert.equal((await cal("hours", { date, closed: true })).status, 200);
  assert.ok(!(await (await cal("slots")).json()).slots[date]);
  assert.equal(
    (await cal("book", { ...demo, start: start + 120 })).status,
    400,
  );
  assert.equal(
    (await (await cal("journal", { date })).json()).visits.length,
    1,
  );
  assert.equal(
    (await cal("hours", { date, start: 600, end: 1200 })).status,
    200,
  );
  const updated = await (await cal("slots")).json();
  assert.ok(!updated.slots[date].includes(start + 45));
  assert.ok(!JSON.stringify(updated).includes(booking.phone));
  const list = async () =>
    (await (await cal("journal", { date })).json()).visits;
  const visit = (await list())[0];
  const price = (amount, opts = {}) =>
    cal("price", { date, id: visit.id, amount, ...opts });
  assert.equal((await price("-1")).status, 400);
  assert.equal((await price("1300", { remember: true })).status, 200);
  assert.equal((await price("0")).status, 200);
  assert.equal((await list())[0].price, "0 ₽");
  const again = {
    ...demo,
    start: start + 90,
    amount: "1",
  };
  assert.equal((await cal("book", again)).status, 200);
  const repeat = (await list())[1];
  assert.equal(repeat.name, name);
  assert.equal(repeat.phone, phone);
  const modify = (duration, extra = {}) =>
    cal("edit", {
      ...booking,
      id: visit.id,
      duration,
      name: "Новое имя",
      ...extra,
    });
  assert.equal((await modify(105)).status, 400);
  assert.equal((await modify(75)).status, 200);
  assert.equal((await list())[0].end, start + 75);
  assert.equal((await list())[0].price, "0 ₽");
  assert.equal((await modify(35, { start: start + 5 })).status, 200);
  assert.equal((await list())[0].end, start + 40);
  assert.equal((await list())[0].name, "Новое имя");
  assert.equal((await modify(60)).status, 200);
  assert.equal(repeat.price, "1 300 ₽");
  assert.equal(repeat.listPrice, slots.services[0].price);
  assert.equal((await cal("cancel", { date, id: repeat.id })).status, 200);
  assert.equal((await price("", { forget: true })).status, 200);
  assert.equal((await list())[0].price, slots.services[0].price);
  assert.equal((await list())[0].savedRate, undefined);
  assert.equal((await price("1400")).status, 200);
  assert.deepEqual(
    (await (await cal("slots")).json()).services,
    slots.services,
  );
  const initial = structuredClone(data);
  data.services[0].price = "1 720 ₽";
  const uploaded = await post(
    "photo",
    readFileSync(cwd + "/public/" + data.cards[0].image),
  ).then((r) => r.json());
  data.cards[0].image = uploaded.name;
  assert.ok(uploaded.name.startsWith("photo-"));
  const payload = JSON.stringify({ data, version });
  assert.equal((await post("preview", payload)).status, 200);
  assert.equal((await get("state")).version, version);
  assert.equal((await post("save", payload)).status, 200);
  assert.equal((await post("save", payload)).status, 409);
  await stop();
  await startServer();
  const journal = await (await cal("journal", { date })).json();
  assert.equal(journal.visits.length, 1);
  const id = journal.visits[0].id;
  assert.equal(journal.visits[0].price, "1 400 ₽");
  assert.equal(
    (await cal("move", { id, date, start: start + 60 })).status,
    200,
  );
  assert.equal((await cal("cancel", { date, id })).status, 200);
  assert.equal((await cal("hours", { date, closed: true })).status, 200);
  assert.ok(!(await (await cal("slots")).json()).slots[date]);
  const saved = await get("state");
  assert.deepEqual(saved.data, data);
  assert.match(await fetch(origin).then((r) => r.text()), /1 720 ₽/);
  const old = await get("history/" + saved.history[0]);
  assert.deepEqual(old, initial);
  assert.equal(
    (await post("save", JSON.stringify({ data: old, version: saved.version })))
      .status,
    200,
  );
  assert.deepEqual((await get("state")).data, initial);
  execFileSync(process.execPath, ["scripts/build.js"], { cwd });
  const info = readFileSync(cwd + "/dist/legal.html", "utf8");
  assert.match(info, /Файлы cookie/);
  assert.doesNotMatch(info, /href="\/book"|\{\{|токен/);
  assert.equal(
    readFileSync(cwd + "/dist/index.html", "utf8"),
    render(initial, false),
  );
});

test("Услуги, контакты и данные каталога подставляются без повторного разбора", () => {
  const data = read();
  data.services = [
    { name: "{{home.city}}", price: "1 250 ₽", description: "A & B" },
  ];
  data.opening.phone = "+7 (000) 000-00-00";
  data.opening.booking = "https://example.com/?a=1&b=2";
  const html = render(data);
  assert.equal(html.match(/data-service\b/g).length, 1);
  assert.match(html, /{{home.city}}/);
  assert.match(html, /A &amp; B/);
  assert.ok(html.includes('href="tel:+70000000000"'));
  assert.ok(html.includes('href="https://example.com/?a=1&amp;b=2"'));
  assert.deepEqual(
    JSON.parse(html.match(/data-album-data>(.*?)<\/script>/s)[1]).cards,
    data.cards,
  );
});

import { createBot } from "./telegram.js";
test("Telegram привязывает только личный чат и не передаёт контакты", async (t) => {
  const cwd = mkdtempSync(tmpdir() + "/bot-check-");
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const path = cwd + "/test.json",
    messages = [];
  let updates = [];
  const mock = async (_, method, p) => {
    if (method === "getMe") return { username: "test_bot" };
    if (method === "getUpdates") return updates;
    messages.push(p);
  };
  const bot = createBot(path, mock);
  const { link } = await bot.setup({
    action: "connect",
    token: "123456:" + "a".repeat(36),
  });
  const message = {
    chat: { id: 123, type: "group" },
    from: { id: 123 },
    text: "/start " + new URL(link).searchParams.get("start"),
  };
  updates = [{ message }];
  await assert.rejects(bot.setup({ action: "verify" }));
  message.chat.type = "private";
  await bot.setup({ action: "verify" });
  const restarted = createBot(path, mock);
  await restarted.notify({
    delivery: restarted.key(),
    date: "2026-12-24",
    start: 600,
    end: 660,
    service: "Стрижка",
    price: "1 600 ₽",
    phone: "70000000000",
    name: "Тест",
  });
  assert.equal(messages.length, 2);
  assert.equal(messages[1].chat_id, 123);
  assert.match(messages[1].text, /10:00–11:00/);
  assert.doesNotMatch(messages[1].text, /70000000000|Тест/);
  await restarted.setup({ action: "disconnect" });
  assert.equal(restarted.status(), null);
});

test("Обложка ссылки и адрес сайта для статического хостинга", () => {
  const html = render(read(), false, "https://example.org/buro");
  assert.ok(
    html.includes(
      'property="og:image" content="https://example.org/buro/og-image.png"',
    ),
  );
  assert.ok(
    html.includes('property="og:url" content="https://example.org/buro/"'),
  );
  const png = readFileSync(root + "public/og-image.png");
  assert.equal(png.readUInt32BE(16), 1200);
  assert.equal(png.readUInt32BE(20), 630);
});
