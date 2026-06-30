/**
 * 首页落地页 —— 寻迹（拾迹）的对外展示页面
 *
 * 本文件是整个应用的第一个页面，负责向新用户介绍产品理念和核心玩法。
 * 由于页面内容是纯静态展示，采用了"字符串模板 + dangerouslySetInnerHTML"的方式
 * 而非标准 JSX，这样做的原因：
 * 1. 页面内容大量使用 CSS class 动画，字符串模板更方便管理
 * 2. 纯静态内容不存在 XSS 风险（无用户输入）
 * 3. 便于从设计稿直接转换为 HTML
 *
 * 页面结构（从上到下）：
 * 1. 导航栏（nav）—— 品牌 logo + 锚点导航 + CTA 按钮
 * 2. Hero 区域 —— 全屏视觉冲击 + 背景视频 + 滚动引导
 * 3. 滚动文字条 —— 滚动展示产品关键词
 * 4. 数据统计 —— 1557+ 非遗项目、34 省、2 人对战、UGC
 * 5. 问题陈述 —— 三个痛点：被动接收、文化脱节、缺乏社交
 * 6. 核心玩法 —— 五步流程：看图→猜地→标注→评分→深读
 * 7. 功能展示 —— 三种玩法模式：非遗寻路、多人对战、用户共创
 * 8. 更多玩法 —— 文化侦探、诗词寻迹、战役还原
 * 9. 内容主题 —— 六大非遗主题标签
 * 10. 诗词寻迹预告 —— 即将上线的诗词地图答题模式
 * 11. 非遗工坊 —— 漆扇、油纸伞的交互式手工体验
 * 12. 引言 —— 品牌理念引用
 * 13. CTA —— 行动号召：开始答题 / 我来出题
 * 14. 页脚
 */

"use client";

import { useEffect } from "react";
import "./landing.css";

/**
 * 落地页 HTML 内容模板
 * 所有页面内容以 HTML 字符串形式定义，通过 dangerouslySetInnerHTML 渲染
 * 这些内容是纯静态的，不包含任何用户输入，因此不存在 XSS 风险
 * 在生产环境中，部分文案会在组件中被替换（如"查看设计文档"→"了解玩法"）
 */
const landingMarkup = `<div class="progress-bar" id="progress"></div>

<nav id="nav">
  <div class="nav-brand" style="display:flex;align-items:center;gap:10px"><img src="/logo.png" alt="寻迹" style="height:32px;width:32px;border-radius:50%;object-fit:cover">寻迹</div>
  <ul class="nav-links">
    <li><a href="#how">玩法</a></li>
    <li><a href="#features">功能</a></li>
    <li><a href="#audience">诗词寻迹</a></li>
    <li><a href="#cta">联系我们</a></li>
  </ul>
  <a href="#cta" class="nav-cta">申请体验 →</a>
  <button class="nav-toggle" id="navToggle" aria-label="打开菜单" aria-expanded="false">
    <span></span><span></span><span></span>
  </button>
</nav>

<!-- HERO -->
<section class="hero">
  <div class="hero-grid-lines"></div>
  <div class="hero-content">
    <h1 class="hero-title">寻迹</h1>
    <div class="hero-title-en">非遗文化传承平台</div>
    <p class="hero-desc">
      一张地图，一幅 AI 生成的画，一段被遗忘的故事。<br>
      在地图上标出答案的那一刻，历史扎根于土地。
    </p>
    <div class="hero-ctas">
      <a href="#how" class="btn-primary">探索玩法</a>
      <a href="#cta" class="btn-secondary">查看设计文档</a>
    </div>
  </div>
  <div class="hero-scroll">
    <span>向下滚动</span>
    <div class="scroll-line"></div>
  </div>
</section>

<div class="intro-strip">
  <div class="strip-track" id="stripTrack"></div>
</div>

<!-- STATS -->
<section class="stats-section" id="stats">
  <div class="stat-item">
    <div class="stat-num">1557<em>+</em></div>
    <div class="stat-label">国家级非遗项目<br>等待被重新发现</div>
  </div>
  <div class="stat-item">
    <div class="stat-num">34</div>
    <div class="stat-label">省级行政区域<br>各有独立闯关题包</div>
  </div>
  <div class="stat-item">
    <div class="stat-num">2<em>人</em></div>
    <div class="stat-label">实时对战<br>好友一起猜更准</div>
  </div>
  <div class="stat-item">
    <div class="stat-num"><em>∞</em></div>
    <div class="stat-label">UGC 用户共创<br>家乡故事无上限</div>
  </div>
</section>

<!-- PROBLEM -->
<section class="problem-section" id="problem">
  <div class="section-eyebrow">我们在解决什么</div>
  <div class="problem-lead">非遗知识的传播<em>从来不缺内容</em>，<br>缺的是让人真正记住的方式。</div>

  <div class="pain-grid">
    <div class="pain-card">
      <div class="pain-num">01</div>
      <div class="pain-title">被动接收，无法留存</div>
      <div class="pain-desc">百科词条、纪录片、展览图册——内容丰富，却以「被动阅读」为主。研究表明主动参与的记忆留存率是被动接收的 3 倍以上。</div>
    </div>
    <div class="pain-card">
      <div class="pain-num">02</div>
      <div class="pain-title">文化与地理完全脱节</div>
      <div class="pain-desc">人们知道「景德镇瓷器」，却不知道它在哪里。非遗的根在土地上，而现有平台从未把文化和地图真正联结在一起。</div>
    </div>
    <div class="pain-card">
      <div class="pain-num">03</div>
      <div class="pain-title">缺乏社交属性与传播动力</div>
      <div class="pain-desc">独自浏览非遗网站，没有竞争、没有分享、没有成就感。年轻用户需要一个让文化知识成为「社交货币」的场景。</div>
    </div>
  </div>
</section>

<!-- SOLUTION -->
<section class="solution-section" id="how">
  <div class="solution-bg"></div>
  <div class="solution-inner">
    <div class="section-eyebrow-light">核心玩法</div>
    <h2 class="solution-title">看图 → 猜地 → 标注 → <em>文化就此扎根</em></h2>

    <div class="steps-timeline">
      <div class="step-node">
        <div class="step-icon-wrap">🎨</div>
        <div class="step-label">
          <strong>查看 AI 插画</strong>
          AI 生成与事件相关的古风场景图，视觉先于文字建立情感联结
        </div>
      </div>
      <div class="step-node">
        <div class="step-icon-wrap">📖</div>
        <div class="step-label">
          <strong>读取题目线索</strong>
          简短描述，足够思考，不透露答案，保留探索的紧张感
        </div>
      </div>
      <div class="step-node">
        <div class="step-icon-wrap">📍</div>
        <div class="step-label">
          <strong>地图上标注位置</strong>
          点击中国地图，把直觉变成坐标，主动行为触发深度记忆
        </div>
      </div>
      <div class="step-node">
        <div class="step-icon-wrap">📊</div>
        <div class="step-label">
          <strong>获得精度评分</strong>
          误差距离实时计算，误差越小分越高，地图动效揭晓正确位置
        </div>
      </div>
      <div class="step-node">
        <div class="step-icon-wrap">📚</div>
        <div class="step-label">
          <strong>深读文化背景</strong>
          答题后解锁完整的非遗背景文章，好奇心在此刻最旺盛
        </div>
      </div>
    </div>
  </div>
</section>

<!-- FEATURES -->
<section class="features-section" id="features">
  <div class="features-header">
    <h2 class="features-title">三种玩法，<br>驱动不同深度的参与</h2>
    <p class="features-sub">从单人探索到多人竞技，从官方题库到用户共创——寻迹的每一个模块都为不同的参与动机而设计。</p>
  </div>

  <div class="features-grid">
    <div class="feature-card">
      <span class="feature-tag">核心玩法</span>
      <span class="feature-icon">🗺️</span>
      <div class="feature-name">非遗寻路</div>
      <div class="feature-desc">将全国 34 个省份转化为独立游戏关卡，每通过一个省份，解锁专属文化印章。集齐全部印章，成为《华夏寻迹者》。</div>
    </div>
    <div class="feature-card">
      <span class="feature-tag">多人对战</span>
      <span class="feature-icon">👥</span>
      <div class="feature-name">4 人实时对战</div>
      <div class="feature-desc">房间码邀请，同一题同一张 AI 图，90 秒倒计时同步。实时面板显示「小红已标记 ✓」「阿强思考中…」时间到后所有人的标记同屏揭晓，距离最近者胜出。</div>
    </div>
    <div class="feature-card large">
      <div>
        <span class="feature-tag">用户共创</span>
        <span class="feature-icon">✍️</span>
        <div class="feature-name">我来出题</div>
        <div class="feature-desc">用户提交家乡非遗故事，AI 辅助配图润色，审核通过后正式上线，出题人永久署名。每当有人答题，出题人获得积分回报。本地化小众非遗，只有当地人才真正了解。</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:16px">
          <span style="font-size:11px;padding:4px 10px;border-radius:20px;background:var(--amber-glow);color:var(--amber-dark)">永久署名</span>
          <span style="font-size:11px;padding:4px 10px;border-radius:20px;background:var(--amber-glow);color:var(--amber-dark)">积分分成</span>
          <span style="font-size:11px;padding:4px 10px;border-radius:20px;background:var(--amber-glow);color:var(--amber-dark)">三级传人称号</span>
          <span style="font-size:11px;padding:4px 10px;border-radius:20px;background:var(--amber-glow);color:var(--amber-dark)">AI 辅助润色</span>
        </div>
      </div>
      <div class="feature-visual">
        <div class="prov-grid-mini" id="provGrid"></div>
      </div>
    </div>
  </div>
</section>

<!-- MODES -->
<section class="modes-section" id="modes">
  <div class="section-eyebrow">探索更多</div>
  <h2 class="modes-title">还有更多玩法，<br>等你来发现</h2>
  <p class="modes-sub">除了核心的三种模式，寻迹还提供了更多元的参与方式。</p>
  <div class="modes-grid">
    <div class="mode-card">
      <span class="mc-icon">🕵️</span>
      <div class="mc-name">文化侦探</div>
      <div class="mc-desc">三条线索逐步揭开，越早猜中分越高。多人同时抢答，博弈感让人上瘾。</div>
      <span class="mc-tag">沉浸体验</span>
    </div>
    <div class="mode-card">
      <span class="mc-icon">📜</span>
      <div class="mc-name">诗词寻迹</div>
      <div class="mc-desc">读一句古诗，猜诗人在哪里。AI 生成水墨意境图，文学与地理交融的独特体验。</div>
      <span class="mc-tag">文化美感</span>
    </div>
    <div class="mode-card">
      <span class="mc-icon">⚔️</span>
      <div class="mc-name">战役还原</div>
      <div class="mc-desc">动态地图还原抗战战役，有交互决策节点，看懂历史，更懂中国。</div>
      <span class="mc-tag">历史沉浸</span>
    </div>
  </div>
</section>

<!-- THEMES -->
<section class="themes-section" id="themes">
  <div class="themes-inner">
    <div class="themes-header">
      <h3 class="themes-title">六大非遗内容主题</h3>
      <span class="themes-count">100+ 种子题目 · 持续更新</span>
    </div>
    <div class="themes-track">
      <div class="theme-chip active">🥢 饮食与技艺</div>
      <div class="theme-chip">🎭 表演艺术</div>
      <div class="theme-chip">⚔️ 历史事件</div>
      <div class="theme-chip">🏮 节庆习俗</div>
      <div class="theme-chip">🏔️ 建筑与地理</div>
      <div class="theme-chip">🎵 民间音乐</div>
    </div>
  </div>
</section>

<!-- POETRY MODE -->
<section class="poetry-section" id="audience">
  <div class="poetry-inner">
    <div class="poetry-left">
      <div class="section-eyebrow">即将上线</div>
      <h2 class="poetry-title">诗词寻迹<br><em>一句诗，藏着一座城</em></h2>
      <p class="poetry-desc">
        「故人西辞黄鹤楼，烟花三月下扬州。」<br>
        你能在地图上，找到那艘船的起点吗？
      </p>
      <p class="poetry-body">
        后期寻迹将接入千首古典诗词，每一句都是一道地理谜题。AI 根据诗词意境生成水墨插图，用户读诗、感受画意，再在地图上标出诗人所在之地。从李白的蜀道到苏轼的赤壁，从王维的终南山到陆游的钗头凤——诗句是线索，地图是答卷，插图是意境。
      </p>
      <div class="poetry-tags">
        <span class="ptag">📜 千首经典诗词</span>
        <span class="ptag">🖼️ AI 水墨意境图</span>
        <span class="ptag">🗺️ 诗词地图标注</span>
        <span class="ptag">✨ 诗人路线专题</span>
      </div>
    </div>
    <div class="poetry-right">
      <div class="poem-card">
        <div class="poem-card-header">
          <span class="poem-dynasty">唐 · 李白</span>
          <span class="poem-type">地理题</span>
        </div>
        <div class="poem-lines">
          <div class="poem-line">故人西辞<em>黄鹤楼</em>，</div>
          <div class="poem-line">烟花三月下<em>扬州</em>。</div>
          <div class="poem-line muted">孤帆远影碧空尽，</div>
          <div class="poem-line muted">唯见长江天际流。</div>
        </div>
        <div class="poem-question">诗人在哪座城市目送友人远去？</div>
        <div class="poem-img-placeholder">
          <img src="/homepic.png" alt="黄鹤楼送别" style="display:block;width:100%;height:auto;">
          <span class="poem-img-label" style="position:absolute;bottom:10px;left:50%;transform:translateX(-50%);background:rgba(24,18,14,0.45);padding:3px 10px;border-radius:10px;white-space:nowrap;">AI 水墨意境图 · 黄鹤楼送别</span>
        </div>
        <div class="poem-map-bar">
          <div class="poem-map-hint">
            <span class="map-dot-anim"></span>
            在地图上标出你的答案
          </div>
          <span class="poem-score-preview">误差 ≤ 50km → 满分</span>
        </div>
      </div>
    </div>
  </div>
</section>

<!-- CRAFT -->
<section class="craft-section" id="craft">
  <div class="craft-header">
    <div>
      <div class="section-eyebrow">非遗手工工坊</div>
      <h2 class="craft-title">不只是看，<br>你还可以亲手做</h2>
    </div>
    <p class="craft-desc">
      漆扇、油纸伞——每一项非遗背后都有独特的制作工艺。寻迹工坊让你在浏览器里完整体验制作过程，从选材到上色，从图案到成品，最终生成一件只属于你的数字作品。
    </p>
  </div>
  <div class="craft-cards">
    <div class="craft-card">
      <div class="cc-img">
        <img src="/qishan.png" alt="漆扇工坊" style="width:100%;height:100%;object-fit:cover" />
      </div>
      <div class="cc-content">
        <div class="cc-name">漆扇工坊</div>
        <div class="cc-desc">传统水拓工艺，在虚拟水面滴漆、拨水，捞起扇面时花纹随机生成，每一把都独一无二。</div>
        <div class="cc-steps">
          <span class="cc-step">选扇型</span>
          <span class="cc-step">调漆色</span>
          <span class="cc-step">水拓成纹</span>
          <span class="cc-step">添加装饰</span>
          <span class="cc-step">下载成品</span>
        </div>
        <a href="/qishan" class="cc-cta">进入工坊 →</a>
      </div>
    </div>
    <div class="craft-card">
      <div class="cc-img">
        <img src="/zhishan.png" alt="油纸伞工坊" style="width:100%;height:100%;object-fit:cover" />
      </div>
      <div class="cc-content">
        <div class="cc-name">油纸伞工坊</div>
        <div class="cc-desc">在展开的伞面上自由绘制，右侧实时预览立体效果。预设图案一键铺满，也可自由挥毫。</div>
        <div class="cc-steps">
          <span class="cc-step">选伞型</span>
          <span class="cc-step">底色纸质</span>
          <span class="cc-step">绘制图案</span>
          <span class="cc-step">添加装饰</span>
          <span class="cc-step">上桐油</span>
        </div>
        <a href="/umbrella" class="cc-cta">进入工坊 →</a>
      </div>
    </div>
  </div>
</section>

<!-- QUOTE -->
<section class="quote-section">
  <div class="quote-inner">
    <div class="quote-mark">"</div>
    <div class="quote-text">知道一件事发生在哪里，<br>就是把历史扎根在土地上。</div>
    <div class="quote-src"></div>
  </div>
</section>

<!-- CTA -->
<section class="cta-section" id="cta">
  <div class="cta-bg"></div>
  <div class="cta-inner">
    <h2 class="cta-title">让非遗文化<br>从<em>词条</em>变成<em>记忆</em></h2>
    <div class="cta-buttons">
      <a href="/play" class="cta-btn-primary">开始答题 →</a>
      <a href="/create" class="cta-btn-outline">我来出题</a>
    </div>
  </div>
</section>

<footer>
  <div class="footer-brand"><em>寻</em>迹 · Heritage Trail</div>
  <div class="footer-note">非遗文化传承互动平台 · <a href="http://47.120.26.32:610/" target="_blank" rel="noopener noreferrer" style="color:rgba(249,245,239,0.4);text-decoration:none;border-bottom:1px solid rgba(249,245,239,0.15)">关于作者</a></div>
</footer>`;

/**
 * 客户端交互脚本
 *
 * 这段脚本通过 innerHTML 注入到 <script> 标签中执行，负责以下交互功能：
 *
 * 1. 滚动进度条：页面顶部的细进度条，随滚动位置更新宽度百分比
 * 2. 导航栏滚动效果：滚动超过 60px 时添加 scrolled 类，改变导航栏样式
 * 3. IntersectionObserver 入场动画：当元素进入视口时添加 visible 类，
 *    配合 CSS transition 实现渐入动画效果
 * 4. 省份网格动画：在"用户共创"卡片中，随机点亮省份格子，模拟动态效果
 * 5. 主题标签切换：点击不同的非遗主题标签，切换 active 状态
 * 6. 滚动文字条：生成循环滚动的关键词列表
 *
 * 为什么用原生 JS 而非 React 状态？
 * - 这些动画与 React 组件生命周期无关，是纯 DOM 操作
 * - 通过 script 注入可以避免 React re-render 带来的性能开销
 * - IntersectionObserver 需要直接操作 DOM 元素
 */
const landingScript = `
// 滚动进度条：计算页面滚动百分比，更新进度条宽度
const progress = document.getElementById('progress');
const nav = document.getElementById('nav');
if (progress && nav) {
  window.addEventListener('scroll', () => {
    const s = document.documentElement;
    const pct = (s.scrollTop / (s.scrollHeight - s.clientHeight)) * 100;
    progress.style.width = pct + '%';
    // 滚动超过 60px 时给导航栏添加 scrolled 类，改变背景透明度
    nav.classList.toggle('scrolled', s.scrollTop > 60);
  });
}

/**
 * 移动端汉堡菜单切换
 * 点击汉堡按钮展开/收起导航链接下拉面板
 * 点击任意链接后自动收起菜单
 */
const navToggle = document.getElementById('navToggle');
const navLinks = document.querySelector('.nav-links');
if (navToggle && navLinks) {
  navToggle.addEventListener('click', () => {
    const isOpen = navLinks.classList.toggle('open');
    navToggle.classList.toggle('open', isOpen);
    navToggle.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
  });
  // 点击导航链接后自动收起菜单
  navLinks.querySelectorAll('a').forEach(link => {
    link.addEventListener('click', () => {
      navLinks.classList.remove('open');
      navToggle.classList.remove('open');
      navToggle.setAttribute('aria-expanded', 'false');
    });
  });
}

/**
 * IntersectionObserver —— 元素入场动画
 *
 * 当元素进入视口（可见区域）时，添加 visible 类触发 CSS 渐入动画
 * threshold: 0.12 表示元素 12% 可见时触发
 * rootMargin: '-40px' 底部留出 40px 提前触发，避免滚动到底部才看到动画
 */
const obs = new IntersectionObserver((entries) => {
  entries.forEach(e => {
    if (e.isIntersecting) {
      e.target.classList.add('visible');
    }
  });
}, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });

// 收集所有需要入场动画的元素
const animated = document.querySelectorAll(
  '.stat-item, .section-eyebrow, .section-eyebrow-light, .problem-lead, ' +
  '.pain-card, .solution-title, .step-node, .features-title, .features-sub, ' +
  '.feature-card, .mode-card, .themes-title, .theme-chip, ' +
  '.poetry-title, .poetry-desc, .poetry-body, .poetry-tags, .poem-card, ' +
  '.craft-card, .quote-mark, .quote-text, .quote-src, ' +
  '.cta-title, .cta-sub, .cta-buttons'
);

/**
 * 为每个动画元素设置交错延迟
 * (i % 4) * 0.08s 确保每组最多 4 个元素有不同延迟，避免等待时间过长
 * 例如：第 0 个 0s，第 1 个 0.08s，第 2 个 0.16s，第 3 个 0.24s，第 4 个又回到 0s
 */
animated.forEach((el, i) => {
  el.style.transitionDelay = (i % 4) * 0.08 + 's';
  obs.observe(el);
});

/**
 * 省份网格动画 —— "用户共创"功能卡片中的装饰性元素
 *
 * 从 34 个省级行政区中选取部分作为"已点亮"状态
 * 每 1.2 秒随机点亮一个未点亮的省份，1.8 秒后熄灭
 * 营造"正在被越来越多用户点亮"的视觉暗示
 */
const provs = ['京','津','沪','渝','冀','豫','云','辽','黑','湘','皖','鲁','新','苏','浙','赣','鄂','桂','甘','晋','蒙','陕','吉','闽'];
const lit = new Set([0,2,6,7,9,11,14,15,17,22]); // 初始已点亮的省份索引
const grid = document.getElementById('provGrid');
if (grid && grid.children.length === 0) {
  provs.forEach((p,i) => {
    const d = document.createElement('div');
    d.className = 'prov-mini' + (lit.has(i) ? ' lit' : '');
    d.textContent = p;
    grid.appendChild(d);
  });
}

if (grid) {
  // 每 1.2 秒随机点亮一个未点亮的省份格子
  setInterval(() => {
    const cells = grid.querySelectorAll('.prov-mini:not(.lit)');
    if (cells.length === 0) return;
    const rand = cells[Math.floor(Math.random() * cells.length)];
    rand.classList.add('lit');
    setTimeout(() => rand.classList.remove('lit'), 1800);
  }, 1200);
}

// 主题标签点击切换：点击时移除所有 active，给当前标签添加 active
document.querySelectorAll('.theme-chip').forEach(chip => {
  chip.addEventListener('click', () => {
    document.querySelectorAll('.theme-chip').forEach(c => c.classList.remove('active'));
    chip.classList.add('active');
  });
});

/**
 * 滚动文字条内容生成
 * 将关键词用中点分隔后复制一份（html + html），实现无缝循环滚动
 * 使用 CSS animation 实现水平平移
 */
const stripItems = ['非遗寻路', '文化侦探', '战役还原', '诗词寻迹', '多人对战', '成就徽章', '用户共创', 'AI生成'];
const stripTrack = document.getElementById('stripTrack');
if (stripTrack && stripTrack.children.length === 0) {
  const html = stripItems.map(t => '<span style="color:rgba(249,245,239,0.6);font-size:14px;letter-spacing:1px;text-transform:uppercase">' + t + '</span>').join('<span style="color:var(--amber);margin:0 12px">·</span>');
  stripTrack.innerHTML = html + html; // 重复两次实现无缝滚动
}
`;

/**
 * 首页落地页组件（默认导出）
 *
 * 组件职责：
 * 1. 将 HTML 模板中的开发/设计文案替换为生产环境文案
 * 2. 在 useEffect 中执行客户端初始化逻辑（视频背景、脚本注入、DOM 操作）
 * 3. 通过 dangerouslySetInnerHTML 渲染静态 HTML 内容
 *
 * 文案替换说明：
 * - "查看设计文档" → "了解玩法"：面向用户的文案不需要暴露内部文档
 * - "申请体验 →" → "开始答题 →"：生产环境直接引导用户使用
 *
 * 字体加载：
 * - Noto Serif SC：衬线字体，用于标题，呼应非遗文化感
 * - Noto Sans SC：无衬线字体，用于正文，保证可读性
 * - DM Serif Display：英文衬线字体，用于英文装饰
 */
export default function HomePage() {
  const productionLandingMarkup = landingMarkup
    .replaceAll("查看设计文档", "了解玩法")
    .replaceAll("申请体验 →", "开始答题 →");

  /**
   * 客户端初始化 effect
   *
   * 执行以下 DOM 操作（这些操作无法在 JSX 中完成）：
   *
   * 1. 背景视频插入：
   *    - 动态创建 <video> 元素插入到 hero 区域
   *    - 静音、自动播放、循环、移动端内联播放
   *    - 设置 poster 作为视频加载前的占位图
   *    - 播放失败时隐藏视频（某些浏览器会阻止自动播放）
   *
   * 2. 按钮链接替换：
   *    - 将导航栏和 CTA 按钮的 href 从锚点替换为实际路由
   *    - 使用 querySelector + setAttribute 操作 DOM，因为内容是字符串模板
   *
   * 3. 脚本注入：
   *    - 将交互脚本通过 <script> 标签注入到 body
   *    - 使用 __xunjiLandingLoaded 标记防止重复注入（React Strict Mode 下可能执行两次）
   *
   * 4. 清理函数：
   *    - 移除动态创建的 video 和 script 元素
   *    - 重置 __xunjiLandingLoaded 标记
   */
  useEffect(() => {
    const landingWindow = window as Window & { __xunjiLandingLoaded?: boolean };
    const hero = document.querySelector(".hero");
    // 动态创建视频元素，因为无法在字符串模板中嵌入 React 状态管理
    const video = document.createElement("video");
    video.className = "hero-video-bg";
    video.muted = true;
    video.defaultMuted = true;
    video.autoplay = true;
    video.loop = true;
    video.playsInline = true;       // iOS 必须设置，否则会全屏播放
    video.preload = "auto";
    video.poster = "/homepic.png";  // 视频加载前的占位图
    video.setAttribute("aria-hidden", "true"); // 装饰性视频对屏幕阅读器隐藏
    video.setAttribute("muted", "");
    video.setAttribute("playsinline", "");
    video.src = "/jieshao.mp4";
    hero?.prepend(video); // 插入到 hero 区域最前面，作为背景
    // 播放失败时静默隐藏，不影响页面功能
    void video.play().catch(() => {
      video.style.display = "none";
    });

    // 将导航栏和 Hero 区域的按钮链接替换为实际路由
    const navCta = document.querySelector(".nav-cta");
    navCta?.setAttribute("href", "/play");
    const heroPrimary = document.querySelector(".hero-ctas .btn-primary");
    heroPrimary?.setAttribute("href", "/play");
    if (heroPrimary) heroPrimary.textContent = "开始答题";
    const heroSecondary = document.querySelector(".hero-ctas .btn-secondary");
    heroSecondary?.setAttribute("href", "#how");
    if (heroSecondary) heroSecondary.textContent = "了解玩法";
    const ctaPrimary = document.querySelector(".cta-btn-primary");
    ctaPrimary?.setAttribute("href", "/play");
    if (ctaPrimary) ctaPrimary.textContent = "开始答题 →";
    const ctaOutline = document.querySelector(".cta-btn-outline");
    ctaOutline?.setAttribute("href", "/create");
    if (ctaOutline) ctaOutline.textContent = "我来出题";

    // 注入客户端交互脚本（仅首次执行）
    let script: HTMLScriptElement | null = null;
    if (landingScript && !landingWindow.__xunjiLandingLoaded) {
      landingWindow.__xunjiLandingLoaded = true;
      script = document.createElement("script");
      script.textContent = "(function(){\n" + landingScript + "\n})();";
      document.body.appendChild(script);
    }

    // 清理函数：组件卸载时移除动态元素，避免内存泄漏
    return () => {
      video.remove();
      script?.remove();
      landingWindow.__xunjiLandingLoaded = false;
    };
  }, []);

  return (
    <>
      {/* 预连接 Google Fonts 服务器，加速字体加载 */}
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
      <link
        href="https://fonts.googleapis.com/css2?family=Noto+Serif+SC:wght@300;400;600;700;900&family=Noto+Sans+SC:wght@300;400;500&family=DM+Serif+Display:ital@0;1&display=swap"
        rel="stylesheet"
      />
      {/* 用 landing-root 包裹内容，隔离落地页 CSS 样式，防止污染全局样式 */}
      <div className="landing-root" dangerouslySetInnerHTML={{ __html: productionLandingMarkup }} />
    </>
  );
}
