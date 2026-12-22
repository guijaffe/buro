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
  async function start() {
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
  await start();
  const get = (path) => fetch(origin + "/api/" + path).then((r) => r.json());
  const post = (path, body) =>
    fetch(origin + "/api/" + path, {
      method: "POST",
      headers: { origin, "X-Buro": "editor" },
      body,
    });
  for (const name of ["style.css", "album.js"]) {
    const response = await fetch(origin + "/" + name);
    assert.equal(response.status, 200);
    assert.equal(await response.text(), assets["/" + name]());
  }
  const { data, version } = await get("state");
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
  await start();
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
  assert.equal(readFileSync(cwd + "/dist/index.html", "utf8"), render(initial));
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
