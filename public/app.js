const pathCode = location.pathname.match(/^\/room\/([A-Za-z0-9]+)/)?.[1] || "";
const codeInput = document.getElementById("codeInput");
const pinInput = document.getElementById("pinInput");
const joinBtn = document.getElementById("joinBtn");
const errEl = document.getElementById("err");
const lobby = document.getElementById("lobby");
const stage = document.getElementById("stage");
const video = document.getElementById("remoteVideo");
const statusDot = document.getElementById("statusDot");
const statusText = document.getElementById("statusText");
const rttText = document.getElementById("rttText");
const fpsText = document.getElementById("fpsText");
const telemetryText = document.getElementById("telemetryText");
const fsBtn = document.getElementById("fsBtn");

if (pathCode) codeInput.value = pathCode.toUpperCase();

let pc = null;
let pollTimer = null;
let statsTimer = null;
let lastSignalId = "";
let currentRoom = null;
let currentPin = "";

function setStatus(text, ok = false) {
  statusText.textContent = text;
  statusDot.classList.toggle("ok", ok);
}

function applyOrientationHint(width, height) {
  if (!width || !height) return;
  video.style.aspectRatio = `${width} / ${height}`;
}

async function startPeer(iceServers) {
  if (pc) pc.close();
  pc = new RTCPeerConnection({ iceServers });

  pc.ontrack = (event) => {
    video.srcObject = event.streams[0];
    const track = event.track;
    track.onmute = () => setStatus("일시 중단 / 복구 중", false);
    track.onunmute = () => setStatus("수신 중", true);
    setStatus("수신 중", true);
  };

  pc.onicecandidate = async (event) => {
    if (!event.candidate || !currentRoom) return;
    await fetch("/api/signal", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code: currentRoom,
        role: "viewer",
        type: "ice",
        payload: event.candidate
      })
    });
  };

  pc.onconnectionstatechange = async () => {
    const state = pc.connectionState;
    if (state === "connected") {
      setStatus("연결됨", true);
    } else if (state === "disconnected" || state === "failed") {
      setStatus("연결 끊김 · 재연결 중", false);
      setTimeout(() => reconnect(iceServers), 1200);
    }
  };

  clearInterval(statsTimer);
  statsTimer = setInterval(async () => {
    if (!pc) return;
    const stats = await pc.getStats();
    stats.forEach((report) => {
      if (report.type === "candidate-pair" && report.state === "succeeded" && report.currentRoundTripTime != null) {
        rttText.textContent = `${Math.round(report.currentRoundTripTime * 1000)} ms`;
      }
      if (report.type === "inbound-rtp" && report.kind === "video") {
        if (report.framesPerSecond != null) {
          fpsText.textContent = `${Math.round(report.framesPerSecond)} fps`;
        }
        applyOrientationHint(report.frameWidth, report.frameHeight);
      }
    });
  }, 1500);
}

async function reconnect(iceServers) {
  lastSignalId = "";
  await startPeer(iceServers);
}

async function pollSignals(iceServers) {
  clearInterval(pollTimer);
  pollTimer = setInterval(async () => {
    if (!currentRoom) return;
    const res = await fetch(`/api/signal?code=${encodeURIComponent(currentRoom)}&role=viewer&after=${encodeURIComponent(lastSignalId)}`);
    if (!res.ok) return;
    const data = await res.json();

    if (data.telemetry) {
      const bat = data.telemetry.battery != null ? `${Math.round(data.telemetry.battery * 100)}%` : "--%";
      const net = data.telemetry.network || "--";
      telemetryText.textContent = `배터리 ${bat} · ${net}`;
    }

    for (const msg of data.signals || []) {
      lastSignalId = msg.id;
      if (msg.type === "offer") {
        await startPeer(iceServers);
        await pc.setRemoteDescription(new RTCSessionDescription(msg.payload));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        await fetch("/api/signal", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            code: currentRoom,
            role: "viewer",
            type: "answer",
            payload: answer
          })
        });
      } else if (msg.type === "ice" && pc) {
        try { await pc.addIceCandidate(new RTCIceCandidate(msg.payload)); } catch (_) {}
      }
    }
  }, 800);
}

joinBtn.addEventListener("click", async () => {
  errEl.textContent = "";
  currentRoom = codeInput.value.trim().toUpperCase();
  currentPin = pinInput.value.trim();

  const res = await fetch("/api/rooms/join", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ code: currentRoom, pin: currentPin })
  });

  const data = await res.json();
  if (!res.ok) {
    errEl.textContent = data.error || "연결 실패";
    return;
  }

  lobby.style.display = "none";
  stage.classList.add("active");
  setStatus("신호 대기 중", false);
  await startPeer(data.iceServers);
  await pollSignals(data.iceServers);

  if (stage.requestFullscreen) {
    stage.requestFullscreen().catch(() => {});
  }
});

fsBtn.addEventListener("click", () => {
  if (!document.fullscreenElement && stage.requestFullscreen) {
    stage.requestFullscreen().catch(() => {});
  } else if (document.exitFullscreen) {
    document.exitFullscreen().catch(() => {});
  }
});
