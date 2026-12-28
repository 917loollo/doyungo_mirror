import crypto from "node:crypto";
import { saveRoom } from "../_redis.js";

const hashPin = (pin, salt) => crypto.scryptSync(String(pin), salt, 32).toString("hex");
export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "POST 요청만 허용됩니다." });
  try {
    const pin = String(req.body?.pin || "");
    if (!/^\d{4,8}$/.test(pin)) return res.status(400).json({ error: "비밀번호는 숫자 4~8자리로 입력하세요." });
    const code = crypto.randomBytes(4).toString("hex").slice(0,6).toUpperCase();
    const token = crypto.randomBytes(32).toString("hex");
    const pinSalt = crypto.randomBytes(16).toString("hex");
    const expiresAt = Date.now() + 6 * 60 * 60 * 1000;
    await saveRoom(code, { token, pinSalt, pinHash: hashPin(pin,pinSalt), expiresAt }, 21600);
    const proto = req.headers["x-forwarded-proto"] || "https";
    const host = req.headers["x-forwarded-host"] || req.headers.host;
    const origin = `${proto}://${host}`;
    return res.status(200).json({ code, expiresAt, joinUrl: `${origin}/?room=${code}`, hostUrl: `${origin}/host?room=${code}` });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: e.message || "방 생성에 실패했습니다." });
  }
}
