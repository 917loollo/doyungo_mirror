# D-MIRROR 2.0 (Vercel + Upstash Redis Edition)

iPhone(ReplayKit) 화면을 iPad Air M4 Safari에서 실시간으로 수신하는 **D-MIRROR 2.0 (v3)** 배포 패키지입니다.
이제 Upstash Redis(또는 Vercel KV)를 사용해 서버리스 인스턴스가 바뀌어도 방 코드·PIN·시그널링이 유지됩니다.

## 필수 환경 변수 (Vercel Settings → Environment Variables)
Vercel Storage에서 Upstash Redis를 연결하면 자동으로 생성되거나, 아래 둘 중 한 세트를 직접 넣으면 됩니다.
- `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN`
- 또는 `KV_REST_API_URL` / `KV_REST_API_TOKEN`

## 선택 환경 변수 (외부망 5G ↔ Wi-Fi 연결용)
- `TURN_URLS`
- `TURN_USERNAME`
- `TURN_CREDENTIAL`

## 배포 방법
1. 압축 해제 후 `d-mirror-2` 폴더에서 `vercel --prod` 실행
2. Vercel 대시보드에서 Storage → Upstash Redis 연결 (또는 위 환경 변수 등록)
3. Redeploy 실행
