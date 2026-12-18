// =========================================================================
// 3D INTERACTIVE MANUSCRIPT FOLIO STAGE (ADAPTED FROM BOOK-LIBRARY.HTML)
// =========================================================================

const FolioStage = (() => {
  let BOOKS = [];
  let BYI = [];
  let PATH = null;
  let rafId = null;
  let miniTimer = null;
  let resizeBound = false;
  let globalListenersBound = false;

  // Stage Geometry & Physics State
  let W = 1200, H = 720, MOB = false, BW = 150, BH = 200;
  let mode = 'orbit'; // 'orbit' | 'grid'
  let focusB = null;
  let activeCat = null;
  let query = '';
  let phase = -0.35;
  let phaseV = 0;
  let mx = 0.5, my = 0.5;
  let px = 600, py = 360;
  let t0 = performance.now();
  let last = performance.now();
  let drag = null;
  let stageDrag = null;
  let sel = 0;
  let mi = 0, mflip = 0;

  // Persistent Saved Shelf (ms_id set)
  const STORAGE_KEY = 'ihya_manuscript_shelf_v1';
  const shelf = new Set();
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    if (Array.isArray(saved)) saved.forEach(id => shelf.add(id));
  } catch (e) {}

  function saveShelfStorage() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify([...shelf]));
    } catch (e) {}
    if (typeof MotionFrames !== 'undefined') MotionFrames.syncGlobalShelfBadge();
  }

  const K = { x: 120, y: 120, z: 140, rx: 160, ry: 160, rz: 120, s: 170, o: 90, open: 110 };
  const C = { x: 17, y: 17, z: 20, rx: 18, ry: 18, rz: 15, s: 21, o: 19, open: 20 };

  const qEl = id => document.getElementById(id);
  const norm = s => (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

  function getCats() {
    const key = state.lang === 'ar' ? 'stage_cat_ar' : 'stage_cat_en';
    const seen = [];
    BOOKS.forEach(b => {
      const c = b.ms[key] || loc(b.ms, 'subject');
      if (c && !seen.includes(c)) seen.push(c);
    });
    return seen;
  }

  function getBookCat(b) {
    const key = state.lang === 'ar' ? 'stage_cat_ar' : 'stage_cat_en';
    return b.ms[key] || loc(b.ms, 'subject');
  }

  function matches(b) {
    if (activeCat && getBookCat(b) !== activeCat) return false;
    if (!query) return true;
    const q = norm(query);
    const hay = [
      b.ms.ms_id, b.ms.title_ar, b.ms.title_en,
      b.ms.author_ar, b.ms.author_en,
      b.ms.subject_ar, b.ms.subject_en,
      b.ms.repository_ar, b.ms.repository_en,
      b.ms.stage_cat_ar, b.ms.stage_cat_en
    ].join(' ');
    return norm(hay).includes(q);
  }

  function refilter() {
    BOOKS.forEach(b => {
      const a = matches(b);
      if (a !== b.active) {
        b.active = a;
        if (!a) {
          b.v.y -= 6;
          b.v.rz += (b.seed - 0.5) * 30;
        }
      }
    });
  }

  function getMarkup() {
    const st = t().stage;
    const isFull = state.view === 'folio-room';
    const meta1 = st.metaLine1
      .replace('{ms}', MANUSCRIPTS.length)
      .replace('{sch}', SCHOLARS.length);

    return `
      <section id="folio-stage-section" class="${mode === 'grid' ? 'grid' : ''}">
        <div id="stage"></div>

        <!-- Top Floating Bar: Meta + Live Search + My Shelf -->
        <div id="stage-top">
          <div id="stage-search">
            <label id="sbox">
              <svg viewBox="0 0 16 16" fill="none" stroke="#0B3B2E" stroke-width="1.6">
                <circle cx="7" cy="7" r="5.2"></circle>
                <path d="m11 11 3.6 3.6"></path>
              </svg>
              <input id="stage-q" placeholder="${escHtml(st.searchPh)}" autocomplete="off" spellcheck="false" value="${escHtml(query)}" />
              <kbd>/</kbd>
            </label>
            <div id="stage-res"></div>
          </div>
        </div>

        <div id="stage-meta">${meta1}<br>${st.metaLine2}</div>

        <button id="shelfBtn" type="button">
          <span class="t">${st.shelfBtn}</span>
          <span class="n" id="shelfN">${shelf.size}</span>
        </button>
        <div id="shelfDrop">
          <h4>${st.shelfTitle}</h4>
          <div id="shelfList"></div>
        </div>

        <!-- Center Hero Typography with Inline Flipping Mini-Manuscript -->
        <div id="stage-hero">
          <h1>
            <span class="ln"><span>${st.heroLine1}</span></span>
            <span class="ln">
              <span>
                ${st.heroLine2Pre}
                <span id="mini" title="${escHtml(st.miniTitle)}">
                  <span id="miniIn"><span class="mf a"></span><span class="mf b"></span></span>
                </span>
                ${st.heroLine2Post}
              </span>
            </span>
          </h1>
          <p id="stage-sub">${st.sub}</p>
          <div class="stage-cta-row">
            <button id="cta" type="button">
              <span id="ctaT">${mode === 'grid' ? st.ctaOrbit : st.ctaGrid}</span>
              <svg viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.8">
                <path d="M2 7h10M8 3l4 4-4 4"></path>
              </svg>
            </button>
            ${isFull ? '' : `
              <button type="button" onclick="navigate('folio-room')" class="cta-secondary">
                <i data-lucide="maximize-2" class="w-4 h-4 text-antiqueGold"></i>
                <span>${st.fullscreenBtn}</span>
              </button>
              <button type="button" onclick="document.getElementById('portal-below-stage')?.scrollIntoView({behavior:'smooth'})" class="cta-secondary">
                <i data-lucide="arrow-down" class="w-4 h-4 text-antiqueGold"></i>
                <span>${st.scrollDown}</span>
              </button>
            `}
          </div>
          <div id="chips"></div>
        </div>

        <!-- Focus Inspection Panel (Shown when a 3D Manuscript is Clicked) -->
        <div id="panel">
          <div id="pCat"></div>
          <div id="pT"></div>
          <div id="pA"></div>
          <div id="pM">
            <div><b id="pPg"></b>${st.pagesLabel}</div>
            <div><b id="pYr"></b>${st.copyLabel}</div>
            <div><b id="pRt"></b>${st.centuryLabel}</div>
          </div>
          <div id="pN"></div>
          <div id="pB">
            <button type="button" class="pb dark" id="pRead">${st.readFolios}</button>
            <button type="button" class="pb" id="pSave">${st.addToShelf}</button>
            <button type="button" class="pb" id="pFlip">${st.flipCover}</button>
          </div>
        </div>

        <button id="stage-close" type="button" aria-label="Close">
          <svg viewBox="0 0 14 14" stroke="currentColor" stroke-width="1.8">
            <path d="M2 2l10 10M12 2 2 12"></path>
          </svg>
        </button>

        <div id="stage-nav">
          <button id="stage-prev" type="button" aria-label="Previous">
            <svg viewBox="0 0 14 14" fill="none" stroke="#0B3B2E" stroke-width="1.8">
              <path d="M12 7H2m4-4L2 7l4 4"></path>
            </svg>
          </button>
          <button id="stage-next" type="button" aria-label="Next">
            <svg viewBox="0 0 14 14" fill="none" stroke="#0B3B2E" stroke-width="1.8">
              <path d="M2 7h10M8 3l4 4-4 4"></path>
            </svg>
          </button>
        </div>

        <div id="stage-hint">
          <span>${st.hintDrag}</span>
          <span>${isFull ? st.hintWheel : st.hintSpin}</span>
          <span>${st.hintClick}</span>
        </div>

        ${isFull ? `
          <button id="exitFullscreenBtn" type="button" onclick="navigate('home')">
            <i data-lucide="minimize-2" class="w-3.5 h-3.5 text-antiqueGoldLight"></i>
            <span>${st.exitFullscreen}</span>
          </button>
        ` : ''}

        <div id="layoutBtns">
          <button type="button" data-l="orbit" class="${mode === 'orbit' ? 'on' : ''}">${st.modeOrbit}</button>
          <button type="button" data-l="grid" class="${mode === 'grid' ? 'on' : ''}">${st.modeGrid}</button>
        </div>
      </section>
      <div id="tip"></div>
    `;
  }

  function sizes() {
    const sec = qEl('folio-stage-section');
    const stage = qEl('stage');
    if (!sec || !stage) return;
    const rect = sec.getBoundingClientRect();
    W = Math.max(320, rect.width || innerWidth);
    H = Math.max(540, rect.height || innerHeight);
    MOB = W < 760;
    BW = MOB ? Math.min(W * 0.27, 128) : Math.max(120, Math.min(W * 0.115, 195));
    BH = BW * 1.333;
    stage.style.setProperty('--w', BW + 'px');
    BOOKS.forEach(b => {
      b.b3d.style.setProperty('--w', BW + 'px');
      b.b3d.style.setProperty('--h', BH + 'px');
      b.b3d.style.setProperty('--d', (BW * 0.088) + 'px');
      b.sh.style.width = BW + 'px';
      b.sh.style.height = BH + 'px';
    });
    PATH = null;
  }

  function buildPath(rx, ry) {
    const pts = [];
    const M = 720;
    let L = 0;
    for (let i = 0; i <= M; i++) {
      const a = (i / M) * Math.PI * 2;
      const c = Math.cos(a), s = Math.sin(a);
      const x = Math.sign(c) * Math.pow(Math.abs(c), 0.5) * rx;
      const y = Math.sign(s) * Math.pow(Math.abs(s), 0.5) * ry;
      if (i) L += Math.hypot(x - pts[i - 1].x, y - pts[i - 1].y);
      pts.push({ x, y, L });
    }
    PATH = { pts, L, rx, ry };
  }

  function onPath(u) {
    u = ((u % 1) + 1) % 1;
    const tgt = u * PATH.L;
    const p = PATH.pts;
    let lo = 0, hi = p.length - 1;
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1;
      if (p[m].L < tgt) lo = m; else hi = m;
    }
    const k = (tgt - p[lo].L) / Math.max(1e-6, p[hi].L - p[lo].L);
    return {
      x: p[lo].x + (p[hi].x - p[lo].x) * k,
      y: p[lo].y + (p[hi].y - p[lo].y) * k
    };
  }

  function targets(tSec) {
    const act = BOOKS.filter(b => b.active);
    const n = Math.max(1, act.length);
    const cx = W / 2;
    const cy = H * (MOB ? 0.51 : 0.54);
    const par = (b, d) => ({ x: (mx - 0.5) * -36 * d, y: (my - 0.5) * -24 * d });

    BOOKS.forEach(b => {
      const tg = b.tg;
      const k = act.indexOf(b);
      const d = 0.6 + b.seed * 0.8;
      const bob = Math.sin(tSec * 0.7 + b.i * 1.7) * 5;
      const sway = Math.sin(tSec * 0.45 + b.i) * 2.1;

      if (focusB) {
        if (b === focusB) {
          const fs = MOB ? Math.min(1.04, (H * 0.27) / BH) : Math.min(1.52, (H * 0.54) / BH);
          const fx = MOB
            ? W / 2 + BW * fs * 0.24
            : Math.max(BW * fs * 1.45 + 24, W * 0.51 - (BW * fs) / 2 - 24);
          Object.assign(tg, {
            x: fx,
            y: MOB ? H * 0.29 : H * 0.5,
            z: 120,
            rz: 0,
            rx: (my - 0.5) * -6,
            ry: -12 + (mx - 0.5) * 10,
            s: fs,
            o: 1,
            open: b.openT || 0
          });
        } else {
          const a = Math.atan2(b.p.y - cy, b.p.x - cx);
          Object.assign(tg, {
            x: cx + Math.cos(a) * W * 0.64,
            y: cy + Math.sin(a) * H * 0.64,
            z: -200,
            rz: b.tilt * 1.4,
            rx: 0,
            ry: 0,
            s: 0.78,
            o: 0,
            open: 0
          });
        }
        return;
      }

      if (!b.active) {
        Object.assign(tg, {
          y: H + BH * 1.25,
          z: 0,
          rz: b.tilt + 60 * (b.seed - 0.5),
          s: 0.85,
          o: 0,
          open: 0,
          rx: 30,
          ry: 0
        });
        return;
      }

      if (mode === 'orbit') {
        const rx = MOB ? W * 0.48 : W * 0.425;
        const ry = MOB ? H * 0.41 : H * 0.42;
        if (!PATH || PATH.rx !== rx || PATH.ry !== ry) buildPath(rx, ry);
        const q = onPath(phase / (Math.PI * 2) + k / n);
        const topPush = q.y < 0 ? Math.max(0, 1 - Math.abs(q.x) / (W * 0.28)) * Math.min(1, (-q.y / ry) * 1.45) : 0;
        const p = par(b, d);
        let x = cx + q.x + p.x;
        let y = cy + q.y - Math.pow(topPush, 0.78) * (H * 0.19 + BH * 0.36) + p.y + bob;
        const dx = x - px, dy = y - py, dist = Math.hypot(dx, dy), R = BW * 1.2;
        if (!b.hov && dist < R && !drag) {
          const f = (1 - dist / R) * BW * 0.35;
          x += (dx / Math.max(1, dist)) * f;
          y += (dy / Math.max(1, dist)) * f;
        }
        Object.assign(tg, {
          x,
          y,
          z: b.hov ? 70 : 0,
          rz: b.tilt + sway + (b.hov ? -b.tilt * 0.55 : 0),
          rx: (my - 0.5) * -15 + (b.hov ? -6 : 0),
          ry: (mx - 0.5) * 20 + (b.hov ? 8 : 0),
          s: (1 - topPush * 0.25) * (b.hov ? 1.08 : 1),
          o: 1,
          open: b.hov ? 0.06 : 0
        });
      } else {
        const cols = MOB ? 4 : Math.min(6, n);
        const rows = Math.ceil(n / cols);
        const sc = MOB ? Math.min(0.60, (H * 0.155) / BH) : Math.min(0.76, (H * 0.23) / BH);
        const gw = BW * sc + (MOB ? 10 : 24);
        const gh = BH * sc + (MOB ? 12 : 26);
        const col = k % cols;
        const row = Math.floor(k / cols);
        const inRow = row === rows - 1 ? n - row * cols : cols;
        const x = cx + (col - (inRow - 1) / 2) * gw + (mx - 0.5) * -12;
        const y = H * (MOB ? 0.65 : 0.67) + (row - (rows - 1) / 2) * gh + (my - 0.5) * -8;
        Object.assign(tg, {
          x,
          y,
          z: b.hov ? 60 : 0,
          rz: (b.hov ? 0 : b.tilt * 0.12) + sway * 0.3,
          rx: (my - 0.5) * -12 + (b.hov ? -8 : 0),
          ry: (mx - 0.5) * 16,
          s: sc * (b.hov ? 1.08 : 1),
          o: 1,
          open: b.hov ? 0.08 : 0
        });
      }
    });
  }

  function step(b, dt) {
    for (const k in K) {
      if (b === drag?.b && (k === 'x' || k === 'y')) continue;
      const a = (b.tg[k] - b.p[k]) * K[k] - b.v[k] * C[k];
      b.v[k] += a * dt;
      b.p[k] += b.v[k] * dt;
    }
  }

  function renderBook(b, zi) {
    const p = b.p;
    b.el.style.transform = `translate3d(${p.x - BW / 2}px,${p.y - BH / 2}px,${p.z}px) rotateZ(${p.rz}deg) rotateX(${p.rx}deg) rotateY(${p.ry}deg) scale(${p.s})`;
    b.el.style.opacity = Math.max(0, Math.min(1, p.o));
    b.el.style.zIndex = zi;
    b.front.style.setProperty('--open', Math.max(0, p.open).toFixed(4));
    b.front.style.setProperty('--gx', ((p.ry - p.rz * 0.4) * 1.6) + '%');
    const lift = Math.max(0, p.z) / 120;
    b.sh.style.transform = `translate(${p.x - BW / 2 + 10 + lift * 26 + (p.x - W / 2) * 0.02}px,${p.y - BH / 2 + 22 + lift * 46}px) rotate(${p.rz}deg) scale(${p.s * (0.94 - lift * 0.06)})`;
    b.sh.style.opacity = Math.max(0, Math.min(1, p.o)) * (0.8 - lift * 0.35);
    b.sh.style.zIndex = zi - 1;
  }

  function loop(now) {
    if (!qEl('stage')) {
      rafId = null;
      return;
    }
    const dt = Math.min(0.033, (now - last) / 1000);
    last = now;
    const tSec = (now - t0) / 1000;
    if (mode === 'orbit' && !focusB && !stageDrag) phase += dt * 0.035;
    phase += phaseV;
    phaseV *= Math.pow(0.93, dt * 60);
    targets(tSec);

    const order = [...BOOKS].sort((a, b) => (a.p.z + a.p.s * 40) - (b.p.z + b.p.s * 40));
    order.forEach((b, i) => {
      const delay = 0.2 + b.i * 0.06;
      if (tSec < delay) {
        b.p.x = W / 2;
        b.p.y = H * 0.52;
        b.p.s = 0.15;
        b.p.o = 0;
        b.p.rz = b.tilt * 3;
      }
      const sub = 4;
      for (let s = 0; s < sub; s++) step(b, dt / sub);
      renderBook(b, b === focusB ? 65 : (b === drag?.b || b.hov) ? 28 : 2 + i * 2);
    });

    rafId = requestAnimationFrame(loop);
  }

  function setTip(b, txt) {
    const tip = qEl('tip');
    if (!tip) return;
    if (!b) {
      tip.classList.remove('on');
      return;
    }
    tip.innerHTML = `${escHtml(txt || loc(b.ms, 'title'))}<span>${escHtml(loc(b.ms, 'author'))}</span>`;
    tip.classList.add('on');
  }

  function renderChips() {
    const chips = qEl('chips');
    if (!chips) return;
    const cats = getCats();
    chips.innerHTML = cats.map(c => {
      const cnt = BOOKS.filter(b => getBookCat(b) === c).length;
      return `<button type="button" class="chip ${activeCat === c ? 'on' : ''}" data-c="${escHtml(c)}">${escHtml(c)}<em>${cnt}</em></button>`;
    }).join('');

    chips.querySelectorAll('.chip').forEach(ch => {
      ch.onclick = () => {
        activeCat = activeCat === ch.dataset.c ? null : ch.dataset.c;
        chips.querySelectorAll('.chip').forEach(x => x.classList.toggle('on', x.dataset.c === activeCat));
        refilter();
        phaseV += 0.03;
      };
    });
  }

  function syncSave() {
    const btn = qEl('pSave');
    if (!btn) return;
    const st = t().stage;
    const on = focusB && shelf.has(focusB.ms.ms_id);
    btn.textContent = on ? st.onShelf : st.addToShelf;
    btn.classList.toggle('saved', !!on);
  }

  function renderShelf() {
    const nEl = qEl('shelfN');
    const listEl = qEl('shelfList');
    if (!nEl || !listEl) return;
    const st = t().stage;
    nEl.textContent = shelf.size;
    const items = [...shelf].map(id => BYI.find(b => b.ms.ms_id === id)).filter(Boolean);
    listEl.innerHTML = items.length
      ? items.map(b => `<i data-id="${escHtml(b.ms.ms_id)}" title="${escHtml(loc(b.ms, 'title'))}" style="background-image:url('${escHtml(b.cover)}');background-color:${b.bg}"></i>`).join('')
      : `<div class="e">${st.shelfEmpty}</div>`;

    listEl.querySelectorAll('i').forEach(x => {
      x.onclick = () => {
        qEl('shelfDrop')?.classList.remove('on');
        const target = BYI.find(b => b.ms.ms_id === x.dataset.id);
        if (target) openBook(target);
      };
    });
  }

  function openBook(b) {
    if (!b || focusB === b) return;
    focusB = b;
    b.hov = 0;
    b.openT = 0;
    setTip(null);
    const sec = qEl('folio-stage-section');
    sec?.classList.add('focus');

    const st = t().stage;
    const m = b.ms;
    qEl('pCat').textContent = `${getBookCat(b)} · ${m.ms_id}`;
    qEl('pT').textContent = loc(m, 'title');
    qEl('pA').textContent = st.authorPrefix + loc(m, 'author');
    qEl('pPg').textContent = m.folios;
    qEl('pYr').textContent = loc(m, 'copy_date');
    qEl('pRt').textContent = formatHijriCentury(m.hijri_century);
    qEl('pN').textContent = loc(m, 'codicology_notes');

    syncSave();
    clearTimeout(b._ot);
    b._ot = setTimeout(() => {
      if (focusB === b) b.openT = 0.92;
    }, 620);
  }

  function closeBook() {
    if (!focusB) return;
    focusB.openT = 0;
    const b = focusB;
    b.v.rz += 40;
    focusB = null;
    qEl('folio-stage-section')?.classList.remove('focus');
  }

  function cycle(dir) {
    if (!focusB) return;
    const act = BOOKS.filter(b => b.active);
    if (!act.length) return;
    const i = act.indexOf(focusB);
    const nb = act[(i + dir + act.length) % act.length];
    focusB.openT = 0;
    focusB = null;
    openBook(nb);
  }

  function hl(s) {
    if (!query) return escHtml(s);
    const i = norm(s).indexOf(norm(query));
    if (i < 0) return escHtml(s);
    return escHtml(s.slice(0, i)) + '<mark>' + escHtml(s.slice(i, i + query.length)) + '</mark>' + escHtml(s.slice(i + query.length));
  }

  function renderRes() {
    const resEl = qEl('stage-res');
    if (!resEl) return;
    const list = BOOKS.filter(matches);
    sel = Math.min(sel, Math.max(0, list.length - 1));
    const st = t().stage;
    resEl.innerHTML = list.length
      ? list.slice(0, 6).map((b, k) => `
          <div class="r${k === sel ? ' sel' : ''}" data-i="${b.i}">
            <i style="background-image:url('${escHtml(b.cover)}');background-color:${b.bg}"></i>
            <div>
              <b>${hl(loc(b.ms, 'title'))}</b>
              <span>${hl(loc(b.ms, 'author'))} · ${escHtml(getBookCat(b))}</span>
            </div>
          </div>
        `).join('')
      : `<div class="none">${st.noMatch.replace('{q}', escHtml(query))}</div>`;

    resEl.querySelectorAll('.r').forEach(r => {
      const idx = +r.dataset.i;
      r.onmouseenter = () => {
        BOOKS.forEach(b => (b.hov = 0));
        if (BYI[idx]) BYI[idx].hov = 1;
      };
      r.onmouseleave = () => {
        if (BYI[idx]) BYI[idx].hov = 0;
      };
      r.onclick = () => {
        resEl.classList.remove('on');
        qEl('stage-q')?.blur();
        if (BYI[idx]) openBook(BYI[idx]);
      };
    });
  }

  function setMode(m) {
    mode = m;
    const sec = qEl('folio-stage-section');
    sec?.classList.toggle('grid', m === 'grid');
    const st = t().stage;
    const ctaT = qEl('ctaT');
    if (ctaT) ctaT.textContent = m === 'grid' ? st.ctaOrbit : st.ctaGrid;
    document.querySelectorAll('#layoutBtns button').forEach(b => b.classList.toggle('on', b.dataset.l === m));
    BOOKS.forEach(b => {
      b.v.rz += (b.seed - 0.5) * 80;
      b.v.z += 280;
    });
  }

  function buildBooks() {
    const stage = qEl('stage');
    if (!stage) return;
    stage.innerHTML = '';
    const tilts = [-14, 11, -8, 15, -12, 9, -17, 12, -6, 16, -11, 7];

    BOOKS = MANUSCRIPTS.map((m, i) => ({
      i,
      ms: m,
      cover: m.cover_img || 'assets/manuscripts/ms_hujjat_cover.jpg',
      bg: m.bg || '#EFE5D1',
      sp: m.sp || '#0B3B2E',
      end: m.end || '#B8924A',
      seed: Math.sin(i * 91.7) * 0.5 + 0.5,
      tilt: m.tilt !== undefined ? m.tilt : tilts[i % tilts.length]
    }));
    BYI = [...BOOKS];

    BOOKS.forEach(b => {
      const m = b.ms;
      const sh = document.createElement('div');
      sh.className = 'shadow';
      stage.appendChild(sh);

      const el = document.createElement('div');
      el.className = 'book';
      el.innerHTML = `
        <div class="b3d" style="--bg:${b.bg};--sp:${b.sp};--end:${b.end}">
          <div class="face back"></div>
          <div class="face spine"></div>
          <div class="face edge"></div>
          <div class="face top"></div>
          <div class="face bot"></div>
          <div class="face page1" dir="${state.lang === 'ar' ? 'rtl' : 'ltr'}">
            <small>${escHtml(getBookCat(b))} · ${escHtml(m.ms_id)}</small>
            <b>${escHtml(loc(m, 'title'))}</b>
            <p dir="rtl">${escHtml(m.incipit_ar || '')}</p>
            <i>${escHtml(loc(m, 'author'))} — ${escHtml(loc(m, 'copy_date'))}</i>
          </div>
          <div class="face front">
            <div class="cv">
              <img alt="${escHtml(loc(m, 'title'))}" draggable="false" src="${escHtml(b.cover)}">
              <div class="cv-badge" dir="${state.lang === 'ar' ? 'rtl' : 'ltr'}">
                <strong>${escHtml(loc(m, 'title'))}</strong>
                <span>${escHtml(loc(m, 'author'))}</span>
              </div>
            </div>
            <div class="inside"></div>
          </div>
        </div>
      `;
      stage.appendChild(el);

      b.el = el;
      b.sh = sh;
      b.b3d = el.firstElementChild;
      b.front = el.querySelector('.front');
      b.p = { x: W / 2, y: H / 2, z: 0, rx: 0, ry: 0, rz: 0, s: 0.2, o: 0, open: 0 };
      b.v = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, s: 0, o: 0, open: 0 };
      b.tg = { ...b.p };
      b.hov = 0;
      b.active = true;

      el.addEventListener('pointerenter', () => {
        if (focusB || drag) return;
        b.hov = 1;
        setTip(b);
      });
      el.addEventListener('pointerleave', () => {
        b.hov = 0;
        if (!drag) setTip(null);
      });
      el.addEventListener('pointerdown', e => {
        e.stopPropagation();
        if (focusB && b !== focusB) return;
        if (focusB === b) {
          b.openT = b.openT > 0.5 ? 0 : 1;
          return;
        }
        drag = {
          b,
          sx: e.clientX,
          sy: e.clientY,
          ox: b.p.x - e.clientX,
          oy: b.p.y - e.clientY,
          lx: e.clientX,
          ly: e.clientY,
          vx: 0,
          vy: 0,
          moved: false,
          t: performance.now()
        };
        try { el.setPointerCapture(e.pointerId); } catch (_) {}
        el.classList.add('drag');
      });
    });
  }

  function bindGlobalListeners() {
    if (globalListenersBound) return;
    globalListenersBound = true;

    window.addEventListener('pointermove', e => {
      const sec = qEl('folio-stage-section');
      if (!sec) return;
      const rect = sec.getBoundingClientRect();
      px = e.clientX - rect.left;
      py = e.clientY - rect.top;
      mx = Math.max(0, Math.min(1, px / Math.max(1, W)));
      my = Math.max(0, Math.min(1, py / Math.max(1, H)));

      const tip = qEl('tip');
      if (tip) {
        tip.style.transform = `translate(${e.clientX + 18}px,${e.clientY + 22}px) scale(${tip.classList.contains('on') ? 1 : 0.6})`;
      }

      if (drag) {
        const b = drag.b;
        const now = performance.now();
        const dtm = Math.max(1, now - drag.t);
        drag.vx = drag.vx * 0.6 + ((e.clientX - drag.lx) / dtm) * 16 * 0.4;
        drag.vy = drag.vy * 0.6 + ((e.clientY - drag.ly) / dtm) * 16 * 0.4;
        drag.lx = e.clientX;
        drag.ly = e.clientY;
        drag.t = now;
        if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 6) {
          drag.moved = true;
          setTip(b, state.lang === 'ar' ? 'ارمِ المخطوط!' : 'Throw it');
        }
        b.p.x = e.clientX + drag.ox;
        b.p.y = e.clientY + drag.oy;
        b.tg.z = 110;
        b.tg.s = 1.1;
        b.tg.rz = b.tilt + drag.vx * 2.2;
        b.tg.ry = drag.vx * 3;
        b.tg.rx = -drag.vy * 3;
        b.v.x = 0;
        b.v.y = 0;
      }

      if (stageDrag) {
        const dx = e.clientX - stageDrag.lx;
        stageDrag.lx = e.clientX;
        phaseV = dx * -0.0007 + phaseV * 0.4;
        phase += dx * -0.0028;
      }
    });

    window.addEventListener('pointerup', () => {
      if (drag) {
        const d = drag;
        drag = null;
        d.b.el.classList.remove('drag');
        if (!d.moved) {
          openBook(d.b);
        } else {
          d.b.v.x = d.vx * 60;
          d.b.v.y = d.vy * 60;
          d.b.v.rz = d.vx * 40;
          const msgs = t().stage.throwToasts;
          showToast(msgs[Math.floor(Math.random() * msgs.length)]);
        }
        setTip(d.b.hov && !focusB ? d.b : null);
      }
      stageDrag = null;
    });

    window.addEventListener('pointerdown', e => {
      if (!e.target.closest('#shelfDrop, #shelfBtn')) qEl('shelfDrop')?.classList.remove('on');
      if (!e.target.closest('#stage-search')) qEl('stage-res')?.classList.remove('on');
    });

    window.addEventListener('keydown', e => {
      const sec = qEl('folio-stage-section');
      if (!sec) return;
      const qInput = qEl('stage-q');
      const activeTag = document.activeElement?.tagName;
      if (e.key === '/' && activeTag !== 'INPUT' && activeTag !== 'TEXTAREA') {
        e.preventDefault();
        qInput?.focus();
      }
      if (e.key === 'Escape' && document.activeElement !== qInput) {
        if (focusB) closeBook();
        else if (state.view === 'folio-room') navigate('home');
      }
      if (focusB && e.key === 'ArrowRight') cycle(1);
      if (focusB && e.key === 'ArrowLeft') cycle(-1);
    });
  }

  function mount() {
    destroy();
    const sec = qEl('folio-stage-section');
    const stage = qEl('stage');
    if (!sec || !stage) return;

    focusB = null;
    activeCat = null;
    drag = null;
    stageDrag = null;

    buildBooks();
    sizes();
    renderChips();
    renderShelf();

    if (!resizeBound) {
      resizeBound = true;
      window.addEventListener('resize', sizes);
    }
    bindGlobalListeners();

    // Stage drag & wheel (wheel only locks scroll in fullscreen folio-room)
    stage.addEventListener('pointerdown', e => {
      if (focusB) {
        closeBook();
        return;
      }
      if (mode === 'orbit') stageDrag = { lx: e.clientX };
    });

    sec.addEventListener('wheel', e => {
      if (state.view !== 'folio-room' || focusB) return;
      e.preventDefault();
      phaseV += (e.deltaY + e.deltaX) * 0.00009;
    }, { passive: false });

    // Panel Controls
    qEl('stage-close').onclick = closeBook;
    qEl('stage-prev').onclick = () => cycle(-1);
    qEl('stage-next').onclick = () => cycle(1);

    qEl('pRead').onclick = () => {
      if (!focusB) return;
      const msId = focusB.ms.ms_id;
      focusB = null;
      navigate('manuscript-detail', msId);
    };

    qEl('pFlip').onclick = () => {
      if (!focusB) return;
      focusB.openT = focusB.openT > 0.5 ? 0.12 : 0.92;
      showToast(focusB.openT > 0.5 ? t().stage.openedToast : t().stage.closedToast);
    };

    qEl('pSave').onclick = () => {
      const b = focusB;
      if (!b) return;
      const id = b.ms.ms_id;
      const st = t().stage;
      if (shelf.has(id)) {
        shelf.delete(id);
        saveShelfStorage();
        renderShelf();
        syncSave();
        showToast(st.removedToast);
        return;
      }
      shelf.add(id);
      saveShelfStorage();
      syncSave();

      const r = b.front.getBoundingClientRect();
      const to = qEl('shelfBtn').querySelector('.n').getBoundingClientRect();
      const f = document.createElement('div');
      f.className = 'fly';
      f.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;background-image:url('${b.cover}');background-color:${b.bg}`;
      document.body.appendChild(f);

      f.animate(
        [
          { transform: 'none', opacity: 1 },
          { transform: `translate(${(to.left - r.left) * 0.55}px,${(to.top - r.top) * 0.4 - 80}px) scale(.45) rotate(-14deg)`, opacity: 1, offset: 0.55 },
          { transform: `translate(${to.left - r.left + to.width / 2 - r.width * 0.04}px,${to.top - r.top}px) scale(.08) rotate(20deg)`, opacity: 0.4 }
        ],
        { duration: 850, easing: 'cubic-bezier(.5,0,.2,1)', fill: 'forwards' }
      );

      setTimeout(() => {
        f.remove();
        renderShelf();
        const sBtn = qEl('shelfBtn');
        if (sBtn) {
          sBtn.classList.add('bump');
          setTimeout(() => sBtn.classList.remove('bump'), 380);
        }
        showToast(st.addedToast.replace('{t}', loc(b.ms, 'title')));
      }, 860);
    };

    qEl('shelfBtn').onclick = e => {
      e.stopPropagation();
      qEl('shelfDrop')?.classList.toggle('on');
    };

    // Search
    const qInput = qEl('stage-q');
    if (qInput) {
      qInput.addEventListener('input', () => {
        query = qInput.value.trim();
        sel = 0;
        refilter();
        renderRes();
        qEl('stage-res')?.classList.toggle('on', !!query || document.activeElement === qInput);
      });
      qInput.addEventListener('focus', () => {
        renderRes();
        qEl('stage-res')?.classList.add('on');
      });
      qInput.addEventListener('keydown', e => {
        const list = BOOKS.filter(matches).slice(0, 6);
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          sel = (sel + 1) % Math.max(1, list.length);
          renderRes();
        }
        if (e.key === 'ArrowUp') {
          e.preventDefault();
          sel = (sel - 1 + list.length) % Math.max(1, list.length);
          renderRes();
        }
        if (e.key === 'Enter' && list[sel]) {
          qEl('stage-res')?.classList.remove('on');
          qInput.blur();
          openBook(list[sel]);
        }
        if (e.key === 'Escape') {
          qInput.value = '';
          query = '';
          refilter();
          qInput.blur();
          qEl('stage-res')?.classList.remove('on');
        }
      });
    }

    // Layout mode toggles
    qEl('cta').onclick = () => setMode(mode === 'grid' ? 'orbit' : 'grid');
    document.querySelectorAll('#layoutBtns button').forEach(btn => {
      btn.onclick = () => setMode(btn.dataset.l);
    });

    // Inline Mini-Book Flip & Shuffle
    const mA = document.querySelector('#mini .a');
    const mB = document.querySelector('#mini .b');
    const mset = (el, b) => {
      if (!el || !b) return;
      el.style.backgroundImage = `url('${b.cover}')`;
      el.style.backgroundColor = b.bg;
    };
    if (BYI.length && mA && mB) {
      mi = 0;
      mflip = 0;
      mset(mA, BYI[mi]);
      miniTimer = setInterval(() => {
        if (focusB || !qEl('miniIn')) return;
        mi = (mi + 1) % BYI.length;
        mflip++;
        mset(mflip % 2 ? mB : mA, BYI[mi]);
        qEl('miniIn').style.transform = `rotate(-9deg) rotateY(${mflip * 180}deg)`;
      }, 2600);
    }

    const miniEl = qEl('mini');
    if (miniEl) {
      miniEl.onclick = () => {
        BOOKS.forEach(b => {
          b.tilt = Math.round((Math.random() - 0.5) * 34);
          b.v.x += (Math.random() - 0.5) * 850;
          b.v.y += (Math.random() - 0.5) * 850;
          b.v.rz += (Math.random() - 0.5) * 380;
        });
        BOOKS.sort(() => Math.random() - 0.5);
        phaseV += 0.06;
        showToast(t().stage.shuffledToast);
      };
    }

    t0 = performance.now();
    last = t0;
    rafId = requestAnimationFrame(loop);
  }

  function destroy() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (miniTimer) {
      clearInterval(miniTimer);
      miniTimer = null;
    }
    focusB = null;
    drag = null;
    stageDrag = null;
  }

  function openByMsId(msId) {
    const b = BOOKS.find(x => x.ms.ms_id === msId);
    if (b) openBook(b);
  }

  return {
    getMarkup,
    mount,
    destroy,
    openByMsId,
    getShelfCount: () => shelf.size
  };
})();
