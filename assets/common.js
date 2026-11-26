// =============================================
// YHuo 全站脚本（多页面改造：由原 index.html 主 IIFE 提取）
// 所有页面共用； meteor 流星特效已并入文件尾部。
// =============================================
// =============================================
// 全屏开场动画（2026-10-04）：这里只做编排，判定在八页外壳 head 内联小片段——
// 会话一次（yhuoIntroDone，本地测试期临时摘除中）/ 深链 #hash 跳过（分享落地直奔内容）/
// reduced-motion 跳过 / 后台功能开关关掉跳过（读 head 已缓存的 window.__FF_CACHE.intro，2026-10-06）；
// ⚠️ 2026-10-06 起本地测试期临时改成「每次整页加载都演」（摘掉会话旗标），上线前须回退，见八页 head 片段内的回退说明。
// 命中才打 html.intro-pending。本文件是 body 末尾的同步脚本：封面（html.intro-pending::after，
// site.css「开场动画」段）从首帧就盖着站点，脚本到达后补字标入场、到点**整层封面淡出**揭幕。
// 2026-10-06 追加两处：①字标入场等 document.fonts.ready（300ms 上限）再起，免 Web 字体闪换；
// ②开场期推迟流星层 / 雨雪粒子挂载（它们被封面盖住看不见，挂上纯属白跑，是「打开还是卡」的主因）。
// 铁律：任何一步出错当场拆封面放行，绝不能把站点捂在封面后面；
// head 片段另有 9 秒自含兜底定时器（不依赖本文件，无条件拆解）。
// 2026-10-06：原intro-go 信号类确认为死类（全仓零消费者，head 兜底定时器并未读它，注释曾失真）已删。
// =============================================
(function () {
  var root = document.documentElement;
  if (!root.classList.contains('intro-pending')) return; // head 没打类＝本会话已放过/深链/减动效/后台关掉，不演

  // 计时工具 + 提升到闭包作用域的引用（2026-10-06）：跳过输入 onDisturb 可能在任何时刻触发，
  // 包括 boot()（字体就绪后）之前，故 finish/barEl/barFill/real/po 必须是闭包级、且使用处一律判空。
  function now() { return (window.performance && performance.now) ? performance.now() : Date.now(); }
  var barEl = null, barFill = null, real = null, po = null;
  var done = false, started = false, tBoot = 0;

  function cleanup() {
    try {
      // intro-fontpending 也要摘：万一在字体就绪前就被跳过，boot() 会早退，这个暂停类不能留在 html 上
      root.classList.remove('intro-pending', 'intro-out', 'intro-skip', 'intro-fontpending');
      var el = document.getElementById('introRoot');
      if (el && el.parentNode) el.parentNode.removeChild(el);
    } catch (e) {}
  }

  var ovOk = false, ov = null;
  try {
    // ⚠️ 顺序：先给 <html> 加 .intro-fontpending，再插入字标。
    // 字标元素一进 DOM 才会触发 DM Sans / JetBrains Mono 的字体请求（不插就不下字体），
    // 而 site.css 会把这五条入场动画暂停在 0% 起点；等字体就绪（或 300ms 上限到）由 boot() 摘类解冻。
    // 目的 = 消除「先显本地字体、再换成 Web 字体」的闪跳（2026-10-06）。
    root.classList.add('intro-fontpending');
    ov = document.createElement('div');
    ov.id = 'introRoot';
    ov.setAttribute('aria-hidden', 'true');
    ov.innerHTML = '<div class="intro-brand">'
      + '<span class="intro-word">YHuo<i class="intro-dot"></i></span>'
      + '<span class="intro-sub">个人主页</span>'
      + '</div>'
      // 开场进度条（2026-10-06）：两种模式——
      //   快（脚本 ≤2s 到）= 假进度条：一条线按停顿时长匀速走完，纯装饰、时机与揭幕严格同步。
      //   慢（脚本 >2s到）= 真进度条：观测真实资源到达率（Resource Timing，零额外网络请求），
      //     走到 100% 即揭幕，但有 WAIT_CAP 上限兜底，绝不把站点捂死。
      + '<div class="intro-progress"><i></i></div>';
    document.body.appendChild(ov);
    barEl = ov.querySelector('.intro-progress');
    barFill = ov.querySelector('.intro-progress > i');
    ovOk = true;
  } catch (e) {
    cleanup(); // 出错绝不久留（含摘 intro-fontpending）
  }
  if (!ovOk) return; // 封面没建立起来：交给 head 的 9 秒兜底拆解，不再走编排

  // ---- 真进度：资源到达率（仅慢线路启用）— 由 boot() 在解冻后调用 ----
  // 用 Resource Timing 观测**已经在下载**的资源，零额外请求——不重新 fetch 任何接口
  // （/api/settings 站内已被请求 4 次，再加一次只会更慢）。
  // 分子=已 responseEnd 的资源数，分母=已发起的资源数；分母会随新资源发起而增长，
  // 故进度可能回退——这是真实取舍，如实反映「还在加载」。
  function setupReal() {
    try {
      // 只算影响首屏观感的资源（脚本/样式/图片/媒体/接口），排除 beacon 之类噪声，
      // 免得一个 ping 把进度拖在 90%
      var WANT = /\/assets\/|\.(?:js|css|png|jpe?g|webp|gif|svg|mp4|mp3|webm|woff2?)(?:\?|$)|\/api\//;
      function calcReal() {
        var list = performance.getEntriesByType('resource') || [];
        var all = 0, landed = 0;
        for (var i = 0; i < list.length; i++) {
          if (!WANT.test(list[i].name)) continue;
          all++;
          if (list[i].responseEnd > 0) landed++;
        }
        // 分母为 0（无可观测资源）时视为已完成，交由 WAIT_CAP 兜底揭幕
        return all === 0 ? 1 : landed / all;
      }
      real = calcReal;
      if (barFill) {
        // ⚠️ 写 transform: scaleX() 而非 width（2026-10-06 站长报「卡」后改）：
        // 起始态 CSS 里已是 scaleX(0)，这里同属性覆盖不冲突；width 则是重绘属性。
        // 且此处**必须**同时把 transform-origin 交给 CSS（已设 left center），不要 inline 重设。
        barFill.style.animation = 'none';   // 真进度改由 JS 逐帧写，否则与 CSS 动画打架
        barFill.style.transform = 'scaleX(' + (Math.round(calcReal() * 1000) / 1000) + ')';
      }
      if (barEl) barEl.classList.add('is-real');
      // 资源陆续到位时刷新；走满即揭幕（真进度的意义：资源到齐才揭示）。
      // ⚠️ observe({buffered:true}) 会**同步**回调一次，此刻 done/finish 尚未就位，
      // 故延到下一帧再 observe，避开闭包初始化竞态。
      if (window.PerformanceObserver) {
        try {
          po = new PerformanceObserver(function () {
            if (done || !barFill) return;
            var p = calcReal();
            barFill.style.transform = 'scaleX(' + (Math.round(p * 1000) / 1000) + ')';
            if (p >= 0.999) {
              // 最小展示时间 900ms（服务「看清」）：真进度可能瞬间到位（资源早已缓存），
              // 若立刻揭幕，副标（820ms 落位）根本来不及看清。不满 900ms 就延后揭幕。
              var wait = 900 - (now() - tBoot);
              if (wait > 0) setTimeout(function () { finish(false); }, wait);
              else finish(false);
            }
          });
          var startObs = function () {
            if (done) { po = null; return; }   // 已收尾就别再挂观测器，避免泄漏
            try { po.observe({ type: 'resource', buffered: true }); } catch (e2) { po = null; }
          };
          if (window.requestAnimationFrame) requestAnimationFrame(startObs);
          else setTimeout(startObs, 0);
        } catch (e2) { po = null; /* 观测器不可用则退回纯等待 + 上限兜底 */ }
      }
    } catch (e) { real = null; }
  }

  function stopReal() { if (po) { try { po.disconnect(); } catch (e) {} po = null; } }
  function finish(fast) {
    if (done) return;
    done = true;
    detach();
    stopReal();
    // 跳过时先把剩余进度冲满再揭幕——避免「线停在半路突然消失」。
    // 假进度：CSS 里 --intro-progress-dur 已被 intro-skip 收短到 300ms，动画自然冲线。
    // 真进度：CSS 动画已停（改由 JS 写 transform），瞬变会跳，故显式补一条过渡再置满。
    if (fast && barFill) {
      // 真进度下 CSS 动画已停（transform 由 JS 写），故补一条 280ms 过渡再置满，避免瞬变跳。
      // 假进度下 CSS 动画本身走 --intro-progress-dur（intro-skip 已收短到 300ms），无需干预。
      if (real) {
        barFill.style.transition = 'transform 280ms cubic-bezier(0.32, 0.72, 0, 1)';
        barFill.style.transform = 'scaleX(1)';
      }
    }
    root.classList.add('intro-out');
    if (fast) root.classList.add('intro-skip'); // 快速淡出（CSS 里 --intro-fade-dur 收短到 300ms）
    // 与淡出时长对齐（500/300ms）留余量；不用 animationend——后台标签动画事件不可靠。
    // ⚠️ 硬约束：cleanup 延时必须 ≥ 淡出时长，否则先摘类再播完动画、封面凭空消失。
    setTimeout(cleanup, fast ? 340 : 580);
  }
  function onDisturb() { finish(true); } // 任意输入（点/键/滚/触）即跳过
  function detach() {
    for (var j = 0; j < DISTURB.length; j++) window.removeEventListener(DISTURB[j], onDisturb);
  }
  var DISTURB = ['pointerdown', 'keydown', 'wheel', 'touchstart'];
  // 跳过监听**立即挂**，不等字体——用户在字体等待期间点一下就该能跳过
  for (var i = 0; i < DISTURB.length; i++) {
    window.addEventListener(DISTURB[i], onDisturb, { passive: true });
  }

  // ---- 揭幕编排：boot() = 摘字体暂停类 + 起计时 ----
  // 字体就绪（或 300ms 上限到）才 boot，避免字标入场跑在字体交换之前；
  // 计时从 boot 起算，故「字标 820ms 落位 → 停顿 PAUSE」的关系不受字体等待影响。
  function boot() {
    if (done || started) return;   // 已跳过 / 已启动
    started = true;
    root.classList.remove('intro-fontpending');   // 解冻：五条入场动画同帧一起跑
    tBoot = now();
    // 线路慢、脚本到得晚（>2s）：封面早看腻了，压缩停顿少耽误人（但仍保证副标 820ms 落位）。
    var late = !!(window.performance && performance.now && performance.now() > 2000);
    var PAUSE = late ? 1000 : 1400;         // 假进度条走完的时刻（也是快线路的揭幕停顿）
    var WAIT_CAP = late ? 2600 : 1600;      // 真进度模式的上限：超过就强制揭幕，不等资源
    if (ov) ov.style.setProperty('--intro-progress-dur', PAUSE + 'ms');
    if (late) setupReal();                  // 慢线路：真进度条（快线路走 CSS 假进度条，不调它）
    // 快线路：假进度条匀速走完 PAUSE 即揭幕。
    // 慢线路：真进度条由 PerformanceObserver 驱动、走到 100% 时 finish()；这里只兜一个上限，
    //   到点仍未满则强制揭幕（资源没到就让它后台继续，绝不把站点捂在封面后面）。
    if (real) setTimeout(function () { finish(false); }, WAIT_CAP);
    else setTimeout(function () { finish(false); }, PAUSE);
  }

  // 字体竞速：document.fonts.ready 先到则立即 boot；300ms 上限先到也 boot（字体被墙不卡死）。
  var fontDone = false;
  try {
    void ov.offsetHeight; // 强制一次布局，让浏览器确定字标需要哪些字形、把字体请求排上队
    fontDone = !!(document.fonts && document.fonts.status === 'loaded');
  } catch (e) {}
  if (fontDone || !document.fonts || !document.fonts.ready) {
    boot();
  } else {
    var fontCap = setTimeout(function () { boot(); }, 300);
    document.fonts.ready.then(function () { clearTimeout(fontCap); boot(); })
      .catch(function () { clearTimeout(fontCap); boot(); });
  }
})();

// =============================================
// 节气与流星雨历法（2026-09-17，创意集 1.2/1.3）：纯函数挂 window.__siteCalendar，
// 供首页「今日印记」（节气红章/流星雨极大预告，startHomeClock 段 applyHeroMarks）
// 与文件尾流星 IIFE 的极大夜密度加倍共用。放最前：首页模块启动时就要用。
// 节气日期用「寿星公式」现算（21 世纪系数；1~2 月节气的闰年修正 L 取 (y-1)/4），
// 不带年份表；极少数已知例外年份会差一天，装饰性显示可接受。
// =============================================
window.__siteCalendar = (function () {
  // [月, 节气名, 21 世纪 C 系数]
  var TERMS = [
    [1, '小寒', 5.4055], [1, '大寒', 20.12],
    [2, '立春', 3.87], [2, '雨水', 18.73],
    [3, '惊蛰', 5.63], [3, '春分', 20.646],
    [4, '清明', 4.81], [4, '谷雨', 20.1],
    [5, '立夏', 5.52], [5, '小满', 21.04],
    [6, '芒种', 5.678], [6, '夏至', 21.37],
    [7, '小暑', 7.108], [7, '大暑', 22.83],
    [8, '立秋', 7.5], [8, '处暑', 23.13],
    [9, '白露', 7.646], [9, '秋分', 23.042],
    [10, '寒露', 8.318], [10, '霜降', 23.438],
    [11, '立冬', 7.438], [11, '小雪', 22.36],
    [12, '大雪', 7.18], [12, '冬至', 21.94]
  ];
  function solarTerm(d) {
    var y = d.getFullYear() % 100, m = d.getMonth() + 1, day = d.getDate();
    for (var i = 0; i < TERMS.length; i++) {
      var t = TERMS[i];
      if (t[0] !== m) continue;
      var l = m <= 2 ? Math.floor((y - 1) / 4) : Math.floor(y / 4);
      if (Math.floor(y * 0.2422 + t[2]) - l === day) return t[1];
    }
    return null;
  }
  // 主要年度流星雨极大日（每年日期稳定，不追单年精确预报）
  var SHOWERS = [
    [1, 4, '象限仪座'], [4, 22, '天琴座'], [5, 6, '宝瓶座η'],
    [8, 13, '英仙座'], [10, 8, '天龙座'], [10, 21, '猎户座'],
    [11, 17, '狮子座'], [12, 14, '双子座']
  ];
  function meteorShower(d) {
    var m = d.getMonth() + 1, day = d.getDate();
    for (var i = 0; i < SHOWERS.length; i++) {
      if (SHOWERS[i][0] === m && SHOWERS[i][1] === day) return SHOWERS[i][2];
    }
    return null;
  }
  return { solarTerm: solarTerm, meteorShower: meteorShower };
})();
// =============================================
// 前端错误自动上报（RUM，2026-09-10）：全站最早的独立采集段，放在主 IIFE 之前——
// 哪怕主脚本自己加载/启动失败，这里的钩子也已就位。三路采集：
//   window.onerror（同步 JS 错误）+ unhandledrejection（未处理的 Promise 拒绝）+ 捕获阶段
//   error 监听（资源加载失败 css/js/img 404，error 不冒泡只有捕获阶段抓得到），
//   统一 POST /api/rum 入 D1，后台状态页「前端错误」卡可看可清。
// 自保护三律（采集器自己绝不能产生新错误）：
//   ① 过滤：消息含 chrome-extension:// / extension:// / ResizeObserver loop 直接忽略（扩展报错与无害噪音）；
//   ② 节流：每 10 秒最多发 1 条（lastSent 在发请求前置位，失败也不补发，与服务端 X-Err-Id 限速配对）；
//   ③ 静默：上报 fetch 用 keepalive（页面随即卸载也发得出去）+ 整体 try/catch + .catch 空处理，
//      响应体不读不判断——服务端永远返回 200，任何一步炸都当没发生。
// 预览 iframe 不采集（坑 29：window.self !== window.top 直接退出——缩略帧是同源同码的完整
// 第二实例，帧里报的错主站同样会报，采了只刷噪音）。
// =============================================
  (function () {
    if (window.self !== window.top) return; // 坑 29：预览 iframe 是完整第二实例，别刷错误噪音
    var lastSent = 0;
    function ver() {
      try {
        var m = document.querySelector('meta[name="build-version"]');
        return (m && m.content) || 'dev';
      } catch (e) { return 'dev'; }
    }
    function errId() {
      // 会话随机 id：服务端按它做「每 10 秒最多 1 条」限速；sessionStorage 不可用（隐私模式等）就退化为空
      try {
        var id = sessionStorage.getItem('yhuoErrId');
        if (!id) {
          id = Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
          sessionStorage.setItem('yhuoErrId', id);
        }
        return id;
      } catch (e) { return ''; }
    }
    function send(msg, stack) {
      try {
        msg = String(msg || '');
        if (!msg) return;
        // ① 过滤：浏览器扩展注入脚本的报错与 ResizeObserver 无害噪音，不入库
        if (msg.indexOf('chrome-extension://') > -1 || msg.indexOf('extension://') > -1 || msg.indexOf('ResizeObserver loop') > -1) return;
        // ② 节流：每 10 秒最多 1 条；时间戳先置位——上报失败不重试不补发，杜绝错误风暴
        var now = Date.now();
        if (now - lastSent < 10000) return;
        lastSent = now;
        fetch('/api/rum', {
          method: 'POST',
          keepalive: true,
          headers: { 'Content-Type': 'application/json', 'X-Err-Id': errId() },
          body: JSON.stringify({
            msg: msg.slice(0, 300),
            stack: String(stack || '').slice(0, 1200),
            path: location.pathname,
            version: ver()
          })
        }).catch(function () {}); // ③ 静默：网络失败也当没发生
      } catch (e) { /* ③ 静默：采集器任何一步都不能抛新错 */ }
    }
    window.onerror = function (msg, src, line, col, err) {
      send(msg, err && err.stack);
    };
    window.addEventListener('unhandledrejection', function (e) {
      var r = e && e.reason;
      send(r && r.message ? r.message : String(r), r && r.stack);
    });
    // 资源加载失败（css/js/img 404 等）：捕获阶段监听（error 不冒泡）；target 有 src/href 才是资源
    // 错误（target=window 的是 JS 错误，已由 onerror 处理，跳过防双报），msg 加 [资源] 前缀 + URL
    window.addEventListener('error', function (e) {
      var t = e && e.target;
      if (t && t !== window && (t.src || t.href)) send('[资源] ' + (t.src || t.href), '');
    }, true);
  })();

  (function () {
    'use strict';

    // =========================
    // 滚动模糊揭示（2026-09-07 接入参考博客站 04 号特效）：栏目卡片等进视口时从「模糊+下移」逐个清晰，
    // 同批进入的按序 stagger（--reveal-delay，封顶 6 档），已揭示不重播。位置判断法（top < 94% 视口）
    // 对快速滚动/锚点跳转/滚动恢复稳健：被跳过的内容直接出现不补播。CSS 在 site.css「滚动模糊揭示」段
    //（:not(.is-revealed) 隐藏 + .is-revealed 播动画，fill 只用 backwards——坑 22 同源，both 会残留
    // transform 改掉 fixed 后代包含块；也不用 transition，避免常驻覆盖卡片自身的 hover 过渡）。
    // 门控类 fx-reveal 由 head 内联脚本打（无 JS / prefers-reduced-motion 不打，内容常显）；
    // 目标限定 .page-main 内——外壳浮层（外观抽屉/个人主页/登录卡都是 .apple-card）不参与揭示。
    // 放在最前：即使后面哪个模块抛错，揭示监听也已就位，不会出现内容永久隐藏
    // =========================
    window.__fxRevealBoot = true; // head 内联脚本 3 秒兜底的活口标记：本文件正常启动就不摘 fx-reveal 类
    (function () {
      var reduceMQ = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
      if (!reduceMQ || reduceMQ.matches) return;
      if (!document.documentElement.classList.contains('fx-reveal')) return;
      var SEL = '.page-main :is(.album-bar, .apple-card, .doc-card, .note, .notes-year)'; // 与 site.css 揭示清单同款（两侧同步改）
      // 文档阅读层（docViewer 是外壳浮层，不在 .page-main 内，单独一档）：mdToHtml 的顶层块 +
      // 更新日志时间轴按天（.cl-day）逐块揭示；只在阅读层开着时采集（关着 display:none 量到 0 会全部被误判已入视口）
      // hr 必须与 site.css 揭示清单同款——CSS 把 hr 压成 opacity:0 待揭示，这里不采集它就永远隐身（mdToHtml 会产 <hr>）
      var SEL_DOC = '#docArticle > :is(h1,h2,h3,h4,h5,h6,p,ul,ol,pre,blockquote,table,img,hr,div:not(.cl-timeline)), #docArticle .cl-day';
      var targets = [];
      var docTargets = [];
      var ticking = false;
      function collect() {
        if (document.documentElement.classList.contains('intro-pending')) return; // 开场期间不采集，省掉全量选择器+布局测量
        targets = Array.prototype.slice.call(document.querySelectorAll(SEL));
        var viewer = document.getElementById('docViewer');
        docTargets = (viewer && !viewer.hidden) ? Array.prototype.slice.call(document.querySelectorAll(SEL_DOC)) : [];
      }
      function show() {
        ticking = false;
        // 开场动画期间一律不揭示（2026-10-06 防卡）：scroll/resize/MutationObserver
        // 都可能在此期间触发 show()，绕过启动处的推迟逻辑，必须在此处兜住。
        if (document.documentElement.classList.contains('intro-pending')) return;
        var line = window.innerHeight * 0.94;
        var batch = [];
        var i, el;
        for (i = 0; i < targets.length; i++) {
          el = targets[i];
          if (!el.classList.contains('is-revealed') && el.getBoundingClientRect().top < line) batch.push(el);
        }
        for (i = 0; i < docTargets.length; i++) {
          el = docTargets[i];
          if (!el.classList.contains('is-revealed') && el.getBoundingClientRect().top < line) batch.push(el);
        }
        for (i = 0; i < batch.length; i++) {
          batch[i].style.setProperty('--reveal-delay', Math.min(i, 6) * 0.06 + 's');
          batch[i].classList.add('is-revealed');
          // 时钟冻结兜底（2026-10-16 站长真机「爱弥斯官方相册打不开」同源）：fx-reveal-in 是
          // CSS 动画，fill:backwards——渲染层动画时钟不推进时（IAB 内嵌 iframe 实测 t 恒 0；
          // 移动端后台节流/省电分屏同类）is-revealed 壳永久卡在 from 帧 opacity:0，照片墙
          // 全被隐形壳罩住。终态声明盖不过 running 动画的帧值，必须到点后用类把动画整个摘掉。
          // setTimeout 不依赖动画时钟（watchdog 同源可靠），delay+0.65s 后补 reveal-done
          //（CSS：animation:none+终态三件套）；动画正常跑完的环境多摘一次无感
          (function (el) {
            var d = Math.min(i, 6) * 0.06;
            setTimeout(function () { el.classList.add('reveal-done'); }, Math.round(d * 1000) + 650);
          })(batch[i]);
        }
      }
      function queueShow() {
        if (!ticking) {
          ticking = true;
          window.requestAnimationFrame(show);
        }
      }
      // ⚠️ 开场动画期间**先不采集不揭示**（2026-10-06 站长报「打开过程中还是卡」后改）：
      // 本模块会给几十个卡片同时播 `fx-reveal-in`（含 filter: blur(10px) 逐帧重绘，0.6s×N），
      // 若与开场动画（1.8s）重叠，两批重绘叠加 = 明显卡顿。
      // 做法=开场期间（html.intro-pending 挂着）推迟启动，等揭幕完成摘类后再采集揭示。
      // 此时卡片内容仍被 CSS 的 :not(.is-revealed) 压成 opacity:0——但**此时它们被封面完全盖住看不见**，
      // 揭幕那一刻类已摘、内容已在同一帧被批量打上 is-revealed 并开始动画，观感无空窗。
      var introHold = document.documentElement.classList.contains('intro-pending');
      function startReveal() {
        collect();
        show();
      }
      if (introHold) {
        // 开场最长 9 秒（head 片段自含兜底），超时也必须启动，绝不永久藏内容
        var waited = 0;
        var iv = setInterval(function () {
          waited += 100;
          if (!document.documentElement.classList.contains('intro-pending') || waited >= 9000) {
            clearInterval(iv);
            startReveal();
          }
        }, 100);
      } else {
        startReveal();
      }
      window.addEventListener('scroll', queueShow, { passive: true });
      window.addEventListener('resize', queueShow, { passive: true });
      window.addEventListener('load', queueShow);
      // 阅读层是内部容器滚动（.doc-scroll），window scroll 收不到，单独挂
      var docScrollEl = document.querySelector('#docViewer .doc-scroll');
      if (docScrollEl) docScrollEl.addEventListener('scroll', queueShow, { passive: true });
      // 动态内容防抖重扫：pjax 换页替换 main 内容、docs/notes/board 接口返回后插图、阅读层 openDoc 注入正文，
      // 都从这里重新采集+揭示
      var rescanTimer = 0;
      if (typeof MutationObserver === 'function') {
        var mainEl = document.querySelector('.page-main');
        var docViewerEl = document.getElementById('docViewer');
        var mo = new MutationObserver(function () {
          clearTimeout(rescanTimer);
          rescanTimer = setTimeout(function () { collect(); show(); }, 80);
        });
        if (mainEl) mo.observe(mainEl, { childList: true, subtree: true });
        if (docViewerEl) mo.observe(docViewerEl, { childList: true, subtree: true });
      }
    })();

    // =========================
    // DOM 引用
    // =========================
    var siteHeader = document.getElementById('siteHeader');
    var progressBar = document.getElementById('progressBar');
    var backTopBtn = document.getElementById('backTop');
    var themeBtn = document.getElementById('themeToggle');
    
    var navLinks = Array.prototype.slice.call(document.querySelectorAll('.nav-link'));
    var sectionLinks = navLinks.filter(function (a) {
      return a.getAttribute('data-target');
    });
    var sections = sectionLinks.map(function (a) {
      return document.getElementById(a.getAttribute('data-target'));
    }).filter(Boolean);

    var clockDateEl = document.getElementById('clockDate');

    var miniPlayer = document.getElementById('miniPlayer');
    var miniTitle = document.getElementById('miniTitle');
    var miniPlayBtn = document.getElementById('miniPlayBtn');
    var miniPlayIcon = document.getElementById('miniPlayIcon');
    var miniPrevBtn = document.getElementById('miniPrevBtn');
    var miniNextBtn = document.getElementById('miniNextBtn');
    var miniProgressFill = document.getElementById('miniProgressFill');
    var miniListBtn = document.getElementById('miniListBtn');
    var miniPlaylist = document.getElementById('miniPlaylist');
    var miniPlaylistList = document.getElementById('miniPlaylistList');
    var miniModeBtn = document.getElementById('miniModeBtn');

    var footerTop = document.getElementById('footerTop');

    // =========================
    // 深色模式
    // =========================
    var THEME_KEY = 'apple-theme';
    var iconMoon = document.getElementById('iconMoon');
    var iconSun = document.getElementById('iconSun');

    function applyTheme(theme) {
      if (theme === 'dark') {
        document.documentElement.classList.add('dark');
        if (iconMoon) iconMoon.hidden = true;
        if (iconSun) iconSun.hidden = false;
      } else {
        document.documentElement.classList.remove('dark');
        if (iconMoon) iconMoon.hidden = false;
        if (iconSun) iconSun.hidden = true;
      }
    }

    // 初始化主题（在渲染前尽可能早地应用，避免闪烁）
    var savedTheme = null;
    try {
      savedTheme = localStorage.getItem(THEME_KEY);
    } catch (e) {}
    var prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    applyTheme(savedTheme || (prefersDark ? 'dark' : 'light'));

    // 主题切换动效：新主题从按钮位置圆形扫出（View Transitions API，机制与参考站一致）。
    // Firefox 等不支持 VT 的浏览器自动降级为直接切换；reduced-motion 同样跳过动画
    var themeSwitching = false;
    var themeRevealStyle = document.getElementById('theme-reveal-style');
    if (!themeRevealStyle) {
      themeRevealStyle = document.createElement('style');
      themeRevealStyle.id = 'theme-reveal-style';
      document.head.appendChild(themeRevealStyle);
    }
    // ⚠️ 无外壳页面（如已移除的 /about/，2026-10-08 白屏死表盘根因）没有站点外壳：顶栏/播放器/浮层元素一概不存在，
    // 启动期凡直接绑外壳元素的必须先判空，否则一个 TypeError 会打断整个 IIFE、
    // 连尾部 runPageHook(currentPage,'init') 都到不了
    // 主题切换核心：originEl = 圆形揭示圆心来源（门屏圆钮也要认自己——此前门屏段用
    // themeToggle.click() 转发，门开着时顶栏被门控 display:none、rect 全零，揭示会从
    // 左上角 (0,0) 扫出，2026-10-14 站长实报「点击为什么从左上角开始变化」）。
    // 门屏段跨 IIFE 调用：挂 window（跨段走全局命名空间是本站惯例，同 __FF_CACHE）。
    function toggleThemeFrom(originEl) {
      if (themeSwitching) return;
      var isDark = document.documentElement.classList.contains('dark');
      var next = isDark ? 'light' : 'dark';
      var root = document.documentElement;
      var motionOK = !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
      // 圆心来源优先传进来的元素（有盒才认——0 尺寸元素会把圆心甩到左上角），回退顶栏钮
      var anchor = (originEl && originEl.getBoundingClientRect().width > 0) ? originEl : themeBtn;
      if (motionOK && document.startViewTransition && anchor) {
        var rect = anchor.getBoundingClientRect();
        var x = rect.left + rect.width / 2;
        var y = rect.top + rect.height / 2;
        // 覆盖全屏所需半径：圆心到最远角的距离 + 20px 余量
        var radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y)) + 20;
        // 坐标必须用百分比：快照按设备像素密度光栅化，px 在 2x 屏会只画一半；
        // circle() 的百分比半径按归一化对角线 hypot(W,H)/√2 解析，故半径也要换算
        var xPct = (x / window.innerWidth) * 100;
        var yPct = (y / window.innerHeight) * 100;
        var rPct = radius / (Math.hypot(window.innerWidth, window.innerHeight) / Math.SQRT2) * 100;
        themeSwitching = true;
        anchor.classList.add('is-switching');
        themeRevealStyle.textContent = '@keyframes theme-reveal { from { clip-path: circle(0 at ' + xPct.toFixed(4) + '% ' + yPct.toFixed(4) + '%); } to { clip-path: circle(' + rPct.toFixed(4) + '% at ' + xPct.toFixed(4) + '% ' + yPct.toFixed(4) + '%); } }';
        root.classList.add('theme-vt');
        var vt = document.startViewTransition(function () { applyTheme(next); });
        vt.finished.catch(function () {}).finally(function () {
          themeSwitching = false;
          anchor.classList.remove('is-switching');
          root.classList.remove('theme-vt');
        });
      } else {
        applyTheme(next);
      }
      try { localStorage.setItem(THEME_KEY, next); } catch (e) {}
    }
    if (themeBtn) themeBtn.addEventListener('click', function () { toggleThemeFrom(themeBtn); });
    window.__toggleThemeFrom = toggleThemeFrom;

    // =========================
    // 滚动处理：导航高亮 + 进度条 + 回顶按钮 + 导航阴影
    // =========================
    function onScroll() {
      var scrollY = window.scrollY;
      var doc = document.documentElement;
      var maxScroll = doc.scrollHeight - window.innerHeight;

      // 阅读进度条
      if (progressBar) {
        progressBar.style.width = (maxScroll > 0 ? (scrollY / maxScroll) * 100 : 0) + '%';
      }

      // 导航滚动阴影
      if (siteHeader) {
        siteHeader.classList.toggle('scrolled', scrollY > 10);
      }

      // 导航高亮
      var pos = scrollY + 120;
      var current = sections[0];
      sections.forEach(function (sec) {
        if (sec.offsetTop <= pos) current = sec;
      });
      var id = current ? current.id : '';
      // 多页面：仅首页按滚动位置高亮（子页面导航高亮是静态的，滚动逻辑不许摘掉它）
      if (sections.length && sections[0].isConnected)
      navLinks.forEach(function (a) {
        a.classList.toggle('active', a.getAttribute('data-target') === id);
      });

      // 回到顶部按钮
      if (backTopBtn) {
        backTopBtn.classList.toggle('show', scrollY > 600);
      }
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    // =========================
    // 功能开关（后台「外观 → 功能开关」，/api/settings 下发，缺省全开）
    // 多页面架构（2026-09-05）：原「全屏层统一管理器」（FS_TOP/fsOpen/fsClose/垫底覆盖）与
    // 「路径路由器」（FS_ROUTE/popstate 深链接）已随「栏目拆独立页」整体移除——
    // 文档/AI/留言各是真实页面（/docs/ /ai/ /board/），界面切换 = 真实导航；
    // 跨页无缝与音乐不断播由 IIFE 尾部的 PJAX 路由负责。
    // =========================
    var FLAGS_OFF = {}; // true 的界面/模块前台直接隐藏
    var FF_APPLY_HOOKS = []; // flags 应用后要通知的启动期模块（在各自块级作用域里 push 回调，规避坑 9）
    var PAGE_KEY = document.documentElement.getAttribute('data-page') || 'home'; // 当前页面（各页 <html> 上标死）
    var onGatePassedPageHook = null; // 游客门通过后的页面回调（课表页等需登录页面注册；passGate 触发）
    var schedPageCleanup = null;     // 课表页 document 级监听的清理函数（离页摘除防叠加）
    var PAGE_ROUTE = { home: '/', docs: '/docs/', ai: '/ai/', board: '/board/', schedule: '/schedule/', blog: '/blog/', notes: '/notes/', album: '/album/' };
    var PAGE_TITLES = { home: document.title, docs: '关于 - YHuo', ai: 'AI 助手 - YHuo', board: '留言板 - YHuo', schedule: '课表 - YHuo', blog: '预览 - YHuo', notes: '随笔 - YHuo', album: '相册 - YHuo' };

    // 应用功能开关：给 <html> 打/摘 ff-* 类（CSS 负责隐藏；head 内联脚本已按 localStorage 缓存提前打过，这里按最新配置校正）
    // 并刷新缓存供下次访问首屏预隐藏；天气/歌词条由各自渲染入口判 FLAGS_OFF
    function applyFeatureFlags(flags) {
      flags = flags || {};
      FLAGS_OFF = {
        docsView: flags.docs === false,
        albumView: flags.album === false,
        weather: flags.weather === false,
        lyric: flags.lyric === false,
        video: flags.video === false
      };
      var fc = document.documentElement.classList;
      fc.remove('ff-boot-hide'); // 配置已到达，首访的"先藏后放"状态按真实 flags 放行
      window.__FF_CACHE = flags; // 同步缓存镜像刷新为最新值（启动期代码判断用）
      fc.toggle('ff-docs-off', FLAGS_OFF.docsView);
      fc.toggle('ff-album-off', FLAGS_OFF.albumView);
      fc.toggle('ff-video-off', FLAGS_OFF.video);
      try { localStorage.setItem('yhuoFlags', JSON.stringify(flags)); } catch (e) {}
      if (FLAGS_OFF.video) {
        var vb = document.querySelector('.video-box');
        if (vb) vb.style.display = 'none';
        var hv = document.getElementById('previewVideo');
        if (hv) { try { hv.pause(); } catch (e) {} }
      }
      FF_APPLY_HOOKS.forEach(function (fn) { try { fn(); } catch (e) {} }); // 通知启动期模块按最新开关校正
      // 当前页面本身被开关关闭（后台关掉某栏目后直接访问/停留该页）：整页回首页
      if (PAGE_KEY !== 'home' && FLAGS_OFF[PAGE_KEY + 'View']) location.replace('/');
    }

    // =========================
    // 平滑滚动导航
    // =========================
    sectionLinks.forEach(function (a) {
      a.addEventListener('click', function (e) {
        // 先找目标再决定吞不吞事件：pjax 只换 <main> 不换外壳导航，从首页 pjax 走后
        // 「首页」仍是 data-target 形态——在其他页面 #home 不存在，这里必须放行，
        // 让 document 级 pjax 拦截器接手（href="/" 真链接回首页）；先 preventDefault 会把点击吞成无反应
        var target = document.getElementById(a.getAttribute('data-target'));
        if (!target) return;
        e.preventDefault();
        var top = target.getBoundingClientRect().top + window.scrollY - 52;
        window.scrollTo({ top: top, behavior: 'smooth' });
      });
    });

    // 回到顶部按钮（无外壳页面无此钮，判空同 themeBtn）
    if (backTopBtn) backTopBtn.addEventListener('click', function () {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    // 页脚回顶链接
    if (footerTop) {
      footerTop.addEventListener('click', function (e) {
        e.preventDefault();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    }

    // =========================
    // 首页信息带（2026-11-25 去大时钟）
    // 原 5 次/秒的时钟 tick 与 50ms 毫秒滚数随大时钟一起退役，只保留「日期 + 时段问候 + 今日印记」。
    // 30s 一跳足够跨零点与切时段；顺带告别坑 36 的高频写入（以前毫秒位必须走 nodeValue 才不饿死
    // 揭示模块的 80ms 防抖 MutationObserver，现在首页没有高频 DOM 写入了）。
    // =========================
    var WEEK = ['日', '一', '二', '三', '四', '五', '六'];
    function pad2(n) {
      return (n < 10 ? '0' : '') + n;
    }
    function greetingText(h) {
      if (h < 5) return '夜深了 🌌';
      if (h < 11) return '早上好 ☀️';
      if (h < 13) return '中午好 🍚';
      if (h < 18) return '下午好 🌤️';
      return '晚上好 🌙';
    }
    function updateClock() {
      var d = new Date();
      // 日期翻转（跨零点 / pjax 回首页后的首次 tick）才重算今日印记
      var dateKey = d.getFullYear() + '-' + d.getMonth() + '-' + d.getDate();
      if (dateKey !== lastDateKey) { lastDateKey = dateKey; applyHeroMarks(); }
      if (clockDateEl) {
        clockDateEl.textContent = d.getFullYear() + '.' + pad2(d.getMonth() + 1) + '.' + pad2(d.getDate()) + '  周' + WEEK[d.getDay()];
      }
      if (heroGreeting) {
        heroGreeting.textContent = greetingText(d.getHours());
      }
    }
    var heroGreeting = null;
    var lastDateKey = null; // 今日印记只在日期变化时重算（updateClock）
    var homeClockTimers = [];
    function stopHomeClock() {
      homeClockTimers.forEach(clearInterval);
      homeClockTimers = [];
      // 复位日期键：#heroMarks 随 <main> 被 pjax 重建为初始 hidden，回首页靠 updateClock
      // 的「日期变化」分支重算——不复位的话同一天内回首页永不重算，印记永久消失
      lastDateKey = null;
    }
    function startHomeClock() {
      stopHomeClock();
      clockDateEl = document.getElementById('clockDate');
      heroGreeting = document.getElementById('heroGreeting');
      updateClock();
      homeClockTimers.push(setInterval(updateClock, 30000));
    }

    // 今日印记（2026-09-17，创意集 1.2/1.3）：按当日历法把节气红章 / 流星雨极大预告填进 #heroMarks。
    // 由 updateClock 在日期变化时调用（首页 pjax 回来也会重新走到）；历法是文件头的 window.__siteCalendar。
    // 平日两个都为 null → 整块保持 hidden；元素只在 index.html 的 main 里，其他页直接返回
    function applyHeroMarks() {
      var wrap = document.getElementById('heroMarks');
      if (!wrap || !window.__siteCalendar) return;
      var now = new Date();
      var term = window.__siteCalendar.solarTerm(now);
      var shower = window.__siteCalendar.meteorShower(now);
      if (!term && !shower) { wrap.hidden = true; wrap.textContent = ''; return; }
      wrap.textContent = '';
      if (term) {
        var seal = document.createElement('span');
        seal.className = 'term-seal';
        seal.textContent = term;
        seal.title = '今日' + term;
        wrap.appendChild(seal);
      }
      if (shower) {
        var chip = document.createElement('span');
        chip.className = 'shower-chip';
        var star = document.createElement('i');
        star.className = 'sc-star';
        star.setAttribute('aria-hidden', 'true');
        star.textContent = '✦';
        chip.appendChild(star);
        chip.appendChild(document.createTextNode(' 今夜 · ' + shower + '流星雨极大'));
        wrap.appendChild(chip);
      }
      wrap.hidden = false;
    }

    // =========================
    // 一言池：当日缓存（texts 数组，兼容旧 text 单条）优先，否则并行拉 6 条去重；
    // 寄语区与歌词条待机共用一个 Promise，避免重复请求。没配寄语时用它 3 秒轮播。
    // =========================
    var hitokotoPool = null;
    function getHitokotoPool() {
      if (hitokotoPool) return hitokotoPool;
      hitokotoPool = new Promise(function (resolve) {
        var cached = null;
        try { cached = JSON.parse(localStorage.getItem('dailyQuote')); } catch (e) {}
        // 只认新格式（texts 数组）；旧单条 text 缓存不作数，强制拉新的一批
        if (cached && cached.date === new Date().toDateString() && Array.isArray(cached.texts) && cached.texts.length > 1) {
          resolve(cached.texts);
          return;
        }
        var jobs = [];
        for (var i = 0; i < 6; i++) {
          jobs.push(fetch('https://v1.hitokoto.cn/?c=i&encode=json')
            .then(function (res) { return res.json(); })
            .catch(function () { return null; }));
        }
        Promise.all(jobs).then(function (list) {
          var seen = {}, texts = [];
          list.forEach(function (d) {
            if (!d || !d.hitokoto) return;
            var s = d.hitokoto + (d.from ? ' —— 「' + d.from + '」' : '');
            if (!seen[s]) { seen[s] = 1; texts.push(s); }
          });
          if (!texts.length) {
            // 主域名全军覆没：换国际备用域名再试一批
            var jobs2 = [];
            for (var j = 0; j < 6; j++) {
              jobs2.push(fetch('https://international.v1.hitokoto.cn/?c=i&encode=json')
                .then(function (res) { return res.json(); })
                .catch(function () { return null; }));
            }
            return Promise.all(jobs2).then(function (list2) {
              list2.forEach(function (d) {
                if (!d || !d.hitokoto) return;
                var s = d.hitokoto + (d.from ? ' —— 「' + d.from + '」' : '');
                if (!seen[s]) { seen[s] = 1; texts.push(s); }
              });
              return texts;
            });
          }
          return texts;
        }).then(function (texts) {
          if (texts.length) {
            try {
              localStorage.setItem('dailyQuote', JSON.stringify({ date: new Date().toDateString(), texts: texts }));
            } catch (e) {}
          }
          return texts;
        }).then(resolve);
      });
      return hitokotoPool;
    }

    // =========================
    // 时钟下方的寄语：管理员在后台设置过"主页寄语"就优先显示；
    // 否则用每日一言（多条，3 秒切一句）。打字机逐字打出并轮播切换（仿歌词条效果）。
    // =========================
    var hqTeardown = null;
    function destroyHomeQuote() {
      if (!hqTeardown) return;
      hqTeardown();
      hqTeardown = null;
    }
    function startHomeQuote() {
      destroyHomeQuote();
      var heroQuote = document.getElementById('heroQuote');
      if (!heroQuote) return;
      var heroQuoteText = document.getElementById('heroQuoteText');
      var hqList = [];            // 轮播内容池
      var hqIdx = -1;             // 当前显示条
      var hqTypeTimer = null;     // 打字机定时器
      var hqHoldTimer = null;     // 停留定时器
      var HQ_TYPE_MS = 45;        // 每字打字间隔
      var HQ_HOLD_MS = 6000;      // 寄语每条停留时长（一言用 3000）
      var hqHoldMs = HQ_HOLD_MS;  // 当前生效的停留时长
      var hqStop = false;         // 页面隐藏时暂停轮播
      var hqDead = false;         // pjax 离页后到达的异步回调（settings/一言池）不得再启动轮播链

      function hqTypeText(text, done) {
        clearInterval(hqTypeTimer);
        // 打字前先用完整文本量出这条的最终高度并锁进 min-height（占位策略下歌词条位置稳定的关键）：
        // 窄屏一言是换行样式，行数随打字增长曾把下面的歌词条顶得上下抽搐；轮播切换的高度差
        // 由 CSS min-height 过渡平滑缩放。桌面 nowrap 恒一行，量出来恒等、无副作用
        heroQuote.style.minHeight = '';
        heroQuoteText.textContent = text;
        var finalH = heroQuote.offsetHeight;
        if (finalH) heroQuote.style.minHeight = finalH + 'px';
        heroQuote.classList.add('typing');
        var shown = 0;
        heroQuoteText.textContent = '';
        hqTypeTimer = setInterval(function () {
          shown++;
          heroQuoteText.textContent = text.slice(0, shown);
          if (shown >= text.length) {
            clearInterval(hqTypeTimer);
            heroQuote.classList.remove('typing');
            if (done) done();
          }
        }, HQ_TYPE_MS);
      }
      function hqNext() {
        if (hqStop || !hqList.length) return;
        hqIdx = (hqIdx + 1) % hqList.length;
        hqTypeText(hqList[hqIdx], function () {
          hqHoldTimer = setTimeout(hqNext, hqHoldMs);
        });
      }
      // 点击一言：立即切下一条；池子只有 0~1 条时在线拉一条新的（避免切了还是原来那句）
      heroQuote.addEventListener('click', function () {
        clearTimeout(hqHoldTimer);
        if (hqList.length >= 2) { hqNext(); return; }
        // 池子不足：现拉一条替换显示（不进池子，下次点击再拉）
        fetch('https://v1.hitokoto.cn/?c=i&encode=json')
          .then(function (res) { return res.ok ? res.json() : null; })
          .catch(function () { return null; })
          .then(function (d) {
            if (d && d.hitokoto) {
              var s = d.hitokoto + (d.from ? ' —— 「' + d.from + '」' : '');
              if (s !== hqList[hqIdx]) { hqTypeText(s); return; }
            }
            // 拉失败或与当前相同：换备用域名再试一次
            return fetch('https://international.v1.hitokoto.cn/?c=i&encode=json')
              .then(function (res) { return res.ok ? res.json() : null; })
              .catch(function () { return null; })
              .then(function (d2) {
                if (d2 && d2.hitokoto) {
                  var s2 = d2.hitokoto + (d2.from ? ' —— 「' + d2.from + '」' : '');
                  if (s2 !== hqList[hqIdx]) hqTypeText(s2);
                }
              });
          });
      });
      heroQuote.style.cursor = 'pointer';
      heroQuote.title = '点击切换';
      // 页面不可见时暂停打字/轮播，回来继续
      var onVis = function () {
        hqStop = document.hidden;
        if (hqStop) { clearInterval(hqTypeTimer); clearTimeout(hqHoldTimer); heroQuote.classList.remove('typing'); }
        else if (hqList.length > 1) hqNext();
      };
      document.addEventListener('visibilitychange', onVis);

      var showQuote = function (text, holdMs) {
        hqHoldMs = holdMs || HQ_HOLD_MS;
        heroQuote.hidden = false;
        requestAnimationFrame(function () {
          heroQuote.classList.add('loaded');
        });
        if (hqList.length > 1) { hqIdx = -1; hqNext(); } // 多条：打字机轮播
        else { heroQuoteText.textContent = text; }        // 单条：静态显示
      };
      var showQuotes = function (list) {
        if (hqDead) return;
        hqList = list.filter(function (q) { return q && q.trim(); });
        if (!hqList.length) return loadDailyQuote();
        if (hqList.length === 1) {
          // 单条寄语：并入一言池混合轮播（避免只有一条时静态不动）
          getHitokotoPool().then(function (texts) {
            if (hqDead) return;
            hqList = hqList.concat(texts);
            showQuote(hqList[0], 6000);
          });
          return;
        }
        showQuote(hqList[0]);
      };
      var loadDailyQuote = function () {
        if (hqDead) return;
        getHitokotoPool().then(function (texts) {
          if (hqDead) return;
          if (!texts.length) { heroQuote.hidden = true; return; }
          hqList = texts;
          showQuote(texts[0], 3000); // 一言：3 秒切一句
        });
      };
      fetch('/api/settings?t=' + Date.now(), { credentials: 'same-origin' }) // 时间戳穿透浏览器 60s 缓存
        .then(function (res) { return res.ok ? res.json() : Promise.reject(new Error('无接口')); })
        .then(function (s) {
          var qs = s && s.ok && Array.isArray(s.quotes) ? s.quotes : [];
          showQuotes(qs);
        })
        .catch(loadDailyQuote);

      hqTeardown = function () {
        hqDead = true;
        clearInterval(hqTypeTimer);
        clearTimeout(hqHoldTimer);
        document.removeEventListener('visibilitychange', onVis);
      };
    }

    // =========================
    // 滚动入场动画
    // =========================
    var revealObserver = null;
    function initScrollReveal() {
      if (!('IntersectionObserver' in window)) {
        document.querySelectorAll('.content-section').forEach(function (el) {
          el.classList.add('visible');
        });
        return;
      }
      if (!revealObserver) {
        revealObserver = new IntersectionObserver(function (entries) {
          entries.forEach(function (entry) {
            if (entry.isIntersecting) {
              entry.target.classList.add('visible');
              revealObserver.unobserve(entry.target);
            }
          });
        }, { threshold: 0.1, rootMargin: '0px 0px -60px 0px' });
      }
      document.querySelectorAll('.content-section:not(.visible)').forEach(function (el) {
        revealObserver.observe(el);
      });
    }

    // =========================
    // 页面视频轮播（2026-11-25 从首页移到 /blog/ 预览页）：
    // video 文件夹 + 后台曲库依次循环播放（静音自动播放，控件可取消静音）。
    // 元素只在预览页存在：PAGE_MODULES.blog 进出页 init/destroy——原首页版本没有 destroy，
    // pjax 离开后视频会在后台继续出声。
    // =========================
    var pageVideo = null;
    var videoList = [];
    var videoIndex = 0;
    // 播放模式（后台视频页可设置）：seq 顺序循环 / single 单视频循环 / random 随机
    var videoMode = { mode: 'seq', url: '' };
    var videoCtl = null; // AbortController：离页中止 settings / playlist 的 fetch
    // 2026-11-26 站长「不要这么大一个黑色的东西，整个名字我放上去预览」：
    // 默认只显示片名清单（无播放器），悬停片名弹小窗静音预览，点片名才展开下方播放器
    var videoUserPlaying = false;
    var pageVideoListEl = null;
    var pageVideoStage = null;
    var pageVideoHint = null;

    function isVideoName(n) {
      return /\.(mp4|webm|mov|m4v|ogv)$/i.test(n);
    }
    function videoSrcOf(item) {
      if (typeof item === 'string') return '/video/' + encodeURIComponent(item);
      return item.url || '/video/' + encodeURIComponent(item.name);
    }
    function playVideoAt(i) {
      if (!pageVideo || !pageVideo.isConnected || FLAGS_OFF.video || !videoList.length) return;
      videoIndex = ((i % videoList.length) + videoList.length) % videoList.length;
      pageVideo.src = videoSrcOf(videoList[videoIndex]);
      syncVideoActiveRow();
      // 只有用户点过片名（或已在播）才出声播；清单态不出声不预载整段
      if (videoUserPlaying) {
        showPlayerStage();
        var p = pageVideo.play();
        if (p && p.catch) p.catch(function () {});
      }
    }

    // 展开播放器（点片名后才出现，默认页面只有一个片名清单）
    function showPlayerStage() {
      if (pageVideoStage) pageVideoStage.hidden = false;
      var card = pageVideo && pageVideo.closest ? pageVideo.closest('.preview-video-card') : null;
      if (card) card.classList.add('is-open');
      if (pageVideoHint) pageVideoHint.textContent = '切换片名可换片 · 悬停仍可小窗预览';
    }

    function syncVideoActiveRow() {
      if (!pageVideoListEl) return;
      Array.prototype.forEach.call(pageVideoListEl.querySelectorAll('.pvl-item'), function (btn) {
        btn.classList.toggle('is-active', Number(btn.getAttribute('data-index')) === videoIndex);
      });
    }

    // 片名清单：每条一个按钮（悬停预览 / 点击播放）；主题过滤后的 videoList 变了就重渲染
    function renderVideoList() {
      if (!pageVideoListEl) return;
      pageVideoListEl.innerHTML = '';
      videoList.forEach(function (item, i) {
        var li = document.createElement('li');
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'pvl-item';
        btn.setAttribute('data-index', String(i));
        var ico = document.createElement('span');
        ico.className = 'pvl-ico';
        ico.setAttribute('aria-hidden', 'true');
        ico.textContent = '▶';
        var name = document.createElement('span');
        name.className = 'pvl-name';
        name.textContent = videoNameOf(item);
        btn.appendChild(ico);
        btn.appendChild(name);
        btn.addEventListener('click', function () {
          vpHoverHide();
          videoUserPlaying = true;
          playVideoAt(i);
        });
        li.appendChild(btn);
        pageVideoListEl.appendChild(li);
      });
      syncVideoActiveRow();
    }
    // 列表就绪后按当前播放模式选初始视频
    function applyVideoModeStart() {
      if (!videoList.length) return;
      if (videoMode.mode === 'single' && videoMode.url) {
        for (var i = 0; i < videoList.length; i++) {
          if (videoSrcOf(videoList[i]) === videoMode.url) { playVideoAt(i); return; }
        }
      } else if (videoMode.mode === 'random') {
        playVideoAt(Math.floor(Math.random() * videoList.length));
        return;
      }
      playVideoAt(0);
    }
    // 角色主题专属视频：denia/aemeath 主题下轮播只播各前缀视频（新角色主题照此前缀命名即自动归组）；
    // 其他主题播完整清单；过滤后为空则回退全量，保证轮播永不空
    var THEME_VIDEO_RE = { denia: /^denia[-_.]/i, aemeath: /^aemeath[-_.]/i };
    function videoNameOf(item) {
      return typeof item === 'string' ? item : (item.name || item.title || '');
    }
    function themeFilterVideos(list, accent) {
      var re = THEME_VIDEO_RE[accent];
      if (!re) return list;
      var hit = list.filter(function (item) { return re.test(videoNameOf(item)); });
      return hit.length ? hit : list;
    }
    // 全量清单留底；主题切换时经 applyAccent 钩子重滤（不在首页/没数据时不动）
    var videoListAll = [];
    function syncVideoTheme(accent) {
      if (!pageVideo || !pageVideo.isConnected || FLAGS_OFF.video || !videoListAll.length) return;
      var next = themeFilterVideos(videoListAll, accent || document.documentElement.getAttribute('data-accent') || 'terracotta');
      var cur = videoList.length ? videoSrcOf(videoList[videoIndex]) : '';
      videoList = next;
      renderVideoList();
      for (var i = 0; i < next.length; i++) {
        if (videoSrcOf(next[i]) === cur) { videoIndex = i; syncVideoActiveRow(); return; } // 当前视频仍在列表：校正下标接着播，不重载不打断
      }
      applyVideoModeStart(); // 当前视频被滤掉（如正播旧短片时切进 denia）：按播放模式重选
    }
    window.__videoThemeSync = syncVideoTheme;
    function playVideoList(list) {
      videoListAll = list;
      videoList = themeFilterVideos(list, document.documentElement.getAttribute('data-accent') || 'terracotta');
      renderVideoList();
      applyVideoModeStart();
    }
    // 后台清单 + 静态文件夹合并显示：后台的排前面，同名去重
    function autoLoadVideoFolder() {
      var apiList = null;
      var staticList = null;
      var apiP = fetch('/api/playlist', { credentials: 'same-origin' })
        .then(function (res) { return res.ok ? res.json() : Promise.reject(new Error('无后台接口')); })
        .then(function (data) {
          if (data && data.ok && Array.isArray(data.video) && data.video.length) apiList = data.video;
        })
        .catch(function () {});
      var staticP = loadVideoStaticNames()
        .then(function (names) { staticList = names; })
        .catch(function () {});
      Promise.all([apiP, staticP]).then(function () {
        var seen = {};
        var combined = [];
        [].concat(apiList || [], staticList || []).forEach(function (item) {
          var n = typeof item === 'string' ? item : item.name;
          if (seen[n]) return;
          seen[n] = true;
          combined.push(item);
        });
        if (combined.length) {
          playVideoList(combined);
        } else {
          var empty = document.getElementById('previewVideoEmpty');
          if (empty) empty.hidden = false;
          if (pageVideoHint) pageVideoHint.hidden = true;
        }
      });
    }
    function loadVideoStaticNames() {
      return fetch('/video/', { credentials: 'same-origin' })
        .then(function (res) {
          if (!res.ok) throw new Error('video 目录不可访问');
          return res.text();
        })
        .then(function (html) {
          var names = [];
          var re = /<a href="([^"]+)">/g;
          var m;
          while ((m = re.exec(html))) {
            var href = m[1];
            if (href.indexOf('../') === 0 || href === '/') continue;
            var name = decodeURIComponent(href);
            if (isVideoName(name) && names.indexOf(name) === -1) names.push(name);
          }
          // 与歌单同理：Cloudflare Pages 对不存在目录也返回 200，空结果必须抛错走清单兜底
          if (!names.length) throw new Error('目录列表中没有视频，改用清单文件');
          return names;
        })
        .catch(function () {
          return fetch('/video/playlist.json', { credentials: 'same-origin' })
            .then(function (res) {
              if (!res.ok) throw new Error('无清单文件');
              return res.json();
            })
            .then(function (names) {
              if (!Array.isArray(names) || !names.length) throw new Error('清单为空');
              var list = names.filter(function (n) { return isVideoName(n); });
              if (!list.length) throw new Error('清单里没有视频');
              return list;
            })
            .catch(function () {});
        });
    }
    function onVideoEnded() {
      if (!pageVideo || !pageVideo.isConnected) return;
      // 单视频循环：还在独占当前视频就重播（currentTime 清零不重新加载）；否则按当前模式切下一个
      if (videoMode.mode === 'single' && videoMode.url === videoSrcOf(videoList[videoIndex])) {
        pageVideo.currentTime = 0;
        var p1 = pageVideo.play();
        if (p1 && p1.catch) p1.catch(function () {});
        return;
      }
      if (videoMode.mode === 'random') {
        var nxt = Math.floor(Math.random() * videoList.length);
        if (videoList.length > 1 && nxt === videoIndex) nxt = (nxt + 1) % videoList.length;
        playVideoAt(nxt);
        return;
      }
      playVideoAt(videoIndex + 1); // 播完自动切下一个，到末尾回到第一个
    }

    // ---- 悬停小窗预览（2026-11-26，对齐后台视频行的 .video-hover-preview）----
    // 仅精确指针设备启用：悬停视频卡 150ms 后在光标旁弹一张浮动小卡（静音循环），
    // 离开/滚动/正在大窗播放时收起；点卡片才让大播放器出声播。小卡视频独立于 pageVideo。
    var vpHoverCard = null, vpHoverVideo = null, vpHoverTitle = null;
    var vpShowTimer = 0, vpRaf = 0, vpX = 0, vpY = 0;

    function vpHoverPosition() {
      vpRaf = 0;
      if (!vpHoverCard) return;
      var w = vpHoverCard.offsetWidth;
      var h = vpHoverCard.offsetHeight;
      var gap = 12;
      var vw = document.documentElement.clientWidth;
      var vh = document.documentElement.clientHeight;
      vpHoverCard.style.left = Math.max(gap, Math.min(vpX + 18, vw - w - gap)) + 'px';
      vpHoverCard.style.top = Math.max(gap, Math.min(vpY + 18, vh - h - gap)) + 'px';
    }

    function vpHoverBuild() {
      if (vpHoverCard) return;
      vpHoverCard = document.createElement('div');
      vpHoverCard.className = 'video-hover-preview';
      vpHoverCard.setAttribute('aria-hidden', 'true');
      vpHoverVideo = document.createElement('video');
      vpHoverVideo.muted = true;
      vpHoverVideo.loop = true;
      vpHoverVideo.playsInline = true;
      vpHoverVideo.preload = 'auto';
      vpHoverTitle = document.createElement('div');
      vpHoverTitle.className = 'vhp-title';
      vpHoverCard.appendChild(vpHoverVideo);
      vpHoverCard.appendChild(vpHoverTitle);
      document.body.appendChild(vpHoverCard);
    }

    function vpHoverShow(src, title) {
      vpShowTimer = 0;
      if (!src) return;
      if (videoUserPlaying && pageVideo && !pageVideo.paused) return; // 大窗在播就不弹小窗
      vpHoverBuild();
      vpHoverTitle.textContent = title || '';
      if (vpHoverVideo.getAttribute('src') !== src) vpHoverVideo.src = src;
      var p = vpHoverVideo.play();
      if (p && p.catch) p.catch(function () {});
      vpHoverCard.classList.add('is-visible');
      if (!vpRaf) vpRaf = window.requestAnimationFrame(vpHoverPosition);
    }

    function vpHoverHide() {
      window.clearTimeout(vpShowTimer);
      vpShowTimer = 0;
      if (!vpHoverCard) return;
      vpHoverCard.classList.remove('is-visible');
      try { vpHoverVideo.pause(); } catch (e) {}
    }

    function vpHoverMove(e) {
      vpX = e.clientX;
      vpY = e.clientY;
      if (vpHoverCard && vpHoverCard.classList.contains('is-visible') && !vpRaf) {
        vpRaf = window.requestAnimationFrame(vpHoverPosition);
      }
    }

    function vpHoverDestroy() {
      window.clearTimeout(vpShowTimer);
      vpShowTimer = 0;
      if (vpRaf) { window.cancelAnimationFrame(vpRaf); vpRaf = 0; }
      document.removeEventListener('pointermove', vpHoverMove);
      window.removeEventListener('scroll', vpHoverHide);
      if (vpHoverCard && vpHoverCard.parentNode) vpHoverCard.parentNode.removeChild(vpHoverCard);
      vpHoverCard = null;
      vpHoverVideo = null;
      vpHoverTitle = null;
    }

    // 大窗第一次出声播：记标记（后续切片保持播放）+ 展开播放器 + 收小窗
    function onPageVideoPlay() {
      videoUserPlaying = true;
      vpHoverHide();
      showPlayerStage();
    }

    // 片名清单的悬停预览（事件委托：清单会随主题重滤重渲染）
    function onVideoListOver(e) {
      var btn = e.target && e.target.closest ? e.target.closest('.pvl-item') : null;
      if (!btn) return;
      var idx = Number(btn.getAttribute('data-index'));
      var item = videoList[idx];
      if (!item) return;
      vpX = e.clientX;
      vpY = e.clientY;
      window.clearTimeout(vpShowTimer);
      vpShowTimer = window.setTimeout(function () {
        vpHoverShow(videoSrcOf(item), videoNameOf(item));
      }, 150);
    }

    function onVideoListOut(e) {
      var btn = e.target && e.target.closest ? e.target.closest('.pvl-item') : null;
      if (!btn) return;
      var to = e.relatedTarget;
      if (to instanceof Element && to.closest && to.closest('.pvl-item') === btn) return;
      vpHoverHide();
    }

    // 预览页进入：重查元素、取一次播放模式、合并清单后起播
    // 预览页进入：重查元素、取一次播放模式、合并清单后渲染片名清单（点片名才展开播放器）
    function startPageVideo() {
      pageVideo = document.getElementById('previewVideo');
      if (!pageVideo) return;
      pageVideoListEl = document.getElementById('previewVideoList');
      pageVideoStage = document.getElementById('previewVideoStage');
      pageVideoHint = document.getElementById('previewVideoHint');
      videoUserPlaying = false;
      if (pageVideoStage) pageVideoStage.hidden = true;
      var card = pageVideo.closest ? pageVideo.closest('.preview-video-card') : null;
      if (card) card.classList.remove('is-open');
      if (videoCtl) { try { videoCtl.abort(); } catch (e) {} }
      videoCtl = new AbortController();
      var signal = videoCtl.signal;
      fetch('/api/settings?t=' + Date.now(), { credentials: 'same-origin', signal }) // 时间戳穿透浏览器 60s 缓存
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (d) {
          if (d && d.ok && d.videoMode) videoMode = d.videoMode;
          if (videoList.length) applyVideoModeStart();
        })
        .catch(function () {});
      pageVideo.addEventListener('ended', onVideoEnded);
      pageVideo.addEventListener('play', onPageVideoPlay);
      // 悬停小窗：只在精确指针设备绑（触屏没有 hover，点片名直接播）
      var fine = false;
      try { fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches; } catch (e) {}
      if (pageVideoHint && !fine) pageVideoHint.textContent = '点击片名播放（下方展开播放器）';
      if (pageVideoListEl && fine) {
        pageVideoListEl.addEventListener('pointerover', onVideoListOver);
        pageVideoListEl.addEventListener('pointerout', onVideoListOut);
        document.addEventListener('pointermove', vpHoverMove);
        window.addEventListener('scroll', vpHoverHide, { passive: true });
      }
      autoLoadVideoFolder();
    }

    // 预览页离开：停播 + 摘监听 + 中止清单请求（元素随 <main> 移除，但播放状态要主动收）
    function stopPageVideo() {
      if (pageVideo) {
        pageVideo.removeEventListener('ended', onVideoEnded);
        pageVideo.removeEventListener('play', onPageVideoPlay);
        try { pageVideo.pause(); } catch (e) {}
        try { pageVideo.removeAttribute('src'); pageVideo.load(); } catch (e) {}
      }
      if (pageVideoListEl) {
        pageVideoListEl.removeEventListener('pointerover', onVideoListOver);
        pageVideoListEl.removeEventListener('pointerout', onVideoListOut);
      }
      if (pageVideoStage) {
        pageVideoStage.hidden = true;
      }
      pageVideo = null;
      pageVideoListEl = null;
      pageVideoStage = null;
      pageVideoHint = null;
      videoUserPlaying = false;
      vpHoverDestroy();
      if (videoCtl) { try { videoCtl.abort(); } catch (e) {} videoCtl = null; }
    }

    // =========================
    // 音乐播放器
    // =========================
    var audio = new Audio();
    window.__miniAudioEl = audio; // 供文件尾部「音乐频谱可视化」IIFE 建 MediaElementSource 用（坑 29 的预览 iframe 实例跑不到那里，不会重复接管）
    var AUDIO_EXT = ['.mp3', '.wav', '.m4a', '.flac', '.ogg', '.aac', '.opus', '.aiff', '.aif', '.weba'];

    function isAudio(name) {
      var n = name.toLowerCase();
      return AUDIO_EXT.some(function (ext) {
        return n.indexOf(ext) === n.length - ext.length;
      });
    }

    var tracks = [];
    var current = -1;
    // 当前曲目按歌名追踪：列表合并/重排后按下标会错位，先记名再重新定位
    var currentName = null;

    // 歌名展示名：去掉音频格式后缀（播放条/播放列表/搜索显示用）；
    // tracks[].name 本身保持原名——收藏定位与搜索匹配都靠它，别在数据上剥后缀
    function musicDisplayName(name) {
      return String(name || '').replace(/\.(mp3|wav|m4a|flac|ogg|aac|opus)$/i, '');
    }
    // 上次会话的播放进度（等文件夹扫描完成后尝试接续；读不到文件夹时用于缓存兜底）
    var pendingMeta = null;

    function syncCurrentByName() {
      if (!currentName) return;
      for (var i = 0; i < tracks.length; i++) {
        if (tracks[i].name === currentName) { current = i; return; }
      }
    }

    function playIndex(i) {
      if (i < 0 || i >= tracks.length) return;
      current = i;
      currentName = tracks[i].name;
      audio.src = tracks[i].src;
      audio.play().catch(function () {});
      if (miniTitle) miniTitle.textContent = musicDisplayName(tracks[i].name);
      updateMiniCover(); // 迷你播放器封面跟随切歌
      musicLyricsLoad(tracks[i].name, tracks[i].src, tracks[i].lrc); // 歌词横条跟随切歌
      renderPlaylist();
      saveMeta();
    }

    // 迷你播放器专辑封面：当前曲目有 cover（后台曲库下发）就显示图片并参与旋转，否则回落音符图标
    function updateMiniCover() {
      var cover = document.getElementById('miniCover');
      var img = document.getElementById('miniCoverImg');
      if (!cover || !img) return;
      var t = current >= 0 ? tracks[current] : null;
      if (t && t.cover) {
        // 封面地址失效（KV 被删/备份恢复后悬空键）回落音符图标，不露破图；
        // src 每次都重新赋值（同地址走缓存），保证加载失败后再次选中还能触发 onerror
        img.onerror = function () {
          img.onerror = null;
          cover.classList.remove('has-cover');
        };
        img.src = t.cover;
        cover.classList.add('has-cover');
      } else {
        img.onerror = null;
        img.removeAttribute('src');
        cover.classList.remove('has-cover');
      }
    }

    function updatePlayIcon(playing) {
      var pauseSvg = '<circle cx="12" cy="12" r="10"/><line x1="10" x2="10" y1="15" y2="9"/><line x1="14" x2="14" y1="15" y2="9"/>';
      var playSvg = '<path d="M9 9.003a1 1 0 0 1 1.517-.859l4.997 2.997a1 1 0 0 1 0 1.718l-4.997 2.997A1 1 0 0 1 9 14.996z"/><circle cx="12" cy="12" r="10"/>';
      if (miniPlayIcon) miniPlayIcon.innerHTML = playing ? pauseSvg : playSvg;
      if (miniPlayer) miniPlayer.classList.toggle('playing', playing);
      if (lyricBar) {
        lyricBar.classList.toggle('playing', playing);
        // 2026-11-26：暂停时歌词让位、歌名回来；恢复播放由 musicLyricsTick 把当前句重新打出来
        // （无歌词数据时保持歌名，tick 自己会 return）
        if (!playing) {
          lyricBar.classList.remove('show');
          if (miniTitle) miniTitle.classList.remove('is-lyric');
        } else {
          musicLyricsTick();
        }
      }
    }

    var pendingPlay = false; // 曲库加载期间点击过播放：加载完成后自动开始
    function togglePlay() {
      if (!tracks.length) {
        // 首次进入时曲库可能还在加载：记住播放意图，避免点击无反应
        pendingPlay = true;
        if (miniTitle) miniTitle.textContent = '曲库加载中…';
        return;
      }
      if (current < 0) {
        playIndex(0);
        return;
      }
      if (audio.paused) {
        audio.play().catch(function () {});
      } else {
        audio.pause();
      }
    }

    if (miniPlayBtn) miniPlayBtn.addEventListener('click', togglePlay);
    if (miniPrevBtn) {
      miniPrevBtn.addEventListener('click', function () {
        if (tracks.length) playIndex((current - 1 + tracks.length) % tracks.length);
      });
    }
    function nextTrack() {
      if (!tracks.length) return;
      // 随机播放：下一首随机（且不与当前重复，单曲时重播）
      if (playMode === 'shuffle' && tracks.length > 1) {
        var n = current;
        while (n === current) {
          n = Math.floor(Math.random() * tracks.length);
        }
        playIndex(n);
        return;
      }
      playIndex((current + 1) % tracks.length);
    }

    if (miniNextBtn) {
      miniNextBtn.addEventListener('click', nextTrack);
    }

    audio.addEventListener('play', function () {
      updatePlayIcon(true);
      lyricTimeSource = null; // 迷你条开播即收回歌词时间源（此前悬浮播放器在播的话交还给迷你条）
      saveMeta();
      miniArmIdle(); // 播放状态切换给 5 秒看到新状态再收纳
    });
    audio.addEventListener('pause', function () {
      updatePlayIcon(false);
      lyricFinishTyping(); // 歌词横条：暂停时当前句立即补完
      saveMeta();
      miniArmIdle();
    });
    audio.addEventListener('ended', function () {
      if (!tracks.length) return;
      // 单曲循环：重播当前曲目
      if (playMode === 'one') {
        audio.currentTime = 0;
        audio.play().catch(function () {});
        return;
      }
      nextTrack();
    });

    var lastMetaSave = 0;
    audio.addEventListener('timeupdate', function () {
      musicLyricsTick(); // 歌词横条：跟随播放进度同步当前句
      if (audio.duration) {
        if (miniProgressFill) {
          miniProgressFill.style.width = (audio.currentTime / audio.duration) * 100 + '%';
        }
        var now = Date.now();
        if (now - lastMetaSave > 1000) {
          lastMetaSave = now;
          saveMeta();
        }
      }
    });

    // =========================
    // 歌词横条（hero 末尾）：后台曲库自带 .lrc（media.lrc 随 /api/playlist 下发）或
    // music/ 曲库同名 .lrc，打字机逐字同步当前句。无歌词 → ♪ 歌名占位；从未播放 → 待机提示。
    // 防坑 2：Cloudflare 对不存在路径返回 200+首页，响应以 '<' 开头一律视为无歌词。
    // =========================
    // 迷你播放器歌词（2026-11-26，从首页 hero 移入播放器）：外壳 markup 不动，JS 注入免八页同步（坑 23）。
    // 形态 = 播放时歌词直接覆盖歌名位置（#miniTitle 内绝对定位铺满，歌名文字转透明），
    // 无歌词/未播放时整行收回、歌名回来；不再另做浮层。
    var lyricBar = null;
    var lyricText = null;
    (function mountMiniLyric() {
      var title = document.getElementById('miniTitle');
      if (!title) return;
      // 必须包一层：切歌时代码会写 miniTitle.textContent = 歌名，而 textContent 赋值会清空所有子节点，
      // 歌词直接挂进去会被一起删掉（页面加载后第一次切歌就消失）
      var wrap = document.createElement('span');
      wrap.className = 'mini-title-wrap';
      title.parentNode.insertBefore(wrap, title);
      wrap.appendChild(title);
      var bar = document.createElement('div');
      bar.id = 'lyricBar';
      bar.className = 'lyric-bar mini-lyric';
      bar.setAttribute('role', 'status');
      bar.setAttribute('aria-live', 'polite');
      bar.innerHTML = '<span class="lyric-line"><span id="lyricText"></span><i class="lyric-cursor" id="lyricCursor" aria-hidden="true"></i></span>';
      wrap.appendChild(bar);
      lyricBar = bar;
      lyricText = bar.querySelector('#lyricText');
    })();
    var lyricLines = null;     // [{t, text}] 按时间排序（有时间戳的 lrc）
    var lyricPlain = null;     // [text] 纯文本歌词降级（无时间戳，按时长均分）
    var lyricIdx = -1;         // 当前句下标
    var lyricFull = '';        // 当前句完整文本（暂停时补完用）
    var lyricTypeTimer = null; // 打字机定时器
    var lyricFetchSeq = 0;     // 切歌取消上一次未完成的加载

    function lyricShowPlaceholder(text, waiting) {
      if (!lyricBar || !lyricBar.isConnected) return;
      if (FLAGS_OFF.lyric) { lyricBar.hidden = true; return; } // 功能开关：显式收起（首帧占位策略）
      // 迷你歌词不显示「♪ 歌名 / 待机提示」占位（迷你条本身已有歌名与播放态）：无歌词就收回整行
      if (lyricBar.classList.contains('mini-lyric')) {
        clearInterval(lyricTypeTimer);
        lyricTypeTimer = null;
        lyricFull = '';
        lyricIdx = -1;
        lyricBar.classList.remove('show', 'placeholder', 'waiting', 'typing');
        if (miniTitle) miniTitle.classList.remove('is-lyric'); // 歌名文字还原
        return;
      }
      clearInterval(lyricTypeTimer);
      lyricTypeTimer = null;
      lyricFull = '';
      lyricIdx = -1;
      lyricBar.hidden = false;
      lyricBar.classList.add('placeholder');
      lyricBar.classList.remove('typing');
      lyricBar.classList.toggle('waiting', !!waiting);
      lyricText.textContent = text;
      if (!lyricBar.classList.contains('show')) {
        void lyricBar.offsetWidth;
        lyricBar.classList.add('show');
      }
    }

    function lyricParseLrc(raw) {
      var rows = String(raw || '').split(/\r\n|\n|\r/);
      var timed = [], plain = [];
      var timeRe = /\[(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?\]/g;
      rows.forEach(function (line) {
        var m, times = [], consumed = 0;
        timeRe.lastIndex = 0;
        while ((m = timeRe.exec(line))) {
          var frac = m[3] ? parseInt(m[3], 10) / Math.pow(10, m[3].length) : 0;
          times.push(parseInt(m[1], 10) * 60 + parseInt(m[2], 10) + frac);
          consumed = timeRe.lastIndex;
        }
        var text = line.slice(consumed).trim();
        if (!times.length) {
          if (/^\s*\[[a-zA-Z]+:/.test(line)) return; // [ti:/[ar: 等元数据行忽略
          if (text) plain.push(text);
          return;
        }
        if (text) times.forEach(function (t) { timed.push({ t: t, text: text }); }); // 一行多时间标签
      });
      if (timed.length) {
        timed.sort(function (a, b) { return a.t - b.t; });
        return { timed: timed, plain: null };
      }
      return plain.length ? { timed: null, plain: plain } : null;
    }

    // 曲目切换时调用：优先用后台曲库自带的 .lrc 文本（media.lrc，随 /api/playlist 下发）；
    // 否则取静态 music/ 同名 .lrc；本地 blob 无歌词。
    function lyricDisplayName(name) {
      return String(name || '').replace(/\.(mp3|wav|m4a|flac|ogg|aac|opus|aiff|aif|weba)$/i, '');
    }
    function musicLyricsLoad(name, src, lrc) {
      lyricLines = null;
      lyricPlain = null;
      lyricIdx = -1;
      var seq = ++lyricFetchSeq;
      lyricStopIdle(); // 任何切歌都终止待机一言轮播
      if (!lyricBar || !lyricBar.isConnected) return;
      var display = lyricDisplayName(name);
      // 后台曲库歌词：直接解析自带文本，不用再 fetch 同名文件
      if (lrc) {
        var parsed0 = lyricParseLrc(lrc);
        if (parsed0) {
          lyricLines = parsed0.timed;
          lyricPlain = parsed0.plain;
          lyricIdx = -1;
          musicLyricsTick();
        } else lyricShowPlaceholder('♪ ' + display);
        return;
      }
      // 无自带歌词：取静态 music/ 同名 .lrc（曲目 src 已是 blob URL，按歌名取，不再看 src 前缀——
      // blob 化之后前缀判断永远不命中，静态曲目的 .lrc 曾因此静默失效）。
      // KV 媒体/本地文件夹曲目通常 404，回落歌名占位；坑 2：伪 200 HTML 视为无歌词
      lyricShowPlaceholder('♪ ' + display, true); // 加载期间显示歌名 + 待机点
      fetch('/music/' + encodeURIComponent(display) + '.lrc', { credentials: 'same-origin' })
        .then(function (r) { return r.ok ? r.text() : ''; })
        .then(function (txt) {
          if (seq !== lyricFetchSeq) return;
          if (!txt || /^\s*</.test(txt)) { lyricShowPlaceholder('♪ ' + display); return; } // 404/伪 200 HTML
          var parsed = lyricParseLrc(txt);
          if (!parsed) { lyricShowPlaceholder('♪ ' + display); return; }
          lyricLines = parsed.timed;
          lyricPlain = parsed.plain;
          lyricIdx = -1;
          musicLyricsTick();
        })
        .catch(function () {
          if (seq === lyricFetchSeq) lyricShowPlaceholder('♪ ' + display);
        });
    }

    function lyricStartTyping(text, lineDurMs) {
      if (!lyricBar || !lyricBar.isConnected) return;
      if (FLAGS_OFF.lyric) { lyricBar.hidden = true; return; } // 同上
      clearInterval(lyricTypeTimer);
      lyricTypeTimer = null;
      lyricFull = text;
      lyricBar.classList.remove('placeholder', 'waiting');
      lyricBar.classList.add('typing');
      if (miniTitle) miniTitle.classList.add('is-lyric'); // 歌名文字转透明，让位给歌词
      var per = Math.max(15, Math.min(40, (lineDurMs || 4000) / Math.max(text.length, 1)));
      var shown = 0;
      lyricText.textContent = '';
      lyricTypeTimer = setInterval(function () {
        shown++;
        lyricText.textContent = text.slice(0, shown);
        if (shown >= text.length) clearInterval(lyricTypeTimer);
      }, per);
      if (!lyricBar.classList.contains('show')) {
        void lyricBar.offsetWidth;
        lyricBar.classList.add('show');
      }
    }

    // 暂停时当前句立即补完，不留半截
    function lyricFinishTyping() {
      if (lyricTypeTimer) {
        clearInterval(lyricTypeTimer);
        lyricTypeTimer = null;
        lyricText.textContent = lyricFull;
      }
    }

    // 歌词时间源：默认迷你条 audio；悬浮播放器（博客款）播放中经 __lyricBarApi.setSource 注入
    // 自己的 {now,dur}，歌词条即跟随悬浮款进度。两款互斥使用：后播放的接管歌词条，
    // 暂停方不再产生 tick 事件，不会互相打架
    var lyricTimeSource = null;

    // 播放进度 → 当前句（每次重算，句数少开销可忽略，seek 回退天然正确）
    function musicLyricsTick() {
      if (!lyricBar || lyricBar.hidden || (!lyricLines && !lyricPlain)) return;
      var sec = lyricTimeSource ? lyricTimeSource.now() : (audio.currentTime || 0);
      var idx = -1, text = '', nextT = Infinity;
      if (lyricLines) {
        for (var i = 0; i < lyricLines.length; i++) {
          if (sec >= lyricLines[i].t) { idx = i; } else { nextT = lyricLines[i].t; break; }
        }
        text = idx >= 0 ? lyricLines[idx].text : '';
      } else {
        var dur = (lyricTimeSource ? lyricTimeSource.dur() : audio.duration) || 240;
        var per = dur / lyricPlain.length;
        idx = Math.min(lyricPlain.length - 1, Math.floor(sec / per));
        nextT = (idx + 1) * per;
        text = lyricPlain[idx];
      }
      // 同一句但被暂停隐藏过（show 被摘）：也要重走一遍把歌词重新上屏
      if (idx === lyricIdx && lyricBar.classList.contains('show')) return;
      lyricIdx = idx;
      if (!text) { // 句前间隙/纯间奏：待机点 + 空文案
        clearInterval(lyricTypeTimer);
        lyricTypeTimer = null;
        lyricFull = '';
        lyricText.textContent = '';
        lyricBar.classList.remove('typing', 'placeholder');
        lyricBar.classList.add('waiting');
        return;
      }
      lyricStartTyping(text, Math.max(600, Math.min(8000, (nextT - sec) * 1000)));
    }

    // 从未播放过：待机提示（一言已移到天气胶囊下方独立显示，这里不再重复轮播）；
    // 悬浮播放器款式下迷你条是藏着的，文案指向右下角悬浮球
    function lyricStandbyText() {
      return '♪ 打开' + (document.documentElement.classList.contains('using-blog-player') ? '右下角悬浮' : '底部') + '播放器，歌词会在这里滚动';
    }
    if (lyricBar) lyricShowPlaceholder(lyricStandbyText());
    function lyricStopIdle() {} // 切歌时调用，保留空实现（待机只有静态一句，无需终止）

    // pjax 回到首页时重绑歌词条元素（旧的已随 <main> 换掉）：播放中恢复当前句，从未播放显示待机
    function lyricRebind() {
      lyricBar = document.getElementById('lyricBar');
      lyricText = document.getElementById('lyricText');
      if (!lyricBar || !lyricBar.isConnected) return;
      if (FLAGS_OFF.lyric) { lyricBar.hidden = true; return; } // 功能开关：显式收起（首帧占位策略）
      // 悬浮播放器（博客款）正在播：歌词条跟随它的当前曲目（迷你条此时多半暂停/空源）
      var blogTrack = null;
      try { blogTrack = window.__blogPlayerTrack ? window.__blogPlayerTrack() : null; } catch (e) {}
      var blogActive = !!(blogTrack && blogTrack.playing && blogTrack.name);
      if (!audio.src && !blogActive) {
        lyricShowPlaceholder(lyricStandbyText());
        return;
      }
      lyricBar.hidden = false;
      if (!lyricBar.classList.contains('show')) lyricBar.classList.add('show');
      // 新元素没有旧的 playing 律动态，按真实播放状态补上（否则播放中回首页律动条不动）
      lyricBar.classList.toggle('playing', !audio.paused || blogActive);
      lyricFinishTyping();
      // 坑 27：子页整页加载时 lyricBar 不存在，恢复播放（applyResume/restoreCachedTracks）里的
      // musicLyricsLoad 会重置状态后早退，歌词数据是空的——这里补载当前曲目，否则 pjax 回首页是空条；
      // 悬浮播放器在播时优先补载它的曲目（2026-09-06 起歌词条联动悬浮款）
      if (!lyricLines && !lyricPlain) {
        var t = blogActive ? { name: blogTrack.name, src: blogTrack.url, lrc: blogTrack.lrc } : tracks[current];
        if (t) {
          musicLyricsLoad(t.name, t.src, t.lrc);
          return;
        }
        lyricShowPlaceholder('♪ ' + musicDisplayName(blogActive ? blogTrack.name : (currentName || '')));
        return;
      }
      musicLyricsTick();
    }

    // 悬浮播放器（博客款）歌词联动入口（blog-player.js 调用）：切歌载词、进度驱动、播放态律动。
    // 时间源注入后 musicLyricsTick 一律读悬浮款进度；迷你条的 tick 事件此时不会触发，不打架
    window.__lyricBarApi = {
      loadTrack: function (name, src, lrc) { musicLyricsLoad(name, src, lrc); },
      tick: musicLyricsTick,
      setPlaying: function (playing) {
        if (!lyricBar || !lyricBar.isConnected) return;
        lyricBar.classList.toggle('playing', !!playing);
        if (!playing) lyricFinishTyping(); // 暂停时当前句立即补完（与迷你条 pause 行为一致）
      },
      setSource: function (source) { lyricTimeSource = source || null; }
    };

    // =========================
    // 底部悬浮迷你播放器
    // =========================
    function updateMiniPlayerVisibility() {
      if (!miniPlayer) return;
      var show = tracks.length > 0;
      miniPlayer.classList.toggle('show', show);
      document.body.classList.toggle('mini-active', show);
      if (show) miniArmIdle(); // 条出现（含曲库重扫）即重新开始闲置计时
    }

    // ---------- 闲置自动收纳（2026-10-11）----------
    // 曲库非空条常驻太占地：无交互 5 秒整条下沉藏起（.away），鼠标/触点移到屏幕底部
    // 边缘即浮出（全局被动监听，不新增 DOM 不挡任何点击），键盘 Tab 聚焦进条内同样唤出。
    // 悬停在条上/底部唤出区停住不收；曲库面板或频谱面板开着不收（计时器到点自动顺延）。
    // blog 悬浮款式下迷你条本就 display:none，整套逻辑跳过。换页经 closeAllTransientOverlays 重新计时。
    var MINI_IDLE_MS = 5000;
    var miniIdleTimer = null;
    var miniHover = false; // 指针悬在条上（mouseenter/mouseleave 维护）
    var miniHold = false;  // 指针停在底部唤出区内（mousemove 维护；触屏点按唤出不置位，靠计时至下次触点自然收回）
    function miniCanDock() {
      if (!miniPlayer || !miniPlayer.classList.contains('show')) return false;
      if (document.documentElement.classList.contains('using-blog-player')) return false;
      if (miniPlaylist && !miniPlaylist.hidden) return false; // 曲库列表面板开着
      if (document.querySelector('.vis-panel.show')) return false; // 频谱面板开着（尾部 IIFE 注入的独立面板）
      return true;
    }
    function miniDock() {
      miniPlayer.classList.add('away');
      document.body.classList.add('mini-idle'); // 回顶按钮回位（避让只为条可见时让路）
      togglePlaylist(false); // 曲库面板兜底收（面板开着时本不会走到这）
      try { if (window.__visClosePanel) window.__visClosePanel(); } catch (e) {} // 频谱面板连带收
    }
    function miniFire() {
      miniIdleTimer = null;
      if (!miniCanDock() || miniHover || miniHold) { miniArmIdle(); return; } // 暂不可收：顺延到下一轮
      miniDock();
    }
    function miniArmIdle() {
      if (miniIdleTimer) clearTimeout(miniIdleTimer);
      miniIdleTimer = setTimeout(miniFire, MINI_IDLE_MS);
    }
    function miniWake() {
      if (miniIdleTimer) clearTimeout(miniIdleTimer);
      miniIdleTimer = null;
      if (miniPlayer && miniPlayer.classList.contains('show')) {
        miniPlayer.classList.remove('away');
        document.body.classList.remove('mini-idle');
      }
      miniArmIdle();
    }
    document.addEventListener('mousemove', function (e) {
      miniHold = e.clientY > document.documentElement.clientHeight - 72; // 坑 30：布局视口口径
      if (miniHold) miniWake();
      else miniArmIdle();
    }, { passive: true });
    document.addEventListener('touchstart', function (e) {
      var t = e.touches && e.touches[0];
      if (t && t.clientY > document.documentElement.clientHeight - 64) miniWake();
      else miniArmIdle();
    }, { passive: true });
    if (miniPlayer) {
      miniPlayer.addEventListener('mouseenter', function () { miniHover = true; miniWake(); });
      miniPlayer.addEventListener('mouseleave', function () { miniHover = false; miniArmIdle(); });
      miniPlayer.addEventListener('focusin', miniWake);
      miniPlayer.addEventListener('focusout', miniArmIdle);
    }

    // 曲库扫描结束的统一收口：刷新列表、接续上次进度、补上加载期间点击的播放
    function finishMusicLoad() {
      updateMiniPlayerVisibility();
      var resumed = false;
      if (pendingMeta) resumed = applyResume();
      if (tracks.length) renderPlaylist();
      if (pendingPlay) {
        pendingPlay = false;
        if (!tracks.length) {
          if (miniTitle) miniTitle.textContent = '未找到歌曲';
        } else if (!resumed) {
          playIndex(0);
        } else if (audio.paused) {
          audio.play().catch(function () {});
        }
      } else if (!tracks.length && !resumed && miniTitle && miniTitle.textContent === '曲库加载中…') {
        miniTitle.textContent = 'music 文件夹里没有歌曲';
      }
    }

    // 恢复上次的播放进度：只在文件夹扫描结果里能找到那首歌时才接续（曲库严格跟随文件夹）
    function applyResume() {
      var meta = pendingMeta;
      pendingMeta = null;
      if (!meta || !meta.names || meta.current < 0 || meta.current >= meta.names.length) return false;
      var want = meta.names[meta.current];
      var idx = -1;
      for (var i = 0; i < tracks.length; i++) {
        if (tracks[i].name === want) { idx = i; break; }
      }
      if (idx < 0) return false;
      current = idx;
      currentName = tracks[idx].name;
      if (miniTitle) miniTitle.textContent = musicDisplayName(tracks[idx].name);
      updateMiniCover(); // 迷你播放器封面跟随恢复的曲目
      musicLyricsLoad(tracks[idx].name, tracks[idx].src, tracks[idx].lrc); // 歌词横条跟随切歌
      audio.src = tracks[idx].src;
      // blog 款式下迷你条被 CSS 隐藏：恢复数据里的 playing 是迷你条上次的状态，
      // 不替隐藏元素自动开播（防 autoplay 放行环境下「看不见的歌」与悬浮款双声），
      // 悬浮款由 blog-player.js 自行恢复自己的进度
      var wantPlay = !!meta.playing && !document.documentElement.classList.contains('using-blog-player');
      audio.addEventListener('loadedmetadata', function () {
        audio.currentTime = meta.time || 0;
        if (wantPlay) {
          audio.play().catch(function () { updatePlayIcon(false); });
        }
      }, { once: true });
      if (wantPlay) updatePlayIcon(true);
      return true;
    }

    // =========================
    // 播放模式：顺序播放 / 随机播放 / 单曲循环
    // =========================
    var PLAY_MODES = ['order', 'shuffle', 'one'];
    var MODE_META = {
      order: {
        label: '顺序播放',
        icon: '<line x1="4" y1="8" x2="15" y2="8"/><path d="m12 5 3 3-3 3"/><line x1="4" y1="16" x2="15" y2="16"/><path d="m12 13 3 3-3 3"/>'
      },
      shuffle: {
        label: '随机播放',
        icon: '<path d="M2 18h1.4c1.3 0 2.5-.6 3.3-1.7l6.1-8.6c.8-1.1 2-1.7 3.3-1.7H22"/><path d="m18 2 4 4-4 4"/><path d="M2 6h1.9c1.5 0 2.9.9 3.6 2.2"/><path d="M22 18h-5.9c-1.3 0-2.6-.7-3.3-1.8l-.5-.8"/><path d="m18 14 4 4-4 4"/>'
      },
      one: {
        label: '单曲循环',
        icon: '<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/><path d="M11 10h1v4"/>'
      }
    };
    var playMode = 'order';
    try {
      var savedMode = localStorage.getItem('playMode');
      if (PLAY_MODES.indexOf(savedMode) >= 0) playMode = savedMode;
    } catch (e) {}

    function applyPlayMode() {
      if (!miniModeBtn) return;
      var meta = MODE_META[playMode];
      miniModeBtn.innerHTML =
        '<svg class="svg-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        meta.icon + '</svg>';
      miniModeBtn.title = meta.label;
      miniModeBtn.setAttribute('aria-label', meta.label);
    }
    applyPlayMode();

    if (miniModeBtn) {
      miniModeBtn.addEventListener('click', function () {
        playMode = PLAY_MODES[(PLAY_MODES.indexOf(playMode) + 1) % PLAY_MODES.length];
        try { localStorage.setItem('playMode', playMode); } catch (e) {}
        applyPlayMode();
      });
    }

    // =========================
    // 播放列表面板
    // =========================
    var plCloseTimer = null;

    function renderPlaylist() {
      if (!miniPlaylistList) return;
      miniPlaylistList.innerHTML = '';
      tracks.forEach(function (t, i) {
        var li = document.createElement('li');
        if (i === current) li.className = 'active';
        var idx = document.createElement('span');
        idx.className = 'pl-index';
        idx.textContent = String(i + 1).padStart(2, '0');
        var name = document.createElement('span');
        name.className = 'pl-name';
        name.textContent = musicDisplayName(t.name);
        li.appendChild(idx);
        li.appendChild(name);
        // 收藏心形：只对站点内路径的曲目显示（本地文件夹的 blob 地址不可收藏）
        var tp = null;
        try { tp = new URL(t.src, location.href).pathname; } catch (e) {}
        if (tp && tp.charAt(0) === '/') {
          var fav = document.createElement('span');
          fav.className = 'pl-fav' + (favHas(tp) ? ' faved' : '');
          fav.title = favHas(tp) ? '取消收藏' : '收藏';
          fav.setAttribute('role', 'button');
          fav.setAttribute('aria-label', fav.title);
          fav.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>';
          fav.addEventListener('click', function (e) {
            e.stopPropagation(); // 别触发整行切歌
            favToggle('music', tp, t.name, function (on) {
              fav.classList.toggle('faved', on);
              fav.title = on ? '取消收藏' : '收藏';
              fav.setAttribute('aria-label', fav.title);
            });
          });
          li.appendChild(fav);
        }
        li.addEventListener('click', function () {
          playIndex(i);
        });
        miniPlaylistList.appendChild(li);
      });
      if (miniPlaylist && !miniPlaylist.hidden) {
        var act = miniPlaylistList.querySelector('li.active');
        if (act) act.scrollIntoView({ block: 'nearest' });
      }
    }

    function togglePlaylist(force) {
      if (!miniPlaylist) return;
      var show = typeof force === 'boolean' ? force : miniPlaylist.hidden;
      if (plCloseTimer) {
        clearTimeout(plCloseTimer);
        plCloseTimer = null;
      }
      if (show && tracks.length) {
        renderPlaylist();
        miniPlaylist.hidden = false;
        void miniPlaylist.offsetWidth;
        miniPlaylist.classList.add('show');
        var act = miniPlaylistList.querySelector('li.active');
        if (act) act.scrollIntoView({ block: 'nearest' });
        miniWake(); // 面板开着期间条保持显形（miniCanDock 也会拦，这里把计时重置语义做足）
      } else {
        miniPlaylist.classList.remove('show');
        plCloseTimer = setTimeout(function () {
          miniPlaylist.hidden = true;
        }, 200);
      }
      if (miniListBtn) miniListBtn.classList.toggle('active', show && tracks.length);
    }

    if (miniListBtn) {
      miniListBtn.addEventListener('click', function () {
        togglePlaylist();
      });
    }
    // 点击胶囊外或按 Esc 收起面板
    if (miniPlayer) {
      miniPlayer.addEventListener('click', function (e) { e.stopPropagation(); });
    }
    document.addEventListener('click', function () { togglePlaylist(false); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') togglePlaylist(false);
    });

    // =========================
    // IndexedDB 持久化
    // =========================
    var DB_NAME = 'musicStore';
    var STORE = 'files';
    var META_KEY = 'musicMeta';
    var DIR_KEY = 'musicDirHandle';
    var _dbPromise = null;

    function idbOpen() {
      if (_dbPromise) return _dbPromise;
      _dbPromise = new Promise(function (resolve, reject) {
        var req = indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = function () {
          req.result.createObjectStore(STORE);
        };
        req.onsuccess = function () { resolve(req.result); };
        req.onerror = function () { reject(req.error); };
      });
      return _dbPromise;
    }

    function idbPut(key, blob) {
      return idbOpen().then(function (db) {
        return new Promise(function (resolve, reject) {
          var tx = db.transaction(STORE, 'readwrite');
          tx.objectStore(STORE).put(blob, key);
          tx.oncomplete = resolve;
          tx.onerror = function () { reject(tx.error); };
        });
      });
    }

    function idbGetAll(keys) {
      return idbOpen().then(function (db) {
        return Promise.all(keys.map(function (k) {
          return new Promise(function (resolve) {
            var tx = db.transaction(STORE, 'readonly');
            var req = tx.objectStore(STORE).get(k);
            req.onsuccess = function () { resolve(req.result); };
            req.onerror = function () { resolve(null); };
          });
        }));
      });
    }

    function saveMeta() {
      try {
        localStorage.setItem(META_KEY, JSON.stringify({
          names: tracks.map(function (t) { return t.name; }),
          current: current,
          time: audio.currentTime || 0,
          playing: !audio.paused
        }));
      } catch (e) {}
    }

    // 兜底：读不到 music 文件夹（如 file:// 直接打开）时，用浏览器缓存恢复曲目
    function restoreCachedTracks() {
      var meta = pendingMeta;
      pendingMeta = null;
      if (!meta || !meta.names || !meta.names.length || meta.current < 0) return;

      idbGetAll(meta.names).then(function (blobs) {
        var valid = blobs.every(function (b) { return !!b; });
        if (!valid) return;

        // 合并恢复：跳过已扫描到的新歌，避免互相覆盖
        var existing = {};
        tracks.forEach(function (t) { existing[t.name] = true; });
        meta.names.forEach(function (name, i) {
          if (existing[name]) return;
          tracks.push({ name: name, src: URL.createObjectURL(blobs[i]) });
          existing[name] = true;
        });
        tracks.sort(function (a, b) {
          return a.name.localeCompare(b.name, 'zh-Hans-CN');
        });
        updateMiniPlayerVisibility();

        // 排序后按歌名找回当前曲目
        currentName = meta.names[meta.current] || null;
        current = 0;
        syncCurrentByName();
        if (miniTitle) miniTitle.textContent = musicDisplayName(tracks[current].name);
          updateMiniCover(); // 迷你播放器封面跟随恢复的曲目
          musicLyricsLoad(tracks[current].name, tracks[current].src, tracks[current].lrc); // 歌词横条跟随切歌
        audio.src = tracks[current].src;

        // 曲库加载期间用户点过播放：直接开始
        if (pendingPlay) {
          pendingPlay = false;
          audio.play().catch(function () {});
        }

        audio.addEventListener('loadedmetadata', function () {
          audio.currentTime = meta.time || 0;
          if (meta.playing) {
            audio.play().catch(function () {
              updatePlayIcon(false);
            });
          }
        }, { once: true });
        if (meta.playing) updatePlayIcon(true);
      });
    }

    // =========================
    // 文件夹句柄持久化（File System Access API）
    // =========================
    function getDirHandle() {
      return idbOpen().then(function (db) {
        return new Promise(function (resolve) {
          var tx = db.transaction(STORE, 'readonly');
          var req = tx.objectStore(STORE).get(DIR_KEY);
          req.onsuccess = function () { resolve(req.result || null); };
          req.onerror = function () { resolve(null); };
        });
      });
    }

    function loadFromDirHandle(handle) {
      var collected = [];
      var iter = handle.values();

      function next() {
        try {
          var p = iter.next();
          if (p && typeof p.then === 'function') {
            p.then(onEntry).catch(function () { onEntry({ done: true }); });
          } else {
            onEntry(p);
          }
        } catch (e) {
          onEntry({ done: true });
        }
      }

      function onEntry(res) {
        if (!res || res.done) { finish(); return; }
        var entry = res.value;
        if (entry.kind === 'file' && isAudio(entry.name)) {
          entry.getFile().then(function (file) {
            collected.push({ name: entry.name, file: file });
            next();
          }).catch(function () { next(); });
        } else {
          next();
        }
      }

      function finish() {
        collected.sort(function (a, b) {
          return a.name.localeCompare(b.name, 'zh-Hans-CN');
        });
        if (collected.length) {
          tracks = collected.map(function (item) {
            return { name: item.name, src: URL.createObjectURL(item.file) };
          });
          syncCurrentByName();
          collected.forEach(function (item) { idbPut(item.name, item.file); });
        }
        finishMusicLoad();
        if (tracks.length) saveMeta();
      }

      next();
    }

    // 悬浮播放器（博客款）读取同一份曲库快照（未就绪时返回 null，由对方轮询等待）
    window.__siteMusicTracks = function () { return tracks.length ? tracks.slice() : null; };

    // 自动读取曲库：后台清单 + music 文件夹合并，后台的排前面，同名去重
    function autoLoadMusicFolder() {
      var apiItems = null;
      var staticNames = null;
      var apiP = fetch('/api/playlist', { credentials: 'same-origin' })
        .then(function (res) { return res.ok ? res.json() : Promise.reject(new Error('无后台接口')); })
        .then(function (data) {
          if (data && data.ok && Array.isArray(data.music) && data.music.length) {
            apiItems = data.music.map(function (m) { return { name: m.name, url: m.url, lrc: m.lrc, cover: m.cover }; });
          }
        })
        .catch(function () {});
      var staticP = loadMusicStaticNames()
        .then(function (names) { staticNames = names; })
        .catch(function () {});
      Promise.all([apiP, staticP]).then(function () {
        var combined = [].concat(apiItems || [], staticNames || []);
        if (combined.length) { loadMusicFiles(combined); return; }
        // 彻底失败（如 file:// 直接打开）：给出明确提示，并退回用浏览器缓存恢复曲目
        if (!tracks.length && miniTitle && miniTitle.textContent === '曲库加载中…') {
          miniTitle.textContent = '无法读取 music 文件夹，请通过本地服务器打开';
        }
        if (!tracks.length) restoreCachedTracks();
      });
    }

    function loadMusicStaticNames() {
      return fetch('/music/', { credentials: 'same-origin' })
        .then(function (res) {
          if (!res.ok) throw new Error('music 目录不可访问');
          return res.text();
        })
        .then(function (html) {
          var names = [];
          var re = /<a href="([^"]+)">/g;
          var m;
          while ((m = re.exec(html))) {
            var href = m[1];
            if (href.indexOf('../') === 0 || href === '/') continue;
            var name = decodeURIComponent(href);
            if (isAudio(name) && names.indexOf(name) === -1) names.push(name);
          }
          // 没解析到音频时必须抛错走清单兜底：
          // Cloudflare Pages 对不存在的目录也返回 200 + 首页内容（SPA 回退），
          // 静默 return 会导致歌单永远加载不出来
          if (!names.length) throw new Error('目录列表中没有音频，改用清单文件');
          return names;
        })
        .catch(function () {
          // 目录列表不可用时（GitHub Pages 等静态托管不支持）：
          // 退回读取清单文件 music/playlist.json（用"生成歌单.bat"维护）
          return fetch('/music/playlist.json', { credentials: 'same-origin' })
            .then(function (res) {
              if (!res.ok) throw new Error('无清单文件');
              return res.json();
            })
            .then(function (names) {
              if (!Array.isArray(names) || !names.length) throw new Error('清单为空');
              var list = names.filter(function (n) { return isAudio(n); });
              if (!list.length) throw new Error('清单里没有音频');
              return list;
            });
        });
    }

    function loadMusicFiles(items) {
      // 合并模式：只补充列表里没有的新文件，不覆盖已恢复的会话
      // items 可以是文件名数组（静态目录模式）或 {name, url} 数组（后台接口模式）
      var nameOf = function (it) { return typeof it === 'string' ? it : it.name; };
      var existing = {};
      tracks.forEach(function (t) { existing[t.name] = true; });
      var fresh = items.filter(function (it) { return !existing[nameOf(it)]; });
      if (!fresh.length) return;
      var pending = fresh.length;
      var added = 0;
      // 接口模式：直接挂流地址播放（不整文件下载进缓存），顺序以接口返回为准
      var apiMode = fresh.some(function (it) { return typeof it !== 'string' && it.url; });
      var order = {};
      items.forEach(function (it, i) {
        var n = nameOf(it);
        if (!(n in order)) order[n] = i;
      });

      function trackDone() {
        pending--;
        if (pending === 0) {
          if (!added) { finishMusicLoad(); saveMeta(); return; }
          if (apiMode) {
            tracks.sort(function (a, b) {
              return (order[a.name] !== undefined ? order[a.name] : 1e9) -
                     (order[b.name] !== undefined ? order[b.name] : 1e9);
            });
          } else {
            tracks.sort(function (a, b) {
              return a.name.localeCompare(b.name, 'zh-Hans-CN');
            });
          }
          syncCurrentByName();
          finishMusicLoad();
          saveMeta();
        }
      }

      fresh.forEach(function (item) {
        var name = nameOf(item);
        if (typeof item !== 'string' && item.url) {
          var dupIdx = -1;
          for (var i = 0; i < tracks.length; i++) {
            if (tracks[i].name === name) { dupIdx = i; break; }
          }
          if (dupIdx === -1) {
            tracks.push({ name: name, src: item.url, lrc: item.lrc, cover: item.cover }); // lrc=后台曲库歌词文本、cover=专辑封面地址（有才带）
            added++;
          } else {
            // 同名已在列（如缓存恢复先建了条目）：补齐后台后到的歌词/封面，当前曲目即时刷新封面
            var t0 = tracks[dupIdx];
            if (item.lrc && !t0.lrc) t0.lrc = item.lrc;
            if (item.cover && !t0.cover) t0.cover = item.cover;
            if (dupIdx === current) updateMiniCover();
          }
          trackDone();
          return;
        }
        fetch('/music/' + encodeURIComponent(name))
          .then(function (res) {
            if (!res.ok) throw new Error('读取失败');
            return res.blob();
          })
          .then(function (blob) {
            // push 前再查一次：缓存恢复（restoreSession）可能已经把同名歌加进来了
            var dup = false;
            for (var i = 0; i < tracks.length; i++) {
              if (tracks[i].name === name) { dup = true; break; }
            }
            if (!dup) {
              var file = new File([blob], name, { type: blob.type });
              tracks.push({ name: name, src: URL.createObjectURL(file) });
              added++;
              idbPut(name, file);
            }
          })
          .catch(function () {})
          .then(trackDone);
      });
    }

    function autoRestoreDir() {
      if (window.showDirectoryPicker) {
        getDirHandle()
          .then(function (handle) {
            if (!handle) return autoLoadMusicFolder();
            return handle.queryPermission({ mode: 'read' }).then(function (perm) {
              if (perm === 'granted') loadFromDirHandle(handle);
              else autoLoadMusicFolder();
            });
          })
          .catch(function () { autoLoadMusicFolder(); });
      } else {
        autoLoadMusicFolder();
      }
    }

    // 初始化音乐：曲库严格跟随 music 文件夹，缓存只用于恢复"上次听到哪了"
    pendingMeta = null;
    try {
      var _m = JSON.parse(localStorage.getItem(META_KEY));
      if (_m && _m.names && _m.names.length && _m.current >= 0) {
        // 顶栏悬停预览的实时缩略图也是本站整页（同源 iframe 共享 localStorage）：
        // 预览帧整份丢弃恢复数据，否则主页播放中时悬停过的每个页面都各自叠一路自动续播
        // （2026-09-06 用户实报"切界面越切越多路音乐"）；顺带避免预览帧偷跑下载整首歌
        if (window.self !== window.top) _m = null;
      }
      if (_m) pendingMeta = _m;
    } catch (e) {}
    autoRestoreDir();

    // =========================
    // 外观抽屉：点击箭头弹出/收起，点外部或 Esc 收起
    // =========================
    var appearDock = document.getElementById('appearDock');
    var appearTab = document.getElementById('appearTab');

    function setAppearOpen(open) {
      document.body.classList.toggle('appear-open', open);
      if (appearTab) appearTab.setAttribute('aria-expanded', open ? 'true' : 'false');
    }

    if (appearTab) {
      appearTab.addEventListener('click', function (e) {
        e.stopPropagation();
        if (appearTab._dragMoved) { appearTab._dragMoved = false; return; } // 拖动结束的收尾 click 不当作开关
        setAppearOpen(!document.body.classList.contains('appear-open'));
      });
    }

    // 外观圆钮自由拖动（2026-09-08 用户要求）：位移 ≥5px 判为拖动（收尾 click 用 _dragMoved 跳过），否则是点击开关抽屉；
    // 位置按「视口右距/下距」存 localStorage（yhuoAppearKnob），加载与 resize 时重贴并 clamp 在屏内
    (function () {
      if (!appearTab) return;
      // 脱离 .appear-dock：dock 收起时 translateX(100%) 右移出屏、展开时左移回来，挂在里面钮会跟着被带出屏外
      //（用户实报「按钮靠左点击后左移到屏幕外面」）；且 dock 的 transform 会劫持 fixed（坑 28 同机制）——
      // 挂到 body 下做真正的视口固定定位，抽屉开合与钮完全无关
      if (appearDock && appearDock.contains(appearTab)) document.body.appendChild(appearTab);
      var KEY = 'yhuoAppearKnob';
      var dragging = false, moved = false, startPX = 0, startPY = 0, startR = 0, startB = 0;

      function vw() { return document.documentElement.clientWidth; }
      function vh() { return document.documentElement.clientHeight; }

      function applyStored() {
        var pos = null;
        try { pos = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {}
        if (!pos) return;
        // 窄屏 bottom 下限提到 96px：存档是绝对像素，宽屏拖到上部的钮在手机上会贴到顶栏动作钮位——强制留在其下方
        var bMin = vw() <= 600 ? 96 : 40;
        appearTab.style.right = Math.max(40, Math.min(pos.right, vw() - 40)) + 'px';
        appearTab.style.bottom = Math.max(bMin, Math.min(pos.bottom, vh() - 40)) + 'px';
      }

      appearTab.addEventListener('pointerdown', function (e) {
        if (e.button !== 0) return;
        var kr = appearTab.getBoundingClientRect();
        dragging = true; moved = false;
        startPX = e.clientX; startPY = e.clientY;
        startR = vw() - kr.right; startB = vh() - kr.bottom;
        try { appearTab.setPointerCapture(e.pointerId); } catch (err) {}
        e.preventDefault();
      });
      // move/up 挂 document：拖动中指针会离开钮（setPointerCapture 对合成输入不可靠），挂在钮上会半路断听
      document.addEventListener('pointermove', function (e) {
        if (!dragging) return;
        var dx = e.clientX - startPX, dy = e.clientY - startPY;
        if (!moved) { if (Math.abs(dx) + Math.abs(dy) < 5) return; moved = true; }
        // 窄屏同 applyStored：bottom 不低于 96px，拖不到顶栏区
        var bMin = vw() <= 600 ? 96 : 40;
        appearTab.style.right = Math.max(40, Math.min(startR - dx, vw() - 40)) + 'px';
        appearTab.style.bottom = Math.max(bMin, Math.min(startB - dy, vh() - 40)) + 'px';
      });
      document.addEventListener('pointerup', function (e) {
        if (!dragging) return;
        dragging = false;
        if (!moved) return; // 纯点击：交给 click 处理器开关抽屉
        appearTab._dragMoved = true;
        var kb = appearTab.getBoundingClientRect();
        try {
          // 存档与钳制同口径：窄屏下不落 96px 以下的值，下次读取不跳变
          localStorage.setItem(KEY, JSON.stringify({
            right: Math.max(0, Math.round(vw() - kb.right)),
            bottom: Math.max(vw() <= 600 ? 96 : 0, Math.round(vh() - kb.bottom)),
          }));
        } catch (err) {}
      });
      document.addEventListener('pointercancel', function () { dragging = false; moved = false; });
      window.addEventListener('resize', applyStored);
      applyStored();
    })();
    document.addEventListener('click', function (e) {
      if (!document.body.classList.contains('appear-open')) return;
      if (appearDock && appearDock.contains(e.target)) return;
      setAppearOpen(false);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') setAppearOpen(false);
    });

    // =========================
    // 外观：主题色 + 自定义背景
    // =========================
    var swatches = Array.prototype.slice.call(document.querySelectorAll('.swatch'));
    var bgLayer = document.getElementById('bgLayer');
    var bgDimLayer = document.getElementById('bgDimLayer');
    var bgUploadBtn = document.getElementById('bgUploadBtn');
    var bgClearBtn = document.getElementById('bgClearBtn');
    var bgInput = document.getElementById('bgInput');
    var bgDimSlider = document.getElementById('bgDim');

    // 主题名显示（色板行下方「当前主题：×」）：点色板/应用存档时同步
    var accentNames = {
      terracotta: '陶土', purple: '紫色', pink: '粉色', green: '绿色', orange: '橙色',
      qinghua: '青花', celadon: '青瓷', ink: '水墨', coffee: '焙茶',
      win98: 'Win98 经典', portal: '早期门户', crt: 'CRT 终端', oldbook: '老书纸',
      denia: '达妮娅', aemeath: '爱弥斯'
    };
    var accentNameEl = document.getElementById('accentName');

    function applyAccent(name) {
      if (name === 'blue') name = 'terracotta'; // 蓝色默认已退役：旧 localStorage/后台存档统一归一到新默认陶土色
      document.documentElement.setAttribute('data-accent', name);
      swatches.forEach(function (b) {
        b.classList.toggle('active', b.getAttribute('data-accent') === name);
      });
      if (accentNameEl) accentNameEl.textContent = accentNames[name] || name;
      if (window.__chibiSync) window.__chibiSync(name); // 看板娘随主题进出（角色主题专属）
      if (window.__homeBannerSync) window.__homeBannerSync(name); // 首页 banner 图池随主题换（角色主题用角色素材）
      if (window.__videoThemeSync) window.__videoThemeSync(name); // 预览页视频轮播随主题重滤（denia 下只播 denia-* 视频）
      if (window.__albumThemeSync) window.__albumThemeSync(name); // 相册页随主题重滤（角色主题下只显该角色相册+默认相册）
    }
    var savedAccent = null;
    try { savedAccent = localStorage.getItem('accent'); } catch (e) {}
    applyAccent(savedAccent || 'terracotta');

    // 播放器样式切换（后台「外观」设置，缺省迷你播放条）：blog 模式藏迷你条、显示悬浮播放器；
    // 本地存档 yhuoPlayerMode 供 head 内联脚本首屏预切。两种款式共用站内曲库
    var blogPlayerInited = false;
    function applyPlayerMode(mode) {
      var blog = mode === 'blog';
      document.documentElement.classList.toggle('using-blog-player', blog);
      // 闲置收纳状态机随款式复位：blog 下迷你条 display:none 不参与；切回迷你条重新计时
      if (miniIdleTimer) { clearTimeout(miniIdleTimer); miniIdleTimer = null; }
      if (miniPlayer) {
        miniPlayer.classList.remove('away');
        document.body.classList.remove('mini-idle');
      }
      if (!blog) miniArmIdle();
      try { localStorage.setItem('yhuoPlayerMode', blog ? 'blog' : 'mini'); } catch (e) {}
      // 款式切换时停掉另一款的 audio：被藏起的播放器继续出声=「看不见的歌」，两边都点会双声
      try {
        if (blog) { if (audio && !audio.paused) audio.pause(); }
        else {
          var blogAudio = document.querySelector('[data-music-audio]');
          if (blogAudio && !blogAudio.paused) blogAudio.pause();
        }
      } catch (e) {}
      if (!blog) return;
      if (blogPlayerInited) return;
      blogPlayerInited = true;
      if (typeof window.__initBlogPlayer === 'function') window.__initBlogPlayer();
    }
    swatches.forEach(function (b) {
      b.addEventListener('click', function () {
        var name = b.getAttribute('data-accent');
        applyAccent(name);
        try { localStorage.setItem('accent', name); } catch (e) {}
      });
    });

    /* ---------- 看板娘 · 角色主题专属彩蛋（2026-10-11 达妮娅首发，2026-10-14 爱弥斯加入） ----------
       仅当前主题为角色主题（CHIBI_THEMES 里有立绘素材）时显示（applyAccent 每次换色都会调
       __chibiSync 门控）；左下角固定挂件（右下角已被音乐球/外观钮/回顶钮占用），body 直挂不进任何
       transform 容器（坑 22/28）；画面=静态官方立绘（达妮娅定稿口径，爱弥斯同款），
       交互只剩台词气泡——点击冒一句、空闲 18~32 秒自己冒一句；
       reduced-motion 下不注入粒子群、CSS 全关动画。
       pjax 只换 main，本挂件与粒子层都在 body 上跨换页常驻。 */
    (function () {
      var el = null, pose = null, img = null, bubble = null;
      var bubbleTimer = 0, idleTimer = 0;
      var field = null, fg = null, spriteWall = null;
      var curTheme = null;
      var reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      // 角色主题注册表：每角色一套立绘/台词/粒子类名（新角色加一栏即自动获得看板娘+粒子）
      var CHIBI_THEMES = {
        denia: {
          sprite: '/assets/dania-chibi/denia-full.webp',
          alt: '达妮娅',
          bubbles: 'denia-bubbles', bubblesFg: 'denia-bubbles-fg', spriteWall: 'denia-sprite-wall',
          LINES: [
            '嘘——这是我们之间的秘密哦？',
            '终幕之后，就随便逛逛吧。',
            '夺目甜蜜，今天也要甜一点。',
            '泡泡与饵——你会上钩吗？',
            '相册里留了我的写真，去看呀。',
            '今天也在偷偷学习哦。',
            '找到你了。',
            '下次再见——До свидания！'
          ]
        },
        aemeath: {
          sprite: '/assets/aemeath-chibi/aemeath-full.webp',
          alt: '爱弥斯',
          bubbles: 'aemeath-motes', bubblesFg: 'aemeath-motes-fg', spriteWall: 'aemeath-sprite-wall',
          LINES: [
            '你，看见我了？',
            '我是星炬学院的电子幽灵哦。',
            '长航的星辉——要一起飞吗？',
            '今天也在星海轻歌呢。',
            '相册里留了我的写真，去看呀。',
            '嘘——幽灵的悄悄话只说给你听。',
            '飞行雪绒，起飞！',
            '下次再见——祝你今晚星光满载！'
          ]
        }
      };
      // 表情姿态 GIF（达妮娅七款 Tenor 单人 Q版 + 站长 12 款贴纸）按站长定稿 2026-10-11 晚十**先不显示**，
      // 看板娘回归静态官方立绘（denia-full.webp），交互只保留台词气泡；轮换机制可从
      // git 历史（e87cb98/08c1ef1）随时找回。贴纸图仍供相册「达妮娅 · 表情包」组引用。
      function say(line) {
        bubble.textContent = line;
        bubble.classList.add('show');
        clearTimeout(bubbleTimer);
        bubbleTimer = setTimeout(function () { bubble.classList.remove('show'); }, 2800);
      }
      function build() {
        el = document.createElement('div');
        el.id = 'chibiMascot';
        el.className = 'chibi-mascot';
        el.hidden = true;
        pose = document.createElement('div');
        pose.className = 'chibi-pose';
        img = document.createElement('img');
        img.alt = '';
        img.draggable = false; // 立绘 src 由 __chibiSync 按当前角色赋值
        pose.appendChild(img);
        bubble = document.createElement('div');
        bubble.className = 'chibi-bubble';
        el.appendChild(pose);
        el.appendChild(bubble);
      el.addEventListener('click', function () {
        var t = CHIBI_THEMES[curTheme];
        if (t) say(t.LINES[Math.floor(Math.random() * t.LINES.length)]);
      });
        document.body.appendChild(el);
        // 粒子上升群（达妮娅=泡泡与饵 / 爱弥斯=星辉星屑）：对应主题下流星退场（CSS），这里补两群粒子——
        // .*-bubbles/-motes 在内容层后面（细密小粒），.*-bubbles-fg/-motes-fg 飘在内容之上（大而淡）；
        // 类名由 __chibiSync 按当前角色挂（同一对 div 跨角色复用，切主题只换 className）
        if (!reducedMotion) {
          // 站长定稿 2026-10-11 深夜六：撤掉看板娘角禁区，粒子全屏自由分布（含左下角）
          field = document.createElement('div');
          for (var i = 0; i < 20; i++) {
            var b = document.createElement('i');
            b.style.setProperty('--x', (Math.random() * 96 + 2).toFixed(1) + '%');
            b.style.setProperty('--s', Math.round(Math.random() * 34 + 8) + 'px');
            b.style.setProperty('--d', (Math.random() * 13 + 8).toFixed(1) + 's');
            b.style.setProperty('--dl', '-' + (Math.random() * 21).toFixed(1) + 's');
            b.style.setProperty('--sway', Math.round(Math.random() * 90 - 45) + 'px');
            field.appendChild(b);
          }
          fg = document.createElement('div');
          // 窄屏缩放：390px 上 90~170px 单泡占近半屏、飘在内容之上（z30）有雾感——收到 60~110px、摆幅减半、6→4 枚
          var fgSmall = document.documentElement.clientWidth <= 600;
          for (var j = 0; j < (fgSmall ? 4 : 6); j++) {
            var f = document.createElement('i');
            f.style.setProperty('--x', (18 + Math.random() * 64).toFixed(1) + '%');
            f.style.setProperty('--s', Math.round(Math.random() * (fgSmall ? 50 : 80) + (fgSmall ? 60 : 90)) + 'px');
            f.style.setProperty('--d', (Math.random() * 20 + 24).toFixed(1) + 's');
            f.style.setProperty('--dl', '-' + (Math.random() * 44).toFixed(1) + 's');
            f.style.setProperty('--sway', Math.round(Math.random() * (fgSmall ? 80 : 160) - (fgSmall ? 40 : 80)) + 'px');
            f.style.setProperty('--o', (Math.random() * 0.1 + 0.12).toFixed(2));
            fg.appendChild(f);
          }
        }
        // 右缘大幅立绘水印（静态图不受 reduced-motion 约束；类名/src 由 __chibiSync 按角色赋）
        spriteWall = document.createElement('img');
        spriteWall.alt = '';
        spriteWall.draggable = false;
      }
      // 交互只剩台词：空闲 18~32 秒自己冒一句，图片不切换
      function idleChat() {
        clearTimeout(idleTimer);
        idleTimer = setTimeout(function () {
          if (!el || el.hidden) return;
          var t = CHIBI_THEMES[curTheme];
          if (t) say(t.LINES[Math.floor(Math.random() * t.LINES.length)]);
          idleChat();
        }, 18000 + Math.random() * 14000);
      }
      window.__chibiSync = function (accent) {
        if (!document.body) return;
        if (!el) build();
        curTheme = CHIBI_THEMES[accent] ? accent : null;
        var t = CHIBI_THEMES[curTheme];
        var on = !!t;
        el.hidden = !on;
        if (t) {
          img.src = t.sprite;
          img.alt = t.alt;
        }
        var mount = on;
        if (field) {
          field.className = t ? t.bubbles : '';
          if (mount && !field.parentNode) document.body.appendChild(field);
          else if (!mount && field.parentNode) field.parentNode.removeChild(field);
        }
        if (fg) {
          fg.className = t ? t.bubblesFg : '';
          if (mount && !fg.parentNode) document.body.appendChild(fg);
          else if (!mount && fg.parentNode) fg.parentNode.removeChild(fg);
        }
        if (spriteWall) {
          spriteWall.className = t ? t.spriteWall : '';
          spriteWall.src = t ? t.sprite : '';
          if (mount && !spriteWall.parentNode) document.body.appendChild(spriteWall);
          else if (!mount && spriteWall.parentNode) spriteWall.parentNode.removeChild(spriteWall);
        }
        if (on) idleChat();
        else {
          clearTimeout(idleTimer);
          bubble.classList.remove('show');
        }
      };
      // 启动时 applyAccent 可能先于本段执行（那时 __chibiSync 还不存在），这里按当前属性补一次初态
      window.__chibiSync(document.documentElement.getAttribute('data-accent') || 'terracotta');
    })();

    function applyDim(v) {
      if (bgDimLayer) bgDimLayer.style.opacity = v / 100;
      if (bgDimSlider) bgDimSlider.value = v;
    }
    var savedDim = 25;
    try { savedDim = parseInt(localStorage.getItem('bgDim'), 10); } catch (e) {}
    if (isNaN(savedDim)) savedDim = 25;
    applyDim(savedDim);
    if (bgDimSlider) {
      bgDimSlider.addEventListener('input', function () {
        applyDim(parseInt(bgDimSlider.value, 10));
        try { localStorage.setItem('bgDim', bgDimSlider.value); } catch (e) {}
      });
    }

    // 背景模糊：blur 在全屏层边缘会露出半透明软边，配合轻微放大消除
    var bgBlurSlider = document.getElementById('bgBlur');
    var bgBlurFollowBtn = document.getElementById('bgBlurFollow');
    var siteDefaultBlur = null; // 管理员设置的站点默认（/api/settings 回来后填充）
    function applyBlur(v) {
      var px = isNaN(v) ? 0 : Math.max(0, Math.min(30, v));
      if (bgLayer) {
        bgLayer.style.filter = px > 0 ? 'blur(' + px + 'px)' : '';
        bgLayer.style.transform = px > 0 ? 'scale(1.08)' : '';
      }
      if (bgBlurSlider) bgBlurSlider.value = px;
    }
    // 本地存档 + 站点默认都存在时，提供"恢复跟随站点默认"入口（否则拖过一次就永远回不去了）
    function refreshBlurFollow() {
      if (!bgBlurFollowBtn) return;
      var hasLocal = false;
      try { hasLocal = localStorage.getItem('bgBlur') !== null; } catch (e) {}
      bgBlurFollowBtn.hidden = !(hasLocal && siteDefaultBlur !== null);
    }
    var savedBlur = 0;
    try { savedBlur = parseInt(localStorage.getItem('bgBlur'), 10); } catch (e) {}
    if (isNaN(savedBlur)) savedBlur = 0;
    applyBlur(savedBlur);
    if (bgBlurSlider) {
      bgBlurSlider.addEventListener('input', function () {
        applyBlur(parseInt(bgBlurSlider.value, 10));
        try { localStorage.setItem('bgBlur', bgBlurSlider.value); } catch (e) {}
        refreshBlurFollow();
      });
    }
    if (bgBlurFollowBtn) {
      bgBlurFollowBtn.addEventListener('click', function () {
        try { localStorage.removeItem('bgBlur'); } catch (e) {}
        applyBlur(siteDefaultBlur || 0);
        refreshBlurFollow();
      });
    }

    function applyCustomBg(blob) {
      if (!bgLayer) return;
      if (bgLayer.dataset.bgUrl) {
        URL.revokeObjectURL(bgLayer.dataset.bgUrl);
        delete bgLayer.dataset.bgUrl;
      }
      if (blob && blob.size) {
        var url = URL.createObjectURL(blob);
        bgLayer.style.backgroundImage = 'url(' + url + ')';
        bgLayer.dataset.bgUrl = url;
        document.body.classList.add('has-custom-bg');
      } else {
        bgLayer.style.backgroundImage = '';
        document.body.classList.remove('has-custom-bg');
      }
    }

    // =========================
    // 背景图选择器：默认从站内图片（images 文件夹）中挑选；也可上传本地图片
    // =========================
    var BG_SRC_KEY = 'customBgSrc';
    var bgPicker = document.getElementById('bgPicker');
    var bgPickerGrid = document.getElementById('bgPickerGrid');
    var bgPickerEmpty = document.getElementById('bgPickerEmpty');
    var bgLocalBtn = document.getElementById('bgLocalBtn');
    var bgPickerClose = document.getElementById('bgPickerClose');

    function applyBgFromSrc(src) {
      if (!bgLayer) return;
      if (bgLayer.dataset.bgUrl) {
        URL.revokeObjectURL(bgLayer.dataset.bgUrl);
        delete bgLayer.dataset.bgUrl;
      }
      bgLayer.style.backgroundImage = 'url(' + src + ')';
      document.body.classList.add('has-custom-bg');
      // 图片已不存在（如站内图片被删除）时自动清除，避免整页空白背景。
      // 加时间参数绕过浏览器缓存，确保探测的是服务器上的真实状态
      var probe = new Image();
      probe.onerror = function () {
        if (bgLayer.style.backgroundImage.indexOf(src) !== -1) {
          applyCustomBg(null);
          try { localStorage.removeItem(BG_SRC_KEY); } catch (e) {}
        }
      };
      probe.src = src + (src.indexOf('?') === -1 ? '?' : '&') + '_ck=' + Date.now();
    }

    // 「今日壁纸」首格：拉必应每日一图（GET /api/wallpaper，functions/api/wallpaper.js），图址再经
    // 站内代理 /api/wallpaper/image?u=...（functions/api/wallpaper/image.js，白名单+反代防防盗链）
    // 设为背景。存档完全复用既有背景选中机制：applyBgFromSrc 写 bgLayer + body.has-custom-bg 门控
    // + 图挂了自动清；idbPut('customBg','') 清本地 blob 存档（URL 背景优先）；localStorage
    // customBgSrc（BG_SRC_KEY）存代理地址供启动恢复。openBgPicker 每次开抽屉都重跑且网格被
    // innerHTML 清空，所以每次重建一个节点（按 id 查重防的是面板被重复注入的极端情况）。
    function injectWallpaperEntry(savedSrc) {
      if (document.getElementById('bgWallpaperEntry')) return;
      var entry = document.createElement('button');
      entry.type = 'button';
      entry.id = 'bgWallpaperEntry';
      entry.className = 'bg-wallpaper-entry';
      entry.setAttribute('aria-label', '把必应今日壁纸设为背景');
      if (savedSrc && savedSrc.indexOf('/api/wallpaper/image') === 0) entry.classList.add('picked');
      entry.innerHTML =
        '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<rect x="3" y="4" width="18" height="17" rx="3"/><line x1="3" y1="9" x2="21" y2="9"/>' +
        '<line x1="8" y1="2.5" x2="8" y2="6"/><line x1="16" y1="2.5" x2="16" y2="6"/>' +
        '<circle cx="15.3" cy="13.2" r="1.3"/><path d="M5.8 18.6l3.3-3.9 2.7 3.1 1.9-2.3 4.5 4.5"/></svg>' +
        '<span>今日壁纸</span>';
      entry.addEventListener('click', function () {
        if (entry.disabled) return;
        var label = entry.querySelector('span');
        var note = ensureWallpaperNote();
        if (note) { note.hidden = true; note.classList.remove('is-error'); }
        entry.disabled = true;
        if (label) label.textContent = '获取中…';
        fetch('/api/wallpaper', { credentials: 'same-origin' })
          .then(function (r) { return r.ok ? r.json() : Promise.reject(new Error('http ' + r.status)); })
          .then(function (d) {
            if (!d || !d.ok || !d.url) throw new Error('bad payload');
            var src = '/api/wallpaper/image?u=' + encodeURIComponent(d.url);
            applyBgFromSrc(src); // 与站内图选中同一条代码路径（含背景失效自动清除）
            idbPut('customBg', '');
            try { localStorage.setItem(BG_SRC_KEY, src); } catch (e) {}
            entry.classList.add('picked');
            if (note) {
              note.hidden = false;
              note.textContent = '已设为今日壁纸 · 📷 ' + (d.copyright || d.title || 'Bing Daily');
            }
            window.setTimeout(closeBgPicker, 1600); // 留一眼版权小字再收面板（用户也可先手动关）
          })
          .catch(function () {
            // 失败走面板提示行（站点不引 toast 组件）；网格里其余站内图照常可挑
            if (note) {
              note.hidden = false;
              note.classList.add('is-error');
              note.textContent = '今日壁纸获取失败，稍后再试，或先选一张站内图片。';
            }
          })
          .finally(function () {
            entry.disabled = false;
            if (label) label.textContent = '今日壁纸';
          });
      });
      bgPickerGrid.appendChild(entry); // 先 append：站内图缩略格之后才插入，天然保持首格
    }

    // 版权/结果小字：挂在选择器面板底部（bg-picker-panel 是常驻外壳，节点只建一次按 id 复用）
    function ensureWallpaperNote() {
      if (!bgPicker) return null;
      var host = bgPicker.querySelector('.bg-picker-panel');
      if (!host) return null;
      var note = document.getElementById('bgWallpaperNote');
      if (!note) {
        note = document.createElement('p');
        note.id = 'bgWallpaperNote';
        note.className = 'bg-wallpaper-note';
        note.hidden = true;
        host.appendChild(note);
      }
      return note;
    }

    function openBgPicker() {
      bgPickerGrid.innerHTML = '';
      if (bgPickerEmpty) bgPickerEmpty.hidden = false; // 先显示空态，图拉到了再收
      var savedSrc = null;
      try { savedSrc = localStorage.getItem(BG_SRC_KEY); } catch (e) {}
      injectWallpaperEntry(savedSrc); // 首格固定项「今日壁纸」
      // 站内图来源：画廊已随杂项页移除，这里现场拉清单（后台清单失败回落静态 manifest）
      var fill = function (imgs) {
        if (bgPickerEmpty) bgPickerEmpty.hidden = imgs.length > 0;
        imgs.forEach(function (m) {
          var src = m.url || m.src || '';
          if (!src) return;
          if (src.charAt(0) !== '/') src = '/' + src; // manifest 兜底清单是裸相对（坑 20），统一成根相对
          var thumb = document.createElement('img');
          // 缩略图（2026-09-15）：优先用 images/thumbs/<同名>.jpg（>300KB 大图的本地小图，1.jpg 原图
          // 7.6MB 曾被整张当缩略图拉取）。命中来源有二：①清单 url 是 /images/<名>.<ext>（静态兜底清单）；
          // ②静态同步进 KV 的条目（/media/... url）标题=原文件名。缩略图缺失 onerror 回落原图，
          // 点击仍套用原图（背景要全分辨率，这里只改展示层）
          // 静态同步进 KV 的条目标题=原文件名（playlist 响应字段是 name 不是 title）
          var base = String(m.title || m.name || '').replace(/\.[^.]+$/, '');
          var mm = src.match(/\/images\/([^/?#]+)\.(?:jpe?g|png|webp)(?:$|\?)/i);
          if (mm) base = mm[1];
          var showSrc = src;
          if (base && /^[\w\u4e00-\u9fa5-]+$/.test(base)) showSrc = '/images/thumbs/' + base + '.jpg';
          thumb.src = showSrc;
          thumb.loading = 'lazy';
          thumb.decoding = 'async';
          thumb.onerror = function () { if (showSrc !== src) thumb.src = src; };
          thumb.alt = '设为背景：' + (m.title || m.name || m.alt || '站内图片');
          if (savedSrc && src.indexOf(savedSrc) !== -1) thumb.classList.add('picked');
          thumb.addEventListener('click', function () {
            applyBgFromSrc(src);
            idbPut('customBg', '');
            try { localStorage.setItem(BG_SRC_KEY, src); } catch (e) {}
            closeBgPicker();
          });
          bgPickerGrid.appendChild(thumb);
        });
      };
      fetch('/api/playlist', { credentials: 'same-origin' })
        .then(function (r) { return r.ok ? r.json() : Promise.reject(new Error('无后台接口')); })
        .then(function (d) { fill(d && d.ok ? (d.images || []) : []); })
        .catch(function () {
          fetch('/images/manifest.json').then(function (r) { return r.ok ? r.json() : null; }).then(function (m) {
            fill(((m && m.files) || []).map(function (f) { return { title: f.title || '', url: f.url || '' }; }));
          }).catch(function () {});
        });
      bgPicker.hidden = false;
      void bgPicker.offsetWidth; // 触发重排以启用过渡动画
      bgPicker.classList.add('show');
    }

    function closeBgPicker() {
      bgPicker.classList.remove('show');
      setTimeout(function () {
        if (!bgPicker.classList.contains('show')) bgPicker.hidden = true;
      }, 250);
    }

    idbGetAll(['customBg']).then(function (blobs) {
      var savedSrc = null;
      try { savedSrc = localStorage.getItem(BG_SRC_KEY); } catch (e) {}
      if (!savedSrc && blobs[0]) applyCustomBg(blobs[0]);
    }).catch(function () {});
    {
      var _savedBgSrc = null;
      try { _savedBgSrc = localStorage.getItem(BG_SRC_KEY); } catch (e) {}
      if (_savedBgSrc) applyBgFromSrc(_savedBgSrc);
    }

    // 站点默认外观（管理员后台设置）：访客本地没自己选过主题色/背景时才采用
    fetch('/api/settings?t=' + Date.now(), { credentials: 'same-origin' }) // 时间戳穿透浏览器 60s 缓存：后台改完设置（播放器款式等）下次进页面立即生效，不等缓存过期
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        document.documentElement.classList.remove('ff-boot-hide'); // 有响应就放行首访预藏（off 类由 applyFeatureFlags 按 flags 决定）
        if (!d || !d.ok) return;
        applyFeatureFlags(d.flags); // 功能开关：关掉的界面/首页模块直接隐藏（缺省全开，接口失败不裁功能）
        if (d.accent && !savedAccent) applyAccent(d.accent);
        applyPlayerMode(d.playerMode);
        // 站点默认背景模糊：访客本地没自己调过滑杆（无 bgBlur 存档）才采用
        if (d.blur !== null && d.blur !== undefined) {
          siteDefaultBlur = d.blur;
          var hasLocalBlur = false;
          try { hasLocalBlur = localStorage.getItem('bgBlur') !== null; } catch (e) {}
          if (!hasLocalBlur) applyBlur(parseInt(d.blur, 10) || 0);
        }
        refreshBlurFollow();
        if (d.background) {
          idbGetAll(['customBg']).then(function (blobs) {
            var hasLocalBg = blobs && blobs[0] && blobs[0].size;
            if (hasLocalBg) return;
            var hasSrc = false;
            try { hasSrc = !!localStorage.getItem(BG_SRC_KEY); } catch (e) {}
            if (!hasSrc) applyBgFromSrc(d.background);
          }).catch(function () {});
        }
      })
      .catch(function () {
        document.documentElement.classList.remove('ff-boot-hide'); // 接口失败：全部放行（缺省全开）
      });

    if (bgUploadBtn) {
      bgUploadBtn.addEventListener('click', openBgPicker);
    }
    if (bgPickerClose) {
      bgPickerClose.addEventListener('click', closeBgPicker);
    }
    if (bgLocalBtn) {
      bgLocalBtn.addEventListener('click', function () {
        closeBgPicker();
        bgInput.click();
      });
    }
    // 点遮罩空白处关闭
    if (bgPicker) {
      bgPicker.addEventListener('click', function (e) {
        if (e.target === bgPicker) closeBgPicker();
      });
    }
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && bgPicker && !bgPicker.hidden) closeBgPicker();
    });
    if (bgInput) {
      bgInput.addEventListener('change', function () {
        var f = bgInput.files[0];
        if (!f) return;
        applyCustomBg(f);
        idbPut('customBg', f);
        try { localStorage.removeItem(BG_SRC_KEY); } catch (e) {}
        bgInput.value = '';
      });
    }
    if (bgClearBtn) {
      bgClearBtn.addEventListener('click', function () {
        applyCustomBg(null);
        idbPut('customBg', '');
        try { localStorage.removeItem(BG_SRC_KEY); } catch (e) {}
      });
    }

    // 页脚：网站运行时长（起点为网站启用时间；如调整上线时间，改 SITE_BIRTH 即可）
    var SITE_BIRTH = new Date('2026-08-29T12:42:07+08:00');
    var uptimeEl = document.getElementById('siteUptime');
    // 页脚 © 年份（八页同款 #footYear span）：跨年自动跟上，不再硬编码
    var footYearEl = document.getElementById('footYear');
    if (footYearEl) footYearEl.textContent = String(new Date().getFullYear());
    function renderUptime() {
      if (!uptimeEl) return;
      var s = Math.max(0, Math.floor((Date.now() - SITE_BIRTH.getTime()) / 1000));
      var d = Math.floor(s / 86400);
      var h = Math.floor(s % 86400 / 3600);
      var m = Math.floor(s % 3600 / 60);
      uptimeEl.textContent = ' · 已运行 ' + d + ' 天 ' + h + ' 时 ' + m + ' 分 ' + (s % 60) + ' 秒';
    }
    renderUptime();
    setInterval(renderUptime, 1000);

    // 访问计数：每个浏览器会话只计一次（Cloudflare 部署时可用，失败静默）；带当前页面路径供后台记录访问明细
    var _visitCounted = null;
    try { _visitCounted = sessionStorage.getItem('visitCounted'); } catch (e) {}
    if (_visitCounted !== '1') {
      try { sessionStorage.setItem('visitCounted', '1'); } catch (e) {}
      fetch('/api/visit', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path: location.pathname + location.hash })
      })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (d) {
          var el = document.getElementById('visitCount');
          if (d && d.ok && el) {
            el.textContent = ' · 被访问 ' + d.visits + ' 次';
            el.hidden = false;
          }
        })
        .catch(function () {});
    }

    // =========================
    // 登录界面：真实账号体系（注册/登录走服务端验证），游客可进入；本次会话内记住，刷新不重弹
    // =========================
    var loginGate = document.getElementById('loginGate');
    var loginForm = document.getElementById('loginForm');
    var loginUser = document.getElementById('loginUser');
    var loginPass = document.getElementById('loginPass');
    var loginError = document.getElementById('loginError');
    var loginRegister = document.getElementById('loginRegister');
    var loginGuest = document.getElementById('loginGuest');
    var LOGIN_KEY = 'demoLogin';
    var LOGIN_NAME_KEY = 'demoLoginName';
    var LOGIN_AVATAR_KEY = 'demoLoginAvatar';
    function getLoginAvatar() {
      try { return sessionStorage.getItem(LOGIN_AVATAR_KEY); } catch (e) { return null; }
    }
    function setLoginAvatar(key) {
      try {
        if (key) sessionStorage.setItem(LOGIN_AVATAR_KEY, key);
        else sessionStorage.removeItem(LOGIN_AVATAR_KEY);
      } catch (e) {}
    }

    // 有记录即放行：'1' 为已登录，'guest' 为游客身份
    function gatePassed() {
      try { return !!sessionStorage.getItem(LOGIN_KEY); } catch (e) { return false; }
    }
    // 输入草稿：误触关闭或刷新后不丢已输入内容
    var LOGIN_DRAFT = 'demoLoginDraft';
    function saveLoginDraft() {
      try {
        sessionStorage.setItem(LOGIN_DRAFT, JSON.stringify({
          u: loginUser ? loginUser.value : '',
          p: loginPass ? loginPass.value : ''
        }));
      } catch (e) {}
    }
    function restoreLoginDraft() {
      try {
        var d = JSON.parse(sessionStorage.getItem(LOGIN_DRAFT) || 'null');
        if (d && loginUser && !loginUser.value) loginUser.value = d.u || '';
        if (d && loginPass && !loginPass.value) loginPass.value = d.p || '';
      } catch (e) {}
    }
    function clearLoginDraft() {
      try { sessionStorage.removeItem(LOGIN_DRAFT); } catch (e) {}
    }
    function showLoginMsg(text) {
      if (!loginError) return;
      if (text) {
        loginError.textContent = text;
        loginError.hidden = false;
      } else {
        loginError.hidden = true;
      }
    }
    // 认证请求：20 秒超时，网络挂起时也能给用户反馈
    // authJson 通用版（任意 body）；needCode（登录二次验证）原样透传给回调
    function authJson(path, body, done, busyBtns) {
      busyBtns = busyBtns || [];
      busyBtns.forEach(function (b) { if (b) b.disabled = true; });
      var opts = {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      };
      if (typeof AbortController === 'function') {
        var ctl = new AbortController();
        opts.signal = ctl.signal;
        setTimeout(function () { ctl.abort(); }, 20000);
      }
      fetch(path, opts)
        .then(function (res) {
          return res.json().catch(function () { return { ok: false, error: '响应异常' }; });
        })
        .then(function (d) {
          if (d && d.ok) done(d);
          else if (d && d.needCode) done({ ok: false, needCode: true, ticket: d.ticket, error: d.error });
          else done({ ok: false, error: (d && d.error) || '服务暂时不可用，请稍后重试' });
        })
        .catch(function () { done({ ok: false, error: '网络错误，请稍后重试' }); })
        .then(function () { busyBtns.forEach(function (b) { if (b) b.disabled = false; }); });
    }
    function authPost(path, u, p, done, busyBtns) {
      authJson(path, { username: u, password: p }, done, busyBtns);
    }
    function openGate() {
      document.body.classList.add('login-lock');
      loginGate.classList.remove('hide');
      loginGate.hidden = false;
      restoreLoginDraft();
      void loginGate.offsetWidth;
      loginGate.classList.add('show');
    }
    window.openGate = openGate; // 跨块调用（留言板等）：本块被 if 包裹，块内函数外层不可见（坑 9），经 window 暴露
    function passGate(role) {
      // role: 用户名（真实登录/注册）| 'guest' | '1'（历史遗留）
      try {
        sessionStorage.setItem(LOGIN_KEY, role === 'guest' ? 'guest' : '1');
        if (role === 'guest') {
          sessionStorage.removeItem(LOGIN_NAME_KEY);
          setLoginAvatar(null); // 游客无头像
        } else {
          sessionStorage.setItem(LOGIN_NAME_KEY, role);
        }
      } catch (e) {}
      if (loginError) loginError.hidden = true;
      clearLoginDraft();
      if (loginUser) loginUser.value = '';
      if (loginPass) loginPass.value = '';
      loginGate.classList.remove('show');
      loginGate.classList.add('hide');
      document.body.classList.remove('login-lock');
      refreshLoginBadge();
      try { if (onGatePassedPageHook) onGatePassedPageHook(); } catch (e) {}
      setTimeout(function () { if (!loginGate.classList.contains('show')) loginGate.hidden = true; }, 450);
    }
    function dismissGate() {
      // 误触/点空白关闭：不记身份、不清输入，重开时内容还在
      loginGate.classList.remove('show');
      loginGate.classList.add('hide');
      document.body.classList.remove('login-lock');
      setTimeout(function () { if (!loginGate.classList.contains('show')) loginGate.hidden = true; }, 450);
    }
    // 顶栏登录按钮：悬停提示当前身份；真实登录显示主题色描边；
    // 有头像时显示圆形头像图，否则已登录显示首字徽章，未登录/游客显示人形图标
    var loginToggle = document.getElementById('loginToggle');
    var avatarImg = document.getElementById('avatarImg');
    var avatarLetter = document.getElementById('avatarLetter');
    function refreshLoginBadge() {
      if (!loginToggle) return;
      var role = null;
      var name = null;
      try {
        role = sessionStorage.getItem(LOGIN_KEY);
        name = sessionStorage.getItem(LOGIN_NAME_KEY);
      } catch (e) {}
      var av = getLoginAvatar();
      if (role === '1') {
        loginToggle.classList.add('logged-in');
        loginToggle.title = '个人中心（当前：' + (name || '已登录') + '）';
        loginToggle.setAttribute('aria-haspopup', 'dialog');
        if (av && avatarImg) {
          avatarImg.src = '/media/' + av;
          loginToggle.classList.add('has-avatar');
        } else {
          loginToggle.classList.remove('has-avatar');
          if (avatarImg) avatarImg.removeAttribute('src');
          if (avatarLetter) avatarLetter.textContent = (name || '?').slice(0, 1).toUpperCase();
        }
      } else if (role === 'guest') {
        loginToggle.classList.remove('logged-in', 'has-avatar');
        if (avatarImg) avatarImg.removeAttribute('src');
        loginToggle.title = '登录选项（当前：游客）';
      } else {
        loginToggle.classList.remove('logged-in', 'has-avatar');
        if (avatarImg) avatarImg.removeAttribute('src');
        loginToggle.title = '登录选项（未登录）';
      }
    }
    if (loginToggle) {
      refreshLoginBadge();
      loginToggle.addEventListener('click', function (e) {
        e.stopPropagation();
        var role = null;
        try { role = sessionStorage.getItem(LOGIN_KEY); } catch (err) {}
        if (role === '1') {
          // 已登录：点头像展开/收起个人中心
          setProfileOpen(!document.body.classList.contains('profile-open'));
        } else {
          // 未登录/游客：走登录卡片
          document.body.classList.add('login-lock');
          openGate();
        }
      });
    }

    // =========================
    // 窄屏导航抽屉（2026-09-07 起，对齐后台窄屏「汉堡+抽屉」模式）：≤900px 胶囊里藏导航项、汉堡唤出
    // 左侧抽屉；点遮罩/✕/选中任一项/Esc 收起，pjax 换页经 closeAllTransientOverlays 收起；>900px 纯 CSS
    // 藏汉堡与抽屉（不可用），跨过断点时经 matchMedia 复位状态——两种导航自由适配。抽屉项用 data-target
    // 高亮（applyNavActive 同步），功能开关用 .nav-drawer-link[data-target] 同口径隐藏（见 site.css）
    // =========================
    var navToggle = document.getElementById('navToggle');
    var navDrawer = document.getElementById('navDrawer');
    var navDrawerMask = document.getElementById('navDrawerMask');
    var drawerNavLinks = Array.prototype.slice.call(document.querySelectorAll('.nav-drawer-link'));
    function isNavDrawerOpen() { return document.body.classList.contains('nav-drawer-open'); }
    function setNavDrawer(open) {
      if (!navDrawer || !navDrawerMask || !navToggle) return;
      if (open === isNavDrawerOpen()) return;
      document.body.classList.toggle('nav-drawer-open', open);
      navDrawer.setAttribute('aria-hidden', String(!open));
      navToggle.setAttribute('aria-expanded', String(open));
    }
    if (navToggle && navDrawer && navDrawerMask) {
      navToggle.addEventListener('click', function (e) {
        e.stopPropagation();
        setNavDrawer(!isNavDrawerOpen());
      });
      navDrawerMask.addEventListener('click', function () { setNavDrawer(false); });
      var navDrawerCloseBtn = document.getElementById('navDrawerClose');
      if (navDrawerCloseBtn) navDrawerCloseBtn.addEventListener('click', function () { setNavDrawer(false); });
      // 选中任一项：放行默认跳转（pjax/整页兜底都会走到），这里只收抽屉
      navDrawer.addEventListener('click', function (e) {
        if (e.target && e.target.closest && e.target.closest('.nav-drawer-link')) setNavDrawer(false);
      });
      document.addEventListener('keydown', function (e) {
        if (e.key !== 'Escape' || !isNavDrawerOpen()) return;
        // Esc 分层：比抽屉高的浮层（登录卡 400 / 搜索面板 350）开着时先让给它们；
        // 抽屉处理完 stopPropagation，比它低的层（docViewer/profile 等）同一帧不再被顺带关掉
        var cmdk = document.getElementById('cmdk');
        var gate = document.getElementById('loginGate');
        if ((cmdk && !cmdk.hidden) || (gate && !gate.hidden)) return;
        setNavDrawer(false);
        // 同节点（document）的后续监听（阅读层等，注册在本块之后）要靠 stopImmediatePropagation 才拦得住
        e.stopImmediatePropagation();
      });
      // 跨回宽屏：复位抽屉状态（CSS 同时藏抽屉与汉堡）
      if (window.matchMedia) {
        var navDrawerMQ = window.matchMedia('(max-width: 900px)');
        var onNavDrawerMQ = function (m) { if (!m.matches) setNavDrawer(false); };
        if (navDrawerMQ.addEventListener) navDrawerMQ.addEventListener('change', onNavDrawerMQ);
        else if (navDrawerMQ.addListener) navDrawerMQ.addListener(onNavDrawerMQ);
      }
      // 整页加载时抽屉项高亮只存在于 pjax 路径（applyNavActive 只在 pjaxSwap 里调），
      // 静态页 markup 里抽屉项没写死 active——启动按 <html data-page> 补一次
      applyNavActive(document.documentElement.getAttribute('data-page') || 'home');
    }

    // ---------- 验证码格子输入（2026-10-14，参考 reactbits.dev Code Slots 微交互，原生复刻） ----------
    // 把既有单个验证码输入包进 6 格镜像容器：真输入透明铺满继续承担键入/粘贴/短信自动填充，
    // 格子只显示字符；焦点高亮当前位，单字弹入（scale 过冲回弹），清空整组下沉示意。
    // 2026-10-14 追（站长问「验证码正确格子合并显示对勾」）：补齐原版成功/错误两态——
    // success(): 主题色洗条从中间铺开把整排连成一块（视觉「六格合并」）+数字逐格下沉+对勾延迟弹入；
    // error(): 整排染红+有字格从右往左逐个蒸掉再清空。时序常量对齐原版（见 site.css 同段注释）。
    // 提交逻辑仍读原输入框 value，上游零改动。CSS 见 site.css「验证码格子输入」段。
    // 注意：本 IIFE 严格模式，工厂必须放块外——登录卡与资料卡两处接线共用（块内声明不外提）。
    var MOTION_OK = !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    function __initCodeSlots(input) {
      if (!input) return null;
      if (input._codeSlots) return input._codeSlots; // 重复接线返回既有实例
      var LEN = 6;
      var wrap = document.createElement('div');
      wrap.className = 'code-slots';
      var slots = [], inks = [];
      for (var i = 0; i < LEN; i++) {
        var c = document.createElement('span');
        c.className = 'code-slot';
        c.setAttribute('aria-hidden', 'true'); // 纯装饰镜像：读屏读真输入即可，别把数字读两遍
        c.style.setProperty('--i', i); // 成功下沉/错误蒸掉的逐格步进延迟用
        var ink = document.createElement('span');
        ink.className = 'code-slot-ink'; // 数字墨层：状态动画只动它，格子底不受影响（对齐原版 fill/ink 分离）
        c.appendChild(ink);
        wrap.appendChild(c);
        slots.push(c);
        inks.push(ink);
      }
      // 洗条+对勾：成功态主题色从中间铺开把整排连成一块、对勾延迟升起（z1 只盖格子，输入层 z4 仍可聚焦）
      var wash = document.createElement('span');
      wash.className = 'code-slots-wash';
      wash.setAttribute('aria-hidden', 'true');
      wash.innerHTML = '<svg class="code-slots-check" viewBox="0 0 24 24" fill="none" aria-hidden="true">' +
        '<path d="M5 12.6 10 17.6 19 7.2" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      wrap.appendChild(wash);
      input.parentNode.insertBefore(wrap, input);
      wrap.appendChild(input); // CSS: .code-slots > input 绝对定位铺满透明
      function paint(animFrom) {
        var v = input.value.slice(0, LEN);
        for (var i = 0; i < LEN; i++) {
          var ch = v[i] || '';
          var s = slots[i];
          if (inks[i].textContent !== ch) inks[i].textContent = ch;
          var active = i === Math.min(v.length, LEN - 1);
          s.classList.toggle('is-active', active);
        }
        // 单字弹入：只弹本次新落格的字符（粘贴/自动填充多字时弹成小浪，空格子不弹）
        if (MOTION_OK && animFrom >= 0) {
          for (var j = animFrom; j < Math.min(v.length, LEN); j++) {
            (function (el) {
              el.classList.remove('code-slot-pop');
              void el.offsetWidth; // 重启动画
              el.classList.add('code-slot-pop');
              el.addEventListener('animationend', function h() { el.classList.remove('code-slot-pop'); el.removeEventListener('animationend', h); });
            })(slots[j]);
          }
        }
      }
      function resetState() { // 摘成功/错误两态（防残留影响下一次输入）
        wrap.classList.remove('is-success', 'is-error');
        input.readOnly = false;
        input._draining = false;
        for (var i = 0; i < LEN; i++) slots[i].style.removeProperty('--evap-delay');
      }
      input.addEventListener('focus', function () { wrap.classList.add('is-focus'); paint(-1); });
      input.addEventListener('blur', function () { wrap.classList.remove('is-focus'); paint(-1); });
      input.addEventListener('input', function () {
        if (input._draining) return; // 错误排空动画期间忽略键入（原版 busy 同口径）
        // 只收数字：粘贴「123 456」/带非数字字符时先清洗再镜像（三处校验都是 /^\d{6}$/，前置过滤不改变语义）
        var raw = input.value;
        var clean = raw.replace(/\D/g, '').slice(0, LEN);
        if (clean !== raw) input.value = clean;
        if (wrap.classList.contains('is-error')) resetState(); // 输错后用户重新输入：先摘红态
        var from = input._lastLen <= clean.length ? input._lastLen : -1; // 增才弹；删除不弹
        input._lastLen = clean.length;
        paint(from);
      });
      paint(-1);
      input._lastLen = input.value.length;
      var inst = {
        clear: function () { // 清空 + 整组下沉示意（模式切换/提交后清码用，直改 value 不触发 input）
          resetState();
          input.value = '';
          input._lastLen = 0;
          paint(-1);
          if (MOTION_OK) {
            wrap.classList.remove('code-slots-clear');
            void wrap.offsetWidth;
            wrap.classList.add('code-slots-clear');
            wrap.addEventListener('animationend', function h() { wrap.classList.remove('code-slots-clear'); wrap.removeEventListener('animationend', h); });
          }
        },
        finish: function (after, lockBtns) {
          // 校验通过：亮确认态（洗条铺开连成一块+数字逐格下沉+对勾延迟升起，时序对齐原版）→
          // 保持约 0.76s（减动效 0.42s，状态仍需可感知）→清码复位→执行 after()。
          // lockBtns 在确认期间保持禁用（authJson 收尾会把按钮重新启用，这里再压回去防重复提交）
          resetState();
          wrap.classList.add('is-success');
          input.readOnly = true;
          var lock = lockBtns || [];
          // 延到宏任务再锁：authJson 链尾的 busyBtns 重用发生在微任务里，同步锁会被盖掉（防双提交）
          setTimeout(function () { for (var b = 0; b < lock.length; b++) if (lock[b]) lock[b].disabled = true; }, 0);
          setTimeout(function () {
            resetState();
            input.value = '';
            input._lastLen = 0;
            paint(-1);
            for (var b2 = 0; b2 < lock.length; b2++) if (lock[b2]) lock[b2].disabled = false;
            if (after) after();
          }, MOTION_OK ? 760 : 420);
        },
        error: function () {
          // 校验失败：整排染红+有字格从右往左逐个蒸掉（20ms 步进），动画完再统一清空（原版 error drain 同口径）
          resetState();
          wrap.classList.add('is-error');
          var filled = [];
          for (var i = 0; i < LEN; i++) if (inks[i].textContent) filled.push(i);
          if (MOTION_OK && filled.length) {
            filled.reverse(); // 最右先蒸
            for (var k = 0; k < filled.length; k++) slots[filled[k]].style.setProperty('--evap-delay', (k * 20) + 'ms');
            input._draining = true;
          }
          var drainMs = (MOTION_OK && filled.length) ? (filled.length - 1) * 20 + 340 : 0;
          setTimeout(function () {
            input._draining = false;
            resetState();
            input.value = '';
            input._lastLen = 0;
            paint(-1);
          }, drainMs);
        },
        input: input
      };
      input._codeSlots = inst;
      return inst;
    }

    // 验证码错误判定：verifyCode 的四类文案（不正确/已过期/不存在已失效/尝试次数过多）+ catch 兜底
    // 「验证码校验失败」。其余失败（用户名占用/邮箱已被绑定等）不触发染红排空——那种情况服务端刻意
    // 未消费验证码，排空反而逼用户重新取码（register.js 前置用户名检查的口径同源）。
    function __codeSlotsIsCodeError(msg) {
      msg = String(msg || '');
      return msg.indexOf('验证码') >= 0 && (msg.indexOf('不正确') >= 0 || msg.indexOf('过期') >= 0 ||
        msg.indexOf('失效') >= 0 || msg.indexOf('次数过多') >= 0 || msg.indexOf('校验失败') >= 0);
    }

    if (loginGate) {
      if (gatePassed()) {
        loginGate.classList.add('hide');
        loginGate.hidden = true;
      } else {
        // 首次到访不弹登录卡（2026-09-07 用户要求）：先静默问服务器有没有仍然有效的会话
        //（Cookie 30 天），有就静默恢复登录态；没有/失败都保持匿名浏览，
        // 点顶栏头像或做需登录的动作（留言/收藏/AI 发送/课表页）时才弹出登录卡
        loginGate.classList.add('hide');
        loginGate.hidden = true;
        fetch('/api/user/me', { credentials: 'same-origin' })
          .then(function (r) { return r.ok ? r.json() : null; })
          .then(function (d) {
            if (d && d.ok && d.authenticated && d.username) {
              setLoginAvatar(d.avatar || null); // 恢复登录态时同步头像
              passGate(d.username);
            }
          })
          .catch(function () {});
      }
      // 点空白遮罩关闭：内容保留，可随时从右上角按钮重开
      loginGate.addEventListener('click', function (e) {
        if (e.target === loginGate) dismissGate();
      });
      if (loginUser) loginUser.addEventListener('input', saveLoginDraft);
      if (loginPass) loginPass.addEventListener('input', saveLoginDraft);

      // ---------- 登录卡片多模式：login | register | reset（忘记密码）| code（二次验证码步骤） ----------
      var gateMode = 'login';
      var gateEmailEnabled = false;   // 邮箱功能可用（找回密码入口/重置表单）
      var gateEmailRegister = false;  // 注册需邮箱验证（仅站长模式下为 false，普通用户注册不要邮箱）
      var gateEmailRegisterRequired = false; // 后台「注册必须邮箱」开关（缺省强制；关闭时注册页出「使用邮箱注册」勾选框，访客可自选纯用户名注册）
      var gateTicket = '';          // 登录二次验证的中间票据
      var gateUser = '';            // 进入验证码步骤时暂存用户名
      var gateEmailInput = document.getElementById('gateEmail');
      var gateCodeInput = document.getElementById('gateCode');
      var gateEmailOpt = document.getElementById('gateEmailOpt');
      var gateNewPassInput = document.getElementById('gateNewPass');
      var gateSendCodeBtn = document.getElementById('gateSendCode');
      var forgotBtn = document.getElementById('forgotBtn');
      var backLoginBtn = document.getElementById('backLoginBtn');
      var loginSubEl = document.getElementById('loginSub');
      var loginSubmitBtn = document.getElementById('loginSubmitBtn');
      var gateCodeSlots = __initCodeSlots(gateCodeInput); // 登录卡验证码行（注册/找回/二次验证共用）

      // ---------- 模式切换的平滑动画（登录/注册/找回/验证码互相过渡不生硬） ----------
      var gateMotionOK = !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
      function gateClearAnim(el) {
        if (el._gateT) { clearTimeout(el._gateT); el._gateT = 0; }
        el.style.transition = '';
        el.style.height = '';
        el.style.opacity = '';
        el.style.overflow = '';
        el.style.marginBottom = '';
        el.style.transform = '';
        el.style.flex = '';
        el.style.minWidth = '';
        el.style.whiteSpace = '';
      }
      // 输入行：高度+透明度+下边距一起过渡，卡片高度随内容平滑伸缩
      function gateSlide(el, show) {
        if (!el) return;
        var isHidden = el.style.display === 'none';
        if (show === !isHidden) return; // 显隐状态没变，不重复动画
        gateClearAnim(el);
        if (!gateMotionOK) { el.style.display = show ? '' : 'none'; return; }
        if (show) {
          el.style.display = '';
          var h = el.offsetHeight; // 先量自然高度再从 0 展开
          if (!h) return;
          el.style.overflow = 'hidden';
          el.style.height = '0px';
          el.style.opacity = '0';
          el.style.marginBottom = '0';
          el.style.transform = 'translateY(-6px)';
          void el.offsetWidth; // 强制回流让起始态生效
          el.style.transition = 'height 300ms var(--ease-out), opacity 240ms var(--ease-out), margin-bottom 300ms var(--ease-out), transform 300ms var(--ease-out)';
          el.style.height = h + 'px';
          el.style.opacity = '1';
          el.style.marginBottom = '';
          el.style.transform = '';
          el._gateT = setTimeout(function () { gateClearAnim(el); }, 340);
        } else {
          var h0 = el.offsetHeight;
          if (!h0) { el.style.display = 'none'; return; }
          el.style.overflow = 'hidden';
          el.style.height = h0 + 'px';
          void el.offsetWidth;
          el.style.transition = 'height 300ms var(--ease-out), opacity 200ms var(--ease-out), margin-bottom 300ms var(--ease-out), transform 300ms var(--ease-out)';
          el.style.height = '0px';
          el.style.opacity = '0';
          el.style.marginBottom = '0';
          el.style.transform = 'translateY(-6px)';
          el._gateT = setTimeout(function () {
            el.style.display = 'none';
            gateClearAnim(el);
          }, 320);
        }
      }
      // 小链接/发送按钮：淡入淡出
      function gateFade(el, show) {
        if (!el) return;
        var isHidden = el.style.display === 'none';
        if (show === !isHidden) return;
        gateClearAnim(el);
        if (!gateMotionOK) { el.style.display = show ? '' : 'none'; return; }
        if (show) {
          el.style.display = '';
          el.style.opacity = '0';
          void el.offsetWidth;
          el.style.transition = 'opacity 240ms var(--ease-out)';
          el.style.opacity = '1';
          el._gateT = setTimeout(function () { gateClearAnim(el); }, 280);
        } else {
          el.style.transition = 'opacity 180ms var(--ease-out)';
          el.style.opacity = '0';
          el._gateT = setTimeout(function () {
            el.style.display = 'none';
            gateClearAnim(el);
          }, 200);
        }
      }
      // 并排的注册按钮：flex 宽度+透明度过渡，避免整行布局突跳
      function gateFlex(el, show) {
        if (!el) return;
        var isHidden = el.style.display === 'none';
        if (show === !isHidden) return;
        gateClearAnim(el);
        if (!gateMotionOK) { el.style.display = show ? '' : 'none'; return; }
        el.style.minWidth = '0';
        el.style.whiteSpace = 'nowrap';
        if (show) {
          el.style.display = '';
          el.style.overflow = 'hidden';
          el.style.flex = '0 1 0%';
          el.style.opacity = '0';
          void el.offsetWidth;
          el.style.transition = 'flex 300ms var(--ease-out), opacity 240ms var(--ease-out)';
          el.style.flex = '1 1 0%';
          el.style.opacity = '1';
          el._gateT = setTimeout(function () { gateClearAnim(el); }, 340);
        } else {
          el.style.overflow = 'hidden';
          el.style.transition = 'flex 300ms var(--ease-out), opacity 200ms var(--ease-out)';
          el.style.flex = '0 1 0%';
          el.style.opacity = '0';
          el._gateT = setTimeout(function () {
            el.style.display = 'none';
            gateClearAnim(el);
          }, 320);
        }
      }
      // 文案切换（副标题/提交按钮）：先淡出换字再淡入
      function gateText(el, text) {
        if (!el || el.textContent === text) return;
        if (!gateMotionOK) { el.textContent = text; return; }
        if (el._gateT) { clearTimeout(el._gateT); el._gateT = 0; }
        el.style.transition = 'opacity 140ms var(--ease-out)';
        el.style.opacity = '0';
        el._gateT = setTimeout(function () {
          el.textContent = text;
          el.style.opacity = '1';
          el._gateT = setTimeout(function () {
            el.style.transition = '';
            el.style.opacity = '';
            el._gateT = 0;
          }, 180);
        }, 150);
      }

      function setGateMode(mode) {
        gateMode = mode;
        // 注册邮箱开关行：仅「邮件服务开启 + 后台未强制」的注册模式显示；
        // 勾选态决定邮箱/验证码两行是否出现（后台强制时恒显示，开关行隐藏）
        var regOptVisible = gateEmailRegister && !gateEmailRegisterRequired && mode === 'register';
        gateSlide(document.getElementById('emailOptField'), regOptVisible);
        var regEmailOn = gateEmailRegister && mode === 'register' && (gateEmailRegisterRequired || (gateEmailOpt && gateEmailOpt.checked));
        var emailOn = regEmailOn || (gateEmailEnabled && mode === 'reset');
        var codeOn = emailOn || mode === 'code';
        // code 模式：验证码由服务器在密码验证通过时已发送，隐藏手动发送按钮
        // （先定发送按钮显隐再展开验证码行，量出来的高度才准确）
        gateFade(gateSendCodeBtn, codeOn && mode !== 'code');
        gateSlide(document.getElementById('emailField'), emailOn);
        gateSlide(document.getElementById('codeField'), codeOn);
        gateSlide(document.getElementById('newPassField'), mode === 'reset');
        gateSlide(document.getElementById('loginUserField'), mode === 'login' || mode === 'register');
        gateSlide(document.getElementById('loginPassField'), mode === 'login' || mode === 'register');
        gateFlex(loginRegister, mode === 'login');
        gateText(loginSubmitBtn, mode === 'register' ? '注 册' : mode === 'reset' ? '重置密码' : mode === 'code' ? '验 证' : '登 录');
        gateFade(forgotBtn, mode === 'login' && gateEmailEnabled);
        gateFade(backLoginBtn, mode !== 'login');
        gateText(loginSubEl, mode === 'register' ? '创建一个新账号'
          : mode === 'reset' ? '通过绑定邮箱找回密码'
          : mode === 'code' ? '输入邮箱里的验证码' : '欢迎回来，请登录');
        showLoginMsg('');
      }

      // 邮箱功能开关：跟随站点配置（后台未配邮件服务时相关 UI 全部隐藏；
      // 仅站长模式下注册不要邮箱，但找回密码入口保留——服务端只放行站长邮箱）
      fetch('/api/settings?t=' + Date.now(), { credentials: 'same-origin' }) // 时间戳穿透浏览器 60s 缓存：后台改完设置（播放器款式等）下次进页面立即生效，不等缓存过期
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (d) {
          var was = gateEmailEnabled;
          var wasReq = gateEmailRegisterRequired;
          gateEmailEnabled = !!(d && d.ok && d.emailEnabled);
          gateEmailRegister = !!(d && d.ok && d.emailRegister);
          gateEmailRegisterRequired = !!(d && d.ok && d.emailRegisterRequired);
          if (was !== gateEmailEnabled || wasReq !== gateEmailRegisterRequired || (gateMode === 'register' && !gateEmailRegister)) {
            setGateMode(gateMode); // 刷新字段可见性
          }
        })
        .catch(function () {});

      // 注册邮箱开关：勾选切换时重跑字段显隐（邮箱/验证码两行随勾选滑入滑出）
      if (gateEmailOpt) {
        gateEmailOpt.addEventListener('change', function () { setGateMode(gateMode); });
      }

      // 登录成功统一收口（普通登录 / 二次验证通过共用）
      function gateLoginDone(d, fallbackUser) {
        showLoginMsg('');
        setLoginAvatar(d.avatar || null); // 登录响应带头像键
        // 管理员账密验证通过时响应才带 admin:true，据此弹欢迎浮窗（含"进入后台"按钮）；
        // 不能查 /api/auth/status 判断登录身份——它只看浏览器有无管理员会话 Cookie，
        // 浏览器残留后台登录态时普通账号也会被误判（坑 11，欢迎浮窗也曾因此误弹）
        passGate(d.nickname || d.username || fallbackUser);
        favLoad(); // 拉取该账号的收藏
        setGateMode('login');
        try {
          if (d.admin) {
            sessionStorage.setItem('adminWelcome', '1');      // 本次会话是管理员登录
            sessionStorage.setItem('adminWelcomeShown', '1'); // 刚弹过，刷新不重复
            showWelcomeToast(d.username || fallbackUser, true);
          } else {
            // 普通账号登录：清掉可能残留的管理员标记，写自己的欢迎标记
            sessionStorage.removeItem('adminWelcome');
            sessionStorage.removeItem('adminWelcomeShown');
            sessionStorage.setItem('userWelcome', '1');
            sessionStorage.setItem('userWelcomeShown', '1');
            showWelcomeToast(d.username || fallbackUser, false);
          }
        } catch (e) {}
      }

      if (forgotBtn) {
        forgotBtn.addEventListener('click', function () { setGateMode('reset'); });
      }
      if (backLoginBtn) {
        backLoginBtn.addEventListener('click', function () {
          gateTicket = '';
          setGateMode('login');
        });
      }

      // 发送验证码（60 秒倒计时防连点）
      var codeCountdown = null;
      function startCodeCountdown() {
        var left = 60;
        if (gateSendCodeBtn) {
          gateSendCodeBtn.disabled = true;
          gateSendCodeBtn.textContent = left + 's';
          clearInterval(codeCountdown);
          codeCountdown = setInterval(function () {
            left--;
            if (left <= 0) {
              clearInterval(codeCountdown);
              gateSendCodeBtn.disabled = false;
              gateSendCodeBtn.textContent = '发送验证码';
            } else gateSendCodeBtn.textContent = left + 's';
          }, 1000);
        }
      }
      if (gateSendCodeBtn) {
        gateSendCodeBtn.addEventListener('click', function () {
          var email = gateEmailInput ? gateEmailInput.value.trim() : '';
          if (!email) { showLoginMsg('请先填写邮箱'); return; }
          var purpose = gateMode === 'reset' ? 'reset' : 'register';
          showLoginMsg('验证码发送中…');
          authJson('/api/email/code', { email: email, purpose: purpose }, function (d) {
            if (d.ok) {
              showLoginMsg('验证码已发送，注意查收（含垃圾箱）');
              startCodeCountdown();
            } else showLoginMsg(d.error);
          }, [gateSendCodeBtn]);
        });
      }

      if (loginForm) {
        var loginButtons = [loginForm.querySelector('.login-btn'), loginRegister];
        loginForm.addEventListener('submit', function (e) {
          e.preventDefault();
          var u = loginUser ? loginUser.value.trim() : '';
          var p = loginPass ? loginPass.value : '';
          var email = gateEmailInput ? gateEmailInput.value.trim() : '';
          var code = gateCodeInput ? gateCodeInput.value.trim() : '';
          var np = gateNewPassInput ? gateNewPassInput.value : '';

          if (gateMode === 'register') {
            if (!u || !p) { showLoginMsg('请填写账号和密码'); return; }
            if (p.length < 6) { showLoginMsg('密码至少 6 位'); return; }
            // 邮箱可选（2026-10-01）：后台强制时必填；否则跟勾选框走——勾了才要邮箱+验证码
            var useEmail = gateEmailRegister && (gateEmailRegisterRequired || (gateEmailOpt && gateEmailOpt.checked));
            if (useEmail) {
              if (!email) { showLoginMsg('请填写邮箱'); return; }
              if (!/^\d{6}$/.test(code)) { showLoginMsg('请填写 6 位邮箱验证码'); return; }
            }
            showLoginMsg('注册中…');
            authJson('/api/user/register', {
              username: u, password: p,
              email: useEmail ? email : undefined,
              code: useEmail ? code : undefined,
            }, function (d) {
              if (d.ok) {
                // 邮箱验证码走成功确认态；纯用户名注册无码可确认，直接通行
                var done = function () {
                  setLoginAvatar(null); // 新注册没有头像
                  passGate(d.nickname || u);
                  favLoad(); // 新账号收藏为空，同时清掉内存里的残留
                  setGateMode('login');
                };
                if (useEmail && gateCodeSlots) gateCodeSlots.finish(done, loginButtons);
                else done();
              } else {
                // 仅「验证码本身不可用」类失败染红排空（用户名占用等失败不消费验证码，排空反逼用户重取）
                if (useEmail && gateCodeSlots && __codeSlotsIsCodeError(d.error)) gateCodeSlots.error();
                showLoginMsg(d.error);
              }
            }, loginButtons);
            return;
          }

          if (gateMode === 'reset') {
            if (!email || !/^\d{6}$/.test(code)) { showLoginMsg('请填写邮箱和 6 位验证码'); return; }
            if (np.length < 6) { showLoginMsg('新密码至少 6 位'); return; }
            showLoginMsg('重置中…');
            authJson('/api/user/password', { email: email, code: code, newPassword: np }, function (d) {
              if (d.ok) {
                // 重置成功走确认态（对勾），展示后回登录模式并提示
                var done = function () {
                  setGateMode('login');
                  showLoginMsg('密码已重置，请用新密码登录');
                };
                if (gateCodeSlots) gateCodeSlots.finish(done, loginButtons);
                else done();
              } else {
                if (gateCodeSlots && __codeSlotsIsCodeError(d.error)) gateCodeSlots.error();
                showLoginMsg(d.error);
              }
            }, loginButtons);
            return;
          }

          if (gateMode === 'code') {
            if (!/^\d{6}$/.test(code)) { showLoginMsg('请填写 6 位验证码'); return; }
            showLoginMsg('验证中…');
            authJson('/api/user/login', { username: gateUser, ticket: gateTicket, code: code }, function (d) {
              if (d.ok) {
                // 二次验证通过走确认态（对勾），展示后通行
                if (gateCodeSlots) gateCodeSlots.finish(function () { gateLoginDone(d, gateUser); }, loginButtons);
                else gateLoginDone(d, gateUser);
              }
              else if (d.needCode) { gateTicket = d.ticket; showLoginMsg(d.error); } // 极少：重新触发了发码
              else {
                if (gateCodeSlots && __codeSlotsIsCodeError(d.error)) gateCodeSlots.error();
                showLoginMsg(d.error);
              }
            }, loginButtons);
            return;
          }

          // 常规登录
          if (!u || !p) { showLoginMsg('请填写账号和密码'); return; }
          showLoginMsg('登录中…');
          authPost('/api/user/login', u, p, function (d) {
            if (d.ok) gateLoginDone(d, u);
            else if (d.needCode) {
              // 开了二次验证：验证码已由服务器发送到邮箱，进入验证码步骤
              gateTicket = d.ticket;
              gateUser = u;
              if (gateCodeSlots) gateCodeSlots.clear(); // 清码 + 格子整组下沉示意
              setGateMode('code');
              showLoginMsg(d.error);
            }
            else showLoginMsg(d.error);
          }, loginButtons);
        });
      }
      if (loginRegister) {
        loginRegister.addEventListener('click', function () { setGateMode('register'); });
      }
      if (loginGuest) {
        loginGuest.addEventListener('click', function () {
          passGate('guest');
        });
      }
    }

    // =========================
    // 个人中心面板：头像上传/移除 + 退出登录（点击顶栏头像展开）
    // 注意：本项目全局 CSS 里 [hidden] 等于永久隐藏，动态显隐一律用 class 切换
    // 注意：本 IIFE 是严格模式，此块必须放在 if(loginGate) 块外，
    //       否则块内函数声明不外提，顶栏监听里调 setProfileOpen 会 ReferenceError
    // =========================
    var profileDock = document.getElementById('profileDock');
      var profilePanel = document.getElementById('profilePanel');
      var profileAvatar = document.getElementById('profileAvatar');
      var profileAvatarImg = document.getElementById('profileAvatarImg');
      var profileAvatarLetter = document.getElementById('profileAvatarLetter');
      var profileName = document.getElementById('profileName');
      var profileStatus = document.getElementById('profileStatus');
      var profileHint = document.getElementById('profileHint');
      var profileMsg = document.getElementById('profileMsg');
      var avatarInput = document.getElementById('avatarInput');
      var avatarChangeBtn = document.getElementById('avatarChangeBtn');
      var avatarRemoveBtn = document.getElementById('avatarRemoveBtn');
      var profileLogoutBtn = document.getElementById('profileLogoutBtn');

      // 打开时把面板右缘/顶缘对齐到头像按钮（下方留 8px 间距），窄屏至少留 12px 边距。
      // 固定定位坐标统一用 documentElement.clientWidth（不含滚动条，坑 30 口径）——
      // getBoundingClientRect 也是布局视口坐标，混用 window.innerWidth（含滚动条）
      // 会系统性偏大约一个滚动条宽
      function positionProfileDock() {
        if (!profileDock || !loginToggle) return;
        var r = loginToggle.getBoundingClientRect();
        profileDock.style.right = Math.max(12, document.documentElement.clientWidth - r.right) + 'px';
        profileDock.style.top = Math.max(60, r.bottom + 8) + 'px';
      }

      function setProfileOpen(open) {
        if (open) positionProfileDock();
        document.body.classList.toggle('profile-open', open);
        if (loginToggle) loginToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
        if (open) updateProfilePanel();
      }

      window.addEventListener('resize', function () {
        if (document.body.classList.contains('profile-open')) positionProfileDock();
      });

      function showProfileMsg(text, err) {
        if (!profileMsg) return;
        profileMsg.textContent = text || '';
        profileMsg.classList.toggle('err', !!err);
      }

      // 依据 sessionStorage 三键刷新面板内容与状态类
      function updateProfilePanel() {
        var role = null;
        var name = null;
        var av = getLoginAvatar();
        try {
          role = sessionStorage.getItem(LOGIN_KEY);
          name = sessionStorage.getItem(LOGIN_NAME_KEY);
        } catch (e) {}
        var isMember = role === '1';
        document.body.classList.toggle('profile-member', isMember);
        if (profileName) profileName.textContent = isMember ? (name || '已登录') : (role === 'guest' ? '游客' : '未登录');
        if (profileStatus) profileStatus.textContent = isMember ? '已登录' : (role === 'guest' ? '游客模式' : '点右上角人像登录');
        if (profileHint) profileHint.hidden = isMember;
        // 控制面板内"移除头像"菜单项的显隐
        if (profilePanel) profilePanel.classList.toggle('has-avatar', !!(isMember && av));
        if (profileAvatar) {
          profileAvatar.classList.toggle('has-img', !!(isMember && av));
          if (isMember && av && profileAvatarImg) profileAvatarImg.src = '/media/' + av;
          if (profileAvatarLetter) profileAvatarLetter.textContent = isMember ? (name || '?').slice(0, 1).toUpperCase() : '';
        }
      }

      document.addEventListener('click', function (e) {
        if (!document.body.classList.contains('profile-open')) return;
        if (profileDock && profileDock.contains(e.target)) return;
        if (loginToggle && loginToggle.contains(e.target)) return; // 头像按钮自己管开合
        setProfileOpen(false);
      });
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') setProfileOpen(false);
      });

      function openAvatarPicker() {
        if (document.body.classList.contains('profile-member') && avatarInput) avatarInput.click();
      }
      if (profileAvatar) {
        profileAvatar.addEventListener('click', openAvatarPicker);
        profileAvatar.addEventListener('keydown', function (e) {
          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openAvatarPicker(); }
        });
      }
      if (avatarChangeBtn) avatarChangeBtn.addEventListener('click', openAvatarPicker);

      if (avatarInput) {
        avatarInput.addEventListener('change', function () {
          var f = this.files && this.files[0];
          this.value = '';
          if (!f) return;
          // 前端预校验：格式 + 大小
          var okType = /image\/(jpeg|png|gif|webp)/.test(f.type) ||
            /\.(jpe?g|png|gif|webp)$/i.test(f.name);
          if (!okType) { showProfileMsg('仅支持 JPG/PNG/GIF/WebP 图片', true); return; }
          if (f.size > 2 * 1024 * 1024) { showProfileMsg('头像图片不能超过 2MB', true); return; }

          showProfileMsg('上传中…');
          var form = new FormData();
          form.append('file', f);
          fetch('/api/user/avatar', { method: 'POST', credentials: 'same-origin', body: form })
            .then(function (res) { return res.json().catch(function () { return { ok: false, error: '响应异常' }; }); })
            .then(function (d) {
              if (d.ok) {
                setLoginAvatar(d.avatar);
                refreshLoginBadge();
                updateProfilePanel();
                updateProfileView(); // 个人主页开着时同步大头像
                showProfileMsg('头像已更新');
              } else showProfileMsg(d.error || '上传失败', true);
            })
            .catch(function () { showProfileMsg('网络错误，上传失败', true); });
        });
      }

      if (avatarRemoveBtn) {
        avatarRemoveBtn.addEventListener('click', function () {
          showProfileMsg('移除中…');
          fetch('/api/user/avatar', { method: 'DELETE', credentials: 'same-origin' })
            .then(function (res) { return res.json().catch(function () { return { ok: false, error: '响应异常' }; }); })
            .then(function (d) {
              if (d.ok) {
                setLoginAvatar(null);
                refreshLoginBadge();
                updateProfilePanel();
                updateProfileView();
                showProfileMsg('已移除头像');
              } else showProfileMsg(d.error || '移除失败', true);
            })
            .catch(function () { showProfileMsg('网络错误', true); });
        });
      }

      if (profileLogoutBtn) {
        profileLogoutBtn.addEventListener('click', function () {
          fetch('/api/user/logout', { method: 'POST', credentials: 'same-origin' })
            .catch(function () {})
            .then(function () {
            try {
              sessionStorage.removeItem(LOGIN_KEY);
              sessionStorage.removeItem(LOGIN_NAME_KEY);
              sessionStorage.removeItem('adminWelcome');
              sessionStorage.removeItem('adminWelcomeShown');
              sessionStorage.removeItem('userWelcome');
              sessionStorage.removeItem('userWelcomeShown');
            } catch (e) {}
            setLoginAvatar(null); // 退出清空三键
            refreshLoginBadge();
            favLoad(); // 收藏是账号数据，退出即清空内存态
            aiHistory = [];        // AI 对话同属账号数据，退出清内存（服务端历史保留，下次登录可恢复）
            aiAttach = [];
            aiConvId = 0;
            aiConvs = [];
            if (aiMessages) aiMessages.innerHTML = '';
            aiRestored = false; // 下个账号打开 AI 界面时重新拉取自己的历史
            setProfileOpen(false); // 回到未登录态并收起面板
            updateProfilePanel();
            showProfileMsg('已退出登录');
            showTopToast('👋 已退出登录，期待下次再见', false);
            });
        });
      }

      updateProfilePanel();

    // =========================
    // 个人主页界面（下拉菜单"我的主页"进入）+ 收藏功能
    // 收藏以站点内路径（url 的 pathname）为标识：静态文件与后台媒体统一处理，与域名无关。
    // favSet 是唯一的收藏状态源：灯箱/播放列表只读它渲染心形，增删都走 favToggle。
    // =========================
    var profileView = document.getElementById('profileView');
    var profileViewClose = document.getElementById('profileViewClose');
    var profileHomeBtn = document.getElementById('profileHomeBtn');
    var profilevAvatar = document.getElementById('profilevAvatar');
    var profilevAvatarImg = document.getElementById('profilevAvatarImg');
    var profilevAvatarLetter = document.getElementById('profilevAvatarLetter');
    var profilevName = document.getElementById('profilevName');
    var profilevSub = document.getElementById('profilevSub');
    var profilevAvatarBtn = document.getElementById('profilevAvatarBtn');
    var profilevLogoutBtn = document.getElementById('profilevLogoutBtn');
    var pwdForm = document.getElementById('pwdForm');
    var pwdOld = document.getElementById('pwdOld');
    var pwdNew = document.getElementById('pwdNew');
    var pwdNew2 = document.getElementById('pwdNew2');
    var pwdMsg = document.getElementById('pwdMsg');
    var pwdSubmit = document.getElementById('pwdSubmit');
    var favMusicEl = document.getElementById('favMusic');
    var favEmptyEl = document.getElementById('favEmpty');

    var favSet = {};     // url -> { type, url, title }
    var favLoaded = false;

    function isMember() {
      try { return sessionStorage.getItem(LOGIN_KEY) === '1'; } catch (e) { return false; }
    }

    function normPath(u) {
      try { return new URL(u, location.href).pathname; } catch (e) { return String(u || ''); }
    }

    function favHas(url) {
      return Object.prototype.hasOwnProperty.call(favSet, url);
    }

    // 心形状态刷新：播放列表直接重绘；灯箱在画廊块里监听 yhuo:favs-changed
    function refreshHearts() {
      renderPlaylist();
      document.dispatchEvent(new CustomEvent('yhuo:favs-changed'));
    }

    function favLoad() {
      if (!isMember()) {
        var had = favLoaded;
        favSet = {};
        favLoaded = false;
        if (had) refreshHearts();
        return;
      }
      fetch('/api/user/favorites', { credentials: 'same-origin' })
        .then(function (r) { return r.ok ? r.json() : { favorites: [] }; })
        .then(function (d) {
          favSet = {};
          ((d && d.favorites) || []).forEach(function (f) { favSet[f.url] = f; });
          favLoaded = true;
          refreshHearts();
        })
        .catch(function () {});
    }

    // 增/删收藏。未登录 → 弹登录卡片。onDone(favorited) 供调用方就地更新心形。
    function favToggle(type, url, title, onDone) {
      if (!isMember()) {
        document.body.classList.add('login-lock');
        openGate();
        return;
      }
      if (!url || url.charAt(0) !== '/') return;
      var faved = favHas(url);
      var opts = faved
        ? { method: 'DELETE', body: JSON.stringify({ url: url }) }
        : { method: 'POST', body: JSON.stringify({ type: type, url: url, title: title || '' }) };
      fetch('/api/user/favorites', {
        method: opts.method,
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: opts.body,
      })
        .then(function (r) { return r.json().catch(function () { return { ok: false, error: '响应异常' }; }); })
        .then(function (d) {
          if (!d.ok) return;
          if (faved) delete favSet[url];
          else favSet[url] = { type: type, url: url, title: title || '' };
          refreshHearts();
          if (onDone) onDone(!faved);
        })
        .catch(function () {});
    }

    // ---------- 个人主页界面 ----------
    function fmtDate(d) {
      return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    }

    // ---------- 邮箱卡：绑定 / 换绑 / 登录二次验证（服务未启用时整卡隐藏） ----------
    var emailCard = document.getElementById('emailCard');
    var emailBoundView = document.getElementById('emailBoundView');
    var emailBindView = document.getElementById('emailBindView');
    var pemailInput = document.getElementById('pemailInput');
    var pemailCode = document.getElementById('pemailCode');
    var pemailCodeSlots = __initCodeSlots(pemailCode); // 绑定邮箱验证码也用格子（同一工厂）
    var pemailSendBtn = document.getElementById('pemailSendBtn');
    var pemailVerifyBtn = document.getElementById('pemailVerifyBtn');
    var pemailMsg = document.getElementById('pemailMsg');
    var emailBoundText = document.getElementById('emailBoundText');
    var emailRebindBtn = document.getElementById('emailRebindBtn');
    var twofaToggleBtn = document.getElementById('twofaToggleBtn');
    var emailBoundEmail = null;
    var emailTwofa = false;

    function showPEmailMsg(text, err) {
      if (!pemailMsg) return;
      pemailMsg.textContent = text || '';
      pemailMsg.classList.toggle('err', !!err);
    }
    function maskedEmail(e) {
      var at = String(e || '').indexOf('@');
      if (at < 1) return e || '';
      var name = e.slice(0, at);
      var head = name.slice(0, Math.min(2, name.length));
      return head + '***' + e.slice(at);
    }
    function renderEmailCard() {
      if (!emailCard) return;
      if (!emailBoundEmail) {
        emailBoundView.style.display = 'none';
        emailBindView.style.display = '';
      } else {
        emailBoundView.style.display = '';
        emailBindView.style.display = 'none';
        emailBoundText.textContent = '已绑定 ' + maskedEmail(emailBoundEmail) + '（可用于找回密码）';
        if (twofaToggleBtn) twofaToggleBtn.textContent = emailTwofa ? '关闭二次验证' : '开启二次验证';
      }
    }
    function loadEmailCard() {
      if (!emailCard) return;
      fetch('/api/user/email', { credentials: 'same-origin' })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (d) {
          if (!d || !d.ok) { emailCard.style.display = 'none'; return; } // 未登录/接口不可用
          // 邮件服务未配置，或"仅站长模式"下当前用户不是站长 → 整卡隐藏
          emailCard.style.display = (d.enabled && d.owner) ? '' : 'none';
          emailBoundEmail = d.verified ? d.email : null;
          emailTwofa = !!d.twofa;
          renderEmailCard();
        })
        .catch(function () { if (emailCard) emailCard.style.display = 'none'; });
    }
    if (emailRebindBtn) {
      emailRebindBtn.addEventListener('click', function () {
        emailBoundEmail = null; // 临时进入绑定视图（不影响已存数据）
        if (pemailInput) pemailInput.value = '';
        if (pemailCodeSlots) pemailCodeSlots.clear(); // 格子清空 + 下沉示意
        showPEmailMsg('');
        renderEmailCard();
      });
    }
    // 发送绑定验证码（60 秒倒计时）
    var peCountdown = null;
    if (pemailSendBtn) {
      pemailSendBtn.addEventListener('click', function () {
        var email = pemailInput ? pemailInput.value.trim() : '';
        if (!email) { showPEmailMsg('请先填写邮箱地址', true); return; }
        showPEmailMsg('验证码发送中…');
        fetch('/api/user/email', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'bind-send', email: email }),
        })
          .then(function (r) { return r.json().catch(function () { return { ok: false, error: '响应异常' }; }); })
          .then(function (d) {
            if (d.ok) {
              showPEmailMsg('验证码已发送，注意查收（含垃圾箱）');
              var left = 60;
              pemailSendBtn.disabled = true;
              pemailSendBtn.textContent = left + 's';
              clearInterval(peCountdown);
              peCountdown = setInterval(function () {
                left--;
                if (left <= 0) {
                  clearInterval(peCountdown);
                  pemailSendBtn.disabled = false;
                  pemailSendBtn.textContent = '发送验证码';
                } else pemailSendBtn.textContent = left + 's';
              }, 1000);
            } else showPEmailMsg(d.error || '发送失败', true);
          })
          .catch(function () { showPEmailMsg('网络错误', true); });
      });
    }
    if (pemailVerifyBtn) {
      pemailVerifyBtn.addEventListener('click', function () {
        var email = pemailInput ? pemailInput.value.trim() : '';
        var code = pemailCode ? pemailCode.value.trim() : '';
        if (!email || !/^\d{6}$/.test(code)) { showPEmailMsg('请填写邮箱和 6 位验证码', true); return; }
        fetch('/api/user/email', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'bind-verify', email: email, code: code }),
        })
          .then(function (r) { return r.json().catch(function () { return { ok: false, error: '响应异常' }; }); })
          .then(function (d) {
            if (d.ok) {
              // 绑定成功走确认态（对勾），展示后再刷新卡片
              var done = function () {
                emailBoundEmail = d.email || email;
                emailTwofa = false; // 换绑后 2FA 保持关闭，避免旧邮箱验证状态误开
                renderEmailCard();
                showPEmailMsg('邮箱绑定成功');
              };
              if (pemailCodeSlots) pemailCodeSlots.finish(done, [pemailVerifyBtn]);
              else done();
            } else {
              // 仅验证码本身不可用才染红排空（邮箱格式/占用等失败不消费验证码）
              if (pemailCodeSlots && __codeSlotsIsCodeError(d.error)) pemailCodeSlots.error();
              showPEmailMsg(d.error || '绑定失败', true);
            }
          })
          .catch(function () { showPEmailMsg('网络错误', true); });
      });
    }
    if (twofaToggleBtn) {
      twofaToggleBtn.addEventListener('click', function () {
        var next = !emailTwofa;
        fetch('/api/user/email', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'toggle2fa', enabled: next }),
        })
          .then(function (r) { return r.json().catch(function () { return { ok: false, error: '响应异常' }; }); })
          .then(function (d) {
            if (d.ok) {
              emailTwofa = !!d.twofa;
              renderEmailCard();
              showPEmailMsg(emailTwofa ? '二次验证已开启，下次登录将要求邮箱验证码' : '二次验证已关闭');
            } else showPEmailMsg(d.error || '操作失败', true);
          })
          .catch(function () { showPEmailMsg('网络错误', true); });
      });
    }

    // ---------- 签到（等级 0~6）：等级规则在服务端（functions/api/user/checkin.js），前端只渲染 ----------
    var ckCard = document.getElementById('checkinCard');
    var ckBtn = document.getElementById('ckBtn');
    var CK_WEEK_CHARS = ['日', '一', '二', '三', '四', '五', '六'];
    function ckRender(d) {
      if (!d || !d.ok || !d.status || !ckCard) return;
      var st = d.status;
      var lv = st.level || {};
      var lvEl = document.getElementById('ckLv');
      var nameEl = document.getElementById('ckLvName');
      var hintEl = document.getElementById('ckBarHint');
      var statsEl = document.getElementById('ckStats');
      var weekEl = document.getElementById('ckWeek');
      var fill = document.getElementById('ckBarFill');
      if (lvEl) {
        lvEl.textContent = 'Lv.' + lv.lv;
        lvEl.classList.toggle('max', lv.lv >= 6);
        lvEl.title = lv.name || '';
      }
      if (nameEl) nameEl.textContent = lv.name || '—';
      if (fill) {
        // 进度 = 当前等级下限(prev) → 下一级阈值(next) 之间的位置；满级恒 100%
        var pct = 100;
        if (lv.next) pct = Math.max(0, Math.min(100, Math.round(((lv.total - (lv.prev || 0)) / (lv.next - (lv.prev || 0))) * 100)));
        fill.style.width = pct + '%';
      }
      if (hintEl) {
        if (!lv.next) hintEl.textContent = '已满级 · 累计签到 ' + lv.total + ' 天，感谢陪伴！';
        else hintEl.textContent = '再签 ' + (lv.next - lv.total) + ' 天升到 Lv.' + (lv.lv + 1) + ' ' + (lv.nextName || '');
      }
      if (statsEl) statsEl.textContent = '累计 ' + st.total + ' 天 · 连续 ' + st.streak + ' 天' + (st.checkedToday ? ' · 今日已签' : ' · 今日未签');
      if (weekEl) {
        weekEl.textContent = '';
        (st.week || []).forEach(function (w) {
          var cell = document.createElement('div');
          cell.className = 'ck-day' + (w.checked ? ' on' : '') + (w.today ? ' today' : '');
          var dot = document.createElement('i');
          dot.textContent = w.checked ? '✓' : '';
          var lab = document.createElement('span');
          lab.textContent = w.today ? '今' : CK_WEEK_CHARS[new Date(w.day + 'T00:00:00Z').getUTCDay()];
          cell.title = w.day + (w.checked ? ' · 已签到' : ' · 未签到');
          cell.appendChild(dot);
          cell.appendChild(lab);
          weekEl.appendChild(cell);
        });
      }
      ckRenderBadges(st); // 成就徽章墙：随签到数据实时刷新（挂在近 7 日圆点下方）
      if (ckBtn) {
        ckBtn.disabled = !!st.checkedToday;
        ckBtn.textContent = st.checkedToday ? '已签到 ✓' : '签到';
        ckBtn.classList.toggle('ck-btn-done', !!st.checkedToday);
      }
      ckCard.style.display = '';
    }
    // ---- 成就徽章墙（零后端改动）：全部由签到 GET 已返回的字段实时计算——
    //      total=累计天数 / streak=连续天数（今天没签时即按昨天起算的历史连续）/ level.lv=当前等级（0~6）。
    //      容器动态挂在 #ckWeek 之后（外壳 HTML 八页共享一份，不动 HTML），徽章随签到卡整体显隐：
    //      卡片 display:none 或管理员模式不拉取（loadCheckin 早退）时，徽章墙天然不出现。
    var CK_BADGES = [
      { ico: '🌱', name: '初来乍到', kind: 'total', need: 1 },
      { ico: '🔥', name: '七日之约', kind: 'total', need: 7 },
      { ico: '🌙', name: '满月', kind: 'total', need: 30 },
      { ico: '💯', name: '百日签到', kind: 'total', need: 100 },
      { ico: '🌳', name: '三百回合', kind: 'total', need: 300 },
      { ico: '👑', name: '传奇登顶', kind: 'level', need: 6, dayNeed: 300 }, // 满级 Lv6 即累计满 300 天（服务端 LEVELS 顶格），差值按累计算
      { ico: '⚡', name: '七连击', kind: 'streak', need: 7 },
      { ico: '🌍', name: '百日连击', kind: 'streak', need: 100 }
    ];
    function ckRenderBadges(st) {
      var weekEl = document.getElementById('ckWeek');
      if (!weekEl || !weekEl.parentNode) return;
      var wrap = document.getElementById('ckBadges');
      if (!wrap) {
        wrap = document.createElement('div');
        wrap.id = 'ckBadges';
        wrap.className = 'ck-badges';
        wrap.setAttribute('aria-label', '签到成就徽章');
        weekEl.insertAdjacentElement('afterend', wrap);
      }
      wrap.textContent = ''; // 整墙重建：签到成功后 total/streak 变化，徽章即时刷新
      var total = st.total || 0;
      var streak = st.streak || 0;
      var lv = (st.level && st.level.lv) || 0;
      CK_BADGES.forEach(function (b) {
        var got;
        if (b.kind === 'streak') got = streak >= b.need;
        else if (b.kind === 'level') got = lv >= b.need;
        else got = total >= b.need;
        var chip = document.createElement('span');
        chip.className = 'ck-badge' + (got ? ' on' : '') + (got && b.kind === 'level' ? ' max' : '');
        var ico = document.createElement('i');
        ico.className = 'ck-badge-ico';
        ico.textContent = b.ico;
        chip.appendChild(ico);
        chip.appendChild(document.createTextNode(b.name));
        // 悬停提示：已达成给当前值；未达成按同类差值给「还差 N 天」（连续类按连续差值、等级类按累计差值；
        // 累计/连续为 0 时（新号/断签清零）差值即门槛本身，如 🌱 显示「还差 1 天」、⚡ 显示「还差 7 天」）
        if (got) {
          chip.title = b.kind === 'streak' ? '已达成 · 连续 ' + streak + ' 天'
            : (b.kind === 'level' ? '已达成 · 满级 Lv.' + lv : '已达成 · 累计 ' + total + ' 天');
        } else {
          var gap = b.kind === 'streak' ? b.need - streak : (b.dayNeed || b.need) - total;
          chip.title = '还差 ' + gap + ' 天'; // 未达成时 gap 必 ≥1（got=false 即当前值 < 门槛）
        }
        wrap.appendChild(chip);
      });
    }
    function loadCheckin() {
      if (!ckCard || profileIsAdmin) return;
      fetch('/api/user/checkin', { credentials: 'same-origin' })
        .then(function (r) { return r.json().catch(function () { return null; }); })
        .then(ckRender)
        .catch(function () {});
    }
    if (ckBtn) {
      ckBtn.addEventListener('click', function () {
        if (ckBtn.disabled) return;
        ckBtn.disabled = true;
        ckBtn.textContent = '签到中…';
        fetch('/api/user/checkin', { method: 'POST', credentials: 'same-origin' })
          .then(function (r) { return r.json().catch(function () { return null; }); })
          .then(function (d) {
            if (d && (d.ok || d.already)) ckRender(d);
            else {
              ckBtn.disabled = false;
              ckBtn.textContent = '签到';
            }
          })
          .catch(function () {
            ckBtn.disabled = false;
            ckBtn.textContent = '签到';
          });
      });
    }

    // ---- 昵称（身份卡编辑）：展示名优先，登录账号名不变 ----
    var profileNickname = '';
    var profileUsername = '';
    var profileNameEditBtn = document.getElementById('profilevNameEdit');
    var profileNameEditBox = document.getElementById('profilevNameEditBox');
    var profileNameInput = document.getElementById('profilevNameInput');
    var profileNameCancel = document.getElementById('profilevNameCancel');
    var profileNameSave = document.getElementById('profilevNameSave');
    function closeNameEdit() {
      if (profileNameEditBox) profileNameEditBox.hidden = true;
      if (profileNameEditBtn) profileNameEditBtn.hidden = false;
    }
    if (profileNameEditBtn) {
      profileNameEditBtn.addEventListener('click', function () {
        profileNameInput.value = profileNickname;
        profileNameEditBtn.hidden = true;
        profileNameEditBox.hidden = false;
        profileNameInput.focus();
      });
    }
    if (profileNameCancel) profileNameCancel.addEventListener('click', closeNameEdit);
    if (profileNameSave) {
      profileNameSave.addEventListener('click', function () {
        var nick = profileNameInput.value.trim().replace(/\s+/g, ' ');
        var btn = profileNameSave;
        btn.disabled = true;
        fetch('/api/user/nickname', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ nickname: nick })
        }).then(function (r) { return r.json().catch(function () { return { ok: false, error: '响应异常' }; }); })
          .then(function (d) {
            btn.disabled = false;
            if (!d.ok) { profileNameInput.value = profileNickname; alertProfileName(d.error || '保存失败'); return; }
            profileNickname = d.nickname || '';
            var shown = profileNickname || profileUsername || '已登录';
            try { sessionStorage.setItem('demoLoginName', shown); } catch (e) {}
            // 顶栏字母与菜单名即时同步（这些元素在别的块里，直接改 DOM）
            var letterEl = document.getElementById('avatarLetter');
            var menuLetter = document.getElementById('profileAvatarLetter');
            var menuName = document.getElementById('profileName');
            var shown = profileNickname || profileUsername || '已登录';
            if (letterEl) letterEl.textContent = shown.slice(0, 1).toUpperCase();
            if (menuLetter) menuLetter.textContent = shown.slice(0, 1).toUpperCase();
            if (menuName) menuName.textContent = shown;
            closeNameEdit();
            if (profilevName) profilevName.textContent = shown;
          })
          .catch(function () { btn.disabled = false; alertProfileName('网络错误', true); });
      });
    }
    function alertProfileName(msg, err) {
      // 昵称表单内联提示：输入框 placeholder 兼职展示（无需额外元素）
      profileNameInput.placeholder = (err ? '⚠ ' : '') + msg;
      setTimeout(function () { profileNameInput.placeholder = '昵称（1~20 字，留空 = 恢复显示用户名）'; }, 2500);
    }

    function loadProfileData() {
      fetch('/api/user/profile', { credentials: 'same-origin' })
        .then(function (r) { return r.json().catch(function () { return { ok: false }; }); })
        .then(function (d) {
          if (!d || !d.ok) {
            // 会话失效或异常
            if (profilevName) profilevName.textContent = d && d.error === '未登录' ? '未登录' : (profilevName.textContent || '—');
            if (profilevSub && d && d.error === '未登录') profilevSub.textContent = '登录已失效，请重新登录';
            return;
          }
          // 管理员身份：显示管理头像/用户名，隐藏前台专属功能卡（收藏/课表/邮箱/改密/更换头像/签到）
          applyProfileAdminMode(!!d.admin);
          loadCheckin(); // 签到卡：仅前台注册账号（管理员由 applyProfileAdminMode 拦住不拉取）
          // 昵称：展示名优先，登录账号名只作登录用
          var displayName = d.nickname || d.username;
          profileNickname = d.nickname || '';
          profileUsername = d.username || '';
          if (profilevName) profilevName.textContent = displayName;
          try {
            if (!d.admin) sessionStorage.setItem('demoLoginName', displayName); // 顶栏字母/欢迎语取这里
          } catch (e) {}
          var letterEl = document.getElementById('avatarLetter');
          var menuLetter = document.getElementById('profileAvatarLetter');
          var menuName = document.getElementById('profileName');
          if (letterEl && !d.avatar) letterEl.textContent = displayName.slice(0, 1).toUpperCase();
          if (menuLetter && !d.avatar) menuLetter.textContent = displayName.slice(0, 1).toUpperCase();
          if (menuName && !d.admin) menuName.textContent = displayName;
          if (profilevName) profilevName.textContent = displayName;
          var sub = '';
          if (d.admin) {
            sub = '管理员账号';
            if (d.created_at) {
              var ac = new Date(String(d.created_at).replace(' ', 'T') + 'Z');
              if (!isNaN(ac)) sub += ' · 创建于 ' + fmtDate(ac);
            }
            sub += '（收藏、邮箱、改密、签到仅前台注册账号可用，课表可用）';
          } else {
            if (d.created_at) {
              var created = new Date(String(d.created_at).replace(' ', 'T') + 'Z');
              if (!isNaN(created)) {
                var days = Math.max(1, Math.floor((Date.now() - created.getTime()) / 86400000) + 1);
                sub = '已加入 ' + days + ' 天 · 注册于 ' + fmtDate(created);
              }
            }
            if (d.last_seen_at) {
              var ls = new Date(String(d.last_seen_at).replace(' ', 'T') + 'Z');
              if (!isNaN(ls)) sub += (sub ? ' · ' : '') + '上次活跃 ' + fmtDate(ls);
            }
          }
          if (profilevSub) profilevSub.textContent = sub || '—';
          if (profilevAvatar) {
            profilevAvatar.classList.toggle('has-img', !!d.avatar);
            if (d.avatar && profilevAvatarImg) profilevAvatarImg.src = '/media/' + d.avatar;
            if (profilevAvatarLetter) profilevAvatarLetter.textContent = (d.username || '?').slice(0, 1).toUpperCase();
          }
        })
        .catch(function () {
          if (profilevSub) profilevSub.textContent = '资料加载失败';
        });
    }

    // 管理员前台个人主页模式：隐藏前台专属功能卡、禁用更换头像；
    // 课表卡对管理员开放（管理员也能配早报/课前提醒，提醒发到后台绑定邮箱/站长邮箱）
    var profileIsAdmin = false;
    function applyProfileAdminMode(isAdmin) {
      profileIsAdmin = !!isAdmin;
      var hidden = ['emailCard', 'pwdCard', 'favCard', 'checkinCard', 'profilevNameEdit', 'profilevNameEditBox'];
      var shown = ['pwdCard', 'favCard', 'acctCard'];
      var avBtn = document.getElementById('profilevAvatarBtn');
      var avEl = document.getElementById('profilevAvatar');
      var mask = avEl && avEl.querySelector('.profile-avatar-mask');
      if (isAdmin) {
        hidden.forEach(function (id) { var el = document.getElementById(id); if (el) el.style.display = 'none'; });
        var acct = document.getElementById('acctCard');
        if (acct) acct.style.display = 'block';
        if (avBtn) avBtn.style.display = 'none';
        if (avEl) { avEl.title = ''; avEl.setAttribute('role', ''); if (mask) mask.style.display = 'none'; }
        // 管理员课表卡提示：提醒发给后台绑定邮箱（没有则站长邮箱）
        var hint = document.getElementById('schedEmailHint');
        if (hint) { hint.textContent = '管理员课表提醒将发送到后台绑定的管理员邮箱（未绑定则发站长邮箱）。'; hint.hidden = false; }
      } else {
        // 还原各卡初始显隐（emailCard 由邮件服务开关控制，初始隐藏；其余常显）
        var emailCard = document.getElementById('emailCard');
        if (emailCard) emailCard.style.display = 'none';
        shown.forEach(function (id) { var el = document.getElementById(id); if (el) el.style.display = ''; });
        if (avBtn) avBtn.style.display = '';
        if (avEl) { avEl.title = '更换头像'; avEl.setAttribute('role', 'button'); if (mask) mask.style.display = ''; }
      }
    }

    // ---------- 课表卡：周视图 / WakeUp 导入 / 手动编辑 / 邮件提醒设置 ----------
    // 数据结构与后端 lib/schedule.js 对齐；每次改动整份 PUT 保存
    // ---------- 课表卡：周视图 / WakeUp 导入 / 手动编辑 / 邮件提醒设置 ----------
    // 数据结构与后端 lib/schedule.js 对齐；每次改动整份 PUT 保存。
    // 2026-09-06 起课表为真实页面 /schedule/（原毛玻璃浮层退役）：元素查询与监听全部在
    // initSchedPage 内（pjax 每次进出重查重绑）；document 级监听（编辑器 Esc/拖选 mouseup）
    // 经 schedPageCleanup 在离页时摘除防叠加
    function initSchedPage() {
      var schedCard = document.getElementById('schedCard');
      var schedGridEl = document.getElementById('schedGrid');
      var schedWeekLabel = document.getElementById('schedWeekLabel');
      var schedWeekPrev = document.getElementById('schedWeekPrev');
      var schedWeekNext = document.getElementById('schedWeekNext');
      var schedTermStart = document.getElementById('schedTermStart');
      var schedImportBtn = document.getElementById('schedImportBtn');
      var schedImportFile = document.getElementById('schedImportFile');
      var schedAddBtn = document.getElementById('schedAddBtn');
      var schedEditor = document.getElementById('schedEditor');
      var schedEName = document.getElementById('schedEName');
      var schedEPlace = document.getElementById('schedEPlace');
      var schedETeacher = document.getElementById('schedETeacher');
      var schedEWeeks = document.getElementById('schedEWeeks');
      var schedERemind = document.getElementById('schedERemind');
      var schedEDelete = document.getElementById('schedEDelete');
      var schedECancel = document.getElementById('schedECancel');
      var schedESave = document.getElementById('schedESave');
      var schedDailyOn = document.getElementById('schedDailyOn');
      var schedDailyTime = document.getElementById('schedDailyTime');
      var schedAhead = document.getElementById('schedAhead');
      var schedNodeTimesEl = document.getElementById('schedNodeTimes');
      var schedMsg = document.getElementById('schedMsg');
      var schedEmailHint = document.getElementById('schedEmailHint');
      // 列表视图（2026-10-02 双视图重做）：列表=看课默认，周视图=编辑；未登录空态卡
      var schedAnonBox = document.getElementById('schedAnon');
      var schedAnonLogin = document.getElementById('schedAnonLogin');
      var schedViewSwitch = document.getElementById('schedViewSwitch');
      var schedListViewEl = document.getElementById('schedListView');
      var schedEditViewEl = document.getElementById('schedEditView');
      var schedTodayDowEl = document.getElementById('schedTodayDow');
      var schedTodayDateEl = document.getElementById('schedTodayDate');
      var schedTodayChips = document.getElementById('schedTodayChips');
      var schedDayFilterEl = document.getElementById('schedDayFilter');
      var schedDayListEl = document.getElementById('schedDayList');
      var schedENote = document.getElementById('schedENote');
      var schedNodeMin = document.getElementById('schedNodeMin');
      // 数字胶囊拖动改值（ScrubField 2026-11-02）：桌面/触屏都能横拖，点一下仍可正常输入。
      // 只增强这两个数值输入，不替换原生 input（保存链路仍走既有 change 监听）。
      function hookScrubNumber(input, min, max, step) {
        if (!input || input.dataset.scrubHooked) return;
        input.dataset.scrubHooked = '1';
        input.classList.add('scrub-num');
        input.title = '拖动改值，点击输入';
        var sx = 0, base = 0, moved = false, down = false, pid = null;
        input.addEventListener('pointerdown', function (e) {
          if (e.button !== 0) return;
          down = true; moved = false; sx = e.clientX; pid = e.pointerId;
          base = parseInt(input.value, 10);
          if (!isFinite(base)) base = min;
          input.classList.add('scrubbing');
        });
        input.addEventListener('pointermove', function (e) {
          if (!down || e.pointerId !== pid) return;
          var dx = e.clientX - sx;
          if (Math.abs(dx) > 4) {
            if (!moved) { moved = true; try { input.setPointerCapture(pid); } catch (err) {} }
            e.preventDefault();
            var v = base + Math.round(dx / 4) * step;
            v = Math.max(min, Math.min(max, v));
            input.value = String(v);
          }
        });
        function end() {
          if (!down) return;
          down = false;
          input.classList.remove('scrubbing');
          if (moved) {
            input.dispatchEvent(new Event('input', { bubbles: true }));
            input.dispatchEvent(new Event('change', { bubbles: true }));
            input.blur();
          }
        }
        input.addEventListener('pointerup', end);
        input.addEventListener('pointercancel', end);
      }
      hookScrubNumber(schedAhead, 5, 120, 1);
      hookScrubNumber(schedNodeMin, 20, 120, 5);
      var schedData = null;   // 归一化课表（termStart/nodeTimes/courses/daily/remindAhead）
      var schedViewWeek = 0;  // 正在查看的教学周（0 = 跟随当前周）
      var schedEditIdx = -2; // 编辑中的课程下标（-1 = 新增，-2 = 未在编辑）
      var schedPreview = null; // 编辑中的实时预览（null = 不显示；{name,day,startNode,endNode}）
      var schedDocMouseUp = null; // 周视图拖选的 document mouseup（重渲染前先摘旧的，防叠加）
      var schedClearTimer = null; // 清空课程两段式确认的武装计时器
      var schedViewMode = 'list'; // 当前视图：list=看课（默认）/ grid=编辑；记忆在 localStorage
      try { if (localStorage.getItem('yhuoSchedView') === 'grid') schedViewMode = 'grid'; } catch (e) {}
      var schedListDay = 0;   // 列表筛选：0=全部 1-7=周几；loadSched 成功后初始化为今天
      var schedListRenderedDay = -1; // 上次渲染的筛选日（-1=未渲染过；仅筛选日变化时播卡片入场动画，30s 轻刷新/首次加载不播）
      var schedNowTimer = null; // 「正在上课」轻刷新定时器（30s，离页清理）
      var schedHoliday = null; // 今天命中的假日条目（如 '10-01~10-07'，服务端 getHoliday 下发；放假不上课）
      var SCHED_DAYS = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
      var SCHED_COLORS = [
        '#5b8def', '#e8618c', '#3aa981', '#e0913d', '#8b6fd6', '#4ab3c4', '#d16a4a', '#6f7f95',
        '#e04f5f', '#689f38', '#c9a227', '#2f9ec7', '#5a6ee0', '#b76fd6', '#d65fa0', '#8d6e63',
        '#52886b', '#a63d57', '#4557a5', '#37474f'
      ]; // 20 色白字友好色板

      function showSchedMsg(text, err) {
        if (!schedMsg) return;
        schedMsg.textContent = text || '';
        schedMsg.classList.toggle('err', !!err);
      }
      var schedColorMap = null; // 课程名 → 颜色（renderSchedGrid 每轮重建：同名课恒同色，不同名的课互不撞色）
      function schedHash(name) {
        var h = 0;
        var s = String(name || '');
        for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
        return h;
      }
      // 给当前课表里出现过的课程名分配颜色：从名字哈希位开始线性探测，色板内互不重复；
      // 课程超过色板数（20 门）才回落复用。编辑器预览里还没入库的名字走 schedColor 兜底
      function schedRebuildColors() {
        schedColorMap = {};
        var used = {};
        var names = [];
        schedData.courses.forEach(function (c) {
          var n = String(c.name || '');
          if (n && names.indexOf(n) === -1) names.push(n);
        });
        names.forEach(function (n) {
          var base = schedHash(n) % SCHED_COLORS.length;
          for (var k = 0; k < SCHED_COLORS.length; k++) {
            var idx = (base + k) % SCHED_COLORS.length;
            if (!used[idx]) { used[idx] = 1; schedColorMap[n] = SCHED_COLORS[idx]; return; }
          }
          schedColorMap[n] = SCHED_COLORS[base]; // 课程多于色板才走到这
        });
      }
      function schedColor(name) {
        var n = String(name || '');
        if (schedColorMap && schedColorMap[n]) return schedColorMap[n];
        return SCHED_COLORS[schedHash(n) % SCHED_COLORS.length];
      }
      // 当前教学周（本地时间；termStart 自动校准到那周的周一）
      function schedCurWeek() {
        if (!schedData || !schedData.termStart) return 0;
        var t = new Date(schedData.termStart + 'T00:00:00');
        if (isNaN(t)) return 0;
        var wd = t.getDay();
        t.setDate(t.getDate() - ((wd + 6) % 7));
        var days = Math.floor((Date.now() - t.getTime()) / 86400e3);
        return days < 0 ? 0 : Math.floor(days / 7) + 1;
      }
      // 周次文本 → 周数组（与服务端 parseWeekDesc 同规则）："1-16(单)" "1,3,5" "1-8周(双)"
      function schedParseWeeks(str) {
        var s = String(str || '').trim();
        if (!s) return [];
        var odd = /单/.test(s), even = /双/.test(s);
        var nums = {}, out = [];
        var ranges = s.match(/\d+(\s*-\s*\d+)?/g) || [];
        ranges.forEach(function (r) {
          var ab = r.split('-');
          var from = parseInt(ab[0], 10) || 0, to = parseInt(ab[1], 10) || from;
          for (var i = from; i <= to && i <= 30; i++) {
            if (i < 1) continue;
            if (odd && i % 2 === 0) continue;
            if (even && i % 2 === 1) continue;
            if (!nums[i]) { nums[i] = 1; out.push(i); }
          }
        });
        return out.sort(function (a, b) { return a - b; });
      }
      // 周数组 → 紧凑文本（连续周压缩成区间："1,2,3,5" → "1-3,5"；纯奇/纯偶满序列再压一档："2,4,6…18" → "2-18双"）
      function schedWeeksText(arr) {
        if (!arr || !arr.length) return '';
        var sorted = arr.slice().sort(function (a, b) { return a - b; });
        var lo = sorted[0], hi = sorted[sorted.length - 1];
        var allOdd = sorted.every(function (w) { return w % 2 === 1; });
        var allEven = sorted.every(function (w) { return w % 2 === 0; });
        // 单双周满序列（首尾间同奇偶每周都在）才合并成「lo-hi双/单」；中间真缺周的保持逐段
        if (hi - lo >= 6 && (allOdd || allEven)) {
          var present = {};
          sorted.forEach(function (w) { present[w] = 1; });
          var dense = true;
          for (var w = lo; w <= hi; w += 2) { if (!present[w]) { dense = false; break; } }
          if (dense) return lo + '-' + hi + (allEven ? '双' : '单');
        }
        var parts = [], start = lo, prev = lo;
        for (var i = 1; i <= sorted.length; i++) {
          var cur = sorted[i];
          if (cur === prev + 1) { prev = cur; continue; }
          parts.push(start === prev ? String(start) : start + '-' + prev);
          start = prev = cur;
        }
        return parts.join(',');
      }

      // ---------- 列表视图时间计算（数据只有各节开始时间；结束 = 末节开始 + 每节时长） ----------
      function schedPad2(n) { return (n < 10 ? '0' : '') + n; }
      // 每节时长（分钟）：与服务端 normSchedule 同口径钳制，缺省 45 兼容老数据
      function schedNodeMinutes() {
        return Math.max(20, Math.min(120, Math.floor(Number(schedData && schedData.nodeMinutes) || 45)));
      }
      // 课程起止时间文本："08:00-09:40"
      function schedCourseSpan(c) {
        var nt = (schedData && schedData.nodeTimes) || [];
        var s = nt[c.startNode - 1] || { h: 8, m: 0 };
        var e = nt[c.endNode - 1] || s;
        var em = (e.h * 60 + e.m + schedNodeMinutes()) % 1440; // 跨午夜兜底（正常作息不会）
        return schedPad2(s.h) + ':' + schedPad2(s.m) + '-' + schedPad2(Math.floor(em / 60)) + ':' + schedPad2(em % 60);
      }
      // 今天周几（本地时间，1=周一…7=周日；与后端 coursesToday 的 (getDay()+6)%7+1 同式）
      function schedTodayDow() { var d = new Date(); return ((d.getDay() + 6) % 7) + 1; }
      // 该课本周是否上（没设学期起始 = 周次无从算起，全部视为有效）
      function schedWeekActive(c) {
        var w = schedCurWeek();
        return !w || !c.weeks || !c.weeks.length || c.weeks.indexOf(w) !== -1;
      }
      // 现在是否正在上这节课：今天 + 本周有效 + 当前时间落在起止区间内（假日整天不上课直接 false）
      function schedCourseNow(c) {
        if (schedHoliday || c.day !== schedTodayDow() || !schedWeekActive(c)) return false;
        var nt = (schedData && schedData.nodeTimes) || [];
        var s = nt[c.startNode - 1] || { h: 8, m: 0 };
        var e = nt[c.endNode - 1] || s;
        var sm = s.h * 60 + s.m;
        var em = (e.h * 60 + e.m + schedNodeMinutes()) % 1440;
        var now = new Date();
        var nm = now.getHours() * 60 + now.getMinutes();
        return nm >= sm && nm < em;
      }
      // 已上过（置灰）：本周真实存在且已结束——日子在今天之前，或今天但结束时间已到。
      // 假期当天不算「上过」（根本没上课），已过去的日子照常算
      function schedCoursePast(c) {
        var dow = schedTodayDow();
        if (c.day > dow || !schedWeekActive(c)) return false;
        if (c.day < dow) return true;
        if (schedHoliday) return false;
        var nt = (schedData && schedData.nodeTimes) || [];
        var e = nt[c.endNode - 1] || { h: 22, m: 0 };
        var em = (e.h * 60 + e.m + schedNodeMinutes()) % 1440;
        var now = new Date();
        return now.getHours() * 60 + now.getMinutes() >= em;
      }

      function renderSchedGrid() {
        if (!schedGridEl || !schedData) return;
        var grid = schedGridEl;
        schedRebuildColors(); // 本轮渲染的配色（不同课程互不撞色）
        if (grid._cleanupDrag) { grid._cleanupDrag(); grid._cleanupDrag = null; }
        grid.innerHTML = '';
        var cur = schedCurWeek();
        var week = schedViewWeek || cur || 1;
        if (schedWeekLabel) {
          schedWeekLabel.textContent = schedData.termStart
            ? '第 ' + week + ' 周' + (week === cur ? ' · 本周' : '')
            : '未设学期起始';
        }
        // 本周有课的课程（week=0 时按第 1 周展示，避免空白）
        var show = schedData.courses.filter(function (c) {
          return !c.weeks.length || c.weeks.indexOf(week) !== -1;
        });
        var maxNode = 10;
        show.forEach(function (c) { if (c.endNode > maxNode) maxNode = c.endNode; });
        grid.style.gridTemplateRows = '26px repeat(' + maxNode + ', 50px)';
        var cell = function (col, row, el, span) {
          el.style.gridColumn = String(col);
          el.style.gridRow = String(row) + (span ? ' / span ' + span : '');
          grid.appendChild(el);
        };
        // 空白格状态：点击弹添加表单（预填星期/节次）；mousedown 后拖到别的格 = 预填跨节
        var dragStart = null; // {day, node}
        var dragCells = [];
        var cellIndex = {};   // 'day,node' → 空白格元素（拖选高亮用）
        var cellMeta = new Map(); // 空白格元素 → {day,node}（触屏划选 elementFromPoint 反查）
        var markDrag = function (on) {
          dragCells.forEach(function (el) { el.classList.toggle('drag-on', on); });
        };
        var cellDay = 0, cellNode = 0;
        var onCellEnter = function (day, node) {
          if (!dragStart) return;
          // 拖选范围：同一天的连续节次
          if (day !== dragStart.day) { markDrag(false); dragCells = []; return; }
          var from = Math.min(dragStart.node, node), to = Math.max(dragStart.node, node);
          markDrag(false); dragCells = [];
          for (var n = from; n <= to; n++) {
            var el = cellIndex[day + ',' + n];
            if (el) { el.classList.add('drag-on'); dragCells.push(el); }
          }
          cellNode = node;
        };
        var onCellDown = function (day, node, e) {
          if (e.button !== 0) return;
          dragStart = { day: day, node: node };
          cellDay = day; cellNode = node;
          onCellEnter(day, node);
          e.preventDefault(); // 防止拖选时选中文本
        };
        var onCellUp = function () {
          if (!dragStart) return;
          var from = Math.min(dragStart.node, cellNode), to = Math.max(dragStart.node, cellNode);
          dragStart = null;
          markDrag(false); dragCells = [];
          schedOpenEditor(-1, cellDay, from, to); // 预填星期与节次区间
        };
        // 表头：空 + 周一~周日
        for (var d = 1; d <= 7; d++) {
          var h = document.createElement('div');
          h.className = 'sched-head';
          h.textContent = SCHED_DAYS[d - 1];
          cell(d + 1, 1, h);
        }
        // 节次号 + 空底格
        for (var n = 1; n <= maxNode; n++) {
          var num = document.createElement('div');
          num.className = 'sched-node';
          num.textContent = n;
          cell(1, n + 1, num);
          for (var dd = 1; dd <= 7; dd++) {
            var empty = document.createElement('div');
            empty.className = 'sched-empty-cell';
            empty.title = '点击添加课程';
            (function (day, node, el) {
              el.addEventListener('mousedown', function (e) { onCellDown(day, node, e); });
              el.addEventListener('mouseenter', function () { onCellEnter(day, node); });
              cellIndex[day + ',' + node] = el;
              cellMeta.set(el, { day: day, node: node }); // 触屏划选反查用（elementFromPoint→el→day/node）
            })(dd, n, empty);
            cell(dd + 1, n + 1, empty);
          }
        }
        // 全局 mouseup：拖到格子外松开也收尾
        var docMouseUp = function () { onCellUp(); };
        if (schedDocMouseUp) document.removeEventListener('mouseup', schedDocMouseUp);
        schedDocMouseUp = docMouseUp;
        document.addEventListener('mouseup', docMouseUp);
        // 触屏划选（与鼠标共用 dragStart/onCellEnter/onCellUp 状态机）：起格 touchstart 落子，
        // 手指滑动靠 grid 容器 touchmove + elementFromPoint 反查当前格（触屏没有 mouseenter），
        // 松手 touchend 走同一收尾。格上 touch-action:none（窄屏 CSS）保证起手不滚页面；
        // 收尾后 350ms 内屏蔽 click——touchend 后浏览器会对起格补发合成 click，会双开编辑弹窗
        var suppressClickUntil = 0;
        grid.addEventListener('touchstart', function (e) {
          var t = e.target.closest ? e.target.closest('.sched-empty-cell') : null;
          if (!t) return;
          var m = cellMeta.get(t);
          if (!m) return;
          dragStart = { day: m.day, node: m.node };
          cellDay = m.day; cellNode = m.node;
          onCellEnter(m.day, m.node);
          e.preventDefault(); // 起手不滚页面/不长按出菜单（拖选意图明确）
        }, { passive: false });
        grid.addEventListener('touchmove', function (e) {
          if (!dragStart) return;
          e.preventDefault(); // 划选中不滚页面
          var t = e.touches[0];
          var hit = document.elementFromPoint(t.clientX, t.clientY);
          // 触点可能落在叠在空格上的课程块/课程名文本上——向上找到所在格（列+行 → day/node 反查）
          var cellEl = hit && hit.closest ? hit.closest('.sched-empty-cell, .sched-course') : null;
          if (!cellEl) return;
          var m = cellMeta.get(cellEl);
          if (!m && cellEl.classList.contains('sched-course')) {
            // 课程块占格 = gridColumn(day+1) / gridRow(startNode+1)，跨节块覆盖 startNode..endNode
            var d2 = parseInt(cellEl.style.gridColumn, 10) - 1;
            var parts = (cellEl.style.gridRow || '').match(/^(\d+)/);
            var n1 = parts ? parseInt(parts[1], 10) - 1 : 0;
            var n2 = n1;
            var spanM = (cellEl.style.gridRow || '').match(/span (\d+)/);
            if (spanM) n2 = n1 + parseInt(spanM[1], 10) - 1;
            if (d2 >= 1 && d2 <= 7 && n1 >= 1) onCellEnter(d2, Math.max(n1, Math.min(n2, n1)));
            return;
          }
          if (m) onCellEnter(m.day, m.node);
        }, { passive: false });
        grid.addEventListener('touchend', function (e) {
          if (!dragStart) return;
          suppressClickUntil = Date.now() + 350;
          onCellUp();
          e.preventDefault(); // 阻止合成 click（弹窗已由 onCellUp 打开）
        }, { passive: false });
        grid.addEventListener('click', function (e) {
          if (Date.now() < suppressClickUntil) { e.stopPropagation(); e.preventDefault(); }
        }, true); // 捕获段拦截：比格子各自的 click 早一步
        grid._cleanupDrag = function () { document.removeEventListener('mouseup', docMouseUp); };
        // 课程块（叠在空底格上）；正在编辑的那门课跳过原块——由预览块顶替
        schedData.courses.forEach(function (c, i) {
          if (show.indexOf(c) === -1) return;
          if (i === schedEditIdx) return;
          var el = document.createElement('div');
          el.className = 'sched-course';
          el.style.background = schedColor(c.name);
          el.style.gridColumn = String(c.day + 1);
          el.style.gridRow = (c.startNode + 1) + ' / span ' + (c.endNode - c.startNode + 1);
          el.title = c.name + (c.place ? ' · ' + c.place : '') + (c.teacher ? ' · ' + c.teacher : '')
            + ' · 第' + c.startNode + '-' + c.endNode + '节' + (c.weeks.length ? ' · ' + schedWeeksText(c.weeks) + ' 周' : '');
          var nm = document.createElement('span');
          nm.className = 'sched-course-name';
          nm.textContent = c.name;
          el.appendChild(nm);
          if (c.place) {
            var pl = document.createElement('span');
            pl.className = 'sched-course-place';
            pl.textContent = c.place;
            el.appendChild(pl);
          }
          if (c.remind) {
            var rm = document.createElement('span');
            rm.className = 'sched-course-remind';
            rm.textContent = '⏰';
            el.appendChild(rm);
          }
          el.addEventListener('click', function () { schedOpenEditor(i); });
          grid.appendChild(el);
        });
        // 编辑中的临时预览块：弹窗改字段时周视图实时反映（半透明虚线框）
        if (schedEditIdx !== -2 && schedPreview) {
          var pv = document.createElement('div');
          pv.className = 'sched-course sched-preview';
          pv.style.background = schedColor(schedPreview.name || '新课程');
          pv.style.gridColumn = String(schedPreview.day + 1);
          pv.style.gridRow = (schedPreview.startNode + 1) + ' / span ' + (schedPreview.endNode - schedPreview.startNode + 1);
          pv.appendChild((function () {
            var s = document.createElement('span');
            s.className = 'sched-course-name';
            s.textContent = schedPreview.name || '新课程';
            return s;
          })());
          grid.appendChild(pv);
        }
      }

      // ---------- 列表视图（看课，默认）：今日卡 + 周几筛选 + 课程卡 ----------
      function renderSchedList() {
        if (!schedData) return;
        schedRebuildColors();
        var dow = schedTodayDow();
        var now = new Date();
        if (schedTodayDowEl) schedTodayDowEl.textContent = '今天是' + SCHED_DAYS[dow - 1];
        if (schedTodayDateEl) {
          schedTodayDateEl.textContent = now.getFullYear() + '-' + schedPad2(now.getMonth() + 1) + '-' + schedPad2(now.getDate());
        }
        // 假期说明行：命中假日表时日期下注明区间与停发（邮件停发同源同状态，服务端 getHoliday 下发）
        if (schedTodayDateEl) {
          var holNote = document.getElementById('schedTodayHol');
          if (!holNote) {
            holNote = document.createElement('p');
            holNote.id = 'schedTodayHol';
            holNote.className = 'sched-today-holnote';
            schedTodayDateEl.parentNode.appendChild(holNote);
          }
          holNote.hidden = !schedHoliday;
          holNote.textContent = schedHoliday ? '法定假期 ' + schedHoliday + ' · 邮件提醒已停发' : '';
        }
        // 今日卡胶囊：只列本周真要上的课（按教学周过滤；没设学期起始全部算）；
        // 假期整天不上课——胶囊区换成假期提示（邮件提醒停发与这里是同一条假日表，服务端下发）
        var todayList = schedHoliday ? [] : schedData.courses
          .map(function (c, i) { return { c: c, i: i }; })
          .filter(function (o) { return o.c.day === dow && schedWeekActive(o.c); })
          .sort(function (a, b) { return a.c.startNode - b.c.startNode || a.c.endNode - b.c.endNode; });
        if (schedTodayChips) {
          schedTodayChips.innerHTML = '';
          if (schedHoliday) {
            var holi = document.createElement('span');
            holi.className = 'sched-today-holiday';
            holi.textContent = '假期中 · 今天不上课 🎉';
            schedTodayChips.appendChild(holi);
          } else if (!todayList.length) {
            var free = document.createElement('span');
            free.className = 'sched-today-free';
            free.textContent = '今天没有课 🎉';
            schedTodayChips.appendChild(free);
          } else todayList.forEach(function (o) {
            var b = document.createElement('button');
            b.type = 'button';
            b.className = 'sched-today-chip' + (schedCourseNow(o.c) ? ' now' : (schedCoursePast(o.c) ? ' past' : ''));
            b.title = '在列表中定位这门课';
            var nm = document.createElement('span');
            nm.className = 'stc-name';
            nm.textContent = o.c.name;
            var tm = document.createElement('span');
            tm.className = 'stc-time';
            tm.textContent = schedCourseSpan(o.c);
            b.appendChild(nm);
            b.appendChild(tm);
            b.addEventListener('click', function () { schedJumpToCourse(o.i); });
            schedTodayChips.appendChild(b);
          });
        }
        if (schedDayFilterEl) {
          Array.prototype.forEach.call(schedDayFilterEl.children, function (b) {
            b.classList.toggle('on', Number(b.dataset.day) === schedListDay);
          });
        }
        if (schedDayListEl) {
          // 入场动画只在「筛选的星期真变了」时播（30s 轻刷新/首次加载/编辑保存回渲染都不播）
          var dayChanged = schedListRenderedDay !== -1 && schedListDay !== schedListRenderedDay;
          schedListRenderedDay = schedListDay;
          schedDayListEl.innerHTML = '';
          var list = schedData.courses
            .map(function (c, i) { return { c: c, i: i }; })
            .filter(function (o) { return !schedListDay || o.c.day === schedListDay; })
            .sort(function (a, b) {
              return a.c.day - b.c.day || a.c.startNode - b.c.startNode || a.c.endNode - b.c.endNode;
            });
          if (!list.length) {
            var empty = document.createElement('p');
            empty.className = 'empty-hint';
            empty.textContent = schedListDay
              ? (schedHoliday && schedListDay === dow
                ? SCHED_DAYS[schedListDay - 1] + '是假期（' + schedHoliday + '），按课表今天不上课。'
                : SCHED_DAYS[schedListDay - 1] + '没有安排课程。')
              : '还没有课程。切到「编辑」用 WakeUp 课表一键导入，或点「新增课程」手动添加。';
            if (dayChanged) empty.classList.add('anim-in');
            schedDayListEl.appendChild(empty);
          } else list.forEach(function (o, pos) {
            var card = schedBuildCourseCard(o.c, o.i);
            if (dayChanged) {
              card.classList.add('anim-in');
              card.style.animationDelay = Math.min(pos * 40, 480) + 'ms';
            }
            schedDayListEl.appendChild(card);
          });
        }
      }

      // 课程卡：左竖条=课程色（与周视图同名课同色），时间区间 + 周次，正在上课挂徽标
      function schedBuildCourseCard(c, i) {
        var card = document.createElement('div');
        card.className = 'sched-day-card';
        card.dataset.idx = String(i);
        // 课程色写 --sdc-course（不直写 --sdc-color）：past/hol-today 的置灰类才能在 CSS 里覆盖竖条色
        card.style.setProperty('--sdc-course', schedColor(c.name));
        var isNow = schedCourseNow(c);
        var weekOk = schedWeekActive(c);
        var dow = schedTodayDow();
        var isHolToday = !!schedHoliday && c.day === dow; // 假期当天的排课：显示但挂「假期」章
        if (isNow) card.classList.add('now');
        else if (schedCoursePast(c)) card.classList.add('past');
        if (!weekOk) card.classList.add('off-week');
        if (isHolToday) card.classList.add('hol-today');
        var when = document.createElement('div');
        when.className = 'sdc-when';
        var tm = document.createElement('p');
        tm.className = 'sdc-time';
        tm.textContent = schedCourseSpan(c);
        var dy = document.createElement('p');
        dy.className = 'sdc-day';
        dy.textContent = SCHED_DAYS[c.day - 1] + ' · ' + (c.weeks && c.weeks.length ? schedWeeksText(c.weeks) + '周' : '每周');
        when.appendChild(tm);
        when.appendChild(dy);
        var mainBox = document.createElement('div');
        mainBox.className = 'sdc-main';
        var nameRow = document.createElement('p');
        nameRow.className = 'sdc-name';
        nameRow.textContent = c.name;
        if (isNow) {
          var live = document.createElement('span');
          live.className = 'sdc-live';
          live.textContent = '正在上课';
          nameRow.appendChild(live);
        } else if (!weekOk) {
          var off = document.createElement('span');
          off.className = 'sdc-off';
          off.textContent = '非本周';
          nameRow.appendChild(off);
        }
        if (isHolToday) {
          var hol = document.createElement('span');
          hol.className = 'sdc-hol';
          hol.title = '假期中（' + schedHoliday + '），按法定节假日今天不上课，邮件提醒也已停发';
          hol.textContent = '假期';
          nameRow.appendChild(hol);
        }
        mainBox.appendChild(nameRow);
        // 教师/地点/提醒各自成整项 span（CSS 里 nowrap）——换行只发生在项与项之间，不再「地/点：526」半句折断
        if (c.teacher || c.place || c.note || c.remind) {
          var mt = document.createElement('p');
          mt.className = 'sdc-meta';
          if (c.teacher) { var s1 = document.createElement('span'); s1.textContent = '教师：' + c.teacher; mt.appendChild(s1); }
          if (c.place) { var s2 = document.createElement('span'); s2.textContent = '地点：' + c.place; mt.appendChild(s2); }
          if (c.note) { var s3 = document.createElement('span'); s3.textContent = c.note; mt.appendChild(s3); }
          if (c.remind) { var s4 = document.createElement('span'); s4.textContent = '⏰ 课前提醒'; mt.appendChild(s4); }
          mainBox.appendChild(mt);
        }
        // 卡片不带编辑/删除钮（2026-10-02 站长定稿：看课纯浏览，修改课程去「编辑」视图）
        card.appendChild(when);
        card.appendChild(mainBox);
        return card;
      }

      // 今日卡胶囊点击：切到该课的星期筛选，滚动定位并描边高亮
      function schedJumpToCourse(i) {
        var c = schedData && schedData.courses[i];
        if (!c) return;
        schedListDay = c.day;
        renderSchedList();
        var el = schedDayListEl ? schedDayListEl.querySelector('[data-idx="' + i + '"]') : null;
        if (!el) return;
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        el.classList.add('cmdk-flash');
        setTimeout(function () { el.classList.remove('cmdk-flash'); }, 1600);
      }

      // 视图切换：list=看课（默认）/ grid=编辑；记忆在 localStorage（yhuoSchedView）
      function schedShowView(mode) {
        schedViewMode = mode === 'grid' ? 'grid' : 'list';
        try { localStorage.setItem('yhuoSchedView', schedViewMode); } catch (e) {}
        if (schedListViewEl) schedListViewEl.hidden = schedViewMode !== 'list';
        if (schedEditViewEl) schedEditViewEl.hidden = schedViewMode !== 'grid';
        if (schedViewSwitch) {
          Array.prototype.forEach.call(schedViewSwitch.children, function (b) {
            b.classList.toggle('on', b.dataset.view === schedViewMode);
          });
        }
        if (schedViewMode === 'list') renderSchedList();
      }

      // 「正在上课」随时间轻刷新：30s 重渲染列表视图（跨零点/周几翻转也在这里生效）；
      // 定时器随 schedPageCleanup 摘除，pjax 反复进出不叠加
      function schedStartNowTick() {
        if (schedNowTimer) clearInterval(schedNowTimer);
        schedNowTimer = setInterval(function () {
          if (schedData && schedViewMode === 'list') renderSchedList();
        }, 30000);
      }

      function renderSchedNodeTimes() {
        if (!schedNodeTimesEl || !schedData) return;
        var box = schedNodeTimesEl;
        box.innerHTML = '';
        schedData.nodeTimes.forEach(function (t, i) {
          var wrap = document.createElement('label');
          wrap.className = 'sched-nt-item';
          var label = document.createElement('span');
          label.className = 'sched-inline';
          label.style.whiteSpace = 'nowrap';
          label.textContent = '第' + (i + 1) + '节';
          var input = document.createElement('input');
          input.type = 'time';
          input.className = 'sched-inline-input';
          input.value = String(t.h).padStart(2, '0') + ':' + String(t.m).padStart(2, '0');
          input.addEventListener('change', function () {
            var v = input.value.split(':');
            schedData.nodeTimes[i] = { h: parseInt(v[0], 10) || 0, m: parseInt(v[1], 10) || 0 };
            schedSave('作息时间已保存');
          });
          wrap.appendChild(label);
          wrap.appendChild(input);
          box.appendChild(wrap);
        });
      }

      function renderSchedAll() {
        if (!schedData) return;
        if (schedTermStart) schedTermStart.value = schedData.termStart || '';
        if (schedDailyOn) schedDailyOn.checked = !!(schedData.daily && schedData.daily.on);
        if (schedDailyTime) schedDailyTime.value = (schedData.daily && schedData.daily.time) || '07:00';
        if (schedAhead) schedAhead.value = schedData.remindAhead || 30;
        if (schedNodeMin) schedNodeMin.value = String(schedNodeMinutes());
        schedSyncDailyDep();
        schedSyncTimePills();
        schedSyncAheadPills();
        renderSchedGrid();
        renderSchedList();
        renderSchedNodeTimes();
      }

      // ---------- 胶囊点选控件：编辑弹窗（星期/节次/周次快选） ----------
      // 状态存内存（schedEDayVal 等），胶囊高亮同步；原 select/number 输入已移除
      var schedEDayVal = 1;
      var schedEStartVal = 1;
      var schedEEndVal = 2;
      var schedDayPills = document.getElementById('schedEDayPills');
      var schedStartPills = document.getElementById('schedEStartPills');
      var schedEndPills = document.getElementById('schedEEndPills');
      var schedWeekQuick = document.getElementById('schedEWeekQuick');
      var schedENodeHint = document.getElementById('schedENodeHint');

      // 节次胶囊按作息表数量生成（默认 12 节）
      function schedBuildNodePills() {
        [schedStartPills, schedEndPills].forEach(function (box) {
          if (!box) return;
          box.innerHTML = '';
          var n = schedData && schedData.nodeTimes ? schedData.nodeTimes.length : 12;
          for (var i = 1; i <= Math.max(n, 10); i++) {
            var b = document.createElement('button');
            b.type = 'button';
            b.className = 'sched-pill';
            b.dataset.v = String(i);
            b.textContent = String(i);
            box.appendChild(b);
          }
        });
        schedSyncPills();
      }
      function schedSyncPills() {
        if (schedDayPills) Array.prototype.forEach.call(schedDayPills.children, function (b) {
          b.classList.toggle('on', Number(b.dataset.v) === schedEDayVal);
        });
        if (schedStartPills) Array.prototype.forEach.call(schedStartPills.children, function (b) {
          b.classList.toggle('on', Number(b.dataset.v) === schedEStartVal);
        });
        if (schedEndPills) Array.prototype.forEach.call(schedEndPills.children, function (b) {
          b.classList.toggle('on', Number(b.dataset.v) === schedEEndVal);
        });
        if (schedENodeHint) {
          var t = schedData && schedData.nodeTimes ? schedData.nodeTimes[schedEStartVal - 1] : null;
          schedENodeHint.textContent = t ? '（' + String(t.h).padStart(2, '0') + ':' + String(t.m).padStart(2, '0') + ' 开课）' : '';
        }
        // 周次快选：文本与输入框完全一致才高亮
        if (schedWeekQuick) {
          var wv = (schedEWeeks ? schedEWeeks.value : '').replace(/\s/g, '');
          Array.prototype.forEach.call(schedWeekQuick.children, function (b) {
            b.classList.toggle('on', b.dataset.w === wv);
          });
        }
      }
      if (schedDayPills) schedDayPills.addEventListener('click', function (e) {
        var b = e.target.closest ? e.target.closest('.sched-pill') : null;
        if (!b) return;
        schedEDayVal = Number(b.dataset.v) || 1;
        schedSyncPills();
        schedUpdatePreview();
      });
      if (schedStartPills) schedStartPills.addEventListener('click', function (e) {
        var b = e.target.closest ? e.target.closest('.sched-pill') : null;
        if (!b) return;
        schedEStartVal = Number(b.dataset.v) || 1;
        if (schedEEndVal < schedEStartVal) schedEEndVal = schedEStartVal;
        schedSyncPills();
        schedUpdatePreview();
      });
      if (schedEndPills) schedEndPills.addEventListener('click', function (e) {
        var b = e.target.closest ? e.target.closest('.sched-pill') : null;
        if (!b) return;
        schedEEndVal = Math.max(schedEStartVal, Number(b.dataset.v) || schedEStartVal);
        schedSyncPills();
        schedUpdatePreview();
      });
      if (schedWeekQuick) schedWeekQuick.addEventListener('click', function (e) {
        var b = e.target.closest ? e.target.closest('.sched-pill') : null;
        if (!b) return;
        if (schedEWeeks) schedEWeeks.value = b.dataset.w || '';
        schedSyncPills();
      });
      if (schedEWeeks) schedEWeeks.addEventListener('input', schedSyncPills);

      // idx: 课程下标；-1 = 新增（可带预填 day/startNode/endNode，来自点/拖空白格）
      function schedOpenEditor(idx, preDay, preStart, preEnd) {
        if (!schedEditor || !schedData) return;
        schedEditIdx = idx;
        var c = idx >= 0 ? schedData.courses[idx] : null;
        var titleEl = document.getElementById('schedEditorTitle');
        if (titleEl) titleEl.textContent = c ? '编辑课程' : '添加课程';
        schedEName.value = c ? c.name : '';
        schedEPlace.value = c ? c.place : '';
        schedETeacher.value = c ? c.teacher : '';
        if (schedENote) schedENote.value = c ? (c.note || '') : '';
        schedEDayVal = c ? c.day : (preDay || 1);
        var st = c ? c.startNode : (preStart || 1);
        var en = c ? c.endNode : (preEnd || preStart || (st + 1));
        schedEStartVal = st;
        schedEEndVal = Math.max(st, en);
        schedEWeeks.value = c ? schedWeeksText(c.weeks) : '1-16';
        schedERemind.checked = c ? !!c.remind : false;
        schedEDelete.hidden = !c;
        schedBuildNodePills();
        schedUpdatePreview();
        schedEditor.hidden = false;
        void schedEditor.offsetWidth; // 重启动效
        schedEditor.classList.add('show');
        if (schedEName) schedEName.focus();
      }

      function schedCloseEditor() {
        if (!schedEditor) return;
        schedEditor.classList.remove('show');
        setTimeout(function () { if (!schedEditor.classList.contains('show')) schedEditor.hidden = true; }, 260);
        schedEditIdx = -2;
        schedPreview = null;
        renderSchedGrid();
      }

      // 弹窗字段 → 周视图实时预览（临时半透明块）
      function schedUpdatePreview() {
        if (schedEditIdx === -2 || !schedData) return;
        schedPreview = {
          name: schedEName.value.trim(),
          day: schedEDayVal,
          startNode: Math.max(1, Math.min(20, Math.min(schedEStartVal, schedEEndVal))),
          endNode: Math.max(1, Math.min(20, Math.max(schedEStartVal, schedEEndVal))),
        };
        renderSchedGrid();
      }
      if (schedEName) schedEName.addEventListener('input', schedUpdatePreview);

      function schedSave(msg) {
        if (!schedData) return;
        fetch('/api/schedule', {
          method: 'PUT',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ schedule: schedData }),
        })
          .then(function (r) { return r.json().catch(function () { return { ok: false, error: '响应异常' }; }); })
          .then(function (d) {
            if (d.ok) {
              schedData = d.schedule;
              renderSchedAll();
              showSchedMsg(msg || '已保存', false);
            } else showSchedMsg(d.error || '保存失败', true);
          })
          .catch(function () { showSchedMsg('网络错误', true); });
      }

      // 启用/移除两个视图：没存过课表 → 只显示"＋ 启用课表"入口；有数据 → 完整视图
      var schedEnableBox = document.getElementById('schedEnable');
      var schedBodyBox = document.getElementById('schedBody');
      var schedEnableBtn = document.getElementById('schedEnableBtn');
      var schedRemoveBtn = document.getElementById('schedRemoveBtn');
      var schedClearBtn = document.getElementById('schedClearBtn');
      function schedShowBody(on) {
        if (schedAnonBox) schedAnonBox.style.display = 'none';
        if (schedEnableBox) schedEnableBox.hidden = on;
        // schedCard 现在只承载启用入口：已启用即隐藏（列表/编辑视图在 schedBody 里）
        if (schedCard) schedCard.style.display = on ? 'none' : '';
        if (schedBodyBox) schedBodyBox.hidden = !on;
      }
      // 未登录/接口失败：显示登录空态卡（原先整卡隐藏页面空白）
      function schedShowAnon() {
        if (schedCard) schedCard.style.display = 'none';
        if (schedBodyBox) schedBodyBox.hidden = true;
        if (schedAnonBox) schedAnonBox.style.display = '';
      }

      function loadSched() {
        if (!schedCard) return;
        fetch('/api/schedule', { credentials: 'same-origin' })
          .then(function (r) { return r.ok ? r.json() : null; })
          .then(function (d) {
            if (!d || !d.ok) { schedShowAnon(); return; } // 未登录/接口不可用 → 登录空态
            schedData = d.schedule;
            schedHoliday = d.holiday || null; // 今天命中的假日条目（null=非假日）
            schedViewWeek = 0;
            schedListDay = schedTodayDow(); // 进页默认看今天（筛选可随时切）
            schedCloseEditor();
            renderSchedAll();
            showSchedMsg('');
            schedShowBody(!!d.exists); // 没启用过只显示入口行
            schedShowView(schedViewMode); // 应用记忆的视图（默认列表=看课）
            schedStartNowTick();
            if (d.exists) renderSchedEmailHint();
          })
          .catch(function () { schedShowAnon(); });
      }

      // 启用：把默认空课表存到服务端（落行），切到完整视图
      if (schedEnableBtn) schedEnableBtn.addEventListener('click', function () {
        if (!schedData) return;
        schedSave('课表已启用，先设学期首周一再添加课程');
        schedShowBody(true);
        renderSchedEmailHint();
      });


      // 移除：确认后删服务端数据，回到入口行（提醒随之停止）
      if (schedRemoveBtn) schedRemoveBtn.addEventListener('click', function () {
        if (!schedData) return;
        var doRemove = function () {
          fetch('/api/schedule', { method: 'DELETE', credentials: 'same-origin' })
            .then(function (r) { return r.json().catch(function () { return { ok: false, error: '响应异常' }; }); })
            .then(function (d) {
              if (d.ok) {
                schedShowBody(false);
                showSchedMsg('');
              } else showSchedMsg(d.error || '移除失败', true);
            })
            .catch(function () { showSchedMsg('网络错误', true); });
        };
        if (typeof ask === 'function') {
          ask({
            title: '移除课表',
            msg: '移除后所有课程、作息和提醒设置将被删除，提醒邮件随之停止。此操作不可恢复。',
            okText: '移除', danger: true,
            cb: function (ok) { if (ok) doRemove(); },
          });
        } else if (window.confirm('移除后所有课程、作息和提醒设置将被删除，确定移除课表？')) {
          doRemove();
        }
      });

      // 清空课程（2026-09-06）：移除导入/手动添加的全部课程，但保留课表本身与作息、提醒设置。
      // 前台没有 ask() 组件（那是后台的），沿用 AI 对话删除同款「两段式确认」：首点变红武装，2.5 秒内再点才执行
      if (schedClearBtn) schedClearBtn.addEventListener('click', function () {
        if (!schedData) return;
        var count = schedData.courses ? schedData.courses.length : 0;
        if (!count) { showSchedMsg('当前没有课程'); return; }
        if (schedClearBtn.dataset.armed !== '1') {
          schedClearBtn.dataset.armed = '1';
          schedClearBtn.dataset.plainText = schedClearBtn.textContent;
          schedClearBtn.textContent = '确认清空 ' + count + ' 门？';
          schedClearBtn.style.background = 'color-mix(in srgb, var(--danger) 12%, transparent)';
          schedClearBtn.style.borderColor = 'color-mix(in srgb, var(--danger) 55%, transparent)';
          schedClearBtn.style.color = 'var(--danger)';
          schedClearTimer = setTimeout(function () {
            schedClearBtn.dataset.armed = '0';
            schedClearBtn.textContent = schedClearBtn.dataset.plainText;
            schedClearBtn.style.background = '';
            schedClearBtn.style.borderColor = '';
            schedClearBtn.style.color = '';
          }, 2500);
          return;
        }
        clearTimeout(schedClearTimer);
        schedClearBtn.dataset.armed = '0';
        schedClearBtn.textContent = schedClearBtn.dataset.plainText;
        schedClearBtn.style.background = '';
        schedClearBtn.style.borderColor = '';
        schedClearBtn.style.color = '';
        schedCloseEditor();
        schedData.courses = [];
        schedSave('已清空全部课程（' + count + ' 门）');
      });

      // 提示语：提醒依赖邮件服务 + 已验证邮箱（GitHub Pages 静态模式下接口 404 → 整卡隐藏）；
      // 管理员课表提示由 applyProfileAdminMode 统一设置（/api/user/email 不识别管理员会话）
      function renderSchedEmailHint() {
        if (profileIsAdmin) return;
        if (!schedEmailHint) return;
        fetch('/api/user/email', { credentials: 'same-origin' })
          .then(function (r) { return r.ok ? r.json() : null; })
          .then(function (d) {
            if (!d || !d.ok) { schedEmailHint.hidden = true; return; }
            if (!d.enabled) {
              schedEmailHint.textContent = '站点未启用邮件服务，课表提醒暂时不会发送。';
              schedEmailHint.hidden = false;
            } else if (!d.verified) {
              schedEmailHint.textContent = '提醒通过邮件发送，请先在下方绑定并验证邮箱。';
              schedEmailHint.hidden = false;
            } else if (!d.owner) {
              schedEmailHint.textContent = '当前为"仅站长"邮件模式，普通账号暂收不到课表提醒。';
              schedEmailHint.hidden = false;
            } else {
              schedEmailHint.hidden = true;
            }
          })
          .catch(function () { schedEmailHint.hidden = true; });
      }

      if (schedWeekPrev) schedWeekPrev.addEventListener('click', function () {
        var cur = schedCurWeek() || 1;
        schedViewWeek = Math.max(1, (schedViewWeek || cur) - 1);
        renderSchedGrid();
      });
      if (schedWeekNext) schedWeekNext.addEventListener('click', function () {
        var cur = schedCurWeek() || 1;
        schedViewWeek = Math.min(30, (schedViewWeek || cur) + 1);
        renderSchedGrid();
      });
      if (schedTermStart) schedTermStart.addEventListener('change', function () {
        if (!schedData) return;
        schedData.termStart = schedTermStart.value || '';
        schedViewWeek = 0;
        schedSave('学期起始已保存');
      });
      if (schedImportBtn) schedImportBtn.addEventListener('click', function () {
        if (schedImportFile) schedImportFile.click();
      });
      if (schedImportFile) schedImportFile.addEventListener('change', function () {
        var file = schedImportFile.files && schedImportFile.files[0];
        schedImportFile.value = ''; // 允许重复导入同一文件
        if (!file) return;
        showSchedMsg('导入中…');
        var isCsv = /\.csv$/i.test(file.name);
        var reader = new FileReader();
        reader.onload = function () {
          var text = String(reader.result || '');
          // 按内容兜底分流：JSON 一定以 { 或 [ 开头，其余按 CSV 处理
          if (!/^\s*[{[]/.test(text)) isCsv = true;
          var payload;
          if (isCsv) {
            payload = { wakeUpCsv: text };
          } else {
            var obj;
            try { obj = JSON.parse(text); } catch (e) {
              showSchedMsg('文件不是合法的 JSON / CSV', true); return;
            }
            payload = { wakeUp: obj };
          }
          fetch('/api/schedule', {
            method: 'PUT',
            credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          })
            .then(function (r) { return r.json().catch(function () { return { ok: false, error: '响应异常' }; }); })
            .then(function (d) {
              if (d.ok) {
                schedData = d.schedule;
                schedViewWeek = 0;
                schedCloseEditor();
                renderSchedAll();
                showSchedMsg('导入成功，共 ' + schedData.courses.length + ' 门课程');
              } else showSchedMsg(d.error || '导入失败', true);
            })
            .catch(function () { showSchedMsg('网络错误', true); });
        };
        reader.readAsText(file);
      });
      if (schedAddBtn) schedAddBtn.addEventListener('click', function () { schedOpenEditor(-1); });
      // 导出课表：纯前端生成 WakeUp 兼容 JSON 下载——本站「导入 WakeUp」可直接导回，
      // WakeUp App 也认这个格式。weeks 转布尔数组（下标 0 = 第 1 周），step = 节次跨度
      var schedExportBtn = document.getElementById('schedExportBtn');
      if (schedExportBtn) schedExportBtn.addEventListener('click', function () {
        if (!schedData || !schedData.courses || !schedData.courses.length) {
          showSchedMsg('还没有课程可导出', true); return;
        }
        var maxWeek = 1;
        schedData.courses.forEach(function (c) {
          (c.weeks && c.weeks.length ? c.weeks : [1]).forEach(function (w) { if (w > maxWeek) maxWeek = w; });
        });
        var courses = schedData.courses.map(function (c) {
          var weeks = [];
          for (var i = 1; i <= maxWeek; i++) {
            // 内部 weeks 为空数组 = 每周都上，导出为全 true 才能无损导回
            weeks.push(!c.weeks || !c.weeks.length || c.weeks.indexOf(i) !== -1);
          }
          return {
            courseName: c.name, roomName: c.place || '', teacherName: c.teacher || '',
            day: c.day, startNode: c.startNode, endNode: c.endNode,
            step: Math.max(1, c.endNode - c.startNode + 1), weeks: weeks,
          };
        });
        var out = { courses: courses };
        if (schedData.termStart) out.termStart = schedData.termStart; // 本站导回时保留学期起始（WakeUp 忽略未知字段）
        var blob = new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' });
        var a = document.createElement('a');
        var pad2 = function (n) { return (n < 10 ? '0' : '') + n; };
        var now = new Date();
        a.href = URL.createObjectURL(blob);
        a.download = 'WakeUp课表导出-' + now.getFullYear() + pad2(now.getMonth() + 1) + pad2(now.getDate()) + '.json';
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
        showSchedMsg('已导出 ' + courses.length + ' 门课程（WakeUp JSON，可再导入）');
      });
      // 点遮罩空白处关闭（点面板内部不关）
      if (schedEditor) schedEditor.addEventListener('click', function (e) {
        if (e.target === schedEditor) schedCloseEditor();
      });
      // Esc 关闭编辑弹窗（不冒泡给个人主页的 Esc——那会连主页一起关掉）
      var schedEditorEscHandler = function (e) {
        if (e.key === 'Escape' && schedEditor && !schedEditor.hidden) {
          e.stopImmediatePropagation();
          schedCloseEditor();
        }
      };
      document.addEventListener('keydown', schedEditorEscHandler, true);
      if (schedECancel) schedECancel.addEventListener('click', schedCloseEditor);
      if (schedEDelete) schedEDelete.addEventListener('click', function () {
        if (schedEditIdx < 0 || !schedData) return;
        schedData.courses.splice(schedEditIdx, 1);
        schedCloseEditor();
        schedSave('课程已删除');
      });
      if (schedESave) schedESave.addEventListener('click', function () {
        if (!schedData) return;
        var name = schedEName.value.trim();
        if (!name) { showSchedMsg('课程名不能为空', true); return; }
        var start = schedEStartVal, end = schedEEndVal;
        if (end < start) end = start;
        var weeks = schedParseWeeks(schedEWeeks.value);
        if (!weeks.length) { showSchedMsg('周次格式不正确，示例：1-16 或 1,3,5 或 1-16(单)', true); return; }
        var c = {
          name: name, place: schedEPlace.value.trim(), teacher: schedETeacher.value.trim(),
          note: schedENote ? schedENote.value.trim().slice(0, 30) : '',
          day: schedEDayVal,
          startNode: Math.max(1, Math.min(20, start)),
          endNode: Math.max(1, Math.min(20, end)),
          weeks: weeks, remind: schedERemind.checked,
        };
        if (schedEditIdx >= 0) schedData.courses[schedEditIdx] = c;
        else schedData.courses.push(c);
        schedCloseEditor();
        schedSave('课程已保存');
      });
      // 早报开关：同步时间快选行的禁用态
      var schedTimeQuickRow = document.getElementById('schedDailyTimeRow');
      function schedSyncDailyDep() {
        if (schedTimeQuickRow) schedTimeQuickRow.classList.toggle('off', !(schedDailyOn && schedDailyOn.checked));
      }
      if (schedDailyOn) schedDailyOn.addEventListener('change', function () {
        schedData.daily.on = schedDailyOn.checked;
        schedSyncDailyDep();
        schedSave('提醒设置已保存');
      });
      // 时间快选胶囊：点击即写入并保存
      var schedTimeQuick = document.getElementById('schedTimeQuick');
      if (schedTimeQuick) schedTimeQuick.addEventListener('click', function (e) {
        var b = e.target.closest ? e.target.closest('.sched-pill') : null;
        if (!b || !b.dataset.t) return;
        if (schedDailyTime) schedDailyTime.value = b.dataset.t;
        schedSyncTimePills();
        schedData.daily.time = b.dataset.t;
        schedSave('提醒设置已保存');
      });
      function schedSyncTimePills() {
        if (!schedTimeQuick) return;
        var v = schedDailyTime ? schedDailyTime.value : '';
        Array.prototype.forEach.call(schedTimeQuick.children, function (b) {
          if (b.dataset.t) b.classList.toggle('on', b.dataset.t === v);
        });
      }
      if (schedDailyTime) schedDailyTime.addEventListener('change', function () {
        schedData.daily.time = schedDailyTime.value || '07:00';
        schedSyncTimePills();
        schedSave('提醒设置已保存');
      });
      // 提前量快选胶囊
      var schedAheadQuick = document.getElementById('schedAheadQuick');
      function schedSyncAheadPills() {
        if (!schedAheadQuick) return;
        var v = String(schedAhead ? schedAhead.value : '');
        Array.prototype.forEach.call(schedAheadQuick.children, function (b) {
          if (b.dataset.a) b.classList.toggle('on', b.dataset.a === v);
        });
      }
      if (schedAheadQuick) schedAheadQuick.addEventListener('click', function (e) {
        var b = e.target.closest ? e.target.closest('.sched-pill') : null;
        if (!b || !b.dataset.a) return;
        var n = Number(b.dataset.a) || 30;
        if (schedAhead) schedAhead.value = String(n);
        schedSyncAheadPills();
        schedData.remindAhead = n;
        schedSave('提醒设置已保存');
      });
      if (schedAhead) schedAhead.addEventListener('change', function () {
        schedData.remindAhead = Math.max(5, Math.min(120, parseInt(schedAhead.value, 10) || 30));
        schedAhead.value = String(schedData.remindAhead);
        schedSyncAheadPills();
        schedSave('提醒设置已保存');
      });

      // ---------- 列表视图交互 ----------
      if (schedViewSwitch) schedViewSwitch.addEventListener('click', function (e) {
        var b = e.target.closest ? e.target.closest('.sched-view-btn') : null;
        if (b) schedShowView(b.dataset.view);
      });
      if (schedDayFilterEl) schedDayFilterEl.addEventListener('click', function (e) {
        var b = e.target.closest ? e.target.closest('.sched-pill') : null;
        if (!b) return;
        schedListDay = Number(b.dataset.day) || 0;
        renderSchedList();
      });
      // 导入/新增不设列表侧入口（2026-10-02 站长定稿：看课纯浏览），全在「编辑」视图
      // 每节时长：改完立即刷新列表（结束时间随节时长变化）再保存
      if (schedNodeMin) schedNodeMin.addEventListener('change', function () {
        if (!schedData) return;
        schedData.nodeMinutes = Math.max(20, Math.min(120, parseInt(schedNodeMin.value, 10) || 45));
        schedNodeMin.value = String(schedData.nodeMinutes);
        renderSchedList();
        schedSave('作息时间已保存');
      });
      if (schedAnonLogin) schedAnonLogin.addEventListener('click', function () { window.openGate(); });

      // 未登录：显示登录空态卡并弹登录卡，游客门通过后由 onGatePassedPageHook 拉取课表
      if (!isMember()) {
        schedShowAnon();
        window.openGate();
      } else {
        loadSched();
      }
      onGatePassedPageHook = function () { loadSched(); };

      schedPageCleanup = function () {
        document.removeEventListener('keydown', schedEditorEscHandler, true);
        if (schedDocMouseUp) document.removeEventListener('mouseup', schedDocMouseUp);
        if (schedNowTimer) { clearInterval(schedNowTimer); schedNowTimer = null; }
        onGatePassedPageHook = null;
      };
    }

    function destroySchedPage() {
      if (schedPageCleanup) { try { schedPageCleanup(); } catch (e) {} schedPageCleanup = null; }
    }

    // 头像变化后同步个人主页（面板由 updateProfilePanel 管，这里管主页大头像）
    function updateProfileView() {
      if (profileView && !profileView.hidden) loadProfileData();
    }

    function updateFavEmpty() {
      if (!favEmptyEl) return;
      var m = favMusicEl ? favMusicEl.children.length : 0;
      var favPhotosEl = document.getElementById('favPhotos');
      var p = (favPhotosEl && !favPhotosEl.hidden) ? favPhotosEl.children.length : 0; // 照片区被开关藏起时不计数
      favEmptyEl.hidden = !!(m + p);
      // 相册关闭时收藏入口只剩音乐，文案不再指路照片
      favEmptyEl.textContent = FLAGS_OFF.albumView
        ? '还没有收藏。播放列表里的 ♥ 收藏音乐。'
        : '还没有收藏。相册大图右上角的 ♥ 收藏照片，播放列表里的 ♥ 收藏音乐。';
    }

    function renderFavorites() {
      if (!favMusicEl) return;
      favMusicEl.innerHTML = '';
      var music = [];
      var photos = [];
      Object.keys(favSet).forEach(function (u) {
        var f = favSet[u];
        if (f.type === 'music') music.push(f);
        // 照片收藏（2026-10-01 随相册页恢复）：点击去相册页自动开灯箱；媒体已删除的失效收藏渲染时自清
        else if (f.type === 'image') photos.push(f);
      });

      var favPhotosEl = document.getElementById('favPhotos');
      if (favPhotosEl) {
        // 相册界面被后台关掉时照片收藏区随入口一起隐藏（收藏数据不动，重开即回；搜索图片组同口径有守卫，
        // 不藏的话点击只会被 pjax 守卫弹回首页、还留下待打开通道）
        var albumOn = !FLAGS_OFF.albumView;
        var photoTitle = favPhotosEl.previousElementSibling; // 「照片」小节标题（外壳静态节点，随区一起藏）
        favPhotosEl.hidden = !albumOn;
        if (photoTitle && photoTitle.classList.contains('profilev-sec-title')) photoTitle.hidden = !albumOn;
        favPhotosEl.innerHTML = '';
        if (albumOn) photos.forEach(function (f) {
          var b = document.createElement('button');
          b.className = 'fav-photo';
          b.type = 'button';
          b.title = f.title || '查看照片';
          var img = document.createElement('img');
          img.src = f.url;
          img.alt = f.title || '收藏照片';
          img.loading = 'lazy';
          img.onerror = function () { b.remove(); updateFavEmpty(); }; // 媒体已删除的失效收藏
          b.appendChild(img);
          b.addEventListener('click', function () {
            // 关掉个人主页去看大图：已在相册页就地开灯箱，否则去相册页自动开（图已删则清通道不跳）
            closeProfileView();
            albumOpenPhoto(f.url);
          });
          favPhotosEl.appendChild(b);
        });
      }

      music.forEach(function (f) {
        var li = document.createElement('li');
        li.className = 'fav-music-item';
        var play = document.createElement('button');
        play.className = 'fav-icon-btn';
        play.type = 'button';
        play.title = '播放';
        play.setAttribute('aria-label', '播放 ' + (f.title || '音乐'));
        play.innerHTML = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M10 8.5a.6.6 0 0 1 .9-.52l4.6 2.88a.6.6 0 0 1 0 1.03l-4.6 2.88a.6.6 0 0 1-.9-.52z"/></svg>';
        play.addEventListener('click', function () {
          // 按歌名回当前曲库定位（曲库合并/重排按下标会错位，与播放器自身逻辑一致）
          for (var i = 0; i < tracks.length; i++) {
            if (tracks[i].name === f.title) { playIndex(i); return; }
          }
        });
        // 曲库里找不到（已删除/本地文件夹曲目）就禁用播放
        var found = false;
        for (var i = 0; i < tracks.length; i++) {
          if (tracks[i].name === f.title) { found = true; break; }
        }
        play.disabled = !found;
        var name = document.createElement('span');
        name.className = 'fav-music-name';
        name.textContent = musicDisplayName(f.title || f.url); // 展示名剥格式后缀（匹配仍用原名 f.title）
        var rm = document.createElement('button');
        rm.className = 'fav-icon-btn faved';
        rm.type = 'button';
        rm.title = '取消收藏';
        rm.setAttribute('aria-label', '取消收藏 ' + (f.title || '音乐'));
        rm.innerHTML = '<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>';
        rm.addEventListener('click', function () {
          favToggle('music', f.url, f.title, function () { renderFavorites(); });
        });
        li.appendChild(play);
        li.appendChild(name);
        li.appendChild(rm);
        favMusicEl.appendChild(li);
      });

      updateFavEmpty();
    }

    function openProfileView() {
      if (!profileView || !isMember()) return;
      closeDocViewer(); // 与阅读层互斥（原由全屏管理器互斥代办）
      setProfileOpen(false);
      loadProfileData();
      loadEmailCard();
      renderFavorites();
      profileView.hidden = false;
      void profileView.offsetWidth;
      profileView.classList.add('show');
    }

    function closeProfileView() {
      if (!profileView || profileView.hidden) return;
      profileView.classList.remove('show');
      setTimeout(function () { if (!profileView.classList.contains('show')) profileView.hidden = true; }, 260);
    }

    if (profileViewClose) profileViewClose.addEventListener('click', closeProfileView);
    if (profileHomeBtn) profileHomeBtn.addEventListener('click', openProfileView);
    document.addEventListener('keydown', function (e) {
      // 个人主页 Esc 关闭（修：原条件里的 lightbox 自移除相册起就是 null，在这里解引用会让 Esc 静默报错）
      if (e.key === 'Escape' && profileView && !profileView.hidden) closeProfileView();
    });

    // 主页大头像更换：复用下拉菜单那套 avatarInput 流程
    function openAvatarPickerFromView() {
      if (profileIsAdmin) return; // 管理员头像在后台改
      if (isMember() && avatarInput) avatarInput.click();
    }
    if (profilevAvatar) {
      profilevAvatar.addEventListener('click', openAvatarPickerFromView);
      profilevAvatar.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openAvatarPickerFromView(); }
      });
    }
    if (profilevAvatarBtn) profilevAvatarBtn.addEventListener('click', openAvatarPickerFromView);

    if (profilevLogoutBtn) {
      profilevLogoutBtn.addEventListener('click', function () {
        fetch('/api/user/logout', { method: 'POST', credentials: 'same-origin' })
          .catch(function () {})
          .then(function () {
            try {
              sessionStorage.removeItem(LOGIN_KEY);
              sessionStorage.removeItem(LOGIN_NAME_KEY);
              sessionStorage.removeItem('adminWelcome');
              sessionStorage.removeItem('adminWelcomeShown');
              sessionStorage.removeItem('userWelcome');
              sessionStorage.removeItem('userWelcomeShown');
            } catch (e) {}
            setLoginAvatar(null); // 退出清空三键
            refreshLoginBadge();
            favLoad(); // 收藏是账号数据，退出即清空内存态
            aiHistory = [];        // AI 对话同属账号数据，退出清内存（服务端历史保留，下次登录可恢复）
            aiAttach = [];
            aiConvId = 0;
            aiConvs = [];
            if (aiMessages) aiMessages.innerHTML = '';
            aiRestored = false;
            closeProfileView();
            updateProfilePanel();
            showTopToast('👋 已退出登录，期待下次再见', false);
          });
      });
    }

    // ---------- 修改密码 ----------
    function showPwdMsg(text, err) {
      if (!pwdMsg) return;
      pwdMsg.textContent = text || '';
      pwdMsg.classList.toggle('err', !!err);
    }

    if (pwdForm) {
      pwdForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var o = pwdOld ? pwdOld.value : '';
        var n = pwdNew ? pwdNew.value : '';
        var n2 = pwdNew2 ? pwdNew2.value : '';
        if (!o || !n) { showPwdMsg('请填写旧密码和新密码'); return; }
        if (n.length < 6) { showPwdMsg('新密码至少 6 位'); return; }
        if (n !== n2) { showPwdMsg('两次输入的新密码不一致'); return; }
        showPwdMsg('提交中…');
        if (pwdSubmit) pwdSubmit.disabled = true;
        fetch('/api/user/password', {
          method: 'PUT',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ oldPassword: o, newPassword: n }),
        })
          .then(function (r) { return r.json().catch(function () { return { ok: false, error: '响应异常' }; }); })
          .then(function (d) {
            if (d.ok) {
              pwdOld.value = '';
              pwdNew.value = '';
              pwdNew2.value = '';
              showPwdMsg('密码已修改');
            } else showPwdMsg(d.error || '修改失败', true);
          })
          .catch(function () { showPwdMsg('网络错误，修改失败', true); })
          .then(function () { if (pwdSubmit) pwdSubmit.disabled = false; });
      });
    }

    if (isMember()) favLoad();

    // =========================
    // 登录欢迎浮窗：管理员/普通账号登录成功都弹出（管理员多一个"进入后台"按钮）；
    // 页面加载时只认 sessionStorage 里的标记（刷新不重复弹）。
    // 注意：绝不能用 /api/auth/status 做"是不是管理员"的判断——它只反映
    // 浏览器有无管理员会话 Cookie，分不清当前登录的是谁（坑 11）
    // 2026-10-14 升级 Swipe Toast 形态（站长拍板，reactbits.dev/c/micro/swipe-toast 原生复刻）：
    // 移到右下角；底部一根引线随 6 秒剩余时间烧完自动关；向下滑走 / Esc / 悬停暂停。
    // 卡内结构 JS 构建（八页外壳 markup 零改动，坑 23 归零）；「进入后台」钮保留。
    // =========================
    var adminToast = document.getElementById('adminToast');
    var adminToastAdminBtn = document.getElementById('adminToastAdminBtn');
    var adminToastClose = document.getElementById('adminToastClose');
    var welcomeToast = (function () {
      if (!adminToast) return null;
      var oldText = document.getElementById('adminToastText');
      if (oldText) oldText.textContent = ''; // 旧文本节点保留占位（壳不变），内容由卡片承担
      var card = document.createElement('div');
      card.className = 'swipe-toast-card';
      card.tabIndex = 0;
      var body = document.createElement('span');
      body.className = 'swipe-toast-body';
      var textEl = document.createElement('span');
      textEl.className = 'swipe-toast-text';
      body.appendChild(textEl);
      card.appendChild(body);
      if (adminToastAdminBtn) { card.appendChild(adminToastAdminBtn); adminToastAdminBtn.style.display = 'none'; }
      if (adminToastClose) card.appendChild(adminToastClose);
      var fuse = document.createElement('i');
      fuse.className = 'swipe-toast-fuse';
      fuse.setAttribute('aria-hidden', 'true');
      card.appendChild(fuse);
      adminToast.appendChild(card);

      var FLICK = 0.11, DEAD_ZONE = 3, RESIST = 24, SWIPE_DIST = 40;
      var BURN_MS = 6000; // 原欢迎浮窗停留 6 秒口径不变
      var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      var anim = null, fuseTimer = 0, closeTimer = 0, raf = 0, drag = null, pendingClose = null;
      var y = 0, phase = 'idle';
      var hover = false, interacting = false, hidden = false;
      var lastInput = 'pointer'; // 原版口径：Esc / 键盘触发的关 → 直接收尾不走下滑动画

      function setY(v) {
        y = v;
        card.style.transform = v ? 'translateY(' + v.toFixed(1) + 'px)' : '';
      }
      function syncFuse() {
        if (!anim) return;
        if (hover || interacting || hidden) { if (anim.playState === 'running') anim.pause(); }
        else if (anim.playState === 'paused') anim.play();
      }
      function stopAnim() {
        clearTimeout(fuseTimer); fuseTimer = 0;
        if (!anim) return;
        anim.onfinish = null;
        try { anim.cancel(); } catch (e) {}
        anim = null;
      }
      function stopRaf() { if (raf) { cancelAnimationFrame(raf); raf = 0; } }
      function clearTimers() { clearTimeout(fuseTimer); fuseTimer = 0; clearTimeout(closeTimer); closeTimer = 0; }
      function springTo(to, velocity, bounce, done, omega) {
        stopRaf();
        if (reduce) { setY(to); if (done) done(); return; }
        var x = y, v = velocity, w = omega || 12.6, zeta = bounce ? 0.8 : 1;
        var last = performance.now();
        function step(now) {
          var dt = Math.min(0.032, (now - last) / 1000); last = now;
          var n = Math.max(1, Math.ceil(dt / 0.008)), h = dt / n;
          for (var i = 0; i < n; i++) {
            v += (-w * w * (x - to) - 2 * zeta * w * v) * h;
            x += v * h;
          }
          setY(x);
          if (Math.abs(x - to) < 0.5 && Math.abs(v) < 6) { raf = 0; setY(to); if (done) done(); return; }
          raf = requestAnimationFrame(step);
        }
        raf = requestAnimationFrame(step);
      }
      function finishClose() {
        clearTimers();
        stopRaf();
        phase = 'idle';
        adminToast.classList.remove('show');
        card.classList.remove('dragging');
        card.style.transition = '';
        card.style.opacity = '0'; // 卡片隐藏：setY(0) 复位时不闪回（show 时再清）
        setY(0);
      }
      function close(reason, velocity) {
        if (phase !== 'open') return;
        if (drag) { pendingClose = reason; return; }
        phase = 'closing';
        if (anim) anim.onfinish = null;
        clearTimeout(fuseTimer); fuseTimer = 0;
        if (reduce) { finishClose(); return; } // 减弱动态：直达收尾
        // 原版口径：Esc / 键盘触发的关 → instant 直达（不走下滑动画）
        var instant = reason === 'escape' || ((reason === 'close') && lastInput === 'keyboard');
        if (instant) {
          adminToast.style.transition = 'none'; // 冻结过渡：这次隐藏即时生效（原版 data-instant 同款）
          finishClose();
          void adminToast.offsetWidth; // 强制回流后再恢复，后续 show/hide 照常走动画
          adminToast.style.transition = '';
          return;
        }
        if (reason === 'swipe') {
          // 滑走：卡片带着用户速度继续下坠 + 200ms 淡出（原版 swipeOut 同款）；外壳不动
          card.style.transition = 'opacity .2s ease';
          card.style.opacity = '0';
          springTo(y + card.offsetHeight, velocity || 0, false, function () {
            card.style.transition = '';
            finishClose();
          }, 18);
          return;
        }
        // 其余关闭路径（超时/Esc/关闭钮）：外壳整卡下滑 100% + 淡出（原版 lift 同款 280ms）
        adminToast.classList.remove('show');
        closeTimer = setTimeout(finishClose, 340); // 280ms 动画 + 60ms 余量（原版 slideMs*EXIT+60）
      }
      function velocityOf(hist) {
        if (hist.length < 2) return 0;
        var t0 = hist[0][0], y0 = hist[0][1];
        var t1 = hist[hist.length - 1][0], y1 = hist[hist.length - 1][1];
        if (performance.now() - t1 > 100) return 0;
        return (y1 - y0) / Math.max(1, t1 - t0);
      }
      function rubber(over) { return (over * RESIST * 0.55) / (RESIST + 0.55 * Math.abs(over)); }

      card.addEventListener('pointerdown', function (e) {
        if (e.button !== 0 || phase !== 'open' || drag) return;
        lastInput = 'pointer'; // 原版 lastInput 同款（键盘口 vs 指针口）
        if (e.target.closest('button')) return; // 按钮上的按压不算拖拽（进入后台/关闭）
        try { card.setPointerCapture(e.pointerId); } catch (err) {}
        stopRaf();
        drag = { id: e.pointerId, startY: e.clientY, grab: null, moved: false, hist: [[performance.now(), y]] };
        interacting = true;
        syncFuse();
      });
      card.addEventListener('pointermove', function (e) {
        if (!drag || drag.id !== e.pointerId) return;
        if (drag.grab === null) {
          if (Math.abs(e.clientY - drag.startY) < DEAD_ZONE) return;
          drag.grab = e.clientY - y;
          card.classList.add('dragging');
        }
        var raw = e.clientY - drag.grab;
        setY(raw >= 0 ? raw : rubber(raw));
        drag.moved = true;
        drag.hist.push([performance.now(), y]);
        if (drag.hist.length > 4) drag.hist.shift();
      });
      function pointerEnd(e) {
        if (!drag || drag.id !== e.pointerId) return;
        var d = drag;
        drag = null;
        try { card.releasePointerCapture(e.pointerId); } catch (err) {}
        interacting = false;
        var v = velocityOf(d.hist);
        if (y > 0 && (v > FLICK || (y >= SWIPE_DIST && v >= 0))) { close('swipe', v * 1000); return; }
        if (d.moved && !reduce) {
          card.classList.add('dragging');
          springTo(0, v * 1000, true, function () { card.classList.remove('dragging'); });
        } else {
          card.classList.remove('dragging');
          setY(0);
        }
        var queued = pendingClose;
        pendingClose = null;
        if (queued) close(queued);
        else syncFuse();
      }
      card.addEventListener('pointerup', pointerEnd);
      card.addEventListener('pointercancel', pointerEnd);
      card.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') lastInput = 'keyboard';
        if (e.key === 'Escape' && phase === 'open') { e.stopPropagation(); close('escape'); }
      });
      card.addEventListener('pointerenter', function (e) {
        if (e.pointerType === 'mouse') { hover = true; syncFuse(); }
      });
      card.addEventListener('pointerleave', function (e) {
        if (e.pointerType === 'mouse') { hover = false; syncFuse(); }
      });
      document.addEventListener('visibilitychange', function () {
        hidden = document.hidden;
        syncFuse();
      });

      // AI 页输入条占住底部且会随附件/多行长高：显示时按输入条顶缘动态抬到它上方（12px 缝隙）；
      // 其他页面（无输入条）清掉内联，回落到 CSS 台阶让位。视口口径用布局视口（坑 30）
      function syncOffset() {
        var bar = document.querySelector('.ai-input-bar');
        adminToast.style.bottom = bar
          ? Math.round(document.documentElement.clientHeight - bar.getBoundingClientRect().top + 12) + 'px'
          : '';
      }

      return {
        show: function (text, withAdminBtn) {
          stopAnim();
          stopRaf();
          clearTimeout(closeTimer); closeTimer = 0;
          if (phase === 'closing') finishClose();
          drag = null; interacting = false; pendingClose = null;
          card.classList.remove('dragging');
          card.style.opacity = '';
          setY(0);
          textEl.textContent = text || '';
          if (adminToastAdminBtn) adminToastAdminBtn.style.display = withAdminBtn ? '' : 'none';
          syncOffset();
          phase = 'open';
          adminToast.classList.add('show');
          if (typeof fuse.animate === 'function') {
            anim = fuse.animate(
              [{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }],
              { duration: BURN_MS, easing: 'linear', fill: 'forwards' }
            );
            anim.onfinish = function () { close('timeout'); };
            syncFuse();
          } else {
            fuseTimer = setTimeout(function () { close('timeout'); }, BURN_MS);
          }
        },
        hide: function () { close('close'); },
        // pjax 换页后重算让位：AI 页的内联 bottom 到了别的页面（或反之）必须重估，
        // 否则旧值残留到本次 toast 烧完（closeAllTransientOverlays 调）
        resync: function () { if (phase === 'open') syncOffset(); }
      };
    })();

    function showTopToast(text, withAdminBtn) {
      if (welcomeToast) welcomeToast.show(text, withAdminBtn);
    }

    // 跨 IIFE 桥（彩蛋段等在文件尾部、够不着本闭包）：暴露同一控制器，保证引线/滑走行为一致
    try { window.__yhuoWelcomeToast = welcomeToast; } catch (e) {}

    function showWelcomeToast(name, isAdmin) {
      showTopToast(isAdmin
        ? '👑 欢迎回来，管理员 ' + (name || '')
        : '👋 欢迎回来，' + (name || ''), isAdmin);
    }

    if (adminToastClose) adminToastClose.addEventListener('click', function () {
      if (welcomeToast) welcomeToast.hide();
      else if (adminToast) adminToast.classList.remove('show');
    });
    if (adminToastAdminBtn) adminToastAdminBtn.addEventListener('click', function () {
      location.href = '/admin';
    });

    // 页面加载：仅当本会话确实发生过登录（且本次刷新还没弹过）才补弹
    (function checkLoginWelcome() {
      var flag = null, shown = null, adminFlag = null;
      try {
        adminFlag = sessionStorage.getItem('adminWelcome');
        if (adminFlag === '1') {
          flag = 'admin';
          shown = sessionStorage.getItem('adminWelcomeShown');
        } else {
          flag = sessionStorage.getItem('userWelcome') === '1' ? 'user' : null;
          shown = sessionStorage.getItem('userWelcomeShown');
        }
      } catch (e) {}
      if (flag && shown !== '1') {
        try {
          sessionStorage.setItem(flag === 'admin' ? 'adminWelcomeShown' : 'userWelcomeShown', '1');
        } catch (e) {}
        var name = null;
        try { name = sessionStorage.getItem(LOGIN_NAME_KEY); } catch (e) {}
        showWelcomeToast(name, flag === 'admin');
      }
    })();

    // =========================
    // 首页天气：Open-Meteo 免费接口（无需 key，支持 CORS），GitHub Pages 静态托管也能用。
    // 位置优先级：localStorage 手动选择 > IP 自动定位（ipapi.co + bigdatacloud 反查中文城市名）
    //   > 默认北京；结果缓存 30 分钟；任一环节失败静默隐藏（与每日一言的处理一致）
    // =========================
    var weatherChip = null;    // 首页模块：startHomeWeather 按当前 DOM 重查（pjax 换页后重建）
    var weatherIcon = null;
    var weatherText = null;
    var weatherPicker = document.getElementById('weatherPicker');
    var weatherSearch = document.getElementById('weatherSearch');
    var weatherResults = document.getElementById('weatherResults');
    var weatherResultsEmpty = document.getElementById('weatherResultsEmpty');
    var LS_WEATHER_LOC = 'weatherLoc';     // { lat, lon, city } 手动选择的城市
    var LS_WEATHER_CACHE = 'weatherCache'; // { ts, key, payload }
    var WEATHER_DEFAULT_LOC = { lat: 39.9042, lon: 116.4074, city: '北京' };
    // 内置常用城市坐标：在线搜索接口（geocoding-api）在部分网络环境连不上时，本地表保证换城市始终可用
    var CITY_TABLE = [
      ['北京', 39.9042, 116.4074], ['上海', 31.2304, 121.4737], ['广州', 23.1291, 113.2644],
      ['深圳', 22.5431, 114.0579], ['成都', 30.5728, 104.0668], ['杭州', 30.2741, 120.1551],
      ['武汉', 30.5928, 114.3055], ['西安', 34.3416, 108.9398], ['南京', 32.0603, 118.7969],
      ['重庆', 29.5630, 106.5516], ['天津', 39.3434, 117.3616], ['苏州', 31.2989, 120.5853],
      ['长沙', 28.2282, 112.9388], ['郑州', 34.7466, 113.6254], ['青岛', 36.0671, 120.3826],
      ['大连', 38.9140, 121.6147], ['厦门', 24.4798, 118.0894], ['福州', 26.0745, 119.2965],
      ['合肥', 31.8206, 117.2272], ['济南', 36.6512, 117.1201], ['沈阳', 41.8057, 123.4315],
      ['哈尔滨', 45.8038, 126.5350], ['长春', 43.8171, 125.3235], ['石家庄', 38.0428, 114.5149],
      ['太原', 37.8706, 112.5489], ['南昌', 28.6820, 115.8579], ['昆明', 25.0389, 102.7183],
      ['贵阳', 26.6470, 106.6302], ['南宁', 22.8170, 108.3665], ['海口', 20.0444, 110.1999],
      ['兰州', 36.0611, 103.8343], ['乌鲁木齐', 43.8256, 87.6168], ['拉萨', 29.6520, 91.1721],
      ['银川', 38.4872, 106.2309], ['西宁', 36.6171, 101.7782], ['呼和浩特', 40.8414, 111.7519],
      ['香港', 22.3193, 114.1694], ['澳门', 22.1987, 113.5439], ['台北', 25.0330, 121.5654],
      ['东京', 35.6762, 139.6503], ['首尔', 37.5665, 126.9780], ['新加坡', 1.3521, 103.8198],
      ['曼谷', 13.7563, 100.5018], ['伦敦', 51.5074, -0.1278], ['巴黎', 48.8566, 2.3522],
      ['纽约', 40.7128, -74.0060], ['洛杉矶', 34.0522, -118.2437], ['旧金山', 37.7749, -122.4194],
      ['悉尼', -33.8688, 151.2093], ['莫斯科', 55.7558, 37.6173],
    ];

    function searchLocalCities(q) {
      var out = [];
      for (var i = 0; i < CITY_TABLE.length && out.length < 6; i++) {
        if (CITY_TABLE[i][0].indexOf(q) !== -1) {
          out.push({ name: CITY_TABLE[i][0], lat: CITY_TABLE[i][1], lon: CITY_TABLE[i][2], region: '' });
        }
      }
      return out;
    }

    function fetchWithTimeout(url, ms) {
      var ctrl = new AbortController();
      var timer = setTimeout(function () { ctrl.abort(); }, ms || 5000);
      return fetch(url, { signal: ctrl.signal }).finally(function () { clearTimeout(timer); });
    }

    // WMO 天气码 → 图标 + 中文
    function wmoInfo(code) {
      if (code === 0) return { icon: '☀️', text: '晴' };
      if (code === 1) return { icon: '🌤️', text: '晴间多云' };
      if (code === 2) return { icon: '⛅', text: '多云' };
      if (code === 3) return { icon: '☁️', text: '阴' };
      if (code === 45 || code === 48) return { icon: '🌫️', text: '雾' };
      if (code >= 51 && code <= 57) return { icon: '🌦️', text: '毛毛雨' };
      if (code >= 61 && code <= 67) return { icon: '🌧️', text: '雨' };
      if (code >= 71 && code <= 77) return { icon: '🌨️', text: '雪' };
      if (code >= 80 && code <= 82) return { icon: '🌧️', text: '阵雨' };
      if (code === 85 || code === 86) return { icon: '🌨️', text: '阵雪' };
      if (code >= 95) return { icon: '⛈️', text: '雷雨' };
      return { icon: '🌡️', text: '—' };
    }

    function renderWeather(loc, data) {
      if (!weatherChip || !weatherIcon || !weatherText) return;
      if (FLAGS_OFF.weather) { weatherChip.hidden = true; return; } // 功能开关：显式收起（首帧占位策略）
      var info = wmoInfo(data.code);
      weatherIcon.textContent = info.icon;
      weatherText.textContent = loc.city + ' ' + Math.round(data.temp) + '°C · ' + info.text +
        ' ' + Math.round(data.tmax) + '°/' + Math.round(data.tmin) + '°';
      weatherChip.hidden = false;
      requestAnimationFrame(function () { weatherChip.classList.add('loaded'); });
    }

    function loadWeather(loc) {
      if (!weatherChip) return;
      var key = loc.lat.toFixed(2) + ',' + loc.lon.toFixed(2);
      var cache = null;
      try { cache = JSON.parse(localStorage.getItem(LS_WEATHER_CACHE) || 'null'); } catch (e) {}
      if (cache && cache.key === key && Date.now() - cache.ts < 30 * 60000) {
        renderWeather(loc, cache.payload);
        return;
      }
      var url = 'https://api.open-meteo.com/v1/forecast?latitude=' + loc.lat + '&longitude=' + loc.lon +
        '&current=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min&forecast_days=1&timezone=auto';
      fetchWithTimeout(url, 6000)
        .then(function (r) { return r.ok ? r.json() : Promise.reject(new Error('weather http ' + r.status)); })
        .then(function (d) {
          if (!d || !d.current || !d.daily) throw new Error('weather bad payload');
          var payload = {
            temp: d.current.temperature_2m,
            code: d.current.weather_code,
            tmax: d.daily.temperature_2m_max[0],
            tmin: d.daily.temperature_2m_min[0],
          };
          try {
            localStorage.setItem(LS_WEATHER_CACHE, JSON.stringify({ ts: Date.now(), key: key, payload: payload }));
          } catch (e) {}
          renderWeather(loc, payload);
        })
        .catch(function () { weatherChip.hidden = true; }); // 失败静默收起（首帧占位策略下须显式，否则留幻影空隙）
    }

    // 坐标 → 中文城市名（bigdatacloud 免费客户端接口，无需 key）
    function reverseCity(lat, lon) {
      return fetchWithTimeout('https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=' + lat +
        '&longitude=' + lon + '&localityLanguage=zh', 5000)
        .then(function (r) { return r.ok ? r.json() : {}; })
        .then(function (d) { return d.city || d.locality || d.principalSubdivision || ''; })
        .catch(function () { return ''; });
    }

    function initWeather() {
      var loc = null;
      try { loc = JSON.parse(localStorage.getItem(LS_WEATHER_LOC) || 'null'); } catch (e) {}
      if (loc && typeof loc.lat === 'number' && typeof loc.lon === 'number') {
        loadWeather(loc);
        return;
      }
      // 未手动选过城市：尝试 IP 定位（ipwho.is 主源，geojs 备用，都失败退回默认城市）
      fetchWithTimeout('https://ipwho.is/', 4000)
        .then(function (r) { return r.ok ? r.json() : Promise.reject(new Error('ip http ' + r.status)); })
        .then(function (d) {
          if (!d || d.success === false || typeof d.latitude !== 'number' || typeof d.longitude !== 'number') {
            return Promise.reject(new Error('ip no coords'));
          }
          return reverseCity(d.latitude, d.longitude).then(function (city) {
            return { lat: d.latitude, lon: d.longitude, city: city || '当前位置' };
          });
        })
        .catch(function () {
          return fetchWithTimeout('https://get.geojs.io/v1/ip/geo.json', 4000)
            .then(function (r) { return r.ok ? r.json() : Promise.reject(new Error('geojs http ' + r.status)); })
            .then(function (d) {
              var lat = parseFloat(d.latitude);
              var lon = parseFloat(d.longitude);
              if (isNaN(lat) || isNaN(lon)) return Promise.reject(new Error('geojs no coords'));
              return reverseCity(lat, lon).then(function (city) {
                return { lat: lat, lon: lon, city: city || '当前位置' };
              });
            });
        })
        .catch(function () { return WEATHER_DEFAULT_LOC; })
        .then(loadWeather);
    }

    // ---------- 城市选择弹窗 ----------
    function openWeatherPicker() {
      if (!weatherPicker) return;
      weatherPicker.hidden = false;
      void weatherPicker.offsetWidth;
      weatherPicker.classList.add('show');
      if (weatherSearch) {
        weatherSearch.value = '';
        setTimeout(function () { weatherSearch.focus(); }, 120);
      }
      if (weatherResults) weatherResults.innerHTML = '';
      if (weatherResultsEmpty) weatherResultsEmpty.hidden = true;
    }

    function closeWeatherPicker() {
      if (!weatherPicker || weatherPicker.hidden) return;
      weatherPicker.classList.remove('show');
      setTimeout(function () { if (!weatherPicker.classList.contains('show')) weatherPicker.hidden = true; }, 220);
    }

    function applyCity(loc) {
      try { localStorage.setItem(LS_WEATHER_LOC, JSON.stringify(loc)); } catch (e) {}
      try { localStorage.removeItem(LS_WEATHER_CACHE); } catch (e) {}
      closeWeatherPicker();
      loadWeather(loc);
    }

    var weatherPickerClose = document.getElementById('weatherPickerClose');
    if (weatherPickerClose) weatherPickerClose.addEventListener('click', closeWeatherPicker);
    if (weatherPicker) {
      weatherPicker.addEventListener('click', function (e) {
        if (e.target === weatherPicker) closeWeatherPicker();
      });
    }
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && weatherPicker && !weatherPicker.hidden) closeWeatherPicker();
    });

    // 渲染城市候选列表
    function renderCityResults(list) {
      if (!weatherResults) return;
      weatherResults.innerHTML = '';
      if (weatherResultsEmpty) weatherResultsEmpty.hidden = list.length > 0;
      list.forEach(function (item) {
        var li = document.createElement('li');
        var btn = document.createElement('button');
        btn.type = 'button';
        var nm = document.createElement('span');
        nm.textContent = item.name;
        btn.appendChild(nm);
        if (item.region) {
          var rg = document.createElement('span');
          rg.className = 'wr-region';
          rg.textContent = item.region;
          btn.appendChild(rg);
        }
        btn.addEventListener('click', function () {
          applyCity({ lat: item.lat, lon: item.lon, city: item.name });
        });
        li.appendChild(btn);
        weatherResults.appendChild(li);
      });
    }

    // 城市搜索：本地内置表立即匹配（永远可用），再叠加 Open-Meteo 在线结果；
    // 在线接口在部分网络环境连不上，失败时静默保留本地结果
    var weatherSearchTimer = null;
    if (weatherSearch) {
      weatherSearch.addEventListener('input', function () {
        var q = weatherSearch.value.trim();
        if (weatherSearchTimer) clearTimeout(weatherSearchTimer);
        if (!q) {
          if (weatherResults) weatherResults.innerHTML = '';
          if (weatherResultsEmpty) weatherResultsEmpty.hidden = true;
          return;
        }
        renderCityResults(searchLocalCities(q));
        weatherSearchTimer = setTimeout(function () {
          fetchWithTimeout('https://geocoding-api.open-meteo.com/v1/search?name=' + encodeURIComponent(q) +
            '&count=6&language=zh&format=json', 6000)
            .then(function (r) { return r.ok ? r.json() : { results: [] }; })
            .then(function (d) {
              var merged = [];
              var seen = {};
              ((d && d.results) || []).forEach(function (item) {
                if (!seen[item.name]) {
                  seen[item.name] = true;
                  merged.push({
                    name: item.name,
                    lat: item.latitude,
                    lon: item.longitude,
                    region: [item.admin1, item.country].filter(Boolean).join(' · '),
                  });
                }
              });
              if (weatherSearch.value.trim() !== q) return; // 请求在飞时用户已改词/清空：丢弃过期结果
              searchLocalCities(q).forEach(function (c) {
                if (!seen[c.name]) merged.push(c);
              });
              renderCityResults(merged.slice(0, 8));
            })
            .catch(function () {}); // 本地结果已在，静默即可
        }, 400);
      });
    }

    // 浏览器定位（需用户授权；拒绝或失败给提示）
    var weatherLocateBtn = document.getElementById('weatherLocateBtn');
    if (weatherLocateBtn) {
      weatherLocateBtn.addEventListener('click', function () {
        if (!navigator.geolocation) return;
        weatherLocateBtn.disabled = true;
        navigator.geolocation.getCurrentPosition(function (pos) {
          weatherLocateBtn.disabled = false;
          var lat = pos.coords.latitude;
          var lon = pos.coords.longitude;
          reverseCity(lat, lon).then(function (city) {
            applyCity({ lat: lat, lon: lon, city: city || '当前位置' });
          });
        }, function () {
          weatherLocateBtn.disabled = false;
          if (weatherResultsEmpty) {
            weatherResultsEmpty.textContent = '定位失败或未授权，请搜索城市。';
            weatherResultsEmpty.hidden = false;
            setTimeout(function () {
              weatherResultsEmpty.textContent = '没有找到匹配的城市。';
              weatherResultsEmpty.hidden = true;
            }, 3000);
          }
        }, { timeout: 8000 });
      });
    }

    function startHomeWeather() {
      weatherChip = document.getElementById('weatherChip');
      weatherIcon = document.getElementById('weatherIcon');
      weatherText = document.getElementById('weatherText');
      if (!weatherChip) return;
      weatherChip.addEventListener('click', openWeatherPicker);
      initWeather();
    }

    // =========================
    // 文档区：docs/docs.json 清单 + docs/*.md，点击卡片进全屏阅读层。
    // 静态托管没有目录列表（坑 1），清单文件必须手工维护：加文档 = 放 md + 在 docs.json 加一条
    // =========================
    var docsGrid = null;    // 文档页模块：initDocsPage 按当前 DOM 重查
    var docsEmpty = null;
    var docViewer = document.getElementById('docViewer');
    var docViewerTitle = document.getElementById('docViewerTitle');
    var docArticle = document.getElementById('docArticle');

    // 链接/图片 URL 方案白名单：mdToHtml/clTimelineHtml 的先转义只挡标签注入不挡 scheme，
    // [x](javascript:throw/onerror=…/+1) 可产出可点击的可执行 href（AI 回复经 mdToHtml 渲染即达，
    // 点击同源执行可带登录 Cookie 打 /api/*）；只放行 http(s) 与站内相对/锚点，其余按纯文本
    function safeUrl(u) {
      return /^(https?:|\/|#|\.\/|\.\.\/)/i.test(String(u || ''));
    }

    // 迷你 Markdown 渲染：先整体转义 HTML 再按行解析，支持
    // #/##/### 标题、- 与 1. 列表、> 引用、``` 代码块、--- 分隔线、
    // **粗** *斜* `行内码` [链接](url) ![图](url)；不支持的语法原样显示
    function mdToHtml(src) {
      var esc = function (s) {
        return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
      };
      var inline = function (s) {
        return s
          .replace(/!\[([^\]]*)\]\(([^\s)"']+)\)/g, function (m0, alt, url) {
            return safeUrl(url) ? '<img src="' + url + '" alt="' + alt + '">' : m0;
          })
          .replace(/\[([^\]]+)\]\(([^\s)"']+)\)/g, function (m0, text, url) {
            return safeUrl(url) ? '<a href="' + url + '" target="_blank" rel="noopener">' + text + '</a>' : m0;
          })
          .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
          .replace(/(^|[^*])\*([^*]+)\*/g, '$1<em>$2</em>')
          .replace(/`([^`]+)`/g, '<code>$1</code>');
      };
      var lines = esc(src).split(/\r?\n/);
      var html = '';
      var inCode = false;
      var listType = null; // 'ul' | 'ol'
      function closeList() {
        if (listType) { html += '</' + listType + '>'; listType = null; }
      }
      lines.forEach(function (line) {
        if (/^```/.test(line)) {
          closeList();
          html += inCode ? '</code></pre>' : '<pre><code>';
          inCode = !inCode;
          return;
        }
        if (inCode) { html += line + '\n'; return; }
        var m;
        if ((m = line.match(/^(#{1,3})\s+(.*)$/))) {
          closeList();
          var lvl = m[1].length;
          html += '<h' + lvl + '>' + inline(m[2]) + '</h' + lvl + '>';
        } else if (/^\s*[-*]\s+/.test(line)) {
          if (listType !== 'ul') { closeList(); html += '<ul>'; listType = 'ul'; }
          html += '<li>' + inline(line.replace(/^\s*[-*]\s+/, '')) + '</li>';
        } else if (/^\s*\d+\.\s+/.test(line)) {
          if (listType !== 'ol') { closeList(); html += '<ol>'; listType = 'ol'; }
          html += '<li>' + inline(line.replace(/^\s*\d+\.\s+/, '')) + '</li>';
        } else if (/^>\s?/.test(line)) {
          closeList();
          html += '<blockquote>' + inline(line.replace(/^>\s?/, '')) + '</blockquote>';
        } else if (/^\s*---+\s*$/.test(line)) {
          closeList();
          html += '<hr>';
        } else if (line.trim() === '') {
          closeList();
        } else {
          closeList();
          html += '<p>' + inline(line) + '</p>';
        }
      });
      closeList();
      if (inCode) html += '</code></pre>';
      return html;
    }

    function openDoc(title, file) {
      if (!docViewer) return;
      if (docViewerTitle) docViewerTitle.textContent = title || '文档';
      if (docArticle) docArticle.innerHTML = '<p style="color:var(--apple-muted-foreground)">加载中…</p>';
      docViewer.hidden = false;
      void docViewer.offsetWidth;
      docViewer.classList.add('show');
      var isChangelog = /changelog\.md$/i.test(String(file || ''));
      fetch(file, { credentials: 'same-origin' })
        .then(function (r) { return r.ok ? r.text() : Promise.reject(new Error('http ' + r.status)); })
        .then(function (text) {
          if (docArticle) docArticle.innerHTML = isChangelog ? clTimelineHtml(text) : mdToHtml(text);
        })
        .catch(function () {
          if (docArticle) docArticle.innerHTML = '<p>文档加载失败：' + escHtml(file) + '</p>';
        });
    }

    // 更新日志时间轴：## 日期 分组为时间轴节点，* 条目为卡片（标题取条目开头的 **粗体** 段）。
    // 长条目默认折叠（>220 字），「展开全部/收起」切换由下方全局委托处理。
    function clTimelineHtml(src) {
      var lines = String(src).replace(/\r\n/g, '\n').split('\n');
      var days = [];
      var cur = null;
      var entry = null;
      function inline(s) {
        return String(s)
          .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
          .replace(/`([^`]+)`/g, '<code>$1</code>')
          .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
          .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, function (m0, text, url) {
            return safeUrl(url) ? '<a href="' + url + '" target="_blank" rel="noopener">' + text + '</a>' : m0;
          });
      }
      lines.forEach(function (line) {
        var m;
        if ((m = line.match(/^##\s+(.+)$/))) {
          cur = { date: m[1].trim(), entries: [] };
          days.push(cur);
          entry = null;
          return;
        }
        if (!cur) return; // 文档大标题等前置内容不进时间轴
        if ((m = line.match(/^\*\s+(.+)$/))) {
          var raw = m[1];
          // 标题只认本条第一对 ** 及其后紧跟的冒号/破折号：历史条目两种写法并存
          // （`**标题**：正文` 与 `**标题**——正文`）。正则必须限定在第一对 ** 内且不跨越 **，
          // 否则会一路吃到正文里某个 `**重点**：`，把整段正文当成卡片标题。
          var tm = raw.match(/^\*\*([^*]+)\*\*(?:[:：]|——)\s*/);
          var eTitle = tm ? tm[1] : '';
          if (tm) raw = raw.slice(tm[0].length);
          entry = { title: eTitle, body: raw };
          cur.entries.push(entry);
          return;
        }
        if (entry && line.trim() && line.charAt(0) !== '#') entry.body += '\n' + line;
      });
      var html = '<div class="cl-timeline">';
      days.forEach(function (day) {
        html += '<section class="cl-day"><p class="cl-date">' + inline(day.date) + '</p>';
        day.entries.forEach(function (e) {
          var bodyHtml = inline(e.body).replace(/\n/g, '<br>');
          var long = e.body.length > 220;
          html += '<article class="cl-entry">' +
            (e.title ? '<p class="cl-entry-title">' + inline(e.title) + '</p>' : '') +
            '<div class="cl-entry-body' + (long ? ' cl-clamp' : '') + '">' + bodyHtml + '</div>' +
            (long ? '<button type="button" class="cl-toggle" data-cl-toggle>展开全部</button>' : '') +
            '</article>';
        });
        html += '</section>';
      });
      html += '</div>';
      return html;
    }

    // 时间轴折叠切换（委托，一次注册）
    document.addEventListener('click', function (e) {
      var btn = e.target && e.target.closest ? e.target.closest('[data-cl-toggle]') : null;
      if (!btn) return;
      var body = btn.parentElement.querySelector('.cl-entry-body');
      if (!body) return;
      var clamped = body.classList.toggle('cl-clamp');
      btn.textContent = clamped ? '展开全部' : '收起';
    });

    function escHtml(s) {
      return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }

    function closeDocViewer() {
      if (!docViewer || docViewer.hidden) return;
      docViewer.classList.remove('show');
      setTimeout(function () { if (!docViewer.classList.contains('show')) docViewer.hidden = true; }, 260);
    }

    var docViewerClose = document.getElementById('docViewerClose');
    if (docViewerClose) docViewerClose.addEventListener('click', closeDocViewer);
    document.addEventListener('keydown', function (e) {
      // 文档阅读层 Esc 关闭（修：原条件里的 lightbox 自移除相册起就是 null，在这里解引用会让 Esc 静默报错）
      if (e.key === 'Escape' && docViewer && !docViewer.hidden) closeDocViewer();
    });

    // 文档页竞态守卫（2026-10-01）：docsGrid 是模块级变量，pjax 离页再回页后 initDocsPage 重跑、
    // 它被重新指向新 DOM；旧页在途的 fetch 落定时照常 append 进新容器（不清空），慢网下快速往返
    // 文档卡翻倍。按进页时锁定的容器引用判 isConnected，脱离文档即放弃（随笔页 notesFeed 同病同修）。
    function initDocsPage() {
      docsGrid = document.getElementById('docsGrid');
      docsEmpty = document.getElementById('docsEmpty');
      if (!docsGrid) return;
      var grid = docsGrid, emptyEl = docsEmpty; // 锁定本轮页面实例，防模块级变量被 pjax 重指
      initSiteDataCard(); // 站点数据卡（2026-09-10）：与文档清单互不影响，pjax 进页天然重入
      fetch('/docs/docs.json', { credentials: 'same-origin' })
        .then(function (r) { return r.ok ? r.json() : Promise.reject(new Error('http ' + r.status)); })
        .then(function (list) {
          if (!grid.isConnected) return; // fetch 期间 pjax 切走了：放弃，防双渲染
          if (!Array.isArray(list) || !list.length) {
            if (emptyEl) emptyEl.hidden = false;
            return;
          }
          list.forEach(function (d) {
            var card = document.createElement('button');
            card.className = 'doc-card';
            card.type = 'button';
            var t = document.createElement('p');
            t.className = 'doc-card-title';
            t.textContent = d.title || d.file;
            card.appendChild(t);
            if (d.desc) {
              var desc = document.createElement('p');
              desc.className = 'doc-card-desc';
              desc.textContent = d.desc;
              card.appendChild(desc);
            }
            if (d.date) {
              var meta = document.createElement('p');
              meta.className = 'doc-card-meta';
              meta.textContent = d.date;
              card.appendChild(meta);
            }
            card.addEventListener('click', function () { openDoc(d.title || d.file, d.file); });
            grid.appendChild(card);
          });
          hidePageSkel('docsSkel'); // 清单已渲染：撤掉静态骨架
        })
        .catch(function () {
          if (!grid.isConnected) return; // 同上竞态守卫：错误文案别写进新页实例
          hidePageSkel('docsSkel');
          if (emptyEl) {
            emptyEl.textContent = '文档清单加载失败（docs/docs.json）。';
            emptyEl.hidden = false;
          }
        });
    }

    // =========================
    // 首页内容区（2026-09-11）：hero 左列「门面」层（2026-11-26 从 hero 之外并入 .hero-section，
    // 为的是让左列高度追上右侧资料卡+统计卡，消掉下方一大片空白）。最新随笔走 /api/notes → notes/notes.json 回落
    // （与随笔页 initNotesPage 同一条数据链），站点数据行走 /api/summary（与关于页 initSiteDataCard 同源，
    // 失败整行保持隐藏——同「失败整卡隐藏」口径）。摘要是纯文本（noteStripMd 剥 md，textContent 装配防注入），
    // 点击经 /notes/#日期 走 pjax，随笔页 onHash（notesHandleHash）负责打开详情。
    // 按当前 DOM 重查重绑（pjax 换页可重入）；离页 homeLowerAbort() 摘掉未完成的 fetch。
    // =========================
    var homeLowerCtl = null;   // 当前内容区的 AbortController（pjax 离页 / 重复进入时 abort 上一轮）
    var homeNotesListEl = null;
    var homeNotesEmptyEl = null;

    // =========================
    // 首页 banner 图片轮播（2026-11-25 A 版，参考 Mizuki 首页横幅；替代原大时钟的位置）
    // 形态：4 层绝对铺满交叉淡入（新层叠旧层，opacity 0→1 / 1500ms）+ 每层 Ken Burns
    // （transform scale 1.03→1.13 / 7500ms），停留 6s 切下一张。
    // 图池按主题切换（denia/aemeath 角色素材横图、普通主题 images/ 静态图）；
    // 只用 opacity/transform（合成器铁律）；开场封面期间推迟起跑、后台标签页暂停、减少动效不轮播。
    // =========================
    var HB_INTERVAL = 6000;
    var HB_FADE = 1600; // CSS transition 1500ms + 100ms 余量：旧层等新层完全盖住再摘
    // 普通主题（非 denia/aemeath）的 banner 图源，两条路任选（2026-11-26）：
    // ① 直接设置：改下面 HB_POOLS.default 数组（写站内路径，2~4 张最佳）；
    // ② 用相册：后台「图片」页新建相册，名字与 HB_ALBUM_BANNER 完全一致，把要轮播的图拖进去——
    //    相册里 ≥2 张就整池用相册（取前 4 张，按后台列表顺序），不用改代码；
    //    相册不存在/不足 2 张/接口失败 → 回落 ① 的静态列表。角色主题（denia/aemeath）不走相册，仍用各自池。
    var HB_ALBUM_BANNER = '首页轮播';

    var HB_POOLS = {
      // 2026-11-26 换掉低码率图：aemeath 池去掉 41KB 的 sea-of-stars 与 49KB/MP 的 roadtrip（渐变天空上
      // webp 块效应明显，满屏放大后像糊了一层），只留 ≥1800 宽、≥270KB 的三张；
      // denia 池换成四张官方高分图（1920~2560 宽、382~721KB）；default 池把 2388 宽的 8.jpeg 提到首位。
      denia: [
        '/denia/official/denia-official-14-banner.webp',
        '/denia/official/denia-official-11-ver-0514.webp',
        '/denia/official/denia-official-09-ver-0427.webp',
        '/denia/official/denia-official-06-convene-still.webp'
      ],
      aemeath: [
        '/aemeath/official/aemeath-official-01-splash.webp',
        '/aemeath/fanart/aemeath-fanart-12-little-miracle.webp',
        '/aemeath/fanart/aemeath-fanart-04-spring-song.webp'
      ],
      // 普通主题兜底池（没配「首页轮播」相册时用）：直接改这里就等于直接设置
      default: [
        '/images/8.jpeg',
        '/images/9.webp',
        '/images/5.webp',
        '/images/3.webp'
      ]
        };
    var hbLayers = [];
    var hbIndex = 0;
    var hbZ = 0;
    var hbTimer = null;
    var hbWaitTimer = null;
    var hbPoolKey = '';
    var hbVisibleBound = false;

    function hbPoolKeyOf(accent) { return HB_POOLS[accent] ? accent : 'default'; }

    // 相册池：只在普通主题用；同会话只成功请求一次，失败下次再试
    var hbAlbumPool = null;      // 相册取到的图 url 数组（null=没有/失败）
    var hbAlbumLoading = false;
    var hbAlbumTried = false;

    function hbAlbumLoad(after) {
      if (!HB_ALBUM_BANNER || hbAlbumTried) { after(hbAlbumPool); return; }
      if (hbAlbumLoading) return;
      hbAlbumLoading = true;
      fetch('/api/playlist', { credentials: 'same-origin' })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (d) {
          var imgs = (d && d.ok && Array.isArray(d.images)) ? d.images : [];
          var hit = [];
          imgs.forEach(function (im) {
            if (!im || !im.url || hit.length >= 4) return;
            if (String(im.album || '').trim() === HB_ALBUM_BANNER) hit.push(im.url);
          });
          hbAlbumPool = hit.length >= 2 ? hit : null;
          hbAlbumTried = true;
        })
        .catch(function () { hbAlbumPool = null; }) // 网络失败不锁死，下次进首页再试
        .then(function () {
          hbAlbumLoading = false;
          after(hbAlbumPool);
        });
    }

    // 普通主题下：先用静态兜底池立即上屏，相册池取到后无缝换池（不空场）
    function hbEnsureAlbumPool() {
      hbAlbumLoad(function (pool) {
        if (!pool || hbPoolKey !== 'default') return;      // 期间切了角色主题
        if (!document.getElementById('hbStage')) return;    // 期间 pjax 离开
        if (hbLayers[0] && String(hbLayers[0].querySelector('img').src).indexOf(pool[0]) !== -1) return; // 已是相册池
        hbMount(pool);
      });
    }

    function hbMount(list) {
      var stage = document.getElementById('hbStage');
      if (!stage) { hbLayers = []; return; }
      stage.textContent = '';
      hbLayers = [];
      hbZ = 0;
      list.forEach(function (src, i) {
        var layer = document.createElement('div');
        layer.className = 'hb-layer';
        var img = document.createElement('img');
        img.alt = '';
        img.decoding = 'async';
        if (i === 0) { img.loading = 'eager'; img.fetchPriority = 'high'; } // 首图高优先，其余懒加载
        else { img.loading = 'lazy'; }
        img.src = src;
        layer.appendChild(img);
        stage.appendChild(layer);
        hbLayers.push(layer);
      });
      hbIndex = 0;
      if (hbLayers.length) hbShow(0, true);
    }

    // 切换一张：instant=首帧直出；fast=手动点击（420ms，点下去要立刻有反应）；
    // 默认=自动轮播 1500ms 慢淡入。
    // 关键：新层在上淡入，旧层保持不透明直到新层完全盖住再「瞬间隐藏」——
    // 旧层若同时淡出会出现两层半透明叠在一起（发灰、连点时整体变暗）。
    function hbShow(i, instant, fast) {
      var next = hbLayers[i];
      if (!next) return;
      var prev = hbLayers[hbIndex];
      if (!instant && next === prev) return;
      var fadeMs = (instant || hbPrefersReduced()) ? 0 : (fast ? 320 : 1500);

      // 1) 复位成「无过渡的不可见态」：连点或绕回同一层时也能从 0 重新淡入
      next.style.transition = 'none';
      next.classList.remove('is-on');
      next.style.opacity = '0';
      next.style.zIndex = '1';
      void next.offsetWidth;

      // 2) 重启动 Ken Burns（先无动画归零到 1.03，再交回 CSS 从 1.03 推近）
      var img = next.querySelector('img');
      if (img) {
        img.style.animation = 'none';
        void img.offsetWidth;
        img.style.animation = '';
      }

      // 3) 启用过渡并显现
      if (fadeMs) next.style.transition = 'opacity ' + fadeMs + 'ms ease-out';
      next.classList.add('is-on');
      next.style.opacity = '1';

      if (prev && prev !== next) {
        clearTimeout(prev.__hbFade);
        prev.style.zIndex = '0';
        prev.__hbFade = setTimeout(function () { hbHide(prev); }, fadeMs + 40);
      }
      hbSweep(next, prev);
      hbIndex = i;
    }

    // 瞬间隐藏一层（不做 opacity 淡出：被新层完全盖住时不可见，也不用承担双层半透明的代价）
    function hbHide(layer) {
      if (!layer) return;
      layer.style.transition = 'none';
      layer.style.opacity = '0';
      layer.style.zIndex = '0'; // 层级也归零：残留 z=1 会让「谁是当前层」的判断和叠放顺序打结
      layer.classList.remove('is-on');
      var im = layer.querySelector('img');
      if (im) im.style.animation = 'none';
    }

    function hbPrefersReduced() {
      return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    }

    // 清扫上一轮没来得及隐藏的旧层（定时器被后台节流拖后时也不会有两层同时可见）
    function hbSweep(keepA, keepB) {
      hbLayers.forEach(function (l) {
        if (l === keepA || l === keepB) return;
        hbHide(l);
      });
    }

    function hbNext() {
      if (hbLayers.length < 2) return;
      hbShow((hbIndex + 1) % hbLayers.length);
    }

    // 手动切下一张（点击 banner / 回车空格，2026-11-26）：点了就重置自动轮播计时，
    // 否则刚点完 6s 内又会被自动切走
    function hbManualNext() {
      if (hbLayers.length < 2) return;
      hbShow((hbIndex + 1) % hbLayers.length, false, true);
      hbPause();
      if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      if (document.documentElement.classList.contains('intro-pending')) return;
      hbTimer = setInterval(hbNext, HB_INTERVAL);
    }

    var hbDownX = 0, hbDownY = 0, hbDownValid = false;
    function hbOnDown(e) {
      hbDownX = e.clientX || 0;
      hbDownY = e.clientY || 0;
      hbDownValid = true;
    }

    function hbOnClick(e) {
      if (e.target && e.target.closest && e.target.closest('a, button')) return; // 保底：将来图上有交互元素时不误切
      // 按下到抬起位移超过 12px 视为滑动页面（手机划一下），不切图；键盘触发的 click（detail=0）跳过该判定
      if (e.detail !== 0 && hbDownValid && (Math.abs((e.clientX || 0) - hbDownX) > 12 || Math.abs((e.clientY || 0) - hbDownY) > 12)) return;
      hbManualNext();
    }

    function hbOnKey(e) {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
        e.preventDefault();
        hbManualNext();
      }
    }

    function hbPause() {
      if (hbTimer) { clearInterval(hbTimer); hbTimer = null; }
    }

    function hbVisibility() {
      if (document.hidden) { hbPause(); return; }
      if (hbTimer || hbLayers.length < 2) return;
      if (document.documentElement.classList.contains('intro-pending')) return;
      if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      hbTimer = setInterval(hbNext, HB_INTERVAL);
    }

    function hbStart() {
      hbStop();
      hbPoolKey = hbPoolKeyOf(document.documentElement.getAttribute('data-accent') || 'terracotta');
      hbMount(HB_POOLS[hbPoolKey]);
      if (hbPoolKey === 'default') hbEnsureAlbumPool();
      // 点击/键盘手动切下一张：先绑再判 reduced——减少动效下不自动轮播，但手动仍可切
      var banner = document.getElementById('homeBanner');
      if (banner) {
        banner.addEventListener('pointerdown', hbOnDown);
        banner.addEventListener('click', hbOnClick);
        banner.addEventListener('keydown', hbOnKey);
      }
      if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return; // 减少动效：只留首图
      var boot = function () {
        if (!document.getElementById('hbStage')) return; // 已 pjax 离开
        hbTimer = setInterval(hbNext, HB_INTERVAL);
      };
      // 开场封面期间不起跑：图照常下载，Ken Burns 等揭幕后从 1.03 开始（与 fx-meteors 同款门控）
      if (document.documentElement.classList.contains('intro-pending')) {
        hbWaitTimer = setInterval(function () {
          if (!document.documentElement.classList.contains('intro-pending')) {
            clearInterval(hbWaitTimer); hbWaitTimer = null; boot();
          }
        }, 100);
      } else {
        boot();
      }
      if (!hbVisibleBound) {
        hbVisibleBound = true;
        document.addEventListener('visibilitychange', hbVisibility);
      }
    }

    function hbStop() {
      hbPause();
      var banner = document.getElementById('homeBanner');
      if (banner) {
        banner.removeEventListener('pointerdown', hbOnDown);
        banner.removeEventListener('click', hbOnClick);
        banner.removeEventListener('keydown', hbOnKey);
      }
      if (hbWaitTimer) { clearInterval(hbWaitTimer); hbWaitTimer = null; }
      if (hbVisibleBound) { document.removeEventListener('visibilitychange', hbVisibility); hbVisibleBound = false; }
      hbLayers.forEach(function (l) { clearTimeout(l.__hbFade); }); // 层节点随 <main> 被 pjax 摘除，这里只清引用
      hbLayers = [];
      hbIndex = 0;
      hbZ = 0;
    }

    // 主题切换：图池跟着换（applyAccent 钩子调用；不在首页时静默）
    function hbSyncTheme(accent) {
      if (!document.getElementById('hbStage')) return;
      var key = hbPoolKeyOf(accent || document.documentElement.getAttribute('data-accent'));
      if (key === hbPoolKey) return;
      hbPoolKey = key;
      hbMount(HB_POOLS[key]);
      if (key === 'default') hbEnsureAlbumPool();
    }
    window.__homeBannerSync = hbSyncTheme;

    // 首页个人资料卡（2026-11-26）：昵称/头像取自后台超管（/api/settings 的 siteAdmin），
    // 签名用「主页寄语」第一条；任一项缺失就保持 markup 里的默认值
    function startHomeProfile() {
      var card = document.querySelector('.home-profile-card');
      if (!card) return;
      var img = card.querySelector('.profile-card-img');
      var nameEl = card.querySelector('.pc-name');
      var bioEl = card.querySelector('.pc-bio');
      fetch('/api/settings?t=' + Date.now(), { credentials: 'same-origin' })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (d) {
          if (!d || !d.ok) return;
          var pf = d.profile || {};
          var admin = d.siteAdmin || {};
          // 昵称：后台资料卡优先 → 超管用户名 → markup 默认
          if (nameEl && (pf.name || admin.name)) nameEl.textContent = pf.name || admin.name;
          // 头像：站长形象（超管在「我的」页换头像时同步）
          if (admin.avatar && img) {
            img.style.backgroundImage = 'url("' + admin.avatar + '")';
            img.style.backgroundPosition = 'center';
          }
          // 签名：后台填写优先 → 主页寄语第一条
          var bio = pf.bio || ((d.quotes && d.quotes.length) ? String(d.quotes[0] || '') : '');
          if (bio && bioEl) bioEl.textContent = bio;
          // 额外链接：填了才显示（GitHub 固定引用项目地址）
          var bili = card.querySelector('[data-pc="bili"]');
          if (bili && pf.bili) { bili.href = pf.bili; bili.classList.add('show'); }
          var link = card.querySelector('[data-pc="link"]');
          if (link && pf.linkUrl) {
            link.href = pf.linkUrl;
            if (pf.linkLabel) { link.title = pf.linkLabel; link.setAttribute('aria-label', pf.linkLabel); }
            link.classList.add('show');
          }
        })
        .catch(function () {});
    }

    // 首页公告条（2026-11-26）：后台「外观 → 站点公告」发布一条；关闭状态按公告文本记 localStorage
    // （换了新公告会重新出现）。公告为空 / 接口失败 → 保持隐藏，不占位。
    function startHomeAnnounce() {
      var box = document.getElementById('homeAnnounce');
      var textEl = document.getElementById('homeAnnounceText');
      var btn = document.getElementById('homeAnnounceClose');
      if (!box || !textEl) return;
      fetch('/api/settings?t=' + Date.now(), { credentials: 'same-origin' })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (d) {
          var text = d && d.announce ? String(d.announce).trim() : '';
          if (!text) return;
          var seen = '';
          try { seen = localStorage.getItem('yhuoAnnounceSeen') || ''; } catch (e) {}
          if (seen === text) return; // 同一条公告已关闭过
          textEl.textContent = text;
          box.classList.add('show');
          if (btn) btn.addEventListener('click', function () {
            box.classList.remove('show');
            try { localStorage.setItem('yhuoAnnounceSeen', text); } catch (e) {}
          });
        })
        .catch(function () {});
    }

    function startHomeLower() {
      var notesList = document.getElementById('homeNotesList');
      var statsCard = document.getElementById('homeStatsCard');
      // 快捷入口磁贴 · 指针光斑（SpotlightCard 2026-11-02）：只写 CSS 变量，不改布局。
      Array.prototype.forEach.call(document.querySelectorAll('.home-entry'), function (card) {
        card.addEventListener('pointermove', function (e) {
          var r = card.getBoundingClientRect();
          card.style.setProperty('--he-mx', (e.clientX - r.left) + 'px');
          card.style.setProperty('--he-my', (e.clientY - r.top) + 'px');
          card.classList.add('lit');
        });
        card.addEventListener('pointerleave', function () { card.classList.remove('lit'); });
      });
      homeLowerAbort(); // 防重入：先摘上一轮（同 startHomeWeather 按当前 DOM 重查的约定）
      if (!notesList && !statsCard) return;
      var ctl = new AbortController();
      homeLowerCtl = ctl;
      var signal = ctl.signal;

      if (notesList) {
        homeNotesListEl = notesList;
        homeNotesEmptyEl = document.getElementById('homeNotesEmpty');
        var finishNotes = function (list) {
          if (!homeNotesListEl || signal.aborted) return; // fetch 期间 pjax 切走了：直接放弃
          homeNotesRender(list);
        };
        fetch('/api/notes', { credentials: 'same-origin', signal })
          .then(function (r) { return r.ok ? r.json() : Promise.reject(new Error('http ' + r.status)); })
          .then(function (d) {
            var dataList = (d && d.ok && Array.isArray(d.list)) ? d.list : null;
            if (dataList && dataList.length) return dataList;   // 后台录了数据
            return fetch('/notes/notes.json', { credentials: 'same-origin', signal }) // 空库 → 静态清单
              .then(function (r) { return r.ok ? r.json() : Promise.reject(new Error('http ' + r.status)); });
          })
          .then(finishNotes)
          .catch(function () {
            if (!homeNotesListEl || signal.aborted) return;
            homeNotesListEl.classList.remove('is-loading');
            if (homeNotesEmptyEl) homeNotesEmptyEl.hidden = false; // 两路都失败：提示行（不收卡，布局稳）
          });
      }

      if (statsCard) {
        fetch('/api/summary', { credentials: 'same-origin', signal })
          .then(function (r) { return r.ok ? r.json() : Promise.reject(new Error('http ' + r.status)); })
          .then(function (d) {
            if (!statsCard || !statsCard.isConnected || signal.aborted) return;
            if (!d || !d.ok || !d.data) throw new Error('bad payload'); // 坑 2：伪 200 也要判
            var sd = d.data;
            var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            // 每个统计位 600ms ease-out 从 0 上滚（同关于页站点数据卡），减弱动态直接落终值
            Array.prototype.forEach.call(statsCard.querySelectorAll('[data-hs]'), function (b) {
              var target = Number(sd[b.getAttribute('data-hs')]);
              if (!isFinite(target)) target = 0;
              if (reduce || !window.requestAnimationFrame) { b.textContent = target.toLocaleString(); return; }
              var t0 = null;
              function step(ts) {
                if (t0 === null) t0 = ts;
                var p = Math.min(1, (ts - t0) / 600);
                b.textContent = Math.round(target * (1 - Math.pow(1 - p, 3))).toLocaleString();
                if (p < 1) window.requestAnimationFrame(step);
              }
              window.requestAnimationFrame(step);
            });
          })
          .catch(function () {
            if (statsCard && !signal.aborted) statsCard.classList.add('hs-hide'); // 接口挂了：整卡让位
          });
      }
    }

    function homeNotesRender(list) {
      var ul = homeNotesListEl;
      if (!ul) return;
      var items = (Array.isArray(list) ? list : []).filter(function (n) { return n && n.date && n.text; })
        .sort(function (a, b) { return String(a.date) < String(b.date) ? 1 : (String(a.date) > String(b.date) ? -1 : 0); })
        .slice(0, 3); // 只要最新三条，全量在随笔页
      ul.classList.remove('is-loading');
      if (!items.length) {
        if (homeNotesEmptyEl) homeNotesEmptyEl.hidden = false;
        return;
      }
      var frag = document.createDocumentFragment();
      items.forEach(function (n) {
        var li = document.createElement('li');
        var a = document.createElement('a');
        a.className = 'home-note-item';
        a.href = '/notes/#' + String(n.date); // pjax 换页后 notesHandleHash 打开该篇详情
        var d = document.createElement('span');
        d.className = 'hn-date';
        d.textContent = String(n.date).slice(5); // MM-DD，完整年份在随笔页
        a.appendChild(d);
        if (n.mood) {
          var m = document.createElement('span');
          m.className = 'note-mood'; // 复用随笔页天气/时段胶囊样式
          m.textContent = n.mood;
          a.appendChild(m);
        }
        var t = document.createElement('span');
        t.className = 'hn-text';
        t.textContent = noteStripMd(String(n.text)).replace(/\s+/g, ' '); // 纯文本单行省略
        a.appendChild(t);
        li.appendChild(a);
        frag.appendChild(li);
      });
      ul.textContent = ''; // 清掉骨架三根条
      ul.appendChild(frag);
    }

    function homeLowerAbort() {
      if (homeLowerCtl) {
        try { homeLowerCtl.abort(); } catch (e) {}
        homeLowerCtl = null;
      }
      homeNotesListEl = null;
      homeNotesEmptyEl = null;
    }

    // 健康灯（2026-10-08，关于页）：/api/health 四行服务状态（原 /status/ 独立页同源同口径：
    // 灰=未启用不算故障、备份偏旧=黄），60s 自刷随 pjax 生命周期（stopHealthPoll 在 docs destroy 清理）。
    var healthTimer = null;
    function healthSet(id, cls, text) {
      var dot = document.getElementById(id);
      if (dot) dot.className = 'dot ' + (cls || '');
      var t = document.getElementById(id + 't');
      if (t) { t.className = 'state hstate ' + (cls || ''); t.textContent = text; }
    }
    function healthBjToday() {
      var d = new Date(Date.now() + 8 * 3600 * 1000);
      return d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0') + '-' + String(d.getUTCDate()).padStart(2, '0');
    }
    function healthDaysAgo(dateStr) {
      var a = new Date(healthBjToday() + 'T00:00:00Z') - new Date(dateStr + 'T00:00:00Z');
      return Math.round(a / 86400000);
    }
    function healthCheck() {
      ['hDb', 'hKv', 'hMail', 'hBak'].forEach(function (id) { healthSet(id, '', '检查中…'); });
      fetch('/api/health', { credentials: 'same-origin', cache: 'no-store' })
        .then(function (r) { return r.json(); })
        .then(function (d) {
          if (d.db && d.dbReadable) healthSet('hDb', 'ok', d.tablesReady ? '正常' : '正常（待初始化）');
          else if (d.db) healthSet('hDb', 'bad', '异常');
          else healthSet('hDb', 'bad', '未绑定');
          if (d.media && d.mediaOk) healthSet('hKv', 'ok', '正常');
          else if (d.media) healthSet('hKv', 'bad', '异常');
          else healthSet('hKv', 'bad', '未绑定');
          if (d.mail) healthSet('hMail', 'ok', '已启用');
          else healthSet('hMail', '', '未启用');
          if (d.backupLastDate) {
            var n = healthDaysAgo(d.backupLastDate);
            if (n <= 1) healthSet('hBak', 'ok', d.backupLastDate);
            else if (n <= 3) healthSet('hBak', 'warn', d.backupLastDate + '\uff08' + n + ' \u5929\u524d\uff09');
            else healthSet('hBak', 'bad', d.backupLastDate + '\uff08' + n + ' \u5929\u524d\uff09');
          } else healthSet('hBak', '', '\u672a\u751f\u6210');
          var at = document.getElementById('healthCheckedAt');
          if (at) at.textContent = '\u68c0\u67e5\u4e8e ' + new Date().toLocaleTimeString('zh-CN', { hour12: false });
        })
        .catch(function () {
          ['hDb', 'hKv', 'hMail', 'hBak'].forEach(function (id) { healthSet(id, 'bad', '\u68c0\u6d4b\u5931\u8d25'); });
          var at = document.getElementById('healthCheckedAt');
          if (at) at.textContent = '\u7f51\u7edc\u5f02\u5e38\uff0c\u7a0d\u540e\u81ea\u52a8\u91cd\u8bd5';
        });
    }
    function startHealthPoll() {
      var wrap = document.getElementById('healthRows');
      if (!wrap) return;
      wrap.style.display = '';
      healthCheck();
      if (healthTimer) clearInterval(healthTimer);
      healthTimer = setInterval(healthCheck, 60000);
    }
    function stopHealthPoll() {
      if (healthTimer) { clearInterval(healthTimer); healthTimer = null; }
    }

    // 站点数据卡（2026-09-10，关于页）：/api/summary 公开聚合接口 → 8 个统计位 600ms 计数上滚。
    // 失败/ok:false（坑 2：伪 200 也要判）/payload 不对 → 整卡隐藏（class 切换，坑 14 不用 [hidden]）。
    function initSiteDataCard() {
      var card = document.getElementById('siteDataCard');
      startHealthPoll(); // 健康灯（2026-10-08）：数据卡在才拉，失败只藏 healthRows 不拖累统计位
      if (!card) return;
      // 隐藏规则走注入样式 + class（一次性；[hidden] 会被 Tailwind 基础层 display:none!important 永久压住，坑 14）
      if (!document.getElementById('sdHideStyle')) {
        var st = document.createElement('style');
        st.id = 'sdHideStyle';
        st.textContent = '#siteDataCard.sd-hide{display:none!important}';
        document.head.appendChild(st);
      }
      card.classList.remove('sd-hide');
      fetch('/api/summary', { credentials: 'same-origin' })
        .then(function (r) { return r.ok ? r.json() : Promise.reject(new Error('http ' + r.status)); })
        .then(function (d) {
          if (!d || !d.ok || !d.data) throw new Error('bad payload');
          var slots = card.querySelectorAll('[data-sd]');
          var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
          slots.forEach(function (el) {
            var target = Number(d.data[el.getAttribute('data-sd')]);
            if (!isFinite(target)) target = 0;
            if (reduce || !window.requestAnimationFrame) { // 减弱动态：直接显示终值
              el.textContent = target.toLocaleString();
              return;
            }
            var t0 = null;
            function step(ts) { // 600ms ease-out 上滚，从 0 数到目标值
              if (t0 === null) t0 = ts;
              var p = Math.min(1, (ts - t0) / 600);
              el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3))).toLocaleString();
              if (p < 1) window.requestAnimationFrame(step);
            }
            window.requestAnimationFrame(step);
          });
        })
        .catch(function () {
          card.classList.add('sd-hide'); // 接口挂了：数据卡整体让位，文档卡照常
        });
    }

    // =========================
    // 随笔页 /notes/（2026-09-07）：数据源链 = /api/notes（D1，后台「随笔」页维护）
    // → 失败或空库回落静态 notes/notes.json（手工维护，与 docs.json 同思路——静态托管没有目录列表）。
    // 按年份分组的时间线流，text 走 mdToHtml（先整体转义再解析，防注入）；
    // 单条锚点 id = 日期（/notes/#2026-09-07 可直达/分享）；条目尾部另有「生成分享图」小钮（见下方同名段）
    // =========================
    var notesFeed = null;   // 随笔页模块：initNotesPage 按当前 DOM 重查
    var notesEmpty = null;
    // 两态交互（2026-10-02，参考博客站同款）：列表=摘要卡（不再全文铺开），点击切详情态；
    // 详情 URL 为 /notes/#note-<id>（可分享/可后退，走既有 onHash 通道——popstate 同页 hash 分支
    // 与 pjax 落地都会调 notesHandleHash）；旧锚点 /notes/#日期 语义升级为「打开该日期第一篇详情」
    var notesDetailEl = null;      // 详情容器（notes/index.html main 内，免八页外壳同步）
    var notesCacheList = [];       // 本轮渲染排序后的清单（hash ↔ note 查找用）
    var noteOpenKey = null;        // 当前详情的键（'id:12' / 'date:2026-09-07'；null=列表态）

    // 随笔页竞态守卫（2026-10-01）：notesFeed 是模块级变量，pjax 离页再回页后 initNotesPage 重跑、
    // 它被重新指向新 DOM；旧页在途的 fetch 落定时照常 append 进新容器（不清空），慢网下快速往返
    // 随笔翻倍、article id 全重复（文档页 docsGrid 同病同修，见 initDocsPage）。
    // 按进页时锁定的容器引用判 isConnected，脱离文档即放弃；守卫通过时它与模块级 notesFeed 必然相等，
    // notesShow/renderNotes 照旧用模块级引用不动。
    function initNotesPage() {
      notesFeed = document.getElementById('notesFeed');
      notesEmpty = document.getElementById('notesEmpty');
      notesDetailEl = document.getElementById('notesDetail');
      noteOpenKey = null; // pjax 回页 main 已重建为列表态，模块状态归零
      if (!notesFeed) return;
      var feed = notesFeed; // 锁定本轮页面实例
      fetch('/api/notes', { credentials: 'same-origin' })
        .then(function (r) { return r.ok ? r.json() : Promise.reject(new Error('http ' + r.status)); })
        .then(function (d) {
          if (!feed.isConnected) return; // fetch 期间 pjax 切走了：放弃，防双渲染
          var list = (d && d.ok && Array.isArray(d.list)) ? d.list : null;
          if (list && list.length) { notesShow(list); return; }
          fetchStaticNotes(feed); // 空库（后台还没录数据）→ 静态清单
        })
        .catch(function () {
          if (!feed.isConnected) return; // 竞态守卫：容器已被换走就不再转静态回落
          fetchStaticNotes(feed); // 接口失败（离线/异常响应）→ 静态清单
        });
    }

    function fetchStaticNotes(feed) {
      if (!feed || !feed.isConnected) return;
      fetch('/notes/notes.json', { credentials: 'same-origin' })
        .then(function (r) { return r.ok ? r.json() : Promise.reject(new Error('http ' + r.status)); })
        .then(function (list) {
          if (!feed.isConnected) return; // 同上，pjax 竞态守卫
          notesShow(list);
        })
        .catch(function () {
          if (!feed.isConnected) return; // 写错误文案前确认容器还挂在本页实例上
          hidePageSkel('notesSkel'); // 两路全失败也是终态：骨架让位给错误提示
          if (notesEmpty) {
            notesEmpty.textContent = '随笔清单加载失败。';
            notesEmpty.hidden = false;
          }
        });
    }

    function notesShow(list) {
      hidePageSkel('notesSkel'); // 内容出口统一撤骨架（接口成功与静态回落都走这里）
      if (!Array.isArray(list) || !list.length) {
        if (notesEmpty) notesEmpty.hidden = false;
        return;
      }
      renderNotes(list);
      // 直达 /notes/#note-12 或旧锚点 /notes/#日期：内容渲染完再处理（原生锚点会扑空）
      if (location.hash) notesHandleHash(location.hash);
    }

    // 卡片标题：后台标题优先，没填回落正文剥 md 截 24 字，再回落日期（与后台列表同口径）
    function noteCardTitle(n) {
      return String(n.title || '').trim() || noteStripMd(n.text).slice(0, 24) || String(n.date);
    }
    // 摘要：后台 summary 优先，没填剥 md 截约 110 字
    function noteExcerpt(n) {
      var s = String(n.summary || '').trim();
      if (!s) {
        s = noteStripMd(n.text).replace(/\s+/g, ' ').trim();
        if (s.length > 110) s = s.slice(0, 110) + '…';
      }
      return s;
    }
    // 阅读时长：正文字符数 / 400 向上取整（纯前端估算，够个人站用）
    function noteReadMinutes(n) {
      var m = Math.ceil(noteStripMd(n.text).length / 400);
      return m < 1 ? '不足 1' : String(m);
    }
    function noteKey(n) { return n.id ? 'id:' + n.id : 'date:' + n.date; }
    function noteHash(n) { return n.id ? '#note-' + n.id : '#' + n.date; }
    function noteTagList(n) {
      return String(n.tags || '').split(',').map(function (s) { return s.trim(); }).filter(Boolean);
    }

    function renderNotes(list) {
      // 日期倒序 + 年份分组；清单顺序随意，这里统一排；同日多条时卡片 DOM id 顺延 -2/-3 防重复
      var items = list.filter(function (n) { return n && n.date && n.text; })
        .sort(function (a, b) { return String(a.date) < String(b.date) ? 1 : (String(a.date) > String(b.date) ? -1 : 0); });
      notesCacheList = items; // notesHandleHash 按 id/日期回查
      if (!items.length) { if (notesEmpty) notesEmpty.hidden = false; return; }
      // 年份计数（年份节点显示「2026 · N 篇」，2026-10-03 时间树改版）
      var yearCount = {};
      items.forEach(function (n) {
        var y = String(n.date).slice(0, 4);
        yearCount[y] = (yearCount[y] || 0) + 1;
      });
      var usedId = {};
      var curYear = '';
      // 时间树容器：左主轴（CSS ::before）+ 年份节点 + 每卡挂点，样式见 site.css「随笔页」段
      var tl = document.createElement('div');
      tl.className = 'notes-timeline';
      var frag = document.createDocumentFragment();
      items.forEach(function (n) {
        var year = String(n.date).slice(0, 4);
        if (year !== curYear) {
          curYear = year;
          var yh = document.createElement('h2');
          yh.className = 'notes-year';
          yh.textContent = year + ' · ' + yearCount[year] + ' 篇';
          frag.appendChild(yh);
        }
        var id = String(n.date), k = 2;
        while (usedId[id]) { id = n.date + '-' + k; k++; }
        usedId[id] = true;
        // 摘要卡：整卡可点进详情（正文全文只在详情态渲染）
        var art = document.createElement('article');
        art.className = 'note note-card';
        art.id = id;
        art.tabIndex = 0;
        art.setAttribute('role', 'button');
        art.setAttribute('aria-label', '阅读全文：' + noteCardTitle(n));
        var open = function () { openNoteDetail(n, { push: true }); };
        art.addEventListener('click', open);
        art.addEventListener('keydown', function (e) {
          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); }
        });
        // 3D「按角陷角」按压（2026-10-03，站长澄清要的是按一个角只陷那个角，非整卡下沉；
        // 同日站长反馈幅度太大，±5° 减半为 ±2.5°；又反馈动效手感不好——rAF 节流逐帧写+
        // 分程过渡（hover 120ms 跟手 / 离开 280ms 落定））：pointermove 只存最新事件，
        // requestAnimationFrame 每帧最多写一次 --press-rx/--press-ry，触屏不绑（滚动不歪卡）、
        // reduced-motion 不绑（hover 只剩瞬时压痕）
        if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
          var pressFrame = 0, pressX = 0, pressY = 0;
          art.addEventListener('pointermove', function (e) {
            if (e.pointerType !== 'mouse') return;
            // 只记最新事件，帧里统一写——高频 move 不再逐次触发样式写入
            pressX = e.clientX; pressY = e.clientY;
            if (!pressFrame) pressFrame = requestAnimationFrame(function () {
              pressFrame = 0;
              var r = art.getBoundingClientRect();
              var px = Math.max(-1, Math.min(1, (pressX - r.left - r.width / 2) / (r.width / 2)));
              var py = Math.max(-1, Math.min(1, (pressY - r.top - r.height / 2) / (r.height / 2)));
              // 光标侧向后仰进屏幕（符号经本地视觉核对：左上角悬停=左上角下陷）
              art.style.setProperty('--press-rx', (-py * 2.5).toFixed(2) + 'deg');
              art.style.setProperty('--press-ry', (px * 2.5).toFixed(2) + 'deg');
              // 压痕定位（观感优化 2026-10-03）：暗影跟光标走——px/py [-1,1] 映射成 0~100%
              art.style.setProperty('--press-x', ((px + 1) * 50).toFixed(1) + '%');
              art.style.setProperty('--press-y', ((py + 1) * 50).toFixed(1) + '%');
            });
          });
          art.addEventListener('pointerleave', function () {
            if (pressFrame) { cancelAnimationFrame(pressFrame); pressFrame = 0; }
            art.style.setProperty('--press-rx', '0deg');
            art.style.setProperty('--press-ry', '0deg');
            art.style.setProperty('--press-x', '50%');
            art.style.setProperty('--press-y', '50%');
          });
        }
        var ttl = document.createElement('h3');
        ttl.className = 'note-title';
        ttl.textContent = noteCardTitle(n);
        art.appendChild(ttl);
        var meta = document.createElement('div');
        meta.className = 'note-meta';
        var time = document.createElement('time');
        var dm = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(String(n.date));
        if (dm) {
          time.dateTime = n.date;
          time.textContent = dm[1] + ' 年 ' + parseInt(dm[2], 10) + ' 月 ' + parseInt(dm[3], 10) + ' 日';
        } else {
          time.textContent = n.date;
        }
        meta.appendChild(time);
        if (n.mood) {
          var mood = document.createElement('span');
          mood.className = 'note-mood';
          mood.textContent = n.mood;
          meta.appendChild(mood);
        }
        noteTagList(n).forEach(function (t) {
          var tag = document.createElement('span');
          tag.className = 'note-tag';
          tag.textContent = '#' + t;
          meta.appendChild(tag);
        });
        art.appendChild(meta);
        var ex = document.createElement('p');
        ex.className = 'note-excerpt';
        ex.textContent = noteExcerpt(n);
        art.appendChild(ex);
        frag.appendChild(art);
      });
      tl.appendChild(frag);
      notesFeed.appendChild(tl);
      // 阅读计数不再随列表渲染批量上报（2026-10-02 两态改版）：改为打开详情时对该篇计一次，
      // 「阅读数」从此等于真实打开次数（noteReportView 在 openNoteDetail 内）
    }

    // ---------- 详情态：同页切换（列表隐藏/详情显示），#note-<id> 可分享可后退 ----------
    function openNoteDetail(n, opts) {
      opts = opts || {};
      if (!notesDetailEl || !n || !n.text) return;
      var key = noteKey(n);
      if (noteOpenKey === key && !notesDetailEl.hidden) return; // 幂等（popstate 重复触发等）
      noteOpenKey = key;
      notesDetailEl.innerHTML = '';
      // 头部行：返回列表 + 元信息（完整日期 · 阅读 N · 约 X 分钟）
      var bar = document.createElement('div');
      bar.className = 'note-detail-bar';
      var back = document.createElement('button');
      back.type = 'button';
      back.className = 'note-detail-back';
      back.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg><span>返回列表</span>';
      back.addEventListener('click', function () { closeNoteDetail({ push: true }); });
      bar.appendChild(back);
      notesDetailEl.appendChild(bar);
      var dm = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(String(n.date));
      var metaText = dm
        ? dm[1] + ' 年 ' + parseInt(dm[2], 10) + ' 月 ' + parseInt(dm[3], 10) + ' 日'
        : String(n.date);
      metaText += ' · 阅读 ' + (n.views || 0) + ' · 约 ' + noteReadMinutes(n) + ' 分钟';
      if (n.mood) metaText += ' · ' + n.mood;
      var meta = document.createElement('p');
      meta.className = 'note-detail-meta';
      meta.textContent = metaText;
      notesDetailEl.appendChild(meta);
      var ttl = document.createElement('h1');
      ttl.className = 'note-detail-title';
      ttl.textContent = noteCardTitle(n);
      notesDetailEl.appendChild(ttl);
      var tags = noteTagList(n);
      if (tags.length) {
        var tagsEl = document.createElement('div');
        tagsEl.className = 'note-tags';
        tags.forEach(function (t) {
          var tag = document.createElement('span');
          tag.className = 'note-tag';
          tag.textContent = '#' + t;
          tagsEl.appendChild(tag);
        });
        notesDetailEl.appendChild(tagsEl);
      }
      var body = document.createElement('div');
      body.className = 'note-body note-detail-body';
      body.innerHTML = mdToHtml(String(n.text)); // mdToHtml 先整体转义再解析，防注入
      notesDetailEl.appendChild(body);
      // 尾部动作：生成分享图 / 复制链接（分享卡从列表卡挪进详情尾；坑 29：预览 iframe 不渲染）
      if (!noteInPreviewFrame()) {
        var foot = document.createElement('div');
        foot.className = 'note-foot';
        var shareBtn = document.createElement('button');
        shareBtn.type = 'button';
        shareBtn.className = 'note-share-btn';
        shareBtn.setAttribute('aria-label', '生成这张随笔的分享图');
        shareBtn.innerHTML = // 下载箭头图标，与 AI 历史对话「导出」同款
          '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
          '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/></svg>' +
          '<span>生成分享图</span>';
        shareBtn.addEventListener('click', function () { noteShareDownload(n, shareBtn); });
        foot.appendChild(shareBtn);
        var copyBtn = document.createElement('button');
        copyBtn.type = 'button';
        copyBtn.className = 'note-share-btn';
        copyBtn.setAttribute('aria-label', '复制这篇随笔的链接');
        copyBtn.textContent = '复制链接';
        copyBtn.addEventListener('click', function () {
          var done = function () {
            copyBtn.textContent = '已复制';
            setTimeout(function () { copyBtn.textContent = '复制链接'; }, 1400);
          };
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(location.href).then(done, function () {});
          } else {
            var ta = document.createElement('textarea');
            ta.value = location.href;
            document.body.appendChild(ta);
            ta.select();
            try { document.execCommand('copy'); done(); } catch (e) {}
            ta.remove();
          }
        });
        foot.appendChild(copyBtn);
        notesDetailEl.appendChild(foot);
      }
      notesFeed.hidden = true;
      notesDetailEl.hidden = false;
      window.scrollTo({ top: 0, behavior: 'instant' }); // 详情从顶部开始读（压过全局 smooth）
      if (opts.push) history.pushState(null, '', noteHash(n));
      // 阅读计数（2026-10-02 语义升级）：打开详情才算一次阅读（sessionStorage 去重；静态清单无 id 不上报）
      if (n.id) noteReportView(n.id);
    }

    function closeNoteDetail(opts) {
      opts = opts || {};
      if (!notesDetailEl || notesDetailEl.hidden) return;
      noteOpenKey = null;
      notesDetailEl.hidden = true;
      notesDetailEl.innerHTML = '';
      notesFeed.hidden = false;
      if (opts.push) history.pushState(null, '', location.pathname + location.search); // 回列表态 URL
    }

    function noteReportView(id) {
      var seenKey = 'yhuoNoteSeen';
      var seen = {};
      try { seen = JSON.parse(sessionStorage.getItem(seenKey) || '{}') || {}; } catch (e) { seen = {}; }
      if (seen[id]) return;
      seen[id] = 1;
      try { sessionStorage.setItem(seenKey, JSON.stringify(seen)); } catch (e2) {}
      fetch('/api/notes/view', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: id }),
        keepalive: true,
      }).catch(function () {});
    }

    // hash 统一入口（PAGE_MODULES.notes.onHash）：popstate 同页 hash / pjax 落地 / 冷加载全到这
    function notesHandleHash(h) {
      h = String(h || '');
      if (!h) { closeNoteDetail(); return; } // 后退到无 hash：回列表态
      var dec;
      try { dec = decodeURIComponent(h); } catch (e) { dec = h; }
      var m = /^#note-(\d+)$/i.exec(dec);
      if (m) {
        var byId = null;
        notesCacheList.forEach(function (n) { if (n.id && String(n.id) === m[1]) byId = n; });
        if (byId) openNoteDetail(byId); // 不 push：popstate 已在目标态
        else closeNoteDetail(); // 清单里没有这篇（如静态清单回落）：回列表态
        return;
      }
      // 旧锚点 #日期（全站搜索随笔组/首页最新随笔卡的既有链接）：打开该日期第一篇详情
      var date = dec.slice(1);
      var hit = null;
      notesCacheList.forEach(function (n) { if (!hit && String(n.date) === date) hit = n; });
      if (hit) { openNoteDetail(hit); return; }
      locateNote(h); // 未知锚点（含同日顺延 #日期-2 形态）：回落旧行为定位高亮卡片
    }

    // 定位单条随笔卡片并高亮（详情态打开失败时的兜底路径）
    function locateNote(h) {
      if (notesDetailEl && !notesDetailEl.hidden) return; // 详情开着时不滚列表
      var el = document.getElementById(String(h || '').slice(1));
      if (!el || !el.classList.contains('note')) return;
      el.scrollIntoView({ block: 'center', behavior: 'smooth' });
      el.classList.add('cmdk-flash');
      setTimeout(function () { el.classList.remove('cmdk-flash'); }, 1600);
    }

    // =========================
    // 随笔分享卡片（2026-09-09）：每条随笔一键 canvas 绘卡 → PNG 下载。
    // 固定暖白纸感风格（不随深浅主题）：底 #f8f7f4 + 顶部 #cc7442 径向光晕，对齐站点浅色主题观感；
    // DPR 2 倍绘制（900×1200 逻辑尺寸 → 1800×2400 物理像素）保证导出清晰；
    // 不做预览浮层，点按钮直接下载；toBlob 失败静默复原按钮（无动画，不涉 reduced-motion）。
    // =========================
    var NOTE_SHARE_FONT = "'DM Sans', 'PingFang SC', 'Microsoft YaHei', sans-serif"; // 系统回退即可，不加载网络字体

    // 坑 29 守卫：顶栏悬停预览的 iframe 是完整第二实例（window.self !== window.top），里面不渲染分享按钮
    function noteInPreviewFrame() {
      try { return window.self !== window.top; } catch (e) { return true; }
    }

    // 随笔正文剥 Markdown 成纯文本（思路对齐 functions/feed.xml.js 的 stripMarkdown，两处加强：
    // 保留换行作段落间隙——画卡排版需要段落结构；链接/图片去语法留文字，不做整体压平截断）。
    // 正则清单：![alt](url)→alt；[text](url)→text；行首列表符 -/+/*/1. 去除；--- 分隔线整行清空；
    // 残余标记字符 #>*_`~ 全删（_ 与 feed.xml.js 同口径全删，中文随笔几乎不会误伤）；行内连续空白压成单空格
    function noteStripMd(src) {
      var out = String(src || '').split(/\r?\n/).map(function (line) {
        return line
          .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1') // 图片：去语法留 alt
          .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')  // 链接：去语法留文字
          .replace(/^\s*(?:[-+*]|\d+\.)\s+/, '')    // 行首列表标记（正文内的 - 不动，日期 2026-09-07 安全）
          .replace(/^\s*-{3,}\s*$/, '')             // --- 分隔线整行清空
          .replace(/[#>*_`~]/g, '')                 // 残余标记字符（含 ** * ` > 等）
          .replace(/\s+/g, ' ')
          .trim();
      }).join('\n');
      while (out.charAt(0) === '\n') out = out.slice(1);  // 掐头去尾空行（中间空行保留作段间距）
      while (out.slice(-1) === '\n') out = out.slice(0, -1);
      return out;
    }

    // 中文逐字测宽折行：不依赖空格断词，逐字符累加测宽、超宽即换行（中英文一视同仁，分享卡场景足够）；
    // 单字符就超宽的极端情况也硬切进行，保证推进不死循环。空行保留为占位行（绘制时跳过但占一行高，
    // 天然形成段间距）。纯函数不碰 canvas——measure 由调用方注入（页面传 ctx.measureText 包一层，
    // node 单测传假测宽），返回 { lines: 行数组, overflow: 是否超出 maxLines }
    function noteWrapLines(text, measure, maxWidth, maxLines) {
      var out = [];
      var paras = String(text || '').replace(/\r\n?/g, '\n').split('\n');
      for (var p = 0; p < paras.length; p++) {
        var line = paras[p];
        if (!line) { out.push(''); continue; }
        var cur = '';
        for (var i = 0; i < line.length; i++) {
          var ch = line.charAt(i);
          if (cur && measure(cur + ch) > maxWidth) { out.push(cur); cur = ch; }
          else cur += ch;
        }
        out.push(cur);
      }
      while (out.length && out[out.length - 1] === '') out.pop(); // 首尾空行不计行数
      while (out.length && out[0] === '') out.shift();
      if (out.length <= maxLines) return { lines: out, overflow: false };
      return { lines: out.slice(0, maxLines), overflow: true };
    }

    // 超行数封顶：末行尾补「……」，加后超宽则从尾部逐字回删直到放得下（省略号本体始终保留）
    function noteClipEllipsis(line, measure, maxWidth) {
      var s = String(line || '') + '……';
      while (measure(s) > maxWidth && s.length > 2) s = s.slice(0, -3) + '……';
      return s;
    }

    // 逐字绘制拉开字距（每字后追加等宽间距，末字后不加）；返回总宽。
    // 不用 ctx.letterSpacing——各浏览器兼容不齐，手动绘制最稳
    function drawSpacedText(ctx, text, x, y, spacing) {
      var cx = x;
      for (var i = 0; i < text.length; i++) {
        var ch = text.charAt(i);
        ctx.fillText(ch, cx, y);
        cx += ctx.measureText(ch).width + spacing;
      }
      return cx - spacing - x;
    }

    // 圆角矩形路径（ctx.roundRect 较新，手绘保证旧浏览器同样出图）
    function noteRoundRectPath(ctx, x, y, w, h, r) {
      r = Math.min(r, w / 2, h / 2);
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
    }

    // 离屏绘卡：竖版 3:4（900×1200 逻辑），DPR 2 倍绘制。布局全部按逻辑坐标手排，
    // 正文区最多 14 行，底部恒留出分隔线 + 水印的位置，正文再长也不侵入
    function drawNoteShareCard(item) {
      var W = 900, H = 1200, DPR = 2;
      var canvas = document.createElement('canvas');
      canvas.width = W * DPR;
      canvas.height = H * DPR;
      var ctx = canvas.getContext('2d');
      if (!ctx) return null;
      ctx.scale(DPR, DPR);
      var INK = '#3f3a33', MUTED = '#8f8375', ACCENT = '#b0532b'; // 墨色/弱化/陶土色，固定不走主题变量
      var font = function (size, weight) { return (weight || 400) + ' ' + size + 'px ' + NOTE_SHARE_FONT; };

      // 底色 + 顶部径向光晕（对齐浅色主题观感）
      ctx.fillStyle = '#f8f7f4';
      ctx.fillRect(0, 0, W, H);
      var glow = ctx.createRadialGradient(W / 2, 30, 0, W / 2, 30, 500);
      glow.addColorStop(0, 'rgba(204, 116, 66, 0.30)');
      glow.addColorStop(1, 'rgba(204, 116, 66, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, W, 560);

      // 内卡：暖白纸上再垫一层更亮的卡面，四周留边 + 内边距充足
      var cx = 48, cy = 72, cw = W - 96, ch = H - 144, pad = 60;
      ctx.save();
      ctx.shadowColor = 'rgba(63, 47, 32, 0.10)';
      ctx.shadowBlur = 28;
      ctx.shadowOffsetY = 12;
      ctx.fillStyle = '#fffdf9';
      noteRoundRectPath(ctx, cx, cy, cw, ch, 26);
      ctx.fill();
      ctx.restore();
      ctx.strokeStyle = 'rgba(176, 83, 43, 0.14)';
      ctx.lineWidth = 1;
      noteRoundRectPath(ctx, cx, cy, cw, ch, 26);
      ctx.stroke();

      var tx = cx + pad;      // 内容左缘
      var tw = cw - pad * 2;  // 内容宽
      var measure = function (s) { return ctx.measureText(s).width; };
      ctx.textBaseline = 'alphabetic';
      var y = cy + 88;

      // 顶部小字「YHUO · 随笔」（字距拉开）
      ctx.fillStyle = ACCENT;
      ctx.font = font(15, 600);
      drawSpacedText(ctx, 'YHUO · 随笔', tx, y, 6);

      // 大号日期 + 天气/时段胶囊（mood 非空才画，与页面 .note-mood 同语义）
      y += 66;
      var date = String(item.date || '');
      ctx.fillStyle = INK;
      ctx.font = font(46, 700);
      ctx.fillText(date, tx, y);
      if (item.mood) {
        var moodTxt = String(item.mood);
        ctx.font = font(17, 500);
        var mx = tx + ctx.measureText(date).width + 26;
        var my = y - 30;
        ctx.fillStyle = 'rgba(176, 83, 43, 0.08)';
        noteRoundRectPath(ctx, mx, my, ctx.measureText(moodTxt).width + 30, 38, 19);
        ctx.fill();
        ctx.strokeStyle = 'rgba(176, 83, 43, 0.45)';
        noteRoundRectPath(ctx, mx, my, ctx.measureText(moodTxt).width + 30, 38, 19);
        ctx.stroke();
        ctx.fillStyle = ACCENT;
        ctx.fillText(moodTxt, mx + 15, y - 4);
      }

      // 正文：先剥 md 成纯文本，再逐字测宽折行；最多 14 行，超出末行加「……」
      var wrapped = noteWrapLines(noteStripMd(item.text), measure, tw, 14);
      var lines = wrapped.lines;
      if (wrapped.overflow) lines[13] = noteClipEllipsis(lines[13], measure, tw);
      y += 56;
      ctx.fillStyle = 'rgba(63, 58, 51, 0.92)';
      ctx.font = font(20, 400);
      for (var i = 0; i < lines.length; i++) {
        if (lines[i]) ctx.fillText(lines[i], tx, y); // 空行 = 段间距占位，跳过绘制
        y += 38;
      }

      // 底部：分隔线 + 水印 + 陶土色小圆点装饰
      var by = cy + ch - 118;
      ctx.strokeStyle = 'rgba(63, 47, 32, 0.14)';
      ctx.beginPath();
      ctx.moveTo(tx, by + 0.5);
      ctx.lineTo(tx + tw, by + 0.5);
      ctx.stroke();
      var wy = by + 52;
      ctx.fillStyle = ACCENT;
      ctx.beginPath();
      ctx.arc(tx + 5, wy - 6, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = MUTED;
      ctx.font = font(17, 500);
      drawSpacedText(ctx, 'yhuo.pages.dev · 190963.xyz', tx + 22, wy, 1);

      return canvas;
    }

    // 绘卡 → toBlob → a[download] 直接下载「随笔-日期.png」；任一步失败静默复原按钮。
    // 成功后按钮短暂变「已生成 ✓」，1.5 秒复原
    function noteShareDownload(item, btn) {
      if (btn.dataset.busy) return; // 连点防护：生成期间忽略再次点击
      btn.dataset.busy = '1';
      var label = btn.querySelector('span');
      var canvas = null;
      try {
        canvas = drawNoteShareCard(item);
      } catch (e) { canvas = null; }
      if (!canvas) { noteShareResetBtn(btn, label); return; }
      try {
        canvas.toBlob(function (blob) {
          if (!blob) { noteShareResetBtn(btn, label); return; } // toBlob 失败：静默复原
          var url = URL.createObjectURL(blob);
          var a = document.createElement('a');
          a.href = url;
          a.download = '随笔-' + String(item.date || '分享') + '.png';
          document.body.appendChild(a);
          a.click();
          a.remove();
          setTimeout(function () { URL.revokeObjectURL(url); }, 4000); // 等下载起跑再回收
          btn.classList.add('is-done');
          if (label) label.textContent = '已生成 ✓';
          setTimeout(function () { noteShareResetBtn(btn, label); }, 1500);
        }, 'image/png');
      } catch (e) { noteShareResetBtn(btn, label); }
    }

    function noteShareResetBtn(btn, label) {
      delete btn.dataset.busy;
      btn.classList.remove('is-done');
      if (label) label.textContent = '生成分享图';
    }

    // =========================
    // AI 界面：对话实装（后端 /api/ai/* 代理转发，服务商 Key 只存在后台数据库）
    // 流式回复：后端把上游 SSE 归一化成 data: {"delta":"..."} / [DONE]，前端按行解析；
    // 多轮历史只存在内存里，关闭界面或点"新对话"即清空
    // =========================
    var aiView = null;       // AI 页模块：initAiPage 按当前 DOM 重查（pjax 换页后重建）
    var aiBtn = document.getElementById('aiBtn'); // 顶栏入口（外壳，常驻）
    var aiForm = null;
    var aiInput = null;
    var aiMessages = null;
    var aiHistory = [];      // 本次对话 {role, content} 列表
    var aiConvId = 0;        // 当前对话的服务端 id（0=尚未落库的新对话）
    var aiConvs = [];        // 左侧历史栏数据 [{id,title,updated_at,msgs}]
    var aiConfig = null;     // {enabled, models:[{name,model}], model(默认档案名)}，来自 /api/ai/config
    var aiCurrentModel = null; // 当前选中的档案名
    var aiIsAdmin = false;     // 当前身份是否管理员（模型菜单「管理模型」入口仅管理员可见，/api/user/me 判定）
    var aiModelHi = null;      // 模型菜单光斑定位（aiSyncModelSwitcher 渲染时赋值，打开菜单时复位用）
    var aiModelSelIdx = 0;     // 模型菜单当前选中行下标（渲染时算好，打开菜单时光斑落在选中行）
    var aiAttach = [];         // 待发送附件 [{name, size, kind:'image'|'text', data}]
    var aiBusy = false;
    var aiAbort = null;

    // ---------- AI 思考强度：纯前端选项，发送时于 POST body 附带 effort 字段 ----------
    // （服务端 chat.js 白名单校验后仅 OpenAI 兼容协议附 reasoning_effort，Anthropic 协议忽略；
    //   空 key = 跟随服务商默认、不发送该字段，避免不支持该参数的模型报错。历史对话不回放强度）
    var AI_EFFORTS = [
      { key: '', name: '默认', icon: '', note: '跟随服务商默认' },
      { key: 'low', name: '低', icon: '', note: '快速回答' },
      { key: 'medium', name: '中', icon: '', note: '均衡' },
      { key: 'high', name: '高', icon: '', note: '深度思考，更慢更耗 token' }
    ];
    var AI_EFFORT_LS = 'yhuoAiEffort'; // 只存强度 key，跨刷新保持
    var aiEffort = '';
    // 坑 29：顶栏悬停预览 iframe 是第二个完整站点、同源共享 localStorage——强度的读写在里面一律跳过，
    // 避免预览帧悄悄改写（或带走）主页面选的强度
    function aiInPreviewFrame() {
      try { return window.self !== window.top; } catch (e) { return true; }
    }
    function aiEffortCur() {
      return AI_EFFORTS.filter(function (p) { return p.key === aiEffort; })[0] || AI_EFFORTS[0];
    }
    function aiEffortLabelText() {
      var p = aiEffortCur();
      return (p.icon ? p.icon + ' ' : '') + p.name;
    }
    function aiEffortLoad() {
      if (aiInPreviewFrame()) return;
      try {
        var k = localStorage.getItem(AI_EFFORT_LS);
        if (k !== null && AI_EFFORTS.some(function (p) { return p.key === k; })) aiEffort = k;
      } catch (e) {}
    }
    aiEffortLoad();

    // ---------- 输入条 Prompt Bar 化（reactbits.dev Prompt Bar 原生复刻，2026-10-15） ----------
    // 站长指定「完整复刻」。复刻范围：发送键形变（↑⇄■：生成中点击=停止，补上了此前缺失的中断入口）/
    // @ 站内来源菜单（音乐/相册/随笔/留言板/课表——发送时抓数据作为上下文注入；「上传文件」沿用既有附件
    // 链路）/ / 指令菜单（选中插入，发送时展开为提示词模板）/ 思考强度滑杆面板（原列表菜单升级：拖动+键盘，
    // 拉到最右触发星光+面板光晕）/ 语音听写（SpeechRecognition 可用才显示）/ 文本框自动增高（≤5 行）/
    // 打字星火粒子（canvas）/ 点条身聚焦 / 键盘全通路（菜单 ↑↓+Enter/Tab/Esc，Enter 发送、Shift+Enter 换行）/
    // prefers-reduced-motion 全降级。原版常量对齐：形变 240ms + cubic-bezier(0.77,0,0.175,1)、挤压 0.12、
    // 倾斜 8°、滑杆边距 11px、星火 0.14s 间隔/上限 30 枚/能量 0.8s 衰减。配色接 --apple-* 主题变量。
    var PB_PLACEHOLDER = '给 AI 发消息…（@ 引用站内内容，/ 选用指令）';
    var PB_REDUCE = false;
    try { PB_REDUCE = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
    var PB_ARROW = [12, 4.5, 18.5, 11, 14.25, 11, 14.25, 19.5, 9.75, 19.5, 9.75, 11, 5.5, 11];
    var PB_SQUARE = [12, 6, 18, 6, 18, 12, 18, 18, 6, 18, 6, 12, 6, 6];
    var PB_LINE = 22, PB_MAX_ROWS = 5, PB_EDGE = 11, PB_SQUASH = 0.12, PB_TILT = 8, PB_MORPH_MS = 240;
    var pbRoot = null, pbInput = null, pbMenu = null, pbGlow = null, pbMenuFresh = false;
    var pbSparkCv = null, pbSparkCtx = null, pbSparkRO = null, pbSparks = null;
    var pbDims = { w: 0, h: 0 };
    var pbType = { energy: 0, strokes: 0 };
    var pbMenuKind = null, pbMenuList = [], pbRows = [], pbMenuIdx = 0;
    var pbPlusOpen = false, pbDismissed = false;
    var pbGlyphT = 0, pbGlyphRaf = 0, pbGlyphDir = 1;
    var pbEffortIdx = 0;
    var pbMicRec = null, pbMicOn = false, pbMicTimer = 0;

    // 行图标（内联 SVG；同原版 hugeicons 的 1.8 描边线性风格）
    var PB_ICONS = {
      file: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21.44 11.05 12.25 20.24a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/></svg>',
      music: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>',
      album: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg>',
      notes: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/></svg>',
      board: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>',
      schedule: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>'
    };

    // @ 来源：站内数据速引（attach=true 的走附件链路，其余发送时抓数据注入上下文）
    var PB_SOURCES = [
      { key: 'files', name: '上传文件', desc: '图片或文本附件', icon: 'file', attach: true },
      { key: 'music', name: '音乐', desc: '引用曲库歌单', icon: 'music' },
      { key: 'album', name: '相册', desc: '引用相册与图片数', icon: 'album' },
      { key: 'notes', name: '随笔', desc: '引用最近的随笔', icon: 'notes' },
      { key: 'board', name: '留言板', desc: '引用最近的留言', icon: 'board' },
      { key: 'schedule', name: '课表', desc: '引用我的课表（需登录）', icon: 'schedule' }
    ];
    // / 指令：选中即插入 token，发送时展开为提示词模板
    var PB_COMMANDS = [
      { key: 'summary', name: '/总结', desc: '总结上面的对话', expand: '请总结一下我们刚才聊的内容，抓重点。' },
      { key: 'outline', name: '/提要点', desc: '把内容整理成要点', expand: '请把下面的内容整理成条理清晰的要点列表：' },
      { key: 'polish', name: '/润色', desc: '润色下面这段话', expand: '请把下面这段话润色一遍（保持原意与语气）：' },
      { key: 'translate', name: '/翻译', desc: '翻译成英文', expand: '请把下面的内容翻译成地道的英文：' },
      { key: 'explain', name: '/解释', desc: '通俗解释一下', expand: '请用通俗易懂的语言解释下面这个概念：' }
    ];

    // 三次贝塞尔缓动求值（原版 EASE_IN_OUT = cubic-bezier(0.77, 0, 0.175, 1)）
    function pbEase(x1, y1, x2, y2) {
      function ca(a, b) { return 1 - 3 * b + 3 * a; }
      function cb(a, b) { return 3 * b - 6 * a; }
      function cc(a) { return 3 * a; }
      function calc(t, a, b) { return ((ca(a, b) * t + cb(a, b)) * t + cc(a)) * t; }
      function slope(t, a, b) { return 3 * ca(a, b) * t * t + 2 * cb(a, b) * t + cc(a); }
      return function (x) {
        if (x <= 0) return 0;
        if (x >= 1) return 1;
        var t = x;
        for (var i = 0; i < 8; i++) {
          var s = slope(t, x1, x2);
          if (Math.abs(s) < 1e-6) break;
          t -= (calc(t, x1, x2) - x) / s;
        }
        return calc(t, y1, y2);
      };
    }
    var PB_EASE = pbEase(0.77, 0, 0.175, 1);

    // 两个 7 点路径逐点插值（对齐原版 pathAt：M/L…Z）
    function pbPathAt(a, b, t) {
      var d = '';
      for (var i = 0; i < a.length; i += 2) {
        var x = a[i] + (b[i] - a[i]) * t;
        var y = a[i + 1] + (b[i + 1] - a[i + 1]) * t;
        d += (i ? 'L' : 'M') + x.toFixed(2) + ' ' + y.toFixed(2);
      }
      return d + 'Z';
    }

    // ---------- 发送键形变（↑⇄■；按压缩放由 CSS data-pressed 管） ----------
    function pbGlyphTo(busy) {
      var el = document.getElementById('aiSendGlyphPath');
      if (!el) return;
      if (PB_REDUCE || PB_MORPH_MS <= 0) { pbGlyphT = busy ? 1 : 0; el.setAttribute('d', pbPathAt(PB_ARROW, PB_SQUARE, pbGlyphT)); return; }
      var to = busy ? 1 : 0;
      if (Math.abs(pbGlyphT - to) < 0.001 && !pbGlyphRaf) { pbGlyphT = to; el.setAttribute('d', pbPathAt(PB_ARROW, PB_SQUARE, to)); return; }
      var from = pbGlyphT;
      pbGlyphDir = busy ? 1 : -1;
      if (pbGlyphRaf) cancelAnimationFrame(pbGlyphRaf);
      var svg = el.ownerSVGElement;
      var t0 = null;
      function frame(now) {
        if (t0 === null) t0 = now;
        var p = Math.min(1, (now - t0) / PB_MORPH_MS);
        pbGlyphT = from + (to - from) * PB_EASE(p);
        el.setAttribute('d', pbPathAt(PB_ARROW, PB_SQUARE, pbGlyphT));
        var goo = Math.sin(pbGlyphT * Math.PI);
        if (svg) {
          if (goo > 0.001) {
            var sx = 1 - PB_SQUASH * goo;
            svg.style.transform = 'rotate(' + (pbGlyphDir * PB_TILT * goo).toFixed(2) + 'deg) scale(' + sx.toFixed(4) + ',' + (1 / sx).toFixed(4) + ')';
          } else svg.style.transform = '';
        }
        if (p < 1) pbGlyphRaf = requestAnimationFrame(frame);
        else { pbGlyphRaf = 0; pbGlyphT = to; el.setAttribute('d', pbPathAt(PB_ARROW, PB_SQUARE, to)); if (svg) svg.style.transform = ''; }
      }
      pbGlyphRaf = requestAnimationFrame(frame);
    }

    // ---------- 发送键 armed 态（原来只有空输入置灰；busy 时保持可点=停止） ----------
    function pbCanSend() {
      var inp = pbInput || aiInput;
      return !!(inp && (inp.value.trim() || aiAttach.length));
    }
    function pbSyncSend() {
      var b = document.getElementById('aiSendBtn');
      if (!b) return;
      var armed = aiBusy || pbCanSend();
      b.disabled = !armed;
      if (armed) b.setAttribute('data-armed', ''); else b.removeAttribute('data-armed');
      if (aiBusy) b.setAttribute('data-busy', ''); else b.removeAttribute('data-busy');
      b.setAttribute('aria-label', aiBusy ? '停止生成' : '发送');
    }
    function pbSetBusy(b) {
      aiBusy = !!b;
      pbGlyphTo(aiBusy);
      pbSyncSend();
    }

    // ---------- 文本框自动增高（≤5 行） ----------
    function pbAutoGrow() {
      var t = pbInput;
      if (!t) return;
      t.style.height = '0px';
      var max = PB_LINE * PB_MAX_ROWS;
      var h = Math.min(t.scrollHeight, max);
      t.style.height = h + 'px';
      t.style.overflowY = t.scrollHeight > max ? 'auto' : 'hidden';
    }

    // ---------- @ 来源 / / 指令菜单 ----------
    // token 解析：行尾的 @xxx 或 /xxx（中文查询字符一并纳入）
    function pbToken() {
      if (pbDismissed || !pbInput) return null;
      var m = /(^|\s)([@/])([\w\u4e00-\u9fa5-]*)$/.exec(pbInput.value);
      if (!m) return null;
      return { kind: m[2] === '@' ? 'at' : 'slash', query: m[3].toLowerCase(), start: m.index + m[1].length };
    }
    function pbSyncMenu() {
      if (!pbMenu || !pbInput) return;
      var token = pbToken();
      var kind = pbPlusOpen ? 'at' : (token ? token.kind : null);
      if (!kind) { pbHideMenu(); return; }
      var query = pbPlusOpen ? '' : token.query;
      pbMenuKind = kind;
      if (kind === 'at') {
        pbMenuList = PB_SOURCES.filter(function (s) {
          return !query || s.name.toLowerCase().indexOf(query) >= 0 || s.key.indexOf(query) >= 0;
        });
      } else {
        pbMenuList = PB_COMMANDS.filter(function (c) {
          return !query || c.name.replace(/^\//, '').toLowerCase().indexOf(query) === 0 || c.key.indexOf(query) === 0;
        });
      }
      pbRenderMenu();
    }
    function pbShowMenu() {
      if (!pbMenu) return;
      if (pbMenu.hidden) { pbMenu.classList.remove('closing'); pbMenu.hidden = false; pbMenuFresh = true; }
      var fb = document.getElementById('aiFileBtn');
      if (fb) fb.setAttribute('aria-expanded', pbPlusOpen ? 'true' : 'false');
    }
    function pbHideMenu() {
      var fb = document.getElementById('aiFileBtn');
      if (fb) fb.setAttribute('aria-expanded', 'false');
      if (pbMenu && !pbMenu.hidden) aiCloseMenu(pbMenu);
    }
    function pbRenderMenu() {
      if (!pbMenu) return;
      // 保留 glow 元素只重建行：新插入的元素当帧设样式不会走过渡，glow 复用才能有「跟着高亮行滑动」的动画
      var glow = pbMenu.querySelector('.pb-menu-glow');
      if (!glow) {
        glow = document.createElement('span');
        glow.className = 'pb-menu-glow';
        pbMenu.appendChild(glow);
      }
      Array.prototype.slice.call(pbMenu.children).forEach(function (c) { if (c !== glow) pbMenu.removeChild(c); });
      pbGlow = glow;
      pbRows = [];
      if (!pbMenuList.length) {
        var none = document.createElement('div');
        none.className = 'pb-menu-none';
        none.textContent = '没有匹配的内容';
        pbMenu.appendChild(none);
      }
      pbMenuList.forEach(function (row, i) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'ai-model-item';
        b.setAttribute('role', 'option');
        b.setAttribute('aria-selected', i === pbMenuIdx ? 'true' : 'false');
        if (pbMenuKind === 'at') {
          var ic = document.createElement('span');
          ic.className = 'pb-row-ico';
          ic.innerHTML = PB_ICONS[row.icon] || '';
          b.appendChild(ic);
        } else {
          var sl = document.createElement('span');
          sl.className = 'pb-row-ico pb-row-slash';
          sl.textContent = '/';
          b.appendChild(sl);
        }
        var nm = document.createElement('span');
        nm.className = 'pb-row-name';
        nm.textContent = row.name;
        b.appendChild(nm);
        var ds = document.createElement('span');
        ds.className = 'pb-row-desc';
        ds.textContent = row.desc || '';
        b.appendChild(ds);
        b.addEventListener('mousedown', function (e) { e.preventDefault(); });
        b.addEventListener('pointerenter', function () { pbMenuIdx = i; pbRenderMenuHi(); });
        b.addEventListener('click', function () { pbPick(row); });
        pbMenu.appendChild(b);
        pbRows.push(b);
      });
      pbShowMenu();
      pbRenderMenuHi();
    }
    function pbRenderMenuHi() {
      if (!pbRows.length || !pbGlow) return;
      var cur = Math.min(pbMenuIdx, pbRows.length - 1);
      pbRows.forEach(function (r, i) { r.setAttribute('aria-selected', i === cur ? 'true' : 'false'); });
      var row = pbRows[cur];
      if (!row) { pbGlow.style.opacity = '0'; return; }
      var fresh = pbMenuFresh;
      pbMenuFresh = false;
      if (fresh) {
        pbGlow.style.transition = 'none';
        pbGlow.style.top = row.offsetTop + 'px';
        pbGlow.style.height = row.offsetHeight + 'px';
        pbGlow.style.opacity = '1';
        void pbGlow.offsetHeight; // 强制回流，让后续位移走过渡
        pbGlow.style.transition = '';
      } else {
        pbGlow.style.top = row.offsetTop + 'px';
        pbGlow.style.height = row.offsetHeight + 'px';
        pbGlow.style.opacity = '1';
      }
    }
    function pbPick(row) {
      if (!pbInput || !row) return;
      var token = pbToken();
      var head = token ? pbInput.value.slice(0, token.start) : pbInput.value;
      if (row.attach) {
        pbInput.value = head;
        pbPlusOpen = false;
        pbDismissed = false;
        pbHideMenu();
        pbAutoGrow();
        pbSyncSend();
        var fi = document.getElementById('aiFileInput');
        if (fi) fi.click();
        pbInput.focus();
        return;
      }
      pbInput.value = head + (pbMenuKind === 'at' ? '@' + row.name + ' ' : row.name + ' ');
      pbPlusOpen = false;
      pbDismissed = false;
      pbHideMenu();
      pbAutoGrow();
      pbSyncSend();
      pbInput.focus();
    }

    // ---------- 输入/键盘 ----------
    function pbOnInput() {
      pbDismissed = false;
      pbPlusOpen = false;
      pbMenuIdx = 0;
      pbType.energy = Math.min(1.6, pbType.energy + 0.22);
      pbType.strokes = Math.min(4, pbType.strokes + 1);
      pbAutoGrow();
      pbSyncSend();
      pbSyncMenu();
    }
    function pbOnKey(e) {
      if (pbMenu && !pbMenu.hidden && pbMenuList.length) {
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault();
          pbMenuIdx = (pbMenuIdx + (e.key === 'ArrowDown' ? 1 : pbMenuList.length - 1)) % pbMenuList.length;
          pbRenderMenuHi();
          return;
        }
        if ((e.key === 'Enter' && !e.shiftKey) || e.key === 'Tab') {
          e.preventDefault();
          pbPick(pbMenuList[Math.min(pbMenuIdx, pbMenuList.length - 1)]);
          return;
        }
      }
      if (e.key === 'Escape') {
        if (pbMenu && !pbMenu.hidden) { e.preventDefault(); pbPlusOpen = false; pbDismissed = true; pbHideMenu(); }
        return;
      }
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
        e.preventDefault();
        if (aiForm) {
          if (typeof aiForm.requestSubmit === 'function') aiForm.requestSubmit();
          else aiForm.dispatchEvent(new Event('submit', { cancelable: true }));
        }
      }
    }

    // ---------- 思考强度滑杆面板（原列表菜单升级） ----------
    function pbEffortIdxFromKey() {
      for (var i = 0; i < AI_EFFORTS.length; i++) { if (AI_EFFORTS[i].key === aiEffort) return i; }
      return 0;
    }
    function pbBuildEffortPanel() {
      var menu = document.getElementById('aiEffortMenu');
      if (!menu || menu._pbBuilt) return;
      menu._pbBuilt = true;
      menu.innerHTML =
        '<div class="pb-effort-head"><span class="pb-effort-cap">思考强度</span><span class="pb-effort-name" id="pbEffortName"></span>' +
        '<span class="pb-effort-help" title="强度越高，思考越久、回答越细">?</span></div>' +
        '<div class="pb-effort-ends"><span>更快</span><span>更聪明</span></div>' +
        '<div class="pb-effort-track" id="pbEffortTrack" role="slider" tabindex="0" aria-label="思考强度" aria-valuemin="0" aria-valuemax="' + (AI_EFFORTS.length - 1) + '" aria-valuenow="0"></div>' +
        '<div class="ai-model-foot"><div class="ai-effort-note">仅部分模型支持，只影响之后的回复；拉到最右触发星光</div></div>';
      var track = menu.querySelector('#pbEffortTrack');
      if (!track) return;
      var n = AI_EFFORTS.length;
      var fill = document.createElement('span');
      fill.className = 'pb-effort-fill';
      fill.id = 'pbEffortFill';
      track.appendChild(fill);
      for (var i = 0; i < n; i++) {
        var dot = document.createElement('i');
        dot.className = 'pb-effort-dot';
        dot.style.left = 'calc(' + PB_EDGE + 'px + (100% - ' + (PB_EDGE * 2) + 'px) * ' + (i / Math.max(1, n - 1)) + ')';
        track.appendChild(dot);
      }
      var thumb = document.createElement('span');
      thumb.className = 'pb-effort-thumb';
      thumb.id = 'pbEffortThumb';
      track.appendChild(thumb);
      function fromPointer(e) {
        var r = track.getBoundingClientRect();
        var k = (e.clientX - r.left - PB_EDGE) / Math.max(1, r.width - 2 * PB_EDGE);
        pbSetEffortIdx(Math.round(k * (n - 1)));
      }
      track.addEventListener('pointerdown', function (e) {
        if (e.button !== 0) return;
        try { track.setPointerCapture(e.pointerId); } catch (err) {}
        track.focus({ preventScroll: true });
        fromPointer(e);
      });
      track.addEventListener('pointermove', function (e) { if (e.buttons & 1) fromPointer(e); });
      track.addEventListener('keydown', function (e) {
        var step = (e.key === 'ArrowRight' || e.key === 'ArrowUp') ? 1 : (e.key === 'ArrowLeft' || e.key === 'ArrowDown') ? -1 : 0;
        if (step) { e.preventDefault(); pbSetEffortIdx(pbEffortIdx + step); }
        else if (e.key === 'Home') { e.preventDefault(); pbSetEffortIdx(0); }
        else if (e.key === 'End') { e.preventDefault(); pbSetEffortIdx(n - 1); }
        else if (e.key === 'Escape') { e.preventDefault(); aiCloseMenu(menu); if (pbInput) pbInput.focus(); }
      });
    }
    function pbSyncEffortPanel() {
      var label = document.getElementById('aiEffortLabel');
      if (label) label.textContent = aiEffortLabelText();
      var menu = document.getElementById('aiEffortMenu');
      if (!menu) return;
      pbBuildEffortPanel();
      var name = document.getElementById('pbEffortName');
      var track = document.getElementById('pbEffortTrack');
      var fill = document.getElementById('pbEffortFill');
      var thumb = document.getElementById('pbEffortThumb');
      if (!track || !fill || !thumb) return;
      var n = AI_EFFORTS.length, i = pbEffortIdx;
      var den = Math.max(1, n - 1);
      var step = 'calc(' + PB_EDGE + 'px + (100% - ' + (PB_EDGE * 2) + 'px) * ' + (i / den) + ')';
      if (name) name.textContent = AI_EFFORTS[i].name;
      fill.style.width = i === n - 1 ? '100%' : 'calc(' + step + ' + 9px)';
      thumb.style.left = step;
      track.setAttribute('aria-valuenow', String(i));
      track.setAttribute('aria-valuetext', AI_EFFORTS[i].name);
      if (i === n - 1) track.setAttribute('data-max', ''); else track.removeAttribute('data-max');
      var btn = document.getElementById('aiEffortBtn');
      if (btn) { if (i === n - 1) btn.setAttribute('data-max', ''); else btn.removeAttribute('data-max'); }
    }
    function pbSetEffortIdx(i) {
      var n = AI_EFFORTS.length;
      i = Math.max(0, Math.min(n - 1, i));
      if (i !== pbEffortIdx) {
        pbEffortIdx = i;
        aiEffort = AI_EFFORTS[i].key;
        try { if (!aiInPreviewFrame()) localStorage.setItem(AI_EFFORT_LS, aiEffort); } catch (e) {}
      }
      pbSyncEffortPanel();
      pbSyncSparkMax();
    }

    // ---------- 打字星火粒子（拉满档触发；算法对齐原版：0.14s 间隔/上限 30 枚/能量 0.8s 衰减） ----------
    function pbSparkColor() {
      try {
        var v = getComputedStyle(document.documentElement).getPropertyValue('--apple-primary').trim();
        return v || '#b39dff';
      } catch (e) { return '#b39dff'; }
    }
    function pbSizeSpark() {
      if (!pbSparkCv || !pbSparkCtx) return;
      var r = pbSparkCv.getBoundingClientRect();
      var dpr = Math.min(2, window.devicePixelRatio || 1);
      pbSparkCv.width = Math.round(r.width * dpr);
      pbSparkCv.height = Math.round(r.height * dpr);
      pbSparkCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      pbDims.w = r.width;
      pbDims.h = r.height;
    }
    function pbSpawn(obj, burst) {
      if (!pbDims.w || !pbDims.h || obj.parts.length >= 30) return;
      obj.parts.push({
        x: Math.random() * pbDims.w,
        y: burst ? pbDims.h * (0.2 + Math.random() * 0.8) : pbDims.h + 3,
        r: 0.9 + Math.random() * 1.1,
        vy: -(7 + Math.random() * 9),
        sway: (Math.random() - 0.5) * 10,
        phase: Math.random() * Math.PI * 2,
        life: burst ? Math.random() * 1.2 : 0,
        span: 2.4 + Math.random() * 2.4
      });
    }
    function pbSyncSparkMax() {
      var maxed = pbEffortIdx === AI_EFFORTS.length - 1;
      if (aiForm) { if (maxed) aiForm.setAttribute('data-max', ''); else aiForm.removeAttribute('data-max'); }
      var want = maxed && !PB_REDUCE && !!pbSparkCv && !!pbSparkCtx;
      if (want && !pbSparks) pbSparksStart();
      else if (!want && pbSparks) pbSparksStop();
    }
    function pbSparksStart() {
      if (!pbSparkCv || !pbSparkCtx) return;
      pbSizeSpark();
      if (!pbSparkRO && window.ResizeObserver) {
        pbSparkRO = new ResizeObserver(function () { if (pbSparks) pbSizeSpark(); });
        try { pbSparkRO.observe(pbSparkCv); } catch (e) {}
      }
      var color = pbSparkColor();
      var ctx = pbSparkCtx;
      var obj = { raf: 0, parts: [], last: performance.now(), due: 0, speed: 1, pulse: 0 };
      pbSparks = obj;
      for (var i = 0; i < 26; i++) pbSpawn(obj, true);
      function tick(now) {
        if (pbSparks !== obj) return;
        var dt = Math.min(0.05, (now - obj.last) / 1000);
        obj.last = now;
        pbType.energy *= Math.exp(-dt / 0.8);
        obj.pulse *= Math.exp(-dt / 0.16);
        if (pbType.strokes > 0) { pbType.strokes = 0; obj.pulse = 1; }
        var energy = pbType.energy;
        obj.speed += (1 + energy * 6 - obj.speed) * (1 - Math.exp(-dt / 0.15));
        obj.due += dt;
        while (obj.due > 0.14) { obj.due -= 0.14; pbSpawn(obj, false); }
        ctx.clearRect(0, 0, pbDims.w, pbDims.h);
        ctx.fillStyle = color;
        ctx.shadowColor = color;
        ctx.shadowBlur = 6 + energy * 10 + obj.pulse * 6;
        for (var j = obj.parts.length - 1; j >= 0; j--) {
          var p = obj.parts[j];
          p.life += dt;
          if (p.life > p.span) { obj.parts.splice(j, 1); continue; }
          var k = p.life / p.span;
          var tw = 0.7 + 0.3 * Math.sin((now / 160) * (1 + energy) + p.phase);
          p.y += p.vy * dt * obj.speed;
          if (p.y < -4) { p.y = pbDims.h + 3; p.x = Math.random() * pbDims.w; }
          var edge = Math.min(1, Math.max(0, p.y / 14), Math.max(0, (pbDims.h - p.y) / 14));
          ctx.globalAlpha = Math.min(1, Math.sin(k * Math.PI) * (0.9 + energy * 0.25) * tw) * edge;
          ctx.beginPath();
          ctx.arc(p.x + Math.sin((now / 900) * (1 + energy * 0.8) + p.phase) * p.sway, p.y, p.r * tw * (1 + energy * 0.35), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
        obj.raf = requestAnimationFrame(tick);
      }
      obj.raf = requestAnimationFrame(tick);
    }
    function pbSparksStop() {
      var obj = pbSparks;
      pbSparks = null;
      if (obj && obj.raf) cancelAnimationFrame(obj.raf);
      if (pbSparkCtx && pbSparkCv) { try { pbSparkCtx.clearRect(0, 0, pbSparkCv.width, pbSparkCv.height); } catch (e) {} }
    }

    // ---------- 语音听写（SpeechRecognition 可用才显示按钮） ----------
    function pbMicStop(manual) {
      var btn = document.getElementById('aiMicBtn');
      var rec = pbMicRec;
      pbMicRec = null;
      var was = pbMicOn;
      pbMicOn = false;
      if (rec) { try { if (manual) rec.stop(); } catch (e) {} }
      clearInterval(pbMicTimer);
      pbMicTimer = 0;
      if (btn) {
        btn.classList.remove('rec');
        btn.removeAttribute('data-on');
        btn.setAttribute('aria-pressed', 'false');
        var tm = btn.querySelector('.pb-mic-time');
        if (tm) tm.textContent = '00:00';
      }
      if (pbInput) pbInput.placeholder = PB_PLACEHOLDER;
      if (was && pbInput && manual) pbInput.focus();
    }
    function pbInitMic() {
      var btn = document.getElementById('aiMicBtn');
      if (!btn) return;
      var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SR) { btn.hidden = true; return; }
      btn.hidden = false;
      if (!btn.querySelector('.pb-mic-time')) {
        var mt = document.createElement('span');
        mt.className = 'pb-mic-time';
        mt.textContent = '00:00';
        mt.setAttribute('aria-hidden', 'true');
        btn.appendChild(mt);
      }
      btn.addEventListener('click', function () {
        if (pbMicOn) { pbMicStop(true); return; }
        var rec;
        try { rec = new SR(); } catch (e) { return; }
        rec.lang = 'zh-CN';
        rec.interimResults = false;
        rec.continuous = false;
        pbMicRec = rec;
        pbMicOn = true;
        btn.setAttribute('data-on', '');
        btn.classList.add('rec');
        btn.setAttribute('aria-pressed', 'true');
        var mt0 = btn.querySelector('.pb-mic-time');
        var t0 = Date.now();
        if (mt0) mt0.textContent = '00:00';
        clearInterval(pbMicTimer);
        pbMicTimer = setInterval(function () {
          var sec = Math.floor((Date.now() - t0) / 1000);
          if (mt0) mt0.textContent = '00:' + String(sec).padStart(2, '0');
        }, 500);
        if (pbInput) pbInput.placeholder = '听写中…';
        rec.onresult = function (ev) {
          var t = '';
          for (var i = 0; i < ev.results.length; i++) t += ev.results[i][0].transcript;
          if (t && pbInput) {
            pbInput.value = (pbInput.value.replace(/\s+$/, '') ? pbInput.value.replace(/\s+$/, '') + ' ' : '') + t;
            pbDismissed = false;
            pbAutoGrow();
            pbSyncSend();
          }
        };
        rec.onend = function () { pbMicStop(false); };
        rec.onerror = function () { pbMicStop(false); };
        try { rec.start(); } catch (e) { pbMicStop(false); }
      });
    }

    // ---------- @ 来源数据注入（发送时抓取；失败静默跳过） ----------
    function pbFetchJson(url) {
      return fetch(url, { credentials: 'same-origin' })
        .then(function (r) { return r.ok ? r.json() : null; })
        .catch(function () { return null; });
    }
    function pbClip(s, n) {
      s = String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
      return s.length > n ? s.slice(0, n) + '…' : s;
    }
    function pbSourceFetch(src) {
      if (src.key === 'music') return pbFetchJson('/api/playlist').then(function (d) {
        var m = (d && d.music) || [];
        return m.length ? m.slice(0, 40).map(function (x) { return '· ' + pbClip(x.title || x.name, 60); }).join('\n') : '（曲库为空）';
      });
      if (src.key === 'album') return pbFetchJson('/api/playlist').then(function (d) {
        var imgs = (d && d.images) || [];
        var albums = (d && d.albums) || [];
        var cnt = {};
        imgs.forEach(function (i) { var a = i.album || '未分组'; cnt[a] = (cnt[a] || 0) + 1; });
        var lines = albums.map(function (a) { return '· ' + a + '（' + (cnt[a] || 0) + ' 张）'; });
        var un = Object.keys(cnt).filter(function (a) { return albums.indexOf(a) < 0; });
        un.forEach(function (a) { lines.push('· ' + a + '（' + cnt[a] + ' 张）'); });
        return lines.length ? lines.join('\n') : '（相册为空）';
      });
      if (src.key === 'notes') return pbFetchJson('/api/notes').then(function (d) {
        var l = (d && d.list) || [];
        return l.length ? l.slice(0, 8).map(function (n) { return '· ' + n.date + '：' + pbClip(n.title || n.text, 80); }).join('\n') : '（还没有随笔）';
      });
      if (src.key === 'board') return pbFetchJson('/api/messages').then(function (d) {
        var l = (d && d.list) || [];
        return l.length ? l.slice(0, 8).map(function (m) { return '· ' + (m.username || '路人') + '：' + pbClip(m.content, 80); }).join('\n') : '（还没有留言）';
      });
      if (src.key === 'schedule') return pbFetchJson('/api/schedule').then(function (d) {
        var c = d && d.ok && d.schedule && d.schedule.courses;
        if (!c || !c.length) return '（未登录或课表为空）';
        var WD = ['一', '二', '三', '四', '五', '六', '日'];
        return c.map(function (x) {
          return '· 周' + (WD[x.day - 1] || x.day) + ' 第' + x.startNode + '-' + x.endNode + ' 节 ' + x.name + (x.place ? ' @' + x.place : '');
        }).join('\n');
      });
      return Promise.resolve('');
    }
    // 发送前整备：/ 指令展开为提示词模板；@ 来源抓数据拼上下文
    function pbExpandDraft(raw) {
      var text = raw;
      PB_COMMANDS.forEach(function (c) {
        if (text.indexOf(c.name) >= 0) text = text.split(c.name).join(c.expand);
      });
      var used = [];
      PB_SOURCES.forEach(function (s) {
        if (!s.attach && raw.indexOf('@' + s.name) >= 0) used.push(s);
      });
      if (!used.length) return Promise.resolve({ text: text, context: '', note: '' });
      return Promise.all(used.map(pbSourceFetch)).then(function (blocks) {
        var ctx = [], note = '';
        blocks.forEach(function (b, i) {
          if (!b) return;
          ctx.push('【站内数据 · ' + used[i].name + '】\n' + b);
          note += ' @' + used[i].name;
        });
        return { text: text, context: ctx.join('\n\n'), note: note };
      });
    }

    // ---------- 页面初始化 / 清理 ----------
    function pbInitPage() {
      pbRoot = document.getElementById('aiForm');
      pbInput = document.getElementById('aiInput');
      pbMenu = document.getElementById('pbMentionMenu');
      pbSparkCv = document.getElementById('pbSpark');
      if (!pbRoot || !pbInput) return;
      aiInput = pbInput;
      pbSparkCtx = pbSparkCv ? pbSparkCv.getContext('2d') : null;
      if (pbSparkCtx) pbSizeSpark();
      pbEffortIdx = pbEffortIdxFromKey();
      pbGlyphT = aiBusy ? 1 : 0;
      var gp = document.getElementById('aiSendGlyphPath');
      if (gp) gp.setAttribute('d', pbPathAt(PB_ARROW, PB_SQUARE, pbGlyphT));
      pbAutoGrow();
      pbSyncSend();
      pbSyncEffortPanel();
      pbSyncSparkMax();
      pbInitMic();
      pbInput.addEventListener('input', pbOnInput);
      pbInput.addEventListener('keydown', pbOnKey);
      pbInput.addEventListener('focus', function () { pbPlusOpen = false; pbHideMenu(); });
      pbRoot.addEventListener('click', function (e) {
        if (e.target === pbRoot || e.target === pbSparkCv) { pbPlusOpen = false; pbHideMenu(); pbInput.focus(); }
      });
      var fileBtn = document.getElementById('aiFileBtn');
      if (fileBtn) {
        fileBtn.addEventListener('click', function (e) {
          e.stopPropagation();
          pbDismissed = false;
          pbPlusOpen = !pbPlusOpen;
          pbMenuIdx = 0;
          if (pbPlusOpen) {
            var mm = document.getElementById('aiModelMenu');
            var em = document.getElementById('aiEffortMenu');
            if (mm) aiCloseMenu(mm);
            if (em) aiCloseMenu(em);
          }
          pbSyncMenu();
        });
      }
      var sendBtn = document.getElementById('aiSendBtn');
      if (sendBtn) {
        sendBtn.addEventListener('click', function (e) {
          if (!aiBusy) return; // 发送走 form submit
          e.preventDefault();
          e.stopPropagation();
          if (aiAbort) { try { aiAbort.abort(); } catch (err) {} }
        });
        sendBtn.addEventListener('pointerdown', function (e) { if (e.button === 0) sendBtn.setAttribute('data-pressed', ''); });
        ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (ev) {
          sendBtn.addEventListener(ev, function () { sendBtn.removeAttribute('data-pressed'); });
        });
      }
    }
    function pbTeardown() {
      pbSparksStop();
      if (pbGlyphRaf) { cancelAnimationFrame(pbGlyphRaf); pbGlyphRaf = 0; }
      if (pbSparkRO) { try { pbSparkRO.disconnect(); } catch (e) {} pbSparkRO = null; }
      if (pbMicOn || pbMicRec) pbMicStop(false);
      pbRoot = null; pbInput = null; pbMenu = null; pbGlow = null; pbSparkCv = null; pbSparkCtx = null;
      pbRows = []; pbMenuList = []; pbMenuKind = null; pbPlusOpen = false;
    }

    function addAiMsg(role, text, pending) {
      if (!aiMessages) return null;
      var el = document.createElement('div');
      el.className = 'ai-msg ' + role + (pending ? ' pending' : '');
      el.textContent = text;
      aiMessages.appendChild(el);
      aiMessages.scrollTop = aiMessages.scrollHeight;
      return el;
    }

    // 机器人消息走 Markdown 渲染（mdToHtml 先整体转义再解析，防 XSS）
    function aiRenderBot(el, text) {
      if (!el) return;
      el.innerHTML = mdToHtml(text);
      aiMessages.scrollTop = aiMessages.scrollHeight;
    }

    function aiGreeting() {
      if (aiConfig && aiConfig.enabled) return '你好，我是 YHuo 的 AI 助手 🤖\n有什么想问的尽管说～';
      return '你好，我是 YHuo 的 AI 助手 🤖\n对话能力还在接入中，敬请期待～';
    }

    function aiGreetIfEmpty() {
      if (aiMessages && !aiMessages.children.length) addAiMsg('bot', aiGreeting());
    }

    // 菜单弹出/收回动画（2026-09-12）：弹出走 CSS .ai-model-menu:not([hidden]) 的 keyframes（hidden 摘除即重播），
    // 收回挂 .closing 播完再真隐藏（延时与 CSS 收回时长 160ms 匹配；重开先行摘类防定时器把新开的菜单藏掉）
    function aiCloseMenu(menu) {
      if (!menu || menu.hidden || menu.classList.contains('closing')) return;
      menu.classList.add('closing');
      setTimeout(function () {
        if (!menu.classList.contains('closing')) return;
        menu.classList.remove('closing');
        menu.hidden = true;
      }, 170);
    }

    function aiToggleMenu(menu) {
      if (!menu) return;
      if (!menu.hidden) { aiCloseMenu(menu); return; }
      menu.classList.remove('closing');
      menu.hidden = false;
    }

    // 输入条工具行的模型切换：纯文字 + ⌄，向上弹出分组菜单（仿桌面客户端，按供应商分组）
    function aiSyncModelSwitcher() {
      var btn = document.getElementById('aiModelBtn');
      var label = document.getElementById('aiModelLabel');
      var menu = document.getElementById('aiModelMenu');
      if (!btn || !label || !menu) return;
      if (!(aiConfig && aiConfig.enabled && aiConfig.models.length)) {
        btn.hidden = true;
        menu.hidden = true;
        aiCurrentModel = null;
        return;
      }
      // 保留本次会话已选的模型（若仍在列表里），否则用后台指定的默认
      var cur = aiCurrentModel;
      if (!cur || !aiConfig.models.some(function (m) { return m.key === cur; })) {
        cur = (aiConfig.model && aiConfig.models.some(function (m) { return m.key === aiConfig.model; }))
          ? aiConfig.model
          : aiConfig.models[0].key;
      }
      aiCurrentModel = cur;
      label.textContent = currentModelName();
      btn.hidden = false;
      // 对齐原版 Prompt Bar：扁平列表（无供应商分组标题），名字 + 类型标签 + 选中勾，
      // 行高 36px 与 @// 菜单同规约；悬停高亮用 pb 的滑动光斑（复用 pbGlow 机制）
      var glow = menu.querySelector('.pb-menu-glow');
      if (!glow) {
        glow = document.createElement('span');
        glow.className = 'pb-menu-glow';
        menu.appendChild(glow);
      }
      Array.prototype.slice.call(menu.children).forEach(function (c) { if (c !== glow) menu.removeChild(c); });
      var rows = [];
      aiConfig.models.forEach(function (m, i) {
        var it = document.createElement('button');
        it.type = 'button';
        it.className = 'ai-model-item';
        it.setAttribute('role', 'option');
        it.setAttribute('aria-selected', m.key === aiCurrentModel ? 'true' : 'false');
        var nm = document.createElement('span');
        nm.className = 'pb-row-name';
        nm.textContent = m.name;
        it.appendChild(nm);
        // 类型标签（后台设置：文本/视觉/推理）
        if (m.tag) {
          var tag = document.createElement('span');
          tag.className = 'tag';
          tag.textContent = m.tag;
          it.appendChild(tag);
        }
        var chk = document.createElement('span');
        chk.className = 'chk';
        chk.textContent = '✓';
        it.appendChild(chk);
        it.addEventListener('mousedown', function (e) { e.preventDefault(); });
        it.addEventListener('pointerenter', function () { if (aiModelHi) aiModelHi(i); });
        it.addEventListener('click', function () {
          if (m.key !== aiCurrentModel) {
            aiCurrentModel = m.key;
            label.textContent = m.name;
            addAiMsg('bot', '已切换到「' + m.name + '」（' + m.provider + '）～');
          }
          aiCloseMenu(menu);
        });
        menu.appendChild(it);
        rows.push(it);
      });
      // 悬停高亮光斑（与 pb 菜单同一套：跟着高亮行滑动）；存到模块级供打开菜单时复位定位。
      // 只动光斑——选中勾由 aria-selected 固定在选中模型上，不跟悬停跑
      aiModelHi = function (i) {
        var row = rows[Math.max(0, Math.min(i, rows.length - 1))];
        if (!row) { glow.style.opacity = '0'; return; }
        glow.style.top = row.offsetTop + 'px';
        glow.style.height = row.offsetHeight + 'px';
        glow.style.opacity = '1';
      };
      // 选中行下标始终算好（打开菜单时光斑要落在选中行；渲染多在 hidden 期间，量不到 offsetTop）
      var activeIdx = 0;
      for (var k = 0; k < rows.length; k++) {
        if (rows[k].getAttribute('aria-selected') === 'true') { activeIdx = k; break; }
      }
      aiModelSelIdx = activeIdx;
      // 菜单开着（如身份拉取后重渲染）就地复位光斑；关着则先藏起来，打开时再定位
      if (menu.hidden) glow.style.opacity = '0';
      else aiModelHi(activeIdx);
      // 底部"管理模型"：跳后台 AI 标签页（新标签打开，不打断当前聊天）。
      // 仅管理员可见——普通用户进不去后台，露出来只会撞登录页（2026-10-15）
      if (aiIsAdmin) {
        var foot = document.createElement('div');
        foot.className = 'ai-model-foot';
        var manage = document.createElement('a');
        manage.className = 'ai-model-manage';
        manage.href = '/admin';
        manage.target = '_blank';
        manage.rel = 'noopener';
        manage.textContent = '管理模型';
        foot.appendChild(manage);
        menu.appendChild(foot);
      }
    }

    function currentModelName() {
      var m = (aiConfig && aiConfig.models || []).filter(function (x) { return x.key === aiCurrentModel; })[0];
      return m ? m.name : '';
    }

    // 思考强度入口：面板由 pbBuildEffortPanel 构建（滑杆+星光），这里只负责显隐与状态同步
    function aiSyncEffortSwitcher() {
      var btn = document.getElementById('aiEffortBtn');
      var menu = document.getElementById('aiEffortMenu');
      if (!btn || !menu) return;
      // AI 未启用时与模型钮一起隐藏（输入条本来就发不出去）
      if (!(aiConfig && aiConfig.enabled)) {
        btn.hidden = true;
        if (!menu.hidden) menu.hidden = true;
        return;
      }
      btn.hidden = false;
      pbEffortIdx = pbEffortIdxFromKey();
      pbSyncEffortPanel();
      pbSyncSparkMax();
    }

    function fetchAiConfig(force) {
      if (aiConfig && !force) return Promise.resolve(aiConfig);
      return fetch('/api/ai/config', { credentials: 'same-origin' })
        .then(function (r) { return r.ok ? r.json() : { enabled: false, models: [], model: null, _miss: true }; })
        .catch(function () { return { enabled: false, models: [], model: null, _miss: true }; })
        .then(function (d) {
          document.documentElement.classList.remove('ff-ai-boot-hide'); // 配置到达（开/关/失败都放行首访预藏，开关状态由下面决定）
          aiConfig = { enabled: !!(d && d.enabled), models: (d && d.models) || [], model: (d && d.model) || null };
          // 全局开关关=顶栏入口直接隐藏（CSS 类 + 内联样式双保险，并写缓存供下次首屏预隐藏）；
          // 请求失败（_miss）不动，避免网络抖动误隐藏且无法恢复
          if (aiBtn && !(d && d._miss)) {
            aiBtn.style.display = aiConfig.enabled ? '' : 'none';
            try {
              localStorage.setItem('yhuoAiOff', aiConfig.enabled ? '0' : '1');
              document.documentElement.classList.toggle('ff-ai-off', !aiConfig.enabled);
            } catch (e) {}
          }
          aiSyncModelSwitcher();
          aiSyncEffortSwitcher();
          return aiConfig;
        });
    }
    fetchAiConfig(false); // 启动即拉一次配置：AI 被后台全局开关关掉时，顶栏入口直接消失（而不是打开后才看到"接入中"）

    function aiStopBusy() {
      // Prompt Bar 化：busy 复位走 pbSetBusy——发送键形变回 ↑、armed 态按当前草稿同步
      if (typeof pbSetBusy === 'function') { pbSetBusy(false); return; }
      aiBusy = false;
      var sendBtn = document.getElementById('aiSendBtn');
      if (sendBtn) sendBtn.disabled = false;
    }

    // 清空对话（新对话用）：只清本地视图，开一个未落库的新会话（旧对话留在服务端历史栏里）
    function aiResetChat() {
      if (aiAbort) {
        try { aiAbort.abort(); } catch (e) {}
        aiAbort = null;
      }
      aiHistory = [];
      aiConvId = 0;
      aiAttach = [];
      aiRenderAttach();
      if (aiMessages) aiMessages.innerHTML = '';
      aiStopBusy();
      aiRenderHistoryList();
    }

    // 追加保存到服务端（静默失败，不打断聊天）；首次落库会返回 conv id 与标题
    function aiSaveHistory(msgs) {
      if (!msgs || !msgs.length) return;
      fetch('/api/ai/history', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: msgs, conv: aiConvId || undefined }),
      })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (d) {
          if (d && d.ok && d.conv) {
            aiConvId = d.conv;
            // 更新侧栏（新建则插到最前，否则挪到最前并刷新标题/时间/条数）
            // 注意 filter 回调里累加的 msgs 在被移除的对象上，必须把累计值带进新对象——
            // 否则新对象只带本次 added，侧栏「N 条」每次保存后回落为 2 不再增长
            var existed = false;
            var accMsgs = 0;
            aiConvs = aiConvs.filter(function (c) {
              if (c.id === d.conv) {
                c.title = d.title || c.title;
                c.updated_at = new Date().toISOString();
                c.msgs = (c.msgs || 0) + (d.added || 0);
                accMsgs = c.msgs;
                existed = true;
              }
              return c.id !== d.conv;
            });
            if (existed || d.title) {
              var cur = { id: d.conv, title: d.title || '新对话', updated_at: new Date().toISOString(), msgs: existed ? accMsgs : (d.added || 0) };
              aiConvs.unshift(cur);
            }
            aiRenderHistoryList();
          }
        })
        .catch(function () {});
    }

    // —— 导出对话为 Markdown：标题 + 逐条「**用户：**/**AI：**」消息，Blob + a[download] 下载 ——
    // 内存 content 是原始 Markdown 字符串（bot 存流式累积全文，渲染才走 mdToHtml）；发图时是多模态
    // parts 数组，图片 part 导出为「[图片]」占位（与服务端入库归一化同款，见 functions/api/ai/history.js toText）。
    // D1 侧 ai_chat_history 只存 role/content 无时间戳字段，导出因此不附时间行。
    function aiMsgPlainText(content) {
      if (typeof content === 'string') return content;
      if (!Array.isArray(content)) return '';
      var out = '';
      content.forEach(function (p) {
        if (!p || typeof p !== 'object') return;
        if (p.type === 'text' && typeof p.text === 'string') out += (out ? '\n' : '') + p.text;
        else if (p.type === 'image_url') out += (out ? '\n' : '') + '[图片]';
      });
      return out;
    }

    function aiSafeFileName(title) {
      // Windows 非法字符与换行替换为下划线，截 50 字防超长文件名
      var name = String(title || '对话').replace(/[\\/:*?"<>|\r\n]+/g, '_').trim().slice(0, 50);
      return name || '对话';
    }

    function aiDownloadMd(conv) {
      var md = '# ' + (conv.title || '新对话') + '\n\n';
      (conv.msgs || []).forEach(function (m) {
        md += '**' + (m.role === 'user' ? '用户' : 'AI') + '：**' + aiMsgPlainText(m.content) + '\n\n';
      });
      var blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = aiSafeFileName(conv.title) + '.md';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    }

    // 当前对话直接用内存 aiHistory 免请求；其余对话按 conv id 拉服务端消息
    function aiExportConv(c) {
      if (c.id === aiConvId && aiHistory.length) {
        aiDownloadMd({ title: c.title, msgs: aiHistory });
        return;
      }
      fetch('/api/ai/history?conv=' + c.id, { credentials: 'same-origin' })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (d) {
          if (!d || !d.ok) { showTopToast('导出失败，请稍后再试', false); return; }
          if (!(d.messages || []).length) { showTopToast('该对话还没有消息', false); return; }
          aiDownloadMd({ title: c.title, msgs: d.messages });
        })
        .catch(function () { showTopToast('导出失败，请稍后再试', false); });
    }

    // 渲染左侧历史栏
    function aiRenderHistoryList() {
      var list = document.getElementById('aiHistoryList');
      if (!list) return;
      list.innerHTML = '';
      if (!aiConvs.length) {
        var empty = document.createElement('div');
        empty.className = 'ai-history-empty';
        empty.innerHTML = '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>'
          + '<p class="he-main">还没有历史对话</p>'
          + '<p class="he-sub">开启新对话后自动保存在这里</p>';
        list.appendChild(empty);
        return;
      }
      aiConvs.forEach(function (c) {
        var it = document.createElement('button');
        it.type = 'button';
        it.className = 'ai-history-item' + (c.id === aiConvId ? ' active' : '');
        var main = document.createElement('span');
        main.className = 'hi-main';
        var t = document.createElement('span');
        t.className = 'hi-title';
        t.textContent = c.title || '新对话';
        var meta = document.createElement('span');
        meta.className = 'hi-meta';
        var n = Number(c.msgs) || 0;
        meta.textContent = (n ? n + ' 条' : '空') + (c.updated_at ? ' · ' + aiConvTime(c.updated_at) : '');
        main.appendChild(t);
        main.appendChild(meta);
        it.appendChild(main);
        // 导出钮：样式尺寸与删除钮同款（hi-exp 镜像 hi-del，CSS 在 site.css 末尾新段）
        var exp = document.createElement('span');
        exp.className = 'hi-exp';
        exp.title = '导出对话';
        exp.setAttribute('role', 'button');
        exp.setAttribute('aria-label', '导出此对话');
        exp.innerHTML = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/></svg>';
        exp.addEventListener('click', function (e) {
          e.stopPropagation(); // 别触发条目本身的「打开对话」
          aiExportConv(c);
        });
        it.appendChild(exp);
        var del = document.createElement('span');
        del.className = 'hi-del';
        del.title = '删除对话';
        del.setAttribute('role', 'button');
        del.setAttribute('aria-label', '删除对话 ' + (c.title || ''));
        del.innerHTML = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="m19 6-1 14H6L5 6"/></svg>';
        del.addEventListener('click', function (e) {
          e.stopPropagation();
          // 两段式确认（留言板同款）：首点变红武装，2.5 秒内再点才真删；不用原生 confirm
          if (del.dataset.armed === '1') { doDeleteConv(c.id); return; }
          var armed = list.querySelector('.hi-del[data-armed="1"]');
          if (armed) { armed.dataset.armed = ''; armed.classList.remove('armed'); armed.title = '删除对话'; }
          del.dataset.armed = '1';
          del.classList.add('armed');
          del.title = '再点一次确认删除';
          setTimeout(function () {
            if (!del.isConnected) return;
            del.dataset.armed = '';
            del.classList.remove('armed');
            del.title = '删除对话';
          }, 2500);
        });
        it.appendChild(del);
        it.addEventListener('click', function () { aiOpenConv(c.id); });
        list.appendChild(it);
      });
    }

    // 相对时间（updated_at 是 UTC 的 "YYYY-MM-DD HH:MM:SS"）
    function aiConvTime(s) {
      var t = Date.parse(String(s || '').replace(' ', 'T') + 'Z');
      if (isNaN(t)) return '';
      var m = Math.round((Date.now() - t) / 60000);
      if (m < 1) return '刚刚';
      if (m < 60) return m + ' 分钟前';
      var h = Math.round(m / 60);
      if (h < 24) return h + ' 小时前';
      return Math.round(h / 24) + ' 天前';
    }

    // 拉取历史栏列表
    function aiLoadConvList() {
      fetch('/api/ai/conversations', { credentials: 'same-origin' })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (d) {
          if (d && d.ok) {
            aiConvs = d.conversations || [];
            aiRenderHistoryList();
          }
        })
        .catch(function () {});
    }

    function doDeleteConv(id) {
      fetch('/api/ai/conversations?id=' + id, { method: 'DELETE', credentials: 'same-origin' })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (d) {
          if (!d || !d.ok) return;
          aiConvs = aiConvs.filter(function (x) { return x.id !== id; });
          // 删的是当前对话：回到开场白状态（不自动跳别的对话，避免误打开）
          if (id === aiConvId) {
            aiConvId = 0;
            aiHistory = [];
            if (aiMessages) aiMessages.innerHTML = '';
            aiGreetIfEmpty();
          }
          aiRenderHistoryList();
        })
        .catch(function () {});
    }

    // 切换到某个历史对话
    function aiOpenConv(id) {
      if (id === aiConvId) { aiCloseHistoryDrawer(); return; }
      if (aiAbort) {
        try { aiAbort.abort(); } catch (e) {}
        aiAbort = null;
      }
      fetch('/api/ai/history?conv=' + id, { credentials: 'same-origin' })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (d) {
          if (!d || !d.ok) return;
          aiConvId = id;
          aiHistory = (d.messages || []).map(function (m) { return { role: m.role, content: m.content }; });
          aiAttach = [];
          aiRenderAttach();
          aiMessages.innerHTML = '';
          if (aiHistory.length) {
            aiHistory.forEach(function (m) {
              if (m.role === 'user') addAiMsg('user', m.content);
              else aiRenderBot(addAiMsg('bot', ''), m.content);
            });
          } else {
            aiGreetIfEmpty();
          }
          aiRenderHistoryList();
          aiCloseHistoryDrawer();
          if (aiInput) aiInput.focus();
        })
        .catch(function () {});
    }

    // 历史抽屉开合：遮罩同步 + 唤出按钮高亮 + aria-expanded
    function aiHistoryEls() {
      return {
        drawer: document.getElementById('aiHistory'),
        scrim: document.getElementById('aiHistoryScrim'),
        toggle: document.getElementById('aiHistoryToggle'),
      };
    }
    function aiDrawerOpen() {
      var h = aiHistoryEls().drawer;
      return !!(h && h.classList.contains('open'));
    }
    function aiOpenHistoryDrawer() {
      var els = aiHistoryEls();
      if (!els.drawer) return;
      els.drawer.classList.add('open');
      if (els.scrim) els.scrim.classList.add('show');
      if (els.toggle) {
        els.toggle.classList.add('open');
        els.toggle.setAttribute('aria-expanded', 'true');
      }
    }
    function aiCloseHistoryDrawer() {
      var els = aiHistoryEls();
      if (els.drawer) els.drawer.classList.remove('open');
      if (els.scrim) els.scrim.classList.remove('show');
      if (els.toggle) {
        els.toggle.classList.remove('open');
        els.toggle.setAttribute('aria-expanded', 'false');
      }
      // 关抽屉顺手解除未完成的删除确认
      var armed = document.querySelector('.hi-del[data-armed="1"]');
      if (armed) { armed.dataset.armed = ''; armed.classList.remove('armed'); armed.title = '删除对话'; }
    }

    // 打开界面时恢复最近对话（登录用户）
    var aiRestored = false;
    function aiRestoreHistory() {
      fetch('/api/ai/history', { credentials: 'same-origin' })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (d) {
          if (!d || !d.ok) return;
          aiConvId = d.conv || 0;
          var msgs = d.messages || [];
          if (!msgs.length) return;
          aiMessages.innerHTML = '';
          msgs.forEach(function (m) {
            if (m.role === 'user') addAiMsg('user', m.content);
            else aiRenderBot(addAiMsg('bot', ''), m.content);
          });
          aiHistory = msgs.map(function (m) { return { role: m.role, content: m.content }; });
          aiRenderHistoryList();
        })
        .catch(function () {});
    }

    function aiFail(messages, pending, msg) {
      // 失败时把刚 push 的用户消息弹回去，重试不会重复入历史
      if (messages.length && messages[messages.length - 1].role === 'user') messages.pop();
      if (pending) pending.remove();
      addAiMsg('bot', '⚠️ ' + msg);
      aiStopBusy();
    }

    function streamAiReply(messages, pending) {
      var full = '';
      var finished = false;
      var usageInfo = null; // 流里拿到的 token 用量 {prompt, completion}
      var ctl = typeof AbortController === 'function' ? new AbortController() : null;
      aiAbort = ctl;
      var decoder = typeof TextDecoder === 'function' ? new TextDecoder() : null;
      // 等待耗时秒数：1s/次更新（远低于坑 36 的 80ms 高频阈值，不会饿死揭示重扫）；
      // 首个 delta 到达时指示节点被正文替换、finish/失败/离页时停表，isConnected 兜底防僵尸计时
      var thinkT0 = Date.now();
      var thinkTimer = setInterval(function () {
        if (!pending || !pending.isConnected || finished) { clearInterval(thinkTimer); return; }
        var sec = pending.querySelector('.ai-thinking-sec');
        if (sec) sec.textContent = Math.round((Date.now() - thinkT0) / 1000) + 's';
      }, 1000);

      function finish() {
        if (finished) return;
        finished = true;
        clearInterval(thinkTimer);
        aiAbort = null;
        if (full) {
          if (pending) {
            pending.classList.remove('pending');
            aiRenderBot(pending, full);
          } else {
            aiRenderBot(addAiMsg('bot', ''), full);
          }
          messages.push({ role: 'assistant', content: full });
          // 成功的一问一答成对入服务端历史（失败的不存，避免重试重复）
          aiSaveHistory(messages.slice(-2));
        } else {
          if (pending) pending.remove();
          addAiMsg('bot', '（模型没有返回内容，换个问法试试？）');
        }
        aiStopBusy();
        // token 用量：小字挂在回复气泡下 + 上报统计（失败静默）
        if (usageInfo) {
          var lastBot = aiMessages ? aiMessages.lastElementChild : null;
          if (lastBot && lastBot.className.indexOf('bot') !== -1) {
            var line = document.createElement('div');
            line.className = 'ai-usage';
            line.textContent = '↑' + usageInfo.prompt + ' / ↓' + usageInfo.completion + ' tokens';
            lastBot.appendChild(line);
          }
          fetch('/api/ai/usage', {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ key: aiCurrentModel, prompt_tokens: usageInfo.prompt, completion_tokens: usageInfo.completion }),
          }).catch(function () {});
        }
      }

      // 解析一行归一化 SSE 数据；错误对象 {aiError} / {aiAuth} 抛给外层 catch
      function handleData(data) {
        if (data === '[DONE]') { finish(); return; }
        var j;
        try {
          j = JSON.parse(data);
        } catch (e) { return; }
        if (j.usage) { usageInfo = j.usage; return; }
        if (j.error) throw { aiError: j.error };
        if (j.delta) {
          full += j.delta;
          if (pending) {
            pending.classList.remove('pending');
            aiRenderBot(pending, full);
          }
        }
      }

      // 组装 payload：选了思考强度就在 body 附带 effort（服务端白名单校验后仅 OpenAI 兼容协议
      // 附 reasoning_effort）；「默认」不发字段 = 跟随服务商默认。历史 messages 不掺强度
      var payload = { messages: messages.slice(-20), model: aiCurrentModel };
      var effort = aiEffortCur().key;
      if (effort) payload.effort = effort;
      fetch('/api/ai/chat', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: ctl ? ctl.signal : undefined
      }).then(function (res) {
        if (res.status === 401) throw { aiAuth: true };
        if (!res.ok) {
          return res.json().catch(function () { return {}; }).then(function (d) {
            throw { aiError: (d && d.error) || '服务暂时不可用（HTTP ' + res.status + '）' };
          });
        }
        if (!res.body || !res.body.getReader) {
          // 极端兜底：浏览器不支持流式，整段读完再解析
          return res.text().then(function (t) {
            t.split(/\n\n/).forEach(function (seg) {
              seg.split(/\r?\n/).forEach(function (line) {
                if (line.indexOf('data:') !== 0) return;
                handleData(line.slice(5).trim());
              });
            });
            finish();
          });
        }
        var reader = res.body.getReader();
        var buf = '';
        function pump() {
          return reader.read().then(function (r) {
            if (r.done) { finish(); return; }
            buf += decoder.decode(r.value, { stream: true });
            var idx;
            while ((idx = buf.indexOf('\n\n')) !== -1) {
              var seg = buf.slice(0, idx);
              buf = buf.slice(idx + 2);
              seg.split(/\r?\n/).forEach(function (line) {
                line = line.trim();
                if (line.indexOf('data:') !== 0) return;
                handleData(line.slice(5).trim());
              });
              if (finished) return;
            }
            return pump();
          });
        }
        return pump();
      }).catch(function (e) {
        if (thinkTimer) clearInterval(thinkTimer); // 失败路径也停表（pending 随即被移除）
        if (e && e.aiAuth) { aiFail(messages, pending, '登录状态已过期，请重新登录后再聊'); openGate(); return; }
        if (e && e.name === 'AbortError') {
          aiStopBusy();
          // Prompt Bar 停止键（2026-10-15）：主动中断要收掉「思考中」气泡，否则停在原地一直计时。
          // 离页中断（destroyAiPage）时 DOM 即将被换掉，这步无副作用
          if (pending && pending.isConnected) pending.remove();
          return;
        } // 主动中断不提示，但必须复位 aiBusy，否则重进 AI 页发送被静默拦截
        if (e && e.aiError) { aiFail(messages, pending, e.aiError); return; }
        if (!finished) aiFail(messages, pending, '网络错误，请稍后再试');
      });
    }

    // —— AI 页模块（/ai/ 为独立页面）：进入重建绑定，离开断流 + 摘 document 监听 ——
    var aiDocCleanup = null;
    function initAiPage() {
      aiView = document.getElementById('aiView');
      aiForm = document.getElementById('aiForm');
      aiInput = document.getElementById('aiInput');
      aiMessages = document.getElementById('aiMessages');
      if (!aiView) return;
      // 每次进入都刷新一次配置（后台开关/改配置即时生效），再补开场白
      fetchAiConfig(true).then(aiGreetIfEmpty);
      // 身份判定（模型菜单「管理模型」入口仅管理员可见）：拉到后重渲染菜单，
      // 菜单开着时即时补上入口；失败按非管理员处理（入口少一个不影响聊天）
      fetch('/api/user/me', { credentials: 'same-origin' })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (d) {
          aiIsAdmin = !!(d && (d.admin || d.alsoAdmin));
          aiSyncModelSwitcher();
        })
        .catch(function () {});
      if (!aiRestored && !aiHistory.length) {
        aiRestored = true;
        aiLoadConvList();
        aiRestoreHistory();
      } else if (aiHistory.length) {
        // pjax 回来：用内存历史重建消息视图
        aiMessages.innerHTML = '';
        aiHistory.forEach(function (m) {
          if (m.role === 'user') addAiMsg('user', m.content);
          else aiRenderBot(addAiMsg('bot', ''), m.content);
        });
      } else {
        aiGreetIfEmpty();
      }
      var aiNewChatBtn = document.getElementById('aiNewChatBtn');
      if (aiNewChatBtn) {
        aiNewChatBtn.addEventListener('click', function () {
          aiResetChat();
          // 无论之前有没有聊天记录，都给出可见反馈（否则只有欢迎语时点击像"没反应"）
          addAiMsg('bot', '🆕 已开启新对话，有什么想问的～');
          aiCloseHistoryDrawer(); // 抽屉开着时同步收起
          if (aiInput) aiInput.focus();
        });
      }
      // 抽屉内"新对话"：同款行为 + 关抽屉
      var aiHistNewBtn = document.getElementById('aiHistNewBtn');
      if (aiHistNewBtn) {
        aiHistNewBtn.addEventListener('click', function () {
          aiResetChat();
          aiGreetIfEmpty();
          addAiMsg('bot', '🆕 已开启新对话，有什么想问的～');
          aiCloseHistoryDrawer();
          if (aiInput) aiInput.focus();
        });
      }
      // 历史抽屉：顶栏气泡按钮开合；点遮罩/聊天区关闭
      var aiHistoryToggle = document.getElementById('aiHistoryToggle');
      if (aiHistoryToggle) {
        aiHistoryToggle.setAttribute('aria-expanded', 'false');
        aiHistoryToggle.addEventListener('click', function () {
          if (aiDrawerOpen()) aiCloseHistoryDrawer();
          else aiOpenHistoryDrawer();
        });
      }
      var aiHistoryScrim = document.getElementById('aiHistoryScrim');
      if (aiHistoryScrim) aiHistoryScrim.addEventListener('click', aiCloseHistoryDrawer);
      var aiChatEl = aiView.querySelector('.ai-chat');
      if (aiChatEl) {
        aiChatEl.addEventListener('click', function () { aiCloseHistoryDrawer(); });
      }
      // 顶栏切换模型：只影响之后的回复，当前对话历史延续（菜单逻辑见 aiSyncModelSwitcher）
      var aiModelBtn = document.getElementById('aiModelBtn');
      var aiModelMenu = document.getElementById('aiModelMenu');
      // 思考强度：Prompt Bar 化后的滑杆面板（见 pbBuildEffortPanel），两菜单与 @ 来源菜单三方互斥
      var aiEffortBtn = document.getElementById('aiEffortBtn');
      var aiEffortMenu = document.getElementById('aiEffortMenu');
      if (aiModelBtn && aiModelMenu) {
        aiModelBtn.addEventListener('click', function (e) {
          e.stopPropagation();
          aiCloseMenu(aiEffortMenu);
          if (pbMenu) { pbPlusOpen = false; pbHideMenu(); }
          var opening = aiModelMenu.hidden;
          aiToggleMenu(aiModelMenu);
          // 打开后复位光斑到当前选中行（渲染发生在 hidden 期间，量不到 offsetTop）
          if (opening && aiModelHi) {
            requestAnimationFrame(function () { aiModelHi(aiModelSelIdx); });
          }
        });
      }
      if (aiEffortBtn && aiEffortMenu) {
        aiEffortBtn.addEventListener('click', function (e) {
          e.stopPropagation();
          aiCloseMenu(aiModelMenu);
          if (pbMenu) { pbPlusOpen = false; pbHideMenu(); }
          aiToggleMenu(aiEffortMenu);
        });
      }
      // document 级监听登记起来，离开页面时移除（防 pjax 反复进出叠加监听）
      var onDocClick = function (e) {
        if (aiModelMenu && !aiModelMenu.hidden && !e.target.closest('#aiModelSwitch')) aiCloseMenu(aiModelMenu);
        if (aiEffortMenu && !aiEffortMenu.hidden && !e.target.closest('#aiEffortSwitch')) aiCloseMenu(aiEffortMenu);
        if (pbMenu && !pbMenu.hidden && !e.target.closest('#aiFileBtn') && e.target !== pbInput) { pbPlusOpen = false; pbHideMenu(); }
      };
      // Esc：先收输入条菜单（@来源/模型/强度），再收历史抽屉（退出页面交给浏览器返回键）
      var onDocKey = function (e) {
        if (e.key !== 'Escape') return;
        if (pbMenu && !pbMenu.hidden) { pbPlusOpen = false; pbDismissed = true; pbHideMenu(); return; }
        if (aiModelMenu && !aiModelMenu.hidden) { aiCloseMenu(aiModelMenu); return; }
        if (aiEffortMenu && !aiEffortMenu.hidden) { aiCloseMenu(aiEffortMenu); return; }
        if (aiDrawerOpen()) aiCloseHistoryDrawer();
      };
      document.addEventListener('click', onDocClick);
      document.addEventListener('keydown', onDocKey);
      aiDocCleanup = function () {
        document.removeEventListener('click', onDocClick);
        document.removeEventListener('keydown', onDocKey);
      };
      pbInitPage();
      aiBindPageControls();
    }

    function destroyAiPage() {
      if (aiDocCleanup) { aiDocCleanup(); aiDocCleanup = null; }
      if (aiAbort) { try { aiAbort.abort(); } catch (e) {} aiAbort = null; }
      // 离页强制复位 busy：aiBusy 是模块级变量随 pjax 存活——正常路径由流中断的 catch 复位，
      // 这里兜底一次，防上游响应异常使 catch 不触发时带着「停止中」状态回到本页
      aiStopBusy();
      pbTeardown();
    }

    // ---------- 附件：＋上传文件（图片→视觉模型 base64；文本文件→上下文注入，不存服务器） ----------
    var IMAGE_MAX = 4 * 1024 * 1024;   // 单图 4MB
    var TEXT_MAX = 200 * 1024;         // 文本文件 200KB
    var ATTACH_MAX = 4;                // 单条消息最多 4 个附件
    var TEXT_EXT = /\.(txt|md|markdown|json|csv|log|js|ts|mjs|py|html|css|xml|yml|yaml|sh|sql|ini|conf)$/i;

    function aiRenderAttach() {
      var row = document.getElementById('aiAttachRow');
      if (!row) return;
      row.innerHTML = '';
      row.hidden = !aiAttach.length;
      aiAttach.forEach(function (f, idx) {
        var chip = document.createElement('span');
        chip.className = 'ai-chip';
        var nm = document.createElement('span');
        nm.className = 'chip-name';
        nm.textContent = f.name;
        var tg = document.createElement('span');
        tg.className = 'chip-tag';
        tg.textContent = f.kind === 'image' ? '图片' : '文本';
        var x = document.createElement('button');
        x.type = 'button';
        x.className = 'chip-x';
        x.textContent = '✕';
        x.setAttribute('aria-label', '移除附件 ' + f.name);
        x.addEventListener('click', function () {
          aiAttach.splice(idx, 1);
          aiRenderAttach();
        });
        chip.appendChild(nm);
        chip.appendChild(tg);
        chip.appendChild(x);
        row.appendChild(chip);
      });
    }

    function aiAddFiles(files) {
      Array.prototype.forEach.call(files || [], function (f) {
        if (aiAttach.length >= ATTACH_MAX) {
          addAiMsg('bot', '⚠️ 一次最多带 ' + ATTACH_MAX + ' 个附件');
          return;
        }
        var isImage = /^image\//.test(f.type);
        var isText = /^text\//.test(f.type) || TEXT_EXT.test(f.name);
        if (isImage && f.size <= IMAGE_MAX) {
          var reader = new FileReader();
          reader.onload = function () {
            aiAttach.push({ name: f.name, size: f.size, kind: 'image', data: String(reader.result) });
            aiRenderAttach();
            aiHintVisionModel();
          };
          reader.readAsDataURL(f);
        } else if (!isImage && isText && f.size <= TEXT_MAX) {
          var tr = new FileReader();
          tr.onload = function () {
            aiAttach.push({ name: f.name, size: f.size, kind: 'text', data: String(tr.result) });
            aiRenderAttach();
          };
          tr.readAsText(f);
        } else {
          addAiMsg('bot', '⚠️ 仅支持图片（≤4MB）和文本类文件（≤200KB）');
        }
      });
    }

    // 附了图片但当前模型没打"视觉"标签时提醒一句（不拦着发）
    function aiHintVisionModel() {
      var cur = ((aiConfig && aiConfig.models) || []).filter(function (x) { return x.key === aiCurrentModel; })[0];
      if (cur && cur.tag && cur.tag !== '视觉') {
        addAiMsg('bot', '提示：当前模型「' + cur.name + '」未打「视觉」标签，可能看不了图片，可在下方切换模型。');
      }
    }

    function aiBindPageControls() {
      // ---------- 附件：＋ 按钮由 pbInitPage 接「来源菜单」（菜单里「上传文件」一行触发文件选择器）；
      // 这里只负责文件选择器的 change 收编（图片→视觉模型 base64；文本→上下文注入，不存服务器） ----------
      var aiFileInput = document.getElementById('aiFileInput');
      if (aiFileInput) {
        aiFileInput.addEventListener('change', function () {
          aiAddFiles(this.files);
          this.value = '';
        });
      }
      if (aiForm) {
        aiForm.addEventListener('submit', function (e) {
          e.preventDefault();
          var text = aiInput ? aiInput.value.trim() : '';
          if ((!text && !aiAttach.length) || aiBusy) return;
          if (!isMember()) {
            addAiMsg('bot', '要和我聊天，请先登录或注册一个账号哦～（右上角头像进入登录）');
            openGate();
            return;
          }
          pbSetBusy(true);
          fetchAiConfig(false).then(function (cfg) {
            if (!cfg.enabled) {
              addAiMsg('bot', 'AI 对话还没有配置好，请等站长在后台接入～');
              pbSetBusy(false);
              return;
            }
            // Prompt Bar 整备：/ 指令展开为提示词模板；@ 来源抓站内数据拼上下文（失败静默跳过）
            pbExpandDraft(text).then(function (prep) {
            var content = prep.text + (prep.context ? '\n\n' + prep.context : '');
            var attachNote = prep.note || '';
            // 组装消息：文本附件注入上下文；有图片时升级为多模态 parts（发给视觉模型）
            aiAttach.forEach(function (f) {
              if (f.kind === 'text') {
                content += (content ? '\n\n' : '') + '【附件 ' + f.name + '】\n' + f.data;
                attachNote += ' 📄' + f.name;
              }
            });
            var images = aiAttach.filter(function (f) { return f.kind === 'image'; });
            if (images.length) {
              var parts = [{ type: 'text', text: content || '请看这些图片' }];
              images.forEach(function (f) {
                parts.push({ type: 'image_url', image_url: { url: f.data } });
                attachNote += ' 🖼' + f.name;
              });
              content = parts;
            }
            addAiMsg('user', text + attachNote);
            aiHistory.push({ role: 'user', content: content });
            aiAttach = [];
            aiRenderAttach();
            if (aiInput) aiInput.value = '';
            if (typeof pbAutoGrow === 'function') pbAutoGrow();
            var pending = addAiMsg('bot', '', true);
            // 等待指示（2026-11-02 交互升级）：点阵波 + 思考轨迹三行 + 耗时秒数；
            // 首 token 到达即被正文整体替换，因此这里是纯展示的“工作态”而不是真实推理链。
            var lattice = '';
            for (var li = 0; li < 9; li++) lattice += '<i style="--i:' + li + '"></i>';
            pending.innerHTML =
              '<div class="ai-work">' +
                '<div class="ai-work-head">' +
                  '<span class="ai-lattice" aria-hidden="true">' + lattice + '</span>' +
                  '<span class="ai-thinking-txt">思考中</span>' +
                  '<span class="ai-thinking-sec">0s</span>' +
                '</div>' +
                '<div class="ai-work-steps" aria-hidden="true">' +
                  '<span><i></i>读取当前会话</span>' +
                  '<span><i></i>检索站内内容</span>' +
                  '<span><i></i>组织回答</span>' +
                '</div>' +
              '</div>';
            streamAiReply(aiHistory, pending);
            });
          });
        });
      }
    }


    // ---------- 留言板（boardView）：前台用户发布、管理员删除、留言带签到等级徽标 ----------
    var boardList = null;   // 留言板页模块：initBoardPage 按当前 DOM 重查
    var boardInput = null;
    var boardCount = null;
    var boardHint = null;
    var boardPost = null;
    var boardEmpty = null;
    var boardMore = null;
    var boardMe = { loggedIn: false, admin: false }; // 进入页面时经 /api/user/me 判定
    var boardOffset = 0;

    function boardRefreshIdentity() {
      fetch('/api/user/me', { credentials: 'same-origin' })
        .then(function (r) { return r.json().catch(function () { return {}; }); })
        .then(function (d) {
          var wasAdmin = boardMe.admin;
          boardMe = { loggedIn: !!(d && d.username), admin: !!(d && (d.admin || d.alsoAdmin)) };
          boardHint.textContent = boardMe.loggedIn
            ? (boardMe.admin ? (d.adminRole === 'super' ? '以站长身份发布' : '以管理员身份发布（挂管理员徽标）') : (d.admin ? '以站长身份发布' : '已登录：' + d.username + '（管理员）'))
            : '未登录 · 将以 🎭 路人身份留言（限每分钟一条）';
          // 身份与列表并行拉取存在竞速：/api/messages 先回时管理员首屏渲染没有删除钮，
          // 身份确认后补一次重拉（列表已渲染且本次才亮明管理员身份才需要；发布后的
          // 定时身份刷新 admin 已是 true，不会多余重拉）
          if (boardMe.admin && !wasAdmin && boardList && boardList.childElementCount) {
            boardOffset = 0;
            boardLoad();
          }
        })
        .catch(function () { boardMe = { loggedIn: false, admin: false }; });
    }
    function boardItem(it) {
      // isGuest = 服务端 is_admin=2 的路人留言；isMod = is_admin=3 的普通管理员留言
      //（2026-09-30 起与站长区分：管理员徽标 + 本人名字/头像，不再冒名站长）；已登录渲染完全走原逻辑
      var item = document.createElement('div');
      item.className = 'board-item' + (it.isAdmin ? ' is-admin' : '') + (it.isMod ? ' is-mod' : '') + (it.isGuest ? ' is-guest' : '');
      var av = document.createElement('div');
      av.className = 'board-avatar';
      av.textContent = it.isAdmin ? '站' : (it.isMod ? (it.username || '管').slice(0, 1).toUpperCase() : (it.isGuest ? '🎭' : (it.username || '?').slice(0, 1).toUpperCase()));
      if (it.avatar) {
        // 有头像：img 覆盖在首字块上；加载失败移除 img 回落首字（已注销用户无 avatar 自然回落）
        var img = document.createElement('img');
        img.className = 'board-avatar-img';
        img.alt = '';
        img.loading = 'lazy';
        img.addEventListener('error', function () { if (img.parentNode) img.parentNode.removeChild(img); });
        img.src = '/media/' + it.avatar; // avatar_key 服务端生成（avatars/u{id}-{hex}.ext），非用户输入
        av.appendChild(img);
      }
      item.appendChild(av);
      var body = document.createElement('div');
      body.className = 'board-body';
      var head = document.createElement('div');
      head.className = 'board-head';
      var nm = document.createElement('span');
      nm.className = 'board-name';
      nm.textContent = it.username;
      head.appendChild(nm);
      if (it.isAdmin) {
        var badge = document.createElement('span');
        badge.className = 'board-admin-badge';
        badge.textContent = '站长';
        head.appendChild(badge);
      } else if (it.isMod) {
        // 普通管理员：主题色徽标（区别于站长金标），样式见 site.css 留言板段
        var mb = document.createElement('span');
        mb.className = 'board-mod-badge';
        mb.textContent = '管理员';
        head.appendChild(mb);
      } else if (it.isGuest) {
        // 路人：灰色小徽章（样式见 site.css 末尾「留言板路人身份」段），区别于注册用户的等级描边徽标
        var gb = document.createElement('span');
        gb.className = 'board-guest-badge';
        gb.textContent = '路人';
        head.appendChild(gb);
      } else if (it.level) {
        var lv = document.createElement('span');
        lv.className = 'board-lv';
        lv.textContent = 'Lv.' + it.level.lv + ' ' + it.level.name;
        head.appendChild(lv);
      }
      // 邮戳 + 邮票（信箱化，样式在 site.css 末段「留言板信箱」段）：
      // 日期/时间盖戳在头部行尾（管理员删除钮在其后），邮票按留言 id 轮换四款色
      var pm = document.createElement('span');
      pm.className = 'board-postmark';
      var pmb = document.createElement('i');
      pmb.className = 'pm-brand';
      pmb.setAttribute('aria-hidden', 'true');
      pmb.textContent = 'YHUO';
      var pmd = document.createElement('span');
      pmd.className = 'pm-date';
      var pmt = document.createElement('span');
      pmt.className = 'pm-time';
      var parts = fmtBoardParts(it.created_at);
      pmd.textContent = parts[0];
      pmt.textContent = parts[1];
      pm.appendChild(pmb); pm.appendChild(pmd); pm.appendChild(pmt);
      head.appendChild(pm);
      var stamp = document.createElement('i');
      stamp.className = 'board-stamp v' + ((it.id || 0) % 4 + 1);
      stamp.setAttribute('aria-hidden', 'true');
      head.appendChild(stamp);
      function boardDelete(btn) {
        if (!confirmBoardDelete(btn)) return;
        fetch('/api/messages?id=' + it.id, { method: 'DELETE', credentials: 'same-origin' })
          .then(function (r) { return r.json().catch(function () { return { ok: false }; }); })
          .then(function (d) { if (d.ok) { boardOffset = 0; boardLoad(); } else alertLike(d.error || '删除失败'); })
          .catch(function () { alertLike('网络错误'); });
      }
      if (boardMe.admin) {
        var del = document.createElement('button');
        del.type = 'button';
        del.className = 'board-del';
        del.textContent = '删除';
        del.setAttribute('aria-label', '删除该留言');
        del.addEventListener('click', function () { boardDelete(del); });
        head.appendChild(del);
      }
      body.appendChild(head);
      var ct = document.createElement('div');
      ct.className = 'board-content';
      ct.textContent = it.content;
      body.appendChild(ct);
      item.appendChild(body);
      // 管理员留言：移动端左滑露出删除（桌面保留头部删除钮；SwipeRow 2026-11-02）
      if (boardMe.admin) {
        item.classList.add('swipeable');
        var actions = document.createElement('div');
        actions.className = 'board-swipe-actions';
        var sd = document.createElement('button');
        sd.type = 'button';
        sd.textContent = '删除';
        sd.setAttribute('aria-label', '删除该留言');
        sd.addEventListener('click', function () { boardDelete(sd); });
        actions.appendChild(sd);
        var swipe = document.createElement('div');
        swipe.className = 'board-swipe';
        swipe.appendChild(av);
        swipe.appendChild(body);
        item.appendChild(actions);
        item.appendChild(swipe);
        hookBoardSwipe(swipe);
      }
      return item;
    }
    function hookBoardSwipe(swipe) {
      var sx = 0, dx = 0, base = 0, active = false, pid = null, moved = false, open = false;
      function end() {
        if (!active) return;
        active = false;
        swipe.style.transition = '';
        if (moved && dx < -56) { open = true; swipe.style.transform = 'translateX(-84px)'; }
        else { open = false; swipe.style.transform = ''; }
        dx = 0;
      }
      swipe.addEventListener('pointerdown', function (e) {
        if (e.pointerType === 'mouse') return; // 桌面保留删除钮，不抢鼠标拖拽
        if (e.target.closest && e.target.closest('button')) return;
        active = true; moved = false; sx = e.clientX; dx = 0; base = open ? -84 : 0; pid = e.pointerId;
        swipe.style.transition = 'none';
      });
      swipe.addEventListener('pointermove', function (e) {
        if (!active || e.pointerId !== pid) return;
        dx = Math.max(-112, Math.min(0, base + e.clientX - sx));
        if (Math.abs(dx - base) > 6) {
          moved = true;
          e.preventDefault();
          try { swipe.setPointerCapture(pid); } catch (err) {}
        }
        swipe.style.transform = 'translateX(' + dx + 'px)';
      });
      swipe.addEventListener('pointerup', end);
      swipe.addEventListener('pointercancel', end);
      swipe.addEventListener('click', function () {
        if (!moved && open) { open = false; swipe.style.transform = ''; }
      });
    }

    // 轻提示：留言板内不引 toast 组件，用临时按钮文字/提示行表达
    function alertLike(msg) { boardHint.textContent = msg; setTimeout(function () { boardRefreshIdentity(); }, 2500); }
    function confirmBoardDelete(btn) {
      // 两段式确认：第一次点变「确认删除」，2.5 秒内再点才真删（不用原生 confirm）
      if (btn.dataset.armed === '1') return true;
      btn.dataset.armed = '1';
      var old = btn.textContent;
      btn.textContent = '确认删除';
      btn.style.color = '#e5484d';
      setTimeout(function () {
        btn.dataset.armed = '';
        btn.textContent = old;
        btn.style.color = '';
      }, 2500);
      return false;
    }
    function fmtBoardParts(s) {
      // created_at 是 UTC（D1 CURRENT_TIMESTAMP，坑 37 同口径）：补 Z 按本地时区拆「日期行/时间行」喂邮戳
      var d = new Date(String(s || '').replace(' ', 'T') + 'Z');
      if (isNaN(d.getTime())) return [String(s || ''), ''];
      var p = function (n) { return (n < 10 ? '0' : '') + n; };
      var now = new Date();
      var sameDay = d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
      return [sameDay ? '今天' : (d.getMonth() + 1) + '月' + d.getDate() + '日', p(d.getHours()) + ':' + p(d.getMinutes())];
    }
    // 留言分页修复（2026-10-01）：「加载更多」是追加语义，原版每轮都 boardList.textContent='' 清空重渲染，
    // 而 API 是 LIMIT 30 OFFSET n 真分页，点一次更多旧 30 条全丢（留言超 30 条必现）。
    // 同时补在途 fetch 的 pjax 竞态守卫：落定时页面已被换走、容器脱离文档，直接放弃，防旧响应写进新页容器。
    function boardLoad() {
      var append = boardOffset > 0; // >0 即「加载更多」：追加不清空
      var listEl = boardList;       // 本轮目标容器引用（pjax 重进页后模块级 boardList 会指向新 DOM）
      fetch('/api/messages?offset=' + boardOffset, { credentials: 'same-origin' })
        .then(function (r) { return r.json().catch(function () { return { ok: false }; }); })
        .then(function (d) {
          if (!listEl.isConnected) return; // 在途 fetch 落定时页面已被 pjax 换走：放弃本次
          if (!d.ok) { boardHint.textContent = d.error || '留言加载失败'; return; }
          if (!append) listEl.textContent = ''; // 只有首载/发布后重置刷新才清空（顺带重播展信动画）
          // 展信错峰：每封延迟 45ms 入场（样式 letterIn，reduced-motion 由 CSS 关掉），封顶 12 封
          (d.list || []).forEach(function (it, i) {
            var el = boardItem(it);
            if (!append) el.style.animationDelay = (Math.min(i, 11) * 45) + 'ms'; // 追加页新条目不重播错峰动画
            listEl.appendChild(el);
          });
          boardEmpty.hidden = (d.list || []).length > 0 || append; // 追加时永不出空提示：末页拉空≠「还没有留言」
          boardMore.hidden = !d.hasMore;
          boardOffset += (d.list || []).length;
          if (!(d.list || []).length) boardHint.textContent = '';
          hidePageSkel('boardSkel'); // 首屏留言已渲染（追加轮重复调隐藏无妨）：撤掉静态骨架
        })
        .catch(function () {
          if (!listEl.isConnected) return; // 同上：pjax 竞态守卫，错误文案不写进已换走的页面
          hidePageSkel('boardSkel'); // 加载失败也是终态：骨架让位给错误提示
          boardHint.textContent = '留言加载失败';
        });
    }
    function initBoardPage() {
      boardList = document.getElementById('boardList');
      boardInput = document.getElementById('boardInput');
      boardCount = document.getElementById('boardCount');
      boardHint = document.getElementById('boardHint');
      boardPost = document.getElementById('boardPost');
      boardEmpty = document.getElementById('boardEmpty');
      boardMore = document.getElementById('boardMore');
      if (!boardList || !boardInput) return;
      boardInput.addEventListener('input', function () {
        boardCount.textContent = boardInput.value.length + ' / 500';
      });
      if (boardPost) {
        boardPost.addEventListener('click', function () {
          var content = boardInput.value.trim();
          if (!content) { boardHint.textContent = '说点什么再发布吧'; return; }
          // 未登录不再弹登录卡：直接发布，服务端按「路人」处理（is_admin=2，60 秒一条）；
          // 登录用户照旧由服务端按会话落 user_id（boardMe 未返回时误点也不受影响，身份由服务端判定）
          boardPost.disabled = true;
          boardPost.textContent = '发布中…';
          fetch('/api/messages', {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ content: content })
          }).then(function (r) { return r.json().catch(function () { return { ok: false, error: '响应异常' }; }); })
            .then(function (d) {
              boardPost.disabled = false;
              boardPost.textContent = '发布留言';
              if (d.ok) {
                boardInput.value = '';
                boardCount.textContent = '0 / 500';
                boardOffset = 0;
                boardLoad();
                boardHint.textContent = '留言已发布';
                setTimeout(function () { boardRefreshIdentity(); }, 2500);
              } else {
                boardHint.textContent = d.error || '发布失败';
              }
            })
            .catch(function () { boardPost.disabled = false; boardPost.textContent = '发布留言'; boardHint.textContent = '网络错误'; });
        });
      }
      if (boardMore) boardMore.addEventListener('click', boardLoad);
      boardOffset = 0;
      boardRefreshIdentity();
      boardLoad();
    }


    // ---------- 全站搜索（Ctrl+K / 顶栏放大镜）：命令面板 ----------
    // 数据源：界面/工具静态清单 + /api/playlist（失败回退 music|video 两个静态清单）+ docs/docs.json，60 秒缓存。
    // 动作全部复用现有机制：界面 pjax 跳真实页面、文档 openDoc、音乐按歌名回 tracks 定位 playIndex、
    // 视频/首页回 home。被功能开关关闭的界面/模块不出现在结果里。
    (function initCmdk() {
      var root = document.getElementById('cmdk');
      var input = document.getElementById('cmdkInput');
      var listEl = document.getElementById('cmdkResults');
      var toggleBtn = document.getElementById('searchToggle');
      if (!root || !input || !listEl) return;
      var opened = false;
      var hideTimer = null;
      var items = [];   // 当前渲染的扁平结果
      var active = 0;
      var data = { at: 0, docs: [], music: [], videos: [], notes: [], images: [] };

      function loadData() {
        if (Date.now() - data.at < 60000) return;
        data.at = Date.now();
        fetch('/docs/docs.json', { credentials: 'same-origin' })
          .then(function (r) { return r.ok ? r.json() : []; })
          .then(function (l) { data.docs = Array.isArray(l) ? l : []; })
          .catch(function () { data.docs = []; });
        // 随笔（2026-09-15 命令面板补全）：/api/notes 失败**或空库**回落静态 notes.json——与随笔页数据链同口径
        fetch('/api/notes', { credentials: 'same-origin' })
          .then(function (r) { return r.ok ? r.json() : Promise.reject(new Error('http ' + r.status)); })
          .then(function (d) {
            var list = (d && d.ok && Array.isArray(d.list)) ? d.list : [];
            if (!list.length) return Promise.reject(new Error('empty'));
            data.notes = list;
          })
          .catch(function () {
            fetch('/notes/notes.json').then(function (r) { return r.ok ? r.json() : []; }).then(function (l) {
              data.notes = Array.isArray(l) ? l : [];
            }).catch(function () { data.notes = []; });
          });
        var useStatic = function () {
          data.music = []; data.videos = []; data.images = [];
          fetch('/music/playlist.json').then(function (r) { return r.ok ? r.json() : []; }).then(function (a) {
            (Array.isArray(a) ? a : []).forEach(function (n) {
              var name = String(n);
              data.music.push({ name: name, url: '/music/' + encodeURIComponent(name) });
            });
          }).catch(function () {});
          fetch('/video/playlist.json').then(function (r) { return r.ok ? r.json() : []; }).then(function (a) {
            (Array.isArray(a) ? a : []).forEach(function (n) {
              data.videos.push({ name: String(n), url: '/video/' + encodeURIComponent(String(n)) });
            });
          }).catch(function () {});
        };
        fetch('/api/playlist', { credentials: 'same-origin' })
          .then(function (r) { return r.ok ? r.json() : Promise.reject(new Error('http ' + r.status)); })
          .then(function (d) {
            // 坑 2：非 ok（SPA 回退伪 200）也要走静态兜底，不能静默 return
            if (!d || !d.ok) { useStatic(); return; }
            data.music = (d.music || []).map(function (m) { return { name: m.name || '', url: m.url || '' }; });
            data.videos = (d.video || []).map(function (m) { return { name: m.name || m.title || '', url: m.url || '' }; });
            data.images = (d.images || []).map(function (m) { return { name: m.name || '', url: m.url || '', album: m.album || '' }; });
          })
          .catch(useStatic);
      }

      function aiOn() { return !(aiConfig && aiConfig.enabled === false); }

      function stripExt(name) {
        return String(name || '').replace(/\.[^.]+$/, '');
      }

      // 随笔正文剥 md 出纯文本摘要（搜索展示用，渲染层仍走随笔页自己的 mdToHtml）
      function stripMd(s) {
        return String(s || '')
          .replace(/`{1,3}/g, '')
          .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
          .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
          .replace(/[#>*~_]+/g, ' ')
          .replace(/\s+/g, ' ')
          .trim();
      }

      function buildItems(q, scope) {
        var ql = (q || '').trim().toLowerCase();
        var out = [];
        function push(group, tag, label, run, opts) {
          opts = opts || {};
          var hl = ql ? String(label || '').toLowerCase().indexOf(ql) : 0;
          // 副文本（如文档日期）与全文（如随笔正文）也可匹配
          if (hl < 0 && opts.sub && String(opts.sub).toLowerCase().indexOf(ql) >= 0) hl = 0;
          if (hl < 0 && opts.full && String(opts.full).toLowerCase().indexOf(ql) >= 0) hl = 0;
          if (ql && hl < 0) return;
          out.push({ group: group, tag: tag, label: label, sub: opts.sub, run: run, disabled: !!opts.disabled, hl: hl });
        }
        // 界面（功能开关过滤：关闭的界面搜不到，AI 跟随其全局开关）；首页走原生锚点
        push('界面', '界面', '首页', function () { pjaxGo('/'); });
        push('界面', '界面', '随笔', function () { pjaxGo('/notes/'); });
        if (!FLAGS_OFF.docsView) push('界面', '界面', '关于', function () { pjaxGo('/docs/'); });
        if (aiOn()) push('界面', '界面', 'AI 助手', function () { pjaxGo('/ai/'); });
        push('界面', '界面', '留言板', function () { pjaxGo('/board/'); });
        push('界面', '界面', '课表', function () { pjaxGo('/schedule/'); });
        push('界面', '界面', '链接预览演示', function () { pjaxGo('/blog/'); });
        if (!FLAGS_OFF.albumView) push('界面', '界面', '相册', function () { pjaxGo('/album/'); });
        // 文档
        if (!FLAGS_OFF.docsView) {
          data.docs.forEach(function (d) {
            var title = d.title || d.file || '';
            push('关于', '关于', title, function () {
              openDoc(title, d.file); // 阅读层是全站外壳浮层，任何页面原地打开
            }, { sub: d.date || '' });
          });
        }
        // 音乐：按歌名回当前曲库定位播放（与收藏同机制；曲库里没有则禁用）；展示名去掉格式后缀
        data.music.forEach(function (m) {
          var idx = -1;
          for (var i = 0; i < tracks.length; i++) { if (tracks[i].name === m.name) { idx = i; break; } }
          push('音乐', '音乐', musicDisplayName(m.name), function () { playIndex(idx); }, { disabled: idx < 0 });
        });
        // 随笔（2026-09-15 命令面板补全）：正文摘要做标题、日期/天气做副文本、全文参与匹配，
        // 点击 pjax 直达 /notes/#日期（随笔页 onHash（notesHandleHash）负责打开详情）
        data.notes.forEach(function (n) {
          var text = stripMd(n.text);
          push('随笔', '随笔', text.slice(0, 42) || String(n.date || ''), function () { pjaxGo('/notes/#' + n.date); }, { sub: String(n.date || '') + (n.mood ? ' · ' + n.mood : ''), full: String(n.text || '') });
        });
        // 视频
        if (!FLAGS_OFF.video) {
          data.videos.forEach(function (v) {
            push('视频', '视频', stripExt(v.name), function () { pjaxGo('/blog/'); }, { sub: '去预览页播放' });
          });
        }
        // 图片/相册（2026-10-01 随相册页恢复）：点图片 → albumOpenPhoto（已在相册页就地开灯箱，否则跳页自动开）
        if (!FLAGS_OFF.albumView) {
          var albumNames = {};
          data.images.forEach(function (im) {
            push('图片', '图片', im.name || im.url, function () {
              albumOpenPhoto(im.url);
            }, { sub: im.album || '' });
            if (im.album) albumNames[im.album] = true;
          });
          Object.keys(albumNames).forEach(function (a) {
            push('相册', '相册', a, function () { pjaxGo('/album/'); });
          });
        }
        // 组内按命中位置排序，组间按各组最佳命中排序（组保持整体，不交错——渲染按组变化插组头）
        var groupOrder = [];
        var byGroup = {};
        out.forEach(function (it) {
          if (ql && it.hl < 0) return;
          if (scope && it.group !== scope) return; // 前缀作用域（/ 随笔、# 音乐）：只留目标组
          if (!ql && !scope && it.group !== '界面') return; // 空查询只列界面快跳，其余组都要有输入才出现
          if (!byGroup[it.group]) { byGroup[it.group] = []; groupOrder.push(it.group); }
          byGroup[it.group].push(it);
        });
        if (ql) {
          groupOrder.forEach(function (g) { byGroup[g].sort(function (a, b) { return a.hl - b.hl; }); });
          groupOrder.sort(function (a, b) {
            var ma = 9999, mb = 9999;
            byGroup[a].forEach(function (it) { if (it.hl < ma) ma = it.hl; });
            byGroup[b].forEach(function (it) { if (it.hl < mb) mb = it.hl; });
            return ma - mb;
          });
        }
        var flat = [];
        groupOrder.forEach(function (g) { byGroup[g].forEach(function (it) { flat.push(it); }); });
        return flat.slice(0, 40);
      }

      function appendHighlighted(el, text, hl, qlen) {
        text = String(text || '');
        if (hl == null || hl < 0 || !qlen) { el.textContent = text; return; }
        el.appendChild(document.createTextNode(text.slice(0, hl)));
        var mark = document.createElement('mark');
        mark.textContent = text.slice(hl, hl + qlen);
        el.appendChild(mark);
        el.appendChild(document.createTextNode(text.slice(hl + qlen)));
      }

      // 前缀作用域（2026-09-15）：/ 开头只搜随笔、# 开头只搜音乐（= 算数在 render 里更早接管）
      function scopeOf(v) {
        var c = v.charAt(0);
        if (c === '#') return '音乐';
        if (c === '/') return '随笔';
        return null;
      }

      function setActive(i) {
        if (!items.length) return;
        active = Math.max(0, Math.min(items.length - 1, i));
        var nodes = listEl.querySelectorAll('.cmdk-item');
        nodes.forEach(function (n, k) { n.classList.toggle('active', k === active); });
        var cur = nodes[active];
        if (cur && cur.scrollIntoView) cur.scrollIntoView({ block: 'nearest' });
      }

      // —— = 开头进入算数模式：只显示结果行，不显示常规搜索结果 ——
      // 求值与工具页计算器同款：白名单只放行数字与四则/括号/小数点/百分号/空白，杜绝任意代码执行
      function mathExprOf(v) {
        return v.charAt(0) === '=' ? v.slice(1) : null; // null=非算数模式
      }
      function evalMath(expr) {
        if (!/^[0-9+\-*/().%\s]+$/.test(expr)) return null;
        try {
          var val = Function('"use strict";return (' + expr + ')')();
          if (typeof val !== 'number' || !isFinite(val)) return null;
          return val;
        } catch (e) { return null; }
      }
      // 整数直接显示；小数最多 10 位有效数字（换算器 fmtNum 同款）
      function fmtMathNum(v) {
        return v % 1 === 0 ? String(v) : String(Number(v.toPrecision(10)));
      }
      var lastMath = null; // Enter 复制用的最近一次有效结果 {text}
      function renderMath() {
        lastMath = null;
        var expr = mathExprOf(input.value);
        listEl.textContent = '';
        var wrap = document.createElement('div');
        wrap.className = 'cmdk-math';
        var line = document.createElement('p');
        line.className = 'cmdk-math-line';
        var sub = document.createElement('p');
        sub.className = 'cmdk-math-sub';
        if (!expr.trim()) {
          // 只敲了一个 =：给个用法提示，Enter 无结果可复制（copyMathResult 直接跳过）
          line.textContent = '以 = 开头直接算数';
          sub.textContent = '例如 =1+2*3 → 7 · Enter 复制结果';
        } else {
          var val = evalMath(expr);
          if (val === null) {
            line.textContent = '无法计算';
            sub.textContent = expr;
          } else {
            lastMath = { text: fmtMathNum(val) };
            line.textContent = expr + ' = ' + lastMath.text;
            sub.textContent = 'Enter 复制结果';
          }
        }
        wrap.appendChild(line);
        wrap.appendChild(sub);
        listEl.appendChild(wrap);
      }
      // Enter 复制：优先 navigator.clipboard，失败降级 execCommand，再失败 toast 提示
      function copyMathResult() {
        if (!lastMath) return;
        var t = lastMath.text;
        var done = function () {
          closePanel();
          showTopToast('已复制 ' + t, false);
        };
        var legacy = function () {
          var ta = document.createElement('textarea');
          ta.value = t;
          ta.style.position = 'fixed';
          ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.select();
          var ok = false;
          try { ok = document.execCommand('copy'); } catch (e) {}
          document.body.removeChild(ta);
          if (ok) done();
          else showTopToast('复制失败，请手动复制', false);
        };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(t).then(done, legacy);
        } else legacy();
      }

      function render() {
        // 算数模式：结果区只放一条特殊结果行（进入即不再走常规搜索渲染）
        if (mathExprOf(input.value) !== null) { renderMath(); return; }
        var scope = scopeOf(input.value);
        var rawQ = scope ? input.value.slice(1) : input.value;
        items = buildItems(rawQ, scope);
        active = 0;
        listEl.textContent = '';
        if (!items.length) {
          var empty = document.createElement('p');
          empty.className = 'cmdk-empty';
          empty.textContent = rawQ.trim() ? '没有匹配的结果' : '搜歌名 / 文档 / 工具，或用前缀：/ 随笔 · # 音乐 · = 算数';
          listEl.appendChild(empty);
          return;
        }
        var lastGroup = null;
        items.forEach(function (it, i) {
          if (it.group !== lastGroup) {
            lastGroup = it.group;
            var h = document.createElement('p');
            h.className = 'cmdk-group';
            h.textContent = it.group;
            listEl.appendChild(h);
          }
          var b = document.createElement('button');
          b.type = 'button';
          b.className = 'cmdk-item' + (i === active ? ' active' : '');
          if (it.disabled) b.disabled = true;
          var tag = document.createElement('span');
          tag.className = 'cmdk-tag';
          tag.textContent = it.tag;
          b.appendChild(tag);
          var title = document.createElement('span');
          title.className = 'cmdk-title';
          appendHighlighted(title, it.label, it.hl, rawQ.trim().length);
          b.appendChild(title);
          if (it.sub) {
            var s = document.createElement('span');
            s.className = 'cmdk-sub';
            s.textContent = it.sub;
            b.appendChild(s);
          }
          b.addEventListener('click', function () { runItem(it); });
          b.addEventListener('mousemove', function () { if (active !== i) setActive(i); });
          listEl.appendChild(b);
        });
      }

      function runItem(it) {
        if (!it || it.disabled) return;
        closePanel();
        setTimeout(function () {
          try { it.run(); } catch (e) {}
        }, 90);
      }

      function showPanel() {
        if (opened) return;
        opened = true;
        clearTimeout(hideTimer);
        loadData();
        root.hidden = false;
        void root.offsetWidth;
        root.classList.add('show');
        input.value = '';
        render();
        setTimeout(function () { input.focus(); }, 60);
      }

      function closePanel() {
        if (!opened) return;
        opened = false;
        root.classList.remove('show');
        // 280ms > 收回过渡 260ms（site.css .cmdk-panel），动画播完再摘 hidden
        hideTimer = setTimeout(function () { root.hidden = true; }, 280);
      }

      if (toggleBtn) toggleBtn.addEventListener('click', function () { showPanel(); });
      document.getElementById('cmdkBackdrop').addEventListener('click', closePanel);
      root.addEventListener('wheel', function (e) {
        if (e.target && e.target.classList && e.target.classList.contains('cmdk-backdrop')) e.preventDefault();
      }, { passive: false });

      input.addEventListener('input', render);
      input.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault();
          if (items.length) setActive(active + (e.key === 'ArrowDown' ? 1 : -1));
        } else if (e.key === 'Enter') {
          e.preventDefault();
          // 算数模式：Enter = 复制结果并关面板（无有效结果则无动作）；Esc 关面板由下方捕获层照旧处理
          if (mathExprOf(input.value) !== null) { copyMathResult(); return; }
          runItem(items[active]);
        }
      });

      // 捕获阶段接管：面板打开时 Esc/箭头/Enter 不再漏给其他全屏层；Ctrl/Cmd+K 全局唤起
      document.addEventListener('keydown', function (e) {
        if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) {
          e.preventDefault();
          e.stopPropagation();
          if (opened) closePanel(); else showPanel();
          return;
        }
        if (!opened) return;
        if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          closePanel();
        }
      }, true);
    })();

    // =========================
    // 首页 Hero 视差光斑（2026-09-09）
    // 光斑默认态全在 CSS（site.css 末段 .hero-glow），这里只做指针跟随：监听 hero 区 mousemove（rAF 节流，
    // 帧里统一读 rect 换算），目标位与指针方向相反，lerp 阻尼 0.06 逼近，光斑以 transform: translate3d
    // 做 0.5%~2% 幅度的反向缓移（时钟后那层 0.5% 近乎凝住、视频盒旁那层 2% 为主视差层）。
    // 坑 22/28 铁律：transform 只加在光斑自身（普通绝对定位、无 fixed 后代，安全），绝不加到 hero 容器或 main 上。
    // 启用条件（init 时判定，任一不满足就不绑监听、只留 CSS 静态光斑）：触屏（hover: none）、
    // prefers-reduced-motion: reduce、预览缩略图 iframe（window.self !== window.top，坑 29：iframe 是完整
    // 站点，一切自动行为会在里面再跑一份）三者任一命中即不启用；仅首页 init 调 start，pjax 进出重绑。
    // rAF 循环只在指针位于 hero 内、或离开后尚未渐回原位时运转，回正即停，不空转。
    // =========================
    var heroGlowFx = (function () {
      var hero = null, glows = [], raf = 0, inside = false, px = 0, py = 0;
      // 每层一份状态：amp = 跟随幅度（最大位移占 hero 宽/高的百分比）、x/y 当前位移、tx/ty 目标位移
      var layers = [
        { amp: 0.005, x: 0, y: 0, tx: 0, ty: 0 },
        { amp: 0.02,  x: 0, y: 0, tx: 0, ty: 0 }
      ];
      function frame() {
        raf = 0;
        if (!hero) return;
        var r = hero.getBoundingClientRect();
        var nx = (px - r.left) / (r.width || 1) - 0.5;   // 指针在 hero 内的相对位置，-0.5 ~ 0.5
        var ny = (py - r.top) / (r.height || 1) - 0.5;
        var settled = true;
        for (var i = 0; i < layers.length; i++) {
          var L = layers[i];
          L.tx = -nx * 2 * L.amp * r.width;              // 反向：光斑朝指针反方向缓移，幅度上限 = amp × hero 尺寸
          L.ty = -ny * 2 * L.amp * r.height;
          L.x += (L.tx - L.x) * 0.06;                    // lerp 阻尼 0.06，柔缓跟随
          L.y += (L.ty - L.y) * 0.06;
          if (Math.abs(L.tx - L.x) > 0.05 || Math.abs(L.ty - L.y) > 0.05) settled = false;
          if (glows[i]) glows[i].style.transform = 'translate3d(' + L.x.toFixed(2) + 'px,' + L.y.toFixed(2) + 'px,0)';
        }
        // 指针在 hero 内持续跟；离开后目标已归零，转到基本回正才收 rAF（渐回原位）
        if (inside || !settled) raf = requestAnimationFrame(frame);
      }
      function onMove(e) {
        px = e.clientX; py = e.clientY; inside = true;
        if (!raf) raf = requestAnimationFrame(frame);
      }
      function onLeave() {
        inside = false;
        for (var i = 0; i < layers.length; i++) { layers[i].tx = 0; layers[i].ty = 0; }
        if (!raf) raf = requestAnimationFrame(frame);
      }
      return {
        start: function () {
          if (window.self !== window.top) return;                            // 坑 29：预览 iframe 不启用
          if (!window.matchMedia) return;
          if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
          if (window.matchMedia('(hover: none)').matches) return;            // 触屏无悬停指针，不启用
          hero = document.querySelector('.hero-section');
          if (!hero) return;
          glows = Array.prototype.slice.call(hero.querySelectorAll('.hero-glow'));
          if (!glows.length) { hero = null; return; }
          inside = false;
          hero.addEventListener('mousemove', onMove);
          hero.addEventListener('mouseleave', onLeave);
        },
        stop: function () {
          // pjax 换页连 <main> 一起换，残留监听必须摘、rAF 必须停；hero 引用可能是旧的（已脱离文档）也照摘
          var el = hero || document.querySelector('.hero-section');
          if (el) {
            el.removeEventListener('mousemove', onMove);
            el.removeEventListener('mouseleave', onLeave);
          }
          if (raf) { cancelAnimationFrame(raf); raf = 0; }
          // transform 残留随节点销毁本会消失，仍手动清一遍兜底局部刷新场景
          Array.prototype.forEach.call(document.querySelectorAll('.hero-glow'), function (g) { g.style.transform = ''; });
          hero = null; glows = [];
        }
      };
    })();

    // =========================
    // 多页面核心：pjax 无缝换页（2026-09-05）
    // 各页面都是真实 HTML，直接输入网址/刷新/分享全部可用；
    // 站内导航在这里拦截：fetch 目标页 → 只替换 <main>（头部/播放器/浮层/页脚都在外壳里不动）→ 音乐跨页不断播。
    // fetch 失败或禁 JS：浏览器整页加载兜底（页面本来就是真文件）。
    // =========================
    // =========================
    // 相册页（/album/，2026-10-01 恢复为第九个真实页面；原 2026-09-05 版寄生首页画廊 DOM，随杂项页
    // 移除失去数据源，现直接吃 /api/playlist 的 images 分支——后台 KV 图片 + media.album 分组）。
    // 三层结构：牌堆封面（Stack 引擎——reactbits.dev Stack 组件零依赖复刻：pile 散落 +
    // 点击/拖拽/键盘翻牌，2026-10-16 替换原「三张叠放+悬停扇开+4s 交叉淡入」；无自动翻牌
    // ——原版默认 autoplay=false，站长定版「封面不要自动切换」；点击牌堆=翻牌，
    // 展开照片墙挪到标题区）→ 照片墙（发牌入场/收回飞回）
    // → 灯箱（左右翻页 / ♥ 收藏 / Esc / 遮罩关闭）。旧版"大卡片 3D 跟随/照片悬停倾斜"动效依赖
    // 已随画廊删除的外观开关，不随本恢复带回。
    // =========================
    var albumAbort = null;
    var albumStacks = []; // 本页各相册的牌堆引擎实例（albumStackCreate 返回值；离页/重渲染时逐个停机）
    var albumImgs = [];       // 扁平照片清单 [{name,url,album}]（灯箱翻页/收藏按它走）
    var albumOrderNames = null; // 后台相册顺序表（playlist albums 字段，2026-10-03 相册排序接通；null=老响应无此字段走出现序）
    var albumLbIndex = 0;
    var albumLbKeydown = null;
    var albumLbFavsChanged = null;
    // 手机版滑动翻页（2026-10-16 相册手机版适配）：灯箱内左右滑=上一张/下一张，下滑=关闭。
    // 死区 24px 起判方向；横向位移>60px 翻页、纵向>80px 且大于横向判下滑关闭；
    // 拖动中图片跟手轻移（transform，松手归位）——只在触摸设备生效（pointerType==='touch'）
    var albumLbTouch = null;
    var albumLoaded = false; // 本页图片清单是否到终态（成功/失败；加载中 false——albumOpenPhoto 据此决定就地开灯箱还是写通道等渲染后消费）
    var albumGoneTimer = null;     // 展开后其他相册「缩小退场完成 → display:none」的 360ms 延迟
    var albumCollapseTimer = null; // 收回时「照片淡出 → 容器收起+相册浮回」的 200ms 延迟
    var albumFlipTimer = null;     // 收尾 FLIP（牌堆归位动画）的行内样式清理延迟
    var albumHeightTimer = null;   // 收尾卡片背景高度回落（满屏→格子）的行内样式清理延迟
    var albumCollapsing = null;    // 代际守卫：当前收回轮次的 wall——收尾定时器被系统节流拉长后
                                   // 可能晚到在「重新展开」的状态上，没这个守卫会把新展开误收回去
    // 角色主题相册过滤（站长「角色主题下不显示非当前角色的其他角色相册但要显示默认相册」）：
    // 主题名 → 相册名前缀候选（中英都认，命一即可）；与预览页视频 THEME_VIDEO_RE 同一套前缀约定
    var CHAR_THEME_ALBUM_PREFIX = { denia: ['denia', '达妮娅'], aemeath: ['aemeath', '爱弥斯'] };
    var albumThemeRendered = null; // 渲染时的主题名（主题切换钩子比对用，变了才重渲染——比『是否角色主题』细，角色间互切 denia→aemeath 也重滤）

    function albumStopCycles() {
      albumStacks.forEach(function (st) { try { st.destroy(); } catch (e) {} });
      albumStacks = [];
    }

    // =========================
    // Stack 牌堆引擎（reactbits.dev Stack 组件零依赖原生复刻，2026-10-16）。
    // 复刻要点（常量/公式/状态机逐项对齐原版源码 Stack.jsx）：
    //   · pile 布局：Math.sin 伪随机噪声给每张卡算散落偏移与旋转（placement 的 pile 分支原式）
    //   · 弹簧组 SPRINGS 原值照抄（fling[650,42]/place[260,24]/settle[320,34]/tuck[240,28]/
    //     face[240,30]/lean[240,28]/press[420,34]），半隐式欧拉积分器代替 motion/react 的 animate
    //   · 交互：只有顶卡可拖；6px 点击容差；按住抬起 PRESS_SCALE=1.035；拖动 3D 倾斜
    //     （tilt=30，lean 公式原样）；松手位移>90px 或甩速>650px/s 且与拖向同向 → sendToBack
    //   · 掷出：EXITS.pile 走伪随机方向；清屏距离 clearance*1.12+40；rAF 监听「离堆」
    //     （bbox 相交检测）先压 z 到堆底（turn）再落 z（land），1500ms 兜底
    //   · shade 遮暗 = min(.6, 深度×.14)（placeCard 原式）；visible=4（原版默认）只显 4 张
    //   · reduced-motion：0.2s easeOut 直切（springFor 的 reduceMotion 分支）
    //   · 无 autoplay：原版默认 autoplay=false，定时翻牌不进复刻（站长定版）
    // 差异（站点语境）：pointer capture 防拖出 iframe；touch-action:none 只挂顶卡（拖拽
    // 与页面滚动手势隔离，非顶卡 pan-y 照常滚屏——手机上除顶卡外都能正常滚动页面）。
    function albumStackCreate(host, imgs, opts) {
      opts = opts || {};
      var S = {
        layout: opts.layout || 'fan',
        visible: opts.visible || 4,
        spread: opts.spread != null ? opts.spread : 0.5,
        depth: opts.depth != null ? opts.depth : 0.5,
        tilt: opts.tilt != null ? opts.tilt : 30,
        threshold: 90,
        speed: 1,
        count: imgs.length,
        reduceMotion: !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches),
        onOpen: typeof opts.onOpen === 'function' ? opts.onOpen : null
      };
      var CLICK_SLOP = 6, FLICK_SPEED = 650, LEAN_SPEED = 1300, LEAN_REACH = 260, PRESS_SCALE = 1.035;
      var SPRINGS = {
        place: [260, 24], settle: [320, 34], tuck: [240, 28], face: [240, 30],
        lean: [240, 28], press: [420, 34], fling: [650, 42]
      };
      var SHADOW = '0 14px 34px -10px rgba(0,0,0,.45), 0 3px 8px -2px rgba(0,0,0,.18)';
      // 皮肤参数对齐原版 props 默认值（站长「相册无边框」+「看看那个网站还有很多设置效果自行调整」）：
      // frame=0（原版默认，白框退场——face 背景 transparent、padding 0、内外圆角同值）、
      // radius=16、visible=4、depth=0.5（pile 深层微缩 1-position*depth*.03 已在 placement 里）
      var RADIUS = 16, FRAME = 0, INNER_RADIUS = RADIUS - FRAME;

      var clamp = function (v, a, b) { return Math.min(b, Math.max(a, v)); };
      var mix = function (a, b, t) { return a + (b - a) * t; };
      var noise = function (seed) { var v = Math.sin(seed * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
      // placement（原版原式）：fan=扇形（rotate 逐张 +8°、scale 逐张缩、右下角为轴展开），
      // pile=噪声散堆（x/y/rotate 三轴独立噪声）。站长定版 fan+visible=6+spread=1+tilt=0
      // （官网 demo ?autoplay=true&visible=6&tilt=0&spread=1 实测基准：deg 0/8/16/24/32/40、
      //  scale 1/0.94/…/0.70、transform-origin 0.9,0.9）
      var placement = function (position, cardIndex) {
        if (S.layout === 'fan') {
          return {
            x: 0,
            y: 0,
            rotate: position * S.spread * 8,
            scale: 1 - position * S.depth * 0.12
          };
        }
        return {
          x: (noise(cardIndex + 1) - 0.5) * S.spread * 56,
          y: (noise(cardIndex + 2) - 0.5) * S.spread * 44,
          rotate: (noise(cardIndex + 3) - 0.5) * S.spread * 40,
          scale: 1 - position * S.depth * 0.03
        };
      };

      // —— 弹簧积分器（motion/react animate 的最小替身）——
      // 两种模式：spring（半隐式欧拉一步 dt/2×2，120Hz 采样）与 tween（0.35s easeOut 渐变，
      // 供 opacity/shade 用——原版 fade 是 easeOut 渐变不是弹簧，弹簧会让透明度过冲）
      var moving = new Map(); // valueKey -> spring/tween 状态
      var rafId = 0, lastT = 0;
      function tick(now) {
        rafId = 0;
        var dt = lastT ? Math.min((now - lastT) / 1000, 0.032) : 0.008;
        lastT = now;
        lastTickAt = now; // 看门狗心跳
        var active = false;
        moving.forEach(function (mv, key) {
          if (mv.delay > 0) { mv.delay -= dt; if (mv.delay > 0) { active = true; return; } }
          if (mv.tween) {
            mv.t += dt;
            var p = Math.min(1, mv.t / mv.dur);
            var e = 1 - Math.pow(1 - p, 3); // easeOut cubic
            mv.cur = mv.from + (mv.target - mv.from) * e;
            if (p >= 1) { mv.cur = mv.target; moving.delete(key); } else active = true;
          } else {
            var h = dt / 2;
            for (var s = 0; s < 2; s++) {
              var a = -mv.k * (mv.cur - mv.target) - mv.c * mv.vel;
              mv.vel += a * h;
              mv.cur += mv.vel * h;
            }
            // restDelta 0.01 / restSpeed 0.5（原版 springFor 的静止阈值）
            if (Math.abs(mv.cur - mv.target) < 0.01 && Math.abs(mv.vel) < 0.5) {
              mv.cur = mv.target;
              moving.delete(key);
            } else active = true;
          }
          mv.apply(mv.cur);
        });
        if (active) { rafId = frame(tick); armWatchdog(); }
        else { lastT = 0; clearTimeout(watchdog); watchdog = 0; }
      }
      // 帧调度：可见走 rAF，文档隐藏走 16ms 定时器——原版依赖 motion/react 的 animate，
      // 其在后台标签页自动退化为定时器驱动（不渲染但动画照走不丢），复刻同语义。
      // 再兜一层看门狗：某些内嵌窗格/被遮挡窗口 visibilityState 仍报 visible 但 rAF 整体冻结
      //（本地 IAB 实测踩中——弹簧永远不走、卡停在初始位），260ms 没见到 tick 就切定时器驱动，
      // rAF 健康的环境零开销（看门狗只在动画进行中每 260ms 醒一次查心跳）
      var timerMode = false, lastTickAt = 0, watchdog = 0;
      function frame(fn) {
        if (timerMode || document.hidden) return setTimeout(function () { fn(performance.now()); }, 16);
        return requestAnimationFrame(fn);
      }
      function armWatchdog() {
        if (timerMode || document.hidden) return;
        clearTimeout(watchdog);
        watchdog = setTimeout(function () {
          watchdog = 0;
          if (timerMode || !moving.size) return;
          if (performance.now() - lastTickAt > 220) {
            timerMode = true; // 本环境 rAF 冻结：永久切定时器（引擎生命周期内）
            if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
            if (moving.size && !rafId) rafId = setTimeout(function () { tick(performance.now()); }, 16);
          } else if (moving.size) armWatchdog();
        }, 260);
      }
      function ensureRaf() {
        if (rafId) return;
        lastT = 0;
        rafId = frame(tick);
        armWatchdog();
      }
      // animate(values, key, springName, {velocity, delay, target, duration})
      // —— 对齐原版 springFor（speed² 缩放刚度、speed 缩放阻尼）与 fade（duration 渐变）
      function animate(values, key, kind, extra) {
        extra = extra || {};
        var k = keyOf(values, key);
        var slot = values[key];
        var target = extra.target != null ? extra.target : slot.target;
        if (S.reduceMotion) { // 0.2s easeOut 直切语义简化为即时落位（减少动态=不要过程）
          moving.delete(k);
          slot.target = target;
          slot.apply(target);
          return;
        }
        var mv;
        // delay 口径统一为毫秒（调用方 placeCard 的 o.delay 均按 ms 传：mount 错峰 position*60、
        // placeAll stagger*1000）——tick 循环按秒积分，这里 /1000 换算。旧 pile 下卡片初值≈目标值，
        // 错峰延迟未生效也看不出；fan 初值（叠直）≠目标（展开），单位不修所有延迟弹簧永不落位
        var delaySec = (extra.delay || 0) / 1000;
        if (extra.duration != null) {
          mv = { tween: true, cur: slot.cur, target: target, from: slot.cur, dur: extra.duration, t: 0, delay: delaySec, apply: slot.apply };
        } else {
          var sp = SPRINGS[kind] || SPRINGS.place;
          mv = { cur: slot.cur, target: target, vel: extra.velocity || 0, k: sp[0] * S.speed * S.speed, c: sp[1] * S.speed, delay: delaySec, apply: slot.apply };
        }
        moving.set(k, mv);
        ensureRaf();
      }
      function stopAnim(values, key) { moving.delete(keyOf(values, key)); }
      // 瞬时置位（原版 motionValue.set 语义）：z 层级跳变不走弹簧——飞行中段压层必须立刻生效
      function setValue(values, key, v) {
        stopAnim(values, key);
        values[key].target = v;
        values[key].apply(v);
      }
      function keyOf(values, key) {
        if (!values.__id) values.__id = ++uid;
        return values.__id + ':' + key;
      }
      var uid = 0;
      // getVelocity 替身：记录每帧位置供 sendToBack 的「向外速度」判定
      function velocityOf(values, axis) {
        var mv = moving.get(keyOf(values, axis));
        return mv ? mv.vel : 0;
      }

      // —— 值与 DOM ——
      // 槽位池模型（2026-10-16 卡顿治理）：只为扇形可见位建 SLOTS 张卡（大模糊阴影+will-change
      // 合成层是牌堆主要绘制开销，此前 54 张卡全量常驻=54 个合成层+52 张永不显示的 img）。
      // order 只存槽位下标（0..SLOTS-1），翻牌转槽位序；位置 p 显示的照片=imgs[(base+p)%count]，
      // base 每翻一张 +1——飞行卡离堆瞬间（clearOfPile）才换图源，肉眼不可见。
      var SLOTS = Math.min(S.visible, S.count);
      var base = 0;
      var order = [];
      for (var oi = 0; oi < SLOTS; oi++) order.push(oi);
      var valuesMap = {};   // 槽位下标 -> values（13 项里本复刻用 x/y/rotate/scale/tiltX/tiltY/spin/lift/z/opacity/shade，grab 不需要——倾斜原点直接用卡中心）
      var els = {};         // 槽位下标 -> 外层卡元素
      var flying = {};      // 槽位下标 -> flight {turned, swapped}
      var drag = null;
      var destroyed = false;
      // 照片预载缓存：url -> Promise<Image>。以 onload 为主闸（位图数据到手、再赋给卡内 img
      // 时浏览器走解码缓存，基本零停顿）；decode() 仅竞速加速——实测部分内嵌窗格 decode()
      // promise 永悬不 resolve（onload 都到了 decode 仍 pending，IAB 环境怪癖），拿它当唯一
      // 闸门会让首图永远不上屏。超时 1.5s 兜底放行（此时 src 赋值顶多退化为原生行为，绝不卡死）
      var decodeCache = {};
      function decodedImg(url) {
        if (!decodeCache[url]) {
          decodeCache[url] = new Promise(function (resolve) {
            var pre = new Image();
            var done = false;
            var settle = function () { if (!done) { done = true; resolve(pre); } };
            pre.onload = settle;
            pre.onerror = settle;
            pre.src = url;
            if (pre.decode) pre.decode().then(settle, settle);
            setTimeout(settle, 1500);
          });
        }
        return decodeCache[url];
      }
      // 槽位换图源（logical=imgs 下标）：src 相同零开销；换图走预解码位图 + 120ms 交叉淡入——
      // 直接 setAttribute('src') 在浏览器解码大图前会渲染空白帧（深色页里叠出黑闪，站长报
      // 「每次加载卡片都是黑色然后才显示图片」），decode() 保证新图上屏即完整
      function slotSetImg(slot, logical) {
        var el = els[slot];
        if (!el || !imgs[logical]) return;
        var im = el.querySelector('img');
        if (!im) return;
        var next = imgs[logical];
        if (im.getAttribute('src') === next.url) return;
        im.alt = next.name || '';
        decodedImg(next.url).then(function (pre) {
          if (destroyed || els[slot] !== el) return;
          if (im.getAttribute('src') === next.url) return; // 连翻时槽位可能已再次换图
          im.setAttribute('src', next.url);
          // 交叉淡入：透明度 0→1 一次过渡（120ms，CSS transition 驱动），
          // 消掉旧图→新图切换瞬间的空白帧感
          im.style.transition = 'none';
          im.style.opacity = '0';
          void im.offsetWidth;
          im.style.transition = 'opacity 120ms ease-out';
          im.style.opacity = '1';
          el.classList.remove('ys-img-loading');
        });
        el.classList.add('ys-img-loading');
      }

      host.classList.add('yhuo-stack');
      host.setAttribute('tabindex', '0');
      host.setAttribute('role', 'group');
      host.setAttribute('aria-label', '相册牌堆：点击或拖动翻牌');

      function makeValues(i) {
        var pos = Math.max(0, order.indexOf(i));
        var start = placement(S.reduceMotion ? Math.min(pos, S.visible - 1) : 0, i);
        var el = els[i];
        var v = {
          x: { cur: start.x }, y: { cur: start.y }, rotate: { cur: start.rotate }, scale: { cur: start.scale },
          tiltX: { cur: 0 }, tiltY: { cur: 0 }, spin: { cur: 0 }, lift: { cur: 1 },
          z: { cur: SLOTS - pos }, opacity: { cur: pos < S.visible ? 1 : 0 }, shade: { cur: 0 }
        };
        var apply = function (key) {
          return function (val) {
            v[key].cur = val;
            if (!el || destroyed) return;
            if (key === 'z') el.style.zIndex = Math.round(val);
            else if (key === 'opacity') el.style.opacity = val;
            else if (key === 'shade') shadeEl.style.opacity = val;
            else {
              v.__t = true;
              el.style.transform = 'translate3d(' + v.x.cur + 'px,' + v.y.cur + 'px,0) rotate(' + v.rotate.cur + 'deg) scale(' + v.scale.cur + ')';
              faceEl.style.transform = 'perspective(800px) rotateX(' + v.tiltX.cur + 'deg) rotateY(' + v.tiltY.cur + 'deg) rotate(' + v.spin.cur + 'deg) scale(' + v.lift.cur + ')';
            }
          };
        };
        var shadeEl = el ? el.querySelector('.ys-shade') : null;
        var faceEl = el ? el.querySelector('.ys-face') : null;
        Object.keys(v).forEach(function (key) {
          if (!v[key] || v[key].apply) return;
          v[key].apply = apply(key);
          v[key].target = v[key].cur;
        });
        return v;
      }
      function valuesFor(i) {
        if (!valuesMap[i]) valuesMap[i] = makeValues(i);
        return valuesMap[i];
      }
      function setT(values, key, target) { values[key].target = target; return target; }

      // placeCard（原版原逻辑：shown 钳到 visible-1；shade= shown*depth*.14*（1-lift））
      function placeCard(index, position, o) {
        o = o || {};
        var shown = Math.min(position, S.visible - 1);
        var target = placement(shown, index);
        if (o.lift > 0 && shown > 0) {
          var ahead = placement(shown - 1, index);
          target.x = mix(target.x, ahead.x, o.lift);
          target.y = mix(target.y, ahead.y, o.lift);
          target.rotate = mix(target.rotate, ahead.rotate, o.lift);
          target.scale = mix(target.scale, ahead.scale, o.lift);
        }
        var values = valuesFor(index);
        var delay = o.delay || 0;
        var vel = o.velocity || null;
        var kind = o.kind || 'place';
        setT(values, 'x', target.x); setT(values, 'y', target.y);
        setT(values, 'rotate', target.rotate); setT(values, 'scale', target.scale);
        animate(values, 'x', kind, vel ? { velocity: vel[0], delay: delay } : { delay: delay });
        animate(values, 'y', kind, vel ? { velocity: vel[1], delay: delay } : { delay: delay });
        animate(values, 'rotate', kind, { delay: delay });
        animate(values, 'scale', kind, { delay: delay });
        settleFace(values, delay);
        setT(values, 'opacity', position < S.visible ? 1 : 0);
        setT(values, 'shade', Math.min(0.6, shown * S.depth * 0.14 * (1 - (o.lift || 0))));
        // opacity/shade 走 0.35s easeOut 渐变（原版 fade）非弹簧；reduced-motion 即时落位
        animate(values, 'opacity', null, { target: values.opacity.target, delay: delay, duration: S.reduceMotion ? null : 0.35 / S.speed });
        animate(values, 'shade', null, { target: values.shade.target, delay: delay, duration: S.reduceMotion ? null : 0.35 / S.speed });
        if (!o.keepZ) setValue(values, 'z', SLOTS - position); // z 层级瞬时置位（原版 values.z.set）
      }
      function settleFace(values, delay) {
        ['tiltX', 'tiltY', 'spin'].forEach(function (k) { setT(values, k, 0); });
        setT(values, 'lift', 1);
        animate(values, 'tiltX', 'face', { delay: delay });
        animate(values, 'tiltY', 'face', { delay: delay });
        animate(values, 'spin', 'face', { delay: delay });
        animate(values, 'lift', 'face', { delay: delay });
      }
      function placeAll(o) {
        o = o || {};
        order.forEach(function (index, position) {
          var flight = flying[index];
          if (flight && !flight.turned) return;
          if (drag && drag.moved && drag.card === index) return;
          placeCard(index, position, {
            delay: (position * (o.stagger || 0) * 1000) || 0,
            lift: position > 0 ? o.lift || 0 : 0,
            kind: flight ? 'tuck' : (index === o.released ? 'settle' : o.kind || 'place'),
            velocity: index === o.released ? o.velocity : null,
            keepZ: !!flight
          });
        });
      }

      // sendToBack（原版原逻辑：掷出→rAF 监听离堆→tuck 归位→land 恢复 z；1500ms 兜底）。
      // 槽位池版：转的是槽位序（不重建卡），飞行槽在离堆瞬间换上新图源（此刻它在堆外不可见）
      function sendToBack(direction, velocity) {
        if (destroyed || order.length < 2) return;
        var top = order[0];
        if (flying[top]) return;
        var nextLogical = (base + SLOTS) % S.count; // 本次转到最底的槽位接下来显示的照片
        var next = order.slice(1).concat([top]);
        if (S.reduceMotion) { order = next; base++; slotSetImg(top, nextLogical); placeAll({}); return; }
        // 出牌方向：原版 direction || EXITS[layout] || noise 圆周——fan 向右上飞出（[1,-0.3]），
        // pile 沿伪随机圆周
        var EXIT_DIRS = { fan: [1, -0.3], cascade: [0.8, 0.6], deck: [0, 1] };
        var dir = direction || EXIT_DIRS[S.layout];
        var dx = dir ? dir[0] : Math.cos(noise(top + 9) * 6.283);
        var dy = dir ? dir[1] : Math.sin(noise(top + 9) * 6.283);
        var len = Math.hypot(dx, dy) || 1; dx /= len; dy /= len;
        var bounds = host.getBoundingClientRect();
        var w = bounds.width || 240, h = bounds.height || 240;
        var clearance = Math.min(w / Math.max(Math.abs(dx), 0.01), h / Math.max(Math.abs(dy), 0.01));
        var home = placement(0, top);
        var travel = clearance * 1.12 + 40;
        var outX = home.x + dx * travel, outY = home.y + dy * travel;
        var values = valuesFor(top);
        var flight = { turned: false, swapped: false };
        flying[top] = flight;
        setValue(values, 'z', SLOTS + 1); // 飞行卡浮到最上层（原版 values.z.set）
        setT(values, 'x', outX); setT(values, 'y', outY);
        animate(values, 'x', 'fling', velocity ? { velocity: velocity[0] } : {});
        animate(values, 'y', 'fling', velocity ? { velocity: velocity[1] } : {});
        settleFace(values, 0);
        order = next;
        base++;
        placeAll({}); // 其余槽位按新次序前移落位（原版 order 变更触发的 layout effect → placeAll）
        var span = Math.max(Math.hypot(outX - values.x.cur, outY - values.y.cur), 1);
        var landed = false;
        // 离堆瞬间换图：此刻飞行槽在堆外（或透明），新图源不可见；tuck 归位时带的就是新照片
        var swapImg = function () {
          if (flight.swapped) return;
          flight.swapped = true;
          slotSetImg(top, nextLogical);
        };
        var turn = function () {
          flight.turned = true;
          swapImg();
          var pos = order.indexOf(top);
          if (pos >= 0) placeCard(top, pos, { kind: 'tuck', keepZ: !landed });
        };
        var land = function () {
          landed = true;
          swapImg();
          if (flying[top] === flight) delete flying[top];
          var pos = order.indexOf(top);
          if (pos >= 0) setValue(values, 'z', SLOTS - pos);
        };
        var fallback = setTimeout(function () {
          swapImg();
          if (!flight.turned) turn();
          if (!landed) land();
        }, 1500 / S.speed);
        var clearOfPile = function () {
          var el = els[top];
          if (!el) return true;
          var mine = el.getBoundingClientRect();
          for (var idx in els) {
            var i = +idx;
            if (i === top || flying[i] || valuesFor(i).opacity.cur < 0.5) continue;
            var box = els[i].getBoundingClientRect();
            if (mine.left < box.right && mine.right > box.left && mine.top < box.bottom && mine.bottom > box.top) return false;
          }
          return true;
        };
        var watch = function () {
          if (destroyed || (flight.turned && landed)) { clearTimeout(fallback); return; }
          var vx = velocityOf(values, 'x'), vy = velocityOf(values, 'y');
          var outward = vx * dx + vy * dy;
          if (!flight.turned && (Math.hypot(outX - values.x.cur, outY - values.y.cur) <= span * 0.06 || outward < 0)) turn();
          if (!landed && (clearOfPile() || (flight.turned && outward < 0))) { swapImg(); land(); }
          setTimeout(watch, 16); // 后台窗格 rAF 冻结也照常工作（原版 rAF watch 同样依赖 motion 的定时器退化）
        };
        setTimeout(watch, 16);
      }

      // lean（原版原式： sideways/upward 混合速度与位移，tilt 上限、spin ±6°）
      function lean() {
        if (S.reduceMotion || !drag) return;
        var values = valuesFor(drag.card);
        var offsetX = values.x.cur - drag.homeX, offsetY = values.y.cur - drag.homeY;
        var sideways = clamp(drag.vx / LEAN_SPEED, -1, 1) * 0.7 + clamp(offsetX / LEAN_REACH, -1, 1) * 0.3;
        var upward = clamp(-drag.vy / LEAN_SPEED, -1, 1) * 0.7 + clamp(-offsetY / LEAN_REACH, -1, 1) * 0.3;
        setT(values, 'tiltY', sideways * S.tilt); setT(values, 'tiltX', upward * S.tilt);
        setT(values, 'spin', clamp(offsetX / LEAN_REACH, -1, 1) * 6);
        animate(values, 'tiltY', 'lean', {}); animate(values, 'tiltX', 'lean', {});
        animate(values, 'spin', 'lean', {});
      }

      function releaseVelocity(samples, time) {
        var recent = samples.filter(function (s) { return time - s[2] <= 100; });
        if (recent.length < 2) return [0, 0];
        var first = recent[0], last = recent[recent.length - 1];
        var elapsed = Math.max((last[2] - first[2]) / 1000, 0.008);
        return [(last[0] - first[0]) / elapsed, (last[1] - first[1]) / elapsed];
      }

      function onDown(event) {
        if (destroyed || event.button !== 0 || drag) return;
        var index = +event.currentTarget.getAttribute('data-idx');
        if (order[0] !== index || flying[index]) return;
        var values = valuesFor(index);
        var home = placement(0, index);
        if (!S.reduceMotion) { setT(values, 'lift', PRESS_SCALE); animate(values, 'lift', 'press', {}); }
        drag = {
          card: index, id: event.pointerId, element: event.currentTarget,
          startX: event.clientX, startY: event.clientY,
          originX: 0, originY: 0, homeX: home.x, homeY: home.y,
          vx: 0, vy: 0, idle: 0, moved: false, progress: 0,
          samples: [[event.clientX, event.clientY, event.timeStamp]]
        };
        if (event.pointerType === 'mouse') event.preventDefault();
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
        window.addEventListener('pointercancel', onUp);
      }
      function onMove(event) {
        if (!drag || event.pointerId !== drag.id) return;
        var dx = event.clientX - drag.startX, dy = event.clientY - drag.startY;
        var values = valuesFor(drag.card);
        if (!drag.moved) {
          if (Math.hypot(dx, dy) < CLICK_SLOP) return;
          drag.moved = true;
          stopAnim(values, 'x'); stopAnim(values, 'y');
          drag.originX = values.x.cur - dx; drag.originY = values.y.cur - dy;
          try { drag.element.setPointerCapture(drag.id); } catch (e) {}
          host.classList.add('dragging');
        }
        setT(values, 'x', drag.originX + dx); setT(values, 'y', drag.originY + dy);
        values.x.apply(values.x.cur); values.y.apply(values.y.cur); // 拖拽直控（setT 只改 target，cur 由 apply 落）
        drag.samples.push([event.clientX, event.clientY, event.timeStamp]);
        if (drag.samples.length > 12) drag.samples.shift();
        var rv = releaseVelocity(drag.samples, event.timeStamp);
        drag.vx = rv[0]; drag.vy = rv[1];
        lean();
        clearTimeout(drag.idle);
        drag.idle = setTimeout(function () {
          if (!drag || dragRef() !== drag) return;
          drag.vx = 0; drag.vy = 0; lean();
        }, 70);
        var progress = clamp(Math.hypot(dx, dy) / Math.max(S.threshold, 1), 0, 1);
        if (Math.abs(progress - drag.progress) > 0.02) {
          drag.progress = progress;
          placeAll({ lift: progress * 0.4, kind: 'settle' });
        }
      }
      function dragRef() { return drag; }
      function onUp(event) {
        if (!drag || event.pointerId !== drag.id) return;
        var d = drag;
        drag = null;
        clearTimeout(d.idle);
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
        try { d.element.releasePointerCapture(d.id); } catch (e) {}
        host.classList.remove('dragging');
        var values = valuesFor(d.card);
        if (!d.moved) {
          if (event.type === 'pointerup') {
            // 顶卡单击=展开照片墙（站长定版：点牌堆进相册，翻牌让位给拖拽/键盘）；
            // opts.onOpen 未接的裸引擎仍走原版点击翻牌。点露出卡角不展开（onDown 只认顶卡）
            if (S.onOpen) { settleFace(values, 0); S.onOpen(); }
            else sendToBack(null);
          }
          else settleFace(values, 0);
          return;
        }
        var dx = event.clientX - d.startX, dy = event.clientY - d.startY;
        var rv = releaseVelocity(d.samples, event.timeStamp);
        var vx = rv[0], vy = rv[1];
        var distance = Math.hypot(dx, dy), pace = Math.hypot(vx, vy);
        var flick = pace > FLICK_SPEED && distance > 16 && vx * dx + vy * dy > 0;
        if (event.type === 'pointerup' && S.count > 1 && (distance > S.threshold || flick)) {
          sendToBack(pace > 300 ? [vx, vy] : [dx, dy], [vx, vy]);
        } else {
          placeAll({ released: d.card, velocity: [clamp(vx, -3000, 3000), clamp(vy, -3000, 3000)] });
        }
      }
      function onKeyDown(event) {
        if (['ArrowRight', 'ArrowDown', 'Enter', ' '].indexOf(event.key) >= 0) {
          event.preventDefault();
          sendToBack(null);
        }
      }

      // （无 autoplay：原版默认 autoplay=false，站长定版「相册封面不要自动切换」——
      //   封面翻牌只由点击/拖拽/键盘驱动；曾补的站点版定时翻牌整环拆除）

      // —— 构建 DOM（槽位池：只建 SLOTS 张卡，初始图源=base 起的照片环）——
      // 首挂不直接 setAttribute('src')（解码前空白帧=黑闪），走同一 decode() 链路：
      // 卡先带 ys-img-loading 底色兜底，位图解好再上屏淡入
      for (var si = 0; si < SLOTS; si++) {
        var img = imgs[(base + si) % S.count];
        var card = document.createElement('div');
        card.className = 'ys-card ys-img-loading';
        card.setAttribute('data-idx', si);
        card.style.zIndex = SLOTS - si;
        // fan 布局的旋转轴（原版 ORIGINS.fan=[0.9,0.9]，官网实测右下角 207,207@230 容器）
        if (S.layout === 'fan') card.style.transformOrigin = '90% 90%';
        var face = document.createElement('div');
        face.className = 'ys-face';
        face.style.borderRadius = RADIUS + 'px';
        face.style.padding = FRAME + 'px';
        face.style.backgroundColor = FRAME > 0 ? (opts.faceColor || 'var(--card)') : 'transparent';
        face.style.boxShadow = SHADOW;
        var content = document.createElement('div');
        content.className = 'ys-content';
        content.style.borderRadius = INNER_RADIUS + 'px';
        var el = document.createElement('img');
        el.alt = img.name || '';
        el.decoding = 'async';
        el.draggable = false;
        el.addEventListener('dragstart', function (e) { e.preventDefault(); });
        decodedImg(img.url).then((function (slotIdx, slotCard, slotImg) {
          // （si 是 ES5 var——闭包共享循环末值；IIFE 在此只为捕获本次迭代的下标/卡/img，
          // 必须【返回】真正的回调交给 then 调用——若把回调本体立即执行，ready 是 undefined、
          // then(undefined) 空转，src 永不赋值）
          return function (ready) {
            if (destroyed || els[slotIdx] !== slotCard) return;
            if (!slotImg.getAttribute('src')) {
              slotImg.src = ready.src;
              void slotImg.offsetWidth;
              slotImg.style.transition = 'opacity 120ms ease-out';
              slotImg.style.opacity = '1';
              slotCard.classList.remove('ys-img-loading');
            }
          };
        })(si, card, el));
        content.appendChild(el);
        var shade = document.createElement('div');
        shade.className = 'ys-shade';
        shade.style.borderRadius = RADIUS + 'px';
        face.appendChild(content);
        face.appendChild(shade);
        card.appendChild(face);
        // 卡面点击不冒泡到 entry（否则点牌堆=翻牌的同时又触发「展开照片墙」）；
        // 点到下层露出卡角也不展开（只顶卡响应翻牌，其余点击静默）
        card.addEventListener('click', function (e) { e.stopPropagation(); });
        card.addEventListener('pointerdown', onDown);
        host.appendChild(card);
        els[si] = card;
      }
      host.addEventListener('keydown', onKeyDown); // 键盘挂在 root（原版挂 stack 容器，tabIndex=0）

      function mount() {
        order.forEach(function (index, position) {
          placeCard(index, position, { delay: position * 60, kind: 'place' });
        });
      }
      // 首帧落位：直接 mount（placeCard 首次调用时 apply 已可用，clearance 在 sendToBack 时才量，
      // 届时布局早已稳定——无「刚插入 DOM 量不到」问题）
      mount();
      if (document.hidden) { // 离页渲染（后台标签页打开相册）：撤掉入场错峰直接静态落位
        order.forEach(function (index, position) {
          var v = valuesFor(index);
          var shown = Math.min(position, S.visible - 1);
          var t = placement(shown, index);
          ['x', 'y', 'rotate', 'scale'].forEach(function (k) {
            v[k].target = v[k].cur = t[k]; v[k].apply(t[k]);
          });
          v.opacity.target = v.opacity.cur = position < S.visible ? 1 : 0;
          v.opacity.apply(v.opacity.cur);
          v.shade.target = v.shade.cur = Math.min(0.6, shown * S.depth * 0.14);
          v.shade.apply(v.shade.cur);
        });
      }

      return {
        host: host,
        // 展开照片墙前调用：结算拖拽/飞行（卡瞬回堆内），防发牌起点量到飞行中的卡。
        // 槽位池版顺带做全环复位：牌序回 base=0 初态、图源按新序重映射（收场后牌堆
        // 回到开场那张照片，与照片墙第一张对齐——旧全量卡模型下序号不重排无所谓，
        // 池模型里 base 停在中途会让下次展开从半截照片序开始）
        settle: function () {
          if (drag) {
            var d = drag; drag = null;
            clearTimeout(d.idle);
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', onUp);
            window.removeEventListener('pointercancel', onUp);
            try { d.element.releasePointerCapture(d.id); } catch (e) {}
            host.classList.remove('dragging');
          }
          // 飞行中的卡立即结算（清 flight 标记后按新序落位）；再把所有卡瞬移归位——
          // placeAll 的弹簧归位会跟发牌动画叠跑，此处必须瞬时
          Object.keys(flying).forEach(function (k) { delete flying[+k]; });
          base = 0;
          order = [];
          for (var ri = 0; ri < SLOTS; ri++) order.push(ri);
          order.forEach(function (index, position) {
            var shown = Math.min(position, S.visible - 1);
            slotSetImg(index, position % S.count);
            var t = placement(shown, index);
            var v = valuesFor(index);
            ['x', 'y', 'rotate', 'scale'].forEach(function (k2) {
              moving.delete(keyOf(v, k2));
              v[k2].target = v[k2].cur = t[k2];
              v[k2].apply(t[k2]);
            });
            v.tiltX.target = v.tiltX.cur = 0; v.tiltX.apply(0);
            v.tiltY.target = v.tiltY.cur = 0; v.tiltY.apply(0);
            v.spin.target = v.spin.cur = 0; v.spin.apply(0);
            v.lift.target = v.lift.cur = 1; v.lift.apply(1);
            v.opacity.target = v.opacity.cur = position < S.visible ? 1 : 0;
            v.opacity.apply(v.opacity.cur);
            v.shade.target = v.shade.cur = Math.min(0.6, shown * S.depth * 0.14);
            v.shade.apply(v.shade.cur);
            v.z.target = v.z.cur = SLOTS - position;
            v.z.apply(v.z.cur);
          });
        },
        isDragging: function () { return !!drag; },
        destroy: function () {
          destroyed = true;
          clearTimeout(watchdog);
          if (rafId) {
            if (timerMode) clearTimeout(rafId);
            else cancelAnimationFrame(rafId);
            rafId = 0;
          }
          moving.clear();
          window.removeEventListener('pointermove', onMove);
          window.removeEventListener('pointerup', onUp);
          window.removeEventListener('pointercancel', onUp);
          if (drag && drag.element) {
            try { drag.element.releasePointerCapture(drag.id); } catch (e) {}
          }
          drag = null;
        }
      };
    }

    function albumGroups() {
      var groups = [];
      var byName = {};
      var ungrouped = null;
      // 角色主题过滤（站长定版 2026-10-16「角色主题下不显示非当前角色的其他角色相册但要显示默认相册」）：
      // 角色主题（denia/aemeath，同 THEME_VIDEO_RE 前缀先例）下只保留「未分组相册 + 相册名以该角色
      // 前缀开头的组」，其他角色的组不渲染。数据层 albumImgs 保持全量（收藏跳转/灯箱全局索引不动），
      // 只在渲染层滤组；普通主题（terracotta 等非角色主题）不过滤全部显示。中英文前缀都认
      //（相册名「达妮娅 · 官方」「denia fanart」都能命中）
      var accent = document.documentElement.getAttribute('data-accent') || 'terracotta';
      albumThemeRendered = accent;
      var themePrefixes = CHAR_THEME_ALBUM_PREFIX[accent] || null;
      var lowerPrefixes = themePrefixes ? themePrefixes.map(function (p) { return p.toLowerCase(); }) : null;
      var albumKeptForTheme = function (name) {
        if (!lowerPrefixes) return true;
        var n = (name || '').toLowerCase();
        if (!n) return true; // 未分组=默认相册，恒显示
        for (var pi = 0; pi < lowerPrefixes.length; pi++) {
          if (n.indexOf(lowerPrefixes[pi]) === 0) return true;
        }
        return false;
      };
      albumImgs.forEach(function (img) {
        var a = img.album || '';
        if (!a) {
          if (!ungrouped) { ungrouped = { title: '', imgs: [], named: false }; groups.unshift(ungrouped); }
          ungrouped.imgs.push(img);
        } else {
          if (!albumKeptForTheme(a)) return; // 非当前角色主题的相册：整组不进渲染清单
          if (!byName[a]) { byName[a] = { title: a, imgs: [], named: true }; groups.push(byName[a]); }
          byName[a].imgs.push(img);
        }
      });
      if (!groups.length) groups.push({ title: '全部照片', imgs: [], named: false });
      if (ungrouped) ungrouped.title = groups.length > 1 ? '未分组' : '全部照片';
      // 相册组按后台排序呈现（2026-10-03）：albums.sort_order 经 /api/playlist albums 字段下发；
      // 未分组（named=false）恒在最前，顺序表里没有的相册保持出现序兜底
      if (albumOrderNames && albumOrderNames.length) {
        var fixed = groups.filter(function (g) { return !g.named; });
        var named = groups.filter(function (g) { return g.named; });
        named.sort(function (a, b) {
          var ia = albumOrderNames.indexOf(a.title); if (ia === -1) ia = 9999;
          var ib = albumOrderNames.indexOf(b.title); if (ib === -1) ib = 9999;
          return ia - ib;
        });
        groups = fixed.concat(named);
      }
      return groups;
    }

    // 灯箱：index 按 albumImgs 全局顺序（跨相册连续翻页，与旧版一致）
    function albumLbPath() {
      var img = albumImgs[albumLbIndex];
      return img ? img.url : null;
    }
    function albumLbUpdate() {
      var lbCounter = document.getElementById('lbCounter');
      var lbPrev = document.getElementById('lbPrev');
      var lbNext = document.getElementById('lbNext');
      var lbFav = document.getElementById('lbFav');
      var many = albumImgs.length > 1;
      if (lbCounter) lbCounter.textContent = many ? (albumLbIndex + 1) + ' / ' + albumImgs.length : '';
      if (lbPrev) lbPrev.hidden = !many;
      if (lbNext) lbNext.hidden = !many;
      if (lbFav) {
        var on = !!(albumLbPath() && favHas(albumLbPath()));
        lbFav.classList.toggle('faved', on);
        lbFav.setAttribute('aria-pressed', on ? 'true' : 'false');
      }
    }
    function albumLbOpen(i) {
      var lightbox = document.getElementById('lightbox');
      var lightboxImg = document.getElementById('lightboxImg');
      if (!lightbox || !lightboxImg || !albumImgs.length) return;
      albumLbIndex = i;
      lightboxImg.src = albumImgs[albumLbIndex].url;
      albumLbUpdate();
      lightbox.hidden = false;
      void lightbox.offsetWidth; // 触发重排以启用过渡动画
      lightbox.classList.add('show');
    }
    function albumLbStep(delta) {
      var lightbox = document.getElementById('lightbox');
      var lightboxImg = document.getElementById('lightboxImg');
      // 灯箱没开着不翻页：否则相册页按 ←/→（键盘滚屏/搜索输入框里移光标）会给隐藏 img 换 src 白拉大图。
      // 用 .show 判据兼盖关闭动画那 250ms（hidden 要等动画播完才置 true）
      if (!lightbox || lightbox.hidden || !lightbox.classList.contains('show')) return;
      if (!lightboxImg || albumImgs.length < 2) return;
      albumLbIndex = (albumLbIndex + delta + albumImgs.length) % albumImgs.length;
      lightboxImg.src = albumImgs[albumLbIndex].url;
      albumLbUpdate();
    }
    function albumLbClose() {
      var lightbox = document.getElementById('lightbox');
      if (!lightbox || lightbox.hidden) return;
      lightbox.classList.remove('show');
      setTimeout(function () { lightbox.hidden = true; }, 250);
    }

    function albumRender() {
      var list = document.getElementById('albumList');
      var empty = document.getElementById('albumEmpty');
      if (!list) return;
      hidePageSkel('albumSkel'); // 数据已到（含空库）：撤掉静态骨架
      albumStopCycles();
      list.innerHTML = '';
      var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      var groups = albumGroups();
      var total = albumImgs.length;
      if (empty) {
        empty.hidden = total > 0;
        if (!total) empty.textContent = '相册里还没有照片。在后台「图片」页上传（可分组到相册），这里就会展示。';
      }
      if (!total) return;
      var idxOf = {}; // url → 全局下标（灯箱索引），替代每张 indexOf 的 O(n²) 扫描
      albumImgs.forEach(function (im, i) { if (!(im.url in idxOf)) idxOf[im.url] = i; });
      groups.forEach(function (group) {
        var entry = document.createElement('div');
        entry.className = 'album-entry';

        // 牌堆封面：reactbits Stack 引擎（pile 散落+点击/拖拽/键盘翻牌，无自动切换），整组照片进堆。
        // 卡片 DOM 由引擎自建（只渲染 visible=4 张），stack 只提供容器与徽章
        var cover = document.createElement('div');
        cover.className = 'album-cover';
        var stack = document.createElement('div');
        stack.className = 'album-stack';
        var badge = document.createElement('div');
        badge.className = 'album-count-badge';
        badge.textContent = group.imgs.length + ' 张';
        stack.appendChild(badge);
        var info = document.createElement('div');
        info.className = 'album-info';
        info.setAttribute('role', 'button');
        info.setAttribute('tabindex', '0');
        info.setAttribute('aria-label', '展开「' + group.title + '」照片墙');
        var h3 = document.createElement('h3');
        h3.textContent = group.title;
        var p = document.createElement('p');
        p.textContent = '点击展开照片墙';
        info.appendChild(h3);
        info.appendChild(p);
        cover.appendChild(stack);
        cover.appendChild(info);

        // 照片墙：拍立得白框卡，点击开灯箱
        var photos = document.createElement('div');
        photos.className = 'album-photos';
        var inner = document.createElement('div');
        inner.className = 'album-photos-inner';
        var wall = document.createElement('div');
        wall.className = 'wall';
        group.imgs.forEach(function (img) {
          var gi = idxOf[img.url] != null ? idxOf[img.url] : 0;
          var item = document.createElement('div');
          item.className = 'wall-item';
          item.style.setProperty('--tilt', (((gi * 47) % 17) - 8) + 'deg'); // 旧版同款伪随机倾斜
          var frame = document.createElement('div');
          frame.className = 'frame';
          var wrap = document.createElement('div');
          wrap.className = 'img-wrap';
          var el = document.createElement('img');
          el.src = img.url;
          el.alt = img.name || '';
          el.loading = 'lazy';
          el.decoding = 'async'; // 同上：照片墙错落入场期间不让解码抢主线程
          // 照片统一 4:3 宽幅取景（site.css .wall-item .img-wrap，站长定版 2026-10-02），
          // 不再按横竖分档挂 portrait 类（原横 4:3/竖 4:5 两档并存导致格子有宽有矮）
          wrap.appendChild(el);
          frame.appendChild(wrap);
          item.appendChild(frame);
          item.addEventListener('click', function (e) {
            e.stopPropagation(); // 点照片开灯箱，别冒泡成收起相册
            albumLbOpen(gi);
          });
          wall.appendChild(item);
        });
        inner.appendChild(wall);
        photos.appendChild(inner);

        entry.appendChild(cover);
        entry.appendChild(photos);
        entry.addEventListener('click', function () { albumToggleEntry(entry, wall); });
        list.appendChild(entry);

        // 牌堆引擎挂载 + 展开接线。点击语义（2026-10-16 站长定版「点牌堆展开、拖拽翻牌」）：
        // 顶卡单击=展开照片墙（引擎 onOpen 回调→albumToggleEntry）、拖拽/键盘=翻牌；
        // 点到下层露出卡角静默（onDown 只认顶卡）；标题区=开合（自带接线，stopPropagation
        // 防止把刚收起的又展开）。卡 click 不冒泡到 entry（老规则保留，双保险防重复触发）。
        stack.classList.add('ys-root');
        // 站长定版参数（官网 demo ?autoplay=true&visible=6&tilt=0&spread=1 的形态，autoplay 已撤）：
        // fan 扇形 + 6 张可见 + spread=1（每张 +8°）+ tilt=0（拖拽无 3D 倾斜）；
        // onOpen=顶卡单击展开照片墙（2026-10-16 站长拍板「点牌堆展开、拖拽翻牌」——
        // 翻牌手势从单击改为拖拽/键盘，标题区开合行为不变）
        var engine = albumStackCreate(stack, group.imgs, {
          visible: 6, tilt: 0, spread: 1,
          onOpen: function () { albumToggleEntry(entry, wall); }
        });
        albumStacks.push(engine);
        entry.__stackEngine = engine; // 展开照片墙前 settle 用（albumToggleEntry）
        info.addEventListener('click', function (e) {
          e.stopPropagation(); // 标题热区自己开合，别让冒泡把刚收起的又展开
          albumToggleEntry(entry, wall);
        });
        info.addEventListener('keydown', function (e) {
          if (e.key !== 'Enter' && e.key !== ' ') return;
          e.preventDefault();
          albumToggleEntry(entry, wall);
        });
      });
    }

    // 展开后的滚动锚定：瞬时滚（站长要求「显示在最上面」——不要平滑滚下去的漂移感，
    // behavior:'instant' 压过全局 scroll-behavior:smooth）+ 头部胶囊高度补偿
    // （scrollIntoView 对齐视口 0 会被 fixed 头遮住，回退 96px 与子页 main padding-top 同源）
    function albumScrollToEntry(entry) {
      entry.scrollIntoView({ block: 'start', behavior: 'instant' });
      window.scrollBy({ top: -96, behavior: 'instant' });
    }

    // 收回最后一步（照片淡出 200ms 后调用；快速连点/离页也会立即执行它兜底）：
    // 一次性收起布局（高度仍不参与动画）+ 之前退场的相册浮回 + 焦点锚回被收回的相册
    function albumCollapseFinish(list, wall, entry) {
      clearTimeout(albumCollapseTimer);
      albumCollapseTimer = null;
      // 代际守卫：只对发起本轮收回的状态收尾。定时器被后台节流拉长后，晚到触发时相册可能已被
      // 重新展开——此时直接丢弃（防误收新展开）；收尾先行的立即完成路径不受影响（同一轮次）
      if (albumCollapsing !== wall) { albumCollapsing = null; return; }
      albumCollapsing = null;
      // 收尾归位（站长五报「收回后抽搐」→ 六报「还是会顿」的根治）：摘 expanded 的瞬间牌堆封面
      // 从「整行展开位的行中心」瞬移到「网格格子的格中心」，瞬时 scrollIntoView 再叠一跳——
      // 两次跳变即顿挫感。FLIP 顺序是关键：**旧位必须在类摘除（布局切换）之前量**——
      // 上一版把两次测量都放在布局切换之后（first==last、位移恒 0），动画从未播放，
      // 用户看到的仍是裸瞬移。正确序列：量旧位 → 滚动校正（在旧布局上）→ 切布局 →
      // 量新位 → 封面挂反向位移平滑归零——瞬移与滚动跳变全被吸进一条「牌堆滑回格子」。
      var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      // FLIP 目标必须是居中的视觉主体 .album-stack——不能量 .album-cover 盒子（它占满条目宽度、
      // 左缘对齐条目起点），按盒子左缘算位移会整体偏大：牌堆先被甩到第一个格子再滑回自己格子
      // （站长七报「出现在第一个相册位置上再瞬移回去」即此）
      var cover = entry.querySelector('.album-stack');
      var first = (!reduceMotion && cover) ? cover.getBoundingClientRect() : null; // 旧位（展开时堆的居中位置）
      // 卡片背景「满屏 → 格子」的高度回落（站长定版 2026-10-02：收回要有过程、页面不瞬间失去滚动）：
      // 收回开始时 JS 给列表锁了「视口底沿」级的 min-height 撑住卡片背景与页面高度（防高度收拢
      // 中途触发滚动钳制把画面上拽）；这里先把当前列表高度锁死再摘类——布局切换与变短压进同一帧，
      // 随后量自然高、把滚动一次性落到终态安全位、高度过渡回落。滚动放在量新位之前做：
      // FLIP 的 first/last 都按视口坐标算，这次滚动连同布局切换一起被牌堆归位动画吸收
      var glide = !reduceMotion && !!list.style.minHeight;
      var lockedH = 0;
      if (glide) {
        lockedH = list.offsetHeight;
        list.style.height = lockedH + 'px';
        list.style.minHeight = '';
      } else {
        albumScrollToEntry(entry); // 无撑高路径（减少动态/空相册）维持原瞬时锚定
      }
      var photos = wall.closest('.album-photos'); // 摘高度收拢态（容器回落 display:none，下次展开从零开始）
      if (photos) { photos.classList.remove('collapsing'); photos.style.removeProperty('--collapse-h'); }
      entry.classList.remove('gathering'); // 牌堆「接卡」态随收尾一起摘
      entry.classList.remove('dealing');   // 防御：发牌未播完被连点收尾时顺手清
      var hidden = list.querySelectorAll('.album-entry.gone'); // 先记集合：它们此刻 display:none
      list.querySelectorAll('.album-entry.expanded').forEach(function (el) { el.classList.remove('expanded'); });
      list.classList.remove('has-expanded');
      hidden.forEach(function (el) { el.classList.remove('gone'); }); // 布局在此帧完成切换
      // 浮回动画：摘再加 + 强制 reflow 保证每次收回都重播（被收回的 entry 自身不播——
      // 它一直可见，opacity 从 0 起会闪灭）
      hidden.forEach(function (el) { el.classList.remove('back'); });
      void list.offsetWidth;
      hidden.forEach(function (el) { el.classList.add('back'); });
      // 照片退场类清掉（容器已 display:none，无感），下次展开由 albumEnterWall 重播入场
      wall.querySelectorAll('.wall-item.out').forEach(function (el) {
        el.classList.remove('out');
        el.style.removeProperty('--fly-x');
        el.style.removeProperty('--fly-y');
        el.style.removeProperty('--fly-d');
      });
      // 终态滚动位 + 高度回落：先瞬时量「摘掉撑高后的自然页高」，算出不会触发滚动钳制的终态
      // 滚动位（≤96px 锚定，页面比一屏短就落 0），同帧滚过去（不经绘制，跳变由 FLIP 吸收）；
      // 再让列表高度从锁定值过渡到自然值——卡片背景平滑缩回格子，滚动条同步缩短，全程无钳制
      if (glide) {
        list.style.height = 'auto';
        var naturalH = list.offsetHeight;
        list.style.height = lockedH + 'px';
        void list.offsetWidth;
        var finalDocH = document.documentElement.scrollHeight - (lockedH - naturalH);
        window.scrollTo(0, Math.max(0, Math.min(96, finalDocH - window.innerHeight)));
        albumHeightGlide(list, lockedH, naturalH);
      }
      // 布局已切换：量新位播归位动画
      if (first) {
        var last = cover.getBoundingClientRect();
        var dx = Math.round(first.left - last.left);
        var dy = Math.round(first.top - last.top);
        if (dx || dy) {
          albumFlipCleanup(cover);
          cover.style.transform = 'translate(' + dx + 'px, ' + dy + 'px)';
          void cover.offsetWidth; // 反向位移先生效，再过渡到空 = 播放归位
          cover.style.transition = 'transform .34s cubic-bezier(.3, .8, .3, 1)';
          cover.style.transform = '';
          // 双路清理：transitionend 一到就清（正常路径零延迟），380ms 定时器兜底
          // （冻结窗格里事件与定时器都可能不触发——残留的空 transition 无视觉影响，下次展开顺手清）
          cover.addEventListener('transitionend', function onFlipEnd(e) {
            if (e.propertyName !== 'transform') return;
            cover.removeEventListener('transitionend', onFlipEnd);
            albumFlipCleanup(cover);
          });
          albumFlipTimer = setTimeout(function () { albumFlipCleanup(cover); }, 380);
        }
      }
    }

    // 清掉收尾 FLIP 的行内样式（动画自然播完 / 快速再点时立即中止）
    function albumFlipCleanup(cover) {
      clearTimeout(albumFlipTimer);
      albumFlipTimer = null;
      if (!cover) return;
      cover.style.removeProperty('transform');
      cover.style.removeProperty('transition');
    }

    // 卡片背景高度回落（满屏 → 格子）：从锁定值过渡到自然值。双路清理同 FLIP
    //（transitionend 即清 + 380ms 兜底；快速再点展开会连行内样式一起清）
    function albumHeightGlide(list, fromH, toH) {
      clearTimeout(albumHeightTimer);
      albumHeightTimer = null;
      if (fromH === toH) { list.style.removeProperty('height'); return; }
      list.style.transition = 'height .3s var(--ease-out)';
      list.style.height = toH + 'px';
      var clear = function () {
        clearTimeout(albumHeightTimer);
        albumHeightTimer = null;
        list.style.removeProperty('height');
        list.style.removeProperty('transition');
      };
      list.addEventListener('transitionend', function onHE(e) {
        if (e.propertyName !== 'height') return;
        list.removeEventListener('transitionend', onHE);
        clear();
      });
      albumHeightTimer = setTimeout(clear, 380);
    }

    // 展开态视口变化（手机竖↔横旋转）：CSS 的 .has-expanded 满屏 min-height 挡在「布局高不足」时由
    // 下一项相册行高撑着，真正要跟手的是收回瞬间锁 inline min-height 的时机——旋转后立即收回会用
    // 旧视口高锁多/锁少。展开期间不预锁（收回时现量现锁，8840 行），仅清展开残留的旧 inline 值；
    // （albumCollapsing 中不插手——收尾自会量自然高回落）
    var albumResizeTimer = null;
    function albumHandleResize() {
      clearTimeout(albumResizeTimer);
      albumResizeTimer = setTimeout(function () {
        albumResizeTimer = null;
        if (albumCollapsing) return;
        var list = document.querySelector('.album-list.has-expanded');
        if (list && list.style.minHeight) list.style.removeProperty('min-height');
      }, 200);
    }

    function albumToggleEntry(entry, wall) {
      var list = document.getElementById('albumList');
      if (!list) return;
      // 快速连点：上一次收回的淡出还没走完就又点了 → 先立刻完成那次收回再响应本次
      // （wasExpanded 要在这之后读——finish 会摘掉 expanded，提前读会拿到过时的 true
      // 把「收回中再点一下=重新展开」误判成又一次收回）
      if (albumCollapseTimer) albumCollapseFinish(list, wall, entry);
      albumCollapsing = null; // 上面的立即收尾已消费本轮；此后不再有合法的迟到收尾
      var wasExpanded = entry.classList.contains('expanded');
      if (!wasExpanded) {
        var pc = entry.querySelector('.album-stack');
        if (pc) albumFlipCleanup(pc); // 上一次收回的归位动画还在播就再点开：立即中止，防牌堆带位移展开
        // Stack 牌堆展开前结算：停 autoplay、飞行中的卡立即归位、拖拽链路全清——
        // 发牌起点量的是「牌堆」位置，飞行中的卡还挂在堆外会把起点量偏
        var st = entry.__stackEngine;
        if (st) st.settle();
        // 上一次收回的高度回落若还在播：清掉行内高度/过渡/计时器，别跟 .expanded 的满屏最低高度打架
        clearTimeout(albumHeightTimer);
        albumHeightTimer = null;
        list.style.removeProperty('height');
        list.style.removeProperty('transition');
        list.style.removeProperty('min-height');
        clearTimeout(albumGoneTimer);
        list.querySelectorAll('.album-entry.gone').forEach(function (el) { el.classList.remove('gone'); });
        list.querySelectorAll('.album-entry.expanded').forEach(function (el) {
          el.classList.remove('expanded');
        });
        list.classList.remove('has-expanded');
        entry.classList.add('expanded');
        list.classList.add('has-expanded');
        albumEnterWall(wall);
        albumGoneTimer = setTimeout(function () {
          albumGoneTimer = null;
          list.querySelectorAll('.album-entry:not(.expanded)').forEach(function (el) {
            el.classList.add('gone');
          });
        }, 360);
        albumScrollToEntry(entry);
      } else {
        // 收回（站长四报「要像卡片收回卡堆里」= 发牌的逆过程）：每张卡按与牌堆封面的实际
        // 相对位置算出飞回位移（--fly-x/--fly-y），逐张错峰依次收进牌堆（缩小+回旋+临进堆淡出），
        // 牌堆 gathering 轻弹「接卡」，容器高度同步收拢腾出空间；全部收完再 finish
        // （其他相册浮回 + 摘 expanded）。减少动态效果时跳过飞回直接收。
        var items = wall.querySelectorAll('.wall-item');
        var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (!reduceMotion && items.length) {
          // 撑住页面（站长定版：收回期间页面始终可滑）：列表锁「延伸到视口底沿」的最低高度——
          // 卡片背景（.apple-card 壳）随之盖住整屏，照片墙高度收拢时页面总高不再跌破
          // 滚动位+视口，浏览器不会中途钳制滚动位置把画面上拽（「突然变成不滑动」的根因）；
          // 收尾在 albumCollapseFinish 里量自然高、滚动落终态、高度过渡回落
          var lr = list.getBoundingClientRect();
          list.style.minHeight = Math.round(window.innerHeight - lr.top) + 'px';
          var photos = wall.closest('.album-photos');
          if (photos) {
            photos.style.setProperty('--collapse-h', photos.offsetHeight + 'px');
            photos.classList.add('collapsing');
            void photos.offsetWidth; // 锁定高度先生效，再归零才播过渡
            photos.style.setProperty('--collapse-h', '0px');
          }
          // 飞回目的地 = 牌堆封面（album-cover）中心偏上（卡片没入堆里的位置）
          var cover = entry.querySelector('.album-cover');
          var cr = cover ? cover.getBoundingClientRect() : null;
          var cx = cr ? cr.left + cr.width / 2 : 0;
          var cy = cr ? cr.top + cr.height * 0.3 : 0;
          // 收回错峰放宽（2026-10-02 三修「照片少时顿感依旧」）：收回要「看得见地一张张收」，
          // 照片少时错峰也要有明显过程（3 卡相册总错峰 220ms），卡多时总错峰封顶 ~700ms 防拖沓。
          // 展开的步长独立（发牌快、收牌慢，两张公式不再同步）
          var step = items.length > 1 ? Math.max(24, Math.min(110, Math.round(600 / (items.length - 1)))) : 0;
          items.forEach(function (el, i) {
            var r = el.getBoundingClientRect();
            if (cr) {
              el.style.setProperty('--fly-x', Math.round(cx - (r.left + r.width / 2)) + 'px');
              el.style.setProperty('--fly-y', Math.round(cy - (r.top + r.height / 2)) + 'px');
            }
            el.style.setProperty('--fly-d', (i * step) + 'ms');
            el.classList.add('out');
          });
          entry.classList.add('gathering');
          entry.classList.remove('dealing'); // 发牌未播完就收回：放牌动画让位给接卡
          albumCollapsing = wall;            // 登记本轮收回（收尾定时器晚到的代际守卫凭据）
          // 收尾时机：卡全程可见地飞回（淡出压在飞行最后 .22s，见 site.css .in.out），最后一张
          // 「溶进牌堆」= 起飞后 .56s；收尾压着这个点 +40ms 触发，全程无死时间也无抢拍；
          // 兜底 620ms 保证 .5s 高度收拢走完（1 张照片的相册走这条）
          albumCollapseTimer = setTimeout(function () { albumCollapseFinish(list, wall, entry); },
            Math.max(620, step * (items.length - 1) + 600));
        } else {
          albumCollapsing = wall; // 直收路径（减少动态/空相册）同样登记
          albumCollapseFinish(list, wall, entry);
        }
      }
    }

    // 照片入场「发牌」（2026-10-02，收回飞回的逆过程）：展开时每张卡从牌堆封面位置飞向自己的
    // 格子——位移复用收回的 --fly-x/--fly-y（同一向量），发牌错峰独立公式（快发慢收：展开步长
    // 上限 55ms、收回上限 110ms，两张节奏刻意不同），牌堆同时轻缩一下像「放牌」（.dealing）。二修「展开顿一下」（同日站长实报）：
    // ①测量改用 offset*（布局盒、天生不受 transform 影响）——首版先把卡摆到格心再量、两次强制
    //   重排拖长点击到首帧的同步任务，现全程只留起飞前一次重排；cover 与 wall-item 的祖先链在
    //   entry 以下均无定位元素，offsetParent 相同、坐标同源；
    // ②淡入提速到 .28s（site.css）——起手即现身，不再是空场后突然弹出。
    // 减少动态效果时跳过飞出直接显示（与收回对称）。
    function albumEnterWall(wall) {
      var items = wall.querySelectorAll('.wall-item');
      if (!items.length) return;
      var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      items.forEach(function (el) { el.classList.remove('in'); el.classList.remove('deal'); });
      var entry = wall.closest('.album-entry');
      var step = 70;
      var deal = false;
      if (!reduceMotion && entry) {
        // 此刻 .expanded 已挂（albumToggleEntry 先切布局再进来），格子位与牌堆位都是最终布局
        var cover = entry.querySelector('.album-cover');
        if (cover) {
          deal = true;
          step = items.length > 1 ? Math.max(18, Math.min(55, Math.round(420 / (items.length - 1)))) : 0;
          var cx = cover.offsetLeft + cover.offsetWidth / 2;
          var cy = cover.offsetTop + cover.offsetHeight * 0.3; // 落点=牌堆中上部，与收回飞回的目的地同款
          items.forEach(function (el) {
            el.style.setProperty('--fly-x', Math.round(cx - (el.offsetLeft + el.offsetWidth / 2)) + 'px');
            el.style.setProperty('--fly-y', Math.round(cy - (el.offsetTop + el.offsetHeight / 2)) + 'px');
            el.classList.add('deal');
          });
          entry.classList.add('dealing');
        }
      }
      if (reduceMotion) {
        items.forEach(function (el) { el.style.setProperty('--d', '0s'); el.classList.add('in'); });
        return;
      }
      void wall.offsetWidth; // 「牌堆里」的初始态生效后再起飞（全程唯一一次强制重排）
      items.forEach(function (el, i) {
        el.style.setProperty('--d', (i * step) + 'ms');
        el.classList.remove('deal');
        el.classList.add('in');
      });
      setTimeout(function () {
        items.forEach(function (el) {
          el.style.setProperty('--d', '0s');
          if (!el.classList.contains('out')) { // 收回若已开跑，飞回变量归它用，别动
            el.style.removeProperty('--fly-x');
            el.style.removeProperty('--fly-y');
            el.style.removeProperty('--fly-d');
          }
        });
        if (entry) entry.classList.remove('dealing');
        // 时钟冻结兜底（同揭示壳 reveal-done）：到点该落位的卡若 opacity 仍 0（CSS 过渡在
        // 冻结渲染层不推进，transform/opacity 锁在 deal 终点），直补终态——正常环境到点时
        // op 已 1，此分支不命中零影响
        items.forEach(function (el) {
          if (el.classList.contains('out')) return;
          if (parseFloat(getComputedStyle(el).opacity) < 0.5) {
            el.style.transition = 'none';
            el.classList.add('in');
            el.style.opacity = '1';
            el.style.transform = '';
            void el.offsetWidth;
            el.style.removeProperty('transition');
            el.style.removeProperty('opacity');
          }
        });
      }, step * (items.length - 1) + 750);
    }

    // 跳转相册页打开指定照片的统一入口（搜索图片条目/个人主页收藏照片共用）。
    // 已在相册页就地开灯箱——同页 pjaxGo 只滚顶不重跑 init，sessionStorage 通道不会被消费，
    // 还会残留成下次进页凭空弹出的灯箱；不在相册页才写通道、由 initAlbumPage 渲染完消费。
    // 清单还在加载时写回通道（fetch 完成时会消费）；已就绪却找不到 = 照片已删，清通道防残留。
    function albumOpenPhoto(url) {
      if (!url) return;
      if (currentPage !== 'album') {
        try { sessionStorage.setItem('yhuoAlbumOpenPhoto', url); } catch (e) {}
        pjaxGo('/album/');
        return;
      }
      for (var i = 0; i < albumImgs.length; i++) {
        if (albumImgs[i].url === url) { albumLbOpen(i); return; }
      }
      if (!albumLoaded) { try { sessionStorage.setItem('yhuoAlbumOpenPhoto', url); } catch (e) {} }
      else { try { sessionStorage.removeItem('yhuoAlbumOpenPhoto'); } catch (e) {} }
    }

    function initAlbumPage() {
      var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      albumLoaded = false;
      albumAbort = new AbortController();
      fetch('/api/playlist', { credentials: 'same-origin', signal: albumAbort.signal })
        .then(function (r) { return r.ok ? r.json() : Promise.reject(new Error('http ' + r.status)); })
        .then(function (d) {
          var images = (d && d.ok && Array.isArray(d.images)) ? d.images : [];
          albumImgs = images.map(function (m) {
            return { name: m.name || '', url: m.url || '', album: m.album || '' };
          }).filter(function (m) { return m.url; });
          albumOrderNames = (d && Array.isArray(d.albums)) ? d.albums : null;
          albumLoaded = true;
          albumRender();
          // 搜索/个人主页收藏照片跳转带过来的「待打开照片」：渲染完自动开灯箱
          try {
            var pending = sessionStorage.getItem('yhuoAlbumOpenPhoto');
            if (pending) {
              sessionStorage.removeItem('yhuoAlbumOpenPhoto');
              for (var i = 0; i < albumImgs.length; i++) {
                if (albumImgs[i].url === pending) { albumLbOpen(i); break; }
              }
            }
          } catch (e) {}
        })
        .catch(function (e) {
          albumLoaded = true; // 失败也是终态（abort 时页面已离，值随下次 init 复位）
          if (e && e.name === 'AbortError') return; // 换页中断：通道留着，后退/再进相册的下一次渲染照常消费
          try { sessionStorage.removeItem('yhuoAlbumOpenPhoto'); } catch (e2) {} // 真失败：清通道防下次进页凭空弹灯箱
          hidePageSkel('albumSkel'); // 加载失败也是终态：骨架让位给错误提示
          var empty = document.getElementById('albumEmpty');
          if (empty) {
            empty.hidden = false;
            empty.textContent = '相册加载失败，请稍后刷新重试。';
          }
        });

      // 灯箱交互（元素随本页 main 装卸，init 时绑定）
      var lbPrev = document.getElementById('lbPrev');
      var lbNext = document.getElementById('lbNext');
      var lightbox = document.getElementById('lightbox');
      var lbFav = document.getElementById('lbFav');
      if (lbPrev) lbPrev.addEventListener('click', function (e) { e.stopPropagation(); albumLbStep(-1); });
      if (lbNext) lbNext.addEventListener('click', function (e) { e.stopPropagation(); albumLbStep(1); });
      if (lightbox) lightbox.addEventListener('click', albumLbClose); // 遮罩点击关闭（img/lb 按钮已 stopPropagation）
      if (lbFav) {
        lbFav.addEventListener('click', function (e) {
          e.stopPropagation();
          var img = albumImgs[albumLbIndex];
          if (!img) return;
          favToggle('image', img.url, img.name, function () { albumLbUpdate(); });
        });
      }
      albumLbKeydown = function (e) {
        if (e.key === 'Escape') { albumLbClose(); return; }
        // 方向键输入框守卫（2026-10-02 补漏）：Ctrl+K 搜索面板可以叠在开着的灯箱上，输入框里按
        // ←/→ 是移动光标——不挡的话每按一次就给隐藏大图换 src 白拉流量（与「灯箱关着按方向键」同类）
        var t = e.target;
        if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
        if (e.key === 'ArrowLeft') albumLbStep(-1);
        else if (e.key === 'ArrowRight') albumLbStep(1);
      };
      document.addEventListener('keydown', albumLbKeydown);
      // 灯箱触摸滑动（手机版翻页/关闭）：挂在灯箱元素上（不干扰页面滚动），
      // pointer events 统一处理；photo 点击开灯箱的冒泡已在格子层 stopPropagation
      var lightboxEl = document.getElementById('lightbox');
      if (lightboxEl) {
        lightboxEl.addEventListener('pointerdown', function (e) {
          if (e.pointerType !== 'touch' || lightboxEl.hidden) return;
          albumLbTouch = { id: e.pointerId, x: e.clientX, y: e.clientY, active: false, img: lightboxEl.querySelector('img') };
        });
        lightboxEl.addEventListener('pointermove', function (e) {
          var t = albumLbTouch;
          if (!t || e.pointerId !== t.id || lightboxEl.hidden) return;
          var dx = e.clientX - t.x, dy = e.clientY - t.y;
          if (!t.active) {
            if (Math.hypot(dx, dy) < 24) return; // 死区：防轻点误判
            t.active = true;
            if (t.img) t.img.style.transition = 'none';
          }
          if (t.img) {
            // 横滑带图（1:1 跟手）；下滑带一点下坠感（0.6 衰减）
            var tx = Math.abs(dx) > Math.abs(dy) ? dx : 0;
            var ty = dy > 0 && Math.abs(dy) >= Math.abs(dx) ? dy * 0.6 : 0;
            if (t.img) t.img.style.transform = 'translate(' + tx + 'px,' + ty + 'px)';
          }
        });
        var albumLbTouchEnd = function (e) {
          var t = albumLbTouch;
          if (!t || e.pointerId !== t.id) return;
          albumLbTouch = null;
          if (lightboxEl.hidden) return;
          var dx = e.clientX - t.x, dy = e.clientY - t.y;
          if (t.img) { t.img.style.transition = ''; t.img.style.transform = ''; } // 跟手位移归位（.show img 的 scale(1) 接管）
          if (!t.active) return;
          if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 60) albumLbStep(dx < 0 ? 1 : -1);
          else if (dy > 80 && Math.abs(dy) > Math.abs(dx)) albumLbClose();
        };
        lightboxEl.addEventListener('pointerup', albumLbTouchEnd);
        lightboxEl.addEventListener('pointercancel', albumLbTouchEnd);
      }
      // 收藏在播放列表/别处增删时，灯箱心形同步（refreshHearts 派发）
      albumLbFavsChanged = function () { albumLbUpdate(); };
      document.addEventListener('yhuo:favs-changed', albumLbFavsChanged);
      // 展开态旋转屏幕：重算收回锁高（albumHandleResize 内部自带防抖与展开态判定）
      window.addEventListener('resize', albumHandleResize);
      // 角色主题切换重滤（applyAccent 钩子）：相册页在场时按当前主题名比对上次渲染的主题名，
      // 变了才重渲染（同角色主题间互切 denia→aemeath 也要重滤——按「是否角色主题」比对会漏掉
      // 角色间互换，实测踩中）。展开态先同步收拢（渲染会整表重建，收拢防照片墙旧 DOM 挂着被丢）
      window.__albumThemeSync = function (name) {
        if (!albumLoaded || !name || name === albumThemeRendered) return;
        var list = document.getElementById('albumList');
        var expanded = list && list.querySelector('.album-entry.expanded');
        if (expanded) {
          var wall = expanded.querySelector('.wall');
          if (wall) albumCollapseFinish(list, wall, expanded); // 快路径立即收尾再重建
        }
        albumRender();
      };
    }

    function destroyAlbumPage() {
      albumStopCycles();
      if (albumAbort) { try { albumAbort.abort(); } catch (e) {} albumAbort = null; }
      if (albumLbKeydown) { document.removeEventListener('keydown', albumLbKeydown); albumLbKeydown = null; }
      if (albumLbFavsChanged) { document.removeEventListener('yhuo:favs-changed', albumLbFavsChanged); albumLbFavsChanged = null; }
      window.removeEventListener('resize', albumHandleResize);
      if (window.__albumThemeSync) { delete window.__albumThemeSync; } // 相册页离场摘主题钩子（防指向已销毁页状态）
      clearTimeout(albumResizeTimer); albumResizeTimer = null;
      clearTimeout(albumGoneTimer); albumGoneTimer = null;
      clearTimeout(albumCollapseTimer); albumCollapseTimer = null;
      clearTimeout(albumHeightTimer); albumHeightTimer = null;
      albumCollapsing = null;
      albumImgs = [];
      albumOrderNames = null;
      albumLoaded = false;
      clearTimeout(albumFlipTimer); albumFlipTimer = null;
    }

    var PAGE_MODULES = {
      home: {
        init: function () { startHomeClock(); startHomeQuote(); hbStart(); startHomeAnnounce(); startHomeProfile(); startHomeWeather(); startHomeLower(); lyricRebind(); heroGlowFx.start(); },
        destroy: function () { stopHomeClock(); destroyHomeQuote(); hbStop(); homeLowerAbort(); clearInterval(lyricTypeTimer); lyricTypeTimer = null; heroGlowFx.stop(); }
      },
      blog: { init: function () { startPageVideo(); }, destroy: stopPageVideo },
      docs:  { init: function () { initDocsPage(); }, destroy: stopHealthPoll },
      notes: { init: function () { initNotesPage(); }, onHash: function (h) { notesHandleHash(h); } },
      album: { init: function () { initAlbumPage(); }, destroy: destroyAlbumPage },
      ai:    { init: function () { initAiPage(); }, destroy: destroyAiPage },
      board: { init: function () { initBoardPage(); } },
      schedule: { init: function () { initSchedPage(); }, destroy: destroySchedPage }
    };
    var currentPage = PAGE_KEY;

    function runPageHook(key, name, arg) {
      var m = PAGE_MODULES[key];
      if (m && m[name]) { try { m[name](arg); } catch (e) { (window.__pageErrors = window.__pageErrors || []).push(key + '/' + name + ': ' + (e && (e.stack || e.message) || e)); } }
    }
    function pageKeyForPath(p) {
      var key = String(p || '').replace(/^\/+|\/+$/g, '');
      if (!key) return 'home';
      return PAGE_ROUTE[key] ? key : null;
    }
    function isInternalLink(a) {
      if (!a || a.tagName !== 'A') return false;
      if (a.target === '_blank' || a.hasAttribute('download')) return false;
      if (a.protocol !== location.protocol || a.host !== location.host) return false;
      var h = a.getAttribute('href') || '';
      if (!h || h.charAt(0) === '#') return false;
      if (/^(admin|api|media)(\/|$)/.test(h.replace(/^\/+/, '').replace(/\/+$/, ''))) return false;
      return true;
    }
    function applyNavActive(key) {
      navLinks.forEach(function (a) {
        var k = a.id ? a.id.replace(/Btn$/, '') : (a.getAttribute('data-target') === 'home' ? 'home' : '');
        var on = k === key;
        a.classList.toggle('active', on);
        if (on) a.setAttribute('aria-current', 'page');
        else a.removeAttribute('aria-current');
      });
      // 窄屏抽屉导航项同步高亮（data-target 直接对 key）
      drawerNavLinks.forEach(function (a) {
        var on = a.getAttribute('data-target') === key;
        a.classList.toggle('active', on);
        if (on) a.setAttribute('aria-current', 'page');
        else a.removeAttribute('aria-current');
      });
    }
    function closeAllTransientOverlays() {
      // 换页时收起外壳上的临时浮层（不随 <main> 换页重置）
      try { setNavDrawer(false); } catch (e) {}
      try { togglePlaylist(false); } catch (e) {} // 迷你条曲库列表面板（外壳元素，换页同样不重置）
      try { if (window.__blogPlayerClosePanel) window.__blogPlayerClosePanel(); } catch (e) {}
      try { if (window.__visClosePanel) window.__visClosePanel(); } catch (e) {} // 频谱面板（common.js 尾部 IIFE 注册；pjax 换页随手收起）
      try { closeProfileView(); } catch (e) {}
      try { closeDocViewer(); } catch (e) {}
      try { closeWeatherPicker(); } catch (e) {}
      try { closeBgPicker(); } catch (e) {}
      try { setAppearOpen(false); } catch (e) {}
      try { setProfileOpen(false); } catch (e) {}
      try { if (welcomeToast) welcomeToast.resync(); } catch (e) {} // 欢迎浮窗让位重估（AI 页内联 bottom 跨页防残留）
      miniArmIdle(); // 换页后重新开始闲置计时（外壳播放器跨页常驻）
    }
    function postVisit(path) {
      // 访问计数：pjax 换页也按真实路径上报（每个浏览器会话的首次进入由顶部访问计数块负责）
      try {
        fetch('/api/visit', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ path: path + location.hash })
        }).catch(function () {});
      } catch (e) {}
    }

    var scrollMem = {};  // 离开页面时的滚动位置（返回键恢复）
    var pjaxBusy = false;
    // 换页加载反馈（2026-09-07 用户实报慢线上"点了没反应过一会才进"）：fetch 发起 160ms 后还没返回
    // 就亮出反馈——顶部进度条变滑动段（.pjax-busy）+ 内容轻降透明度（body.pjax-loading，见 site.css）；
    // 160ms 内返回（本地/快线）完全不出现不闪。fetch 失败整页加载兜底时保留加载态，旧页带着进度条直到卸载
    var pjaxLoadTimer = 0;
    // 换页骨架层（2026-10-02 慢线路体验批）：DOM 由这里注入一次——外壳跨 pjax 不换、免八页同步
    //（坑 23 同款思路，同链接预览卡片注入模式）。与 160ms 反馈同时机显示（秒回不闪），按目标页
    // key 切轮廓变体；不透明底盖住变暗旧页，观感=旧页→骨架→新页。变体收 4 种：sub（文档/随笔/
    // 留言/课表/预览通用列表形）、album、home、ai
    var pjaxSkelEl = null;
    var PJAX_SKEL_VAR = { home: 'home', ai: 'ai', album: 'album', docs: 'sub', notes: 'sub', board: 'sub', schedule: 'sub', blog: 'sub' };
    (function () {
      if (document.getElementById('pjaxSkel')) return;
      var el = document.createElement('div');
      el.id = 'pjaxSkel';
      el.setAttribute('aria-hidden', 'true');
      el.innerHTML = '<div class="ps-wrap">' +
        '<div class="ps-var" data-v="sub"><span class="skel ps-eyebrow"></span><div class="ps-card"><div class="ps-grid">' +
          '<span class="skel" style="height:150px"></span><span class="skel" style="height:150px"></span><span class="skel" style="height:150px"></span><span class="skel" style="height:150px"></span><span class="skel" style="height:150px"></span><span class="skel" style="height:150px"></span></div></div></div>' +
        '<div class="ps-var" data-v="album"><span class="skel ps-eyebrow"></span><div class="ps-card"><div class="ps-album">' +
          '<span class="skel"></span><span class="skel"></span><span class="skel"></span></div></div></div>' +
        '<div class="ps-var" data-v="home"><div class="ps-hero"><span class="skel"></span><span class="skel"></span></div>' +
          '<div class="ps-lower"><div class="ps-card"><span class="skel" style="height:120px"></span></div><div class="ps-card"><span class="skel" style="height:120px"></span></div></div></div>' +
        '<div class="ps-var" data-v="ai"><div class="ps-card"><span class="skel ps-ai"></span></div></div>' +
        '</div>';
      document.body.appendChild(el);
      pjaxSkelEl = el;
    })();
    // 数据骨架（写在各页 main 里的静态块）统一隐藏口：内容渲染/最终失败时调用
    function hidePageSkel(id) {
      var s = document.getElementById(id);
      if (s) s.hidden = true;
    }
    function pjaxLoadingOn(key) {
      if (pjaxLoadTimer) return;
      pjaxLoadTimer = setTimeout(function () {
        pjaxLoadTimer = 0;
        document.body.classList.add('pjax-loading');
        var bar = document.getElementById('progressBar');
        if (bar) bar.classList.add('pjax-busy');
        if (pjaxSkelEl) {
          pjaxSkelEl.setAttribute('data-skel', PJAX_SKEL_VAR[key] || 'sub');
          pjaxSkelEl.classList.add('show');
        }
      }, 160);
    }
    function pjaxLoadingOff() {
      if (pjaxLoadTimer) { clearTimeout(pjaxLoadTimer); pjaxLoadTimer = 0; }
      document.body.classList.remove('pjax-loading');
      var bar = document.getElementById('progressBar');
      if (bar) bar.classList.remove('pjax-busy');
      if (pjaxSkelEl) pjaxSkelEl.classList.remove('show');
    }
    // pjax 换页同步 head 的分享卡与规范链接（与 title 同理）：此前只换 title，
    // 站内跳页后 canonical/og:url/og:title/og:description/description 仍停在进站那页，
    // 分享出去的卡片和搜索引擎规范链接会系统性指错。og:type/og:image/twitter:card 全站恒定不用动
    function syncHeadMeta(doc, u) {
      function setSel(sel, attr, value) {
        var el = document.head.querySelector(sel);
        if (el && value != null) el.setAttribute(attr, value);
      }
      function fromDoc(sel) {
        var el = doc.head && doc.head.querySelector(sel);
        return el ? el.getAttribute('content') : null;
      }
      var url = u.origin + u.pathname; // canonical/og:url 不带锚点
      setSel('meta[name="description"]', 'content', fromDoc('meta[name="description"]'));
      setSel('meta[property="og:title"]', 'content', fromDoc('meta[property="og:title"]'));
      setSel('meta[property="og:description"]', 'content', fromDoc('meta[property="og:description"]'));
      setSel('meta[property="og:url"]', 'content', url);
      setSel('link[rel="canonical"]', 'href', url);
    }
    function pjaxSwap(u, push, restoreY) {
      if (pjaxBusy) return;
      pjaxBusy = true;
      pjaxLoadingOn(pageKeyForPath(u.pathname) || 'sub');
      fetch(u.href, { credentials: 'same-origin' })
        .then(function (r) {
          if (!r.ok) throw new Error('http ' + r.status);
          return r.text();
        })
        .then(function (html) {
          var doc = new DOMParser().parseFromString(html, 'text/html');
          var nextMain = doc.querySelector('main.page-main');
          var curMain = document.querySelector('main.page-main');
          if (!nextMain || !curMain) throw new Error('pjax: 目标页缺少 <main>');
          var key = doc.documentElement.getAttribute('data-page') || pageKeyForPath(u.pathname) || 'home';
          // 后台把该栏目关掉了：整页回首页（与 applyFeatureFlags 同口径）
          var c = window.__FF_CACHE;
          if (key !== 'home' && c && c[key] === false) { location.replace('/'); return; }
          // 常驻名义首页（2026-10-14 站长拍板「我要这个常驻而不是只显示一次」）：门开着就先同步摘
          //（类+节点回仓），否则换去的子页还挂在 html.gate-pending 门控下整页被藏——这也顺带修了
          // 上批漏网 bug：门开着点浏览器后退到子页，popstate 走的也是这里，此前直接白屏。
          if (typeof window.__gateDisarm === 'function') window.__gateDisarm();
          runPageHook(currentPage, 'destroy');
          curMain.innerHTML = nextMain.innerHTML;
          // 新内容整体淡入（2026-09-07 用户反馈"切换太生硬像突然出现"；同批加的换页加载反馈撤变暗
          // 与淡入叠加，观感是"内容柔和浮现"）。只动 opacity：transform 会改 main 里 fixed 后代
          // （AI 历史抽屉）的包含块，坑 22/28 同源雷。先摘类强制 reflow 再挂回，保证每次换页都重播
          curMain.classList.remove('pjax-enter');
          void curMain.offsetWidth;
          curMain.classList.add('pjax-enter');
          document.documentElement.setAttribute('data-page', key);
          // 回到首页：门屏重演整场（arm 打类+挂节点+入场演出；坑 44 教训的常驻版——
          // innerHTML 重插的 .home-gate 克隆必须由 __gateArm 接管，否则成无门控浮层盖住真首页）
          if (key === 'home' && typeof window.__gateArm === 'function') window.__gateArm();
          document.title = doc.title || PAGE_TITLES[key] || document.title;
          syncHeadMeta(doc, u);
          applyNavActive(key);
          currentPage = key;
          closeAllTransientOverlays();
          if (push) history.pushState(null, '', u.href);
          else history.replaceState(null, '', u.href);
          window.scrollTo(0, restoreY || 0);
          initScrollReveal();
          runPageHook(key, 'init');
          if (u.hash) runPageHook(key, 'onHash', u.hash);
          pjaxLoadingOff(); // 内容就位，撤加载态（放 postVisit 前防上报慢时残留半截反馈）
          postVisit(u.pathname);
        })
        .catch(function () {
          location.href = u.href; // fetch 失败（离线/异常响应）：整页加载兜底
        })
        .finally(function () { pjaxBusy = false; });
    }
    function pjaxGo(url) {
      var u = new URL(url, location.href);
      if (u.pathname === location.pathname) {
        // 同页：锚点定位或滚顶，不换内容
        if (u.hash && u.hash !== location.hash) {
          location.hash = u.hash.slice(1);
          runPageHook(currentPage, 'onHash', u.hash);
        } else {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
        return;
      }
      scrollMem[location.pathname] = window.scrollY;
      pjaxSwap(u, true, 0);
    }
    document.addEventListener('click', function (e) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var t = e.target;
      var a = t && t.closest ? t.closest('a') : null;
      if (!isInternalLink(a)) return;
      e.preventDefault();
      pjaxGo(a.href);
    });
    window.addEventListener('popstate', function () {
      // 返回/前进：换回目标页内容并恢复滚动位置
      var key = pageKeyForPath(location.pathname);
      if (!key) { location.reload(); return; } // 未知路径交给服务器（Cloudflare SPA 回退回首页）
      if (key === currentPage) {
        // 同页 hash 变动（如随笔页 #note-<id> 详情/返回）：无条件交给页面模块处理——
        // 空 hash 也要送达（随笔详情态靠它后退回列表，2026-10-02 两态改版）
        runPageHook(key, 'onHash', location.hash);
        return;
      }
      pjaxSwap(new URL(location.href), false, scrollMem[location.pathname] || 0);
    });

    // 旧链接兼容：#/tools 形式的 hash 自动归一到独立页（不产生多余历史记录）
    (function () {
      var m = /^#\/(tools|docs|ai|board)\b/.exec(location.hash || '');
      if (m) location.replace('/' + m[1] + '/');
    })();

    // 当前页面启动：跑对应模块（首访的滚动高亮/进度条由 onScroll 自理）
    runPageHook(currentPage, 'init');
  })();

    // 流星（参考博客站 fx 特效接入，源码 博客动画源码/03-流星-meteors.js 精简）：
    // 本站无 00 设置核心，档位固定 high（30 颗）；触屏窄屏自动降为 low（18 颗），
    // 系统减弱动态时不渲染（CSS @media 兜底隐藏）。负 delay 让每颗首帧即处于不同相位
    (function () {
      var root = document.querySelector('[data-fx-meteors]');
      if (!root) return;
      var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      var lowPower = window.matchMedia('(max-width: 859px)').matches
        && window.matchMedia('(pointer: coarse)').matches;
      var count = reduceMotion ? 0 : (lowPower ? 18 : 30);
      // 流星雨极大夜（window.__siteCalendar，文件头历法段）：极大日 18:00~次日 6:00 密度加倍。
      // 只在本次加载判定，跨零点不重排（装饰性效果可接受）；减弱动态档本来就 0 颗不受影响
      if (count) {
        var showerNow = window.__siteCalendar && window.__siteCalendar.meteorShower(new Date());
        var hrNow = new Date().getHours();
        if (showerNow && (hrNow >= 18 || hrNow < 6)) count = Math.round(count * 2);
      }
      // 出生横坐标按"屏幕目标点"反推（2026-09-07 二次修正）：上一版在 [最左出生, +100%] 的整条
      // 出生带上均匀取点，但窄屏这条带约 3/4 在屏幕左侧外——路径穿过左下角的流星不仅占比小、
      // 在屏时间也短，左下角观感仍系统性偏少（用户再报"左下角太少了"）。改为每颗流星先在屏幕上
      // 均匀取一个"路径必经点"（x: 0~100%，y: 12%~92%），再按 35° 斜落几何反推出生横坐标
      // = 目标x − 斜率×(目标y + 64px)：屏幕每个区域被路径均匀覆盖，左下角与其他区域同等密度
      var SLOPE = 1.474 / 1.033; // 每竖直下降 1px 右移 1.427px（35° 斜落）；64px=top:-4rem 出生偏移
      function birthLeftFor(txPct, tyPct) {
        var w = window.innerWidth, h = window.innerHeight;
        var leftPx = txPct * w - SLOPE * (tyPct * h + 64);
        return (leftPx / w) * 100;
      }
      var meteors = [];
      var frag = document.createDocumentFragment();
      function spawnMeteor(tx, ty) {
        var meteor = document.createElement('span');
        var duration = 4.5 + Math.random() * 4.5;
        meteor.className = 'fx-meteor';
        meteor._tx = tx;             // 路径必经点（屏宽比例 0~1），resize 重排时按它重算
        meteor._ty = ty;             // 路径必经点（屏高比例，太贴边会被裁掉）
        meteor.style.setProperty('--left', birthLeftFor(tx, ty).toFixed(2) + '%');
        meteor.style.setProperty('--duration', duration + 's');
        meteor.style.setProperty('--delay', (-Math.random() * duration) + 's');
        meteor.style.setProperty('--tail', (38 + Math.random() * 34) + 'px');
        frag.appendChild(meteor);
        meteors.push(meteor);
      }
      // 主群 + 补充群的实际挂载：包成函数，好在开场动画结束后再挂（见下方门控）
      function mount() {
        if (!count) return; // 减弱动态档 0 颗，连空 fragment 都不用挂
        // 主群：目标点全屏均匀（全屏基础覆盖）
        for (var i = 0; i < count; i++) {
          spawnMeteor(Math.random(), 0.12 + Math.random() * 0.8);
        }
        // 补充群（数量≈主群 70%）：目标点收紧到穿过左下角的几何带（tx -0.05~0.35 / ty 0.5~0.95，
        // 该带内约八成迹线会扫过左下角九宫格）——穿过左下角的迹线在屏时间短，仅靠均匀分布观感
        // 仍稀（用户再报"左下角太少了"），用更高出现频率补密度；宽屏同样生效、无副作用
        for (var j = 0; j < Math.round(count * 0.7); j++) {
          spawnMeteor(-0.05 + Math.random() * 0.4, 0.5 + Math.random() * 0.45);
        }
        root.appendChild(frag);
      }
      // ⚠️ 开场动画期间**推迟挂载**（2026-10-06 防卡）：`.fx-meteors` 是 z-index:-1，开场期被封面
      // 完全盖住、一颗都看不见；但 30~120 颗流星每颗都是常驻合成层 + infinite 动画（流星雨极大夜
      // 还会翻倍），与开场动画并发纯属白跑，是「打开还是卡」的主因之一。
      // 做法照抄 fx-reveal 门控（100ms 轮询 + 9000ms 上限，与 head 兜底定时器一致），
      // 摘类（揭幕完成）后立即挂载 —— 绝不允许永久不挂。
      if (document.documentElement.classList.contains('intro-pending')) {
        var mWaited = 0;
        var mIv = setInterval(function () {
          mWaited += 100;
          if (!document.documentElement.classList.contains('intro-pending') || mWaited >= 9000) {
            clearInterval(mIv);
            mount();
          }
        }, 100);
      } else {
        mount();
      }
      // 旋转屏幕/改窗口尺寸后"横行程÷屏宽"的比例会变，按存下的目标点重算出生坐标保持全屏覆盖
      var resizeTimer = 0;
      window.addEventListener('resize', function () {
        window.clearTimeout(resizeTimer);
        resizeTimer = window.setTimeout(function () {
          meteors.forEach(function (m) { m.style.setProperty('--left', birthLeftFor(m._tx, m._ty).toFixed(2) + '%'); });
        }, 200);
      });
    })();

  // 链接预览卡片（参考博客站 fx 特效接入，源码 博客动画源码/06-链接预览卡片.js 精简）：
  // 悬停白名单站点的外链 150ms 后弹出小卡片（站点名 + 链接文字 + 描述 + 上下文/GitHub 预览图），
  // 跟随鼠标、贴边自动翻转；白名单外（含全部站内链接）一律不显示，卡片不出现原始 URL。
  // 卡片 DOM 由这里注入一次——外壳跨 pjax 不换，免七页同步（坑 23），document 级监听整站常驻。
  // 仅「可悬停 + 精确指针」设备启用；系统减弱动态时只去入场动画（site.css @media 兜底）。
  (function () {
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    if (document.querySelector('[data-fx-link-preview]')) return;

    // 白名单：hostname(去 www) → 站点 id/名称/描述；要加站点改这里
    var SITE_INFO = {
      'yyyyyolo7a79-blog.pages.dev': { id: 'blog', name: 'yyyyyolo7a79 的博客', desc: '本站特效参考的博客站（clay-blog 魔改版）' },
      'github.com': { id: 'github', name: 'GitHub', desc: '代码托管与协作平台' },
      'bilibili.com': { id: 'bilibili', name: '哔哩哔哩', desc: '视频分享与弹幕网站' },
      'space.bilibili.com': { id: 'bilibili', name: '哔哩哔哩', desc: '视频分享与弹幕网站' }
    };

    var GITHUB_MARK = '<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 19c-4.3 1.4-4.3-2.5-6-3m12 5v-3.5c0-1 .1-1.4-.5-2 2.8-.3 5.5-1.4 5.5-6a4.7 4.7 0 0 0-1.3-3.2 4.3 4.3 0 0 0-.1-3.2s-1.1-.3-3.5 1.3a12 12 0 0 0-6.2 0C6.5 2.8 5.4 3.1 5.4 3.1a4.3 4.3 0 0 0-.1 3.2A4.7 4.7 0 0 0 4 9.5c0 4.6 2.7 5.7 5.5 6-.6.6-.6 1.2-.5 2V21"/></svg>';
    var BILI_MARK = '<svg width="29" height="29" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><g><path d="M17.813 4.653h.854c1.51.054 2.769.578 3.773 1.574 1.004.995 1.524 2.249 1.56 3.76v7.36c-.036 1.51-.556 2.769-1.56 3.773s-2.262 1.524-3.773 1.56H5.333c-1.51-.036-2.769-.556-3.773-1.56S.036 18.858 0 17.347v-7.36c.036-1.511.556-2.765 1.56-3.76 1.004-.996 2.262-1.52 3.773-1.574h.774l-1.174-1.12a1.234 1.234 0 0 1-.373-.906c0-.356.124-.658.373-.907l.027-.027c.267-.249.573-.373.92-.373.347 0 .653.124.92.373L9.653 4.44c.071.071.134.142.187.213h4.267a.836.836 0 0 1 .16-.213l2.853-2.747c.267-.249.573-.373.92-.373.347 0 .662.151.929.4.267.249.391.551.391.907 0 .355-.124.657-.373.906zM5.333 7.24c-.746.018-1.373.276-1.88.773-.506.498-.769 1.13-.786 1.894v7.52c.017.764.28 1.395.786 1.893.507.498 1.134.756 1.88.773h13.334c.746-.017 1.373-.275 1.88-.773.506-.498.769-1.129.786-1.893v-7.52c-.017-.765-.28-1.396-.786-1.894-.507-.497-1.134-.755-1.88-.773zM8 11.107c.373 0 .684.124.933.373.25.249.383.569.4.96v1.173c-.017.391-.15.711-.4.96-.249.25-.56.374-.933.374s-.684-.125-.933-.374c-.25-.249-.383-.569-.4-.96V12.44c0-.373.129-.689.386-.947.258-.257.574-.386.947-.386zm8 0c.373 0 .684.124.933.373.25.249.383.569.4.96v1.173c-.017.391-.15.711-.4.96-.249.25-.56.374-.933.374s-.684-.125-.933-.374c-.25-.249-.383-.569-.4-.96V12.44c.017-.391.15-.711.4-.96.249-.249.56-.373.933-.373Z"/></g></svg>';

    var root = document.createElement('div');
    root.className = 'fx-link-preview';
    root.setAttribute('data-fx-link-preview', '');
    root.setAttribute('aria-hidden', 'true');
    // 结构与示例逐字同构（context 钩子在图片区内不在 meta 区，脚本按此取节点）
    root.innerHTML =
      '<article class="fx-link-preview__card">' +
        '<div class="fx-link-preview__visual" aria-hidden="true">' +
          '<img class="fx-link-preview__image" data-fx-preview-image alt="" hidden>' +
          '<div class="fx-link-preview__fallback">' +
            '<span class="fx-link-preview__mark fx-link-preview__mark--github">' + GITHUB_MARK + '</span>' +
            '<span class="fx-link-preview__mark fx-link-preview__mark--bilibili">' + BILI_MARK + '</span>' +
            '<span class="fx-link-preview__context" data-fx-preview-context></span>' +
          '</div>' +
        '</div>' +
        '<div class="fx-link-preview__meta">' +
          '<span class="fx-link-preview__domain" data-fx-preview-domain></span>' +
          '<strong class="fx-link-preview__title" data-fx-preview-title></strong>' +
          '<span class="fx-link-preview__desc" data-fx-preview-desc></span>' +
        '</div>' +
      '</article>';
    document.body.appendChild(root);

    var card = root.querySelector('.fx-link-preview__card');
    var visualEl = root.querySelector('.fx-link-preview__visual');
    var domainEl = root.querySelector('[data-fx-preview-domain]');
    var titleEl = root.querySelector('[data-fx-preview-title]');
    var descEl = root.querySelector('[data-fx-preview-desc]');
    var contextEl = root.querySelector('[data-fx-preview-context]');
    var imageEl = root.querySelector('[data-fx-preview-image]');

    var showTimer = 0;
    var pendingLink = null;
    var activeLink = null;
    var imageRequest = '';
    var rafId = 0;
    var pendingX = 0;
    var pendingY = 0;

    function hide() {
      window.clearTimeout(showTimer);
      showTimer = 0;
      pendingLink = null;
      activeLink = null;
      imageRequest = '';
      root.classList.remove('is-visible');
    }

    function position() {
      rafId = 0;
      // 用 offsetWidth/Height 量布局尺寸：入场动画 scale 期间 getBoundingClientRect 会量到
      // 缩小的尺寸，钳制后动画放完右/下缘会溢出屏幕十几px
      var w = card.offsetWidth;
      var h = card.offsetHeight;
      var gap = 16;
      var maxX = window.innerWidth - w - gap;
      var maxY = window.innerHeight - h - gap;
      var x = Math.min(pendingX + 18, maxX);
      var y = Math.min(pendingY + 18, maxY);
      x = Math.max(gap, x);
      y = Math.max(gap, y);
      card.style.left = x + 'px';
      card.style.top = y + 'px';
    }

    function getPreviewContext(url, info) {
      if (info.id === 'github') {
        var pathname = url.pathname;
        try { pathname = decodeURIComponent(pathname); } catch (e) {}
        var parts = pathname.split('/').filter(Boolean).slice(0, 2);
        return parts.length ? parts.join(' / ') : 'GitHub';
      }
      if (info.id === 'site') return '站内页面';
      if (info.id === 'blog') {
        return (!url.pathname || url.pathname === '/') ? '博客首页' : '博客内页';
      }
      if (url.hostname.indexOf('space.') === 0) return 'UP 主空间';
      return url.pathname.indexOf('/video/') === 0 ? '哔哩哔哩视频' : '哔哩哔哩';
    }

    function getPreviewImage(url, info) {
      if (info.id !== 'github') return '';
      var parts = url.pathname.split('/').filter(Boolean).slice(0, 2);
      if (parts.length !== 2) return '';
      return 'https://opengraph.githubassets.com/yhuo-preview/' + parts.join('/');
    }

    function show(link, resolved) {
      var url = resolved.url, info = resolved.info;
      domainEl.textContent = info.name;
      titleEl.textContent = (link.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 48) || info.name;
      descEl.textContent = info.desc;
      contextEl.textContent = getPreviewContext(url, info);
      root.setAttribute('data-preview-site', info.id);
      var imageUrl = getPreviewImage(url, info);
      imageRequest = imageUrl;
      imageEl.hidden = true;
      if (imageUrl) imageEl.src = imageUrl;
      else imageEl.removeAttribute('src');
      // 站内页面：视觉区放实时缩略 iframe（首次悬停创建并常驻缓存，加载完成前显示彩色兜底）；
      // 站外链接则全部藏掉，防止上一次的缩略图叠在外链卡上
      if (info.id === 'site') attachLiveFrame(url.pathname.replace(/\/+$/, '') || '/');
      else hideLiveFrames();
      activeLink = link;
      root.classList.add('is-visible');
      window.requestAnimationFrame(position);
    }

    // 站内页面的实时缩略图：iframe 按 1280 宽渲染、CSS scale(0.25) 缩进 320×112 的视觉区，
    // pointer-events:none 纯展示。iframe 一旦插回 DOM 会整页重载，所以常驻 visual 里不挪动，
    // 按路径缓存复用（首悬停要加载 1~2 秒，之后秒出）。显隐用 is-current 切 display——
    // 不动 DOM 就不会触发重载，切到站外链接时全部藏掉防叠影
    var liveFrames = {};
    function attachLiveFrame(path) {
      var f = liveFrames[path];
      if (!f) {
        f = document.createElement('iframe');
        f.className = 'fx-link-preview__page';
        f.src = path === '/' ? '/' : path + '/';
        f.tabIndex = -1;
        f.setAttribute('aria-hidden', 'true');
        f.setAttribute('title', '页面预览');
        f.addEventListener('load', function () { f.classList.add('is-ready'); });
        liveFrames[path] = f;
      }
      if (f.parentElement !== visualEl) visualEl.appendChild(f);
      Object.keys(liveFrames).forEach(function (k) {
        liveFrames[k].classList.toggle('is-current', liveFrames[k] === f);
      });
    }
    function hideLiveFrames() {
      Object.keys(liveFrames).forEach(function (k) {
        liveFrames[k].classList.remove('is-current');
      });
    }

    imageEl.addEventListener('load', function () {
      if (imageRequest && imageEl.src === new URL(imageRequest, window.location.href).href) {
        imageEl.hidden = false;
      }
    });
    imageEl.addEventListener('error', function () {
      imageEl.hidden = true;
    });

    // 顶栏导航项的页面说明（站内链接也出预览卡，悬停看各页简介）；加/改页面改这里
    // 键 = 去尾斜杠的 pathname（与 resolveLink 的归一口径一致）
    var NAV_INFO = {
      '/':         { id: 'site', name: 'YHuo · 首页', desc: '时钟 / 寄语 / 天气 / 歌词条 / 站内曲库' },
      '/notes':    { id: 'site', name: 'YHuo · 随笔', desc: '个人思考 / 日记 / 零碎感悟，随手记下' },
      '/docs':     { id: 'site', name: 'YHuo · 关于', desc: '站点介绍与更新日志' },
      '/ai':       { id: 'site', name: 'YHuo · AI 助手', desc: '多供应商多模型流式对话' },
      '/board':    { id: 'site', name: 'YHuo · 留言板', desc: '给站长或访客留句话' },
      '/schedule': { id: 'site', name: 'YHuo · 课表', desc: 'WakeUp 导入导出 / 每日早报与课前邮件提醒' },
      '/album':    { id: 'site', name: 'YHuo · 相册', desc: '照片按相册分组，牌堆封面 / 照片墙 / 大图预览' },
      '/blog':     { id: 'site', name: 'YHuo · 链接预览演示', desc: '悬停本页两个示例链接，看预览卡效果' }
    };

    // 白名单匹配：顶栏导航项按路径查页面说明；站外链接按 hostname 去 www 查表；其余一律不弹
    function resolveLink(link) {
      var url;
      try { url = new URL(link.href, window.location.href); } catch (e) { return null; }
      if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
      if (link.closest('.site-nav')) {
        var path = url.pathname.replace(/\/+$/, '') || '/';
        return NAV_INFO[path] ? { url: url, info: NAV_INFO[path] } : null;
      }
      var host = url.hostname.replace(/^www\./, '');
      return SITE_INFO[host] ? { url: url, info: SITE_INFO[host] } : null;
    }

    document.addEventListener('pointerover', function (event) {
      var link = event.target.closest ? event.target.closest('a[href]') : null;
      // tabindex="-1" 的链接不触发预览（与示例同口径）
      if (!link || link.tabIndex < 0) return;
      var resolved = resolveLink(link);
      if (!resolved) { hide(); return; }
      if (pendingLink === link || activeLink === link) return;
      // 先记 pendingLink 再计时；提前移出时 hide() 会清掉计时器
      window.clearTimeout(showTimer);
      pendingLink = link;
      showTimer = window.setTimeout(function () {
        showTimer = 0;
        if (pendingLink !== link) return;
        show(link, resolved);
      }, 150);
    });

    document.addEventListener('pointerout', function (event) {
      var from = event.target.closest ? event.target.closest('a[href]') : null;
      if (!from) return;
      var to = event.relatedTarget;
      // 仍在同一链接内部时保持；移入其他链接先隐藏，避免白名单→非白名单后滞留
      if (to instanceof Element && to.closest && to.closest('a[href]') === from) return;
      hide();
    });

    document.addEventListener('pointercancel', hide);
    document.addEventListener('pointermove', function (event) {
      pendingX = event.clientX;
      pendingY = event.clientY;
      if (root.classList.contains('is-visible') && !rafId) {
        rafId = window.requestAnimationFrame(position);
      }
    });

    // 滚动 / 触屏滑动 / 失焦：一律清理并隐藏
    window.addEventListener('scroll', hide, { passive: true });
    window.addEventListener('blur', hide);
    document.addEventListener('wheel', hide, { passive: true });
    document.addEventListener('touchmove', hide, { passive: true });
  })();


  // 音乐频谱可视化（2026-09-10 批次）：迷你播放条与悬浮播放器各 JS 注入一枚频谱开关小钮，
  // 开启后在底部播放条上方弹出 canvas 频谱面板（48 根竖条，颜色读 --apple-accent）。
  // 「谁在播画谁」：两个 <audio>（迷你条 __miniAudioEl / 悬浮款 [data-music-audio]）在 IIFE 启动时
  // 就挂 play 记录 activeEl，与开关状态无关。铁律：MediaElementSource 一旦创建，该元素的声音就
  // 永久走 AudioContext——所以 Context 建了绝不 close、链路当场接全（source→analyser→destination）、
  // 任何 resume 失败都在按钮 title 上提示；整个初始化包 try/catch，失败按钮置灰，绝不影响正常播放。
  (function () {
    if (window.self !== window.top) return; // 坑 29：顶栏悬停预览 iframe 是完整第二实例，不注入不抢音频
    if (!(window.AudioContext || window.webkitAudioContext)) return; // 无 Web Audio：不注入（老浏览器无感降级）

    var LS_KEY = 'yhuoVisualizer'; // 两枚按钮共用的开关存档（默认关）
    var BAR_COUNT = 48;
    var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    var ctx = null;          // AudioContext：首次开启（用户手势）才建；建后绝不 close
    var analyser = null;
    var sourced = [];        // 已 createMediaElementSource 的元素（Map 缓存语义：每元素只建一次）
    var inited = false;
    var initFailed = false;  // 初始化失败：按钮置灰 + title 提示，开关不再响应
    var activeEl = null;     // 最后 play 的音频元素
    var enabled = false;
    var rafId = 0;
    var freqData = null;
    var accentColor = '';    // 主题色缓存：至多每秒重读一次 getComputedStyle，不许每帧读
    var accentReadAt = 0;
    try { enabled = localStorage.getItem(LS_KEY) === '1'; } catch (e) {}

    // —— 面板：毛玻璃圆角卡（对齐底部迷你播放条胶囊），fixed 在播放条上方居中，JS 注入一次 ——
    var panel = document.createElement('div');
    panel.className = 'vis-panel';
    panel.hidden = true; // hidden 只作初始态；此后显隐走 show 类（坑 14：动态显隐不用 [hidden]）
    panel.innerHTML =
      '<canvas class="vis-panel__canvas" aria-hidden="true"></canvas>' +
      '<span class="vis-panel__hint">先播放一首歌，频谱会在这里跳动</span>' +
      '<button type="button" class="vis-panel__close" aria-label="关闭频谱面板" title="关闭">' +
      '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>' +
      '</button>';
    document.body.appendChild(panel);
    var canvas = panel.querySelector('.vis-panel__canvas');
    var hintEl = panel.querySelector('.vis-panel__hint');

    // —— 两枚开关小钮（自绘三根柱状 SVG；共用一份开关状态与存档） ——
    var VIS_SVG = '<svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><g fill="currentColor"><rect x="4" y="10" width="3.4" height="9" rx="1.4"/><rect x="10.3" y="4" width="3.4" height="15" rx="1.4"/><rect x="16.6" y="7" width="3.4" height="12" rx="1.4"/></g></svg>';
    var buttons = [];
    function makeVisButton(extraClass) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'vis-toggle ' + extraClass;
      b.setAttribute('aria-label', '频谱面板');
      b.setAttribute('aria-pressed', 'false');
      b.title = '频谱面板';
      b.innerHTML = VIS_SVG;
      b.addEventListener('click', function () { onToggleClick(); });
      buttons.push(b);
      return b;
    }
    // 宿主 1：底部迷你播放条 #miniPlayer 控制区（播放列表按钮之后、绝对定位的列表面板之前）
    var miniHost = document.getElementById('miniPlayer');
    if (miniHost) {
      var bMini = makeVisButton('vis-toggle--mini');
      var playlistEl = document.getElementById('miniPlaylist');
      if (playlistEl) miniHost.insertBefore(bMini, playlistEl);
      else miniHost.appendChild(bMini);
    }
    // 宿主 2：悬浮播放器（博客款）面板头部动作区（静音钮旁；外壳常驻，pjax 不换壳不重注）
    var blogActions = document.querySelector('.music-player[data-music-player] .music-player__header-actions');
    if (blogActions) {
      var bBlog = makeVisButton('vis-toggle--panel');
      var closeAnchor = blogActions.querySelector('[data-music-close]');
      if (closeAnchor) blogActions.insertBefore(bBlog, closeAnchor);
      else blogActions.appendChild(bBlog);
    }
    function syncButtons() {
      buttons.forEach(function (b) {
        b.setAttribute('aria-pressed', enabled ? 'true' : 'false');
        b.classList.toggle('is-on', enabled);
      });
    }

    // —— play 跟踪：IIFE 启动即挂、与开关状态无关（谁在播画谁 + 顺手唤醒被挂起的 Context） ——
    function trackPlay(el) {
      activeEl = el;
      hintEl.classList.remove('is-visible');
      // 只要有接管过源就尝试 resume（不依赖 inited 标志）：系统中断把 Context 挂起后，
      // 接管元素的声音全走 Context，不唤醒就是静音
      if (ctx && sourced.length && ctx.state === 'suspended') ctx.resume().catch(noteResumeFail);
      if (enabled && reduceMotion) drawFrame(); // 减弱动态档：切歌/重播补一帧静态
    }
    function attachPlayTracking() {
      [window.__miniAudioEl, document.querySelector('audio[data-music-audio]')].forEach(function (el) {
        if (el && !el.__visPlayTracked) {
          el.__visPlayTracked = true;
          el.addEventListener('play', function () { trackPlay(el); });
        }
      });
    }
    attachPlayTracking();
    // 系统中断恢复钩：iOS 锁屏/来电中断后 ctx suspended 而音频元素仍处于 playing，不会再发
    // play 事件（上面的 trackPlay 钩不到），只能靠页面回到前台时补 resume（音频未暂停才需要）
    document.addEventListener('visibilitychange', function () {
      if (document.hidden || !ctx || !sourced.length || ctx.state !== 'suspended') return;
      if (activeEl && !activeEl.paused) ctx.resume().catch(noteResumeFail);
    });

    // —— AudioContext 生命周期：只在开关点击（用户手势）里经 initGraph 创建；此后不 close、
    // 不 disconnect——技术上 disconnect 也回不去了，关开关只是停 rAF 收面板 ——
    function noteResumeFail() {
      buttons.forEach(function (b) { if (!b.disabled) b.title = '音频通道唤醒失败，请再点一次频谱按钮'; });
    }
    function initGraph() {
      if (inited) return true;
      if (initFailed) return false;
      try {
        var AC = window.AudioContext || window.webkitAudioContext;
        ctx = new AC();
        analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.8;
        // 先接 analyser→destination 再逐个建源：即使个别元素建源抛错，已建源元素的声音链路
        // 也是完整的（建了源声音就走 Context，半途链路断裂 = 静音，绝不允许）
        analyser.connect(ctx.destination);
        [window.__miniAudioEl, document.querySelector('audio[data-music-audio]')].forEach(function (el) {
          if (!el || sourced.indexOf(el) !== -1) return;
          var src = ctx.createMediaElementSource(el);
          src.connect(analyser);
          sourced.push(el);
        });
        inited = true;
        attachPlayTracking(); // 兜底：极端缓存外壳下启动时还没出现的元素此刻补挂
        if (ctx.state === 'suspended') ctx.resume().catch(noteResumeFail); // 就在本次手势里唤醒
      } catch (e) {
        // 初始化失败：未建源的元素仍走原生输出，播放零影响；按钮置灰 + title 提示。
        // 但已接管过源（sourced 非空）的元素声音已走 Context：inited 按实际接管数记 true 并当场
        // resume，否则 play 事件里的 resume 挂钩永不触发 = 已接管元素从此永久静音
        initFailed = true;
        inited = sourced.length > 0;
        buttons.forEach(function (b) {
          b.disabled = true;
          b.classList.add('is-broken');
          b.title = '当前浏览器不支持频谱';
        });
        syncButtons();
        if (ctx && ctx.state === 'suspended') ctx.resume().catch(noteResumeFail);
        return false;
      }
      return true;
    }

    // —— 开关：开 = 建图（首次）+ 出面板 + 起 rAF；关 = 只停 rAF 收面板 ——
    function setEnabled(next) {
      if (enabled === next) return;
      enabled = next;
      try { localStorage.setItem(LS_KEY, enabled ? '1' : '0'); } catch (e) {}
      syncButtons();
      if (enabled) {
        hintEl.classList.toggle('is-visible', !(inited && activeEl));
        panel.hidden = false;
        void panel.offsetWidth; // 触发重排再挂 show 类，播放入场过渡（与 bgPicker 同款节奏）
        panel.classList.add('show');
        startLoop();
      } else {
        hidePanel();
      }
    }
    function onToggleClick() {
      if (!inited && !initGraph()) return; // 初始化失败：按钮已置灰+title 提示，开关原地不动
      setEnabled(!enabled);
    }
    // 收面板入口（Esc / 面板 ✕ / closeAllTransientOverlays 都走这里）：关面板 = 关开关，状态一致
    window.__visClosePanel = function () {
      if (!panel.hidden && enabled) setEnabled(false);
    };
    panel.querySelector('.vis-panel__close').addEventListener('click', window.__visClosePanel);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !panel.hidden) window.__visClosePanel();
    });
    function hidePanel() {
      stopLoop();
      panel.classList.remove('show');
      window.setTimeout(function () {
        if (!panel.classList.contains('show')) panel.hidden = true;
      }, 250);
    }

    // —— 绘制 ——
    function readAccent() {
      var now = Date.now();
      if (!accentColor || now - accentReadAt > 1000) { // 至多每秒重读一次，主题切换下一秒内跟上
        try {
          accentColor = getComputedStyle(document.documentElement).getPropertyValue('--apple-accent').trim() || '#0a84ff';
        } catch (e) { accentColor = '#0a84ff'; }
        accentReadAt = now;
      }
      return accentColor;
    }
    function drawFrame() {
      var g = canvas.getContext('2d');
      if (!g) return;
      var dpr = window.devicePixelRatio || 1;
      var cw = canvas.clientWidth, ch = canvas.clientHeight;
      if (!cw || !ch) return;
      if (canvas.width !== Math.round(cw * dpr) || canvas.height !== Math.round(ch * dpr)) {
        canvas.width = Math.round(cw * dpr);
        canvas.height = Math.round(ch * dpr);
      }
      g.clearRect(0, 0, canvas.width, canvas.height);
      var data = null;
      if (analyser && activeEl && sourced.indexOf(activeEl) !== -1) {
        if (!freqData || freqData.length !== analyser.frequencyBinCount) {
          freqData = new Uint8Array(analyser.frequencyBinCount);
        }
        analyser.getByteFrequencyData(freqData);
        data = freqData;
      }
      var color = readAccent();
      var gap = 3 * dpr;
      var bw = (canvas.width - gap * (BAR_COUNT - 1)) / BAR_COUNT;
      g.fillStyle = color;
      for (var i = 0; i < BAR_COUNT; i++) {
        var v = 0;
        if (data) {
          // 128 个 bin 摊到 48 根：按 1.6 次幂的“准对数”分段取段内最大值（均分会让高频段常年贴 0）
          var start = Math.floor(Math.pow(i / BAR_COUNT, 1.6) * data.length);
          var end = Math.max(start + 1, Math.floor(Math.pow((i + 1) / BAR_COUNT, 1.6) * data.length));
          for (var j = start; j < end; j++) { if (data[j] > v) v = data[j]; }
          v /= 255;
        }
        var bh = Math.max(2 * dpr, v * (canvas.height - 2 * dpr));
        g.globalAlpha = 0.4 + 0.6 * v;
        g.fillRect(i * (bw + gap), canvas.height - bh, bw, bh);
      }
      g.globalAlpha = 1;
    }
    function loop() {
      rafId = 0;
      if (!enabled || panel.hidden) return; // rAF 只在开关开且面板可见时跑
      drawFrame();
      rafId = window.requestAnimationFrame(loop);
    }
    function startLoop() {
      if (rafId || !enabled || panel.hidden) return;
      if (reduceMotion) { drawFrame(); return; } // 减弱动态：只画静态单帧，不进循环（不砍功能）
      rafId = window.requestAnimationFrame(loop);
    }
    function stopLoop() {
      if (rafId) { window.cancelAnimationFrame(rafId); rafId = 0; }
    }
    // 标签页隐藏停 rAF，回来自动续上
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) stopLoop();
      else if (enabled && !panel.hidden) startLoop();
    });

    // 上次会话开着：面板直接出（AudioContext 必须等用户手势，首次点按钮时才建，见 initGraph；
    // 在此之前面板画待机底条，歌一播 hint 即收）
    if (enabled) {
      syncButtons();
      hintEl.classList.add('is-visible');
      panel.hidden = false;
      panel.classList.add('show');
      startLoop();
    }
  })();

  // 彩蛋系统（2026-09-10 批次）：Konami 秘技彩带 + 离开标签页标题卖萌。
  // 独立 IIFE 挂文件尾部，不碰外壳不碰主 IIFE；坑 29：顶栏悬停预览 iframe 是完整第二实例，
  // 整个彩蛋在帧内不启动（预览帧不许抢戏）。
  (function () {
    if (window.self !== window.top) return; // 坑 29
    var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // —— 提示：复用外壳现成的欢迎浮窗 #adminToast（八页外壳各有一份）。主 IIFE 已把同一控制器
    // 挂到 window.__yhuoWelcomeToast（Swipe Toast 形态：引线 6 秒）；这里用它驱动，隐藏「进入后台」钮 ——
    var toastTimer = 0;
    function eggToast(text) {
      if (window.__yhuoWelcomeToast) { window.__yhuoWelcomeToast.show(text, false); return; }
      // 兜底（控制器缺失时旧路径）：直接挂 show，3 秒自毁
      var toast = document.getElementById('adminToast');
      if (!toast) return;
      var textEl = document.getElementById('adminToastText');
      var adminBtn = document.getElementById('adminToastAdminBtn');
      if (textEl) textEl.textContent = text;
      if (adminBtn) adminBtn.style.display = 'none';
      toast.classList.add('show');
      if (toastTimer) clearTimeout(toastTimer);
      toastTimer = window.setTimeout(function () { toast.classList.remove('show'); }, 3000);
    }

    // —— 彩带：一次性 fixed canvas（z 360：高于内容与各浮层、低于登录卡 400），~140 粒 2.5 秒落完即拆 ——
    function confetti() {
      if (reduceMotion || !window.requestAnimationFrame) return; // 减弱动态：不放彩带，提示浮窗照常
      var colors = ['#b0532b', '#8b5cf6', '#ec4899', '#10b981', '#f59e0b']; // 外观抽屉五枚主题色
      try {
        var accent = getComputedStyle(document.documentElement).getPropertyValue('--apple-accent').trim();
        if (accent) colors.push(accent); // 当前主题色凑第 6 色
      } catch (e) {}
      var cv = document.createElement('canvas');
      var dpr = window.devicePixelRatio || 1;
      cv.width = Math.round(window.innerWidth * dpr);
      cv.height = Math.round(window.innerHeight * dpr);
      cv.setAttribute('aria-hidden', 'true');
      cv.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:360;';
      document.body.appendChild(cv);
      var g = cv.getContext('2d');
      if (!g) { cv.remove(); return; }
      var parts = [];
      for (var i = 0; i < 140; i++) {
        parts.push({
          x: Math.random() * cv.width,
          y: -Math.random() * cv.height * 0.3 - 20 * dpr,        // 从视口上方飘进来
          w: (5 + Math.random() * 6) * dpr,
          h: (8 + Math.random() * 8) * dpr,
          vy: (2.2 + Math.random() * 2.8) * dpr,                 // 每帧下落速度
          vx: (Math.random() - 0.5) * 1.6 * dpr,                 // 轻微横向漂移
          r: Math.random() * Math.PI,
          vr: (Math.random() - 0.5) * 0.25,
          c: colors[i % colors.length]
        });
      }
      var t0 = performance.now();
      (function frame(now) {
        g.clearRect(0, 0, cv.width, cv.height);
        var alive = false;
        parts.forEach(function (p) {
          p.x += p.vx; p.y += p.vy; p.r += p.vr;
          if (p.y < cv.height + 20 * dpr) alive = true;
          g.save();
          g.translate(p.x, p.y);
          g.rotate(p.r);
          g.fillStyle = p.c;
          g.globalAlpha = Math.max(0, Math.min(1, (2500 - (now - t0)) / 600)); // 尾段整体淡出
          g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
          g.restore();
        });
        if (alive && now - t0 < 2500) window.requestAnimationFrame(frame);
        else cv.remove(); // 动完即拆，不留常驻层
      })(t0);
    }

    // —— Konami 秘技：↑↑↓↓←→←→BA（B/A 是键值 66/65）。命中放彩带 + 浮提示，序列复位，可反复触发 ——
    var SEQ = ['arrowup', 'arrowup', 'arrowdown', 'arrowdown', 'arrowleft', 'arrowleft', 'arrowright', 'arrowright', 'b', 'a'];
    var pos = 0;
    document.addEventListener('keydown', function (e) {
      // 不劫持打字：焦点在输入类元素时不记键；Ctrl+K 全站搜索面板 / 登录卡开着也不记（同 ：2313 口径）
      var t = e.target;
      var tag = t && t.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
      var cmdk = document.getElementById('cmdk');
      var gate = document.getElementById('loginGate');
      if ((cmdk && !cmdk.hidden) || (gate && !gate.hidden)) return;
      var k = String(e.key || '').toLowerCase();
      if (e.keyCode === 66) k = 'b';       // B/A 兜底认键值（老浏览器 e.key 缺失也能触发）
      else if (e.keyCode === 65) k = 'a';
      if (k && k === SEQ[pos]) {
        pos++;
        if (pos === SEQ.length) {
          pos = 0;
          confetti();
          eggToast('🎮 你发现了隐藏彩蛋！');
        }
      } else {
        // 失配回退：若当前键恰好是序列第一步则从 1 起算（连按 ↑ 不断片），否则归零
        pos = k === SEQ[0] ? 1 : 0;
      }
    });

    // —— 离开标签页标题彩蛋：hidden 换哭脸，回来恢复。恢复用离开瞬间的实时快照（首载快照在
    // pjax 换页后会过期，恢复成旧页标题），不猜字符串 ——
    var originTitle = document.title; // 仅作初值
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        originTitle = document.title; // 先存当前标题再换彩蛋
        document.title = ':( 回来看看嘛…';
      } else {
        document.title = originTitle;
      }
    });
  })();

  // =========================
  // 天气联动粒子层（2026-09-09）：雨天落雨丝 / 雪天飘雪片。全新的独立 IIFE，与上方流星段互不相干（勿并档）。
  // 数据源 = 首页天气模块写下的 localStorage 缓存（键 'weatherCache'，30 分钟 TTL，结构 { ts, key, payload:{ temp, code, … } }）；
  // 天气只在首页模块刷新时写缓存，本层每 60 秒轮询读一次（其他页面挂着也 60 秒内跟随），
  // 缓存不存在 / 过期（天气模块被功能开关关闭、拉取失败、没进过首页）就不启用粒子层——纯前端无代理接口可挂。
  // weathercode 类别映射：雨类（51-67、80-82）→ 雨丝（细长斜线快速下落）；雪类（71-77、85-86）→ 雪片（白点缓慢下落+左右摆动）；
  // 其他码不绘制不挂 rAF。类别变化（雨→晴→雪）清空粒子重生成即完成平滑转换；昼夜/主题不区分（透明度低不干扰阅读）。
  // canvas 固定层 z-index:-1 与流星层（.fx-meteors，同为 -1）同级量级、内容之下（DOM 追加在 body 尾、绘制在其上互不影响），
  // pointer-events:none；样式见 site.css 末尾「天气联动粒子层」段。
  // =========================
  (function () {
    if (window.self !== window.top) return; // 坑 29：顶栏悬停预览 iframe 是真页面，别在里面再跑一份特效
    var reduceMQ = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
    if (reduceMQ && reduceMQ.matches) return;
    var LS_KEY = 'weatherCache';  // 与天气模块 LS_WEATHER_CACHE 一致
    var CACHE_TTL = 30 * 60000;   // 与天气模块同口径：超 30 分钟视为无数据（等它刷新重写后 60 秒内自动恢复）
    var POLL_MS = 60000;

    var canvas = document.createElement('canvas');
    canvas.className = 'fx-weather';
    canvas.setAttribute('aria-hidden', 'true');
    document.body.appendChild(canvas);
    var ctx = canvas.getContext('2d');
    if (!ctx) return;

    var particles = [];
    var kind = 'none';  // 当前类别：'rain' | 'snow' | 'none'
    var rafId = 0;
    var vw = 0, vh = 0;

    function sizeCanvas() {
      // clientWidth/Height 不含滚动条（坑 30 同口径）；devicePixelRatio 缩放保证高清屏不糊
      vw = document.documentElement.clientWidth;
      vh = document.documentElement.clientHeight;
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(vw * dpr));
      canvas.height = Math.max(1, Math.round(vh * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    // WMO 天气码 → 粒子类别（与天气段 wmoInfo 的雨/雪分档一致）
    function kindOf(code) {
      code = Number(code);
      if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return 'rain';
      if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
      return 'none';
    }

    function readKind() {
      var cache = null;
      try { cache = JSON.parse(localStorage.getItem(LS_KEY) || 'null'); } catch (e) {}
      if (!cache || !cache.payload || typeof cache.payload.code === 'undefined') return 'none';
      if (Date.now() - (cache.ts || 0) > CACHE_TTL) return 'none'; // 过期缓存≠现状，等天气模块刷新
      return kindOf(cache.payload.code);
    }

    // 数量视口自适应（1280×720 ≈ 雨 92 / 雪 61）
    function targetCount(k) {
      var area = vw * vh;
      if (k === 'rain') return Math.max(40, Math.min(140, Math.round(area / 10000)));
      return Math.max(24, Math.min(90, Math.round(area / 15000)));
    }

    function spawn(k) {
      if (k === 'rain') {
        var speed = 9 + Math.random() * 6;
        return {  // 雨丝：细长斜线，快速下落带固定微风向，透明度 0.10~0.2
          x: Math.random() * (vw + 120) - 60,
          y: Math.random() * vh - vh * 0.2,
          len: 9 + Math.random() * 9,
          dx: speed * 0.22,
          dy: speed,
          o: 0.10 + Math.random() * 0.10,
        };
      }
      return {  // 雪片：白色小圆，缓慢下落 + 正弦左右摆动
        x: Math.random() * vw,
        y: Math.random() * vh - vh * 0.2,
        r: 1 + Math.random() * 1.6,
        dy: 0.35 + Math.random() * 0.75,
        ph: Math.random() * Math.PI * 2,
        sw: 0.3 + Math.random() * 0.7,
        o: 0.16 + Math.random() * 0.24,
      };
    }

    function stop() {
      if (rafId) { window.cancelAnimationFrame(rafId); rafId = 0; }
    }

    // 类别切换入口：清空粒子按新类别重生成；'none' 收笔停 rAF
    function regenerate(k) {
      kind = k;
      particles = [];
      ctx.clearRect(0, 0, vw, vh);
      if (k === 'none') { stop(); return; }
      var n = targetCount(k);
      for (var i = 0; i < n; i++) particles.push(spawn(k));
      if (!rafId) rafId = window.requestAnimationFrame(tick);
    }

    function respawnTop(p, k) {
      p.y = -10 - Math.random() * 40;
      if (k === 'rain') p.x = Math.random() * (vw + 120) - 60;
      else p.x = Math.random() * vw;
    }

    function tick() {
      rafId = window.requestAnimationFrame(tick);
      ctx.clearRect(0, 0, vw, vh);
      var i, p;
      if (kind === 'rain') {
        ctx.lineWidth = 1;
        for (i = 0; i < particles.length; i++) {
          p = particles[i];
          p.x += p.dx;
          p.y += p.dy;
          if (p.y - p.len > vh) respawnTop(p, 'rain');
          ctx.globalAlpha = p.o;
          ctx.strokeStyle = '#a8b6c8';
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - p.dx * (p.len / p.dy), p.y - p.len); // 逆着速度方向画，线与轨迹同斜率
          ctx.stroke();
        }
      } else if (kind === 'snow') {
        ctx.fillStyle = '#ffffff';
        for (i = 0; i < particles.length; i++) {
          p = particles[i];
          p.ph += 0.008 + p.sw * 0.012;
          p.x += Math.sin(p.ph) * p.sw;
          p.y += p.dy;
          if (p.y - p.r > vh) respawnTop(p, 'snow');
          ctx.globalAlpha = p.o;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    }

    // 切后台停 rAF，回前台按当前类别恢复（tick 只在 kind !== 'none' 时被挂上）
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) stop();
      else if (kind !== 'none' && !rafId) rafId = window.requestAnimationFrame(tick);
    });

    // 旋转屏/改窗口：200ms 防抖重设画布尺寸并按新视口重算数量（流星段同款防抖节奏）
    var resizeTimer = 0;
    window.addEventListener('resize', function () {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(function () {
        sizeCanvas();
        if (kind !== 'none') regenerate(kind);
      }, 200);
    });

    sizeCanvas(); // 量画布尺寸（不挂 rAF），保留原位——首帧尺寸与 resize 处理都靠它
    // ⚠️ 开场动画期间**推迟**首个 regenerate 与轮询（2026-10-06 防卡）：canvas 层 z-index:-1，
    // 开场期被封面完全盖住；雨 40~140 段 / 雪 24~90 个粒子若此刻就挂上 rAF，属纯主线程逐帧 2D 浪费。
    // 做法同流星层（100ms 轮询 + 9000ms 上限，与 head 兜底一致），摘类后立即启动，绝不永久不启。
    function startParticles() {
      regenerate(readKind());
      setInterval(function () {
        var k = readKind();
        if (k !== kind) regenerate(k); // 类别变了才重建，同类别不打断正在下落的粒子
      }, POLL_MS);
    }
    if (document.documentElement.classList.contains('intro-pending')) {
      var wWaited = 0;
      var wIv = setInterval(function () {
        wWaited += 100;
        if (!document.documentElement.classList.contains('intro-pending') || wWaited >= 9000) {
          clearInterval(wIv);
          startParticles();
        }
      }, 100);
    } else {
      startParticles();
    }
  })();

  // ===============================================================
  // 进站门屏（2026-10-14，站长拍板「进入网站只显示极简导航栏点击开始才进入真正的首页」）：
  // reactbits.dev/c/components/card-nav 原版零依赖原生复刻（与按住确认/滑动确认/Rubber Segment 同口径）。
  // markup 在首页 main 里（.home-gate，坑 23 免同步）；门控类 html.gate-pending 由八页 head 片段判定
  // （根路径 + 无 hash + 首访未看过；2026-11-25 改回首访语义，localStorage yhuoGateSeenV1）。本段职责：
  // ① CardNav 动效：面板高度弹簧展开（原版 k=160·speed²、开 zeta=1-0.68·bounce 卡片错峰 lag 0.12、
  //    收 zeta=1）、三卡错峰浮起（easeOut cubic + translateY 26px + scale 0.97→1）、
  //    首次入场 clip-path 胶囊→整条展开 820ms + bar 子件错峰淡入、菜单词 Menu/收起 翻转、
  //    箭头 hover 斜飞（纯 CSS）、reduced-motion 全直达
  // ② 交互：菜单钮/外点/Esc 开合；「开始探索」= 收场（gate-out 整层淡出 420ms → 摘 gate-pending →
  //    节点回仓）；卡内链接 = 同步摘门后放行（pjax 正常换页）；深色钮 = 复用主题切换
  // ③ pjax 调度（首访语义）：首访收场后标记已看，离开首页 __gateDisarm 摘门；后续回首页
  //    __gateArm 直接跳过、不重演；9 秒 head 兜底已拆门的场景全部静默跳过
  // ===============================================================
  (function () {
    var root = document.querySelector('.home-gate');
    var htmlEl = document.documentElement;
    // 首访门屏（2026-11-25 站长「第一次进入网站显示」）：localStorage 标记已看过；
    // ?gate=1 强制重看（调试/截图用）。标记在 teardown（真正进站）时写入。
    var GATE_SEEN_KEY = 'yhuoGateSeenV1';
    var gateForce = /[?&]gate=1(?:&|$)/.test(location.search || '');
    function gateSeen() { try { return !!localStorage.getItem(GATE_SEEN_KEY); } catch (e) { return false; } }
    function markGateSeen() { try { localStorage.setItem(GATE_SEEN_KEY, '1'); } catch (e) {} }
    // 非首页整页加载（子页/深链子页）：门屏引擎不在，但 pjax 调度钩子必须有人应答——否则
    // pjax 落地首页时 innerHTML 重插的 .home-gate 克隆无人接管，又成无门控浮层盖住真首页
    // （坑 44 同族，常驻模型下 arm 是 pjax 正路）。引擎不在就无法原地重演：arm 打门控类遮住
    // 换页闪烁后整页导航 '/'（落地整页加载由 head 判定重演；reload() 不行——此刻 URL 还没
    // pushState 成 /，等于刷新当前子页，「点首页没反应」）；disarm 摘类+清克隆兜底。
    if (!root) {
      window.__gateArm = function () {
        if (gateForce || !gateSeen()) htmlEl.classList.add('gate-pending');
        location.replace('/');
      };
      window.__gateDisarm = function () {
        htmlEl.classList.remove('gate-pending', 'gate-out');
        var g = document.querySelector('main.page-main .home-gate');
        if (g && g.parentNode) g.parentNode.removeChild(g);
      };
      return;
    }
    // 常驻名义首页：本段在首页整页加载时启动一次，此后 arm/disarm 由 pjax 调度反复上场/回仓。
    // 深链落地（/ 下带 hash 的锚点直达）门屏不演——真首页+锚点直达优先，节点先摘下（不出局，
    // 引擎照常挂好）：之后 pjax 回首页 __gateArm 照样重演。钩子必须全程注册——pjax 重插的
    // .home-gate 克隆节点全靠 __gateArm 接管，漏注册会留下无门控的 fixed 浮层盖住真首页。
    var mainHost = root.parentNode; // pjax 只换 main.innerHTML，main 元素本身恒在——回仓挂点全程有效
    // 首访才演：已看过（且非 ?gate=1 强制）时整页落到 / 直接显示真首页，节点先摘掉。
    var willPlay = !location.hash && (gateForce || !gateSeen());
    if (!willPlay && root.parentNode) root.parentNode.removeChild(root);
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var NARROW = 560;
    var EASE = function (t) { return 1 - Math.pow(1 - t, 3); }; // 原版 easeOut cubic
    var clamp = function (v, a, b) { return Math.min(b, Math.max(a, v)); };

    var panel = root.querySelector('.gate-panel');
    var box = panel; // .gate-panel 自身就是动画盒（原版 card-nav__panel 同构）
    var menuBtn = root.querySelector('#gateMenuBtn');
    var content = root.querySelector('.gate-content');
    var cards = Array.prototype.slice.call(root.querySelectorAll('.gate-card'));
    var armed = false; // 门当前是否开着（arm/teardown 幂等判据）

    // ---------- 展开引擎：p∈[0,1] 弹簧（半隐式欧拉 + 240Hz 子步，原版同构） ----------
    var eng = { p: 0, v: 0, h: 0, raf: 0, last: 0, open: false, shown: false };
    function renderPanel() {
      var bar = 64;
      if (box) box.style.height = (bar + Math.max(0, eng.p) * eng.h) + 'px';
      var lag = cards.length > 1 ? Math.min(0.12, 0.7 / (cards.length - 1)) : 0;
      var span = 1 - lag * (cards.length - 1);
      for (var i = 0; i < cards.length; i++) {
        var local = clamp((eng.p - i * lag) / Math.max(span, 0.05), 0, 1);
        var e = EASE(local);
        var st = cards[i].style;
        st.transform = 'translateY(' + ((1 - e) * 26) + 'px) scale(' + (0.97 + 0.03 * e) + ')';
        st.opacity = String(e);
      }
    }
    function measure() {
      if (!content) return;
      eng.h = content.offsetHeight;
      renderPanel();
    }
    function tick(now) {
      eng.raf = 0;
      var dt = eng.last ? Math.min(0.05, (now - eng.last) / 1000) : 1 / 60;
      eng.last = now;
      var target = eng.open ? 1 : 0;
      if (reduce) { eng.p = target; eng.v = 0; }
      else {
        var k = 160; // 原版 speed=1：k=160·1²
        var zeta = eng.open ? 1 - 0.68 * 0.2 : 1; // 开=欠阻尼 bounce .2（过冲回弹），收=临界
        var steps = Math.ceil(dt / (1 / 240));
        var hh = dt / steps;
        for (var s = 0; s < steps; s++) {
          eng.v += (-k * (eng.p - target) - 2 * zeta * Math.sqrt(k) * eng.v) * hh;
          eng.p += eng.v * hh;
        }
      }
      var done = Math.abs(eng.p - target) < 0.0005 && Math.abs(eng.v) < 0.002;
      if (done) { eng.p = target; eng.v = 0; }
      renderPanel();
      if (done && !eng.open) { eng.shown = false; panel.classList.remove('shown'); content.setAttribute('aria-hidden', 'true'); }
      if (!done) eng.raf = requestAnimationFrame(tick);
    }
    function wake() { if (!eng.raf) { eng.last = 0; eng.raf = requestAnimationFrame(tick); } }
    if (typeof ResizeObserver !== 'undefined' && content) {
      var ro = new ResizeObserver(function () { eng.h = content.offsetHeight; renderPanel(); });
      ro.observe(content);
    } else if (content) {
      window.addEventListener('resize', measure);
    }

    function setOpen(next) {
      if (next === eng.open) return;
      eng.open = next;
      if (next) {
        measure();
        if (!eng.shown) { eng.shown = true; panel.classList.add('shown'); content.setAttribute('aria-hidden', 'false'); }
      }
      panel.classList.toggle('open', next);
      if (menuBtn) menuBtn.setAttribute('aria-expanded', next ? 'true' : 'false');
      wake();
    }

    // ---------- 收场进首页（CTA）与卡内直达 ----------
    function teardown() {
      // 首访结束：写 localStorage 标记，之后整页回访/pjax 回首页都不再演（?gate=1 可强制重看）
      markGateSeen();
      gateForce = false; // 强制重看只作用于本次加载，pjax 回首页不再接力
      // 摘门控类：外壳件与真首页内容随 CSS 自然回归；本段监听随之静默（root 已出文档流）
      htmlEl.classList.remove('gate-pending', 'gate-out');
      // 节点下场（不出局）：首访收场后标记已看，后续不再上场；游离态由本段闭包持有
      // （引用与监听全保留），?gate=1 强制重看时 arm 挂回 mainHost，重演零重建。
      if (root && root.parentNode) root.parentNode.removeChild(root);
      armed = false;
      if (eng.raf) { cancelAnimationFrame(eng.raf); eng.raf = 0; }
      // ro 刻意不 disconnect：回仓期间挂在游离节点上不会触发，重挂后首帧自动重测 eng.h（重演免重连）
    }
    function playOut() {
      if (reduce || !root.animate) { teardown(); return; }
      htmlEl.classList.add('gate-out');
      var layer = root;
      var onEnd = function (ev) {
        if (ev.target !== layer) return; // 卡片/子件动画不冒泡处理（animationend 会冒泡，只认整层）
        layer.removeEventListener('animationend', onEnd);
        teardown();
      };
      layer.addEventListener('animationend', onEnd);
      setTimeout(function () { // 兜底：animationend 万一丢失（标签页切走等）
        if (htmlEl.classList.contains('gate-out')) teardown();
      }, 900);
    }
    var cta = root.querySelector('#gateCta');
    if (cta) cta.addEventListener('click', function (e) { e.preventDefault(); playOut(); });
    Array.prototype.forEach.call(root.querySelectorAll('.gate-link'), function (a) {
      // pjax 直达目标页：收场必须同步完成（摘 gate-pending + 摘节点），否则目标页内容
      // 还挂在 html.gate-pending 门控下被 display:none 整页藏掉（2026-10-14 实测复现）。
      a.addEventListener('click', function () { teardown(); });
    });
    // 卡内链接直达时若 pjax 换页失败回退整页导航：整页加载会重新打 gate-pending 重演门屏
    //（常驻名义首页——这不是残留 bug，是语义本身）。

    // ---------- 菜单开合：点击/外点/Esc ----------
    if (menuBtn) menuBtn.addEventListener('click', function () { setOpen(!eng.open); });
    document.addEventListener('pointerdown', function (e) {
      if (!eng.open) return;
      if (e.target && panel.contains(e.target)) return;
      setOpen(false);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && eng.open) setOpen(false);
    });

    // ---------- 入场演出：clip-path 胶囊→整条 + bar 子件错峰淡入（原版同构） ----------
    // 具名函数（不立即执行）：每次 arm 上场都要重放一场——常驻名义首页的「每次都演」。
    function intro() {
      if (reduce || !box.animate) return;
      var w = box.offsetWidth || 800;
      var hh = 64;
      var r = parseFloat(getComputedStyle(box).borderTopLeftRadius) || 18;
      box.animate([
        { clipPath: 'inset(0px ' + Math.max(0, (w - hh) / 2) + 'px round ' + (hh / 2) + 'px)', opacity: 0 },
        { clipPath: 'inset(0px 0px round ' + r + 'px)', opacity: 1 }
      ], { duration: 820, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'backwards' });
      var barChildren = root.querySelectorAll('.gate-bar > *');
      Array.prototype.forEach.call(barChildren, function (child, idx) {
        child.animate([
          { opacity: 0, transform: 'translateY(8px)' },
          { opacity: 1, transform: 'translateY(0)' }
        ], { duration: 560, delay: 220 + idx * 70, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'backwards' });
      });
    }

    // ---------- 深色切换：直调主题切换核心并把「自己」当圆心来源（2026-10-14 站长实报「点击为什么
    // 从左上角开始变化」——此前转发 themeToggle.click()，门开着时顶栏被门控 display:none、
    // rect 全零，圆形揭示从 (0,0) 左上角扫出）。核心函数挂 window（跨段全局命名空间惯例）。 ----------
    var gateThemeBtn = root.querySelector('#gateThemeBtn');
    if (gateThemeBtn) {
      gateThemeBtn.addEventListener('click', function () {
        if (typeof window.__toggleThemeFrom === 'function') window.__toggleThemeFrom(gateThemeBtn);
      });
    }

    // ---------- pjax 调度（常驻名义首页）：pjaxSwap 落地时按目标页挂/摘门 ----------
    // pjax 只换 main.innerHTML，.home-gate 标记随 innerHTML 重插——teardown 后节点已回仓（mainHost
    // 是 pjax 换不掉的 main 元素本身），arm 把它重新挂回文档流重演整场。head 片段不会在 pjax 路径
    // 打 gate-pending，arm 全责：打门控类 + 挂节点 + 弹簧/入场状态复位。
    function arm() {
      if (armed) return;
      if (!gateForce && gateSeen()) {
        // 首访已结束：pjax 回首页不再重演，但 innerHTML 会把 .home-gate 克隆原样插回来——
        // 不收掉就是一层无门控的 fixed 浮层盖在真首页上（坑 44 同族）。连同引擎 root 一起清。
        var stale = mainHost.querySelectorAll('.home-gate');
        for (var si = 0; si < stale.length; si++) {
          if (stale[si].parentNode) stale[si].parentNode.removeChild(stale[si]);
        }
        if (root.parentNode) root.parentNode.removeChild(root);
        htmlEl.classList.remove('gate-pending', 'gate-out');
        return;
      }
      // pjax 重插的是 innerHTML 解析出的克隆（无监听无引擎）：先清掉，只认引擎手里的 root——
      // 否则克隆+root 双层 fixed 叠影，克隆还没有开合状态会挡住 root 的交互。
      var clones = mainHost.querySelectorAll('.home-gate');
      for (var i = 0; i < clones.length; i++) {
        if (clones[i] !== root && clones[i].parentNode) clones[i].parentNode.removeChild(clones[i]);
      }
      armed = true;
      htmlEl.classList.add('gate-pending');
      if (!root.parentNode) mainHost.appendChild(root); // 回仓/首次上场，幂等挂回
      eng.open = false;
      eng.p = 0; eng.v = 0;
      eng.shown = false;
      panel.classList.remove('open', 'shown');
      content.setAttribute('aria-hidden', 'true');
      if (menuBtn) menuBtn.setAttribute('aria-expanded', 'false'); // 上场时菜单可能没收拢就离场
      renderPanel(); // 清掉上场的弹簧残帧（高度/卡片内联样式归零态）
      htmlEl.classList.remove('gate-out');
      intro();
      if (eng.raf) { cancelAnimationFrame(eng.raf); eng.raf = 0; }
    }
    // 离开首页：同步摘门（类+节点回仓）。pjax 换页本身会换掉 main 内容，但 gate-pending 类在
    // html 上、节点回仓后才不遮目标页——必须赶在 innerHTML 替换前完成，否则目标页整页被藏。
    function disarm() {
      if (armed) teardown();
      else htmlEl.classList.remove('gate-pending', 'gate-out');
    }
    window.__gateArm = arm;
    window.__gateDisarm = disarm;

    // ---------- pjax 兑底（2026-10-14 复测批）：门屏段正常加载时，head 9 秒兜底只是空跑；
    // 这里的守卫防的是极端残留（脚本加载顺序异常、未来结构调整），保证门控类绝不过夜。
    window.__gateTeardown = teardown;

    // 常驻名义首页启动：head 片段已打 gate-pending（根路径无 hash 整页加载），这里直接演；
    // 深链落地（willPlay=false，节点已摘）不演，引擎照常挂好等 pjax 回首页调 arm。
    if (willPlay) arm();
  })();
