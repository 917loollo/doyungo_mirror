function getRedisConfig() {
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  if (!url || !token) {
    throw new Error("Missing Redis env vars: set UPSTASH_REDIS_REST_URL & UPSTASH_REDIS_REST_TOKEN (or KV_REST_API_URL & KV_REST_API_TOKEN)");
  }
  return { url: url.replace(/\/$/, ""), token };
}

export async function redisCmd(...args) {
  const { url, token } = getRedisConfig();
  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(args)
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Redis error (${res.status}): ${text}`);
  }
  const data = await res.json();
  return data.result;
}

export async function getRoom(code) {
  const raw = await redisCmd("GET", `dmirror:room:${code}`);
  return raw ? JSON.parse(raw) : null;
}

export async function saveRoom(code, room, ttlSeconds = 21600) {
  await redisCmd("SET", `dmirror:room:${code}`, JSON.stringify(room), "EX", String(ttlSeconds));
}
