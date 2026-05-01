# FlowDay

하루를 설계하세요. 일정은 FlowDay처럼.

FlowDay는 **텍스트/음성 입력 기반 캘린더 To-do 웹앱**입니다.  
입력한 문장을 일정으로 해석하고, 확인 모달에서 검토한 뒤 저장하는 흐름으로 실수를 줄입니다.

## 주요 기능

- 월간 캘린더 + 선택 날짜 일정 리스트
- 자연어 일정 입력 (한국어 우선)
  - 예: `내일 오후 3시 회의`, `금요일 점심 약속`, `5월 10일 14:00 병원`
- 음성 입력 (Web Speech API, `ko-KR`)
- 저장 전 확인 모달 (자동 저장 없음)
- 일정 편집/삭제
- 겹치는 일정 표시 (`최대 2개 +N`)
- LocalStorage 영속 저장
- 반응형 내비게이션
  - 모바일: 하단 바 (`캘린더 / 추가 / 더보기`)
  - 데스크탑: 좌측 아이콘 사이드바
- 더보기 시트
  - 테마 포인트 컬러 변경
  - Google Calendar 내보내기 (`.ics`, 현재 보고 있는 월)
  - `.ics` 가져오기(append)
  - 도움말

## 기술 스택

- HTML
- CSS
- JavaScript (Vanilla)
- LocalStorage
- Web Speech API
- ICS 파일 입출력 (Google Calendar 연동용)

## 사용자 플로우

1. `추가` 버튼으로 입력 패널 열기
2. 텍스트 입력 또는 마이크 입력
3. 자연어 파싱 결과를 확인 모달에서 검토/수정
4. 저장
5. 캘린더/리스트에 반영 및 LocalStorage 저장

## 프로젝트 구조

- `index.html` : UI 구조(헤더, 캘린더, 리스트, 모달, 더보기 시트)
- `styles.css` : 파스텔 톤 디자인/반응형/컴포넌트 스타일
- `app.js` : 상태관리, 캘린더 렌더링, 파싱, 음성, 모달, ICS 처리
- `TECHNICAL_SPEC.md` : 제품/UX 기술 문서

## 실행 방법

1. `index.html`을 브라우저에서 열기
2. 음성 입력은 Chrome/Edge + `localhost` 또는 `HTTPS` 환경 권장

## Google Calendar 내보내기

1. `더보기` 열기
2. `Google로 내보내기(ICS)` 클릭
3. 다운로드된 `.ics` 파일을 Google Calendar에서 가져오기
   - Google Calendar > 설정 > 가져오기 및 내보내기 > 가져오기

## 현재 상태

- MVP 구현 완료
- OAuth 기반 양방향 동기화(`FlowDay ↔ Google`)는 후속 단계
