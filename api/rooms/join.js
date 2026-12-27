import crypto from "crypto";

const globalStore = globalThis.__DMIRROR_ROOMS__ ?? (globalThis.__DMIRROR_ROOMS__ = new Map());

function hashPin(code, pin) {
  return crypto.createHash("sha256").update(`${code}:${pin}`).digest("hex");
}

export default function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const { code, pin } = req.body || {};
  const normalized = String(code || "").trim().toUpperCase();
  const room = globalStore.get(normalized);

  if (!room || room.expiresAt < Date.now()) {
    return res.status(404).json({ error: "Room not found or expired" });
  }

  if (room.pinHash !== hashPin(normalized, String(pin || ""))) {
    return res.status(401).json({ error: "Invalid PIN" });
  }

  const iceServers = [
    { urls: "stun:stun.l.google.com:19302" }
  ];

  if (process.env.TURN_URLS && process.env.TURN_USERNAME && process.env.TURN_CREDENTIAL) {
    iceServers.push({
      urls: process.env.TURN_URLS.split(",").map((s) => s.trim()),
      username: process.env.TURN_USERNAME,
      credential: process.env.TURN_CREDENTIAL
    });
  }

  return res.status(200).json({
    code: normalized,
    token: room.token,
    iceServers,
    telemetry: room.telemetry
  });
}
