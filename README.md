# Soccer Table

React Native (Expo) 앱으로 EPL, K 리그 1 순위표와 경기 일정·결과를 보여줍니다.

## 구조

```
android/   # expo prebuild로 생성된 Android 네이티브 프로젝트
assets/    # 아이콘, 스플래시 이미지
dist/      # export 빌드 산출물 (git에는 폴더만 유지)
src/       # 앱 소스 (API, 화면, 컴포넌트)
```

## 데이터 API

[Football-Charts API](https://www.football-charts.com/developers)를 사용합니다.

- 무료 키 없이도 하루 25회(IP 기준) 호출 가능 → **429 시** `.env`에 키 설정 권장
- 무료 키 발급 시 이메일당 하루 200회
- 앱은 리그당 20분 캐시 + 탭 포커스 시에만 로드해 호출 수를 줄입니다
- EPL (`premier`), K League 1 (`korea1`) 지원

`.env`에 키를 넣습니다 (`app.config.ts`가 빌드 시 `extra`로 주입):

```bash
cp .env.example .env
# EXPO_PUBLIC_FOOTBALL_CHARTS_API_KEY=fc_...
npm start -- --clear
```

화면 상단에 **「Football-Charts API 키 사용 중」** 이 보이면 정상입니다.  
`한도 초과`가 계속 나오면 Metro/앱을 완전히 재시작하세요.

## 실행

```bash
npm install
npm start
```

### 앱 아이콘 (중요)

**Expo Go**로 열면 홈 화면 아이콘은 항상 **Expo Go 로고**입니다. 커스텀 아이콘(`assets/icon.png`)은 **네이티브 빌드**에서만 보입니다.

```bash
npm run android   # 기기/에뮬레이터에 Soccer Table 앱 설치 (커스텀 아이콘 적용)
```

아이콘을 바꾼 뒤에는 `npm run prebuild:android` 후 다시 `npm run android` 하세요.

웹 export (산출물은 `dist/`):

```bash
npx expo export --output-dir dist
```

## 기능

- 상단 탭: EPL · K 리그 1 (칩 스타일)
- 리그 순위표 (승점, 득실차)
- 오늘 경기가 있으면 결과/예정 시간 표시, 없으면 다음 경기 안내

## EAS Build (클라우드 빌드)

Expo 프로젝트: `@mike008/soccer-table` (`app.config.ts`의 `extra.eas.projectId`).

```bash
npm install -g eas-cli@latest   # 전역 `eas`가 18.x면 env:set 등이 없을 수 있음
eas login
```

또는 최신 CLI만 쓰려면: `npx eas-cli@latest build` (아래 `eas` 대신 동일하게 붙이기).

### API 키 (빌드 시 필수)

로컬 `.env`는 EAS에 업로드되지 않습니다. 프로젝트 환경 변수로 등록하세요 (`--environment`는 콤마 한 덩어리가 아니라 플래그를 여러 번):

```bash
eas env:create \
  --name EXPO_PUBLIC_FOOTBALL_CHARTS_API_KEY \
  --value "fc_여기에_키" \
  --environment preview \
  --environment production \
  --visibility plaintext
```

환경마다 한 번씩 등록해도 됩니다: `eas env:create preview --name ... --value ... --visibility plaintext`

### 빌드 프로필

| 프로필 | 용도 |
|--------|------|
| `preview` | 내부 배포 (Android APK, iOS 기기 설치) |
| `production` | 스토어 제출용 (Android AAB, `versionCode` 자동 증가) |

```bash
npm run eas:preview:android    # 테스터용 APK
npm run eas:preview:ios
npm run eas:production         # 스토어용
npm run eas:submit             # 빌드 후 스토어 제출
```

`android/` 폴더가 저장소에 있으므로, 아이콘·권한 등 네이티브 설정을 바꾼 뒤에는 `npm run prebuild:android`로 동기화한 다음 커밋하세요. iOS는 `ios/`가 없어 EAS가 클라우드에서 prebuild합니다.

## 참고

- API 시간은 UTC 기준이며, 경기 시간은 제공 데이터 그대로 표시합니다.
- 타 API(football-data.org 등)로 바꾸려면 `src/api/` 레이어만 교체하면 됩니다.