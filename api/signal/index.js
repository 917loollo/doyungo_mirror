import crypto from "node:crypto";
import { getRoom, redisCmd, signalKey, telemetryKey } from "../_redis.js";
const allowed = new Set(["offer","answer","ice","telemetry","bye"]);
export default async function handler(req,res) {
  try {
    const code=String(req.query.code||req.body?.code||"").trim().toUpperCase();
    if (!/^[A-F0-9]{6}$/.test(code)) return res.status(400).json({error:"잘못된 방 코드입니다."});
    const room=await getRoom(code);
    if (!room || room.expiresAt<Date.now()) return res.status(404).json({error:"방이 없거나 만료되었습니다."});
    const token=String(req.query.token||req.body?.token||"");
    if (!token || token!==room.token) return res.status(401).json({error:"인증이 만료되었습니다. 방에 다시 입장하세요."});
    if (req.method==="POST") {
      const {role,type,payload}=req.body||{};
      if (!["host","viewer"].includes(role) || !allowed.has(type)) return res.status(400).json({error:"잘못된 신호 형식입니다."});
      const ttl=Math.max(60,Math.ceil((room.expiresAt-Date.now())/1000));
      if (type==="telemetry") {
        await redisCmd("SET",telemetryKey(code),JSON.stringify(payload||{}),"EX",String(ttl));
      } else {
        const msg={id:`${Date.now()}-${cryptoRandom()}`,role,type,payload:payload??null,ts:Date.now()};
        await redisCmd("RPUSH",signalKey(code),JSON.stringify(msg));
        await redisCmd("LTRIM",signalKey(code),-400,-1);
        await redisCmd("EXPIRE",signalKey(code),String(ttl));
      }
      return res.status(200).json({ok:true});
    }
    if (req.method==="GET") {
      const after=String(req.query.after||"");
      const role=String(req.query.role||"");
      if (role && !["host","viewer"].includes(role)) return res.status(400).json({error:"잘못된 역할입니다."});
      const raw=await redisCmd("LRANGE",signalKey(code),"0","-1");
      const all=(raw||[]).map(x=>{try{return JSON.parse(x)}catch{return null}}).filter(Boolean);
      let start=0;
      if(after){const idx=all.findIndex(m=>m.id===after); if(idx>=0) start=idx+1;}
      const signals=all.slice(start).filter(m=>!role||m.role!==role);
      const teleRaw=await redisCmd("GET",telemetryKey(code));
      return res.status(200).json({signals,telemetry:teleRaw?JSON.parse(teleRaw):null});
    }
    return res.status(405).json({error:"GET 또는 POST만 허용됩니다."});
  } catch(e) { console.error(e); return res.status(500).json({error:e.message||"시그널 처리 오류"}); }
}
function cryptoRandom(){return crypto.randomBytes(5).toString("hex")}
