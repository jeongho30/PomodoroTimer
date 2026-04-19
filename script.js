/**
 * 💡 Black Pomodoro Timer - Final script.js
 * * [구현된 핵심 기능]
 * 1. Date.now() 기반의 정밀 타이머 (백그라운드 딜레이 방지)
 * 2. SVG stroke-dashoffset을 이용한 꽉 찬 파이(Pie) 차트 애니메이션
 * 3. 일시정지(Pause) 및 재개(Resume) 시스템
 * 4. Web Audio API를 활용한 내장 비프음 (파일 불필요)
 * 5. 비대칭 상태 전이: 집중 -> 휴식 (자동), 휴식 -> 집중 (수동 대기)
 */

// 1. DOM 요소 선택
const progressCircle = document.querySelector('.progress-circle');
const timeDisplay = document.getElementById('time-display');
const statusText = document.getElementById('status-text');
const workInput = document.getElementById('work-time');
const breakInput = document.getElementById('break-time');
const startBtn = document.getElementById('start-btn');
const resetBtn = document.getElementById('reset-btn');

// 2. SVG 파이 차트 설정 (반지름 r=25 기준)
const radius = 25;
const circumference = 2 * Math.PI * radius;

// 3. 상태 관리 변수 (State Machine)
let timerInterval = null;
let endTime = null;           // 타이머 종료 목표 시간 (Timestamp)
let totalSeconds = 0;         // 현재 세션의 전체 설정 시간
let savedRemainingSeconds = 0;// 일시정지 시 남은 시간 저장용
let currentMode = 'IDLE';     // 'IDLE'(대기), 'RUNNING'(작동중)
let pendingMode = 'WORK';     // 'WORK'(집중), 'BREAK'(휴식) - 대기 중이거나 작동 중인 세션 종류
let isPaused = false;         // 일시정지 여부 플래그

// 초기화: SVG 둘레 설정
progressCircle.style.strokeDasharray = circumference;
progressCircle.style.strokeDashoffset = 0;

/**
 * 🔊 알람 소리 생성 (Web Audio API)
 * 파일 다운로드 없이 브라우저에서 즉석으로 800Hz의 짧은 비프음을 생성합니다.
 */
function playBeep() {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;

    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gainNode = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(800, ctx.currentTime);
    
    gainNode.gain.setValueAtTime(0.5, ctx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.3);

    osc.connect(gainNode);
    gainNode.connect(ctx.destination);

    osc.start();
    osc.stop(ctx.currentTime + 0.3);
}

/**
 * 🔄 매 프레임(0.1초)마다 화면 및 SVG 갱신
 */
function updateDisplay() {
    const now = Date.now();
    // 남은 시간을 밀리초 단위까지 계산하여 소수점으로 관리
    const exactRemaining = Math.max(0, (endTime - now) / 1000);
    const remainingSeconds = Math.ceil(exactRemaining);

    // [UI] 타이머 텍스트 업데이트
    const mins = Math.floor(remainingSeconds / 60);
    const secs = remainingSeconds % 60;
    timeDisplay.textContent = `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;

    // [UI] 파이 차트 애니메이션 업데이트
    const offset = ((totalSeconds - exactRemaining) / totalSeconds) * circumference;
    progressCircle.style.strokeDashoffset = offset;

    // ⏳ 타이머 종료 시 로직
    if (exactRemaining <= 0) {
        clearInterval(timerInterval);
        playBeep();

        // 1초 대기 후 비대칭 상태 전이 실행
        setTimeout(() => {
            if (pendingMode === 'WORK') {
                // 집중 끝 -> 즉시 휴식 시작 (자동)
                startTimer('BREAK');
            } else {
                // 휴식 끝 -> 집중 준비 상태로 대기 (수동)
                prepareNextSession('WORK');
            }
        }, 1000);
    }
}

/**
 * 🛠️ 다음 세션 준비 (실행은 하지 않고 UI만 대기 상태로 세팅)
 * @param {string} mode - 준비할 모드 ('WORK' or 'BREAK')
 */
function prepareNextSession(mode) {
    currentMode = 'IDLE';
    isPaused = false;
    pendingMode = mode; // 다음에 시작될 모드 기록

    // 현재 Input 창에 설정된 값 가져오기
    const workMin = Math.max(1, parseInt(workInput.value) || 50);
    const breakMin = Math.max(1, parseInt(breakInput.value) || 10);
    const displayMin = (mode === 'WORK' ? workMin : breakMin);

    // UI 텍스트 및 색상 업데이트
    timeDisplay.textContent = `${displayMin.toString().padStart(2, '0')}:00`;
    if (mode === 'WORK') {
        statusText.textContent = 'FOCUS';
        progressCircle.style.stroke = 'var(--work-color)';
    } else {
        statusText.textContent = 'REST';
        progressCircle.style.stroke = 'var(--break-color)';
    }

    // 애니메이션 리셋 (꽉 찬 상태로)
    progressCircle.style.transition = 'none';
    progressCircle.style.strokeDashoffset = 0;
    
    startBtn.textContent = 'START';
}

/**
 * ▶️ 타이머 시작 (지정된 모드로 실제 카운트다운 시작)
 * @param {string} mode - 시작할 모드 ('WORK' or 'BREAK')
 */
function startTimer(mode) {
    clearInterval(timerInterval);
    currentMode = 'RUNNING';
    pendingMode = mode; 
    isPaused = false;

    // 시간 계산
    const workMin = Math.max(1, parseInt(workInput.value) || 50);
    const breakMin = Math.max(1, parseInt(breakInput.value) || 10);
    totalSeconds = (mode === 'WORK' ? workMin : breakMin) * 60;
    endTime = Date.now() + totalSeconds * 1000;

    // UI 테마 설정
    if (mode === 'WORK') {
        statusText.textContent = 'FOCUS';
        progressCircle.style.stroke = 'var(--work-color)';
    } else {
        statusText.textContent = 'REST';
        progressCircle.style.stroke = 'var(--break-color)';
    }

    // 부드러운 애니메이션을 위한 리플로우(Reflow) 강제 발생 트릭
    progressCircle.style.transition = 'none';
    progressCircle.style.strokeDashoffset = 0;
    progressCircle.getBoundingClientRect(); 
    progressCircle.style.transition = 'stroke-dashoffset 0.1s linear, stroke 0.3s ease';

    startBtn.textContent = 'PAUSE';
    
    // 루프 시작
    updateDisplay(); // 딜레이 방지를 위해 즉시 1회 실행
    timerInterval = setInterval(updateDisplay, 100);
}

/**
 * ⏸️ 일시정지 함수
 */
function pauseTimer() {
    clearInterval(timerInterval);
    isPaused = true;
    
    // 남은 시간을 정확하게 기억
    savedRemainingSeconds = Math.max(0, (endTime - Date.now()) / 1000);
    startBtn.textContent = 'RESUME';
}

/**
 * ⏯️ 재개 함수
 */
function resumeTimer() {
    isPaused = false;
    
    // 기억해둔 남은 시간만큼 endTime을 뒤로 미룸
    endTime = Date.now() + savedRemainingSeconds * 1000;
    
    startBtn.textContent = 'PAUSE';
    timerInterval = setInterval(updateDisplay, 100);
}

/**
 * ⏹️ 초기화 함수 (무조건 FOCUS 대기 상태로 돌아감)
 */
function resetTimer() {
    clearInterval(timerInterval);
    prepareNextSession('WORK');
}


// ==========================================
// 🖱️ 이벤트 리스너 등록 구역
// ==========================================

// START / PAUSE / RESUME 다목적 버튼
startBtn.addEventListener('click', () => {
    if (currentMode === 'IDLE') {
        startTimer(pendingMode); // 대기 중이던 모드 시작
    } else if (!isPaused) {
        pauseTimer();            // 실행 중일 땐 일시정지
    } else {
        resumeTimer();           // 일시정지 중일 땐 재개
    }
});

// RESET 버튼
resetBtn.addEventListener('click', resetTimer);

// [UX] 설정 시간(Input)을 바꿨을 때, 현재 대기 중인 상태라면 화면 숫자 즉시 변경
workInput.addEventListener('input', () => {
    if (currentMode === 'IDLE' && pendingMode === 'WORK') {
        prepareNextSession('WORK');
    }
});

breakInput.addEventListener('input', () => {
    if (currentMode === 'IDLE' && pendingMode === 'BREAK') {
        prepareNextSession('BREAK');
    }
});

// 페이지 로드 시 초기 상태 세팅 (FOCUS 대기)
window.addEventListener('load', () => {
    prepareNextSession('WORK');
});