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

  const fmtTime = (s) => {
    s = Math.max(0, Math.floor(s || 0));
    const hh = Math.floor(s / 3600), mm = Math.floor((s % 3600) / 60), ss = s % 60;
    const p = (n) => String(n).padStart(2, "0");
    return hh ? `${hh}:${p(mm)}:${p(ss)}` : `${p(mm)}:${p(ss)}`;
  };
  const fmtDur = (s) => {
    if (!s) return "—";
    s = Math.round(s);
    if (s < 60) return `${s} 秒`;
    const m = Math.floor(s / 60), hh = Math.floor(m / 60);
    return hh ? `${hh} 小时 ${m % 60} 分` : `${m} 分 ${s % 60} 秒`;
  };
  const fmtSize = (b) => (b > 1 << 30 ? (b / (1 << 30)).toFixed(1) + " GB" : b > 1 << 20 ? (b / (1 << 20)).toFixed(1) + " MB" : Math.max(1, Math.round(b / 1024)) + " KB");
  const fmtAgo = (t) => {
    const d = Date.now() / 1000 - t;
    if (d < 60) return "刚刚";
    if (d < 3600) return `${Math.floor(d / 60)} 分钟前`;
    if (d < 86400) return `${Math.floor(d / 3600)} 小时前`;
    const dt = new Date(t * 1000);
    return `${dt.getMonth() + 1}月${dt.getDate()}日`;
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
  const LANG_NAMES = { zh: "中文", en: "English" };
  const STATUS_TEXT = { queued: "排队中", running: "处理中", done: "已完成", error: "失败" };
  const STEPS = [
    ["load", "加载模型"], ["vad", "语音检测"], ["detect", "识别语言"],
    ["transcribe", "转写"], ["align", "对齐"], ["diarize", "说话人分离"],
  ];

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
      list.innerHTML = '<div class="empty-side">还没有转写记录。拖一个音频进来试试吧。</div>';
      return;
    }
    list.innerHTML = S.jobs.map((j) => {
      const langs = j.languages ? Object.keys(j.languages).map((l) => LANG_NAMES[l] || l).join(" · ") : "";
      const sub = j.status === "done"
        ? `${fmtTime(j.duration)}${langs ? " · " + langs : ""}`
        : j.status === "running" ? `${j.message || "处理中"} · ${Math.round(j.progress * 100)}%`
        : j.status === "queued" ? `排队中${j.queue_position ? ` · 第 ${j.queue_position} 位` : ""}`
        : "失败";
      return `<a class="job-item ${j.id === cur ? "active" : ""}" href="#/job/${j.id}">
        <span class="dot ${j.status}"></span>
        <span class="t">${esc(j.title)}</span>
        <span class="s">${esc(sub)}<span style="margin-left:auto">${fmtAgo(j.created_at)}</span></span>
        ${j.status === "running" ? `<span class="mini"><i style="width:${j.progress * 100}%"></i></span>` : ""}
      </a>`;
    }).join("");
  }

  function renderSys() {
    const s = S.system;
    if (!s) return;
    $("#sysInfo").innerHTML = `<span class="led"></span>${esc(s.model)} · ${esc(s.gpu || s.device)}`;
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
        <h1>把录音变成<em>稿子</em></h1>
        <p>拖入音频，自动识别中文 / 英文，区分说话人，一键导出 Word、字幕与文本。</p>
      </section>
      <label class="drop" id="drop">
        <div class="wave">${bars}</div>
        <h2>拖拽音频或视频文件到这里</h2>
        <p>MP3 · M4A · WAV · FLAC · OGG · MP4 · MOV… 支持多选，最大 2 GB</p>
        <span class="pick">选择文件</span>
        <input type="file" id="fileInput" multiple accept="audio/*,video/*,.m4a,.amr,.wma,.opus,.mkv" />
      </label>

      <div class="options">
        <div class="opt">${ICON.lang}<span>语言</span>
          <div class="seg" id="optLang">
            <button data-v="auto">自动识别</button><button data-v="zh">中文</button><button data-v="en">English</button>
          </div>
        </div>
        <div class="opt">${ICON.users}<span>区分说话人</span>
          <button class="switch" id="optDiarize" aria-label="区分说话人"></button>
        </div>
        <div class="opt"><span>人数</span>
          <select class="sel" id="optSpk">
            <option value="auto">自动</option>
            ${[1, 2, 3, 4, 5, 6].map((n) => `<option value="${n}">${n} 人</option>`).join("")}
          </select>
        </div>
      </div>

      <div class="uploads" id="uploads"></div>

      <div class="features">
        <div class="feature"><div class="ic">${ICON.globe}</div><b>中英混说也能认</b><span>按语音片段逐段识别语言，中英夹杂的会议不会被硬翻成一种语言。</span></div>
        <div class="feature"><div class="ic">${ICON.speaker}</div><b>谁说了什么</b><span>pyannote 说话人分离，可直接改名，导出时生效。</span></div>
        <div class="feature"><div class="ic">${ICON.wave}</div><b>逐句对齐回放</b><span>点击任一句即可跳转播放，播放时自动高亮跟随。</span></div>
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
      <span style="color:${u.error ? "var(--err)" : "var(--ink-3)"}">${u.error ? esc(u.error) : u.pct >= 100 ? "处理中…" : u.pct + "%"}</span>
      <span class="bar"><i style="width:${u.pct}%"></i></span>
    </div>`).join("");
  }

  function startUploads(files) {
    files = files.filter((f) => /^(audio|video)\//.test(f.type) || /\.(m4a|mp3|wav|flac|ogg|oga|opus|aac|amr|wma|webm|mp4|mov|mkv|avi|m4v)$/i.test(f.name));
    if (!files.length) return toast("请选择音频或视频文件");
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
          else { renderUploads(); toast(`已加入队列：${file.name}`); }
        } else {
          let msg = "上传失败";
          try { msg = JSON.parse(xhr.responseText).detail || msg; } catch {}
          u.error = msg; renderUploads();
          setTimeout(() => { S.uploads.splice(S.uploads.indexOf(u), 1); renderUploads(); }, 6000);
        }
      };
      xhr.onerror = () => { u.error = "网络错误"; renderUploads(); };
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
      catch (e) { $("#view").innerHTML = `<div class="card progress-card"><h2>找不到这个任务</h2><a class="btn" href="#/">${ICON.back}返回</a></div>`; return; }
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
      { auto: "自动识别语言", zh: "中文", en: "English" }[opts.language] || "",
      opts.diarize ? (opts.max_speakers ? `${opts.max_speakers} 位说话人` : "区分说话人") : "不区分说话人",
    ].join(" · ");
    $(".file", card).textContent = `${job.filename} · ${fmtSize(job.size)} · ${fmtDur(job.duration)} · ${optText}`;
    $("h2", card).textContent = err ? "转写失败" : job.status === "queued" ? `排队中${job.queue_position ? `（前面还有 ${job.queue_position - 1} 个）` : ""}` : `${job.message || "处理中"}…`;
    $(".big-wave", card).style.display = err ? "none" : "";
    $(".pbar i", card).style.width = `${(job.progress || 0) * 100}%`;
    $(".pbar", card).style.display = err ? "none" : "";
    const elapsed = job.started_at ? Date.now() / 1000 - job.started_at : 0;
    let eta = "";
    if (job.progress > 0.12 && elapsed > 5) eta = `预计还需 ${fmtDur(elapsed / job.progress - elapsed)}`;
    $(".pm-l", card).textContent = err ? "" : `${Math.round((job.progress || 0) * 100)}%${elapsed ? ` · 已用 ${fmtDur(elapsed)}` : ""}`;
    $(".pm-r", card).textContent = err ? "" : eta;
    const curIdx = STEPS.findIndex(([k]) => k === job.stage);
    $(".steps", card).innerHTML = STEPS.filter(([k]) => k !== "diarize" || opts.diarize).map(([k, label], i) => {
      const cls = err ? (i < curIdx ? "done" : "") : i < curIdx ? "done" : i === curIdx ? "cur" : "";
      return `<span class="step ${cls}"><span class="b">${cls === "done" ? ICON.check : ""}</span>${label}</span>`;
    }).join("");
    $(".err-slot", card).innerHTML = err
      ? `<div class="err-box">${esc(job.error)}</div>
         <div style="margin-top:18px;display:flex;gap:10px;justify-content:center">
           <button class="btn primary" id="retryBtn">${ICON.retry}重试</button>
           <button class="btn danger" id="delBtn">${ICON.trash}删除</button>
         </div>`
      : "";
    if (err) {
      $("#retryBtn").onclick = async () => { await api(`/api/jobs/${job.id}/retry`, { method: "POST" }); refreshJobs(); route(); };
      $("#delBtn").onclick = () => deleteJob(job);
    }
  }

  async function deleteJob(job) {
    if (!confirm(`确定删除「${job.title}」？音频和稿子都会被删除。`)) return;
    try {
      await api(`/api/jobs/${job.id}`, { method: "DELETE" });
      toast("已删除");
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
    const nameOf = (spk) => names[spk] || (spk ? `说话人 ${speakers.indexOf(spk) + 1}` : "");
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
      ["docx", "Word 文档", "排版好的稿子，可直接编辑"],
      ["txt", "纯文本", "按说话人分段"],
      ["md", "Markdown", "适合笔记软件"],
      ["srt", "SRT 字幕", "视频字幕通用格式"],
      ["vtt", "WebVTT 字幕", "网页播放器字幕"],
      ["json", "JSON", "含逐词时间戳"],
    ];

    const view = h(`<div>
      <div class="doc-head">
        <div class="crumbs"><a href="#/">${ICON.back}</a><span>${esc(job.filename)}</span><span>·</span><span>${fmtAgo(job.created_at)}</span></div>
        <input class="title-input" id="titleInput" value="${esc(job.title)}" spellcheck="false" />
        <div class="stats">
          <span class="chip">${ICON.clock}${fmtDur(res.duration)}</span>
          <span class="chip">${ICON.text}${chars.toLocaleString()} 字词 · ${segs.length} 句</span>
          ${Object.keys(langs).length ? `<span class="chip">${ICON.globe}
            <span class="lang-bar">${Object.entries(langs).map(([l, v]) => `<i style="width:${(v / langTotal) * 100}%;background:${LANG_COLORS[l] || "#888"}"></i>`).join("")}</span>
            ${Object.entries(langs).map(([l, v]) => `${LANG_NAMES[l] || l} ${Math.round((v / langTotal) * 100)}%`).join(" · ")}</span>` : ""}
          ${speakers.length ? `<span class="chip">${ICON.users}${speakers.length} 位说话人</span>` : ""}
        </div>
        ${speakers.length ? `<div class="speakers">${speakers.map((s) => `<label class="spk" title="点击修改说话人名字">
            <span class="av" style="background:${colorOf(s)}">${esc(avatarOf(s))}</span>
            <input data-spk="${esc(s)}" value="${esc(nameOf(s))}" placeholder="${esc(nameOf(s))}" />
            <span class="pen">${ICON.pen}</span>
            <span class="pct">${Math.round(((spkSecs[s] || 0) / spkTotal) * 100)}%</span>
          </label>`).join("")}<span class="spk-hint">点击名字可改名，导出时生效</span></div>` : ""}
        ${(job.warnings || []).map((w) => `<div class="warn">${esc(w)}</div>`).join("")}
      </div>

      <div class="toolbar">
        <div class="search">${ICON.search}<input id="q" placeholder="搜索稿子…  (Enter 下一个)" /><span class="count" id="qCount"></span></div>
        <button class="btn" id="copyBtn">${ICON.copy}复制</button>
        <div class="menu-wrap">
          <button class="btn primary" id="dlBtn">${ICON.download}下载</button>
          <div class="menu" id="dlMenu">
            ${formats.map(([f, n, d]) => `<a data-fmt="${f}" href="#"><span class="ext">${f.toUpperCase()}</span><span>${n}<small>${d}</small></span></a>`).join("")}
            <hr/>
            <label>文本中包含时间戳 <button class="switch ${withTs ? "on" : ""}" id="tsSwitch"></button></label>
          </div>
        </div>
        <button class="btn ghost danger" id="delBtn" title="删除">${ICON.trash}</button>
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
    }).join("") || '<div class="no-results">没有识别到语音内容</div>';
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
      link.href = `/api/jobs/${job.id}/export/${a.dataset.fmt}?timestamps=${withTs}`;
      link.download = "";
      document.body.appendChild(link); link.click(); link.remove();
      menu.classList.remove("open");
      toast("开始下载");
    }));
    $("#copyBtn").onclick = async () => {
      const text = paras.map((p) => {
        const t = p.idx.map((i) => segs[i].text).join(" ").trim();
        const head = [withTs ? `[${fmtTime(p.start)}]` : "", nameOf(p.speaker)].filter(Boolean).join(" ");
        return head ? `${head}：${t}` : t;
      }).join("\n\n");
      try { await navigator.clipboard.writeText(text); toast("已复制到剪贴板"); }
      catch { toast("复制失败，请用下载"); }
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
      $("#qCount").textContent = q ? `${hits.length} 处` : "";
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
      <button class="play" aria-label="播放">${ICON.play}</button>
      <div class="track">
        <div class="timeline"><canvas></canvas><span class="head"></span><span class="hover-t"></span></div>
        <div class="times"><span class="cur">00:00</span><span class="tot">${fmtTime(dur())}</span></div>
      </div>
      <div class="pctrl">
        <button class="btn" data-skip="-10" title="后退 10 秒">−10s</button>
        <button class="btn" data-skip="10" title="前进 10 秒">+10s</button>
        <button class="btn rate" title="播放速度">${rates[rateIdx]}×</button>
        <button class="btn follow ${follow ? "on" : ""}" title="自动滚动跟随">${ICON.follow}跟随</button>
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
    audio.addEventListener("error", () => toast("音频无法播放（浏览器不支持该格式）"));

    const toggle = () => (audio.paused ? audio.play().catch(() => toast("无法播放音频")) : audio.pause());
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
  window.addEventListener("hashchange", route);
  api("/api/system").then((s) => { S.system = s; renderSys(); }).catch(() => {});
  refreshJobs().then(() => {});
  route();
})();
