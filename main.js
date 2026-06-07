/**
 * 跳绳计数主逻辑
 * 使用 TensorFlow.js + MoveNet 进行人体姿态识别
 * 基于髋部关键点的状态机算法进行跳绳计数
 */

// ============ 全局变量 ============
let video, canvas, ctx;
let detector = null;
let isRunning = false;
let animFrameId = null;
let countdown = 60;
let countdownTimer = null;
let jumpCount = 0;
let speedTracker = null;

// FPS 计算
let fpsLastTime = performance.now();
let fpsFrameCount = 0;

// ============ 状态机相关 ============
const STATE = {
    IDLE: 'IDLE',
    GOING_UP: 'GOING_UP',
    PEAK: 'PEAK',
    GOING_DOWN: 'GOING_DOWN',
    LAND: 'LAND'
};

let currentState = STATE.IDLE;
let hipY_prev = null;
let ankleY_prev = null;
let bodyHeight = 0;
let frameCounter = 0;
const MIN_FRAMES_BETWEEN_JUMPS = 5;
let framesSinceLastJump = 0;
let hipSpeedHistory = [];
const SPEED_HISTORY_LEN = 3;

// ============ MoveNet 关键点索引 ============
const KEYPOINTS = {
    nose: 0,
    left_eye: 1,
    right_eye: 2,
    left_ear: 3,
    right_ear: 4,
    left_shoulder: 5,
    right_shoulder: 6,
    left_elbow: 7,
    right_elbow: 8,
    left_wrist: 9,
    right_wrist: 10,
    left_hip: 11,
    right_hip: 12,
    left_knee: 13,
    right_knee: 14,
    left_ankle: 15,
    right_ankle: 16
};

// 骨骼连接定义
const SKELETON_CONNECTIONS = [
    [KEYPOINTS.left_shoulder, KEYPOINTS.right_shoulder],
    [KEYPOINTS.left_shoulder, KEYPOINTS.left_elbow],
    [KEYPOINTS.left_elbow, KEYPOINTS.left_wrist],
    [KEYPOINTS.right_shoulder, KEYPOINTS.right_elbow],
    [KEYPOINTS.right_elbow, KEYPOINTS.right_wrist],
    [KEYPOINTS.left_shoulder, KEYPOINTS.left_hip],
    [KEYPOINTS.right_shoulder, KEYPOINTS.right_hip],
    [KEYPOINTS.left_hip, KEYPOINTS.right_hip],
    [KEYPOINTS.left_hip, KEYPOINTS.left_knee],
    [KEYPOINTS.left_knee, KEYPOINTS.left_ankle],
    [KEYPOINTS.right_hip, KEYPOINTS.right_knee],
    [KEYPOINTS.right_knee, KEYPOINTS.right_ankle]
];

// ============ DOM 元素缓存 ============
let elOverlay, elResultPanel, elStartBtn, elRestartBtn;
let elTimer, elCount, elStatus, elChartContainer, elFps;
let elResultCount, elResultSpeed;

// ============ 初始化 ============
async function init() {
    video = document.getElementById('video');
    canvas = document.getElementById('canvas');
    ctx = canvas.getContext('2d');

    elOverlay = document.getElementById('overlay');
    elResultPanel = document.getElementById('result-panel');
    elStartBtn = document.getElementById('start-btn');
    elRestartBtn = document.getElementById('restart-btn');
    elTimer = document.getElementById('timer');
    elCount = document.getElementById('count');
    elStatus = document.getElementById('status');
    elChartContainer = document.getElementById('chart-container');
    elFps = document.getElementById('fps-display');
    elResultCount = document.getElementById('result-count');
    elResultSpeed = document.getElementById('result-speed');

    speedTracker = new SpeedTracker('speedChart');

    elStartBtn.addEventListener('click', startSession);
    elRestartBtn.addEventListener('click', restartSession);

    updateStatus('正在加载模型...');
    await loadModel();
    updateStatus('模型加载完成');
    elStartBtn.disabled = false;
    elStartBtn.textContent = '开始跳绳';
}

// 加载 MoveNet 模型
async function loadModel() {
    try {
        detector = await poseDetection.createDetector(
            poseDetection.SupportedModels.MoveNet,
            {
                modelType: poseDetection.movenet.modelType.SINGLEPOSE_LIGHTNING,
                enableSmoothing: true
            }
        );
    } catch (e) {
        updateStatus('模型加载失败：' + e.message);
        throw e;
    }
}

// 打开摄像头
async function setupCamera() {
    const constraints = {
        video: {
            facingMode: 'environment',
            width: { ideal: 640 },
            height: { ideal: 480 }
        },
        audio: false
    };

    try {
        const stream = await navigator.mediaDevices.getUserMedia(constraints);
        video.srcObject = stream;
        return new Promise((resolve) => {
            video.onloadedmetadata = () => {
                video.play();
                canvas.width = video.videoWidth;
                canvas.height = video.videoHeight;
                resolve();
            };
        });
    } catch (e) {
        // 后置摄像头失败，尝试前置
        try {
            constraints.video.facingMode = 'user';
            const stream = await navigator.mediaDevices.getUserMedia(constraints);
            video.srcObject = stream;
            return new Promise((resolve) => {
                video.onloadedmetadata = () => {
                    video.play();
                    canvas.width = video.videoWidth;
                    canvas.height = video.videoHeight;
                    resolve();
                };
            });
        } catch (e2) {
            updateStatus('无法访问摄像头：' + e2.message);
            throw e2;
        }
    }
}

// ============ 会话控制 ============
async function startSession() {
    // 隐藏覆盖层，显示曲线图
    elOverlay.classList.add('hidden');
    elResultPanel.classList.add('hidden');
    elChartContainer.classList.remove('hidden');

    updateStatus('正在启动摄像头...');
    await setupCamera();

    // 重置状态
    jumpCount = 0;
    countdown = 60;
    currentState = STATE.IDLE;
    hipY_prev = null;
    ankleY_prev = null;
    bodyHeight = 0;
    frameCounter = 0;
    framesSinceLastJump = 0;
    hipSpeedHistory = [];

    elCount.textContent = '0';
    elTimer.textContent = '60';
    updateStatus('');

    // 启动速度追踪
    speedTracker.start(performance.now());

    // 启动倒计时
    isRunning = true;
    countdownTimer = setInterval(() => {
        countdown--;
        elTimer.textContent = countdown;
        if (countdown <= 0) {
            stopSession();
        }
    }, 1000);

    // 启动检测循环
    fpsLastTime = performance.now();
    fpsFrameCount = 0;
    detect();
}

function stopSession() {
    isRunning = false;

    if (countdownTimer) {
        clearInterval(countdownTimer);
        countdownTimer = null;
    }
    if (animFrameId) {
        cancelAnimationFrame(animFrameId);
        animFrameId = null;
    }

    speedTracker.stop();

    // 停止摄像头
    if (video.srcObject) {
        video.srcObject.getTracks().forEach(track => track.stop());
    }

    // 显示结果面板
    const avgSpeed = speedTracker.getAverageSpeed();
    elResultCount.textContent = jumpCount;
    elResultSpeed.textContent = avgSpeed;
    elResultPanel.classList.remove('hidden');
}

function restartSession() {
    elResultPanel.classList.add('hidden');
    speedTracker.reset();
    startSession();
}

// ============ 检测循环 ============
async function detect() {
    if (!isRunning) return;

    if (video.readyState >= 2 && detector) {
        try {
            const poses = await detector.estimatePoses(video);
            drawFrame(poses);
            if (poses.length > 0) {
                processJumpDetection(poses[0].keypoints);
            }
        } catch (e) {
            // 静默处理检测错误
        }
    }

    frameCounter++;
    framesSinceLastJump++;

    // FPS 计算
    fpsFrameCount++;
    const now = performance.now();
    if (now - fpsLastTime >= 1000) {
        elFps.textContent = 'FPS: ' + fpsFrameCount;
        fpsFrameCount = 0;
        fpsLastTime = now;
    }

    animFrameId = requestAnimationFrame(detect);
}

// ============ 绘制帧 ============
function drawFrame(poses) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    if (poses.length > 0) {
        drawSkeleton(poses[0].keypoints);
        drawKeypoints(poses[0].keypoints);
    }
}

function drawKeypoints(keypoints) {
    for (const kp of keypoints) {
        if (kp.score > 0.3) {
            ctx.beginPath();
            ctx.arc(kp.x, kp.y, 5, 0, 2 * Math.PI);
            ctx.fillStyle = '#00ff88';
            ctx.fill();
            ctx.strokeStyle = '#003300';
            ctx.lineWidth = 1;
            ctx.stroke();
        }
    }
}

function drawSkeleton(keypoints) {
    ctx.strokeStyle = '#00ffcc';
    ctx.lineWidth = 2;

    for (const [i, j] of SKELETON_CONNECTIONS) {
        const kp1 = keypoints[i];
        const kp2 = keypoints[j];
        if (kp1.score > 0.3 && kp2.score > 0.3) {
            ctx.beginPath();
            ctx.moveTo(kp1.x, kp1.y);
            ctx.lineTo(kp2.x, kp2.y);
            ctx.stroke();
        }
    }
}

// ============ 跳绳检测算法（状态机） ============
function processJumpDetection(keypoints) {
    const leftHip = keypoints[KEYPOINTS.left_hip];
    const rightHip = keypoints[KEYPOINTS.right_hip];
    const leftAnkle = keypoints[KEYPOINTS.left_ankle];
    const rightAnkle = keypoints[KEYPOINTS.right_ankle];
    const nose = keypoints[KEYPOINTS.nose];

    // 检查关键点置信度
    if (leftHip.score < 0.3 || rightHip.score < 0.3) return;

    // 当前髋部 Y 坐标（取平均值）
    const hipY_now = (leftHip.y + rightHip.y) / 2;

    // 踝部 Y 坐标
    let ankleY_now = null;
    if (leftAnkle.score > 0.3 && rightAnkle.score > 0.3) {
        ankleY_now = (leftAnkle.y + rightAnkle.y) / 2;
    }

    // 计算身体高度（鼻子到踝部距离，用于自适应阈值）
    if (nose.score > 0.3 && leftAnkle.score > 0.3 && rightAnkle.score > 0.3) {
        const ankleAvgY = (leftAnkle.y + rightAnkle.y) / 2;
        const newBodyHeight = Math.abs(ankleAvgY - nose.y);
        if (bodyHeight === 0) {
            bodyHeight = newBodyHeight;
        } else {
            bodyHeight = bodyHeight * 0.9 + newBodyHeight * 0.1;
        }
    }

    // 首帧初始化
    if (hipY_prev === null) {
        hipY_prev = hipY_now;
        ankleY_prev = ankleY_now;
        return;
    }

    // 身体高度数据不足
    if (bodyHeight < 50) {
        hipY_prev = hipY_now;
        ankleY_prev = ankleY_now;
        return;
    }

    // 速度计算（画面坐标 Y 向下为正，跳起时 Y 减小 → hipSpeed 为负）
    const hipSpeed = hipY_now - hipY_prev;

    // 自适应阈值
    const upSpeedThreshold = bodyHeight * 0.015;
    const downSpeedThreshold = bodyHeight * 0.015;
    const smallSpeed = bodyHeight * 0.005;

    // 速度历史
    hipSpeedHistory.push(hipSpeed);
    if (hipSpeedHistory.length > SPEED_HISTORY_LEN) {
        hipSpeedHistory.shift();
    }

    // 状态机跳转
    switch (currentState) {
        case STATE.IDLE:
            if (hipSpeed < -upSpeedThreshold) {
                currentState = STATE.GOING_UP;
            }
            break;

        case STATE.GOING_UP:
            if (Math.abs(hipSpeed) < smallSpeed || hipSpeed > 0) {
                currentState = STATE.PEAK;
            }
            if (hipSpeed > downSpeedThreshold * 2) {
                currentState = STATE.IDLE;
            }
            break;

        case STATE.PEAK:
            if (hipSpeed > downSpeedThreshold) {
                currentState = STATE.GOING_DOWN;
            }
            if (hipSpeed < -upSpeedThreshold) {
                currentState = STATE.GOING_UP;
            }
            break;

        case STATE.GOING_DOWN:
            if (Math.abs(hipSpeed) < smallSpeed) {
                if (framesSinceLastJump >= MIN_FRAMES_BETWEEN_JUMPS) {
                    currentState = STATE.LAND;
                }
            }
            // 连续跳跃：还没落地就又开始上升
            if (hipSpeed < -upSpeedThreshold * 0.5) {
                if (framesSinceLastJump >= MIN_FRAMES_BETWEEN_JUMPS) {
                    jumpCount++;
                    framesSinceLastJump = 0;
                    elCount.textContent = jumpCount;
                    speedTracker.recordJump(performance.now());
                    currentState = STATE.GOING_UP;
                }
            }
            break;

        case STATE.LAND:
            jumpCount++;
            framesSinceLastJump = 0;
            elCount.textContent = jumpCount;
            speedTracker.recordJump(performance.now());
            currentState = STATE.IDLE;
            break;
    }

    hipY_prev = hipY_now;
    ankleY_prev = ankleY_now;
}

// ============ 工具函数 ============
function updateStatus(msg) {
    if (elStatus) {
        elStatus.textContent = msg;
    }
}

// ============ 启动应用 ============
window.addEventListener('load', init);
