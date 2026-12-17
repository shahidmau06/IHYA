// =========================================================================
// 3D MANUSCRIPT CATALOG SHELF (ADAPTED FROM VHS-ARCHIVE.HTML)
// =========================================================================
const CatalogShelf = (() => {
  let ITEMS = [];
  let N = 0;
  let COPIES = 3;
  let TOT = 0;
  let tapes = [];
  let rafId = null;
  let wheelTimer = null;
  let resizeBound = false;
  let globalBound = false;

  // Geometry & animation state
  let H = 340, ws = 58, d = 180, gap = 12, W = 1200, cy = 260, U = 440;
  const XS = [];
  const P = 1400;
  let s = 0, T = 0, hover = -1, active = -1;
  let dotYear = 1200;
  let mx = 600, my = 260, tiltX = 0, tiltY = 0, onCover = false, isOpen = false;
  let dragging = false, dragMoved = false, dx0 = 0, T0 = 0;
  let last = performance.now();
  let inkStart = -1;

  const Y0 = 900, Y1 = 1360;
  const BLOBS = [[150, 330, 0], [340, 600, 120], [250, 120, 220], [90, 760, 300], [400, 250, 360], [260, 860, 420], [230, 470, 180]];
  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = id => document.getElementById(id);

  function extractHijriYear(m) {
    const match = String(m.copy_date_ar || m.copy_date_en || '').match(/\d{3,4}/);
    if (match) return Math.min(Y1, Math.max(Y0, parseInt(match[0], 10)));
    const cent = parseInt(m.hijri_century, 10) || 12;
    return Math.min(Y1, Math.max(Y0, cent * 100 - 50));
  }

  const scl = u => 1 / (1 + Math.pow(Math.abs(u) / Math.max(1, U), 1.6));
  const xsc = u => {
    if (!XS.length) return u;
    const i = Math.min(XS.length - 1, Math.floor(Math.abs(u) / 2));
    return Math.sign(u) * XS[i];
  };
  const rel = (v, curS) => {
    if (TOT <= 1) return 0;
    let r = ((v - curS) % TOT + TOT) % TOT;
    if (r >= TOT / 2) r -= TOT;
    return r;
  };
  const B = r => (Math.abs(r) >= 1 ? Math.sign(r) * 0.5 : (r + Math.sin(Math.PI * r) / Math.PI) / 2);
  const F = r => r * (ws + gap) + (d - ws + gap * 1.4) * B(r);
  const ss = x => x * x * (3 - 2 * x);

  function getMarkup(list) {
    const isAr = state.lang === 'ar';
    const hintText = isAr
      ? 'اسحب الرف أو حرّك عجلة الفأرة لاستعراض الكعوب • انقر لفتح المخطوط'
      : 'Drag shelf or scroll wheel to browse spines • Click center cover to inspect';
    const openLabel = isAr ? 'فتح التفاصيل' : 'Inspect Codex';
    const closeLabel = isAr ? 'إغلاق / Close' : 'Close / إغلاق';
    const wmL = isAr ? 'مخطوطات' : 'CODICES';
    const wmR = isAr ? 'تراث الهند' : 'ULAMA';
    const openViewerLabel = isAr ? 'فتح المتصفح المصور والنص المحقق' : 'Open Folio Photo & Text Viewer';
    const orderCopyLabel = isAr ? 'طلب / شراء نسخة' : 'Order / Request Copy';

    return `
      <div id="cat-shelf-wrap">
        <div class="cat-wm l" aria-hidden="true">${wmL}</div>
        <div class="cat-wm r" aria-hidden="true">${wmR}</div>
        <div class="cat-shelf-hint">${hintText} (${list.length})</div>

        <div class="cat-floor" aria-hidden="true"></div>
        <section class="cat-shelf" id="cat-shelf" aria-label="3D Manuscripts Shelf">
          <div class="cat-stage" id="cat-stage"></div>
        </section>

        <button type="button" class="cat-play" id="cat-play" aria-label="${escHtml(openLabel)}" title="${escHtml(openLabel)}">
          <svg viewBox="0 0 12 12"><path d="M2 0l9 6-9 6z" fill="currentColor"></path></svg>
        </button>

        <div class="cat-cap" aria-live="polite">
          <span class="cat-ln t" id="cat-capT"></span>
          <span class="cat-ln s" id="cat-capS"></span>
          <span class="rule"></span>
          <span class="cat-ln y" id="cat-capY"></span>
        </div>

        <button type="button" class="cat-arrow l" id="cat-prev" aria-label="Previous manuscript">
          <svg viewBox="0 0 24 12"><path d="M6 1L1 6l5 5M1 6h23" fill="none" stroke="currentColor" stroke-width="1.5"></path></svg>
        </button>
        <button type="button" class="cat-arrow r" id="cat-next" aria-label="Next manuscript">
          <svg viewBox="0 0 24 12"><path d="M18 1l5 5-5 5M23 6H0" fill="none" stroke="currentColor" stroke-width="1.5"></path></svg>
        </button>

        <div class="cat-time" id="cat-time" aria-label="Hijri Era Timeline">
          <span class="line"></span>
          <span class="dot" id="cat-tdot"></span>
          <span class="hit" id="cat-thit"></span>
        </div>
      </div>

      <!-- Ink-Bleed Detail Sheet -->
      <div class="cat-detail" id="cat-detail" role="dialog" aria-modal="true">
        <button type="button" class="close" id="cat-close">${closeLabel}</button>
        <div class="dbrand">${isAr ? 'دار إحياء تراث علماء الهند' : 'INSTITUTE FOR IHYA OF INDIAN ULAMA HERITAGE'}</div>
        <div class="txtcol" dir="${isAr ? 'rtl' : 'ltr'}">
          <span class="cat-ln s"><span id="cat-dS"></span></span>
          <h2><span class="cat-ln"><span id="cat-dT"></span></span></h2>
          <span class="cat-ln meta"><span id="cat-dM"></span></span>
          <p class="syn"><span class="cat-ln"><span id="cat-dP"></span></span></p>
          <div class="incipit-box" dir="rtl"><span id="cat-dInc"></span></div>
          <div class="flex flex-wrap gap-3 pt-2">
            <button type="button" id="cat-open-viewer" class="px-5 py-2.5 rounded-xl bg-emeraldDeep hover:bg-emeraldForest text-white text-xs sm:text-sm font-semibold shadow transition inline-flex items-center gap-2">
              <i data-lucide="book-open" class="w-4 h-4 text-antiqueGoldLight"></i>
              <span>${openViewerLabel}</span>
            </button>
            <button type="button" id="cat-order-copy" class="px-5 py-2.5 rounded-xl bg-parchment hover:bg-antiqueGold hover:text-white text-emeraldDeep border border-antiqueGold/60 text-xs sm:text-sm font-semibold transition inline-flex items-center gap-2">
              <i data-lucide="shopping-bag" class="w-4 h-4"></i>
              <span>${orderCopyLabel}</span>
            </button>
          </div>
        </div>
        <div class="poster">
          <svg id="cat-psvg" viewBox="0 0 474 632" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
            <defs>
              <filter id="cat-inkf" x="-30%" y="-30%" width="160%" height="160%">
                <feTurbulence type="fractalNoise" baseFrequency=".011" numOctaves="3" seed="7"></feTurbulence>
                <feDisplacementMap in="SourceGraphic" scale="120" xChannelSelector="R" yChannelSelector="G"></feDisplacementMap>
              </filter>
              <mask id="cat-inkm" maskUnits="userSpaceOnUse" x="-200" y="-200" width="874" height="1032">
                <g filter="url(#cat-inkf)" id="cat-blobs"></g>
              </mask>
            </defs>
            <clipPath id="cat-pclip"><rect width="474" height="632" rx="8"></rect></clipPath>
            <g clip-path="url(#cat-pclip)">
              <image id="cat-pimg" href="" x="0" y="0" width="474" height="632" preserveAspectRatio="xMidYMid slice" mask="url(#cat-inkm)"></image>
            </g>
          </svg>
        </div>
      </div>
    `;
  }

  function buildTimeline() {
    const time = $('cat-time');
    if (!time) return;
    time.querySelectorAll('.tk, .yr').forEach(e => e.remove());
    for (let y = Y0; y <= Y1; y += 20) {
      const p = ((y - Y0) / (Y1 - Y0)) * 100;
      const major = y % 100 === 0;
      const tk = document.createElement('span');
      tk.className = 'tk' + (major ? '' : ' mn');
      tk.style.left = p + '%';
      time.appendChild(tk);
      if (major) {
        const lbl = document.createElement('span');
        lbl.className = 'yr';
        lbl.textContent = state.lang === 'ar' ? `${y}هـ` : `${y} AH`;
        lbl.style.left = p + '%';
        if (y === Y1) lbl.style.transform = 'translateX(-100%)';
        time.appendChild(lbl);
      }
    }
  }

  function measure() {
    const wrap = $('cat-shelf-wrap');
    const shelf = $('cat-shelf');
    const stage = $('cat-stage');
    if (!wrap || !shelf || !stage) return;

    const wrapRect = wrap.getBoundingClientRect();
    const probe = document.createElement('div');
    probe.style.cssText = 'position:absolute;height:var(--cat-H)';
    wrap.appendChild(probe);
    H = Math.max(190, probe.getBoundingClientRect().height || 290);
    probe.remove();

    ws = H * 0.19;
    d = H * 0.72;
    gap = H * 0.04;
    W = wrapRect.width || window.innerWidth;
    U = H * (W < 768 ? 1.05 : 1.38);

    XS.length = 0;
    let acc = 0;
    for (let u = 0; u <= U * 3; u += 2) {
      XS.push(acc);
      acc += 2 / (1 + Math.pow(u / U, 1.6));
    }

    stage.style.setProperty('--ws', ws + 'px');
    stage.style.setProperty('--d', d + 'px');

    const sr = shelf.getBoundingClientRect();
    cy = sr.top - wrapRect.top + sr.height / 2;
    buildTimeline();
  }

  function swap(el, html, dir) {
    if (!el) return;
    const olds = [...el.children];
    const nu = document.createElement('span');
    nu.innerHTML = html;
    el.appendChild(nu);
    if (!olds.length || reduce) {
      olds.forEach(o => o.remove());
      return;
    }
    const k = { duration: 600, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'both' };
    nu.animate([{ transform: `translateY(${dir * 105}%)` }, { transform: 'translateY(0)' }], k);
    olds.forEach(old => {
      if (old.dataset.out) return;
      old.dataset.out = '1';
      const from = getComputedStyle(old).transform;
      old.getAnimations().forEach(a => a.cancel());
      old.animate(
        [{ transform: from === 'none' ? 'translateY(0)' : from }, { transform: `translateY(${-dir * 105}%)` }],
        k
      ).onfinish = () => old.remove();
    });
  }

  function setActive(i, dir) {
    if (i === active || !ITEMS[i]) return;
    active = i;
    const m = ITEMS[i].ms;
    swap($('cat-capT'), escHtml(loc(m, 'title')), dir);
    swap($('cat-capS'), `${escHtml(loc(m, 'author'))} · ${escHtml(loc(m, 'subject'))}`, dir);
    swap(
      $('cat-capY'),
      `${escHtml(m.ms_id)} — ${escHtml(loc(m, 'copy_date'))} · ${formatHijriCentury(m.hijri_century)} · ${escHtml(loc(m, 'repository'))}`,
      dir
    );
  }

  function go(nextT) {
    T = nextT;
  }

  function jumpTo(i) {
    if (N <= 1) { go(0); return; }
    const base = Math.round(T);
    let r = ((i - base) % N + N) % N;
    if (r > N / 2) r -= N;
    go(base + r);
  }

  function coverBox() {
    if (!tapes.length) return { left: 100, top: 100, right: 300, bottom: 400 };
    const tp = tapes.reduce((a, b) => (Math.abs(rel(b.v, s)) < Math.abs(rel(a.v, s)) ? b : a));
    return tp.cv.getBoundingClientRect();
  }

  const clipFrom = r =>
    `inset(${Math.max(0, r.top)}px ${Math.max(0, window.innerWidth - r.right)}px ${Math.max(0, window.innerHeight - r.bottom)}px ${Math.max(0, r.left)}px round 4px)`;

  function ink(now) {
    const blobs = $('cat-blobs');
    if (!blobs) return;
    const tMs = now - inkStart;
    [...blobs.children].forEach((c, i) => {
      const p = Math.min(1, Math.max(0, (tMs - BLOBS[i][2]) / 1200));
      c.setAttribute('r', (680 * (1 - Math.pow(1 - p, 3))).toFixed(1));
    });
    if (isOpen && tMs < 2400) requestAnimationFrame(ink);
  }

  function openDetail() {
    if (isOpen || !ITEMS[active]) return;
    isOpen = true;
    T = Math.round(T);
    const m = ITEMS[active].ms;
    const detail = $('cat-detail');
    const blobs = $('cat-blobs');
    const pimg = $('cat-pimg');
    if (!detail || !blobs || !pimg) return;

    $('cat-dS').textContent = `${m.ms_id} · ${loc(m, 'subject')} · ${loc(m, 'language')}`;
    $('cat-dT').textContent = loc(m, 'title');
    $('cat-dM').textContent = `${loc(m, 'author')} · ${loc(m, 'copy_date')} (${formatHijriCentury(m.hijri_century)}) · ${m.folios} ${t().stage.pagesLabel} · ${loc(m, 'repository')}`;
    $('cat-dP').textContent = loc(m, 'codicology_notes');
    $('cat-dInc').textContent = m.incipit_ar || '';

    pimg.setAttribute('href', m.cover_img || 'assets/manuscripts/ms_hujjat_cover.jpg');
    blobs.innerHTML = BLOBS.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="0" fill="#fff"></circle>`).join('');

    $('cat-open-viewer').onclick = () => {
      isOpen = false;
      detail.classList.remove('show');
      navigate('manuscript-detail', m.ms_id);
    };
    $('cat-order-copy').onclick = () => {
      isOpen = false;
      detail.classList.remove('show');
      navigate('order', m.ms_id);
    };

    const cr = coverBox();
    detail.classList.add('show');
    detail.animate(
      [{ clipPath: clipFrom(cr) }, { clipPath: 'inset(0px 0px 0px 0px round 0px)' }],
      { duration: reduce ? 1 : 950, easing: 'cubic-bezier(.76,0,.18,1)', fill: 'both' }
    );
    detail.querySelectorAll('.cat-ln > span').forEach((el, i) => {
      el.animate(
        [{ transform: 'translateY(110%)' }, { transform: 'translateY(0)' }],
        { duration: reduce ? 1 : 820, delay: reduce ? 0 : 520 + i * 70, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'both' }
      );
    });
    inkStart = performance.now() + (reduce ? -5000 : 450);
    requestAnimationFrame(ink);
  }

  function closeDetail() {
    if (!isOpen) return;
    const detail = $('cat-detail');
    if (!detail) return;
    const a = detail.animate(
      [{ clipPath: 'inset(0px 0px 0px 0px round 0px)' }, { clipPath: clipFrom(coverBox()) }],
      { duration: reduce ? 1 : 780, easing: 'cubic-bezier(.76,0,.18,1)', fill: 'both' }
    );
    a.onfinish = () => {
      detail.classList.remove('show');
      detail.getAnimations().forEach(x => x.cancel());
      detail.querySelectorAll('.cat-ln > span').forEach(el => el.getAnimations().forEach(x => x.cancel()));
    };
    isOpen = false;
  }

  function frame(now) {
    const wrap = $('cat-shelf-wrap');
    if (!wrap) {
      rafId = null;
      return;
    }
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;

    if (N <= 1) {
      s = 0;
      T = 0;
    } else {
      const k = reduce ? 1 : 1 - Math.exp(-dt * (dragging ? 18 : 5.4));
      s += (T - s) * k;
      if (Math.abs(T - s) < 1e-4) s = T;
      if (s > TOT * 4 || s < -TOT * 4) {
        const sh = Math.round(s / TOT) * TOT;
        s -= sh;
        T -= sh;
      }
    }

    const ai = N ? ((Math.round(s) % N) + N) % N : 0;
    if (ai !== active) setActive(ai, Math.sign(T - s) || 1);

    // Timeline dot glides to active Hijri copy year
    const tdot = $('cat-tdot');
    if (tdot && N > 0) {
      const i0 = Math.floor(s);
      const fr = s - i0;
      const aItem = ITEMS[((i0 % N) + N) % N];
      const bItem = ITEMS[(((i0 + 1) % N) + N) % N];
      const ty = aItem.yr + (bItem.yr - aItem.yr) * fr;
      dotYear = Math.abs(ty - dotYear) > 140 ? ty : dotYear + (ty - dotYear) * (1 - Math.exp(-dt * 12));
      tdot.style.left = Math.max(0, Math.min(100, ((dotYear - Y0) / (Y1 - Y0)) * 100)) + '%';
    }

    // Pointer-driven tilt on the open center cover
    const wrapRect = wrap.getBoundingClientRect();
    const localMx = mx - wrapRect.left;
    const localMy = my - wrapRect.top;
    const ka = 1 - Math.exp(-dt * 7);
    const coverHalf = d * 0.55;
    onCover = !isOpen && Math.abs(localMx - W / 2) < coverHalf && Math.abs(localMy - cy) < H * 0.55 && Math.abs(T - s) < 0.3;
    tiltY += ((onCover ? ((localMx - W / 2) / coverHalf) * 9 : ((localMx - W / 2) / Math.max(1, W)) * 4) - tiltY) * ka;
    tiltX += ((onCover ? -((localMy - cy) / (H / 2)) * 6 : 0) - tiltX) * ka;

    for (const tp of tapes) {
      const r = rel(tp.v, s);
      const ar = Math.abs(r);
      const o = ss(Math.max(0, 1 - ar));
      const u = F(r);
      if (Math.abs(u) > U * 1.95) {
        tp.el.style.visibility = 'hidden';
        continue;
      }
      tp.el.style.visibility = '';
      const lift = tp.v === hover && ar > 0.5 && !isOpen ? 1 : 0;
      tp.lift += (lift - tp.lift) * (reduce ? 1 : 1 - Math.exp(-dt * 12));
      const sc = scl(u);
      const k = 1 / sc;
      const z = P * (1 - k) + o * H * 0.1;
      const x = xsc(u) * k;
      const y = (H * 0.5 * (1 - sc) * 0.42 + o * H * 0.012 - tp.lift * H * 0.06) * k;
      const rotY = Math.sign(u) * Math.min(1, Math.abs(u) / U) * 26 * (1 - o) - 90 * o + tiltY * o;
      const rotX = tiltX * o;
      tp.el.style.transform = `translate3d(${x}px,${y}px,${z}px) rotateX(${rotX}deg) rotateY(${rotY}deg)`;
      tp.el.style.zIndex = Math.round(3000 + z);
      tp.sp.style.setProperty('--shade', Math.min(0.6, o * 0.55 + (1 - sc) * 0.32).toFixed(3));
      tp.cv.style.setProperty('--shade', ((1 - o) * 0.82).toFixed(3));
    }

    const play = $('cat-play');
    if (play) {
      const settle = ss(Math.max(0, 1 - Math.abs(T - s) * 3));
      play.style.left = (W / 2 - d * 0.5 - 6) + 'px';
      play.style.top = (cy + H * 0.38) + 'px';
      play.style.transform = `scale(${isOpen ? 0 : settle})`;
    }

    rafId = requestAnimationFrame(frame);
  }

  function bindGlobals() {
    if (globalBound) return;
    globalBound = true;

    window.addEventListener('pointermove', e => {
      mx = e.clientX;
      my = e.clientY;
      if (dragging) {
        const dx = e.clientX - dx0;
        if (Math.abs(dx) > 5) dragMoved = true;
        if (dragMoved && N > 1) T = T0 - dx / (ws + gap);
      }
    });

    window.addEventListener('pointerup', () => {
      if (dragging) {
        dragging = false;
        T = Math.round(T);
        setTimeout(() => { dragMoved = false; }, 10);
      }
    });

    window.addEventListener('keydown', e => {
      if (!$('cat-shelf-wrap')) return;
      if (e.key === 'Escape' && isOpen) closeDetail();
      if (isOpen) return;
      if (document.activeElement?.tagName === 'INPUT' || document.activeElement?.tagName === 'SELECT') return;
      if (e.key === 'ArrowRight') go(Math.round(T) + 1);
      if (e.key === 'ArrowLeft') go(Math.round(T) - 1);
    });
  }

  function mount(list) {
    destroy();
    const stage = $('cat-stage');
    const shelf = $('cat-shelf');
    const wrap = $('cat-shelf-wrap');
    if (!stage || !shelf || !wrap || !list || !list.length) return;

    ITEMS = list.map(m => ({ ms: m, yr: extractHijriYear(m) }));
    N = ITEMS.length;
    COPIES = N === 1 ? 1 : (N <= 3 ? Math.ceil(9 / N) : 3);
    TOT = N * COPIES;
    const startIdx = N > 1 ? Math.min(2, Math.floor(N / 2)) : 0;
    s = N > 1 ? startIdx + N : 0;
    T = s;
    hover = -1;
    active = -1;
    isOpen = false;
    dotYear = ITEMS[startIdx]?.yr || 1200;

    tapes = [];
    stage.innerHTML = '';
    for (let c = 0; c < COPIES; c++) {
      ITEMS.forEach((item, i) => {
        const m = item.ms;
        const el = document.createElement('div');
        el.className = 'cat-tape';
        el.innerHTML = `
          <div class="cat-face sp" style="--sp-bg:${m.sp || '#0B3B2E'}">
            <span class="cat-sp-band"></span>
            <span class="cat-sp-id">${escHtml(m.ms_id)}</span>
            <span class="cat-sp-title">${escHtml(loc(m, 'title'))}</span>
            <span class="cat-sp-yr">${formatHijriCentury(m.hijri_century)}</span>
            <span class="cat-sp-band"></span>
          </div>
          <div class="cat-face cv" style="--cv-bg:${m.bg || '#EFE5D1'}">
            <img src="${escHtml(m.cover_img || 'assets/manuscripts/ms_hujjat_cover.jpg')}" alt="${escHtml(loc(m, 'title'))}" draggable="false" />
            <div class="cat-cv-ribbon" dir="${state.lang === 'ar' ? 'rtl' : 'ltr'}">
              <strong>${escHtml(loc(m, 'title'))}</strong>
              <span>${escHtml(loc(m, 'author'))}</span>
            </div>
          </div>
        `;
        const v = c * N + i;
        el.addEventListener('pointerenter', () => { hover = v; });
        el.addEventListener('pointerleave', () => { if (hover === v) hover = -1; });
        el.addEventListener('click', () => {
          if (dragMoved) return;
          const r = rel(v, s);
          if (Math.abs(r) < 0.5) openDetail();
          else go(Math.round(T + r));
        });
        stage.appendChild(el);
        tapes.push({ el, sp: el.children[0], cv: el.children[1], v, lift: 0 });
      });
    }

    measure();
    if (!resizeBound) {
      resizeBound = true;
      window.addEventListener('resize', measure);
    }
    bindGlobals();

    $('cat-prev').onclick = () => go(Math.round(T) - 1);
    $('cat-next').onclick = () => go(Math.round(T) + 1);
    $('cat-play').onclick = openDetail;
    $('cat-close').onclick = closeDetail;

    $('cat-thit').addEventListener('click', e => {
      const b = $('cat-time').getBoundingClientRect();
      const yr = Y0 + ((e.clientX - b.left) / Math.max(1, b.width)) * (Y1 - Y0);
      let best = 0;
      ITEMS.forEach((it, idx) => {
        if (Math.abs(it.yr - yr) < Math.abs(ITEMS[best].yr - yr)) best = idx;
      });
      jumpTo(best);
    });

    shelf.addEventListener('pointerdown', e => {
      if (N <= 1) return;
      dragging = true;
      dragMoved = false;
      dx0 = e.clientX;
      T0 = T;
    });

    wrap.addEventListener('wheel', e => {
      if (isOpen || N <= 1) return;
      e.preventDefault();
      T += ((Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) / Math.max(20, ws + gap)) * 0.55;
      clearTimeout(wheelTimer);
      wheelTimer = setTimeout(() => { T = Math.round(T); }, 160);
    }, { passive: false });

    setActive(startIdx, 1);
    last = performance.now();
    rafId = requestAnimationFrame(frame);
  }

  function destroy() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    isOpen = false;
    dragging = false;
    dragMoved = false;
    tapes = [];
  }

  return { getMarkup, mount, destroy };
})();
