// =========================================================================
// 3D INTERACTIVE ULAMA CASEBOOK STAGE (ADAPTED FROM CASEBOOK.HTML)
// =========================================================================
const ScholarsCasebook = (() => {
  const RM = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const W = 900;
  const H = 605;
  const POSE = { cx: 528.741, cy: 295.829, s: 0.984, rx: 19.846, ry: 22.04, rz: -11.131, P: 1428.395 };
  const MAG_W = 166;
  const MAG_H = 262;
  const MAG_S = MAG_W / 260;
  const RING = [130 * MAG_S, 130 * MAG_S];
  const LENS_R = 99 * MAG_S;
  const ZOOM = 1.65;
  const MAG_Z = 44;
  const MAG_REST = { u: 352, v: 272, r: -23 };

  let SCH_LIST = [];
  let BASE_URLS = [];
  let INK_URLS = [];
  let cur = 0;
  let busy = false;
  let lastStep = -1e9;
  let pending = 0;
  let pendTimer = 0;
  let introTimer = 0;
  let rafId = null;
  let magOn = false;
  let inside = false;
  let lastInside = 0;
  let leftAt = 0;
  let ptr = null;
  let stacked = false;
  let tilt = { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0 };
  let m = { u: MAG_REST.u, v: MAG_REST.v, r: MAG_REST.r, tu: MAG_REST.u, tv: MAG_REST.v, tr: MAG_REST.r, vu: 0, vv: 0, vr: 0 };
  let sw = null;
  let cleanupFns = [];

  const $ = sel => document.querySelector(sel);

  function xmlEsc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  function wrapText(str, maxChars, maxLines) {
    const words = String(str || '').trim().split(/\s+/).filter(Boolean);
    const lines = [];
    let line = '';
    for (const w of words) {
      const next = line ? `${line} ${w}` : w;
      if (next.length > maxChars && line) {
        lines.push(line);
        line = w;
        if (lines.length >= maxLines) break;
      } else {
        line = next;
      }
    }
    if (line && lines.length < maxLines) lines.push(line);
    if (lines.length === maxLines && words.join(' ').length > lines.join(' ').length) {
      lines[maxLines - 1] = lines[maxLines - 1].replace(/\s+\S*$/, '') + '…';
    }
    return lines;
  }

  function getLinkedManuscripts(scholarId) {
    const linked = MANUSCRIPTS.filter(ms => ms.scholar_id === scholarId);
    if (linked.length) return linked;
    return MANUSCRIPTS.slice(0, 1);
  }

  function buildBaseSpreadSvgUrl(s, idx) {
    const isAr = state.lang === 'ar';
    const dirAttr = isAr ? 'rtl' : 'ltr';
    const anchor = 'start';
    const lx = isAr ? 412 : 42;
    const rx = isAr ? 856 : 492;
    const title = loc(s, 'known_as');
    const fullName = loc(s, 'name');
    const birth = loc(s, 'birth');
    const death = loc(s, 'death');
    const region = loc(s, 'region');
    const school = loc(s, 'school');
    const bioLines = wrapText(loc(s, 'bio_full'), isAr ? 48 : 54, 4);
    const folioNo = String(idx + 1).padStart(2, '0');
    const centuryLbl = formatHijriCentury(s.hijri_century);

    const ruleLines = Array.from({ length: 17 }, (_, i) => {
      const y = 96 + i * 28;
      return `<line x1="36" y1="${y}" x2="414" y2="${y}" stroke="#d5c2a0" stroke-width="0.7" opacity="0.55"/>
              <line x1="486" y1="${y}" x2="864" y2="${y}" stroke="#d5c2a0" stroke-width="0.7" opacity="0.55"/>`;
    }).join('');

    const bioTspans = bioLines.map((ln, i) =>
      `<tspan x="${lx}" dy="${i === 0 ? 0 : 21}">${xmlEsc(ln)}</tspan>`
    ).join('');

    const svg = `
      <svg xmlns="http://www.w3.org/2000/svg" width="900" height="605" viewBox="0 0 900 605">
        <defs>
          <linearGradient id="paper" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stop-color="#f3e8d2"/>
            <stop offset="46%" stop-color="#f8efe0"/>
            <stop offset="50%" stop-color="#cbb492"/>
            <stop offset="54%" stop-color="#f8efe0"/>
            <stop offset="100%" stop-color="#f0e2c8"/>
          </linearGradient>
          <radialGradient id="vignette" cx="50%" cy="48%" r="65%">
            <stop offset="60%" stop-color="transparent"/>
            <stop offset="100%" stop-color="rgba(60,30,10,0.16)"/>
          </radialGradient>
        </defs>
        <rect width="900" height="605" rx="8" fill="url(#paper)"/>
        <rect x="18" y="18" width="414" height="569" rx="4" fill="none" stroke="#b8924a" stroke-width="1.2" opacity="0.55"/>
        <rect x="468" y="18" width="414" height="569" rx="4" fill="none" stroke="#b8924a" stroke-width="1.2" opacity="0.55"/>
        <rect x="24" y="24" width="402" height="557" rx="2" fill="none" stroke="#0b3b2e" stroke-width="0.6" opacity="0.25"/>
        <rect x="474" y="24" width="402" height="557" rx="2" fill="none" stroke="#0b3b2e" stroke-width="0.6" opacity="0.25"/>
        ${ruleLines}
        <line x1="450" y1="8" x2="450" y2="597" stroke="#5b3b24" stroke-width="2" opacity="0.45"/>

        <!-- Top Folio Headers -->
        <text x="44" y="52" font-family="Georgia, Amiri, serif" font-size="11" font-weight="700" fill="#8b6935" letter-spacing="1.5">${xmlEsc(s.scholar_id)} · ${xmlEsc(centuryLbl)}</text>
        <text x="406" y="52" text-anchor="end" font-family="Georgia, Amiri, serif" font-size="11" font-weight="700" fill="#0b3b2e" opacity="0.7">${isAr ? `ورقة ${folioNo}` : `FOLIO ${folioNo}`}</text>
        <text x="492" y="52" font-family="Georgia, Amiri, serif" font-size="11" font-weight="700" fill="#8b6935" letter-spacing="1.2">${xmlEsc(region)}</text>
        <text x="856" y="52" text-anchor="end" font-family="Georgia, Amiri, serif" font-size="11" font-weight="700" fill="#0b3b2e" opacity="0.7">${xmlEsc(death)}</text>

        <!-- Left Page Archival Summary -->
        <text x="${lx}" y="84" text-anchor="${anchor}" direction="${dirAttr}" font-family="Georgia, Amiri, serif" font-size="18" font-weight="700" fill="#0b3b2e">${xmlEsc(title)}</text>
        <text x="${lx}" y="106" text-anchor="${anchor}" direction="${dirAttr}" font-family="${isAr ? 'Amiri, serif' : 'sans-serif'}" font-size="11" fill="#6b5139">${xmlEsc(fullName)}</text>

        <text x="${lx}" y="316" text-anchor="${anchor}" direction="${dirAttr}" font-family="Georgia, Amiri, serif" font-size="11" font-weight="700" fill="#8b6935">${xmlEsc(school)}</text>
        <text x="${lx}" y="340" text-anchor="${anchor}" direction="${dirAttr}" font-family="Georgia, Amiri, serif" font-size="12.5" fill="#3a2618">${bioTspans}</text>
        <text x="${lx}" y="458" text-anchor="${anchor}" direction="${dirAttr}" font-family="${isAr ? 'Amiri, serif' : 'sans-serif'}" font-size="10.5" fill="#6b5139">${isAr ? `المولد: ${xmlEsc(birth)}  |  الوفاة: ${xmlEsc(death)}` : `Born: ${xmlEsc(birth)}  •  Demise: ${xmlEsc(death)}`}</text>

        <!-- Right Page Faint Margin Notes -->
        <circle cx="675" cy="325" r="84" fill="none" stroke="#b8924a" stroke-width="0.9" stroke-dasharray="4 5" opacity="0.28"/>
        <circle cx="675" cy="325" r="60" fill="none" stroke="#0b3b2e" stroke-width="0.6" opacity="0.18"/>

        <!-- Faint Ink Hint at Bottom Left -->
        <text x="44" y="566" font-family="Georgia, Amiri, serif" font-size="10" font-style="italic" fill="#8b6935" opacity="0.75">${isAr ? 'استخدم العدسة لكشف الحواشي الخفية...' : 'Inspect pages with lens for archival ink glosses...'}</text>
        <rect width="900" height="605" rx="8" fill="url(#vignette)"/>
      </svg>
    `;
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  function buildHiddenInkSvgUrl(s) {
    const isAr = state.lang === 'ar';
    const dirAttr = isAr ? 'rtl' : 'ltr';
    const anchor = 'start';
    const lx = isAr ? 412 : 42;
    const rx = isAr ? 856 : 492;
    const u = t().sch;

    const teachersLines = wrapText(loc(s, 'teachers'), isAr ? 44 : 48, 3);
    const studentsLines = wrapText(loc(s, 'students'), isAr ? 44 : 48, 2);
    const worksArr = (isAr ? s.major_works_ar : s.major_works_en) || [];
    const worksLines = worksArr.slice(0, 5);
    const sourcesLines = wrapText(loc(s, 'sources'), isAr ? 44 : 48, 2);

    const tSpans = teachersLines.map((ln, i) => `<tspan x="${lx}" dy="${i === 0 ? 0 : 19}">${xmlEsc(ln)}</tspan>`).join('');
    const sSpans = studentsLines.map((ln, i) => `<tspan x="${lx}" dy="${i === 0 ? 0 : 19}">${xmlEsc(ln)}</tspan>`).join('');
    const wItems = worksLines.map((w, i) =>
      `<text x="${rx}" y="${150 + i * 26}" text-anchor="${anchor}" direction="${dirAttr}" font-family="Georgia, Amiri, serif" font-size="13" font-weight="700" fill="#7c1d18">• ${xmlEsc(w)}</text>`
    ).join('');
    const srcSpans = sourcesLines.map((ln, i) => `<tspan x="${rx}" dy="${i === 0 ? 0 : 18}">${xmlEsc(ln)}</tspan>`).join('');

    const svg = `
      <svg xmlns="http://www.w3.org/2000/svg" width="900" height="605" viewBox="0 0 900 605">
        <rect width="900" height="605" fill="#f7ebd6"/>
        <line x1="450" y1="0" x2="450" y2="605" stroke="#b8924a" stroke-width="1.5" opacity="0.5"/>
        <rect x="20" y="20" width="410" height="565" fill="none" stroke="#9e2a22" stroke-width="1" stroke-dasharray="5 4" opacity="0.45"/>
        <rect x="470" y="20" width="410" height="565" fill="none" stroke="#9e2a22" stroke-width="1" stroke-dasharray="5 4" opacity="0.45"/>

        <text x="${lx}" y="58" text-anchor="${anchor}" direction="${dirAttr}" font-family="Georgia, Amiri, serif" font-size="11" font-weight="700" fill="#9e2a22">✦ ${xmlEsc(u.casebookHiddenInk)} ✦</text>

        <text x="${lx}" y="138" text-anchor="${anchor}" direction="${dirAttr}" font-family="Georgia, Amiri, serif" font-size="13" font-weight="700" fill="#0b3b2e">${xmlEsc(u.casebookTeachers)}:</text>
        <text x="${lx}" y="160" text-anchor="${anchor}" direction="${dirAttr}" font-family="Georgia, Amiri, serif" font-size="12.5" fill="#6b1d17">${tSpans}</text>

        <text x="${lx}" y="246" text-anchor="${anchor}" direction="${dirAttr}" font-family="Georgia, Amiri, serif" font-size="13" font-weight="700" fill="#0b3b2e">${xmlEsc(u.studentsSection)}:</text>
        <text x="${lx}" y="268" text-anchor="${anchor}" direction="${dirAttr}" font-family="Georgia, Amiri, serif" font-size="12.5" fill="#6b1d17">${sSpans}</text>

        <text x="${lx}" y="490" text-anchor="${anchor}" direction="${dirAttr}" font-family="Georgia, Amiri, serif" font-size="12" font-style="italic" fill="#0b3b2e">${xmlEsc(loc(s, 'name'))}</text>

        <text x="${rx}" y="114" text-anchor="${anchor}" direction="${dirAttr}" font-family="Georgia, Amiri, serif" font-size="14" font-weight="700" fill="#0b3b2e">${xmlEsc(u.casebookWorks)}:</text>
        ${wItems}

        <text x="${rx}" y="324" text-anchor="${anchor}" direction="${dirAttr}" font-family="Georgia, Amiri, serif" font-size="13" font-weight="700" fill="#0b3b2e">${xmlEsc(u.casebookSources)}:</text>
        <text x="${rx}" y="346" text-anchor="${anchor}" direction="${dirAttr}" font-family="Georgia, Amiri, serif" font-size="12" fill="#4f2d18">${srcSpans}</text>

        <text x="${rx}" y="534" text-anchor="${anchor}" direction="${dirAttr}" font-family="Georgia, Amiri, serif" font-size="11" font-weight="700" fill="#8b6935">${xmlEsc(s.scholar_id)} · ${xmlEsc(loc(s, 'region'))}</text>
      </svg>
    `;
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  /* ---------- 3D projection matching casebook.html ---------- */
  const R = d => (d * Math.PI) / 180;
  function project(u, v, z) {
    let x = (u - W / 2) * POSE.s;
    let y = (v - H / 2) * POSE.s;
    let zz = z * POSE.s;
    let a = R(POSE.ry + tilt.y);
    [x, zz] = [x * Math.cos(a) + zz * Math.sin(a), -x * Math.sin(a) + zz * Math.cos(a)];
    a = R(POSE.rx + tilt.x);
    [y, zz] = [y * Math.cos(a) - zz * Math.sin(a), y * Math.sin(a) + zz * Math.cos(a)];
    a = R(POSE.rz);
    [x, y] = [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
    const k = POSE.P / (POSE.P - zz);
    return [POSE.cx + x * k, POSE.cy + y * k];
  }

  function unproject(X, Y, z) {
    let u = W / 2;
    let v = H / 2;
    for (let i = 0; i < 12; i++) {
      const [a, b] = project(u, v, z);
      const [a1, b1] = project(u + 1, v, z);
      const [a2, b2] = project(u, v + 1, z);
      const j00 = a1 - a;
      const j01 = a2 - a;
      const j10 = b1 - b;
      const j11 = b2 - b;
      const det = j00 * j11 - j01 * j10;
      if (Math.abs(det) < 1e-6) break;
      const ex = X - a;
      const ey = Y - b;
      u += (j11 * ex - j01 * ey) / det;
      v += (-j10 * ex + j00 * ey) / det;
    }
    return [u, v];
  }

  function setPose() {
    const book = $('#scb-book');
    if (!book) return;
    book.style.transform = `rotateZ(${POSE.rz}deg) rotateX(${POSE.rx + tilt.x}deg) rotateY(${POSE.ry + tilt.y}deg) scale(${POSE.s})`;
  }

  function placeItems() {
    document.querySelectorAll('#scb-book .scb-it').forEach(el => {
      const d = el.dataset;
      if (d.x === undefined) return;
      const w = parseFloat(d.w);
      const h = parseFloat(d.h || d.w);
      const [sx, sy] = project(parseFloat(d.x), parseFloat(d.y), 0);
      const [cx, cy] = unproject(sx, sy, parseFloat(d.z));
      el.style.width = `${w}px`;
      el.style.height = `${h}px`;
      el.style.left = `${cx - w / 2}px`;
      el.style.top = `${cy - h / 2}px`;
      el.style.transform =
        `translateZ(${d.z}px) rotate(${d.r || 0}deg)` +
        (el.classList.contains('scb-tab') ? ' scale(var(--tabS,1))' : '');
    });
  }

  function binderSvg() {
    return `<svg viewBox="0 0 90 50" class="w-full h-full drop-shadow" aria-hidden="true">
      <path d="M22 18 C10 6 10 44 24 32" fill="none" stroke="#d1af68" stroke-width="3.2" stroke-linecap="round"/>
      <path d="M68 18 C80 6 80 44 66 32" fill="none" stroke="#d1af68" stroke-width="3.2" stroke-linecap="round"/>
      <rect x="20" y="12" width="50" height="26" rx="5" fill="#1c1510" stroke="#b8924a" stroke-width="1.8"/>
      <line x1="25" y1="20" x2="65" y2="20" stroke="#d1af68" stroke-width="1.2" opacity="0.65"/>
      <line x1="25" y1="30" x2="65" y2="30" stroke="#d1af68" stroke-width="1.2" opacity="0.65"/>
    </svg>`;
  }

  function sealCutoutSvg(linkedCount) {
    const label = state.lang === 'ar' ? 'مخطوط' : 'CODEX';
    return `<svg viewBox="0 0 124 124" class="w-full h-full drop-shadow-lg" aria-hidden="true">
      <defs>
        <radialGradient id="scbSealG" cx="38%" cy="32%" r="68%">
          <stop offset="0%" stop-color="#f2d58a"/>
          <stop offset="55%" stop-color="#b8924a"/>
          <stop offset="100%" stop-color="#6b4b1e"/>
        </radialGradient>
      </defs>
      <circle cx="62" cy="62" r="56" fill="url(#scbSealG)" stroke="#3a2618" stroke-width="2.5"/>
      <circle cx="62" cy="62" r="47" fill="#0b3b2e" stroke="#f6ece0" stroke-width="1.5" stroke-dasharray="3 3"/>
      <path d="M62 20 L70 48 L98 56 L70 64 L62 92 L54 64 L26 56 L54 48 Z" fill="none" stroke="#d1af68" stroke-width="1.2" opacity="0.45"/>
      <text x="62" y="60" text-anchor="middle" font-family="Georgia, serif" font-weight="900" font-size="26" fill="#f6ece0">${linkedCount}</text>
      <text x="62" y="80" text-anchor="middle" font-family="${state.lang === 'ar' ? 'Amiri, serif' : 'sans-serif'}" font-weight="700" font-size="10" letter-spacing="${state.lang === 'ar' ? '0' : '1.4'}" fill="#d1af68">${label}</text>
    </svg>`;
  }

  function magnifierSvg() {
    return `<svg viewBox="0 0 260 410" width="${MAG_W}" height="${MAG_H}" style="position:relative;z-index:2;display:block;width:${MAG_W}px;height:${MAG_H}px;pointer-events:none" aria-hidden="true">
      <defs>
        <linearGradient id="brassRim" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#f3d692"/>
          <stop offset="45%" stop-color="#a67c37"/>
          <stop offset="100%" stop-color="#4e3514"/>
        </linearGradient>
        <linearGradient id="walnutH" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#2c190e"/>
          <stop offset="45%" stop-color="#6b3e22"/>
          <stop offset="100%" stop-color="#211209"/>
        </linearGradient>
      </defs>
      <rect x="116" y="218" width="28" height="24" rx="4" fill="url(#brassRim)" stroke="#2c190e" stroke-width="2"/>
      <rect x="112" y="238" width="36" height="156" rx="16" fill="url(#walnutH)" stroke="#211209" stroke-width="2.5"/>
      <rect x="118" y="376" width="24" height="12" rx="6" fill="url(#brassRim)"/>
      <circle cx="130" cy="130" r="106" fill="none" stroke="url(#brassRim)" stroke-width="16"/>
      <circle cx="130" cy="130" r="98" fill="none" stroke="#3a2618" stroke-width="2"/>
      <circle cx="130" cy="130" r="114" fill="none" stroke="rgba(255,235,190,0.45)" stroke-width="1.5"/>
    </svg>`;
  }

  function buildCaseLayerMarkup(s, i) {
    const linked = getLinkedManuscripts(s.scholar_id);
    const linkedCount = MANUSCRIPTS.filter(ms => ms.scholar_id === s.scholar_id).length;
    const isAr = state.lang === 'ar';
    const dir = isAr ? 'rtl' : 'ltr';

    // Photos (1 or 2 linked manuscripts placed cleanly below the scholar card)
    const photoSlots = [
      { x: 564, y: 392, w: 142, h: 172, r: -4 },
      { x: 762, y: 398, w: 142, h: 172, r: 6 }
    ];
    const photosHtml = linked.slice(0, 2).map((ms, k) => {
      const slot = photoSlots[k];
      return `
        <button type="button" class="scb-it scb-sh scb-photo scb-hov" data-x="${slot.x}" data-y="${slot.y}" data-w="${slot.w}" data-h="${slot.h}" data-r="${slot.r}" data-z="${11 + k * 3}" data-open-ms="${escHtml(ms.ms_id)}" title="${escHtml(loc(ms, 'title'))}">
          <span class="scb-pop scb-photo-card" dir="${dir}">
            <span class="scb-photo-img"><img src="${escHtml(ms.cover_img)}" alt="${escHtml(loc(ms, 'title'))}" draggable="false" /></span>
            <span class="scb-photo-cap">
              <b>${escHtml(ms.ms_id)}</b>
              <span>${escHtml(loc(ms, 'title'))}</span>
            </span>
          </span>
        </button>
      `;
    }).join('');

    // Scholar Dossier Card ("suspect" equivalent)
    const cardPos = { x: 682, y: 178, w: 310, h: 192, r: -3 };
    const suspectHtml = `
      <button type="button" class="scb-it scb-sh scb-suspect scb-hov" data-x="${cardPos.x}" data-y="${cardPos.y}" data-w="${cardPos.w}" data-h="${cardPos.h}" data-r="${cardPos.r}" data-z="13" data-open-sch="${escHtml(s.scholar_id)}">
        <span class="scb-pop scb-suspect-card" dir="${dir}">
          <span class="scb-suspect-top">
            <span class="scb-crest">${escHtml(loc(s, 'known_as').charAt(0))}</span>
            <span class="scb-century-tag">${formatHijriCentury(s.hijri_century)}</span>
          </span>
          <span class="scb-suspect-title">${escHtml(loc(s, 'known_as'))}</span>
          <span class="scb-suspect-meta">${escHtml(loc(s, 'death'))} • ${escHtml(loc(s, 'region'))}</span>
          <span class="scb-suspect-bio">${escHtml(loc(s, 'bio_short'))}</span>
          <span class="scb-suspect-foot">${t().sch.viewBio} ↗</span>
        </span>
      </button>
      <div class="scb-it scb-sh scb-binder-mini" data-x="${cardPos.x + 4}" data-y="${cardPos.y - 94}" data-w="70" data-h="40" data-r="3" data-z="24">
        <div class="scb-pop">${binderSvg()}</div>
      </div>
    `;

    // Standing Cut-out Seal (sits cleanly below/between the two photos)
    const cutHtml = `
      <div class="scb-it scb-sh scb-cut scb-hov" data-x="662" data-y="530" data-w="96" data-h="96" data-r="-6" data-z="26" data-open-sch="${escHtml(s.scholar_id)}">
        <div class="scb-pop">${sealCutoutSvg(linkedCount)}</div>
      </div>
    `;

    return `
      <div class="scb-case" data-i="${i}">
        ${cutHtml}
        ${photosHtml}
        ${suspectHtml}
      </div>
    `;
  }

  function getMarkup(list) {
    const u = t().sch;
    const isAr = state.lang === 'ar';
    const first = list[0];
    const bannerLabel = isAr
      ? `— ترجمة ${String(1).padStart(2, '0')} —`
      : `— Folio 01 —`;

    return `
      <section class="scb-room" id="scb-room" dir="ltr" aria-label="3D Scholars Casebook">
        <div class="scb-frame" id="scb-frame">
          <div class="scb-head" dir="${isAr ? 'rtl' : 'ltr'}">
            <h2 class="scb-title">${escHtml(u.casebookTitle)}</h2>
            <div class="scb-subtitle">${escHtml(u.casebookSubtitle)}</div>
          </div>

          <div class="scb-stagewrap" id="scb-stagewrap">
            <div class="scb-stage" id="scb-stage">
              <div class="scb-book" id="scb-book">
                <div class="scb-shadow"></div>
                <div class="scb-edge" style="--z:9;inset:6px -3px -7px 3px"></div>
                <div class="scb-edge" style="--z:6;inset:4px -2px -5px 2px;background:#d9c8b0"></div>
                <div class="scb-edge" style="--z:3;inset:2px -1px -3px 1px;background:#e6d7c1"></div>

                <div class="scb-spread">
                  <div class="scb-pg l" id="scb-pgL"></div>
                  <div class="scb-pg r" id="scb-pgR"></div>
                </div>

                <div class="scb-leaf" id="scb-leaf">
                  <div class="scb-face front"></div>
                  <div class="scb-face back"></div>
                </div>

                <div id="scb-cases">${list.map((s, i) => buildCaseLayerMarkup(s, i)).join('')}</div>

                <!-- Torn Archival Note (sways on hover) -->
                <div class="scb-it scb-note scb-sh scb-hov" id="scb-note" data-z="16" data-x="180" data-y="196" data-w="254" data-h="126" data-r="-3">
                  <div class="scb-pop scb-note-card" dir="${isAr ? 'rtl' : 'ltr'}">
                    <span class="scb-note-pin" aria-hidden="true"></span>
                    <b id="scb-note-title">${escHtml(loc(first, 'specialty'))}</b>
                    <span id="scb-note-body">${escHtml(loc(first, 'school'))}</span>
                  </div>
                </div>

                <!-- Left Binder Clip -->
                <div class="scb-it scb-sh" id="scb-binderL" data-z="22" data-x="18" data-y="420" data-w="86" data-h="48" data-r="90">
                  <div class="scb-pop">${binderSvg()}</div>
                </div>

                <!-- Ribbon Banner -->
                <div class="scb-it scb-banner scb-sh" id="scb-banner" data-z="7" data-x="236" data-y="524" data-w="360" data-h="64" data-r="3">
                  <div class="scb-pop scb-banner-pill">
                    <b><i id="scb-bannerText">${escHtml(bannerLabel)}</i></b>
                  </div>
                </div>

                <!-- Left & Right Bookmark Tabs -->
                <button type="button" class="scb-it scb-tab" id="scb-lb" data-z="10" data-x="-36" data-y="318" data-w="64" data-h="110" data-r="0" aria-label="Previous scholar">
                  <span class="scb-pop" style="display:block">
                    <svg viewBox="0 0 44 68"><path d="M22 2 42 34 22 66 2 34Z" fill="#0B3B2E" stroke="#f6ece0" stroke-width="2.4"/><path d="M26 22 15 34l11 12" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>
                    <span class="scb-chip">LB</span>
                  </span>
                </button>
                <button type="button" class="scb-it scb-tab" id="scb-rb" data-z="10" data-x="912" data-y="318" data-w="64" data-h="110" data-r="0" aria-label="Next scholar">
                  <span class="scb-pop" style="display:block">
                    <svg viewBox="0 0 44 68"><path d="M22 2 42 34 22 66 2 34Z" fill="#0B3B2E" stroke="#f6ece0" stroke-width="2.4"/><path d="M18 22l11 12-11 12" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>
                    <span class="scb-chip">RB</span>
                  </span>
                </button>

                <!-- Interactive 3D Magnifying Glass + Hidden Ink Lens -->
                <div class="scb-it scb-mag" id="scb-mag" data-z="44" data-w="${MAG_W}" data-h="${MAG_H}" style="width:${MAG_W}px;height:${MAG_H}px">
                  <div class="scb-pop" style="position:relative;width:${MAG_W}px;height:${MAG_H}px">
                    <div class="scb-lens" id="scb-lens"><i id="scb-lensInk"></i></div>
                    ${magnifierSvg()}
                  </div>
                </div>

                <!-- Closed Book 3D Thickness Block & Leather Cover (Intro Animation) -->
                <div class="scb-cblock" id="scb-cblock" aria-hidden="true"><i class="r"></i><i class="b"></i><i class="t"></i><i class="l"></i></div>
                <div class="scb-cover" id="scb-cover">
                  <i class="rim r"></i><i class="rim b"></i><i class="rim t"></i>
                  <div class="scb-cface front"><span>${escHtml(u.casebookTitle)}</span></div>
                  <div class="scb-cface back" id="scb-coverBack"></div>
                </div>
              </div>
            </div>
          </div>

          <div class="scb-who" dir="${isAr ? 'rtl' : 'ltr'}">
            <div class="scb-emblem" aria-hidden="true">
              <div class="scb-emblem-char" id="scb-emblem-char">${escHtml(loc(first, 'known_as').charAt(0))}</div>
              <div class="scb-emblem-id" id="scb-emblem-id">${escHtml(first.scholar_id)}</div>
            </div>
            <div class="scb-copy" id="scb-copy" aria-live="polite"></div>
          </div>

          <nav class="scb-controls" aria-label="Casebook navigation" dir="ltr">
            <button class="scb-ctl" id="scb-nextBtn" type="button">
              <svg class="ic" width="38" height="38" viewBox="0 0 42 42" aria-hidden="true"><path d="M15 3h12v12h12v12H27v12H15V27H3V15h12z" fill="#e8dfd1" stroke="#b8924a" stroke-width="1.6"/><path d="M21 8l3 4h-6zM21 34l3-4h-6zM8 21l4-3v6zM34 21l-4-3v6z" fill="#0B3B2E"/></svg>
              <span><small>${escHtml(u.casebookNextSub)}</small><b>${escHtml(u.casebookNext)}</b></span>
            </button>
            <span class="scb-sep" aria-hidden="true"></span>
            <button class="scb-ctl" id="scb-backBtn" type="button">
              <svg class="ic" width="38" height="38" viewBox="0 0 42 42" aria-hidden="true"><circle cx="21" cy="21" r="18" fill="none" stroke="#c9302c" stroke-width="3"/><text x="21" y="27.5" text-anchor="middle" font-family="Georgia, serif" font-weight="900" font-size="19" fill="#c9302c">B</text></svg>
              <span><small>${escHtml(u.casebookPrevSub)}</small><b>${escHtml(u.casebookPrev)}</b></span>
            </button>
          </nav>
        </div>
      </section>
    `;
  }

  function showPages(li, ri) {
    const pgL = $('#scb-pgL');
    const pgR = $('#scb-pgR');
    if (pgL && BASE_URLS[li]) pgL.style.backgroundImage = `url("${BASE_URLS[li]}")`;
    if (pgR && BASE_URLS[ri]) pgR.style.backgroundImage = `url("${BASE_URLS[ri]}")`;
  }

  function setInk(i) {
    const lensInk = $('#scb-lensInk');
    if (lensInk && INK_URLS[i]) lensInk.style.backgroundImage = `url("${INK_URLS[i]}")`;
  }

  function setCopy(i, animate) {
    const copyEl = $('#scb-copy');
    const s = SCH_LIST[i];
    if (!copyEl || !s) return;
    const u = t().sch;
    const emChar = $('#scb-emblem-char');
    const emId = $('#scb-emblem-id');
    if (emChar) emChar.textContent = loc(s, 'known_as').charAt(0);
    if (emId) emId.textContent = s.scholar_id;

    const html = `
      <p><b>${escHtml(loc(s, 'known_as'))}</b> (${escHtml(loc(s, 'death'))} · ${escHtml(loc(s, 'region'))}) — ${escHtml(loc(s, 'bio_short'))}</p>
      <p class="scb-copy-hint">${escHtml(u.casebookHint)}</p>
    `;

    if (!animate || RM() || !copyEl.animate) {
      copyEl.innerHTML = html;
      return;
    }
    copyEl.animate(
      [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-8px)', filter: 'blur(4px)' }],
      { duration: 220, easing: 'ease-in', fill: 'forwards' }
    ).onfinish = () => {
      copyEl.innerHTML = html;
      [...copyEl.children].forEach((p, k) =>
        p.animate(
          [{ opacity: 0, transform: 'translateY(12px)', filter: 'blur(5px)' }, { opacity: 1, transform: 'none', filter: 'blur(0)' }],
          { duration: 550, delay: k * 90, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'backwards' }
        )
      );
      copyEl.getAnimations().forEach(a => a.cancel());
    };
  }

  function setBannerAndNote(i) {
    const s = SCH_LIST[i];
    if (!s) return;
    const isAr = state.lang === 'ar';
    const num = String(i + 1).padStart(2, '0');
    const label = isAr ? `— ترجمة ${num} —` : `— Folio ${num} —`;
    const bannerText = $('#scb-bannerText');
    const noteTitle = $('#scb-note-title');
    const noteBody = $('#scb-note-body');

    if (bannerText) {
      if (RM()) {
        bannerText.textContent = label;
      } else {
        bannerText.style.opacity = 0;
        bannerText.style.filter = 'blur(6px)';
        setTimeout(() => {
          bannerText.textContent = label;
          bannerText.style.opacity = 1;
          bannerText.style.filter = 'none';
        }, 300);
      }
    }
    if (noteTitle) noteTitle.textContent = loc(s, 'specialty');
    if (noteBody) noteBody.textContent = loc(s, 'school');
  }

  function caseEl(i) {
    const cases = $('#scb-cases');
    return cases ? cases.children[i] : null;
  }

  function updateTabs() {
    const lb = $('#scb-lb');
    const rb = $('#scb-rb');
    if (lb) lb.disabled = cur === 0;
    if (rb) rb.disabled = cur >= SCH_LIST.length - 1;
    // Highlight active card in the 3D listing below
    document.querySelectorAll('[data-casebook-idx]').forEach(el => {
      const active = Number(el.dataset.casebookIdx) === cur;
      el.classList.toggle('is-casebook-active', active);
    });
  }

  function itemsOut(g) {
    if (!g) return Promise.resolve();
    const its = [...g.querySelectorAll('.scb-it .scb-pop')].reverse();
    const anims = its.map((p, k) =>
      p.animate(
        [{ transform: 'none', opacity: 1 }, { transform: 'translateZ(90px) translateY(-30px) rotate(-4deg)', opacity: 0 }],
        { duration: 280, delay: k * 20, easing: 'cubic-bezier(.5,0,.8,.4)', fill: 'forwards' }
      )
    );
    return Promise.all(anims.map(a => a.finished));
  }

  function itemsIn(g, delay) {
    if (!g) return;
    g.classList.add('on');
    const its = [...g.querySelectorAll('.scb-it .scb-pop')];
    its.forEach((p, k) => {
      const cut = p.parentNode.classList.contains('scb-cut');
      p.getAnimations().forEach(a => a.cancel());
      p.animate(
        cut
          ? [
              { transform: 'translateZ(120px) rotateX(0deg) scale(1.1)', opacity: 0 },
              { transform: 'translateZ(0) rotateX(-46deg) scale(1)', opacity: 1, offset: 0.6 },
              { transform: 'rotateX(-38deg)', opacity: 1 }
            ]
          : [
              { transform: 'translateZ(150px) translateY(-24px) rotate(5deg) scale(1.06)', opacity: 0 },
              { transform: 'translateZ(-4px) scale(.99)', opacity: 1, offset: 0.72 },
              { transform: 'none', opacity: 1 }
            ],
        { duration: cut ? 850 : 600, delay: delay + k * 90, easing: 'cubic-bezier(.2,.7,.25,1)', fill: 'both' }
      );
    });
  }

  function standCuts() {
    document.querySelectorAll('#scb-book .scb-cut .scb-pop').forEach(p => {
      if (!p.getAnimations().length) p.style.transform = 'rotateX(-38deg)';
    });
  }

  async function goToIndex(nx) {
    if (busy || nx === cur || nx < 0 || nx >= SCH_LIST.length) return false;
    const leaf = $('#scb-leaf');
    const pgL = $('#scb-pgL');
    const pgR = $('#scb-pgR');
    if (!leaf || !pgL || !pgR) return false;

    const dir = nx > cur ? 1 : -1;
    busy = true;
    const from = cur;
    cur = nx;
    updateTabs();
    setCopy(nx, true);
    setBannerAndNote(nx);

    if (RM() || !leaf.animate) {
      caseEl(from)?.classList.remove('on');
      caseEl(nx)?.classList.add('on');
      showPages(nx, nx);
      setInk(nx);
      busy = false;
      return true;
    }

    await Promise.race([itemsOut(caseEl(from)), new Promise(r => setTimeout(r, 240))]);
    const fromEl = caseEl(from);
    setTimeout(() => {
      if (!fromEl) return;
      fromEl.classList.remove('on');
      fromEl.querySelectorAll('.scb-pop').forEach(p => p.getAnimations().forEach(a => a.cancel()));
    }, 380);

    const lf = leaf.querySelector('.front');
    const lb = leaf.querySelector('.back');
    if (dir > 0) {
      lf.style.backgroundImage = `url("${BASE_URLS[from]}")`;
      lb.style.backgroundImage = `url("${BASE_URLS[nx]}")`;
      showPages(from, nx);
    } else {
      lf.style.backgroundImage = `url("${BASE_URLS[nx]}")`;
      lb.style.backgroundImage = `url("${BASE_URLS[from]}")`;
      showPages(nx, from);
    }

    leaf.style.visibility = 'visible';
    const a0 = dir > 0 ? 0 : -180;
    const a1 = dir > 0 ? -180 : 0;
    const turn = leaf.animate(
      [
        { transform: `translateZ(1px) rotateY(${a0}deg)` },
        { transform: `translateZ(30px) rotateY(${(a0 + a1) / 2}deg)` },
        { transform: `translateZ(1px) rotateY(${a1}deg)` }
      ],
      { duration: 880, easing: 'cubic-bezier(.55,.05,.35,1)' }
    );
    const shade = (el, lo) =>
      el.animate([{ filter: 'brightness(1)' }, { filter: `brightness(${lo})` }, { filter: 'brightness(1)' }], {
        duration: 880,
        easing: 'cubic-bezier(.55,.05,.35,1)'
      });
    shade(dir > 0 ? pgR : pgL, 0.65);
    shade(lf, 0.82);
    shade(lb, 0.82);
    setTimeout(() => setInk(nx), 430);
    await turn.finished;
    showPages(nx, nx);
    leaf.style.visibility = 'hidden';
    itemsIn(caseEl(nx), 0);
    setTimeout(() => {
      busy = false;
    }, 420);
    return true;
  }

  function step(dir) {
    const nx = cur + dir;
    if (nx < 0 || nx >= SCH_LIST.length) return;
    const wait = lastStep + 950 - performance.now();
    if (wait > 0 || busy) {
      pending = dir;
      clearTimeout(pendTimer);
      pendTimer = setTimeout(() => {
        const d = pending;
        pending = 0;
        if (d) step(d);
      }, Math.max(wait, 120));
      return;
    }
    lastStep = performance.now();
    goToIndex(nx);
  }

  function jumpToScholar(scholarId) {
    const idx = SCH_LIST.findIndex(s => s.scholar_id === scholarId);
    if (idx < 0) return;
    const room = $('#scb-room');
    if (room) {
      room.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    if (idx !== cur) {
      lastStep = performance.now();
      goToIndex(idx);
    }
  }

  function fit() {
    const room = $('#scb-room');
    const frame = $('#scb-frame');
    const wrap = $('#scb-stagewrap');
    const stage = $('#scb-stage');
    if (!room || !frame || !wrap || !stage) return;

    const rw = room.clientWidth || window.innerWidth;
    stacked = window.matchMedia('(max-width: 960px)').matches;
    if (!stacked) {
      const u = Math.min(1, rw / 1400);
      frame.style.setProperty('--u', u.toFixed(4));
      room.style.height = `${Math.round(790 * u)}px`;
    } else {
      frame.style.setProperty('--u', '1');
      room.style.height = 'auto';
      const w = wrap.clientWidth || Math.max(300, rw - 24);
      const k = Math.min(1, w / 1020);
      stage.style.setProperty('--k', k.toFixed(4));
      wrap.style.height = `${Math.round(690 * k)}px`;
    }
  }

  function stageXY(e) {
    const stage = $('#scb-stage');
    if (!stage) return [0, 0];
    const rc = stage.getBoundingClientRect();
    const k = rc.width / 1020;
    return [(e.clientX - rc.left) / k, (e.clientY - rc.top) / k];
  }

  function aimMag() {
    if (!magOn || !ptr) return;
    const [X, Y] = stageXY({ clientX: ptr.x, clientY: ptr.y });
    const [u, v] = unproject(X, Y, MAG_Z);
    const now = performance.now();
    if (u > 8 && u < W - 8 && v > 8 && v < H - 8) {
      m.tu = u;
      m.tv = v;
      m.tr = -23 + ((u - 450) / 450) * 10;
      lastInside = now;
      inside = true;
    } else if (inside) {
      inside = false;
      leftAt = now;
    }
  }

  function placeMag() {
    const mag = $('#scb-mag');
    const lens = $('#scb-lens');
    const lensInk = $('#scb-lensInk');
    if (!mag || !lens || !lensInk) return;
    mag.style.left = `${m.u - RING[0]}px`;
    mag.style.top = `${m.v - RING[1]}px`;
    mag.style.transform = `translateZ(${MAG_Z}px) rotate(${m.r}deg)`;
    lens.style.transform = `rotate(${-m.r}deg)`;
    lensInk.style.transform = `translate(${LENS_R - m.u * ZOOM}px, ${LENS_R - m.v * ZOOM}px)`;
  }

  function spring(o, k, tKey, v, s, d, dt) {
    const f = (o[tKey] - o[k]) * s - o[v] * d;
    o[v] += f * dt;
    o[k] += o[v] * dt;
  }

  function finishIntro() {
    const room = $('#scb-room');
    const cover = $('#scb-cover');
    const cblock = $('#scb-cblock');
    const pgR = $('#scb-pgR');
    if (!room) return;
    room.classList.remove('scb-intro');
    if (cover) cover.style.display = 'none';
    if (cblock) cblock.style.display = 'none';
    if (pgR) pgR.style.transform = '';
    document.querySelectorAll('#scb-book .scb-edge, #scb-book .scb-shadow').forEach(el => {
      el.style.clipPath = '';
    });
    magOn = true;
    standCuts();
  }

  function runIntro() {
    const room = $('#scb-room');
    const book = $('#scb-book');
    const cover = $('#scb-cover');
    const cblock = $('#scb-cblock');
    const pgL = $('#scb-pgL');
    const pgR = $('#scb-pgR');
    const mag = $('#scb-mag');
    if (!room || !book || !cover || !cblock || !pgL || !pgR || !mag) return;

    if (RM() || !Element.prototype.animate) {
      caseEl(0)?.querySelectorAll('.scb-pop').forEach(p => {
        p.style.opacity = 1;
      });
      finishIntro();
      return;
    }

    const E = 'cubic-bezier(.2,.7,.2,1)';
    const leftHalf = [pgL, $('#scb-note'), $('#scb-binderL'), $('#scb-banner'), $('#scb-lb')].filter(Boolean);
    const under = [...document.querySelectorAll('#scb-book .scb-edge, #scb-book .scb-shadow')];

    const reveal = () => {
      if (!document.body.contains(cover) || cover.style.display === 'none') {
        under.forEach(el => (el.style.clipPath = ''));
        return;
      }
      const dm = new DOMMatrix(getComputedStyle(cover).transform);
      const c = dm.m11;
      const x = c > -0.9 ? 450 : 450 * (1 - Math.min(1, (-c - 0.9) / 0.1));
      under.forEach(el => {
        el.style.clipPath = `inset(-60px -60px -60px ${Math.max(-60, x - el.offsetLeft)}px)`;
      });
      requestAnimationFrame(reveal);
    };
    requestAnimationFrame(reveal);

    leftHalf.forEach(el => (el.style.visibility = 'hidden'));
    [$('#scb-note'), $('#scb-binderL'), $('#scb-banner'), $('#scb-rb'), $('#scb-lb')]
      .filter(Boolean)
      .forEach(el => {
        const pop = el.querySelector('.scb-pop');
        if (pop) pop.style.opacity = 0;
      });
    caseEl(0)?.querySelectorAll('.scb-pop').forEach(p => (p.style.opacity = 0));
    const magPop = mag.querySelector('.scb-pop');
    if (magPop) magPop.style.opacity = 0;

    const IN = { duration: 850, delay: 120, easing: 'cubic-bezier(.16,.8,.24,1)', fill: 'backwards' };
    const bookIn = book.animate([{ translate: '140px 90px', scale: 0.88 }, { translate: '0 0', scale: 1 }], IN);
    const stageIn = $('#scb-stage').animate([{ opacity: 0 }, { opacity: 1, offset: 0.55 }, { opacity: 1 }], IN);
    bookIn.finished.then(() => {
      bookIn.cancel();
      stageIn.cancel();
    });

    const SET = { duration: 900, delay: 750, easing: 'cubic-bezier(.6,.05,.3,1)', fill: 'both' };
    pgR.animate([{ transform: 'translateZ(28px)' }, { transform: 'translateZ(0)' }], SET);
    const k = 9 / 37;
    cblock.querySelector('.r')?.animate(
      [{ transform: 'translateZ(-9px) rotateY(-90deg) scaleX(1)' }, { transform: `translateZ(-9px) rotateY(-90deg) scaleX(${k})` }],
      SET
    );
    cblock.querySelector('.b')?.animate(
      [{ transform: 'translateZ(-9px) rotateX(90deg) scaleY(1)' }, { transform: `translateZ(-9px) rotateX(90deg) scaleY(${k})` }],
      SET
    );
    cblock.querySelector('.t')?.animate(
      [{ transform: 'translateZ(-9px) rotateX(-90deg) scaleY(1)' }, { transform: `translateZ(-9px) rotateX(-90deg) scaleY(${k})` }],
      SET
    );
    cblock.querySelector('.l')?.animate(
      [{ transform: 'translateZ(-9px) rotateY(90deg) scaleX(1)' }, { transform: `translateZ(-9px) rotateY(90deg) scaleX(${k})` }],
      SET
    );

    const open = cover.animate(
      [
        { transform: 'translateZ(29px) rotateY(0deg)' },
        { transform: 'translateZ(36px) rotateY(-95deg)', offset: 0.5 },
        { transform: 'translateZ(2px) rotateY(-180deg)' }
      ],
      { duration: 900, delay: 750, easing: 'cubic-bezier(.6,.05,.3,1)', fill: 'both' }
    );

    open.finished.then(() => {
      if (!document.body.contains(cover)) return;
      leftHalf.forEach(el => (el.style.visibility = ''));
      cover.style.display = 'none';
      cblock.style.display = 'none';
      const persist = [$('#scb-note'), $('#scb-binderL'), $('#scb-banner'), $('#scb-lb'), $('#scb-rb'), mag].filter(Boolean);
      persist.forEach((el, kIdx) => {
        const p = el.querySelector('.scb-pop');
        if (!p) return;
        p.style.opacity = '';
        p.animate(
          [
            { transform: 'translateZ(150px) translateY(-24px) rotate(5deg) scale(1.06)', opacity: 0 },
            { transform: 'translateZ(-4px) scale(.99)', opacity: 1, offset: 0.72 },
            { transform: 'none', opacity: 1 }
          ],
          { duration: 580, delay: kIdx * 75, easing: E, fill: 'backwards' }
        );
      });
      caseEl(0)?.querySelectorAll('.scb-pop').forEach(p => (p.style.opacity = ''));
      itemsIn(caseEl(0), 220);
      setTimeout(() => {
        magOn = true;
        standCuts();
      }, 750);
    });

    introTimer = setTimeout(finishIntro, 4200);
  }

  function mount(list) {
    destroy();
    if (!list || !list.length) return;
    SCH_LIST = list;
    cur = 0;
    busy = false;
    magOn = false;
    inside = false;
    ptr = null;
    tilt = { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0 };

    BASE_URLS = SCH_LIST.map((s, idx) => buildBaseSpreadSvgUrl(s, idx));
    INK_URLS = SCH_LIST.map(s => buildHiddenInkSvgUrl(s));

    const room = $('#scb-room');
    const mag = $('#scb-mag');
    const lens = $('#scb-lens');
    const lensInk = $('#scb-lensInk');
    const coverBack = $('#scb-coverBack');
    if (!room || !lens || !lensInk) return;

    if (mag) {
      mag.style.width = `${MAG_W}px`;
      mag.style.height = `${MAG_H}px`;
      mag.style.transformOrigin = `${RING[0]}px ${RING[1]}px`;
    }
    lens.style.cssText = `left:${RING[0] - LENS_R}px;top:${RING[1] - LENS_R}px;width:${LENS_R * 2}px;height:${LENS_R * 2}px`;
    lensInk.style.width = `${W * ZOOM}px`;
    lensInk.style.height = `${H * ZOOM}px`;
    lensInk.style.backgroundSize = '100% 100%';

    if (coverBack && BASE_URLS[0]) coverBack.style.backgroundImage = `url("${BASE_URLS[0]}")`;
    showPages(0, 0);
    setInk(0);
    setCopy(0, false);
    caseEl(0)?.classList.add('on');
    updateTabs();

    fit();
    setPose();
    placeItems();

    const [ru, rv] = unproject(835 - 400, 335 - 60, MAG_Z);
    MAG_REST.u = m.u = m.tu = ru;
    MAG_REST.v = m.v = m.tv = rv;
    placeMag();

    const bind = (target, ev, fn, opts) => {
      if (!target) return;
      target.addEventListener(ev, fn, opts);
      cleanupFns.push(() => target.removeEventListener(ev, fn, opts));
    };

    bind(window, 'resize', fit);
    bind(room, 'scroll', () => {
      room.scrollLeft = 0;
      room.scrollTop = 0;
    });
    bind($('#scb-rb'), 'click', () => step(1));
    bind($('#scb-lb'), 'click', () => step(-1));
    bind($('#scb-nextBtn'), 'click', () => step(cur === SCH_LIST.length - 1 ? -1 : 1));
    bind($('#scb-backBtn'), 'click', () => step(-1));

    // Clicking scholar cards or manuscript polaroids inside the 3D book
    const bookEl = $('#scb-book');
    bind(bookEl, 'click', e => {
      const msBtn = e.target.closest('[data-open-ms]');
      if (msBtn) {
        navigate('manuscript-detail', msBtn.dataset.openMs);
        return;
      }
      const schBtn = e.target.closest('[data-open-sch]');
      if (schBtn) {
        navigate('scholar-detail', schBtn.dataset.openSch);
      }
    });

    bind(window, 'keydown', e => {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowRight' || e.key === 'PageDown') step(1);
      else if (e.key === 'ArrowLeft' || e.key === 'PageUp') step(-1);
    });

    const onPointer = e => {
      ptr = { x: e.clientX, y: e.clientY };
      aimMag();
    };
    bind(room, 'pointermove', onPointer, { passive: true });
    bind(room, 'pointerdown', onPointer, { passive: true });
    bind(room, 'pointerleave', () => {
      ptr = null;
      if (inside) {
        inside = false;
        leftAt = performance.now();
      }
    });

    bind(room, 'pointerdown', e => {
      if (e.pointerType !== 'mouse') {
        sw = { x: e.clientX, y: e.clientY, onBook: performance.now() - lastInside < 30 };
      }
    });
    bind(window, 'pointerup', e => {
      if (!sw) return;
      const dx = e.clientX - sw.x;
      const dy = e.clientY - sw.y;
      if (!sw.onBook && Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        step(dx < 0 ? 1 : -1);
      }
      sw = null;
    });

    let lastT = performance.now();
    function frame(now) {
      if (!$('#scb-book')) {
        rafId = null;
        return;
      }
      const dt = Math.min(0.05, (now - lastT) / 1000);
      lastT = now;

      if (!RM()) {
        if (ptr && !stacked) {
          const rc = room.getBoundingClientRect();
          const ny = (ptr.y - rc.top) / Math.max(1, rc.height);
          const nx = (ptr.x - rc.left) / Math.max(1, rc.width);
          tilt.tx = -(ny - 0.5) * 9;
          tilt.ty = (nx - 0.5) * 11;
        } else {
          tilt.tx = 0;
          tilt.ty = 0;
        }
        spring(tilt, 'x', 'tx', 'vx', 40, 11, dt);
        spring(tilt, 'y', 'ty', 'vy', 40, 11, dt);
        setPose();
        if (inside) aimMag();
        if (!inside && now - leftAt > 700) {
          m.tu = MAG_REST.u;
          m.tv = MAG_REST.v;
          m.tr = MAG_REST.r;
        }
        spring(m, 'u', 'tu', 'vu', 120, 20, dt);
        spring(m, 'v', 'tv', 'vv', 120, 20, dt);
        spring(m, 'r', 'tr', 'vr', 80, 16, dt);
      } else {
        setPose();
      }
      placeMag();
      rafId = requestAnimationFrame(frame);
    }

    rafId = requestAnimationFrame(frame);
    requestAnimationFrame(runIntro);
  }

  function destroy() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    clearTimeout(pendTimer);
    clearTimeout(introTimer);
    cleanupFns.forEach(fn => {
      try {
        fn();
      } catch (_) {}
    });
    cleanupFns = [];
    busy = false;
    pending = 0;
    sw = null;
    ptr = null;
    inside = false;
    magOn = false;
  }

  return {
    getMarkup,
    mount,
    destroy,
    jumpToScholar
  };
})();
