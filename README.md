# D-MIRROR 2.0 (Vercel Edition)

iPhone(ReplayKit) 화면을 iPad Air M4 Safari에서 실시간으로 수신하는 **D-MIRROR 2.0** Vercel 배포 패키지입니다.

## 구조
- **Vercel Serverless API** (`api/rooms/create.js`, `api/rooms/join.js`, `api/signal/index.js`): 방 생성, 비밀번호 인증, QR payload 발급, WebRTC 시그널링 및 텔레메트리(배터리/네트워크) 중계
- **수신 웹 UI** (`public/index.html`, `public/app.js`): Apple 스타일 다크 글래스 UI, 전체화면, RTT/FPS 표시, 화면 회전 자동 대응, 연결 끊김 자동 복구
- **영상 전송 경로**: WebRTC (STUN/TURN)

## 배포 방법
1. Vercel CLI 설치 후 프로젝트 폴더에서 `vercel --prod` 실행
2. Vercel 프로젝트 환경 변수 등록 (서로 다른 네트워크에서 안정적인 연결을 위해 권장):
   - `TURN_URLS`
   - `TURN_USERNAME`
   - `TURN_CREDENTIAL`
