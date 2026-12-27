# D-MIRROR 2.0 (Vercel Edition)

iPhone(ReplayKit) 화면을 iPad Air M4 Safari에서 실시간으로 수신하는 **D-MIRROR 2.0** 전체 배포 패키지입니다.

## 포함된 파일
- `vercel.json`: `/room/:code` 및 `/host` 라우팅, API 캐시 방지
- `api/rooms/create.js`: 방 코드 생성, PIN 해시 저장, QR payload 발급
- `api/rooms/join.js`: PIN 검증 및 STUN/TURN ICE 서버 설정 반환
- `api/signal/index.js`: WebRTC Offer/Answer/ICE 시그널링 및 배터리/네트워크 텔레메트리 중계
- `public/index.html`: **통합 UI** (방 만들기 / 화면 수신 / 미디어 캐스팅 탭)
- `public/host.html`: iPhone 전용 방 생성 독립 페이지 (`/host`)
- `public/app.js`: WebRTC 수신, 자동 회전 대응, RTT/FPS 표시, 연결 끊김 자동 복구

## 배포 방법
1. 압축 해제 후 `d-mirror-2` 폴더에서 `vercel --prod` 실행
2. 서로 다른 네트워크(5G ↔ Wi-Fi) 연결 시 Vercel 환경 변수 등록:
   - `TURN_URLS`
   - `TURN_USERNAME`
   - `TURN_CREDENTIAL`
