# FlowDay Technical Spec (MVP + 확장)

## 목표

- **Core**: Input → AutoGenerate(파싱) → Confirm(확인 모달) → Save(LocalStorage)
- **MVP 원칙**: 로그인/OAuth 없이 빠르게 가치 제공, 구현 리스크 낮게

---

## UI/UX (MVP)

### 헤더 카피(브랜드 톤)

- `하루를 설계하세요. 일정은 FlowDay처럼.`

### 레이아웃 원칙: “캘린더가 메인, 기능은 최소 노출”

- **기본 화면**: 캘린더 + 선택한 날짜의 일정 리스트
- **입력(추가)**: 평소에는 숨김 → 사용자가 “추가”를 눌렀을 때만 노출
- **기타 기능**: 테마/내보내기/가져오기/도움말은 “더보기” 한 곳에 모으기

### 내비게이션 (반응형)

- **모바일**: 하단 고정 바(BottomBar)
  - 탭: `캘린더` / `추가` / `더보기`
  - `더보기`는 바텀시트(Bottom sheet)로 고급 기능 노출
- **데스크탑**: 왼쪽 아이콘 사이드바(접힘 기본)
  - 아이콘: `캘린더` / `추가(+)` / `더보기(… 또는 ⚙)`
  - 라벨은 툴팁(hover/포커스)로 제공

### 입력 패널 토글 (추가)

- **기본 상태**: 입력 패널은 **닫힘**(캘린더가 메인)
- **열기 트리거**:
  - 모바일: BottomBar의 `추가`
  - 데스크탑: 좌측 사이드바의 `추가(+)`
- **닫힘 규칙**:
  - **저장 시**: 확인 모달에서 저장 완료 후 입력 패널 **자동 닫힘**
  - **취소 시**: 확인 모달 취소 시 입력 패널 **자동 닫힘**
- **접근성/조작성**:
  - 입력 패널이 열릴 때 입력창에 **자동 포커스**
  - `Esc`로 모달 닫기

### 모달/저장 규칙

- **저장 트리거는 오직 확인 모달의 저장 버튼**
- 자동 저장 없음 (오입력 방지)

---

## 상태(State)

- `events: FlowEvent[]`
- `selectedDate: YYYY-MM-DD`
- `draftEvent: { title, date, time, source } | null`
- `editingEventId: string | null`
- `isInputOpen: boolean` (입력 패널 토글)
- `activeNav: 'calendar' | 'add' | 'more'` (선택: 내비게이션 상태)
- `isMoreOpen: boolean` (선택: 더보기 바텀시트/패널)

---

## 데이터 구조 (LocalStorage)

```json
{
  "events": [
    {
      "id": "event_001",
      "title": "Meeting",
      "date": "2026-05-02",
      "time": "15:00",
      "source": "voice",
      "createdAt": "2026-05-01T10:30:00"
    }
  ]
}
```

- Storage Key: `flowday_events`

---

## 자연어 파싱 (한국어 우선)

- 날짜 키워드: 오늘/내일/모레, 요일(월~일), 이번 주 요일, 다음 주 요일, `N월 M일`, `M/D`
- 시간: 오전/오후, `N시`, `N시 반`, `HH:MM`
- 기본 날짜: 텍스트에 날짜가 없으면 `selectedDate`
- 시간은 선택, 제목은 필수

---

## 음성 입력 (Web Speech API)

- `SpeechRecognition` 또는 `webkitSpeechRecognition`
- `lang = ko-KR`
- 에러 처리: 미지원 브라우저, 권한 거부, 무음, 중단 등
- 인식 텍스트는 동일 파서 파이프라인으로 전달

---

## 겹침(Overlapping) 처리

- 날짜 셀에는 최대 2개 일정 미리보기
- 초과분은 `+N`으로 표시
- `+N` 클릭 시 해당 날짜 전체 목록 표시

---

## Google Calendar 연동 (MVP에서는 FlowDay → Google만)

### MVP 권장: ICS Export (단방향)

- **목표**: FlowDay 일정 → `.ics` 파일로 내보내기 → 사용자가 Google Calendar에서 가져오기/추가
- **장점**: OAuth/로그인 없이 구현 가능, MVP에 적합(낮은 리스크)
- **MVP 범위(결정)**: **현재 보고 있는 월(visible month) 일정**을 내보내기
- **노출 위치(결정)**: `더보기` 메뉴 내부(고급 기능)

### MVP 권장: ICS Import (단방향, 로컬 파일)

- **목표**: 사용자가 가진 `.ics` 파일을 FlowDay로 가져오기(로컬 일정 수집)
- **노출 위치(결정)**: `더보기` 메뉴 내부
- **중복 처리(권장)**:
  - 기본은 “가져오기 = 추가(append)”
  - 고급 옵션으로 “동일 UID는 업데이트”를 차기 지원(초기 MVP에서는 단순 append로 시작)

### 테마(색) 커스터마이징 (MVP)

- **목표**: 파스텔 톤 유지하면서 “포인트 컬러”를 사용자가 선택
- **노출 위치(결정)**: `더보기` 메뉴 내부
- **저장**: LocalStorage에 사용자 테마 값 저장(예: `flowday_theme`)

### 도움말/정보 (MVP)

- **내용**:
  - 음성 입력 제약(HTTPS 또는 localhost에서 권장)
  - 자연어 입력 예시
  - 단축키(Enter로 해석, Esc로 모달 닫기)
- **노출 위치(결정)**: `더보기` 메뉴 내부

### 차기 단계(확장): OAuth 기반 API 동기화

- Google OAuth + Calendar API로 Insert/Update/Delete 및 Read 동기화
- 토큰 갱신, 리디렉션 URI, HTTPS 배포, 권한/정책 고려 필요 → MVP 이후로 미룸

