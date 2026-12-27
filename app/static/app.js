/* Transcribe Studio — vanilla JS front end */
(() => {
  "use strict";

  // ---------------------------------------------------------------- utils
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const h = (html) => { const t = document.createElement("template"); t.innerHTML = html.trim(); return t.content.firstElementChild; };
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  };

  // ---------------------------------------------------------------- i18n
  const I18N = {
    zh: {
      "brand.sub": "WhisperX · 中英识别", "nav.new": "新建转写", "nav.history": "历史记录",
      "side.empty": "还没有转写记录。拖一个音频进来试试吧。",
      "status.queued": "排队中", "status.running": "处理中", "status.error": "失败",
      "queue.pos": "第 {n} 位",
      "stage.load": "加载模型", "stage.vad": "语音检测", "stage.detect": "识别语言",
      "stage.transcribe": "转写", "stage.align": "对齐", "stage.diarize": "说话人分离",
      "msg.load": "加载模型", "msg.vad": "语音活动检测", "msg.detect": "识别语言",
      "msg.transcribe": "转写中", "msg.align": "时间戳对齐", "msg.diarize": "说话人分离",
      "hero.title": "把录音变成<em>稿子</em>",
      "hero.sub": "拖入音频，自动识别中文 / 英文，区分说话人，一键导出 Word、字幕与文本。",
      "drop.title": "拖拽音频或视频文件到这里",
      "drop.hint": "MP3 · M4A · WAV · FLAC · OGG · MP4 · MOV… 支持多选，最大 2 GB",
      "drop.pick": "选择文件",
      "opt.lang": "语言", "opt.auto": "自动识别", "opt.zh": "中文", "opt.en": "English",
      "opt.diarize": "区分说话人", "opt.count": "人数", "opt.countAuto": "自动", "opt.countN": "{n} 人",
      "feat.1.t": "中英混说也能认", "feat.1.d": "按语音片段逐段识别语言，中英夹杂的会议不会被硬翻成一种语言。",
      "feat.2.t": "谁说了什么", "feat.2.d": "pyannote 说话人分离，可直接改名，导出时生效。",
      "feat.3.t": "逐句对齐回放", "feat.3.d": "点击任一句即可跳转播放，播放时自动高亮跟随。",
      "up.processing": "处理中…", "up.badType": "请选择音频或视频文件", "up.queued": "已加入队列：{name}",
      "up.failed": "上传失败", "up.network": "网络错误",
      "job.notFound": "找不到这个任务", "job.back": "返回",
      "opt.summary.auto": "自动识别语言", "opt.summary.nSpk": "{n} 位说话人", "opt.summary.diarize": "区分说话人",
      "opt.summary.noDiarize": "不区分说话人",
      "prog.failed": "转写失败", "prog.queued": "排队中", "prog.ahead": "（前面还有 {n} 个）",
      "prog.eta": "预计还需 {t}", "prog.elapsed": "已用 {t}",
      "btn.retry": "重试", "btn.delete": "删除", "btn.copy": "复制", "btn.download": "下载",
      "del.confirm": "确定删除「{title}」？音频和稿子都会被删除。", "del.done": "已删除",
      "spk.default": "说话人 {n}", "spk.rename": "点击修改说话人名字", "spk.hint": "点击名字可改名，导出时生效",
      "stat.words": "{n} 字词 · {s} 句", "stat.speakers": "{n} 位说话人",
      "fmt.docx": "Word 文档", "fmt.docx.d": "排版好的稿子，可直接编辑",
      "fmt.txt": "纯文本", "fmt.txt.d": "按说话人分段",
      "fmt.md": "Markdown", "fmt.md.d": "适合笔记软件",
      "fmt.srt": "SRT 字幕", "fmt.srt.d": "视频字幕通用格式",
      "fmt.vtt": "WebVTT 字幕", "fmt.vtt.d": "网页播放器字幕",
      "fmt.json": "JSON", "fmt.json.d": "含逐词时间戳",
      "dl.ts": "文本中包含时间戳", "dl.started": "开始下载",
      "search.ph": "搜索稿子…  (Enter 下一个)", "search.count": "{n} 处",
      "tr.empty": "没有识别到语音内容",
      "copy.ok": "已复制到剪贴板", "copy.fail": "复制失败，请用下载",
      "pl.play": "播放", "pl.back": "后退 10 秒", "pl.fwd": "前进 10 秒", "pl.rate": "播放速度",
      "pl.follow": "跟随", "pl.followTip": "自动滚动跟随",
      "pl.unsupported": "音频无法播放（浏览器不支持该格式）", "pl.fail": "无法播放音频",
      "t.sec": "{s} 秒", "t.min": "{m} 分 {s} 秒", "t.hour": "{h} 小时 {m} 分",
      "ago.now": "刚刚", "ago.min": "{n} 分钟前", "ago.hour": "{n} 小时前", "ago.date": "{m}月{d}日",
      "lang.zh": "中文", "lang.en": "English",
    },
    en: {
      "brand.sub": "WhisperX · Chinese & English", "nav.new": "New transcription", "nav.history": "History",
      "side.empty": "No transcriptions yet. Drop an audio file in to get started.",
      "status.queued": "Queued", "status.running": "Processing", "status.error": "Failed",
      "queue.pos": "#{n} in line",
      "stage.load": "Load models", "stage.vad": "Detect speech", "stage.detect": "Detect language",
      "stage.transcribe": "Transcribe", "stage.align": "Align", "stage.diarize": "Speakers",
      "msg.load": "Loading models", "msg.vad": "Detecting speech", "msg.detect": "Detecting language",
      "msg.transcribe": "Transcribing", "msg.align": "Aligning timestamps", "msg.diarize": "Identifying speakers",
      "hero.title": "Turn recordings into <em>transcripts</em>",
      "hero.sub": "Drop in audio. Chinese and English are detected automatically, speakers are labelled, and you can export to Word, subtitles or text.",
      "drop.title": "Drag audio or video files here",
      "drop.hint": "MP3 · M4A · WAV · FLAC · OGG · MP4 · MOV… multiple files, up to 2 GB",
      "drop.pick": "Choose files",
      "opt.lang": "Language", "opt.auto": "Auto", "opt.zh": "中文", "opt.en": "English",
      "opt.diarize": "Label speakers", "opt.count": "Speakers", "opt.countAuto": "Auto", "opt.countN": "{n}",
      "feat.1.t": "Handles mixed languages", "feat.1.d": "Language is detected for every piece of speech, so a Chinese–English meeting keeps both languages.",
      "feat.2.t": "Who said what", "feat.2.d": "pyannote speaker diarization. Rename speakers, and exports use the new names.",
      "feat.3.t": "Synced playback", "feat.3.d": "Click any sentence to play from there. The current sentence is highlighted as it plays.",
      "up.processing": "Processing…", "up.badType": "Please choose an audio or video file", "up.queued": "Queued: {name}",
      "up.failed": "Upload failed", "up.network": "Network error",
      "job.notFound": "Transcription not found", "job.back": "Back",
      "opt.summary.auto": "Auto language", "opt.summary.nSpk": "{n} speakers", "opt.summary.diarize": "Label speakers",
      "opt.summary.noDiarize": "No speaker labels",
      "prog.failed": "Transcription failed", "prog.queued": "Queued", "prog.ahead": " ({n} ahead)",
      "prog.eta": "About {t} left", "prog.elapsed": "{t} elapsed",
      "btn.retry": "Retry", "btn.delete": "Delete", "btn.copy": "Copy", "btn.download": "Download",
      "del.confirm": "Delete “{title}”? The audio and transcript will both be removed.", "del.done": "Deleted",
      "spk.default": "Speaker {n}", "spk.rename": "Click to rename this speaker", "spk.hint": "Click a name to rename. Exports use the new name.",
      "stat.words": "{n} words · {s} sentences", "stat.speakers": "{n} speakers",
      "fmt.docx": "Word document", "fmt.docx.d": "Formatted and editable",
      "fmt.txt": "Plain text", "fmt.txt.d": "Paragraphs by speaker",
      "fmt.md": "Markdown", "fmt.md.d": "For note-taking apps",
      "fmt.srt": "SRT subtitles", "fmt.srt.d": "Standard video subtitles",
      "fmt.vtt": "WebVTT subtitles", "fmt.vtt.d": "For web players",
      "fmt.json": "JSON", "fmt.json.d": "With word-level timestamps",
      "dl.ts": "Include timestamps in text", "dl.started": "Download started",
      "search.ph": "Search transcript…  (Enter for next)", "search.count": "{n} matches",
      "tr.empty": "No speech was recognised",
      "copy.ok": "Copied to clipboard", "copy.fail": "Copy failed. Use Download instead",
      "pl.play": "Play", "pl.back": "Back 10 s", "pl.fwd": "Forward 10 s", "pl.rate": "Playback speed",
      "pl.follow": "Follow", "pl.followTip": "Scroll along with playback",
      "pl.unsupported": "This audio format can't be played in the browser", "pl.fail": "Unable to play audio",
      "t.sec": "{s}s", "t.min": "{m}m {s}s", "t.hour": "{h}h {m}m",
      "ago.now": "just now", "ago.min": "{n} min ago", "ago.hour": "{n} h ago", "ago.date": "{mon} {d}",
      "lang.zh": "Chinese", "lang.en": "English",
    },
  };
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  let LANG = store.get("uiLang", "zh") === "en" ? "en" : "zh";
  const t = (key, vars = {}) => (I18N[LANG][key] ?? I18N.zh[key] ?? key).replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? "");

  const fmtTime = (s) => {
    s = Math.max(0, Math.floor(s || 0));
    const hh = Math.floor(s / 3600), mm = Math.floor((s % 3600) / 60), ss = s % 60;
    const p = (n) => String(n).padStart(2, "0");
    return hh ? `${hh}:${p(mm)}:${p(ss)}` : `${p(mm)}:${p(ss)}`;
  };
  const fmtDur = (s) => {
    if (!s) return "—";
    s = Math.round(s);
    if (s < 60) return t("t.sec", { s });
    const m = Math.floor(s / 60), hh = Math.floor(m / 60);
    return hh ? t("t.hour", { h: hh, m: m % 60 }) : t("t.min", { m, s: s % 60 });
  };
  const fmtSize = (b) => (b > 1 << 30 ? (b / (1 << 30)).toFixed(1) + " GB" : b > 1 << 20 ? (b / (1 << 20)).toFixed(1) + " MB" : Math.max(1, Math.round(b / 1024)) + " KB");
  const fmtAgo = (ts) => {
    const d = Date.now() / 1000 - ts;
    if (d < 60) return t("ago.now");
    if (d < 3600) return t("ago.min", { n: Math.floor(d / 60) });
    if (d < 86400) return t("ago.hour", { n: Math.floor(d / 3600) });
    const dt = new Date(ts * 1000);
    return t("ago.date", { m: dt.getMonth() + 1, mon: MONTHS[dt.getMonth()], d: dt.getDate() });
  };
  const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

  async function api(path, opts = {}) {
    const r = await fetch(path, { headers: opts.body && !(opts.body instanceof FormData) ? { "Content-Type": "application/json" } : {}, ...opts });
    if (!r.ok) {
      let msg = r.statusText;
      try { msg = (await r.json()).detail || msg; } catch {}
      throw new Error(msg);
    }
    return r.json();
  }

  let toastTimer;
  function toast(msg) {
    const el = $("#toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2400);
  }

  const ICON = {
    clock: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    users: '<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.8c1.9.7 3.1 2.5 3.5 5.2"/></svg>',
    text: '<svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h10"/></svg>',
    globe: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z"/></svg>',
    search: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>',
    download: '<svg viewBox="0 0 24 24"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>',
    copy: '<svg viewBox="0 0 24 24"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h8"/></svg>',
    trash: '<svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
    play: '<svg viewBox="0 0 24 24"><path d="M8 5.5v13a1 1 0 0 0 1.5.9l10.5-6.5a1 1 0 0 0 0-1.8L9.5 4.6A1 1 0 0 0 8 5.5z"/></svg>',
    pause: '<svg viewBox="0 0 24 24"><rect x="6" y="5" width="4" height="14" rx="1.2"/><rect x="14" y="5" width="4" height="14" rx="1.2"/></svg>',
    check: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    file: '<svg viewBox="0 0 24 24"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/></svg>',
    retry: '<svg viewBox="0 0 24 24"><path d="M4 12a8 8 0 1 0 2.3-5.7M4 4v4h4"/></svg>',
    follow: '<svg viewBox="0 0 24 24"><path d="M12 5v14M6 13l6 6 6-6"/></svg>',
    back: '<svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg>',
    lang: '<svg viewBox="0 0 24 24"><path d="M4 5h8M8 3v2M6 5c0 4 2.5 7 6 8M10 5c-.5 3.5-2.8 6.6-6 8M13 21l4-10 4 10M14.5 17.5h5"/></svg>',
    wave: '<svg viewBox="0 0 24 24"><path d="M4 10v4M8 6v12M12 9v6M16 4v16M20 10v4"/></svg>',
    speaker: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4.2-6 8-6s7 2 8 6"/></svg>',
    pen: '<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16v4z"/><path d="M13.5 6.5l4 4"/></svg>',
  };

  const SPK_COLORS = ["#e8633a", "#3a7be8", "#2f9e6e", "#9b59d0", "#d4a017", "#d04a7a", "#1fa3a3", "#7a8a2e"];
  const LANG_COLORS = { zh: "#e8633a", en: "#3a7be8" };
  const langName = (l) => (I18N[LANG]["lang." + l] ? t("lang." + l) : l);
  const STEPS = ["load", "vad", "detect", "transcribe", "align", "diarize"];
  const stageMsg = (j) => (I18N.zh["msg." + j.stage] ? t("msg." + j.stage) : j.message || t("status.running"));

  // ---------------------------------------------------------------- state
  const S = {
    jobs: [],
    system: null,
    opts: store.get("opts", { language: "auto", diarize: true, speakers: "auto" }),
    uploads: [],
    cleanup: [],
    route: null,
  };

  // ---------------------------------------------------------------- sidebar
  async function refreshJobs() {
    try { S.jobs = await api("/api/jobs"); } catch { return; }
    renderSidebar();
  }

  function renderSidebar() {
    const list = $("#jobList");
    const cur = S.route?.id;
    if (!S.jobs.length) {
      list.innerHTML = `<div class="empty-side">${t("side.empty")}</div>`;
      return;
    }
    list.innerHTML = S.jobs.map((j) => {
      const langs = j.languages ? Object.keys(j.languages).map(langName).join(" · ") : "";
      const sub = j.status === "done"
        ? `${fmtTime(j.duration)}${langs ? " · " + langs : ""}`
        : j.status === "running" ? `${stageMsg(j)} · ${Math.round(j.progress * 100)}%`
        : j.status === "queued" ? `${t("status.queued")}${j.queue_position ? ` · ${t("queue.pos", { n: j.queue_position })}` : ""}`
        : t("status.error");
      return `<a class="job-item ${j.id === cur ? "active" : ""}" href="#/job/${j.id}">
        <span class="dot ${j.status}"></span>
        <span class="t">${esc(j.title)}</span>
        <span class="s">${esc(sub)}<span style="margin-left:auto">${fmtAgo(j.created_at)}</span></span>
        ${j.status === "running" ? `<span class="mini"><i style="width:${j.progress * 100}%"></i></span>` : ""}
      </a>`;
    }).join("");
  }

  function applyShell() {
    document.documentElement.lang = LANG === "zh" ? "zh-CN" : "en";
    $$("[data-i18n]").forEach((el) => (el.textContent = t(el.dataset.i18n)));
    $$("#uiLang button").forEach((b) => b.classList.toggle("on", b.dataset.v === LANG));
  }
  $$("#uiLang button").forEach((b) => (b.onclick = () => {
    if (b.dataset.v === LANG) return;
    LANG = b.dataset.v;
    store.set("uiLang", LANG);
    applyShell();
    route();
  }));

  function renderSys() {
    const s = S.system;
    if (!s) return;
    $("#sysInfo").innerHTML = `<span class="led"></span>${esc(s.model)} · ${esc((s.gpu || s.device).replace(/^NVIDIA (GeForce )?/, "").replace(/ GPU$/, ""))}`;
  }

  setInterval(() => {
    if (S.jobs.some((j) => j.status === "running" || j.status === "queued") || S.uploads.length) refreshJobs();
  }, 2000);

  // ---------------------------------------------------------------- router
  function route() {
    S.cleanup.splice(0).forEach((f) => f());
    closeSidebar();
    const m = location.hash.match(/^#\/job\/([\w-]+)/);
    S.route = m ? { name: "job", id: m[1] } : { name: "home" };
    renderSidebar();
    window.scrollTo(0, 0);
    if (S.route.name === "job") renderJob(S.route.id);
    else renderHome();
  }

  // ---------------------------------------------------------------- home
  function renderHome() {
    const o = S.opts;
    const bars = Array.from({ length: 28 }, (_, i) => `<i style="animation-delay:${(-(i * 0.09) % 1.4).toFixed(2)}s;height:${20 + ((i * 37) % 70)}%"></i>`).join("");
    const view = h(`<div>
      <section class="hero">
        <h1>${t("hero.title")}</h1>
        <p>${t("hero.sub")}</p>
      </section>
      <label class="drop" id="drop">
        <div class="wave">${bars}</div>
        <h2>${t("drop.title")}</h2>
        <p>${t("drop.hint")}</p>
        <span class="pick">${t("drop.pick")}</span>
        <input type="file" id="fileInput" multiple accept="audio/*,video/*,.m4a,.amr,.wma,.opus,.mkv" />
      </label>

      <div class="options">
        <div class="opt">${ICON.lang}<span>${t("opt.lang")}</span>
          <div class="seg" id="optLang">
            <button data-v="auto">${t("opt.auto")}</button><button data-v="zh">${t("opt.zh")}</button><button data-v="en">${t("opt.en")}</button>
          </div>
        </div>
        <div class="opt">${ICON.users}<span>${t("opt.diarize")}</span>
          <button class="switch" id="optDiarize" aria-label="${t("opt.diarize")}"></button>
        </div>
        <div class="opt"><span>${t("opt.count")}</span>
          <select class="sel" id="optSpk">
            <option value="auto">${t("opt.countAuto")}</option>
            ${[1, 2, 3, 4, 5, 6].map((n) => `<option value="${n}">${t("opt.countN", { n })}</option>`).join("")}
          </select>
        </div>
      </div>

      <div class="uploads" id="uploads"></div>

      <div class="features">
        <div class="feature"><div class="ic">${ICON.globe}</div><b>${t("feat.1.t")}</b><span>${t("feat.1.d")}</span></div>
        <div class="feature"><div class="ic">${ICON.speaker}</div><b>${t("feat.2.t")}</b><span>${t("feat.2.d")}</span></div>
        <div class="feature"><div class="ic">${ICON.wave}</div><b>${t("feat.3.t")}</b><span>${t("feat.3.d")}</span></div>
      </div>
    </div>`);
    $("#view").replaceChildren(view);

    const sync = () => {
      $$("#optLang button").forEach((b) => b.classList.toggle("on", b.dataset.v === o.language));
      $("#optDiarize").classList.toggle("on", o.diarize);
      $("#optSpk").value = o.speakers;
      $("#optSpk").disabled = !o.diarize;
      store.set("opts", o);
    };
    $$("#optLang button").forEach((b) => (b.onclick = () => { o.language = b.dataset.v; sync(); }));
    $("#optDiarize").onclick = () => { o.diarize = !o.diarize; sync(); };
    $("#optSpk").onchange = (e) => { o.speakers = e.target.value; sync(); };
    sync();

    const drop = $("#drop");
    const input = $("#fileInput");
    input.onchange = () => { startUploads([...input.files]); input.value = ""; };
    let depth = 0;
    drop.addEventListener("dragenter", (e) => { e.preventDefault(); depth++; drop.classList.add("over"); });
    drop.addEventListener("dragleave", () => { if (--depth <= 0) { depth = 0; drop.classList.remove("over"); } });
    drop.addEventListener("dragover", (e) => e.preventDefault());
    drop.addEventListener("drop", (e) => {
      e.preventDefault(); depth = 0; drop.classList.remove("over");
      startUploads([...e.dataTransfer.files]);
    });
    renderUploads();
  }

  // Dropping a file anywhere on the page uploads it too.
  window.addEventListener("dragover", (e) => e.preventDefault());
  window.addEventListener("drop", (e) => {
    e.preventDefault();
    if (!e.target.closest?.("#drop") && e.dataTransfer?.files?.length) {
      if (S.route?.name !== "home") location.hash = "#/";
      setTimeout(() => startUploads([...e.dataTransfer.files]), 0);
    }
  });

  function renderUploads() {
    const el = $("#uploads");
    if (!el) return;
    el.innerHTML = S.uploads.map((u) => `<div class="upload-row">
      <span>${esc(u.name)} <span style="color:var(--ink-3)">· ${fmtSize(u.size)}</span></span>
      <span style="color:${u.error ? "var(--err)" : "var(--ink-3)"}">${u.error ? esc(u.error) : u.pct >= 100 ? t("up.processing") : u.pct + "%"}</span>
      <span class="bar"><i style="width:${u.pct}%"></i></span>
    </div>`).join("");
  }

  function startUploads(files) {
    files = files.filter((f) => /^(audio|video)\//.test(f.type) || /\.(m4a|mp3|wav|flac|ogg|oga|opus|aac|amr|wma|webm|mp4|mov|mkv|avi|m4v)$/i.test(f.name));
    if (!files.length) return toast(t("up.badType"));
    const o = S.opts;
    const multi = files.length > 1;
    files.forEach((file) => {
      const u = { name: file.name, size: file.size, pct: 0, error: null };
      S.uploads.push(u);
      const fd = new FormData();
      fd.append("file", file);
      fd.append("language", o.language);
      fd.append("diarize", o.diarize);
      if (o.diarize && o.speakers !== "auto") { fd.append("min_speakers", o.speakers); fd.append("max_speakers", o.speakers); }
      const xhr = new XMLHttpRequest();
      xhr.open("POST", "/api/jobs");
      xhr.upload.onprogress = (e) => { if (e.lengthComputable) { u.pct = Math.round((e.loaded / e.total) * 100); renderUploads(); } };
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          const job = JSON.parse(xhr.responseText);
          S.uploads.splice(S.uploads.indexOf(u), 1);
          refreshJobs();
          if (!multi) location.hash = `#/job/${job.id}`;
          else { renderUploads(); toast(t("up.queued", { name: file.name })); }
        } else {
          let msg = t("up.failed");
          try { msg = JSON.parse(xhr.responseText).detail || msg; } catch {}
          u.error = msg; renderUploads();
          setTimeout(() => { S.uploads.splice(S.uploads.indexOf(u), 1); renderUploads(); }, 6000);
        }
      };
      xhr.onerror = () => { u.error = t("up.network"); renderUploads(); };
      xhr.send(fd);
    });
    renderUploads();
  }

  // ---------------------------------------------------------------- job
  async function renderJob(id) {
    $("#view").innerHTML = `<div class="card" style="padding:32px">${'<div class="skeleton"></div>'.repeat(5)}</div>`;
    let alive = true;
    S.cleanup.push(() => (alive = false));
    let timer = null;
    const tick = async () => {
      if (!alive) return;
      let job;
      try { job = await api(`/api/jobs/${id}`); }
      catch (e) { $("#view").innerHTML = `<div class="card progress-card"><h2>${t("job.notFound")}</h2><a class="btn" href="#/">${ICON.back}${t("job.back")}</a></div>`; return; }
      if (!alive) return;
      if (job.status === "done") { refreshJobs(); renderTranscript(job); return; }
      renderProgress(job);
      timer = setTimeout(tick, 1000);
    };
    S.cleanup.push(() => clearTimeout(timer));
    tick();
  }

  function renderProgress(job) {
    let card = $("#progressCard");
    if (!card) {
      const bars = Array.from({ length: 40 }, (_, i) => `<i style="animation-delay:${(-(i * 0.07) % 1.1).toFixed(2)}s"></i>`).join("");
      card = h(`<div class="card progress-card" id="progressCard">
        <div class="file"></div><h2></h2>
        <div class="big-wave">${bars}</div>
        <div class="pbar"><i></i></div>
        <div class="pmeta"><span class="pm-l"></span><span class="pm-r"></span></div>
        <div class="steps"></div>
        <div class="err-slot"></div>
      </div>`);
      $("#view").replaceChildren(card);
    }
    const err = job.status === "error";
    const opts = job.options || {};
    const optText = [
      opts.language === "auto" ? t("opt.summary.auto") : langName(opts.language),
      opts.diarize ? (opts.max_speakers ? t("opt.summary.nSpk", { n: opts.max_speakers }) : t("opt.summary.diarize")) : t("opt.summary.noDiarize"),
    ].join(" · ");
    $(".file", card).textContent = `${job.filename} · ${fmtSize(job.size)} · ${fmtDur(job.duration)} · ${optText}`;
    $("h2", card).textContent = err ? t("prog.failed") : job.status === "queued" ? `${t("prog.queued")}${job.queue_position ? t("prog.ahead", { n: job.queue_position - 1 }) : ""}` : `${stageMsg(job)}…`;
    $(".big-wave", card).style.display = err ? "none" : "";
    $(".pbar i", card).style.width = `${(job.progress || 0) * 100}%`;
    $(".pbar", card).style.display = err ? "none" : "";
    const elapsed = job.started_at ? Date.now() / 1000 - job.started_at : 0;
    let eta = "";
    if (job.progress > 0.12 && elapsed > 5) eta = t("prog.eta", { t: fmtDur(elapsed / job.progress - elapsed) });
    $(".pm-l", card).textContent = err ? "" : `${Math.round((job.progress || 0) * 100)}%${elapsed ? ` · ${t("prog.elapsed", { t: fmtDur(elapsed) })}` : ""}`;
    $(".pm-r", card).textContent = err ? "" : eta;
    const curIdx = STEPS.indexOf(job.stage);
    $(".steps", card).innerHTML = STEPS.filter((k) => k !== "diarize" || opts.diarize).map((k, i) => {
      const cls = err ? (i < curIdx ? "done" : "") : i < curIdx ? "done" : i === curIdx ? "cur" : "";
      return `<span class="step ${cls}"><span class="b">${cls === "done" ? ICON.check : ""}</span>${t("stage." + k)}</span>`;
    }).join("");
    $(".err-slot", card).innerHTML = err
      ? `<div class="err-box">${esc(job.error)}</div>
         <div style="margin-top:18px;display:flex;gap:10px;justify-content:center">
           <button class="btn primary" id="retryBtn">${ICON.retry}${t("btn.retry")}</button>
           <button class="btn danger" id="delBtn">${ICON.trash}${t("btn.delete")}</button>
         </div>`
      : "";
    if (err) {
      $("#retryBtn").onclick = async () => { await api(`/api/jobs/${job.id}/retry`, { method: "POST" }); refreshJobs(); route(); };
      $("#delBtn").onclick = () => deleteJob(job);
    }
  }

  async function deleteJob(job) {
    if (!confirm(t("del.confirm", { title: job.title }))) return;
    try {
      await api(`/api/jobs/${job.id}`, { method: "DELETE" });
      toast(t("del.done"));
      await refreshJobs();
      location.hash = "#/";
    } catch (e) { toast(e.message); }
  }

  // ---------------------------------------------------------------- transcript
  const CJK = /[　-〿一-鿿＀-￯]/;

  function buildParas(segs) {
    const paras = [];
    segs.forEach((s, i) => {
      const p = paras[paras.length - 1];
      if (p && p.speaker === (s.speaker || null) && s.start - p.end <= 3 && s.end - p.start <= 120) {
        p.end = s.end; p.idx.push(i);
      } else paras.push({ speaker: s.speaker || null, start: s.start, end: s.end, idx: [i] });
    });
    return paras;
  }

  function renderTranscript(job) {
    const res = job.result;
    const segs = res.segments;
    const speakers = job.speakers || [];
    const names = { ...(job.speaker_names || {}) };
    const colorOf = (spk) => SPK_COLORS[Math.max(0, speakers.indexOf(spk)) % SPK_COLORS.length];
    const nameOf = (spk) => names[spk] || (spk ? t("spk.default", { n: speakers.indexOf(spk) + 1 }) : "");
    const avatarOf = (spk) => (names[spk] ? [...names[spk]][0].toUpperCase() : String(speakers.indexOf(spk) + 1));
    const langs = res.languages || {};
    const langTotal = Object.values(langs).reduce((a, b) => a + b, 0) || 1;
    const spkSecs = {};
    segs.forEach((s) => { if (s.speaker) spkSecs[s.speaker] = (spkSecs[s.speaker] || 0) + (s.end - s.start); });
    const spkTotal = Object.values(spkSecs).reduce((a, b) => a + b, 0) || 1;
    // CJK characters count individually, latin text counts by word.
    const chars = segs.reduce((n, s) => n + (s.text.match(/[\u4e00-\u9fff]/g) || []).length + (s.text.replace(/[\u4e00-\u9fff]/g, " ").match(/[A-Za-z0-9']+/g) || []).length, 0);
    let withTs = store.get("withTs", true);

    const formats = [
      ...["docx", "txt", "md", "srt", "vtt", "json"].map((f) => [f, t("fmt." + f), t(`fmt.${f}.d`)]),
    ];

    const view = h(`<div>
      <div class="doc-head">
        <div class="crumbs"><a href="#/">${ICON.back}</a><span>${esc(job.filename)}</span><span>·</span><span>${fmtAgo(job.created_at)}</span></div>
        <input class="title-input" id="titleInput" value="${esc(job.title)}" spellcheck="false" />
        <div class="stats">
          <span class="chip">${ICON.clock}${fmtDur(res.duration)}</span>
          <span class="chip">${ICON.text}${t("stat.words", { n: chars.toLocaleString(), s: segs.length })}</span>
          ${Object.keys(langs).length ? `<span class="chip">${ICON.globe}
            <span class="lang-bar">${Object.entries(langs).map(([l, v]) => `<i style="width:${(v / langTotal) * 100}%;background:${LANG_COLORS[l] || "#888"}"></i>`).join("")}</span>
            ${Object.entries(langs).map(([l, v]) => `${langName(l)} ${Math.round((v / langTotal) * 100)}%`).join(" · ")}</span>` : ""}
          ${speakers.length ? `<span class="chip">${ICON.users}${t("stat.speakers", { n: speakers.length })}</span>` : ""}
        </div>
        ${speakers.length ? `<div class="speakers">${speakers.map((s) => `<label class="spk" title="${t("spk.rename")}">
            <span class="av" style="background:${colorOf(s)}">${esc(avatarOf(s))}</span>
            <input data-spk="${esc(s)}" value="${esc(nameOf(s))}" placeholder="${esc(nameOf(s))}" />
            <span class="pen">${ICON.pen}</span>
            <span class="pct">${Math.round(((spkSecs[s] || 0) / spkTotal) * 100)}%</span>
          </label>`).join("")}<span class="spk-hint">${t("spk.hint")}</span></div>` : ""}
        ${(job.warnings || []).map((w) => `<div class="warn">${esc(w)}</div>`).join("")}
      </div>

      <div class="toolbar">
        <div class="search">${ICON.search}<input id="q" placeholder="${t("search.ph")}" /><span class="count" id="qCount"></span></div>
        <button class="btn" id="copyBtn">${ICON.copy}${t("btn.copy")}</button>
        <div class="menu-wrap">
          <button class="btn primary" id="dlBtn">${ICON.download}${t("btn.download")}</button>
          <div class="menu" id="dlMenu">
            ${formats.map(([f, n, d]) => `<a data-fmt="${f}" href="#"><span class="ext">${f.toUpperCase()}</span><span>${n}<small>${d}</small></span></a>`).join("")}
            <hr/>
            <label>${t("dl.ts")} <button class="switch ${withTs ? "on" : ""}" id="tsSwitch"></button></label>
          </div>
        </div>
        <button class="btn ghost danger" id="delBtn" title="${t("btn.delete")}">${ICON.trash}</button>
      </div>

      <div class="transcript" id="transcript"></div>
    </div>`);
    $("#view").replaceChildren(view);

    // -- transcript body
    const paras = buildParas(segs);
    const body = $("#transcript");
    body.innerHTML = paras.map((p) => {
      let prev = "";
      const spans = p.idx.map((i) => {
        const s = segs[i];
        const sep = prev && !(CJK.test(prev.slice(-1)) && CJK.test(s.text[0])) ? " " : "";
        prev = s.text;
        return `${sep}<span data-i="${i}" class="${s.language === "en" ? "en" : ""}">${esc(s.text)}</span>`;
      }).join("");
      const who = p.speaker ? `<b><i style="background:${colorOf(p.speaker)}"></i><span class="nm" data-spk="${esc(p.speaker)}">${esc(nameOf(p.speaker))}</span></b>` : "";
      return `<div class="para"><div class="who">${who}<time data-t="${p.start}">${fmtTime(p.start)}</time></div><div class="txt">${spans}</div></div>`;
    }).join("") || `<div class="no-results">${t("tr.empty")}</div>`;
    const spanEls = $$("span[data-i]", body);

    // -- title / speaker rename
    const saveTitle = debounce(async (v) => { await api(`/api/jobs/${job.id}`, { method: "PATCH", body: JSON.stringify({ title: v }) }); refreshJobs(); }, 500);
    $("#titleInput").oninput = (e) => saveTitle(e.target.value);
    $("#titleInput").onkeydown = (e) => { if (e.key === "Enter") e.target.blur(); };
    const saveNames = debounce(() => api(`/api/jobs/${job.id}`, { method: "PATCH", body: JSON.stringify({ speaker_names: names }) }), 500);
    $$(".spk input").forEach((inp) => {
      inp.oninput = () => {
        const k = inp.dataset.spk;
        names[k] = inp.value.trim();
        if (!names[k]) delete names[k];
        $$(`.nm[data-spk="${CSS.escape(k)}"]`).forEach((n) => (n.textContent = nameOf(k)));
        inp.previousElementSibling.textContent = avatarOf(k);
        saveNames();
      };
      inp.onkeydown = (e) => { if (e.key === "Enter") inp.blur(); };
    });

    // -- download menu
    const menu = $("#dlMenu");
    $("#dlBtn").onclick = (e) => { e.stopPropagation(); menu.classList.toggle("open"); };
    const closeMenu = (e) => { if (!e.target.closest(".menu")) menu.classList.remove("open"); };
    document.addEventListener("click", closeMenu);
    S.cleanup.push(() => document.removeEventListener("click", closeMenu));
    $("#tsSwitch").onclick = (e) => { e.preventDefault(); withTs = !withTs; store.set("withTs", withTs); e.currentTarget.classList.toggle("on", withTs); };
    $$("a[data-fmt]", menu).forEach((a) => (a.onclick = (e) => {
      e.preventDefault();
      const link = document.createElement("a");
      link.href = `/api/jobs/${job.id}/export/${a.dataset.fmt}?timestamps=${withTs}&lang=${LANG}`;
      link.download = "";
      document.body.appendChild(link); link.click(); link.remove();
      menu.classList.remove("open");
      toast(t("dl.started"));
    }));
    $("#copyBtn").onclick = async () => {
      const text = paras.map((p) => {
        const txt = p.idx.map((i) => segs[i].text).join(" ").trim();
        const head = [withTs ? `[${fmtTime(p.start)}]` : "", nameOf(p.speaker)].filter(Boolean).join(" ");
        return head ? `${head}${LANG === "zh" ? "：" : ": "}${txt}` : txt;
      }).join("\n\n");
      try { await navigator.clipboard.writeText(text); toast(t("copy.ok")); }
      catch { toast(t("copy.fail")); }
    };
    $("#delBtn").onclick = () => deleteJob(job);

    // -- search
    let hits = [], hitIdx = -1;
    const runSearch = debounce(() => {
      const q = $("#q").value.trim();
      hits = []; hitIdx = -1;
      spanEls.forEach((sp) => {
        const s = segs[+sp.dataset.i].text;
        if (!q) { sp.innerHTML = esc(s); return; }
        const lower = s.toLowerCase(), ql = q.toLowerCase();
        let out = "", pos = 0, k;
        while ((k = lower.indexOf(ql, pos)) !== -1) {
          out += esc(s.slice(pos, k)) + `<mark>${esc(s.slice(k, k + q.length))}</mark>`;
          pos = k + q.length;
        }
        sp.innerHTML = out + esc(s.slice(pos));
      });
      hits = $$("mark", body);
      $("#qCount").textContent = q ? t("search.count", { n: hits.length }) : "";
      if (hits.length) jumpHit(0);
    }, 150);
    const jumpHit = (n) => {
      if (!hits.length) return;
      hits[hitIdx]?.classList.remove("cur");
      hitIdx = (n + hits.length) % hits.length;
      hits[hitIdx].classList.add("cur");
      hits[hitIdx].scrollIntoView({ block: "center", behavior: "smooth" });
      $("#qCount").textContent = `${hitIdx + 1} / ${hits.length}`;
    };
    $("#q").oninput = runSearch;
    $("#q").onkeydown = (e) => { if (e.key === "Enter") jumpHit(hitIdx + (e.shiftKey ? -1 : 1)); if (e.key === "Escape") { e.target.value = ""; runSearch(); } };

    // -- player
    mountPlayer(job, segs, spanEls, colorOf, body);
  }

  function mountPlayer(job, segs, spanEls, colorOf, body) {
    const audio = new Audio(`/api/jobs/${job.id}/audio`);
    audio.preload = "metadata";
    const dur = () => (isFinite(audio.duration) && audio.duration) || job.result.duration || 1;
    let follow = store.get("follow", true);
    const rates = [1, 1.25, 1.5, 2, 0.75];
    let rateIdx = Math.max(0, rates.indexOf(store.get("rate", 1)));
    audio.playbackRate = rates[rateIdx];

    const el = h(`<div class="player">
      <button class="play" aria-label="${t("pl.play")}">${ICON.play}</button>
      <div class="track">
        <div class="timeline"><canvas></canvas><span class="head"></span><span class="hover-t"></span></div>
        <div class="times"><span class="cur">00:00</span><span class="tot">${fmtTime(dur())}</span></div>
      </div>
      <div class="pctrl">
        <button class="btn" data-skip="-10" title="${t("pl.back")}">−10s</button>
        <button class="btn" data-skip="10" title="${t("pl.fwd")}">+10s</button>
        <button class="btn rate" title="${t("pl.rate")}">${rates[rateIdx]}×</button>
        <button class="btn follow ${follow ? "on" : ""}" title="${t("pl.followTip")}">${ICON.follow}${t("pl.follow")}</button>
      </div>
    </div>`);
    document.body.appendChild(el);
    S.cleanup.push(() => { audio.pause(); audio.src = ""; el.remove(); });

    const playBtn = $(".play", el), tl = $(".timeline", el), canvas = $("canvas", el), head = $(".head", el), hoverT = $(".hover-t", el);

    function draw() {
      const r = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      canvas.width = r.width * dpr; canvas.height = r.height * dpr;
      const ctx = canvas.getContext("2d");
      ctx.scale(dpr, dpr);
      const D = dur(), H = r.height;
      const useSpk = (job.speakers || []).length > 0;
      segs.forEach((s) => {
        const x = (s.start / D) * r.width, w = Math.max(1.5, ((s.end - s.start) / D) * r.width);
        ctx.fillStyle = useSpk ? colorOf(s.speaker) : LANG_COLORS[s.language] || "#e8633a";
        ctx.globalAlpha = 0.75;
        const bh = H * (0.42 + 0.4 * ((s.text.length % 7) / 7));
        ctx.beginPath();
        ctx.roundRect ? ctx.roundRect(x, (H - bh) / 2, w, bh, 2) : ctx.rect(x, (H - bh) / 2, w, bh);
        ctx.fill();
      });
    }
    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(tl);
    S.cleanup.push(() => ro.disconnect());
    audio.addEventListener("loadedmetadata", () => { $(".tot", el).textContent = fmtTime(dur()); draw(); });

    // active segment tracking
    const starts = segs.map((s) => s.start);
    let active = -1, raf = 0;
    const find = (t) => {
      let lo = 0, hi = starts.length - 1, ans = -1;
      while (lo <= hi) { const m = (lo + hi) >> 1; if (starts[m] <= t) { ans = m; lo = m + 1; } else hi = m - 1; }
      return ans >= 0 && t <= segs[ans].end + 0.6 ? ans : -1;
    };
    function update() {
      const t = audio.currentTime;
      head.style.left = `${(t / dur()) * 100}%`;
      $(".cur", el).textContent = fmtTime(t);
      const i = find(t);
      if (i !== active) {
        spanEls[active]?.classList.remove("now");
        active = i;
        const sp = spanEls[i];
        if (sp) {
          sp.classList.add("now");
          if (follow && !audio.paused) {
            const r = sp.getBoundingClientRect();
            if (r.top < 120 || r.bottom > window.innerHeight - 140) sp.scrollIntoView({ block: "center", behavior: "smooth" });
          }
        }
      }
      if (!audio.paused) raf = requestAnimationFrame(update);
    }
    S.cleanup.push(() => cancelAnimationFrame(raf));
    audio.addEventListener("play", () => { playBtn.innerHTML = ICON.pause; raf = requestAnimationFrame(update); });
    audio.addEventListener("pause", () => { playBtn.innerHTML = ICON.play; update(); });
    audio.addEventListener("seeked", update);
    audio.addEventListener("error", () => toast(t("pl.unsupported")));

    const toggle = () => (audio.paused ? audio.play().catch(() => toast(t("pl.fail"))) : audio.pause());
    const seek = (t) => { audio.currentTime = Math.max(0, Math.min(dur() - 0.05, t)); update(); };
    playBtn.onclick = toggle;
    $$("[data-skip]", el).forEach((b) => (b.onclick = () => seek(audio.currentTime + +b.dataset.skip)));
    $(".rate", el).onclick = (e) => {
      rateIdx = (rateIdx + 1) % rates.length;
      audio.playbackRate = rates[rateIdx];
      store.set("rate", rates[rateIdx]);
      e.currentTarget.textContent = `${rates[rateIdx]}×`;
    };
    $(".follow", el).onclick = (e) => { follow = !follow; store.set("follow", follow); e.currentTarget.classList.toggle("on", follow); };

    const tAt = (e) => { const r = tl.getBoundingClientRect(); return Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * dur(); };
    let dragging = false;
    tl.addEventListener("pointerdown", (e) => { dragging = true; tl.setPointerCapture(e.pointerId); seek(tAt(e)); });
    tl.addEventListener("pointermove", (e) => {
      const r = tl.getBoundingClientRect();
      hoverT.style.left = `${Math.max(24, Math.min(r.width - 24, e.clientX - r.left))}px`;
      hoverT.textContent = fmtTime(tAt(e));
      if (dragging) seek(tAt(e));
    });
    tl.addEventListener("pointerup", () => (dragging = false));

    body.addEventListener("click", (e) => {
      const sp = e.target.closest("span[data-i]");
      const tm = e.target.closest("time[data-t]");
      const nm = e.target.closest(".nm[data-spk]");
      if (nm) {
        const inp = $(`.spk input[data-spk="${CSS.escape(nm.dataset.spk)}"]`);
        inp?.scrollIntoView({ block: "center", behavior: "smooth" });
        setTimeout(() => { inp?.focus(); inp?.select(); }, 250);
        return;
      }
      if (sp) { seek(segs[+sp.dataset.i].start); audio.play().catch(() => {}); }
      else if (tm) { seek(+tm.dataset.t); audio.play().catch(() => {}); }
    });

    const onKey = (e) => {
      if (e.target.closest("input, textarea, select, [contenteditable]")) return;
      if (e.code === "Space") { e.preventDefault(); toggle(); }
      else if (e.key === "ArrowLeft") seek(audio.currentTime - 5);
      else if (e.key === "ArrowRight") seek(audio.currentTime + 5);
    };
    document.addEventListener("keydown", onKey);
    S.cleanup.push(() => document.removeEventListener("keydown", onKey));
  }

  // ---------------------------------------------------------------- mobile sidebar
  function closeSidebar() { $("#sidebar").classList.remove("open"); $("#scrim").classList.remove("open"); }
  $("#openSidebar").onclick = () => { $("#sidebar").classList.add("open"); $("#scrim").classList.add("open"); };
  $("#closeSidebar").onclick = closeSidebar;
  $("#scrim").onclick = closeSidebar;

  // ---------------------------------------------------------------- boot
  applyShell();
  window.addEventListener("hashchange", route);
  api("/api/system").then((s) => { S.system = s; renderSys(); }).catch(() => {});
  refreshJobs().then(() => {});
  route();
})();
