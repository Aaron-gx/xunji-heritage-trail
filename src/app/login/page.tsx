/**
 * 登录页面 —— 寻迹（拾迹）的用户认证入口
 *
 * 页面设计亮点：
 * 1. CSS 动画装饰：左侧包含一条动态的"轨迹线"（SVG 路径动画），
 *    随着线条延伸，沿途出现三个圆点和印章，呼应"寻迹"品牌主题
 * 2. 印章视觉效果：底部展示"绣"、"陶"、"戏"三个非遗主题印章，
 *    带有按压动画效果（stampPress），模拟真实盖章的动作
 * 3. 编织边缘装饰：页面左侧 8px 宽的彩色条纹，使用非遗相关的配色
 * 4. 响应式布局：大屏双栏（左侧品牌展示 + 右侧表单），移动端单栏
 * 5. 渐入动画：所有元素通过 softEnter 动画依次入场，营造优雅的加载体验
 *
 * 功能说明：
 * - 账号密码登录：通过 POST /api/auth/login 接口认证
 * - URL 参数 next：支持登录后跳转到指定页面（如 /multi）
 * - 多人对战提示：从多人页面跳转过来时显示"多人对战需要先登录"
 * - 免登录体验：提供"先体验"按钮，允许不登录直接进入答题
 */

"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";

/**
 * 登录页面内联样式
 *
 * 采用内联 CSS 而非外部样式表的原因：
 * 1. 登录页是独立页面，样式不需要与其他页面共享
 * 2. 内联样式通过 <style> 标签注入，可以使用 CSS 动画和伪类
 * 3. 避免 CSS 模块化带来的类名冲突
 *
 * 整体配色方案延续品牌视觉：
 * - 琥珀色（#c07b1a）：主强调色，用于边框、焦点态
 * - 青色（#1a6b5a）：辅助色，用于第二个圆点和印章
 * - 朱红（#9f3e2f）：点缀色，用于第三个圆点和印章
 * - 宣纸色（#f9f5ef）：底色，呼应传统文化主题
 */
const loginStyles = `
.login-stage {
  --ink: #18120e;
  --paper: #f9f5ef;
  --paper-soft: #fffaf1;
  --amber: #c07b1a;
  --amber-dark: #8c5510;
  --teal: #1a6b5a;
  --vermilion: #9f3e2f;
  --muted: #7a6e64;
  position: relative;
  min-height: 100vh;
  overflow: hidden;
  background:
    radial-gradient(circle at 18% 18%, rgba(192,123,26,0.12), transparent 29%),
    radial-gradient(circle at 78% 78%, rgba(26,107,90,0.1), transparent 31%),
    linear-gradient(120deg, #fbf7ef 0%, #f4ead8 52%, #edf3ed 100%);
  color: var(--ink);
}

.login-stage::before {
  content: "";
  position: absolute;
  inset: 0;
  pointer-events: none;
  opacity: 0.22;
  background-image:
    linear-gradient(rgba(24,18,14,0.07) 1px, transparent 1px),
    linear-gradient(90deg, rgba(24,18,14,0.045) 1px, transparent 1px);
  background-size: 56px 56px;
  mask-image: linear-gradient(90deg, black 0%, black 62%, transparent 100%);
}

.woven-edge {
  position: absolute;
  left: 0;
  top: 0;
  width: 8px;
  height: 100%;
  background: repeating-linear-gradient(180deg, #c07b1a 0 18px, #1a6b5a 18px 34px, #9f3e2f 34px 46px, #f9f5ef 46px 58px);
  opacity: 0.78;
}

/**
 * 渐入动画系统
 *
 * 所有页面元素初始状态为透明+下移 18px，通过 softEnter 动画渐入
 * 不同区域通过 animation-delay 实现交错入场效果：
 * - 品牌导航（brand）：80ms
 * - 文案内容（copy）：180ms
 * - 轨迹视觉（visual）：300ms
 * - 登录表单（form）：420ms（最晚入场，让用户先看到品牌信息）
 */
.soft-enter {
  opacity: 0;
  transform: translateY(18px);
  animation: softEnter 760ms ease forwards;
}

.brand-enter { animation-delay: 80ms; }
.copy-enter { animation-delay: 180ms; }
.visual-enter { animation-delay: 300ms; }
.form-enter { animation-delay: 420ms; }

.slogan {
  display: inline-block;
  border-bottom: 1px solid rgba(192,123,26,0.34);
  padding-bottom: 10px;
  font-family: serif;
  color: var(--amber-dark);
}

/**
 * 轨迹视觉区域 —— 登录页的核心装饰元素
 *
 * 这是一个 SVG 路径动画区域，包含：
 * 1. 一条贝塞尔曲线路径（trail-line），通过 stroke-dashoffset 动画实现绘制效果
 * 2. 三个圆点（trail-dot），代表寻迹过程中的三个标记点
 * 3. 一个沿路径移动的小圆点（moving-seal），模拟"正在寻迹"的动态效果
 * 4. 三个印章（stamp），展示非遗主题关键词
 *
 * 整体寓意：线条从左到右延伸，象征"探索非遗之旅"
 */
.trail-visual {
  position: relative;
  width: min(520px, 92%);
  height: 220px;
  margin-top: 54px;
  margin-left: 8px;
  overflow: visible;
}

.trail-visual::before {
  content: "";
  position: absolute;
  inset: 10px 0 0;
  border-radius: 999px;
  background: radial-gradient(ellipse at 42% 48%, rgba(255,250,241,0.9), transparent 68%);
  filter: blur(2px);
}

.trail-svg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: visible;
}

.trail-shadow {
  fill: none;
  stroke: rgba(192,123,26,0.12);
  stroke-width: 18;
  stroke-linecap: round;
}

/**
 * 轨迹线动画
 *
 * stroke-dasharray: 360 和 stroke-dashoffset: 360 的组合实现了"线条从无到有"的绘制效果
 * 动画过程：dashoffset 从 360 → 0（线画出来）→ -360（线消失），形成无限循环
 * 总时长 5.8 秒，与移动圆点的 6.2 秒略有差异，避免视觉同步显得机械
 */
.trail-line {
  fill: none;
  stroke: var(--amber);
  stroke-width: 3;
  stroke-linecap: round;
  stroke-dasharray: 360;
  stroke-dashoffset: 360;
  animation: trailDraw 5.8s ease-in-out infinite;
}

/**
 * 轨迹圆点动画
 * 三个圆点依次出现（延迟 520ms），通过 scale 和 opacity 变化模拟"脉冲唤醒"效果
 * transform-box: fill-box 确保缩放以圆点自身中心为原点
 */
.trail-dot {
  transform-box: fill-box;
  transform-origin: center;
  animation: dotWake 3.2s ease-in-out infinite;
}

.trail-dot:nth-of-type(2) { animation-delay: 520ms; }
.trail-dot:nth-of-type(3) { animation-delay: 1040ms; }

/**
 * 圆点外圈扩散动画
 * 从 0.72 倍放大到 1.42 倍，同时 opacity 从 0.48 降到 0，模拟水波扩散效果
 */
.trail-ring {
  fill: none;
  stroke-width: 2;
  transform-box: fill-box;
  transform-origin: center;
  animation: ringSpread 2.8s ease-out infinite;
}

/**
 * 沿路径移动的小圆点 —— "正在寻迹"的动态标识
 *
 * offset-path: path(...) 定义了移动路径（与 trail-line 相同的贝塞尔曲线）
 * offset-distance 从 0% 到 100% 实现沿路径移动
 * 效果：小圆点沿着轨迹线移动，象征"正在探索中"
 */
.moving-seal {
  offset-path: path("M42 146 C116 58 198 68 242 124 C292 188 390 166 468 66");
  animation: travel 6.2s ease-in-out infinite;
}

/**
 * 印章行 —— 轨迹视觉区域底部的三个非遗主题印章
 *
 * 三个印章分别显示"绣"、"陶"、"戏"，代表刺绣、陶瓷、戏曲三类非遗
 * 每个印章使用不同的颜色（琥珀、青色、朱红），错开动画延迟
 */
.stamp-row {
  position: absolute;
  left: 24px;
  bottom: 4px;
  display: flex;
  gap: 10px;
}

/**
 * 单个印章样式
 *
 * stampPress 动画模拟真实盖章效果：
 * - 0%-44%：印章上移并轻微放大（拿起印章）
 * - 44%-54%：印章下移并缩小（盖章动作）
 * - 54%-100%：恢复原位（盖章完成）
 * 这种"先上后下"的动画节奏让人联想到真实的盖章动作
 */
.stamp {
  display: grid;
  width: 48px;
  height: 48px;
  place-items: center;
  border: 1px solid rgba(192,123,26,0.26);
  border-radius: 8px;
  background: rgba(255,250,241,0.76);
  color: var(--amber-dark);
  font-family: serif;
  font-size: 18px;
  box-shadow: 0 12px 24px rgba(68,49,31,0.07);
  backdrop-filter: blur(12px);
  animation: stampPress 4.8s ease-in-out infinite;
}

.stamp:nth-child(2) { animation-delay: 640ms; color: var(--teal); }
.stamp:nth-child(3) { animation-delay: 1280ms; color: var(--vermilion); }

/**
 * 登录卡片样式
 *
 * 使用毛玻璃效果（backdrop-filter: blur）和半透明背景，
 * 让卡片浮在页面上方的同时透出底层的渐变背景
 * 大阴影（0 28px 80px）营造深度感，让卡片看起来"悬浮"在页面上
 */
.login-card {
  border: 1px solid rgba(24,18,14,0.1);
  border-radius: 8px;
  background: rgba(255,250,241,0.9);
  box-shadow: 0 28px 80px rgba(68,49,31,0.14);
  backdrop-filter: blur(18px);
}

/**
 * 卡片顶部彩色条纹
 *
 * 使用三色渐变（琥珀→青→朱红→琥珀）模拟"编织线"效果
 * colorThread 动画让渐变色来回流动，呼应品牌视觉中的编织/线条元素
 * background-size: 180% 使渐变有足够的移动空间
 */
.login-card-top {
  height: 5px;
  border-radius: 8px 8px 0 0;
  background: linear-gradient(90deg, var(--amber), var(--teal), var(--vermilion), var(--amber));
  background-size: 180% 100%;
  animation: colorThread 7s ease-in-out infinite;
}

/**
 * 输入框样式
 *
 * 聚焦态（focus）使用琥珀色边框 + 外发光（box-shadow）提供明确的视觉反馈
 * transition 过渡确保状态切换时平滑过渡，避免突兀的样式跳变
 */
.login-input {
  height: 48px;
  width: 100%;
  border-radius: 8px;
  border: 1px solid #dbc69c;
  background: rgba(255,253,247,0.9);
  padding: 0 16px;
  font-size: 15px;
  color: var(--ink);
  outline: none;
  transition: border-color 180ms ease, box-shadow 180ms ease, background 180ms ease;
}

.login-input:focus {
  border-color: var(--amber);
  background: #fff;
  box-shadow: 0 0 0 4px rgba(192,123,26,0.12);
}

/**
 * 主按钮光效动画
 *
 * 悬停时，一个半透明的白色光带从左到右扫过按钮
 * 这种"光扫过"效果（shine effect）常见于高品质 UI 中，
 * 能给按钮增加质感和交互反馈
 */
.primary-action {
  position: relative;
  overflow: hidden;
}

.primary-action::after {
  content: "";
  position: absolute;
  inset: 0;
  background: linear-gradient(90deg, transparent, rgba(255,255,255,0.28), transparent);
  transform: translateX(-120%);  // 初始位置在按钮左侧外
  transition: transform 520ms ease;
}

.primary-action:hover::after {
  transform: translateX(120%);   // 悬停时移动到右侧外，完成光扫过效果
}

/* ═══════════════════════════════════════════════════════
   关键帧动画定义
   ═══════════════════════════════════════════════════════ */

/** softEnter：元素从透明+下移状态渐入到正常状态 */
@keyframes softEnter {
  to { opacity: 1; transform: translateY(0); }
}

/**
 * trailDraw：轨迹线绘制动画
 * dashoffset 从 360→0（画线）→ -360（擦线），实现"画出又消失"的无限循环
 */
@keyframes trailDraw {
  0% { stroke-dashoffset: 360; opacity: 0.2; }
  18% { opacity: 1; }
  58% { stroke-dashoffset: 0; opacity: 1; }
  100% { stroke-dashoffset: -360; opacity: 0.35; }
}

/** dotWake：圆点脉冲效果，周期性缩放+透明度变化 */
@keyframes dotWake {
  0%, 100% { transform: scale(1); opacity: 0.84; }
  50% { transform: scale(1.16); opacity: 1; }
}

/** ringSpread：圆圈扩散效果，从缩小+可见到放大+消失 */
@keyframes ringSpread {
  0% { transform: scale(0.72); opacity: 0.48; }
  80%, 100% { transform: scale(1.42); opacity: 0; }
}

/**
 * travel：沿路径移动动画
 * 使用 CSS offset-distance 沿贝塞尔曲线路径移动
 * 首尾 opacity 为 0，中间可见，实现"从一端出现、沿路径移动、在另一端消失"
 */
@keyframes travel {
  0% { offset-distance: 0%; opacity: 0; }
  10% { opacity: 1; }
  78% { opacity: 1; }
  100% { offset-distance: 100%; opacity: 0; }
}

/**
 * stampPress：盖章动画
 * 模拟真实盖章的物理动作：
 * - 上移（拿起印章）
 * - 下压（盖章，背景色变为琥珀色半透明）
 * - 回弹（印章离开）
 */
@keyframes stampPress {
  0%, 100% { transform: translateY(0) scale(1); background: rgba(255,250,241,0.76); }
  44% { transform: translateY(-5px) scale(1.02); background: rgba(255,250,241,0.92); }
  54% { transform: translateY(1px) scale(0.96); background: rgba(192,123,26,0.14); }
}

/** colorThread：卡片顶部彩色条纹的流动动画 */
@keyframes colorThread {
  0%, 100% { background-position: 0% 50%; }
  50% { background-position: 100% 50%; }
}

@media (max-width: 1024px) {
  .trail-visual {
    width: min(520px, 100%);
    height: 210px;
    margin-top: 34px;
    margin-left: 0;
  }
}

@media (max-width: 640px) {
  .trail-visual {
    height: 180px;
    margin-top: 26px;
  }
  .stamp-row {
    left: 16px;
    bottom: 0;
    gap: 8px;
  }
  .stamp {
    width: 42px;
    height: 42px;
    font-size: 17px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .login-stage *, .login-stage *::before, .login-stage *::after {
    animation-duration: 1ms !important;
    animation-iteration-count: 1 !important;
    scroll-behavior: auto !important;
  }
}
`;

/**
 * 登录页面组件（默认导出）
 *
 * 状态说明：
 * - account / password：表单输入值
 * - error：登录失败时的错误提示
 * - notice：系统提示（如"多人对战需要先登录"）
 * - nextPath：登录成功后的跳转路径（默认 /play）
 * - isSubmitting：防止重复提交的加载状态
 */
export default function LoginPage() {
  const [account, setAccount] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [nextPath, setNextPath] = useState("/play");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRegisterMode, setIsRegisterMode] = useState(false);
  const [regUsername, setRegUsername] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regConfirmPassword, setRegConfirmPassword] = useState("");
  const [regDisplayName, setRegDisplayName] = useState("");
  const [registrationEnabled, setRegistrationEnabled] = useState(true);
  const [isRegistering, setIsRegistering] = useState(false);

  /**
   * 从 URL 参数中读取 next 值
   * 例如 /login?next=/multi 会在登录后跳转到多人对战页面
   * 仅接受以 / 开头的路径（防止开放重定向攻击）
   */
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const next = params.get("next");
    if (next?.startsWith("/")) {
      setNextPath(next);
      if (next === "/multi") setNotice("多人对战需要先登录");
    }
  }, []);

  /**
   * 检测注册功能是否开启
   * 页面加载时从 API 获取注册开关状态
   */
  useEffect(() => {
    fetch("/api/settings")
      .then((response) => response.json())
      .then((payload) => {
        if (payload.data?.registrationEnabled === false) {
          setRegistrationEnabled(false);
        }
      })
      .catch(() => {
        // 获取失败默认允许注册
      });
  }, []);

  /**
   * 登录表单提交处理
   *
   * 流程：
   * 1. 阻止默认表单提交（避免页面刷新）
   * 2. POST /api/auth/login 接口，发送账号密码
   * 3. 成功：通过 window.location.assign 跳转（强制刷新页面以更新认证状态）
   * 4. 失败：显示错误信息（优先使用服务端返回的 message）
   *
   * 为什么用 window.location.assign 而非 router.push？
   * 因为登录后需要服务端重新渲染（获取 cookie/认证信息），路由器跳转不会触发服务端请求
   */
  async function submitLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);
    const response = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ account, password }),
    });
    const payload = await response.json();
    setIsSubmitting(false);

    if (!response.ok) {
      setError(payload.error?.message ?? "登录失败，请检查账号密码");
      return;
    }

    window.location.assign(nextPath);
  }

  /**
   * 注册表单提交处理
   *
   * 流程：
   * 1. 校验两次密码一致
   * 2. POST /api/auth/register 接口
   * 3. 成功：自动登录并跳转 /play
   * 4. 失败：显示错误信息
   */
  async function submitRegister(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (regPassword !== regConfirmPassword) {
      setError("两次输入的密码不一致");
      return;
    }

    setIsRegistering(true);
    const response = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: regUsername,
        password: regPassword,
        displayName: regDisplayName,
      }),
    });
    const payload = await response.json();
    setIsRegistering(false);

    if (!response.ok) {
      setError(payload.error?.message ?? "注册失败");
      return;
    }

    // 注册成功，自动跳转
    window.location.assign("/play");
  }

  return (
    <main className="login-stage">
      {/* 注入登录页专属 CSS 样式 */}
      <style dangerouslySetInnerHTML={{ __html: loginStyles }} />
      {/* 左侧编织边缘装饰条，aria-hidden 标记为装饰性元素 */}
      <div className="woven-edge" aria-hidden="true" />

      {/*
       * 主内容区域 —— 响应式双栏布局
       * - 移动端：单栏，表单在品牌信息下方
       * - lg 以上：双栏，左侧品牌展示 + 右侧登录表单
       * z-10 确保内容在编织边缘装饰条之上
       */}
      <section className="relative z-10 mx-auto grid min-h-screen w-full max-w-7xl grid-cols-1 gap-10 px-5 py-6 sm:px-8 lg:grid-cols-[minmax(0,1fr)_400px] lg:items-center lg:gap-24 lg:px-12 lg:py-10 xl:gap-32">
        <div>
          {/* 导航栏：品牌 logo */}
          <nav className="soft-enter brand-enter mb-16 flex items-center justify-between">
            <Link href="/" className="flex items-center gap-3">
              <img src="/logo.png" alt="寻迹" className="h-11 w-11 rounded-full object-cover shadow-[0_10px_24px_rgba(67,48,31,0.08)]" />
              <span className="font-serif text-2xl font-semibold tracking-[0.12em] text-[#18120E]">
                寻迹
              </span>
            </Link>
          </nav>

          <div className="soft-enter copy-enter max-w-xl">
            <p className="slogan mb-8 text-lg leading-8 sm:text-xl">
              寻一处迹，知一段史
            </p>
            <h1 className="max-w-[9ch] font-serif text-5xl font-semibold leading-[1.08] text-[#18120E] sm:text-6xl lg:text-7xl">
              从一题
              <span className="mt-2 block text-[#C07B1A]">走近非遗</span>
            </h1>
            <p className="mt-6 max-w-sm text-base leading-8 text-[#7A6E64] sm:text-lg">
              登录后，继续你的文化探索。
            </p>
          </div>

          <div className="trail-visual soft-enter visual-enter" aria-hidden="true">
            <svg className="trail-svg" viewBox="0 0 520 220">
              <path className="trail-shadow" d="M42 146 C116 58 198 68 242 124 C292 188 390 166 468 66" />
              <path className="trail-line" d="M42 146 C116 58 198 68 242 124 C292 188 390 166 468 66" />
              <g className="trail-dot">
                <circle className="trail-ring" cx="42" cy="146" r="14" stroke="rgba(26,107,90,0.34)" />
                <circle cx="42" cy="146" r="7" fill="#1A6B5A" />
              </g>
              <g className="trail-dot">
                <circle className="trail-ring" cx="242" cy="124" r="14" stroke="rgba(192,123,26,0.35)" />
                <circle cx="242" cy="124" r="7" fill="#C07B1A" />
              </g>
              <g className="trail-dot">
                <circle className="trail-ring" cx="468" cy="66" r="14" stroke="rgba(159,62,47,0.32)" />
                <circle cx="468" cy="66" r="7" fill="#9F3E2F" />
              </g>
              <circle className="moving-seal" r="6" fill="#fffaf1" stroke="#C07B1A" strokeWidth="3" />
            </svg>

            <div className="stamp-row">
              {["绣", "陶", "戏"].map((stamp) => (
                <span key={stamp} className="stamp">
                  {stamp}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/*
         * 右侧登录卡片
         * 使用 login-card 类实现毛玻璃效果
         * form-enter 类让表单最后入场（420ms 延迟）
         */}
        <aside className="soft-enter form-enter flex items-center justify-center pb-4 lg:pb-0">
          <div className="login-card w-full max-w-[400px]">
            {/* 卡片顶部的彩色编织条纹 */}
            <div className="login-card-top" />
            <div className="p-5 sm:p-7">
              {/* 卡片标题区域 */}
              <div className="mb-7">
                <p className="text-xs tracking-[0.22em] text-[#C07B1A]">
                  学生登录
                </p>
                <h2 className="mt-3 font-serif text-3xl font-semibold text-[#18120E]">
                  欢迎回来
                </h2>
                {/* 系统提示信息（如"多人对战需要先登录"） */}
                {notice ? (
                  <p className="mt-3 rounded-lg border border-[#C07B1A]/25 bg-[#fff7e8] px-3 py-2 text-sm text-[#8C5510]">
                    {notice}
                  </p>
                ) : null}
              </div>

              {/* 登录表单 */}
              <form className="space-y-4" onSubmit={submitLogin}>
                <label className="block">
                  <span className="mb-2 block text-sm font-medium text-[#5f4d3d]">
                    账号
                  </span>
                  <input
                    className="login-input"
                    type="text"
                    name="account"
                    value={account}
                    onChange={(event) => setAccount(event.target.value)}
                    placeholder="学号 / 手机号"
                  />
                </label>

                <label className="block">
                  <span className="mb-2 block text-sm font-medium text-[#5f4d3d]">
                    密码
                  </span>
                  <input
                    className="login-input"
                    type="password"
                    name="password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="输入登录密码"
                  />
                </label>

                <div className="flex items-center justify-between gap-3 pt-1 text-sm">
                  <label className="flex items-center gap-2 text-[#6f5b49]">
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-[#C07B1A]"
                      defaultChecked
                    />
                    记住我
                  </label>
                  <Link
                    href="/profile"
                    className="text-[#8C5510] underline-offset-4 hover:underline"
                  >
                    找回密码
                  </Link>
                </div>

                {error ? <p className="text-sm text-[#9F3E2F]">{error}</p> : null}

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="primary-action group mt-2 flex h-12 w-full items-center justify-center rounded-lg bg-[#18120E] px-5 text-sm font-semibold tracking-[0.12em] text-[#F9F5EF] transition hover:bg-[#C07B1A] focus:outline-none focus:ring-4 focus:ring-[#C07B1A]/20"
                >
                  {isSubmitting ? "登录中" : "进入寻迹"}
                  <span className="relative z-10 ml-3 transition group-hover:translate-x-1">
                    →
                  </span>
                </button>
              </form>

              {/* 注册区域 */}
              {!isRegisterMode ? (
                <div className="mt-4 border-t border-[#dbc69c]/40 pt-4">
                  {registrationEnabled ? (
                    <p className="text-center text-sm text-[#6f5b49]">
                      还没有账号？
                      <button
                        type="button"
                        onClick={() => {
                          setIsRegisterMode(true);
                          setError("");
                        }}
                        className="ml-1 text-[#8C5510] underline-offset-4 hover:underline"
                      >
                        立即注册
                      </button>
                    </p>
                  ) : (
                    <p className="text-center text-sm text-[#7A6E64]">
                      注册功能已暂时关闭，请联系管理员
                    </p>
                  )}
                </div>
              ) : (
                <form className="space-y-3" onSubmit={submitRegister}>
                  <div className="mb-2">
                    <p className="text-xs tracking-[0.22em] text-[#C07B1A]">新用户注册</p>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="block">
                      <span className="mb-2 block text-sm font-medium text-[#5f4d3d]">用户名</span>
                      <input
                        className="login-input"
                        type="text"
                        value={regUsername}
                        onChange={(e) => setRegUsername(e.target.value)}
                        placeholder="3-20 位字母数字下划线"
                      />
                    </label>
                    <label className="block">
                      <span className="mb-2 block text-sm font-medium text-[#5f4d3d]">显示名称</span>
                      <input
                        className="login-input"
                        type="text"
                        value={regDisplayName}
                        onChange={(e) => setRegDisplayName(e.target.value)}
                        placeholder="你的昵称"
                      />
                    </label>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="block">
                      <span className="mb-2 block text-sm font-medium text-[#5f4d3d]">密码</span>
                      <input
                        className="login-input"
                        type="password"
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        placeholder="至少 6 位"
                      />
                    </label>
                    <label className="block">
                      <span className="mb-2 block text-sm font-medium text-[#5f4d3d]">确认密码</span>
                      <input
                        className="login-input"
                        type="password"
                        value={regConfirmPassword}
                        onChange={(e) => setRegConfirmPassword(e.target.value)}
                        placeholder="再次输入密码"
                      />
                    </label>
                  </div>
                  {error ? <p className="text-sm text-[#9F3E2F]">{error}</p> : null}
                  <button
                    type="submit"
                    disabled={isRegistering}
                    className="primary-action group mt-2 flex h-12 w-full items-center justify-center rounded-lg bg-[#18120E] px-5 text-sm font-semibold tracking-[0.12em] text-[#F9F5EF] transition hover:bg-[#C07B1A] focus:outline-none focus:ring-4 focus:ring-[#C07B1A]/20"
                  >
                    {isRegistering ? "注册中" : "完成注册"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsRegisterMode(false);
                      setError("");
                    }}
                    className="w-full text-center text-sm text-[#6f5b49] hover:text-[#8C5510]"
                  >
                    ← 返回登录
                  </button>
                </form>
              )}

              {/*
               * 免登录快捷入口
               * "先体验"允许不登录直接进入答题，降低新用户使用门槛
               */}
              <div className="mt-4 grid grid-cols-1 gap-3">
                <Link
                  href="/play"
                  className="flex h-11 items-center justify-center rounded-lg border border-[#dbc69c] bg-[#fffdf7]/80 text-sm text-[#65513f] transition hover:border-[#C07B1A] hover:text-[#8C5510]"
                >
                  先体验
                </Link>
              </div>
            </div>
          </div>
        </aside>
      </section>
    </main>
  );
}
