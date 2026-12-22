import {
  readFileSync,
  writeFileSync,
  renameSync,
  mkdirSync,
  existsSync,
  unlinkSync,
} from "node:fs";
import { randomBytes } from "node:crypto";
import { root } from "./render.js";
const configPath = root + ".schedule/telegram.json";
const id = () => randomBytes(18).toString("hex");
const clock = (n) =>
  [Math.floor(n / 60), n % 60].map((x) => String(x).padStart(2, "0")).join(":");
export function notification(v) {
  return [
    "Бюро стрижек · Новая запись с сайта",
    v.date.split("-").reverse().join(".") +
      " · " +
      clock(v.start) +
      "–" +
      clock(v.end) +
      " МСК",
    v.service + " · " + v.price,
  ].join("\n");
}
async function request(token, method, params = {}) {
  try {
    const r = await fetch(
      "https://api.telegram.org/bot" + token + "/" + method,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(params),
        redirect: "error",
        signal: AbortSignal.timeout(9000),
      },
    );
    const body = await r.json();
    if (r.ok && body.ok) return body.result;
  } catch {}
  throw Error(
    "Telegram не ответил. Проверь подключение, токен и доступ бота к чату.",
  );
}
export function createBot(path = configPath, call = request) {
  let config = existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : null,
    pair = null;
  const send = (c, text) =>
    call(c.token, "sendMessage", { chat_id: c.chat, text });
  return {
    status() {
      return config ? { username: config.username } : null;
    },
    key() {
      return config?.key;
    },
    async notify(v) {
      if (config && v.delivery === config.key)
        await send(config, notification(v));
    },
    async setup({ action, token }) {
      if (action === "disconnect") {
        if (existsSync(path)) unlinkSync(path);
        config = pair = null;
        return { ok: true };
      }
      if (action === "connect") {
        if (
          config ||
          typeof token !== "string" ||
          !/^\d{5,16}:[\w-]{25,100}$/.test(token)
        )
          throw Error("Проверь токен от BotFather.");
        const { username } = await call(token, "getMe");
        if (!/^[a-zA-Z0-9_]+$/.test(username))
          throw Error("Не удалось определить бота.");
        pair = { token, username, code: id(), expires: Date.now() + 600000 };
        return { link: "https://t.me/" + username + "?start=" + pair.code };
      }
      if (action === "verify") {
        const p = pair;
        if (!p || Date.now() > p.expires)
          throw Error("Ссылка истекла. Начни подключение заново.");
        const updates = await call(p.token, "getUpdates", {
          limit: 100,
          timeout: 0,
          allowed_updates: ["message"],
        });
        const msg = updates
          .map((u) => u.message)
          .find(
            (m) =>
              m?.chat?.type === "private" &&
              m.from?.id === m.chat.id &&
              m.text === "/start " + p.code,
          );
        if (!msg || pair !== p)
          throw Error(
            "Открой ссылку и нажми «Старт» в личном чате с ботом. Затем повтори проверку.",
          );
        const next = {
          username: p.username,
          token: p.token,
          chat: msg.chat.id,
          key: id(),
        };
        await send(
          next,
          "Бюро стрижек · Уведомления о новых записях подключены.",
        );
        if (pair !== p) throw Error("Подключение прервано.");
        mkdirSync(root + ".schedule/", { recursive: true, mode: 0o700 });
        writeFileSync(path + ".tmp", JSON.stringify(next), { mode: 0o600 });
        renameSync(path + ".tmp", path);
        config = next;
        pair = null;
        return { ok: true };
      }
      if (action === "test" && config) {
        await send(
          config,
          "Бюро стрижек · Проверка уведомлений. Всё работает.",
        );
        return { ok: true };
      }
      throw Error("Сначала подключи Telegram.");
    },
  };
}
