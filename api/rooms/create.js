import crypto from "crypto";

const globalStore = globalThis.__DMIRROR_ROOMS__ ?? (globalThis.__DMIRROR_ROOMS__ = new Map());

function hashPin(code, pin) {
  return crypto.createHash("sha256").update(`${code}:${pin}`).digest("hex");
}

export default function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const { pin } = req.body || {};
  if (!pin || !/^\d{4,8}$/.test(String(pin))) {
    return res.status(400).json({ error: "PIN must be 4-8 digits" });
  }

  const code = crypto.randomBytes(3).toString("hex").toUpperCase();
  const token = crypto.randomBytes(16).toString("hex");
  const expiresAt = Date.now() + 1000 * 60 * 60 * 6;

  globalStore.set(code, {
    pinHash: hashPin(code, String(pin)),
    token,
    expiresAt,
    signals: [],
    telemetry: null
  });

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
}
