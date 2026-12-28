import crypto from "node:crypto";
import { getRoom } from "../_redis.js";
export default async function handler(req,res) {
  if (req.method !== "POST") return res.status(405).json({error:"POST 요청만 허용됩니다."});
  try {
    const code=String(req.body?.code||"").trim().toUpperCase();
    const pin=String(req.body?.pin||"");
    if (!/^[A-F0-9]{6}$/.test(code)) return res.status(400).json({error:"방 코드를 확인하세요."});
    const room=await getRoom(code);
    if (!room || room.expiresAt < Date.now()) return res.status(404).json({error:"방이 없거나 만료되었습니다."});
    const actual=crypto.scryptSync(pin,room.pinSalt,32);
    const expected=Buffer.from(room.pinHash,"hex");
    if (actual.length!==expected.length || !crypto.timingSafeEqual(actual,expected)) return res.status(401).json({error:"비밀번호가 올바르지 않습니다."});
    const iceServers=[{urls:["stun:stun.l.google.com:19302","stun:stun1.l.google.com:19302"]}];
    if (process.env.TURN_URLS && process.env.TURN_USERNAME && process.env.TURN_CREDENTIAL) {
      iceServers.push({urls:process.env.TURN_URLS.split(",").map(x=>x.trim()),username:process.env.TURN_USERNAME,credential:process.env.TURN_CREDENTIAL});
    }
    return res.status(200).json({code,token:room.token,expiresAt:room.expiresAt,iceServers,turnConfigured:iceServers.length>1});
  } catch(e) { console.error(e); return res.status(500).json({error:e.message||"입장에 실패했습니다."}); }
}
