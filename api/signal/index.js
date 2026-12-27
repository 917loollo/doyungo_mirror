import { getRoom, saveRoom } from "../_redis.js";

export default async function handler(req, res) {
  try {
    const code = String(req.query.code || req.body?.code || "").trim().toUpperCase();
    const room = await getRoom(code);

    if (!room || room.expiresAt < Date.now()) {
      return res.status(404).json({ error: "Room not found" });
    }

    if (req.method === "POST") {
      const { role, type, payload, telemetry } = req.body || {};
      if (telemetry) {
        room.telemetry = { ...telemetry, updatedAt: Date.now() };
      }
      if (type) {
        room.signals = Array.isArray(room.signals) ? room.signals : [];
        room.signals.push({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          role,
          type,
          payload,
          ts: Date.now()
        });
        if (room.signals.length > 200) {
          room.signals = room.signals.slice(-200);
        }
      }
      const ttl = Math.max(60, Math.floor((room.expiresAt - Date.now()) / 1000));
      await saveRoom(code, room, ttl);
      return res.status(200).json({ ok: true });
    }

    if (req.method === "GET") {
      const afterId = req.query.after || "";
      const role = req.query.role || "";
      const signals = Array.isArray(room.signals) ? room.signals : [];
      const idx = afterId ? signals.findIndex((m) => m.id === afterId) : -1;
      const slice = (idx >= 0 ? signals.slice(idx + 1) : signals)
        .filter((m) => !role || m.role !== role);

      return res.status(200).json({
        signals: slice,
        telemetry: room.telemetry
      });
    }

    return res.status(405).json({ error: "Method not allowed" });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Signal error" });
  }
}
