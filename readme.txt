你现在是一个资深前端工程师 + 计算机视觉工程师，请为我生成一个可直接运行的 H5 跳绳计数应用，要求如下：

==========================
【项目目标】
做一个 H5 页面，用户用手机打开后：
1. 点击“开始”按钮
2. 调用手机摄像头（前置或后置）
3. 使用 MoveNet 进行人体姿态识别
4. 自动进行跳绳计数（基于髋部 Y 轴周期变化）
5. 自动进行 60 秒倒计时
6. 实时显示：计数、剩余时间、摄像头画面、关键点骨骼线
7. 全程在浏览器本地运行，不依赖后端

==========================
【技术要求】
1. 使用纯 HTML + CSS + JavaScript
2. 使用 TensorFlow.js + MoveNet 或 MediaPipe Pose（任选其一）
3. 必须支持手机浏览器（iOS Safari / Android Chrome）
4. 必须使用 `<video>` 调用摄像头
5. 必须使用 `<canvas>` 绘制骨骼关键点
6. 必须有一个“开始按钮”，点击后才开始计数
7. 必须有一个 60 秒倒计时
8. 必须有跳绳计数逻辑（基于髋部关键点 y 坐标的上下周期）
9. 必须有 FPS 优化（requestAnimationFrame）
10. 必须适配竖屏手机

==========================
【跳绳计数逻辑要求】
使用以下算法：
- 读取关键点：left_hip、right_hip
- 取平均值 hipY = (left_hip.y + right_hip.y) / 2
- 当 hipY 连续上升 → 状态 = “jumping”
- 当 hipY 从上升变为下降 → 计数 +1
- 使用简单状态机避免抖动误判
- 允许你自行优化阈值

==========================
【UI 要求】
页面包含：
- 顶部：倒计时（60 → 0）
- 中间：摄像头画面 + 骨骼关键点
- 底部：跳绳计数
- 一个大按钮：开始

样式简洁，适合手机。

==========================
【输出要求】
请输出完整项目结构：
- index.html
- style.css
- main.js

并确保代码可直接运行。

==========================
【额外要求】
- 代码中必须包含详细注释
- 关键逻辑必须解释
- 需要给出部署方式（直接放到静态服务器即可）
==========================

请将以下跳绳计数算法实现为 JavaScript 函数，用于 H5 + MoveNet 实时检测：

【输入】
- hipY_now
- hipY_prev
- ankleY_now
- ankleY_prev
- bodyHeight

【输出】
- count（跳绳次数）
- state（当前状态）

【算法要求】
1. 使用状态机：IDLE / GOING_UP / PEAK / GOING_DOWN / LAND
2. 使用速度：hipSpeed = hipY_now - hipY_prev
3. 使用自适应阈值：
   upSpeedThreshold = bodyHeight * 0.015
   downSpeedThreshold = bodyHeight * 0.015
   smallSpeed = bodyHeight * 0.005
4. 峰值检测：hipSpeed 从正 → 0 → 负
5. 完整周期：GOING_UP → PEAK → GOING_DOWN → LAND
6. LAND 时计数 +1
7. 输出完整 JS 代码，可直接集成到 H5 项目中





请开始生成完整代码。







你现在是一个资深前端工程师，请为我生成一个可直接运行的 H5 跳绳速度曲线图模块，要求如下：

==========================
【功能目标】
1. 输入：每次跳跃的时间戳 jumpTimes[]
2. 输出：实时跳绳速度曲线图（单位：次/分钟）
3. 使用 Canvas 绘制折线图
4. 支持实时更新（每次跳跃刷新一次）
5. 自动平滑速度（EMA 指数平滑）
6. 适配手机浏览器（竖屏）

==========================
【速度计算要求】
- interval = t_now - t_prev
- speed = 60 / interval
- smoothSpeed = alpha * speed + (1 - alpha) * smoothSpeed_prev
- alpha = 0.3
- 将 {time, speed} 推入 speedHistory 数组

==========================
【绘图要求】
- 使用 <canvas id="speedChart">
- X 轴：时间（秒）
- Y 轴：速度（次/分钟）
- 自动缩放坐标轴
- 折线平滑
- 颜色：#ff4d4f（红色）
- 背景透明
- 适配手机屏幕宽度

==========================
【输出文件结构】
- speed.js（速度计算 + 曲线图绘制）
- index.html（包含 canvas）
- style.css（简单布局）

==========================
【额外要求】
- 代码必须包含详细注释
- 代码必须可直接运行
- 代码必须使用 requestAnimationFrame 优化绘图
==========================

请开始生成完整代码。

