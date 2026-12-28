function config() {
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  if (!url || !token) throw new Error("Upstash Redis 환경 변수가 없습니다. Vercel Storage에서 Redis를 연결하세요.");
  return { url: url.replace(/\/$/, ""), token };
}

export async function redisCmd(...args) {
  const { url, token } = config();
  const response = await fetch(url, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(args),
    cache: "no-store"
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || payload.error) throw new Error(payload.error || `Redis 요청 실패 (${response.status})`);
  return payload.result;
}

export async function getRoom(code) {
  const raw = await redisCmd("GET", `dmirror:room:${code}`);
  return raw ? JSON.parse(raw) : null;
}
export async function saveRoom(code, room, ttl=21600) {
  await redisCmd("SET", `dmirror:room:${code}`, JSON.stringify(room), "EX", String(ttl));
}
export const signalKey = code => `dmirror:signals:${code}`;
export const telemetryKey = code => `dmirror:telemetry:${code}`;
