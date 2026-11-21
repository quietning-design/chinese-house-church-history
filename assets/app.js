/* 背负十架 · 小组共学网站 —— 单页应用（移动端优先版） */
(function () {
  "use strict";

  var CH = (window.COURSE && window.COURSE.chapters) || [];
  var app = document.getElementById("app");
  var STORE_KEY = "bfsj_quiz_v1";
  var ACTION_KEY = "bfsj_actions_v1";
  var FONT_KEY = "bfsj_font_v1";
  var LAST_CH_KEY = "bfsj_last_ch_v1";

  /* ---------------- 工具与存储 ---------------- */
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
  function nl(s) { return esc(s).replace(/\u000b/g, "<br>").replace(/\n/g, "<br>"); }
  function bullets(list) {
    if (!list || !list.length) return "";
    return '<ul class="bul">' + list.map(function (b) {
      if (Array.isArray(b)) return "<li><b>" + esc(b[0]) + "</b>" + nl(b[1]) + "</li>";
      return "<li>" + nl(b) + "</li>";
    }).join("") + "</ul>";
  }
  function loadJSON(key) {
    try { return JSON.parse(localStorage.getItem(key)) || {}; } catch (e) { return {}; }
  }
  function saveJSON(key, obj) {
    try { localStorage.setItem(key, JSON.stringify(obj)); } catch (e) { /* 忽略 */ }
  }
  function loadScores() { return loadJSON(STORE_KEY); }
  function saveScore(n, score, total) {
    var all = loadScores();
    var prev = all[n] || { best: 0, attempts: 0 };
    all[n] = {
      best: Math.max(prev.best || 0, score), last: score, total: total,
      attempts: (prev.attempts || 0) + 1, at: new Date().toISOString()
    };
    saveJSON(STORE_KEY, all);
  }
  function loadActions() { return loadJSON(ACTION_KEY); }
  function toggleAction(chNum, idx, checked) {
    var all = loadActions();
    all[chNum + "_" + idx] = !!checked;
    saveJSON(ACTION_KEY, all);
  }
  function countChapterActions(chNum, acts) {
    var a = acts || loadActions();
    return (a[chNum + "_1"] ? 1 : 0) + (a[chNum + "_2"] ? 1 : 0);
  }
  function countTotalActions(acts) {
    var a = acts || loadActions();
    var sum = 0;
    CH.forEach(function (c) { sum += countChapterActions(c.week_num, a); });
    return sum;
  }
  function getResumeChapter() {
    var scores = loadScores();
    for (var i = 1; i <= CH.length; i++) {
      if (!scores[i]) return i;
    }
    try {
      var last = parseInt(localStorage.getItem(LAST_CH_KEY), 10);
      if (last >= 1 && last <= CH.length) return last;
    } catch (e) {}
    return 1;
  }
  function chTitle(c) { return c.ch_title.replace(/^第.+?章[：:]\s*/, ""); }
  function setActive(hash) {
    document.querySelectorAll(".bottom-nav .nav-item").forEach(function (a) {
      a.classList.toggle("active", a.getAttribute("href") === hash);
    });
  }
  function pptBtn(c, cls) {
    return '<a class="btn ' + (cls || "") + '" href="' + esc(c.ppt_file) + '" download="' +
      esc(c.ppt_download_name) + '">⬇ 下载 PPT</a>';
  }
  function quizBadge(n) {
    var s = loadScores()[n];
    if (!s) return '<span class="badge">未测试</span>';
    return '<span class="badge done">最佳 ' + s.best + "/" + s.total + "</span>";
  }

  /* ---------------- 字号切换 & 回到顶部 & 专注朗读 ---------------- */
  var fontModes = [
    { key: "normal", label: "A 标准字" },
    { key: "large", label: "A+ 大字" },
    { key: "xlarge", label: "A++ 特大字" }
  ];
  function applyFont(key) {
    var m = fontModes.find(function (x) { return x.key === key; }) || fontModes[0];
    if (m.key === "normal") document.documentElement.removeAttribute("data-font");
    else document.documentElement.setAttribute("data-font", m.key);
    var btn = document.getElementById("fontToggle");
    if (btn) btn.textContent = m.label;
    try { localStorage.setItem(FONT_KEY, m.key); } catch (e) {}
  }
  (function initGlobalControls() {
    var saved = "normal";
    try { saved = localStorage.getItem(FONT_KEY) || "normal"; } catch (e) {}
    applyFont(saved);
    var ft = document.getElementById("fontToggle");
    if (ft) {
      ft.onclick = function () {
        var cur = document.documentElement.getAttribute("data-font") || "normal";
        var idx = fontModes.findIndex(function (x) { return x.key === cur; });
        applyFont(fontModes[(idx + 1) % fontModes.length].key);
      };
    }

    var bt = document.getElementById("backTop");
    if (bt) {
      window.addEventListener("scroll", function () {
        bt.classList.toggle("show", window.scrollY > 320);
      }, { passive: true });
      bt.onclick = function () { window.scrollTo({ top: 0, behavior: "smooth" }); };
    }

    var modal = document.getElementById("focusModal");
    var bodyEl = document.getElementById("focusBody");
    var fSize = 20;
    function setFSize(s) {
      fSize = Math.max(16, Math.min(30, s));
      if (bodyEl) bodyEl.style.fontSize = fSize + "px";
    }
    if (modal) {
      document.getElementById("focusClose").onclick = function () {
        modal.classList.remove("open");
        modal.setAttribute("aria-hidden", "true");
        document.body.style.overflow = "";
      };
      document.getElementById("focusDec").onclick = function () { setFSize(fSize - 2); };
      document.getElementById("focusInc").onclick = function () { setFSize(fSize + 2); };
    }
    window.openFocusModal = function (title, htmlContent) {
      if (!modal) return;
      document.getElementById("focusTitle").textContent = title;
      bodyEl.innerHTML = htmlContent;
      setFSize(fSize);
      bodyEl.scrollTop = 0;
      modal.classList.add("open");
      modal.setAttribute("aria-hidden", "false");
      document.body.style.overflow = "hidden";
    };
  })();

  /* ---------------- 首页 ---------------- */
  function renderHome() {
    var scores = loadScores();
    var acts = loadActions();
    var done = Object.keys(scores).length;
    var actDone = countTotalActions(acts);
    var resumeCh = getResumeChapter();
    var isStarted = done > 0 || actDone > 0;
    var totalQ = CH.reduce(function (a, c) { return a + (c.quiz ? c.quiz.length : 0); }, 0);

    var html = '<section class="hero">' +
      "<h1>背负十架</h1>" +
      '<p class="sub">中国家庭教会史（1807年–2018年）· 十周小组共学</p>' +
      "<p>每周主日下午共学 95 分钟：脉络串讲 → 齐读原文 → 深度讨论 → 行动挑战与回应祷告。随时用手机预习导读、打卡行动、在线自测。</p>" +
      '<div class="hero-stats">' +
      "<span>📖 10 章 · 10 周</span>" +
      "<span>📝 测试 " + done + "/" + CH.length + " 章（共" + totalQ + "题）</span>" +
      "<span>✅ 行动打卡 " + actDone + "/" + (CH.length * 2) + "</span></div>" +
      '<div class="actions" style="margin-top:18px">' +
      '<a class="btn gold" href="#/ch/' + resumeCh + '">' + (isStarted ? "继续第 " + resumeCh + " 周学习 →" : "从第一章开始 →") + "</a>" +
      '<a class="btn ghost-light" href="#/plan/timeline">🕰 200年大事年表</a></div>' +
      "</section>";

    html += '<h2 class="section-title">十周章节</h2><div class="grid">';
    CH.forEach(function (c) {
      var n = c.week_num;
      var aCnt = countChapterActions(n, acts);
      html += '<div class="card">' +
        '<div class="week">第 ' + n + " 周</div>" +
        "<h3>" + esc(c.ch_title) + "</h3>" +
        '<p class="subtitle">' + esc(c.subtitle) + "</p>" +
        '<div class="meta"><span>原书 ' + esc(c.page_range) + "</span>" + quizBadge(n) +
        (aCnt > 0 ? '<span class="badge act">行动 ' + aCnt + "/2</span>" : "") + "</div>" +
        '<div class="actions">' +
        '<a class="btn primary" href="#/ch/' + n + '">📖 阅读导读</a>' +
        '<a class="btn" href="#/quiz/' + n + '">📝 章节测试</a>' +
        "</div></div>";
    });
    html += "</div>";
    app.innerHTML = html;
  }

  /* ---------------- 学习方案 & 200年总年表 ---------------- */
  function renderPlan(subtab) {
    var mode = subtab === "timeline" ? "timeline" : "schedule";
    var html = '<div class="subtabs">' +
      '<button type="button" id="tabPlan" class="' + (mode === "schedule" ? "active" : "") + '">📅 十周学习方案</button>' +
      '<button type="button" id="tabTl" class="' + (mode === "timeline" ? "active" : "") + '">🕰 200年总年表</button>' +
      "</div><div id=\"planBody\"></div>";
    app.innerHTML = html;

    function drawSchedule() {
      var out = '<div class="block"><div class="block-head"><h2>每次聚会流程 <span class="time">共 95 分钟</span></h2></div>' +
        '<div class="schedule">' +
        '<div><b>① 敬拜破冰</b><span class="min">10 分钟</span><br>诗歌敬拜、分享上周行动打卡与预习触动</div>' +
        '<div><b>② 历史脉络串讲</b><span class="min">10 分钟</span><br>时间线 + 核心对比，快速抓住本章主线</div>' +
        '<div><b>③ 齐读原文</b><span class="min">20 分钟</span><br>轮流朗读 4 段原书摘录（可开大字朗读）</div>' +
        '<div><b>④ 深度讨论</b><span class="min">45 分钟</span><br>3 个递进议题，每题 15 分钟，历史镜鉴照见今天</div>' +
        '<div><b>⑤ 行动与祷告</b><span class="min">10 分钟</span><br>认领本周行动挑战 + 7分钟分组代祷 + 3分钟同读结束祷告</div>' +
        "</div></div>";

      out += '<div class="note"><b>使用建议：</b>组员周中在手机上预习导读并打卡行动；聚会后完成 10 题在线自测巩固记忆；带领人可到「PPT」页下载投屏课件。</div>';
      out += '<h2 class="section-title">十周进度卡片</h2><div class="list-cards">';
      CH.forEach(function (c) {
        out += '<div class="item-card">' +
          '<div class="top"><span class="wk">第 ' + c.week_num + ' 周</span><span class="pg">原书 ' + esc(c.page_range) + "</span></div>" +
          "<h3>" + esc(c.ch_title) + "</h3>" +
          '<p class="desc">' + esc(c.subtitle) + "</p>" +
          '<div class="foot">' + quizBadge(c.week_num) +
          '<div class="actions" style="margin:0"><a class="btn sm primary" href="#/ch/' + c.week_num + '">📖 阅读</a>' +
          '<a class="btn sm" href="#/quiz/' + c.week_num + '">📝 测试</a></div></div></div>';
      });
      out += "</div>";
      document.getElementById("planBody").innerHTML = out;
    }

    function drawTimeline() {
      var allItems = [];
      CH.forEach(function (c) {
        (c.s3_milestones || []).forEach(function (m) {
          allItems.push({
            week: c.week_num, chName: chTitle(c),
            yr: m[0], title: m[1], desc: m[2]
          });
        });
      });

      var out = '<input type="search" class="search-box" id="tlSearch" placeholder="🔍 搜索人物、年份或事件（如：马礼逊、王明道、1900、三自、改革宗）">' +
        '<p class="tl-count" id="tlCount">共收录 ' + allItems.length + ' 个历史节点（1807–2018）</p>' +
        '<div class="global-tl" id="tlList"></div>';
      document.getElementById("planBody").innerHTML = out;

      function renderList(kw) {
        var q = (kw || "").trim().toLowerCase();
        var list = q ? allItems.filter(function (it) {
          return (it.yr + " " + it.title + " " + it.desc + " " + it.chName).toLowerCase().indexOf(q) !== -1;
        }) : allItems;
        document.getElementById("tlCount").textContent = q ? ("找到 " + list.length + " 条相关历史节点") : ("共收录 " + list.length + " 个历史节点（涵盖第 1–10 章）");
        if (!list.length) {
          document.getElementById("tlList").innerHTML = '<div class="empty">没有找到匹配的节点，换个关键词试试？</div>';
          return;
        }
        document.getElementById("tlList").innerHTML = list.map(function (it, idx) {
          return '<div class="gtl-item' + (idx % 2 ? " gold-edge" : "") + '">' +
            '<div class="gtl-head"><span class="gtl-yr">' + esc(it.yr) + '</span>' +
            '<a class="gtl-ch" href="#/ch/' + it.week + '">第 ' + it.week + " 章 · " + esc(it.chName) + " →</a></div>" +
            '<div class="gtl-t">' + esc(it.title) + '</div>' +
            '<div class="gtl-desc">' + nl(it.desc) + "</div></div>";
        }).join("");
      }
      renderList("");
      document.getElementById("tlSearch").addEventListener("input", function (e) { renderList(e.target.value); });
    }

    document.getElementById("tabPlan").onclick = function () { location.hash = "#/plan"; };
    document.getElementById("tabTl").onclick = function () { location.hash = "#/plan/timeline"; };
    if (mode === "timeline") drawTimeline(); else drawSchedule();
  }

  /* ---------------- PPT 下载页（手机卡片化 + 微信提示） ---------------- */
  function renderDownloads() {
    var html = '<h2 class="section-title" style="margin-top:4px">PPT 课件下载</h2>' +
      '<div class="note wechat"><b>📱 微信用户提示：</b>微信内置浏览器可能会拦截文件下载。若点击下载无反应，请点击右上角 <b>「⋯」</b> 选择 <b>「在浏览器打开」</b> 即可顺利保存。</div>' +
      '<p class="ref">每份 14 页，16:9 宽屏，适合主日现场投影/电视展示（支持 PowerPoint、WPS、Keynote）。</p>' +
      '<div class="list-cards">';
    CH.forEach(function (c) {
      html += '<div class="item-card">' +
        '<div class="top"><span class="wk">第 ' + c.week_num + ' 周 · ' + esc(c.page_range) + '</span><span class="pg">' + c.ppt_size_kb + ' KB</span></div>' +
        '<h3>' + esc(c.ch_title) + '</h3>' +
        '<p class="desc">' + esc(c.subtitle) + '</p>' +
        '<div class="foot">' +
        '<a class="btn sm" href="#/ch/' + c.week_num + '">📖 手机导读</a>' +
        pptBtn(c, "primary sm") +
        '</div></div>';
    });
    html += "</div>";
    app.innerHTML = html;
  }

  /* ---------------- 进度页（测试 + 行动打卡双统计） ---------------- */
  function renderProgress() {
    var s = loadScores();
    var acts = loadActions();
    var testedCount = 0;
    var totalQuestions = 0;
    var totalCorrect = 0;
    CH.forEach(function (c) {
      var r = s[c.week_num];
      if (r) {
        testedCount++;
        totalQuestions += r.total;
        totalCorrect += r.best;
      }
    });
    var totalAct = countTotalActions(acts);

    var html = '<h2 class="section-title" style="margin-top:4px">我的学习进度</h2>';
    html += '<div class="progress-summary">' +
      '<div class="stat-card"><div class="num">' + testedCount + ' / ' + CH.length + '</div><div class="lbl">已测章节</div></div>' +
      '<div class="stat-card"><div class="num">' + (testedCount ? Math.round((totalCorrect / totalQuestions) * 100) + '%' : '—') + '</div><div class="lbl">综合正确率</div></div>' +
      '<div class="stat-card"><div class="num">' + totalCorrect + ' / ' + (testedCount ? totalQuestions : 0) + '</div><div class="lbl">最佳总得分</div></div>' +
      '<div class="stat-card"><div class="num">' + totalAct + ' / ' + (CH.length * 2) + '</div><div class="lbl">行动打卡</div></div>' +
      '</div>';

    html += '<div class="progress-list">';
    CH.forEach(function (c) {
      var r = s[c.week_num];
      var aCnt = countChapterActions(c.week_num, acts);
      var isDone = !!r;
      var scorePct = r ? Math.round((r.best / r.total) * 100) : 0;
      var statusClass = !isDone ? 'pending' : (scorePct >= 80 ? 'good' : (scorePct >= 60 ? 'pass' : 'retry'));

      html += '<div class="progress-card ' + statusClass + '">' +
        '<div class="card-top">' +
          '<div class="ch-badge">第 ' + c.week_num + ' 周 · 行动打卡 ' + aCnt + '/2</div>' +
          '<div class="score-pill">' + (r ? r.best + ' / ' + r.total + ' 题' : '未测试') + '</div>' +
        '</div>' +
        '<h3 class="ch-title">' + esc(c.ch_title) + '</h3>' +
        '<p class="ch-sub">' + esc(c.subtitle) + '</p>' +
        '<div class="card-bar"><div class="fill" style="width:' + scorePct + '%"></div></div>' +
        '<div class="card-footer">' +
          '<span class="attempts-text">' + (r ? '已测 ' + r.attempts + ' 次 · 最近 ' + r.last + '/' + r.total : '学完本章后可自测') + '</span>' +
          '<div class="actions" style="margin:0">' +
            '<a class="btn sm" href="#/ch/' + c.week_num + '">阅读</a>' +
            '<a class="btn sm ' + (isDone ? 'primary' : 'gold') + '" href="#/quiz/' + c.week_num + '">' + (isDone ? '再测一次' : '开始测试') + '</a>' +
          '</div>' +
        '</div>' +
      '</div>';
    });
    html += '</div>';

    html += '<div class="actions" style="margin-top:24px;justify-content:center"><button class="btn sm" id="reset">清除本设备测试与打卡记录</button></div>';
    app.innerHTML = html;
    document.getElementById("reset").onclick = function () {
      if (confirm("确定清除本浏览器中的全部测试成绩与行动打卡记录？")) {
        localStorage.removeItem(STORE_KEY);
        localStorage.removeItem(ACTION_KEY);
        renderProgress();
      }
    };
  }

  /* ---------------- 章节阅读（吸顶快捷标签 + 折叠主持流程 + 行动打卡 + 专注朗读） ---------------- */
  function renderChapter(n) {
    var c = CH[n - 1];
    if (!c) return notFound();
    try { localStorage.setItem(LAST_CH_KEY, String(n)); } catch (e) {}
    var acts = loadActions();

    var sec = [
      ["sec-context", "历史脉络"],
      ["sec-reading", "齐读原文"],
      ["sec-discuss", "深度讨论"],
      ["sec-action", "行动挑战"],
      ["sec-prayer", "回应祷告"],
      ["sec-next", n < CH.length ? "下周预习" : "课程总结"]
    ];

    // 桌面侧栏目录
    var toc = '<aside class="toc"><b>第 ' + n + " 周 · 目录</b>" +
      sec.map(function (s) { return '<a href="#/ch/' + n + "/" + s[0] + '">' + s[1] + "</a>"; }).join("") +
      '<div class="toc-actions"><a class="btn primary sm" href="#/quiz/' + n + '">📝 本章测试</a>' + pptBtn(c, "sm") + "</div></aside>";

    // 手机吸顶横向标签栏
    var pillNav = '<div class="mobile-pill-nav">' +
      sec.map(function (s) { return '<a href="#/ch/' + n + "/" + s[0] + '">' + s[1] + "</a>"; }).join("") +
      '<a class="accent" href="#/quiz/' + n + '">📝 测试</a>' +
      "</div>";

    var h = '<div class="ch-head"><div class="week">第 ' + n + " 周 / 共 " + CH.length + " 周 · 原书 " + esc(c.page_range) + "</div>" +
      "<h1>" + esc(c.ch_title) + "</h1><p>" + esc(c.subtitle) + "</p>" +
      '<div class="actions" style="margin-top:14px"><a class="btn gold sm" href="#/quiz/' + n + '">📝 本章测试</a>' + pptBtn(c, "sm") + "</div></div>";

    // 默认折叠的带领人/现场流程与破冰
    h += '<details class="leader-fold"><summary>📋 现场聚会流程（95分钟）与破冰提问</summary><div class="fold-inner">' +
      '<div class="schedule">' +
      '<div><b>① 敬拜破冰</b><span class="min">10 分钟</span><br>' + nl(c.schedule_step1_desc) + "</div>" +
      '<div><b>② 脉络串讲</b><span class="min">10 分钟</span><br>' + nl(c.schedule_step2_desc) + "</div>" +
      '<div><b>③ 齐读原文</b><span class="min">20 分钟</span><br>' + nl(c.schedule_step3_desc) + "</div>" +
      '<div><b>④ 深度讨论</b><span class="min">45 分钟</span><br>3 个递进议题，每题约 15 分钟</div>' +
      '<div><b>⑤ 行动与祷告</b><span class="min">10 分钟</span><br>2 项行动挑战 + 回应祷告</div></div>' +
      '<h4 style="margin-top:14px">💬 敬拜破冰提问</h4><div class="banner">' + nl(c.icebreaker_questions) + "</div>" +
      "</div></details>";

    // 历史脉络
    var ctx = "<h3>" + esc(c.s3_title) + '</h3><div class="timeline">' +
      (c.s3_milestones || []).map(function (m, i) {
        return '<div class="milestone' + (i % 2 ? " alt" : "") + '"><div class="yr">' + esc(m[0]) +
          '</div><div class="t">' + esc(m[1]) + "</div>" + nl(m[2]) + "</div>";
      }).join("") + "</div>";
    ctx += "<h3>" + esc(c.s4_title) + '</h3><p class="ref">' + esc(c.s4_ref) + "</p>" +
      twoCols(c.s4_left_header, c.s4_left_bullets, c.s4_right_header, c.s4_right_bullets);
    ctx += "<h3>" + esc(c.s5_title) + '</h3><p class="ref">' + esc(c.s5_ref) + '</p><div class="cols">' +
      (c.s5_cols || []).map(function (col) {
        return '<div class="col"><h4>' + esc(col[0]) + "</h4>" + bullets(col[1]) + "</div>";
      }).join("") + "</div>";
    ctx += "<h3>" + esc(c.s6_title) + '</h3><p class="ref">' + esc(c.s6_ref) + "</p>" +
      twoCols(c.s6_left_header, c.s6_left_bullets, c.s6_right_header, c.s6_right_bullets);
    h += block("sec-context", "历史脉络串讲", "10 分钟", ctx);

    // 齐读原文（带大字朗读按钮）
    var rd = "<h3>" + esc(c.s7_title) + "</h3>" + reading(c.reading_1) + reading(c.reading_2) +
      "<h3>" + esc(c.s8_title) + "</h3>" + reading(c.reading_3) + reading(c.reading_4);
    h += block("sec-reading", "齐读原文", "20 分钟", rd, '<button type="button" class="btn sm" id="focusReadingBtn">🔍 大字朗读</button>');

    // 深度讨论
    var ds = (c.discussions || []).map(function (d) {
      return '<div class="discussion"><h3>' + esc(d.title) + '</h3><div class="banner">' + nl(d.banner) + "</div>" +
        "<h4>" + esc(d.q1_title) + "</h4>" + bullets(d.q1_bullets) +
        "<h4>" + esc(d.q2_title) + "</h4>" + bullets(d.q2_bullets) + "</div>";
    }).join("");
    h += block("sec-discuss", "深度讨论", "45 分钟", ds);

    // 行动挑战（可勾选打卡）
    var ac = [c.challenge_1, c.challenge_2].filter(Boolean).map(function (x, idx) {
      var ci = idx + 1;
      var isChk = !!acts[n + "_" + ci];
      return '<div class="challenge' + (isChk ? " checked" : "") + '" id="chg_' + ci + '">' +
        "<h4>" + esc(x[0]) + "</h4>" + bullets(x[1]) +
        '<label class="checkin-label"><input type="checkbox" class="chg-cb" data-ci="' + ci + '"' +
        (isChk ? " checked" : "") + '><span>' + (isChk ? "✅ 已完成本周操练" : "打卡：我已完成这项本周行动") + "</span></label></div>";
    }).join("");
    h += block("sec-action", "本周行动挑战", "可打卡", ac);

    // 回应祷告（带大字朗读按钮）
    h += block("sec-prayer", "回应祷告", "10 分钟",
      '<div class="banner">' + nl(c.prayer_guide) + '</div><div class="prayer"><div class="pt">' +
      esc(c.closing_prayer_title) + "</div>" + nl(c.closing_prayer_text) + "</div>",
      '<button type="button" class="btn sm" id="focusPrayerBtn">🔍 大字同读</button>');

    // 下周预习
    h += block("sec-next", c.s14_title || "下周预习", "",
      '<p class="ref">' + esc(c.s14_ref) + "</p><p><b>" + esc(c.s14_heading) + "</b></p>" + bullets(c.s14_bullets));

    h += '<div class="pager">' +
      (n > 1 ? '<a class="btn" href="#/ch/' + (n - 1) + '">← 第 ' + (n - 1) + " 章</a>" : "") +
      '<a class="btn primary" href="#/quiz/' + n + '">完成阅读，去做本章测试 →</a>' +
      (n < CH.length ? '<a class="btn" href="#/ch/' + (n + 1) + '">第 ' + (n + 1) + " 章 →</a>" : "") +
      "</div>";

    app.innerHTML = pillNav + '<div class="reader">' + toc + "<div>" + h + "</div></div>";

    // 绑定行动打卡事件
    app.querySelectorAll(".chg-cb").forEach(function (cb) {
      cb.addEventListener("change", function () {
        var ci = parseInt(cb.getAttribute("data-ci"), 10);
        toggleAction(n, ci, cb.checked);
        var box = document.getElementById("chg_" + ci);
        box.classList.toggle("checked", cb.checked);
        cb.nextElementSibling.textContent = cb.checked ? "✅ 已完成本周操练" : "打卡：我已完成这项本周行动";
      });
    });

    // 绑定大字朗读弹窗
    document.getElementById("focusReadingBtn").onclick = function () {
      var list = [c.reading_1, c.reading_2, c.reading_3, c.reading_4].filter(Boolean);
      var fHtml = list.map(function (r) {
        return '<div class="f-sec"><div class="f-title">' + esc(r[0]) + "</div><div>" + nl(r[1]) + "</div></div>";
      }).join("");
      window.openFocusModal("第 " + n + " 章 · 齐读原文", fHtml);
    };
    document.getElementById("focusPrayerBtn").onclick = function () {
      var fHtml = '<div class="f-sec"><div class="f-title">' + esc(c.closing_prayer_title) +
        "</div><div>" + nl(c.closing_prayer_text) + "</div></div>";
      window.openFocusModal("第 " + n + " 章 · 结束祷告", fHtml);
    };
  }

  function block(id, title, time, inner, extraBtn) {
    return '<section class="block" id="' + id + '"><div class="block-head"><h2>' + esc(title) +
      (time ? ' <span class="time">' + esc(time) + "</span>" : "") + "</h2>" + (extraBtn || "") + "</div>" + inner + "</section>";
  }
  function twoCols(lh, lb, rh, rb) {
    return '<div class="cols"><div class="col"><h4>' + esc(lh) + "</h4>" + bullets(lb) +
      '</div><div class="col"><h4>' + esc(rh) + "</h4>" + bullets(rb) + "</div></div>";
  }
  function reading(r) {
    if (!r) return "";
    return '<div class="reading"><div class="rt">' + esc(r[0]) + '</div><div class="rx">' + nl(r[1]) + "</div></div>";
  }

  /* ---------------- 在线测试（支持逐题/全览切换 + 交卷后仅看错题） ---------------- */
  function renderQuiz(n) {
    var c = CH[n - 1];
    if (!c) return notFound();
    var qs = c.quiz || [];
    if (!qs.length) {
      app.innerHTML = '<div class="empty">本章测试题正在准备中……<br><br><a class="btn" href="#/ch/' + n + '">返回阅读</a></div>';
      return;
    }
    var letters = ["A", "B", "C", "D", "E", "F"];
    var prev = loadScores()[n];
    var stepMode = false;
    var curIdx = 0;
    var submitted = false;
    var wrongIndices = [];

    var h = '<div class="quiz-head"><div><h2 class="section-title" style="margin:0 0 4px">第 ' + n + " 章测试 · " +
      esc(chTitle(c)) + '</h2><p class="ref">共 ' + qs.length + " 题单选 · 原书 " + esc(c.page_range) +
      (prev ? " · 最佳：" + prev.best + "/" + prev.total : "") + "</p></div>" +
      '<div class="actions" style="margin:0"><a class="btn sm" href="#/ch/' + n + '">📖 回看本章</a></div></div>';

    h += '<div class="subtabs" id="quizModeBar">' +
      '<button type="button" id="mAll" class="active">📋 全部展开</button>' +
      '<button type="button" id="mStep">📱 逐题作答</button></div>';

    h += '<div id="stepHeader" style="display:none"><div class="step-bar"><span id="stepText">第 1 / ' + qs.length +
      ' 题</span><div class="step-track"><div class="step-fill" id="stepFill" style="width:' + Math.round(100 / qs.length) + '%"></div></div></div></div>';

    h += '<div id="result"></div><form id="quiz">';
    qs.forEach(function (q, i) {
      h += '<div class="qcard" id="q' + i + '" data-idx="' + i + '"><div class="qn">第 ' + (i + 1) + " 题" +
        (q.page ? " · " + esc(q.page) : "") + '</div><div class="qt">' + esc(q.q) + "</div>";
      q.options.forEach(function (o, j) {
        h += '<label class="opt" data-j="' + j + '"><input type="radio" name="q' + i + '" value="' + j + '">' +
          '<span><span class="letter">' + letters[j] + ".</span> " + esc(o) + "</span></label>";
      });
      h += '<div class="explain"><span class="verdict"></span> 正确答案：<b>' + letters[q.answer] + "</b>。" +
        esc(q.explain || "") + "</div></div>";
    });
    h += "</form>";

    h += '<div class="step-nav" id="stepNav" style="display:none">' +
      '<button type="button" class="btn" id="prevQ">← 上一题</button>' +
      '<button type="button" class="btn primary" id="nextQ">下一题 →</button></div>';

    h += '<div class="scorebox"><span>已作答 <span class="big" id="answered">0</span> / ' + qs.length +
      '</span><span class="actions" style="margin:0"><button class="btn gold" id="submit">提交答案</button>' +
      '<button class="btn" id="retry" style="display:none">重新测试</button></span></div>';
    app.innerHTML = h;

    var form = document.getElementById("quiz");
    var answeredEl = document.getElementById("answered");
    var cards = Array.prototype.slice.call(form.querySelectorAll(".qcard"));

    function syncView() {
      if (submitted) return;
      document.getElementById("stepHeader").style.display = stepMode ? "" : "none";
      document.getElementById("stepNav").style.display = stepMode ? "flex" : "none";
      cards.forEach(function (card, i) {
        card.classList.toggle("hidden-q", stepMode && i !== curIdx);
      });
      if (stepMode) {
        document.getElementById("stepText").textContent = "第 " + (curIdx + 1) + " / " + qs.length + " 题";
        document.getElementById("stepFill").style.width = Math.round(((curIdx + 1) / qs.length) * 100) + "%";
        document.getElementById("prevQ").disabled = curIdx === 0;
        document.getElementById("nextQ").disabled = curIdx === qs.length - 1;
      }
    }

    document.getElementById("mAll").onclick = function () {
      stepMode = false;
      this.classList.add("active");
      document.getElementById("mStep").classList.remove("active");
      syncView();
    };
    document.getElementById("mStep").onclick = function () {
      stepMode = true;
      this.classList.add("active");
      document.getElementById("mAll").classList.remove("active");
      syncView();
    };
    document.getElementById("prevQ").onclick = function () {
      if (curIdx > 0) { curIdx--; syncView(); window.scrollTo({ top: 0, behavior: "smooth" }); }
    };
    document.getElementById("nextQ").onclick = function () {
      if (curIdx < qs.length - 1) { curIdx++; syncView(); window.scrollTo({ top: 0, behavior: "smooth" }); }
    };

    form.addEventListener("change", function () {
      answeredEl.textContent = form.querySelectorAll("input:checked").length;
    });

    document.getElementById("submit").onclick = function () {
      var answered = form.querySelectorAll("input:checked").length;
      if (answered < qs.length && !confirm("还有 " + (qs.length - answered) + " 题未作答，确定提交吗？")) return;
      submitted = true;
      stepMode = false;
      document.getElementById("quizModeBar").style.display = "none";
      document.getElementById("stepHeader").style.display = "none";
      document.getElementById("stepNav").style.display = "none";

      var score = 0;
      wrongIndices = [];
      qs.forEach(function (q, i) {
        var card = document.getElementById("q" + i);
        card.classList.remove("hidden-q");
        var sel = form.querySelector('input[name="q' + i + '"]:checked');
        var v = sel ? parseInt(sel.value, 10) : -1;
        card.classList.add("locked");
        card.querySelectorAll("input").forEach(function (inp) { inp.disabled = true; });
        card.querySelectorAll(".opt").forEach(function (lab) {
          var j = parseInt(lab.getAttribute("data-j"), 10);
          if (j === q.answer) lab.classList.add("correct");
          else if (j === v) lab.classList.add("wrong");
        });
        var vd = card.querySelector(".verdict");
        if (v === q.answer) { score++; vd.textContent = "✔ 回答正确！"; vd.className = "verdict ok"; }
        else { wrongIndices.push(i); vd.textContent = v < 0 ? "✘ 未作答。" : "✘ 回答错误。"; vd.className = "verdict no"; }
      });

      saveScore(n, score, qs.length);
      var pct = score / qs.length;
      var msg = pct === 1 ? "满分！感谢主，你对本章掌握得非常扎实。" :
        pct >= 0.8 ? "很好！点击下方「只看错题」快速复习薄弱点。" :
        pct >= 0.6 ? "及格了，建议查看错题解析，巩固本章重点。" :
        "建议回看本章导读与原文，再来挑战！";

      var filterHtml = wrongIndices.length > 0
        ? '<div class="filter-bar"><button type="button" class="btn sm primary" id="fltAll">查看全部 (' + qs.length +
          ')</button><button type="button" class="btn sm" id="fltWrong">只看错题 (' + wrongIndices.length + ")</button></div>"
        : "";

      document.getElementById("result").innerHTML = '<div class="result"><div class="score">' + score + " / " + qs.length +
        '</div><p class="msg">' + msg + '</p>' + filterHtml +
        '<div class="actions" style="justify-content:center;margin-top:12px">' +
        (n < CH.length ? '<a class="btn primary" href="#/ch/' + (n + 1) + '">进入第 ' + (n + 1) + " 章 →</a>" :
          '<a class="btn primary" href="#/progress">查看全部进度</a>') + "</div></div>";

      if (wrongIndices.length > 0) {
        var btnAll = document.getElementById("fltAll");
        var btnWrong = document.getElementById("fltWrong");
        btnAll.onclick = function () {
          btnAll.classList.add("primary"); btnWrong.classList.remove("primary");
          cards.forEach(function (card) { card.classList.remove("hidden-q"); });
        };
        btnWrong.onclick = function () {
          btnWrong.classList.add("primary"); btnAll.classList.remove("primary");
          cards.forEach(function (card, i) {
            card.classList.toggle("hidden-q", wrongIndices.indexOf(i) === -1);
          });
        };
      }

      this.style.display = "none";
      document.getElementById("retry").style.display = "";
      window.scrollTo({ top: 0, behavior: "smooth" });
    };
    document.getElementById("retry").onclick = function () { renderQuiz(n); window.scrollTo(0, 0); };
  }

  function notFound() {
    app.innerHTML = '<div class="empty">页面不存在。<br><br><a class="btn" href="#/">返回首页</a></div>';
  }

  /* ---------------- 路由 ---------------- */
  function route() {
    var hash = location.hash || "#/";
    var parts = hash.replace(/^#\/?/, "").split("/");
    var navKey = (parts[0] === "ch" || parts[0] === "quiz") ? "#/" : ("#/" + (parts[0] || ""));
    setActive(navKey);
    var anchor = null;
    if (parts[0] === "ch") { renderChapter(parseInt(parts[1], 10)); anchor = parts[2]; }
    else if (parts[0] === "quiz") renderQuiz(parseInt(parts[1], 10));
    else if (parts[0] === "plan") renderPlan(parts[1]);
    else if (parts[0] === "downloads") renderDownloads();
    else if (parts[0] === "progress") renderProgress();
    else renderHome();
    if (anchor) {
      var el = document.getElementById(anchor);
      if (el) el.scrollIntoView({ behavior: "smooth" });
    } else {
      window.scrollTo(0, 0);
    }
  }
  window.addEventListener("hashchange", route);
  route();
})();
