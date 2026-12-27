const globalStore = globalThis.__DMIRROR_ROOMS__ ?? (globalThis.__DMIRROR_ROOMS__ = new Map());

export default function handler(req, res) {
  const code = String(req.query.code || req.body?.code || "").trim().toUpperCase();
  const room = globalStore.get(code);

  if (!room || room.expiresAt < Date.now()) {
    return res.status(404).json({ error: "Room not found" });
  }

  if (req.method === "POST") {
    const { role, type, payload, telemetry } = req.body || {};
    if (telemetry) {
      room.telemetry = { ...telemetry, updatedAt: Date.now() };
    }
    if (type) {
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
    return res.status(200).json({ ok: true });
  }

  if (req.method === "GET") {
    const afterId = req.query.after || "";
    const role = req.query.role || "";
    const idx = afterId ? room.signals.findIndex((m) => m.id === afterId) : -1;
    const slice = (idx >= 0 ? room.signals.slice(idx + 1) : room.signals)
      .filter((m) => !role || m.role !== role);

    return res.status(200).json({
      signals: slice,
      telemetry: room.telemetry
    });
  }

  return res.status(405).json({ error: "Method not allowed" });
}
