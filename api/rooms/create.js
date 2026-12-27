import crypto from "crypto";
import { saveRoom } from "../_redis.js";

function hashPin(code, pin) {
  return crypto.createHash("sha256").update(`${code}:${pin}`).digest("hex");
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const { pin } = req.body || {};
    if (!pin || !/^\d{4,8}$/.test(String(pin))) {
      return res.status(400).json({ error: "PIN must be 4-8 digits" });
    }

    const code = crypto.randomBytes(3).toString("hex").toUpperCase();
    const token = crypto.randomBytes(16).toString("hex");
    const expiresAt = Date.now() + 1000 * 60 * 60 * 6;

    await saveRoom(code, {
      pinHash: hashPin(code, String(pin)),
      token,
      expiresAt,
      signals: [],
      telemetry: null
    }, 21600);

    const origin = req.headers["x-forwarded-proto"] && req.headers["x-forwarded-host"]
      ? `${req.headers["x-forwarded-proto"]}://${req.headers["x-forwarded-host"]}`
      : `https://${req.headers.host}`;

    const qrPayload = JSON.stringify({ v: 2, code, origin });

    return res.status(200).json({
      code,
      token,
      expiresAt,
      joinUrl: `${origin}/room/${code}`,
      qrPayload
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Failed to create room" });
  }
}
