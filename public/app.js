const $ = id => document.getElementById(id);
const roomFromUrl = new URLSearchParams(location.search).get("room") || "";
let pc=null, pollTimer=null, statsTimer=null, token="", roomCode="", lastId="", pendingIce=[];
let remoteStream=null;
const status=(text,ok=false)=>{const t=$("statusText"),d=$("statusDot");if(t)t.textContent=text;if(d)d.classList.toggle("ok",ok)};
const showError=(id,msg)=>{const el=$(id);if(el)el.textContent=msg};
async function api(path,body){const r=await fetch(path,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||`요청 실패 (${r.status})`);return d;}
async function sendSignal(role,type,payload){if(!token||!roomCode)return;return api("/api/signal",{code:roomCode,token,role,type,payload});}
function stopPeer(){clearInterval(pollTimer);clearInterval(statsTimer);if(pc){pc.ontrack=null;pc.onicecandidate=null;pc.close();pc=null;}if(remoteStream){remoteStream.getTracks().forEach(t=>t.stop());remoteStream=null;}}
function setupPeer(iceServers,role){
  stopPeer(); lastId=""; pendingIce=[];
  pc=new RTCPeerConnection({iceServers,iceCandidatePoolSize:2});
  pc.onicecandidate=e=>{if(e.candidate)sendSignal(role,"ice",e.candidate.toJSON()).catch(console.error)};
  pc.onconnectionstatechange=()=>{if(!pc)return;const s=pc.connectionState;if(s==="connected")status("연결됨",true);else if(s==="failed")status("연결 실패 · TURN 설정 확인",false);else if(s==="disconnected")status("네트워크 복구 대기",false);else status(s==="connecting"?"연결 중":"신호 대기",false)};
  pc.oniceconnectionstatechange=()=>{if(pc?.iceConnectionState==="failed")status("ICE 연결 실패 · TURN 서버가 필요할 수 있습니다.",false)};
  if(role==="viewer") pc.ontrack=e=>{const v=$("remoteVideo");remoteStream=e.streams?.[0]||new MediaStream([e.track]);v.srcObject=remoteStream;v.play().catch(()=>{});status("화면 수신 중",true);};
  statsTimer=setInterval(async()=>{
    if(!pc)return;
    try {
      const stats=await pc.getStats();
      stats.forEach(r=>{
        if(r.type==="candidate-pair"&&r.state==="succeeded"&&r.currentRoundTripTime!=null&&$("rttText")) $("rttText").textContent=`${Math.round(r.currentRoundTripTime*1000)} ms`;
        if(r.type==="inbound-rtp"&&r.kind==="video") {
          if(r.framesPerSecond!=null&&$("fpsText")) $("fpsText").textContent=`${Math.round(r.framesPerSecond)} fps`;
          if(r.frameWidth&&$("resolutionText")) $("resolutionText").textContent=`${r.frameWidth}×${r.frameHeight}`;
        }
      });
    } catch(e) { console.warn("통계 조회 오류",e); }
  },1500);
  return pc;
}
async function addIce(candidate){if(!pc)return;const c=new RTCIceCandidate(candidate);if(!pc.remoteDescription){pendingIce.push(c);return;}try{await pc.addIceCandidate(c)}catch(e){console.warn("ICE candidate",e)}}
async function flushIce(){for(const c of pendingIce.splice(0)){try{await pc.addIceCandidate(c)}catch(e){console.warn(e)}}}
async function poll(role,onMessage){clearInterval(pollTimer);let busy=false;pollTimer=setInterval(async()=>{if(busy)return;busy=true;try{const u=`/api/signal?code=${encodeURIComponent(roomCode)}&token=${encodeURIComponent(token)}&role=${role}&after=${encodeURIComponent(lastId)}`;const r=await fetch(u,{cache:"no-store"});if(!r.ok)throw new Error(`신호 조회 실패 ${r.status}`);const d=await r.json();if(d.telemetry&&$("telemetryText")){const b=d.telemetry.battery==null?"--":`${Math.round(d.telemetry.battery*100)}%`;$("telemetryText").textContent=`배터리 ${b} · ${d.telemetry.network||"네트워크 정보 없음"}`;}for(const m of d.signals||[]){lastId=m.id;await onMessage(m)}}catch(e){console.warn(e)}finally{busy=false}},500)}
async function joinViewer(){showError("err","");roomCode=$("codeInput").value.trim().toUpperCase();const pin=$("pinInput").value.trim();if(!roomCode||!pin){showError("err","방 코드와 비밀번호를 입력하세요.");return;}try{const d=await api("/api/rooms/join",{code:roomCode,pin});token=d.token;const p=setupPeer(d.iceServers,"viewer");$("lobby").hidden=true;$("stage").classList.add("active");status("송출자 대기 중",false);if(d.turnConfigured===false&&location.hostname!=="localhost")$("turnNotice").hidden=false;await poll("viewer",async m=>{if(m.type==="offer"){if(p.signalingState!=="stable")return;await p.setRemoteDescription(new RTCSessionDescription(m.payload));await flushIce();const answer=await p.createAnswer();await p.setLocalDescription(answer);await sendSignal("viewer","answer",p.localDescription.toJSON());status("응답 전송 · 연결 중",false);}else if(m.type==="ice"){await addIce(m.payload)}else if(m.type==="bye"){status("송출이 종료되었습니다.",false)}})}catch(e){showError("err",e.message)}}
async function createRoom(){showError("hostErr","");const pin=$("hostPin").value.trim();try{const d=await api("/api/rooms/create",{pin});roomCode=d.code;const tokenHint=d.code;$("hostResult").hidden=false;$("codeOut").textContent=d.code;$("urlOut").textContent=d.joinUrl;$("qrImg").src=`https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=${encodeURIComponent(d.joinUrl)}`;$("hostShareBtn").disabled=false;$("hostShareBtn").dataset.room=d.code;$("hostShareBtn").dataset.pin=pin;$("hostHint").textContent="iPad에서 QR을 스캔하거나 접속 주소와 PIN을 입력하세요.";}catch(e){showError("hostErr",e.message)}}
async function startHost(){const btn=$("hostShareBtn");const code=btn.dataset.room,pin=btn.dataset.pin;if(!code)return;try{
  if(!navigator.mediaDevices?.getDisplayMedia)throw new Error("이 브라우저는 화면 공유 API를 지원하지 않습니다. 최신 iOS의 Safari에서 열어 주세요.");
  // Must be invoked directly by the user's button gesture; do not await network calls before this.
  const stream=await navigator.mediaDevices.getDisplayMedia({video:{frameRate:{ideal:30,max:60},width:{ideal:1920}},audio:false});
  roomCode=code;const join=await api("/api/rooms/join",{code,pin});token=join.token;
  const p=setupPeer(join.iceServers,"host");stream.getTracks().forEach(t=>p.addTrack(t,stream));
  stream.getVideoTracks()[0].addEventListener("ended",()=>{sendSignal("host","bye",{}).catch(()=>{});stopPeer();status("화면 공유 종료",false);btn.disabled=false;btn.textContent="화면 공유 시작";});
  const offer=await p.createOffer();await p.setLocalDescription(offer);await sendSignal("host","offer",p.localDescription.toJSON());
  await poll("host",async m=>{if(m.type==="answer"&&p.signalingState==="have-local-offer"){await p.setRemoteDescription(new RTCSessionDescription(m.payload));await flushIce();status("iPad 연결 중",false)}else if(m.type==="ice"){await addIce(m.payload)}});
  btn.disabled=true;btn.textContent="화면 공유 중 · 제어센터에서 중지 가능";
  const battery=await navigator.getBattery?.().catch(()=>null);const net=navigator.connection?.effectiveType||"Wi-Fi/모바일";
  const sendTelemetry=async()=>{await sendSignal("host","telemetry",{battery:battery?.level??null,network:net}).catch(()=>{})};sendTelemetry();setInterval(sendTelemetry,15000);
  status("방송 중 · iPad 연결 대기",true);
}catch(e){showError("hostErr",e.name==="NotAllowedError"?"화면 공유가 취소되었거나 권한이 거부되었습니다.":e.message);}}
function init(){if($("codeInput")&&roomFromUrl)$("codeInput").value=roomFromUrl.toUpperCase();$("createBtn")?.addEventListener("click",createRoom);$("hostShareBtn")?.addEventListener("click",startHost);$("joinBtn")?.addEventListener("click",joinViewer);$("exitBtn")?.addEventListener("click",()=>{stopPeer();$("stage").classList.remove("active");$("lobby").hidden=false;});$("fsBtn")?.addEventListener("click",()=>{const el=$("stage");if(!document.fullscreenElement)el.requestFullscreen?.().catch(()=>{});else document.exitFullscreen?.().catch(()=>{});});$("copyBtn")?.addEventListener("click",async()=>{try{await navigator.clipboard.writeText($("urlOut").textContent);$("copyBtn").textContent="복사 완료"}catch{}});}
init();
