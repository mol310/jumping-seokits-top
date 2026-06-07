/**
 * 跳绳速度计算 + 实时曲线图绘制模块
 */

class SpeedTracker {
    constructor(canvasId) {
        this.canvas = document.getElementById(canvasId);
        this.ctx = this.canvas.getContext('2d');
        // EMA 平滑系数
        this.alpha = 0.3;
        // 上一次平滑速度
        this.smoothSpeed = 0;
        // 速度历史记录 [{time, speed, smoothSpeed}]
        this.speedHistory = [];
        // 跳跃时间戳记录
        this.jumpTimes = [];
        // 开始时间
        this.startTime = 0;
        // 绘图动画 ID
        this.animFrameId = null;
        // 是否正在运行
        this.running = false;
    }

    // 初始化画布尺寸
    resize() {
        const rect = this.canvas.parentElement.getBoundingClientRect();
        this.canvas.width = rect.width * window.devicePixelRatio;
        this.canvas.height = rect.height * window.devicePixelRatio;
        this.ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
        this.displayWidth = rect.width;
        this.displayHeight = rect.height;
    }

    // 开始记录
    start(startTime) {
        this.startTime = startTime;
        this.jumpTimes = [];
        this.speedHistory = [];
        this.smoothSpeed = 0;
        this.running = true;
        this.resize();
        this.draw();
    }

    // 停止记录
    stop() {
        this.running = false;
        if (this.animFrameId) {
            cancelAnimationFrame(this.animFrameId);
            this.animFrameId = null;
        }
    }

    // 记录一次跳跃
    recordJump(timestamp) {
        this.jumpTimes.push(timestamp);

        if (this.jumpTimes.length < 2) return;

        const prev = this.jumpTimes[this.jumpTimes.length - 2];
        const now = timestamp;
        // 两次跳跃间隔（秒）
        const interval = (now - prev) / 1000;

        if (interval <= 0) return;

        // 瞬时速度（次/分钟）
        const speed = 60 / interval;
        // EMA 指数平滑
        this.smoothSpeed = this.alpha * speed + (1 - this.alpha) * this.smoothSpeed;

        // 相对开始时间（秒）
        const relativeTime = (now - this.startTime) / 1000;

        this.speedHistory.push({
            time: relativeTime,
            speed: speed,
            smoothSpeed: this.smoothSpeed
        });
    }

    // 获取平均速度（次/分钟）
    getAverageSpeed() {
        if (this.jumpTimes.length < 2) return 0;
        const totalTime = (this.jumpTimes[this.jumpTimes.length - 1] - this.jumpTimes[0]) / 1000;
        if (totalTime <= 0) return 0;
        return ((this.jumpTimes.length - 1) / totalTime * 60).toFixed(1);
    }

    // 绘制速度曲线
    draw() {
        if (!this.running) return;

        const ctx = this.ctx;
        const w = this.displayWidth;
        const h = this.displayHeight;

        // 清除画布
        ctx.clearRect(0, 0, w, h);

        if (this.speedHistory.length < 2) {
            // 数据不足时显示提示
            ctx.fillStyle = '#666';
            ctx.font = '12px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('开始跳绳后显示速度曲线', w / 2, h / 2);
            this.animFrameId = requestAnimationFrame(() => this.draw());
            return;
        }

        const padding = { top: 15, right: 10, bottom: 20, left: 35 };
        const chartW = w - padding.left - padding.right;
        const chartH = h - padding.top - padding.bottom;

        // 计算 Y 轴范围
        let maxSpeed = 0;
        let minSpeed = Infinity;
        for (const p of this.speedHistory) {
            if (p.smoothSpeed > maxSpeed) maxSpeed = p.smoothSpeed;
            if (p.smoothSpeed < minSpeed) minSpeed = p.smoothSpeed;
        }
        // 增加上下边距
        maxSpeed = Math.ceil(maxSpeed / 10) * 10 + 10;
        minSpeed = Math.max(0, Math.floor(minSpeed / 10) * 10 - 10);
        const speedRange = maxSpeed - minSpeed || 1;

        // X 轴范围
        const maxTime = this.speedHistory[this.speedHistory.length - 1].time;
        const minTime = this.speedHistory[0].time;
        const timeRange = maxTime - minTime || 1;

        // 绘制网格线
        ctx.strokeStyle = 'rgba(255,255,255,0.1)';
        ctx.lineWidth = 0.5;
        for (let i = 0; i <= 4; i++) {
            const y = padding.top + (chartH * i) / 4;
            ctx.beginPath();
            ctx.moveTo(padding.left, y);
            ctx.lineTo(w - padding.right, y);
            ctx.stroke();
        }

        // Y 轴标签
        ctx.fillStyle = '#888';
        ctx.font = '10px sans-serif';
        ctx.textAlign = 'right';
        for (let i = 0; i <= 4; i++) {
            const val = maxSpeed - (speedRange * i) / 4;
            const y = padding.top + (chartH * i) / 4;
            ctx.fillText(val.toFixed(0), padding.left - 4, y + 3);
        }

        // X 轴标签
        ctx.textAlign = 'center';
        ctx.fillText(minTime.toFixed(0) + 's', padding.left, h - 4);
        ctx.fillText(maxTime.toFixed(0) + 's', w - padding.right, h - 4);

        // 绘制平滑速度曲线
        ctx.beginPath();
        ctx.strokeStyle = '#ff4d4f';
        ctx.lineWidth = 2;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';

        for (let i = 0; i < this.speedHistory.length; i++) {
            const p = this.speedHistory[i];
            const x = padding.left + ((p.time - minTime) / timeRange) * chartW;
            const y = padding.top + ((maxSpeed - p.smoothSpeed) / speedRange) * chartH;

            if (i === 0) {
                ctx.moveTo(x, y);
            } else {
                ctx.lineTo(x, y);
            }
        }
        ctx.stroke();

        // 绘制最新速度值
        if (this.speedHistory.length > 0) {
            const last = this.speedHistory[this.speedHistory.length - 1];
            ctx.fillStyle = '#ff4d4f';
            ctx.font = 'bold 11px sans-serif';
            ctx.textAlign = 'left';
            const lx = padding.left + ((last.time - minTime) / timeRange) * chartW;
            const ly = padding.top + ((maxSpeed - last.smoothSpeed) / speedRange) * chartH;
            ctx.fillText(last.smoothSpeed.toFixed(0) + '/min', lx + 4, ly - 4);
            // 最新点
            ctx.beginPath();
            ctx.arc(lx, ly, 3, 0, Math.PI * 2);
            ctx.fill();
        }

        this.animFrameId = requestAnimationFrame(() => this.draw());
    }

    // 重置
    reset() {
        this.stop();
        this.jumpTimes = [];
        this.speedHistory = [];
        this.smoothSpeed = 0;
        if (this.ctx) {
            this.ctx.clearRect(0, 0, this.displayWidth || 300, this.displayHeight || 120);
        }
    }
}
