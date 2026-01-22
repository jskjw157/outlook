# 모바일 디바이스 테스트 가이드

Outlook Mobile PDF Viewer PoC를 실제 iOS/Android 디바이스에서 테스트하는 방법을 설명합니다.

---

## 목차

1. [사전 준비사항](#1-사전-준비사항)
2. [개발 서버 설정](#2-개발-서버-설정)
3. [ngrok 터널 설정](#3-ngrok-터널-설정)
4. [HTTPS 인증서 설치](#4-https-인증서-설치)
5. [Outlook에 Add-in 사이드로드](#5-outlook에-add-in-사이드로드)
6. [테스트 케이스 실행](#6-테스트-케이스-실행)
7. [결과 수집 방법](#7-결과-수집-방법)
8. [문제 해결](#8-문제-해결)

---

## 1. 사전 준비사항

### 하드웨어

| 항목 | iOS 테스트 | Android 테스트 |
|------|-----------|---------------|
| **테스트 디바이스** | iPhone 12 이상 | Galaxy S21 이상 |
| **OS 버전** | iOS 16+ | Android 12+ |
| **개발 PC** | Mac (권장) 또는 Windows | Windows 또는 Mac |
| **연결 케이블** | Lightning/USB-C | USB-C |

### 소프트웨어

| 항목 | 용도 | 설치 방법 |
|------|-----|----------|
| **Node.js 18+** | 서버 실행 | https://nodejs.org |
| **ngrok** | 외부 접근 터널 | `npm install -g ngrok` |
| **Outlook 앱** | 테스트 대상 | App Store / Play Store |
| **Safari (Mac)** | iOS 디버깅 | Mac 기본 설치 |
| **Chrome** | Android 디버깅 | https://chrome.google.com |

### 계정 요구사항

- **Microsoft 365 계정**: Outlook 앱 로그인용
- **ngrok 계정** (무료): https://ngrok.com 에서 가입

---

## 2. 개발 서버 설정

### 2.1 프로젝트 빌드

```bash
# 프로젝트 폴더로 이동
cd C:\source\outlook_add_in_pdf\outlook-mobile-pdf-poc

# 의존성 설치 (최초 1회)
npm install

# 프로젝트 빌드
npm run build
```

### 2.2 Add-in 개발 서버 시작

```bash
# outlook-mobile-pdf-poc 폴더에서
npm run dev-server
```

**예상 출력:**
```
webpack-dev-server running on https://localhost:3000
```

### 2.3 PDF 테스트 서버 시작

**새 터미널 창을 열고:**

```bash
# test-server 폴더로 이동
cd C:\source\outlook_add_in_pdf\outlook-mobile-pdf-poc\test-server

# 서버 시작
npm start
```

**예상 출력:**
```
PDF Test Server running on http://localhost:3001
Endpoints:
  - CORS enabled: http://localhost:3001/pdf/cors-enabled/:filename
  - No CORS: http://localhost:3001/pdf/no-cors/:filename
  - iframe blocked: http://localhost:3001/pdf/iframe-blocked/:filename
```

### 2.4 서버 동작 확인

브라우저에서 다음 URL들이 정상 작동하는지 확인:

| URL | 예상 결과 |
|-----|----------|
| https://localhost:3000/taskpane.html | Add-in UI 표시 |
| http://localhost:3001/health | JSON 상태 응답 |
| http://localhost:3001/pdf/cors-enabled/sample.pdf | PDF 다운로드/표시 |

### 2.5 webpack 설정 (ngrok 사용 시 필수)

ngrok 등 외부 URL로 접근 시 "Invalid Host header" 에러를 방지하려면 `webpack.config.js`에 `allowedHosts` 설정이 필요합니다.

#### webpack.config.js 수정

`outlook-mobile-pdf-poc/webpack.config.js` 파일의 `devServer` 섹션에 다음 설정 추가:

```javascript
devServer: {
  headers: {
    "Access-Control-Allow-Origin": "*",
  },
  server: {
    type: "https",
    options: await getHttpsOptions(),
  },
  port: 3000,
  allowedHosts: 'all', // ← ngrok 등 모든 호스트 허용
  proxy: [
    {
      context: ['/pdf'],
      target: 'http://localhost:3001',
      changeOrigin: true,
    },
  ],
},
```

#### ⚠️ 중요: 서버 재시작 필수

설정 변경 후 **반드시 Add-in 서버를 재시작**해야 적용됩니다:

```bash
# 터미널에서 Ctrl+C로 서버 종료 후
npm run dev-server
```

#### 보안 참고사항

- `allowedHosts: 'all'`은 모든 호스트 접근을 허용하므로 **개발 환경에서만 사용**
- 프로덕션 환경에서는 특정 도메인만 허용:
  ```javascript
  allowedHosts: ['your-domain.com', '.your-domain.com']
  ```
- webpack 공식 문서에서는 DNS rebinding 공격 위험으로 'all' 사용을 권장하지 않지만, 로컬 개발 테스트에서는 안전함

---

## 3. ngrok 터널 설정

모바일 디바이스에서 localhost 서버에 접근하려면 ngrok 터널이 필요합니다.

### 3.1 ngrok 설치 및 인증

```bash
# ngrok 설치 (최초 1회)
npm install -g ngrok

# ngrok 계정 인증 (https://dashboard.ngrok.com/get-started/your-authtoken 에서 토큰 확인)
ngrok config add-authtoken YOUR_AUTH_TOKEN
```

### 3.2 터널 시작

**⭐ ngrok 무료 플랜은 1개 터널만 지원합니다.**

webpack proxy 설정으로 PDF 서버(3001)가 Add-in 서버(3000)의 `/pdf/*` 경로로 자동 프록시되므로 **ngrok은 1개만 필요합니다.**

```bash
ngrok http https://localhost:3000
```

**출력 예시:**
```
Session Status                online
Forwarding                    https://abc123.ngrok-free.app -> https://localhost:3000
```

### 3.3 URL 기록

생성된 ngrok URL을 기록해 둡니다:

```
Add-in 서버: https://abc123.ngrok-free.app
PDF 서버: https://abc123.ngrok-free.app/pdf/...  (자동 프록시)
Manifest URL: https://abc123.ngrok-free.app/manifest.xml
```

### 3.4 manifest.xml URL 업데이트

테스트 전에 `manifest.xml`의 **모든 localhost:3000 URL**을 ngrok URL로 변경해야 합니다.

#### 자동 변경 (권장)

텍스트 에디터에서 Find & Replace 기능 사용:

- **Find**: `https://localhost:3000`
- **Replace**: `https://abc123.ngrok-free.app` (본인의 ngrok URL)

#### 수동 변경 위치 (총 12곳)

```xml
<!-- 1. 아이콘 URL (12-13줄) -->
<IconUrl DefaultValue="https://abc123.ngrok-free.app/assets/icon-64.png"/>
<HighResolutionIconUrl DefaultValue="https://abc123.ngrok-free.app/assets/icon-128.png"/>

<!-- 2. 지원 URL (14줄) -->
<SupportUrl DefaultValue="https://abc123.ngrok-free.app"/>

<!-- 3. 앱 도메인 (16줄) -->
<AppDomain>https://abc123.ngrok-free.app</AppDomain>

<!-- 4. 데스크톱 소스 (29줄) -->
<SourceLocation DefaultValue="https://abc123.ngrok-free.app/taskpane.html"/>

<!-- 5-9. Resources 이미지 (104-108줄) -->
<bt:Image id="Icon.16x16" DefaultValue="https://abc123.ngrok-free.app/assets/icon-16.png"/>
<!-- ... 5개 이미지 -->

<!-- 10-11. Resources URL (111-112줄) -->
<bt:Url id="Commands.Url" DefaultValue="https://abc123.ngrok-free.app/commands.html" />
<bt:Url id="Taskpane.Url" DefaultValue="https://abc123.ngrok-free.app/taskpane.html" />
```

#### ⚠️ 주의사항

- ngrok을 재시작하면 URL이 변경되므로 manifest.xml도 다시 수정 필요
- ngrok 무료 플랜은 8시간마다 재시작되어 URL 변경됨
- 테스트 중 URL 변경 시 Outlook에서 Add-in 제거 후 재사이드로드 필요

---

## 4. HTTPS 인증서 설치

모바일 디바이스가 localhost HTTPS 서버를 신뢰하도록 인증서를 설치해야 합니다.

### 4.1 인증서 파일 찾기

```bash
# Windows
dir C:\Users\%USERNAME%\.office-addin-dev-certs

# Mac/Linux
ls ~/.office-addin-dev-certs
```

인증서 파일: `localhost.crt` 또는 `ca.crt`

### 4.2 iOS 인증서 설치

#### 방법 1: AirDrop (Mac 사용 시)
1. Mac Finder에서 `.crt` 파일 선택
2. 공유 > AirDrop > iPhone 선택

#### 방법 2: 이메일
1. `.crt` 파일을 자신의 이메일로 전송
2. iPhone에서 이메일 열기
3. 첨부파일 탭하여 다운로드

#### 설치 단계
1. **프로파일 설치**
   - 설정 앱 열기
   - "프로파일이 다운로드됨" 알림 탭 (또는 설정 > 일반 > VPN 및 기기 관리)
   - 다운로드한 프로파일 선택
   - "설치" 탭 > 암호 입력 > "설치" 확인

2. **인증서 신뢰 설정**
   - 설정 > 일반 > 정보 > 인증서 신뢰 설정
   - "localhost" 또는 개발 인증서 찾기
   - 토글을 켜서 "전체 신뢰 활성화"
   - 경고 확인하고 "계속"

#### 확인 방법
Safari에서 `https://abc123.ngrok-free.app/taskpane.html` 접속하여 보안 경고 없이 페이지가 로드되는지 확인

**참고:** ngrok URL은 ngrok의 HTTPS 인증서를 사용하므로 추가 인증서 설정 없이 접속 가능합니다. localhost 인증서는 ngrok이 localhost:3000으로 프록시할 때 필요합니다.

### 4.3 Android 인증서 설치

#### 파일 전송
1. USB로 디바이스 연결
2. `.crt` 파일을 디바이스 Downloads 폴더에 복사

**또는**

1. Google Drive에 업로드
2. 디바이스에서 다운로드

#### 설치 단계
1. **설정 앱 열기**
2. **보안** (또는 보안 및 개인정보 보호) 선택
3. **암호화 및 사용자 인증정보** 선택
4. **인증서 설치** > **CA 인증서** 선택
5. 다운로드한 `.crt` 파일 선택
6. "그래도 설치" 확인 (보안 경고)
7. 잠금화면 비밀번호 입력

#### 확인 방법
Chrome에서 `https://abc123.ngrok-free.app/taskpane.html` 접속하여 페이지가 정상 로드되는지 확인

---

## 5. Outlook에 Add-in 사이드로드

### 5.1 iOS Outlook에서 사이드로드

1. **Outlook 앱 실행**
2. **이메일 열기** (아무 이메일이나 선택)
3. **더보기 메뉴 탭** (오른쪽 상단 `...` 또는 `⋯`)
4. **"추가 기능 가져오기"** 또는 **"Add-ins"** 선택
5. **"내 추가 기능"** 탭 선택
6. **"사용자 지정 추가 기능 추가"** > **"URL에서 추가"**
7. **Manifest URL 입력**:
   ```
   https://abc123.ngrok-free.app/manifest.xml
   ```
8. **"확인"** 또는 **"추가"** 탭

#### 설치 확인
- 이메일 열기
- 하단 또는 상단에 Add-in 아이콘 표시됨
- 아이콘 탭하면 Task Pane 열림

### 5.2 Android Outlook에서 사이드로드

1. **Outlook 앱 실행**
2. **이메일 열기**
3. **더보기 메뉴** (`⋮` 또는 `...`) 탭
4. **"Add-ins"** 선택
5. **설정 아이콘** (⚙️) 탭
6. **"사용자 지정 추가 기능 추가"**
7. **Manifest URL 입력**:
   ```
   https://abc123.ngrok-free.app/manifest.xml
   ```
8. **확인**

#### 설치 확인
- 이메일 열기
- Add-in 버튼 찾기
- 탭하여 Task Pane 열기

### 5.3 사이드로드 문제 해결

| 문제 | 해결 방법 |
|------|----------|
| "매니페스트를 로드할 수 없음" | ngrok URL이 활성 상태인지 확인 |
| "신뢰할 수 없는 인증서" | 인증서 설치 단계 다시 확인 |
| Add-in 아이콘이 안 보임 | Outlook 앱 재시작, 다른 이메일에서 시도 |
| "권한 부족" | Microsoft 365 관리자에게 사이드로드 권한 요청 |

---

## 6. 테스트 케이스 실행

### 6.1 테스트 환경 준비

1. **서버 확인**: Add-in 서버 + PDF 서버 + ngrok 모두 실행 중인지 확인
2. **디바이스 연결**: 디버깅용 USB 연결 (선택사항)
3. **Outlook에서 Add-in 열기**: 이메일 선택 후 Add-in 탭

### 6.2 테스트 케이스 목록

| 테스트 | 설명 | iOS 예상 | Android 예상 |
|--------|------|---------|--------------|
| **TC-1** | Android iframe | - | ❌ 빈 화면/다운로드 |
| **TC-1b** | Android embed | - | ❌ 빈 화면/다운로드 |
| **TC-2** | iOS iframe | ✅ PDF 표시 | - |
| **TC-2b** | iOS embed | ✅ PDF 표시 | - |
| **TC-3** | PDF.js No CORS | ❌ CORS 에러 | ❌ CORS 에러 |
| **TC-4** | PDF.js With CORS | ✅ PDF 표시 | ✅ PDF 표시 |
| **TC-5** | openBrowserWindow | ❌ API 없음 | ❌ API 없음 |

### 6.3 각 테스트 실행 방법

#### TC-1: Android Native iframe Test (Android만)

1. Add-in Task Pane에서 **"TC-1 Android iframe"** 버튼 탭
2. 화면 관찰:
   - **예상 결과**: 빈 화면 또는 "다운로드" 프롬프트
   - Android WebView는 PDF를 네이티브로 렌더링하지 않음
3. 스크린샷 캡처
4. 콘솔 로그 확인 (chrome://inspect)

#### TC-1b: Android Native embed Test (Android만)

1. **"TC-1b Android embed"** 버튼 탭
2. 화면 관찰:
   - **예상 결과**: TC-1과 동일 (빈 화면)
3. 스크린샷 캡처

#### TC-2: iOS Native iframe Test (iOS만)

1. **"TC-2 iOS iframe"** 버튼 탭
2. 화면 관찰:
   - **예상 결과**: PDF가 iframe 내에 표시됨
   - WKWebView가 PDF를 네이티브로 렌더링
3. 스크린샷 캡처
4. 콘솔 로그 확인 (Safari Web Inspector)

#### TC-2b: iOS Native embed Test (iOS만)

1. **"TC-2b iOS embed"** 버튼 탭
2. 화면 관찰:
   - **예상 결과**: PDF가 embed 태그로 표시됨
3. 스크린샷 캡처

#### TC-3: PDF.js No CORS Test (iOS + Android)

1. **"TC-3 No CORS"** 버튼 탭
2. 화면 관찰:
   - **예상 결과**: "CORS Error" 메시지 표시
   - 로그에 "Failed to fetch" 에러
3. 스크린샷 캡처
4. 콘솔에서 CORS 에러 메시지 확인

#### TC-4: PDF.js With CORS Test (iOS + Android)

1. **"TC-4 With CORS"** 버튼 탭
2. 화면 관찰:
   - **예상 결과**: PDF가 canvas에 렌더링됨
   - "PDF rendered successfully" 메시지
3. 스크린샷 캡처
4. 콘솔에서 성공 로그 확인

#### TC-5: openBrowserWindow API Test (iOS + Android)

1. **"TC-5 openBrowserWindow"** 버튼 탭
2. 화면 관찰:
   - **API Available**: "Not Available ❌" 표시 예상
   - Test 1, Test 2 버튼 비활성화
3. **"Test 3: Fallback"** 버튼 탭
   - window.open 테스트
   - **예상 결과**: 팝업 차단 또는 아무 동작 없음
4. 스크린샷 캡처

---

## 7. 결과 수집 방법

### 7.1 스크린샷 캡처

#### iOS
- **방법 1**: 측면 버튼 + 볼륨 업 동시 누름
- **방법 2**: AssistiveTouch > 스크린샷

#### Android
- **방법 1**: 전원 + 볼륨 다운 동시 누름
- **방법 2**: 알림창 내려서 스크린샷 버튼

### 7.2 콘솔 로그 수집

#### iOS - Safari Web Inspector

1. **Mac에서 Safari 열기**
2. **Safari > 환경설정 > 고급 > "메뉴 막대에서 개발자용 메뉴 보기" 체크**
3. **iPhone을 USB로 Mac에 연결**
4. **Safari > 개발자용 > [iPhone 이름] > [페이지 선택]**
5. **콘솔 탭에서 로그 확인**
6. **로그 복사**: 우클릭 > "모두 선택" > 복사

#### Android - Chrome DevTools

1. **Android 디바이스 USB 연결**
2. **Chrome 브라우저에서 `chrome://inspect` 입력**
3. **"Discover USB devices" 체크**
4. **Remote Target 목록에서 Outlook WebView 찾기**
5. **"inspect" 클릭**
6. **Console 탭에서 로그 확인**
7. **로그 복사**: 우클릭 > "Save as..."

### 7.3 결과 저장 폴더 구조

```
test-results/
├── ios/
│   ├── device-info.txt          # iOS 버전, Outlook 버전
│   ├── tc2-iframe-screenshot.png
│   ├── tc2-iframe-console.log
│   ├── tc2b-embed-screenshot.png
│   ├── tc2b-embed-console.log
│   ├── tc3-no-cors-screenshot.png
│   ├── tc3-no-cors-console.log
│   ├── tc4-cors-screenshot.png
│   ├── tc4-cors-console.log
│   ├── tc5-api-screenshot.png
│   └── tc5-api-console.log
│
└── android/
    ├── device-info.txt          # Android 버전, WebView 버전, Outlook 버전
    ├── tc1-iframe-screenshot.png
    ├── tc1-iframe-console.log
    ├── tc1b-embed-screenshot.png
    ├── tc1b-embed-console.log
    ├── tc3-no-cors-screenshot.png
    ├── tc3-no-cors-console.log
    ├── tc4-cors-screenshot.png
    ├── tc4-cors-console.log
    ├── tc5-api-screenshot.png
    └── tc5-api-console.log
```

### 7.4 device-info.txt 내용 예시

**iOS:**
```
테스트 일시: 2026-01-20 15:30
디바이스: iPhone 14 Pro
iOS 버전: 17.2.1
Outlook 버전: 4.2345.0
Safari WebKit: 605.1.15
테스터: 홍길동
```

**Android:**
```
테스트 일시: 2026-01-20 15:30
디바이스: Galaxy S23
Android 버전: 14
WebView 버전: Chrome 120.0.6099.144
Outlook 버전: 4.2345.0
테스터: 홍길동
```

---

## 8. 문제 해결

### 8.1 일반적인 문제

| 문제 | 원인 | 해결 방법 |
|------|------|----------|
| ngrok 터널 끊김 | 무료 계정 세션 제한 | ngrok 재시작, 새 URL로 manifest 업데이트 |
| "페이지를 열 수 없음" | 서버 중단 | npm run dev-server 재시작 |
| PDF 로딩 안됨 | PDF 서버 중단 | test-server/npm start 재시작 |
| CORS 에러 (TC-4에서) | PDF 서버 URL 불일치 | testcase HTML의 PDF_URL 확인 |
| 빈 화면 | JavaScript 에러 | 콘솔 로그에서 에러 확인 |

### 8.2 인증서 관련 문제

| 문제 | 해결 방법 |
|------|----------|
| iOS에서 "신뢰할 수 없음" | 설정 > 일반 > 정보 > 인증서 신뢰 설정에서 활성화 |
| Android에서 인증서 설치 안됨 | "CA 인증서"로 설치 선택, 잠금화면 설정 필요 |
| 인증서 만료 | `npx office-addin-dev-certs install --days 365` 로 재생성 |

### 8.3 Outlook Add-in 관련 문제

| 문제 | 해결 방법 |
|------|----------|
| Add-in 아이콘 안 보임 | 다른 이메일에서 시도, Outlook 앱 재시작 |
| "매니페스트 오류" | manifest.xml 문법 검증: `npx office-addin-manifest validate manifest.xml` |
| Task Pane 빈 화면 | ngrok URL 활성 확인, 개발자 도구에서 에러 확인 |
| "권한 부족" 에러 | Microsoft 365 관리자에게 사이드로드 권한 요청 |

### 8.4 디버깅 팁

1. **항상 콘솔 로그를 먼저 확인**
   - 대부분의 문제는 JavaScript 에러로 나타남

2. **네트워크 탭 확인**
   - PDF 요청이 제대로 전송되는지 확인
   - CORS 헤더 확인

3. **단계별 테스트**
   - 먼저 모바일 브라우저(Safari/Chrome)에서 URL 직접 접근
   - 그 다음 Outlook Add-in에서 테스트

4. **ngrok 대시보드 활용**
   - https://dashboard.ngrok.com 에서 요청 로그 확인 가능

---

## 부록: 빠른 참조 체크리스트

### 테스트 전 체크리스트

- [ ] Node.js 설치됨
- [ ] npm install 완료
- [ ] webpack.config.js에 `allowedHosts: 'all'` 설정 추가
- [ ] Add-in 서버 실행 중 (https://localhost:3000)
- [ ] PDF 서버 실행 중 (http://localhost:3001)
- [ ] ngrok 터널 1개 활성화 (https://localhost:3000 → ngrok URL)
- [ ] manifest.xml의 모든 localhost URL을 ngrok URL로 변경
- [ ] 모바일 디바이스에 인증서 설치 완료
- [ ] Outlook 앱에 Add-in 사이드로드 완료
- [ ] 디버깅 도구 준비 (Safari/Chrome DevTools)

### 테스트 실행 체크리스트

- [ ] TC-1 실행 및 결과 기록 (Android)
- [ ] TC-1b 실행 및 결과 기록 (Android)
- [ ] TC-2 실행 및 결과 기록 (iOS)
- [ ] TC-2b 실행 및 결과 기록 (iOS)
- [ ] TC-3 실행 및 결과 기록 (iOS + Android)
- [ ] TC-4 실행 및 결과 기록 (iOS + Android)
- [ ] TC-5 실행 및 결과 기록 (iOS + Android)
- [ ] 모든 스크린샷 저장
- [ ] 모든 콘솔 로그 저장
- [ ] device-info.txt 작성

---

**문서 작성일**: 2026-01-20
**작성자**: Claude Code
**버전**: 1.0
