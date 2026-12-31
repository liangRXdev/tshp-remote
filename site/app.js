(function () {
  'use strict';
  const { CATS, SERIES, classify, series, dateOf, mask } = window.TSHP;
  const KEY = 'tshp.v1', CACHE = 'tshp.cache.v1', LAST = 'tshp.last';
  const $ = id => document.getElementById(id);
  const catOf = id => CATS.find(c => c.id === id) || CATS[CATS.length - 1];
  const isId = s => /^[\w-]{11}$/.test(s);
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch { return d; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };

  // user: { videoId: { n: 筆記, d: 看完, c: 手動主題, t: 標題, u: 更新時間 } }
  let user = read(KEY, {});
  let videos = [], ch = 'all', cur = null, history = [], filter = 'all', ser = '';
  let player, playerReady = false, playing = false, muted = false, powered = true;

  const rec = id => (Object.prototype.hasOwnProperty.call(user, id) ? user[id] : {});
  const catId = v => rec(v.id).c || v.cat;
  const inChannel = () => videos.filter(v => ch === 'all' || catId(v) === ch);
  const status = s => { $('status').textContent = s; };

  function update(id, patch) {
    const v = videos.find(x => x.id === id);
    user[id] = Object.assign({}, rec(id), v ? { t: v.title } : {}, patch, { u: new Date().toISOString() });
    const ok = write(KEY, user);
    $('saved').textContent = ok ? '已儲存' : '無法儲存，請先下載筆記';
  }

  /* ---------- 影片清單 ---------- */
  function setVideos(list) {
    videos = list.filter(v => isId(v.id)).map(v => ({ ...v, cat: classify(v.title, v.playlists), ser: series(v.title), date: v.date || dateOf(v.title) }));
    if (!cur || !videos.some(v => v.id === cur.id)) cur = videos.find(v => v.id === read(LAST, '')) || videos[0] || null; // 回到上次看的影片
    else cur = videos.find(v => v.id === cur.id);
    renderAll();
    $('lead').textContent = `${videos.length} 支影片，選一個主題就轉台，影片直接在電視裡看。`;
    if (!playing) status('待機中');
  }
  async function getJSON(url) {
    const r = await fetch(url, { cache: 'no-cache' });
    if (!r.ok) throw new Error(url + ' ' + r.status);
    return r.json();
  }
  async function load() {
    const cache = read(CACHE, { list: [] });
    try {
      const d = await getJSON('videos.json'); // 由 GitHub Actions 定期更新
      if (!d.videos || !d.videos.length) throw new Error('videos.json 沒有影片');
      write(CACHE, { list: d.videos });
      setVideos(d.videos);
      if (d.updated) $('updated').textContent = '影片清單更新於 ' + new Date(d.updated).toLocaleDateString('zh-TW') + '。';
    } catch (e) {
      console.warn(e.message);
      if (cache.list.length) setVideos(cache.list); else failed();
    }
  }
  function failed() {
    status('沒有訊號');
    $('osdCat').textContent = '沒有訊號';
    $('osdTitle').textContent = '讀不到頻道影片';
    const box = $('empty'); box.hidden = false; box.textContent = '讀不到影片清單。請檢查網路，再重新搜台。';
    const b = document.createElement('button');
    b.className = 'btn green'; b.type = 'button'; b.textContent = '重新搜台'; b.onclick = () => location.reload();
    box.append(document.createElement('br'), b);
  }

  /* ---------- 播放器 ---------- */
  const ytReady = new Promise((ok, no) => {
    const t = setTimeout(() => no(new Error('player timeout')), 15000);
    window.onYouTubeIframeAPIReady = () => {
      player = new YT.Player('player', {
        playerVars: { playsinline: 1, rel: 0 },
        events: {
          onReady: () => { clearTimeout(t); playerReady = true; ok(); },
          onStateChange: e => {
            if (e.data === 1) status('播放中');
            if (e.data === 2) status('暫停');
            if (e.data === 0) status('播放完畢');
          },
          onError: () => { if (playing) { showIdle(); status('此影片無法嵌入播放'); } }
        }
      });
    };
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    s.onerror = () => { clearTimeout(t); no(new Error('iframe_api blocked')); };
    document.head.append(s);
  });
  ytReady.catch(() => {});

  function showIdle() { playing = false; $('idle').hidden = false; $('playing').hidden = true; document.documentElement.classList.remove('watching'); $('led').classList.remove('on'); renderNow(); }
  function play(at) {
    if (!cur) return;
    if (!playerReady) { status('播放器尚未就緒'); return; }
    power(true);
    playing = true; $('idle').hidden = true; $('playingTitle').textContent = cur.title; document.documentElement.classList.add('watching'); $('playing').hidden = false; $('led').classList.add('on');
    player.loadVideoById({ videoId: cur.id, startSeconds: at || 0 });
    if (muted) player.mute();
    status('載入中');
  }
  function showTv() { // 手機版播放時電視已固定在上方，不必捲動，保留清單位置
    const tv = document.querySelector('.tv');
    if (playing && getComputedStyle(tv).position === 'sticky') return;
    tv.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
  }
  function stop() { if (playerReady && playing) player.stopVideo(); showIdle(); }
  function power(on) {
    powered = on; $('off').hidden = on;
    if (!on) { stop(); status('已關機'); } else if (!playing) status('待機中');
  }
  function select(v, autoplay, remember = true) {
    if (!v) return;
    if (remember && cur && cur.id !== v.id) history.push(cur.id);
    cur = v; write(LAST, v.id);
    if (autoplay) play(); else if (playing) stop();
    renderNow(); renderNote(); markCurrent();
  }
  function step(d) {
    const l = inChannel(); if (!l.length) return;
    const i = l.findIndex(v => cur && v.id === cur.id);
    select(l[i < 0 ? 0 : (i + d + l.length) % l.length], playing);
  }
  function tune(id) {
    ch = id; power(true);
    const l = inChannel();
    if (!playing && l.length && !(cur && l.includes(cur))) select(l[0], false);
    renderChannels(); renderNow(); renderCards();
  }

  /* ---------- 畫面 ---------- */
  function renderAll() { renderChannels(); renderNow(); renderNote(); renderCards(); }
  const pad = n => String(n).padStart(2, '0');
  function renderChannels() {
    const tones = ['blue', 'blue', 'blue', 'blue', 'orange', 'orange', 'orange', 'pink'];
    const focused = document.activeElement && document.activeElement.dataset.ch;
    $('channels').replaceChildren(...CATS.map((c, i) => {
      const n = c.id === 'all' ? videos.length : videos.filter(v => catId(v) === c.id).length;
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'btn ' + (tones[i] || 'pink'); b.dataset.ch = c.id;
      b.textContent = `${i + 1} ${c.name}`; b.title = `${n} 支影片`;
      b.setAttribute('aria-pressed', c.id === ch); b.disabled = !n && c.id !== 'all';
      b.onclick = () => tune(c.id);
      return b;
    }));
    if (focused) { const b = document.querySelector(`[data-ch="${focused}"]`); if (b) b.focus(); }
  }
  function renderNow() {
    const c = catOf(ch);
    $('osdCh').textContent = 'CH ' + pad(CATS.indexOf(c) + 1);
    if (!videos.length) return;
    $('osdCat').textContent = c.name;
    $('osdTitle').textContent = cur ? cur.title : '';
    $('play').disabled = !cur;
  }
  function renderNote() {
    const v = cur; ['nStamp', 'nDone', 'nCat', 'note', 'nDl'].forEach(i => { $(i).disabled = !v; });
    if (!v) return;
    const r = rec(v.id);
    $('noteFor').textContent = v.title;
    if ($('note').dataset.id !== v.id || document.activeElement !== $('note')) $('note').value = r.n || '';
    $('note').dataset.id = v.id;
    $('saved').textContent = '';
    $('nDone').textContent = r.d ? '已看完' : '標記看完'; $('nDone').setAttribute('aria-pressed', !!r.d);
    $('nCat').value = catId(v);
    renderStamps();
  }
  const fmt = s => { s = Math.floor(s); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return (h ? h + ':' + pad(m) : m) + ':' + pad(s % 60); };
  const secs = t => t.split(':').reduce((a, b) => a * 60 + +b, 0);
  function renderStamps() {
    const set = [...new Set($('note').value.match(/\[\d{1,3}(?::\d{2}){1,2}\]/g) || [])];
    $('stamps').replaceChildren(...set.map(t => {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = t.slice(1, -1);
      b.setAttribute('aria-label', '跳到 ' + b.textContent);
      b.onclick = () => { play(secs(b.textContent)); showTv(); };
      return b;
    }));
  }
  function renderCards() {
    const q = $('q').value.trim().toLowerCase();
    const l = inChannel().filter(v => {
      const r = rec(v.id);
      if (filter === 'todo' && r.d) return false;
      if (filter === 'noted' && !(r.n || '').trim()) return false;
      if (ser && v.ser !== ser) return false;
      return !q || (v.title + ' ' + (r.n || '')).toLowerCase().includes(q);
    });
    const c = catOf(ch);
    $('listH').textContent = c.id === 'all' ? '全部影片' : c.name + '影片';
    $('listSub').textContent = `${l.length} 支。點影片，直接在電視上看。`;
    $('cards').replaceChildren(...l.map(v => {
      const cat = catOf(catId(v)), r = rec(v.id);
      const b = document.createElement('button'); b.type = 'button'; b.className = 'card'; b.dataset.id = v.id;
      b.style.setProperty('--t', cat.tone);
      const no = document.createElement('b'); no.textContent = CATS.indexOf(cat) + 1;
      const s = document.createElement('span'), m = document.createElement('small');
      s.textContent = v.title;
      m.textContent = [cat.name, v.ser, v.date, v.duration && fmt(v.duration), r.d && '已看完', (r.n || '').trim() && '有筆記'].filter(Boolean).join('・');
      s.append(m); b.append(no, s);
      b.onclick = () => { select(v, true); showTv(); };
      return b;
    }));
    const box = $('empty'); box.hidden = !videos.length || l.length > 0; if (!box.hidden) box.textContent = '沒有符合的影片，換個關鍵字或主題。';
    markCurrent();
  }
  function markCurrent() { document.querySelectorAll('.card').forEach(b => b.setAttribute('aria-current', !!cur && b.dataset.id === cur.id)); }

  /* ---------- 筆記匯出 ---------- */
  function download(name, text, type) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type }));
    a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  function toMd(id) {
    const v = videos.find(x => x.id === id), r = rec(id), title = v ? v.title : r.t || id;
    const cat = r.c || (v ? v.cat : classify(title));
    // 先遮罩再加連結，影片編號不會被誤遮
    const body = mask((r.n || '').trim()).replace(/\[(\d{1,3}(?::\d{2}){1,2})\]/g, (m, t) => `[${t}](https://youtu.be/${id}?t=${secs(t)})`);
    return `## ${title.replace(/\s+/g, ' ')}\n\n- 影片：https://youtu.be/${id}\n- 主題：${catOf(cat).name}\n- 狀態：${r.d ? '已看完' : '未看完'}\n- 筆記更新：${r.u ? new Date(r.u).toLocaleString('zh-TW') : '無'}\n\n${body || '（無筆記）'}\n`;
  }
  const day = () => { const d = new Date(); return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`; };
  const MD = 'text/markdown;charset=utf-8';

  /* ---------- 事件 ---------- */
  $('nCat').replaceChildren(...CATS.filter(c => c.id !== 'all').map(c => new Option(c.name, c.id)));
  $('stop').onclick = () => { stop(); status('待機中'); };
  $('play').onclick = () => play();
  $('kPower').onclick = () => power(!powered);
  $('kBack').onclick = () => { const v = videos.find(x => x.id === history.pop()); if (v) select(v, playing, false); };
  $('kMute').onclick = () => { muted = !muted; $('kMute').setAttribute('aria-pressed', muted); if (playerReady) muted ? player.mute() : player.unMute(); };
  $('kPrev').onclick = () => step(-1); $('kNext').onclick = () => step(1);
  $('note').oninput = () => { update($('note').dataset.id, { n: $('note').value }); renderStamps(); };
  $('note').onchange = renderCards;
  $('nStamp').onclick = () => {
    const n = $('note'), t = playing ? player.getCurrentTime() || 0 : 0, s = `[${fmt(t)}] `;
    n.setRangeText(s, n.selectionStart, n.selectionEnd, 'end'); n.focus({ preventScroll: true }); n.oninput(); requestAnimationFrame(keepNote);
  };
  // 按「插入時間」時不讓筆記欄失焦，鍵盤才不會收起又彈出
  ['nStamp', 'stamp2'].forEach(id => $(id).addEventListener('pointerdown', e => e.preventDefault()));
  $('stamp2').onclick = () => $('nStamp').onclick();
  // 鍵盤彈出後，把筆記欄移到固定電視的正下方
  function keepNote() {
    const tv = document.querySelector('.tv');
    if (document.activeElement !== $('note') || !playing || getComputedStyle(tv).position !== 'sticky' || !matchMedia('(max-width:500px) and (max-height:479px)').matches) return;
    const d = $('note').getBoundingClientRect().top - tv.offsetHeight - 8;
    if (Math.abs(d) > 2) window.scrollBy(0, d);
  }
  window.addEventListener('resize', () => requestAnimationFrame(keepNote));
  $('note').addEventListener('input', () => requestAnimationFrame(keepNote)); // 瀏覽器追游標時可能捲動頁面
  $('note').addEventListener('focus', () => setTimeout(keepNote, 50));
  $('nDone').onclick = () => { update(cur.id, { d: !rec(cur.id).d }); renderNote(); renderCards(); };
  $('nCat').onchange = e => { update(cur.id, { c: e.target.value === cur.cat ? undefined : e.target.value }); renderChannels(); renderCards(); };
  $('nDl').onclick = () => download(`${cur.title.replace(/[\\/:*?"<>|\s]+/g, '_').slice(0, 60)}_筆記.md`, toMd(cur.id), MD);
  $('nAll').onclick = () => {
    const ids = Object.keys(user).filter(id => (user[id].n || '').trim());
    if (!ids.length) { $('saved').textContent = '還沒有筆記可下載'; return; }
    download(`臨床藥學會影片筆記_${day()}.md`, `# 臨床藥學會影片筆記\n\n${ids.map(toMd).join('\n---\n\n')}`, MD);
  };
  $('nBackup').onclick = () => {
    const safe = {}; Object.keys(user).forEach(k => { safe[k] = { ...user[k], n: mask(user[k].n || '') }; });
    download(`臨床藥學會筆記備份_${day()}.json`, JSON.stringify({ app: 'tshp', v: 1, user: safe }, null, 1), 'application/json');
  };
  $('nRestore').onclick = () => $('file').click();
  $('file').onchange = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try {
      const d = JSON.parse(await f.text()); if (d.app !== 'tshp' || !d.user) throw 0;
      let n = 0;
      Object.keys(d.user).filter(isId).forEach(id => {
        const a = d.user[id], b = rec(id); // 同一支影片以較新的為準，不覆蓋較新的筆記
        if (!b.u || String(a.u) > b.u) { user[id] = { n: String(a.n || ''), d: !!a.d, c: CATS.some(c => c.id === a.c && c.id !== 'all') ? a.c : undefined, t: String(a.t || ''), u: String(a.u || '') }; n++; }
      });
      const ok = write(KEY, user); renderAll(); $('saved').textContent = ok ? `已還原 ${n} 支影片的筆記` : '還原後無法儲存';
    } catch { $('saved').textContent = '這不是本網站的備份檔'; }
  };
  $('q').oninput = renderCards;
  document.querySelectorAll('[data-f]').forEach(b => { b.onclick = () => { filter = b.dataset.f; document.querySelectorAll('[data-f]').forEach(x => x.setAttribute('aria-pressed', x === b)); renderCards(); }; });
  $('ser').append(...SERIES.map(x => new Option(x[0])));
  $('ser').onchange = e => { ser = e.target.value; renderCards(); };
  let digits = '', dt;
  document.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    if (/^\d$/.test(e.key)) { // 兩位數主題：0.6 秒內連按
      digits = (digits + e.key).slice(-2); clearTimeout(dt);
      dt = setTimeout(() => { const c = CATS[+digits - 1]; digits = ''; if (c && !document.querySelector(`[data-ch="${c.id}"]`).disabled) tune(c.id); }, 600);
    } else if (e.key === 'ArrowLeft') step(-1);
    else if (e.key === 'ArrowRight') step(1);
    else if (e.key === 'Enter' && e.target === document.body) play();
  });
  // 同時開兩個分頁時同步筆記，避免互相覆蓋
  window.addEventListener('storage', e => { if (e.key === KEY) { user = read(KEY, {}); if (videos.length) renderAll(); } });

  /* ---------- 待機畫面 ---------- */
  const cv = $('scene'), g = cv.getContext('2d');
  const box = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  const pills = [['#ff5fa8', 88, 16], ['#ffb13d', 116, 30], ['#5fe6ff', 70, 34], ['#b07bff', 138, 18]];
  function draw(t) {
    ['#0f0b2c', '#151040', '#1b1a5c', '#22307c', '#2a469c'].forEach((c, i) => box(c, 0, i * 18, 160, 18));
    for (let i = 0; i < 34; i++) if ((i + t) % 9) box(i % 5 ? '#6d6bb5' : '#fff', (i * 53) % 160, (i * 29) % 52, 1, 1);
    pills.forEach(([c, x, y], i) => {
      const o = Math.round(Math.sin(t / 3 + i * 1.7) * 3);
      box(c, x + 1, y + o, 6, 6); box(c, x, y + 1 + o, 1, 4); box('#fff', x + 7, y + o, 6, 6); box('#fff', x + 13, y + 1 + o, 1, 4); box('#ffffff99', x + 2, y + 1 + o, 3, 1);
    });
    [[0, 66, 18], [18, 72, 20], [38, 62, 14], [52, 70, 24], [76, 64, 16], [150, 60, 10], [142, 68, 8]].forEach(([x, y, w], b) => {
      box('#0d0a20', x, y, w, 90 - y);
      for (let i = x + 2; i < x + w - 1; i += 4) for (let j = y + 3; j < 88; j += 5) if ((i * 7 + j * 3 + b) % 5 < 2) box('#8a7426', i, j, 1, 2);
    });
    // 藥局
    box('#0d0a20', 94, 58, 48, 32); box('#22e83c', 94, 62, 48, 5); box('#ffe9a8', 98, 70, 24, 13); box('#0d0a20', 109, 70, 1, 13); box('#ffe9a8', 128, 70, 9, 20);
    [['#ff3b3b', 100], ['#2cb4ff', 104], ['#ee4dff', 112], ['#ff9630', 116]].forEach(([c, x]) => box(c, x, 77, 3, 6));
    const on = t % 6 ? '#5dff7a' : '#1c8f35'; box(on, 116, 45, 4, 12); box(on, 112, 49, 12, 4);
  }
  let tick = 0; draw(1);
  if (!matchMedia('(prefers-reduced-motion:reduce)').matches) setInterval(() => { if (!playing && powered && !document.hidden) draw(++tick); }, 250);
  const clock = () => { const d = new Date(); $('osdTime').textContent = pad(d.getHours()) + ':' + pad(d.getMinutes()); };
  clock(); setInterval(clock, 5000);

  /* ---------- 版本更新 ---------- */
  // 加到主畫面後沒有重新整理鍵，所以開啟或切回時自動檢查；閒置時直接更新，播放或打字中只提示
  async function checkVersion() {
    try {
      const { v } = await fetch('version.json', { cache: 'no-store' }).then(r => r.json());
      if (!v || v === document.documentElement.dataset.v) return;
      const tried = sessionStorage.getItem('tshp.reload') === v; // 同一版只自動重載一次，避免無限重載
      if (!tried && !playing && document.activeElement !== $('note')) { sessionStorage.setItem('tshp.reload', v); location.reload(); }
      else $('update').hidden = false;
    } catch { /* 離線時略過 */ }
  }
  $('update').onclick = () => location.reload();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) checkVersion(); });
  checkVersion();

  renderChannels(); load();
})();
