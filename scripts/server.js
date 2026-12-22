import { assets } from "./assets.js";
import http from "node:http";
import {
  readFileSync,
  writeFileSync,
  renameSync,
  mkdirSync,
  readdirSync,
} from "node:fs";
import { spawn } from "node:child_process";
import { randomUUID, createHash } from "node:crypto";
import { read, render, root } from "./render.js";

const port = Number(process.env.PORT || 5186);
const url = "http://127.0.0.1:" + port;
const open = () => {
  if (process.argv.includes("--open") && process.platform === "darwin")
    spawn("open", [url + "/admin"]);
};
const mime = {
  html: "text/html; charset=utf-8",
  js: "text/javascript; charset=utf-8",
  css: "text/css",
  ttf: "font/ttf",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  png: "image/png",
};
const backupDir = root + ".backups/";
const version = () =>
  createHash("sha256")
    .update(readFileSync(root + "content.json"))
    .digest("hex");
const photos = () =>
  readdirSync(root + "public").filter((n) =>
    /^[\w-]+\.(jpg|jpeg|png|webp)$/i.test(n),
  );
function snapshot() {
  return {
    data: read(),
    version: version(),
    photos: photos(),
    history: readdirSync(backupDir)
      .filter((n) => /^\d+\.json$/.test(n))
      .sort()
      .reverse()
      .slice(0, 30),
  };
}
function checkShape(data, sample) {
  if (typeof sample === "string") {
    if (typeof data !== "string") throw Error("Проверьте текстовые поля.");
    return;
  }
  if (Array.isArray(sample)) {
    if (!Array.isArray(data) || !data.length)
      throw Error("Оставьте хотя бы один элемент.");
    for (const item of data) checkShape(item, sample[0]);
  } else
    for (const key of Object.keys(sample)) checkShape(data[key], sample[key]);
}
function upload(buffer) {
  let ext;
  if (buffer.subarray(0, 3).toString("hex") === "ffd8ff") ext = "jpg";
  if (buffer.subarray(0, 8).toString("hex") === "89504e470d0a1a0a") ext = "png";
  if (
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP"
  )
    ext = "webp";
  if (!ext) throw Error("Выберите JPEG, PNG или WebP.");
  const name =
    "photo-" +
    createHash("sha256").update(buffer).digest("hex").slice(0, 16) +
    "." +
    ext;
  writeFileSync(root + "public/" + name, buffer);
  return name;
}
mkdirSync(backupDir, { recursive: true });
const server = http.createServer(async (req, res) => {
  const send = (body, type = "text/plain; charset=utf-8", status = 200) => {
    res.writeHead(status, {
      "Content-Type": type,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "SAMEORIGIN",
    });
    res.end(body);
  };
  const json = (obj) => send(JSON.stringify(obj), "application/json");
  const host = req.headers.host;
  if (!["127.0.0.1:" + port, "localhost:" + port].includes(host))
    return send("Forbidden", undefined, 403);
  const path = req.url.split("?")[0];
  try {
    if (req.method === "GET") {
      if (Object.hasOwn(assets, path))
        return send(assets[path](), mime[path.split(".").pop()]);
      if (path === "/") return send(render(read()), mime.html);
      if (path === "/api/state") return json(snapshot());
      if (path === "/api/health") return json({ app: "buro-local", root });
      if (/^\/api\/history\/\d+\.json$/.test(path))
        return send(
          readFileSync(backupDir + path.split("/").pop()),
          "application/json",
        );
      const file =
        path === "/admin" || path === "/admin/"
          ? "editor/index.html"
          : /^\/editor\/[\w-]+\.(js|css)$/.test(path)
            ? path.slice(1)
            : /^\/[\w-]+\.(ttf|css|js|jpg|jpeg|webp|png)$/i.test(path)
              ? "public" + path
              : null;
      if (file)
        return send(
          readFileSync(root + file),
          mime[file.split(".").pop().toLowerCase()],
        );
    }
    if (req.method === "POST") {
      if (
        req.headers.origin !== "http://" + host ||
        req.headers["x-buro"] !== "editor"
      )
        return send("Forbidden", undefined, 403);
      const chunks = [];
      let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > 12 * 1024 * 1024)
          return send("Максимальный размер файла — 12 МБ.", undefined, 413);
        chunks.push(chunk);
      }
      const bytes = Buffer.concat(chunks);
      if (path === "/api/photo") return json({ name: upload(bytes) });
      const { data, version: expected } = JSON.parse(bytes);
      checkShape(data, read());
      const html = render(data);
      if (path === "/api/preview") return send(html, mime.html);
      if (path === "/api/save") {
        if (expected !== version())
          return send(
            "Сайт уже изменён в другой вкладке. Обновите страницу и повторите правки.",
            undefined,
            409,
          );
        const file = root + "content.json",
          tmp = file + "." + randomUUID() + ".tmp";
        writeFileSync(backupDir + Date.now() + ".json", readFileSync(file));
        writeFileSync(tmp, JSON.stringify(data, null, 2) + "\n");
        renameSync(tmp, file);
        return json(snapshot());
      }
    }
    send("Не найдено", undefined, 404);
  } catch (error) {
    if (error.code === "ENOENT") return send("Файл не найден", undefined, 404);
    send(error.message, undefined, 400);
  }
});
server.on("error", async (error) => {
  if (error.code === "EADDRINUSE") {
    const info = await fetch(url + "/api/health", {
      signal: AbortSignal.timeout(1500),
    })
      .then((r) => r.json())
      .catch(() => null);
    if (info?.app === "buro-local" && info.root === root) {
      console.log("Бюро уже запущено", url + "/admin");
      open();
      return;
    }
    console.error("Порт занят. Запустите PORT=" + (port + 1) + " npm start");
    process.exitCode = 1;
    return;
  }
  throw error;
});
server.listen(port, "127.0.0.1", () => {
  console.log(
    "Сайт    " +
      url +
      "\nРедактор " +
      url +
      "/admin\nДля остановки нажмите Ctrl+C",
  );
  open();
});
