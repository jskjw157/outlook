# Outlook Mobile PDF Viewer PoC

Outlook Mobile Add-in에서 PDF 렌더링 방식을 검증하기 위한 PoC (Proof of Concept) 프로젝트입니다.

## 테스트 결과 요약

| 테스트 케이스 | 방식 | iOS | Android |
|---------------|------|-----|---------|
| TC-1 | Native iframe | ✅ | ❌ |
| TC-1b | Native embed | ✅ | ❌ |
| TC-2 | iOS iframe | ✅ | - |
| TC-2b | iOS embed | ✅ | - |
| TC-3 | PDF.js (No CORS) | ❌ | ❌ |
| TC-4 | PDF.js (With CORS) | ✅ | ✅ |
| TC-5 | openBrowserWindow API | ❌ | ❌ |
| TC-6 | Memory Stress Test | ✅ | ✅ |

**권장 솔루션**: CORS 헤더가 설정된 PDF 서버 + PDF.js

---

## 테스트 방법

### 1단계: 사전 준비

#### 필수 소프트웨어
- Node.js 18 이상
- npm 9 이상

#### 설치

```bash
# 프로젝트 디렉토리로 이동
cd outlook-mobile-pdf-poc

# 의존성 설치
npm install

# HTTPS 인증서 생성 (처음 한 번만)
npx office-addin-dev-certs install
```

---

### 2단계: 서버 실행

테스트를 위해 **2개의 서버**를 동시에 실행해야 합니다.

#### 터미널 1: Add-in 서버 (HTTPS, 포트 3000)

```bash
cd outlook-mobile-pdf-poc
npm run dev-server
```

성공 시 출력:
```
webpack 5.x.x compiled successfully
Server started on https://localhost:3000
```

#### 터미널 2: PDF 테스트 서버 (HTTP, 포트 3001)

```bash
cd outlook-mobile-pdf-poc/test-server
npm install  # 처음 한 번만
npm start
```

성공 시 출력:
```
PDF Test Server running on http://localhost:3001
Endpoints:
  - /pdf/cors-enabled/:filename (CORS enabled)
  - /pdf/no-cors/:filename (No CORS)
  - /pdf/iframe-blocked/:filename (X-Frame-Options: DENY)
```

---

### 3단계: 데스크톱 브라우저 테스트

#### 테스트 페이지 열기

1. 브라우저에서 열기: **https://localhost:3000/taskpane.html**
2. "연결이 안전하지 않음" 경고가 나오면 "고급" → "localhost로 이동" 클릭
3. 메인 페이지에서 각 테스트 케이스 버튼 클릭

#### 각 테스트 케이스 실행

| 버튼 | 테스트 내용 | 예상 결과 (브라우저) |
|------|-------------|---------------------|
| **TC-1: Android iframe** | iframe으로 PDF 로드 | ✅ PDF 표시됨 |
| **TC-1b: Android embed** | embed 태그로 PDF 로드 | ✅ PDF 표시됨 |
| **TC-2: iOS iframe** | iOS용 iframe 테스트 | ✅ PDF 표시됨 |
| **TC-2b: iOS embed** | iOS용 embed 테스트 | ✅ PDF 표시됨 |
| **TC-3: PDF.js No CORS** | CORS 없는 서버에서 PDF.js 로드 | ❌ CORS 에러 발생 |
| **TC-4: PDF.js CORS** | CORS 설정된 서버에서 PDF.js 로드 | ✅ PDF 렌더링됨 |
| **TC-5: API Test** | openBrowserWindow API 테스트 | ⚠️ API 사용 불가 (브라우저) |
| **TC-6: Memory Stress** | 메모리 스트레스 테스트 | ✅ 메모리 모니터링 확인 |

#### 테스트 케이스 상세 설명

**TC-1, TC-1b (Native iframe/embed)**
- 브라우저 내장 PDF 뷰어 사용
- iOS Safari/WKWebView: 동작함
- Android WebView: 동작 안 함 (빈 화면)

**TC-3 (PDF.js No CORS)**
- CORS 헤더 없는 서버에서 PDF 로드 시도
- 콘솔에 다음과 같은 에러 발생:
  ```
  Access to fetch at 'http://localhost:3001/pdf/no-cors/sample.pdf'
  from origin 'https://localhost:3000' has been blocked by CORS policy
  ```

**TC-4 (PDF.js With CORS)**
- CORS 헤더가 설정된 서버에서 PDF 로드
- PDF.js가 PDF를 canvas에 렌더링
- iOS/Android 모두 동작

**TC-5 (openBrowserWindow API)**
- Office.context.ui.openBrowserWindow API 테스트
- 브라우저에서는 API가 undefined
- Outlook 모바일에서도 사용 불가

**TC-6 (Memory Stress Test)**
- Stream IO 기반 메모리 스트레스 테스트
- JavaScript Heap 메모리 한계 검증
- 1MB ~ 500MB 범위 테스트 가능
- `performance.memory` API로 실시간 모니터링 (Chrome 계열만 지원)

---

### 4단계: 모바일 디바이스 테스트 (선택)

모바일 디바이스에서 실제 테스트하려면 추가 설정이 필요합니다.

#### 4-1. ngrok 설정

로컬 서버를 인터넷에서 접근 가능하게 만듭니다:

**⭐ 중요**: ngrok 무료 플랜은 1개 터널만 지원합니다. PDF 서버는 webpack proxy로 자동 연결되므로 ngrok은 1개만 필요합니다.

```bash
# ngrok 설치 (처음 한 번만)
npm install -g ngrok

# Add-in 서버 터널링 (PDF 서버는 자동 프록시됨)
ngrok http https://localhost:3000
```

ngrok 출력에서 `Forwarding` URL 복사:
```
Forwarding  https://abc123.ngrok-free.app -> https://localhost:3000
```

#### 4-2. 모바일용 인증서 설치

**iOS:**
1. `~/.office-addin-dev-certs/localhost.crt` 파일을 이메일로 전송
2. 기기에서 첨부파일 탭 → 프로필 설치
3. 설정 → 일반 → 정보 → 인증서 신뢰 설정 → localhost 활성화

**Android:**
1. `.crt` 파일을 기기로 전송
2. 설정 → 보안 → 저장소에서 설치
3. 인증서 유형: "VPN 및 앱"

#### 4-3. manifest.xml URL 수정

`manifest.xml`에서 localhost URL을 ngrok URL로 변경:

```xml
<!-- 변경 전 -->
<SourceLocation DefaultValue="https://localhost:3000/taskpane.html"/>

<!-- 변경 후 -->
<SourceLocation DefaultValue="https://abc123.ngrok.io/taskpane.html"/>
```

#### 4-4. Outlook에 Add-in 사이드로드

1. https://outlook.office.com/mail 접속
2. 설정 ⚙️ → 통합 앱 → 사용자 지정 앱 업로드
3. `manifest.xml` 파일 업로드
4. 모바일 Outlook 앱에서 이메일 열기
5. ... 메뉴 → PDF Viewer 선택

자세한 내용은 [MOBILE_TESTING_GUIDE.md](MOBILE_TESTING_GUIDE.md) 참조.

---

## 프로젝트 구조

```
outlook-mobile-pdf-poc/
├── src/
│   ├── taskpane/
│   │   ├── taskpane.html      # 메인 UI (테스트 버튼)
│   │   ├── taskpane.ts        # 플랫폼 감지 & 네비게이션
│   │   └── taskpane.css       # 스타일
│   ├── testcases/
│   │   ├── tc1-android-iframe.html
│   │   ├── tc1b-android-embed.html
│   │   ├── tc2-ios-iframe.html
│   │   ├── tc2b-ios-embed.html
│   │   ├── tc3-pdfjs-no-cors.html
│   │   ├── tc4-pdfjs-cors.html
│   │   ├── tc5-api-test.html
│   │   └── tc6-memory-stress.html
│   └── commands/
│       └── commands.ts
├── test-server/
│   ├── server.js              # Express 서버 (CORS, Stream 엔드포인트)
│   ├── __tests__/             # 서버 유닛 테스트 (33개)
│   ├── pdfs/                   # 샘플 PDF 파일
│   └── urls.md                 # 엔드포인트 문서
├── e2e/
│   └── tc6-memory-stress.spec.ts  # E2E 테스트 (31개)
├── test-results/
│   └── desktop/               # 데스크톱 테스트 스크린샷
├── assets/                     # Add-in 아이콘
├── manifest.xml               # 모바일 지원 매니페스트
├── webpack.config.js
├── package.json
├── RESULTS.md                 # 테스트 결과
├── RECOMMENDATIONS.md         # 아키텍처 권장사항
├── EDGE_CASES.md              # 에러 처리 가이드
├── LESSONS_LEARNED.md         # 학습 내용
├── MOBILE_TESTING_GUIDE.md    # 모바일 테스트 상세 가이드
└── README.md                  # 이 파일
```

---

## PDF 테스트 서버 엔드포인트

| 엔드포인트 | CORS | 용도 |
|------------|------|------|
| `/pdf/cors-enabled/:file` | ✅ 전체 | PDF.js 테스트 |
| `/pdf/no-cors/:file` | ❌ 없음 | CORS 실패 테스트 |
| `/pdf/iframe-blocked/:file` | X-Frame-Options: DENY | iframe 차단 테스트 |
| `/stream/stress-test/:sizeMB` | ✅ 전체 | 메모리 스트레스 테스트 |
| `/stream/pdf/:filename` | ✅ 전체 | PDF 스트리밍 테스트 |

---

## 주요 발견 사항

1. **iOS (WKWebView)**: iframe/embed로 네이티브 PDF 렌더링 가능
2. **Android (WebView)**: 네이티브 PDF 지원 안 됨 - PDF.js 필수
3. **PDF.js**: CORS 헤더 있을 때 iOS/Android 모두 동작
4. **openBrowserWindow API**: Outlook 모바일에서 사용 불가

---

## npm 스크립트

```bash
# 개발
npm run build        # 프로덕션 빌드
npm run dev-server   # 개발 서버 시작
npm run start        # dev-server와 동일
npm run lint         # ESLint 실행

# 테스트
npm test             # 서버 유닛 테스트 (33개)
npm run test:coverage # 커버리지 리포트 포함
npm run test:e2e     # E2E 테스트 전체
npm run test:e2e:tc6 # TC-6 E2E 테스트만 (31개)
npm run test:e2e:ui  # Playwright UI 모드
```

---

## 문제 해결

### "연결이 안전하지 않음" 경고

HTTPS 인증서가 자체 서명이므로 브라우저에서 경고가 나옵니다.
"고급" → "localhost로 이동"을 클릭하세요.

### PDF 테스트 서버 연결 안 됨

```bash
# 서버가 실행 중인지 확인
curl http://localhost:3001/pdf/cors-enabled/sample.pdf
```

### TC-3에서 PDF가 로드됨 (에러가 안 남)

브라우저가 같은 도메인이면 CORS 검사를 하지 않습니다.
반드시 `https://localhost:3000`에서 테스트하세요.

### 모바일에서 Add-in이 안 보임

1. manifest.xml에 `<MobileFormFactor>` 섹션이 있는지 확인
2. Outlook 앱을 완전히 종료 후 재시작
3. Add-in을 제거하고 다시 사이드로드

---

## 관련 문서

- [RESULTS.md](RESULTS.md) - 상세 테스트 결과
- [RECOMMENDATIONS.md](RECOMMENDATIONS.md) - 구현 권장사항
- [EDGE_CASES.md](EDGE_CASES.md) - 에러 처리 & 폴백
- [LESSONS_LEARNED.md](LESSONS_LEARNED.md) - 학습 내용
- [MOBILE_TESTING_GUIDE.md](MOBILE_TESTING_GUIDE.md) - 모바일 테스트 상세 가이드
- [E2E_TESTING_QUICKSTART.md](E2E_TESTING_QUICKSTART.md) - E2E 테스트 퀵스타트 가이드

---

## 참고 자료

- [Office Add-ins 공식 문서](https://docs.microsoft.com/office/dev/add-ins/)
- [PDF.js 공식 문서](https://mozilla.github.io/pdf.js/)
- [Outlook Mobile Add-ins](https://docs.microsoft.com/outlook/add-ins/outlook-mobile-addins)

---

## 라이선스

MIT
