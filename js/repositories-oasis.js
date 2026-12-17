// =========================================================================
// REPOSITORIES OASIS LANTERN & PARALLAX STAGE (FROM OASIS-RETREAT.HTML)
// =========================================================================
const RepositoriesOasis = (() => {
  let rafId = null;
  let globalBound = false;
  let selectedRepoId = null;

  // Oasis-Retreat motion constants
  const TAU = 0.13;       // magnetic lantern follow time constant (s)
  const TAU_P = 0.18;     // parallax layer ease time constant (s)
  const pos = { x: 0.5, y: 0.5 };     // normalized 0..1 inside stage
  const target = { x: 0.5, y: 0.5 };
  let clientX = -200, clientY = -200;
  let par = 0;
  let last = performance.now();

  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
  const $ = id => document.getElementById(id);

  // Representative manuscript photo per repository
  const REPO_PHOTO_MAP = {
    'REP-001': 'assets/manuscripts/ms_hujjat_cover.jpg',
    'REP-002': 'assets/manuscripts/ms_fawz_cover.jpg',
    'REP-003': 'assets/manuscripts/ms_alamgiri_cover.jpg',
    'REP-004': 'assets/manuscripts/ms_akhbar_cover.jpg',
    'REP-005': 'assets/manuscripts/ms_fawaid_cover.jpg',
    'REP-006': 'assets/manuscripts/ms_kanz_cover.jpg'
  };

  function getRepoPhoto(repoId) {
    if (REPO_PHOTO_MAP[repoId]) return REPO_PHOTO_MAP[repoId];
    const m = MANUSCRIPTS.find(x => x.repository_id === repoId);
    return (m && m.cover_img) ? m.cover_img : 'assets/manuscripts/ms_hujjat_cover.jpg';
  }

  function buildSkyLayerSvg(isLit) {
    const bg1 = isLit ? '#FFFDF7' : '#ECE4D2';
    const bg2 = isLit ? '#F6E8C8' : '#E2D7C0';
    const starColor = isLit ? '#B8924A' : '#A99C82';
    const gridColor = isLit ? 'rgba(184,146,74,0.42)' : 'rgba(11,59,46,0.12)';
    const glow = isLit ? 'rgba(209,175,104,0.45)' : 'rgba(184,146,74,0.08)';
    return `
      <svg viewBox="0 0 1600 800" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:100%;display:block;">
        <defs>
          <radialGradient id="skyGlow_${isLit ? 'L' : 'D'}" cx="50%" cy="42%" r="58%">
            <stop offset="0%" stop-color="${bg1}"/>
            <stop offset="100%" stop-color="${bg2}"/>
          </radialGradient>
          <radialGradient id="lanternBloom_${isLit ? 'L' : 'D'}" cx="50%" cy="48%" r="40%">
            <stop offset="0%" stop-color="${glow}"/>
            <stop offset="100%" stop-color="transparent"/>
          </radialGradient>
          <pattern id="islamicStar_${isLit ? 'L' : 'D'}" width="80" height="80" patternUnits="userSpaceOnUse">
            <path d="M40 0 L50 30 L80 40 L50 50 L40 80 L30 50 L0 40 L30 30 Z" fill="none" stroke="${gridColor}" stroke-width="1"/>
            <circle cx="40" cy="40" r="14" fill="none" stroke="${gridColor}" stroke-width="0.8"/>
          </pattern>
        </defs>
        <rect width="1600" height="800" fill="url(#skyGlow_${isLit ? 'L' : 'D'})"/>
        <rect width="1600" height="800" fill="url(#islamicStar_${isLit ? 'L' : 'D'})"/>
        <rect width="1600" height="800" fill="url(#lanternBloom_${isLit ? 'L' : 'D'})"/>
        <g fill="${starColor}" opacity="${isLit ? '0.65' : '0.25'}">
          <circle cx="210" cy="110" r="2.2"/><circle cx="380" cy="80" r="1.5"/><circle cx="520" cy="145" r="2"/>
          <circle cx="690" cy="70" r="1.8"/><circle cx="910" cy="95" r="2.4"/><circle cx="1080" cy="65" r="1.6"/>
          <circle cx="1240" cy="130" r="2.1"/><circle cx="1390" cy="90" r="1.8"/><circle cx="310" cy="210" r="1.4"/>
          <circle cx="1290" cy="220" r="1.6"/>
        </g>
      </svg>
    `;
  }

  function buildArcadeSvg(isLit) {
    const stone = isLit ? '#E9DEC5' : '#DFD5BF';
    const stoneMid = isLit ? '#FBF6EA' : '#EDE4D1';
    const trim = isLit ? '#B8924A' : '#B8AC93';
    const lamp = isLit ? '#FFE28A' : '#C9BC9E';
    const emeraldAccent = isLit ? '#0B3B2E' : '#5E6B63';
    return `
      <svg viewBox="0 0 1600 800" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="archStone_${isLit ? 'L' : 'D'}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="${stoneMid}"/>
            <stop offset="100%" stop-color="${stone}"/>
          </linearGradient>
        </defs>
        <!-- Outer Mughal Triple Cusped Arch Silhouette (transparent center openings) -->
        <path fill="url(#archStone_${isLit ? 'L' : 'D'})" fill-rule="evenodd" d="
          M0,0 H1600 V800 H0 Z
          M530,740 V390 Q530,220 800,150 Q1070,220 1070,390 V740 Z
          M130,740 V420 Q130,290 300,240 Q470,290 470,420 V740 Z
          M1130,740 V420 Q1130,290 1300,240 Q1470,290 1470,420 V740 Z
        "/>
        <!-- Gilded & Emerald Arch Borders -->
        <path d="M530,740 V390 Q530,220 800,150 Q1070,220 1070,390 V740" fill="none" stroke="${trim}" stroke-width="3.5"/>
        <path d="M518,740 V386 Q518,205 800,132 Q1082,205 1082,386 V740" fill="none" stroke="${emeraldAccent}" stroke-width="1.5" opacity="0.55"/>
        <path d="M130,740 V420 Q130,290 300,240 Q470,290 470,420 V740" fill="none" stroke="${trim}" stroke-width="2.2" opacity="0.8"/>
        <path d="M1130,740 V420 Q1130,290 1300,240 Q1470,290 1470,420 V740" fill="none" stroke="${trim}" stroke-width="2.2" opacity="0.8"/>
        <!-- Hanging Qandil Lanterns -->
        <g stroke="${trim}" stroke-width="1.6">
          <line x1="300" y1="240" x2="300" y2="330"/>
          <circle cx="300" cy="342" r="10" fill="${lamp}"/>
          <line x1="1300" y1="240" x2="1300" y2="330"/>
          <circle cx="1300" cy="342" r="10" fill="${lamp}"/>
          <line x1="800" y1="150" x2="800" y2="218"/>
          <polygon points="800,218 812,238 800,256 788,238" fill="${lamp}"/>
        </g>
        <!-- Carved Frieze Line -->
        <line x1="60" y1="88" x2="1540" y2="88" stroke="${trim}" stroke-width="1.2" opacity="0.6"/>
      </svg>
    `;
  }

  function buildStackMarkup(isLit, activeRepo) {
    const focalImg = getRepoPhoto(activeRepo.repository_id);
    return `
      <div class="repo-L sky" data-k="-0.28">
        ${buildSkyLayerSvg(isLit)}
      </div>
      <div class="repo-L focal" data-k="0.079">
        <img src="${escHtml(focalImg)}" alt="" class="repo-focal-img" />
      </div>
      <div class="repo-L arcade" data-k="0.175">
        ${buildArcadeSvg(isLit)}
      </div>
    `;
  }

  function getMarkup() {
    const u = t().rep;
    const isAr = state.lang === 'ar';
    if (!selectedRepoId || !REPOSITORIES.some(r => r.repository_id === selectedRepoId)) {
      selectedRepoId = REPOSITORIES[0]?.repository_id || 'REP-001';
    }
    const activeRepo = REPOSITORIES.find(r => r.repository_id === selectedRepoId) || REPOSITORIES[0];
    const activeCount = MANUSCRIPTS.filter(m => m.repository_id === activeRepo.repository_id).length;

    return `
      <div class="repo-oasis-page fade-in" id="repo-oasis-page">
        <!-- Oasis-Retreat Dual-Stack Lantern & Parallax Stage -->
        <section class="repo-stage" id="repo-stage" aria-label="${escHtml(u.pageTitle)}">
          <div class="repo-frame" id="repo-frame">
            <div class="repo-stack" id="repo-dark">
              ${buildStackMarkup(false, activeRepo)}
            </div>
            <div class="repo-stack repo-lit" id="repo-lit">
              ${buildStackMarkup(true, activeRepo)}
            </div>
          </div>

          <!-- Top Carved Frieze Selector (Oasis Nav Adaptation) -->
          <nav class="repo-frieze-nav" id="repo-frieze-nav" aria-label="Repositories Selector">
            ${REPOSITORIES.map(r => `
              <button
                type="button"
                class="repo-frieze-btn ${r.repository_id === activeRepo.repository_id ? 'active' : ''}"
                data-repo-id="${escHtml(r.repository_id)}"
              >
                ${escHtml(loc(r, 'name').split('،')[0].split(',')[0])}
              </button>
            `).join('')}
          </nav>

          <!-- Center Stage Spotlight Copy -->
          <div class="repo-hero-overlay">
            <div class="repo-hero-badge">
              <i data-lucide="sun" class="w-3.5 h-3.5 text-antiqueGold"></i>
              <span>${isAr ? 'حرّك القبس الذهبي لإضاءة الخزائن والمخطوطات' : 'Move the golden lantern to illuminate the archives'}</span>
            </div>
            <h1 class="font-heading text-3xl sm:text-5xl font-bold text-emeraldDeep mb-2">
              ${escHtml(u.pageTitle)}
            </h1>
            <p class="text-xs sm:text-sm text-slateMuted max-w-2xl mx-auto leading-relaxed">
              ${escHtml(u.pageDesc)}
            </p>
            <div id="repo-spotlight-pill" class="mt-4 inline-flex flex-wrap items-center justify-center gap-2 px-4 py-1.5 rounded-full bg-parchment border border-antiqueGold/45 text-xs text-emeraldDeep">
              <strong class="text-emeraldDeep">${escHtml(loc(activeRepo, 'name'))}</strong>
              <span class="text-antiqueGold">•</span>
              <span class="text-slateMuted">${escHtml(loc(activeRepo, 'city'))}</span>
              <span class="text-antiqueGold">•</span>
              <span class="font-semibold text-emeraldForest">${activeCount} ${escHtml(u.catalogedHere)}</span>
            </div>
          </div>

          <div class="repo-mono" aria-hidden="true">${isAr ? 'خزائن الهند' : 'Khaza’in'}</div>
        </section>

        <!-- Lantern-Illuminated Repositories Listing Grid -->
        <section class="repo-grid-section" id="repo-grid-section">
          <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            ${REPOSITORIES.map(r => {
              const linkedMs = MANUSCRIPTS.filter(m => m.repository_id === r.repository_id);
              const bgImg = getRepoPhoto(r.repository_id);
              const isSel = r.repository_id === activeRepo.repository_id;
              return `
                <article class="repo-card motion-frame ${isSel ? 'selected' : ''}" data-reveal data-repo-card="${escHtml(r.repository_id)}">
                  <div class="repo-card-bg-dark">
                    <img src="${escHtml(bgImg)}" alt="" loading="lazy" />
                  </div>
                  <div class="repo-card-bg-lit">
                    <img src="${escHtml(bgImg)}" alt="" loading="lazy" />
                  </div>
                  <div class="repo-card-scrim"></div>

                  <div class="repo-card-inner">
                    <div class="space-y-3">
                      <div class="flex items-start justify-between gap-2">
                        <span class="font-mono text-[11px] font-bold px-2.5 py-1 rounded-lg bg-parchment text-emeraldDeep border border-borderSubtle">
                          ${escHtml(r.repository_id)}
                        </span>
                        <span class="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-emerald-50 text-emeraldDeep border border-emerald-200">
                          ${u.founded}: ${escHtml(state.lang === 'ar' ? r.founded : r.founded_en)}
                        </span>
                      </div>

                      <div>
                        <h2 class="font-heading text-2xl font-bold text-emeraldDeep leading-snug">
                          ${escHtml(loc(r, 'name'))}
                        </h2>
                        <div class="text-xs font-semibold text-antiqueGold flex items-center gap-1.5 mt-1.5">
                          <i data-lucide="map-pin" class="w-3.5 h-3.5"></i>
                          <span>${escHtml(loc(r, 'city'))}</span>
                        </div>
                      </div>

                      <p class="text-xs sm:text-sm text-slateMuted leading-relaxed">
                        ${escHtml(loc(r, 'holdings'))}
                      </p>

                      ${linkedMs.length ? `
                        <div class="flex items-center gap-2 pt-1">
                          <div class="flex -space-x-2 rtl:space-x-reverse">
                            ${linkedMs.slice(0, 3).map(m => `
                              <img src="${escHtml(m.cover_img || bgImg)}" alt="${escHtml(loc(m, 'title'))}" class="w-8 h-10 rounded object-cover border border-antiqueGold/60 shadow-sm" />
                            `).join('')}
                          </div>
                          <span class="text-[11px] text-emeraldDeep font-semibold">
                            ${linkedMs.length} ${u.catalogedHere}
                          </span>
                        </div>
                      ` : `
                        <div class="text-[11px] text-slateMuted">0 ${u.catalogedHere}</div>
                      `}
                    </div>

                    <div class="pt-4 border-t border-borderSubtle flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span class="font-mono text-[11px] text-slateMuted">${escHtml(r.website || '')}</span>
                      <button
                        type="button"
                        onclick="filterByRepository('${escHtml(r.repository_id)}')"
                        class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emeraldDeep hover:bg-emeraldForest text-white font-semibold transition shadow-sm"
                      >
                        <span>${u.filterRepoBtn}</span>
                        <i data-lucide="arrow-up-right" class="w-3.5 h-3.5 text-antiqueGoldLight"></i>
                      </button>
                    </div>
                  </div>
                </article>
              `;
            }).join('')}
          </div>
        </section>

        <div class="repo-orb" id="repo-orb"></div>
      </div>
    `;
  }

  function selectRepo(repoId) {
    selectedRepoId = repoId;
    const r = REPOSITORIES.find(x => x.repository_id === repoId);
    if (!r) return;
    const photo = getRepoPhoto(repoId);

    document.querySelectorAll('.repo-focal-img').forEach(img => {
      img.src = photo;
    });
    document.querySelectorAll('.repo-frieze-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.repoId === repoId);
    });
    document.querySelectorAll('.repo-card').forEach(card => {
      card.classList.toggle('selected', card.dataset.repoCard === repoId);
    });

    const pill = $('repo-spotlight-pill');
    if (pill) {
      const u = t().rep;
      const cnt = MANUSCRIPTS.filter(m => m.repository_id === repoId).length;
      pill.innerHTML = `
        <strong class="text-emeraldDeep">${escHtml(loc(r, 'name'))}</strong>
        <span class="text-antiqueGold">•</span>
        <span class="text-slateMuted">${escHtml(loc(r, 'city'))}</span>
        <span class="text-antiqueGold">•</span>
        <span class="font-semibold text-emeraldForest">${cnt} ${escHtml(u.catalogedHere)}</span>
      `;
    }
  }

  function updateStageRadius() {
    const stage = $('repo-stage');
    const lit = $('repo-lit');
    if (!stage || !lit) return;
    const rect = stage.getBoundingClientRect();
    const r = Math.min(340, Math.max(190, Math.min(rect.width, rect.height) * 0.45));
    lit.style.setProperty('--r', r + 'px');
  }

  function tick(now) {
    const stage = $('repo-stage');
    const lit = $('repo-lit');
    if (!stage || !lit) {
      rafId = null;
      return;
    }
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;

    // Frame-rate independent magnetic lantern easing (oasis-retreat TAU = 0.13s)
    const k = reduce?.matches ? 1 : 1 - Math.exp(-dt / TAU);
    pos.x += (target.x - pos.x) * k;
    pos.y += (target.y - pos.y) * k;

    const sRect = stage.getBoundingClientRect();
    const mxPx = pos.x * sRect.width;
    const myPx = pos.y * sRect.height;
    lit.style.setProperty('--mx', mxPx.toFixed(1) + 'px');
    lit.style.setProperty('--my', myPx.toFixed(1) + 'px');

    // Layer parallax (sky -0.28, focal +0.079, arcade +0.175) eased with TAU_P = 0.18s
    const kp = reduce?.matches ? 0 : 1 - Math.exp(-dt / TAU_P);
    const offsetUnits = (pos.x - 0.5) * 320;
    par += (offsetUnits - par) * kp;
    if (reduce?.matches) par = 0;

    stage.querySelectorAll('.repo-L').forEach(el => {
      const gain = parseFloat(el.dataset.k) || 0;
      const maxShift = sRect.width * 0.12;
      const tx = Math.max(-maxShift, Math.min(maxShift, gain * par));
      el.style.setProperty('--tx', tx.toFixed(2) + 'px');
    });

    // Cast the same magnetic lantern light onto every Repository Card in the listing
    if (clientX > -50 && clientY > -50) {
      document.querySelectorAll('.repo-card').forEach(card => {
        const cr = card.getBoundingClientRect();
        const litLayer = card.querySelector('.repo-card-bg-lit');
        if (litLayer) {
          litLayer.style.setProperty('--cmx', (clientX - cr.left).toFixed(1) + 'px');
          litLayer.style.setProperty('--cmy', (clientY - cr.top).toFixed(1) + 'px');
        }
      });
    }

    rafId = requestAnimationFrame(tick);
  }

  function onPointerMove(e) {
    const page = $('repo-oasis-page');
    const stage = $('repo-stage');
    if (!page || !stage) return;

    clientX = e.clientX;
    clientY = e.clientY;
    const rect = stage.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      target.x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      target.y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    }

    if (e.pointerType === 'mouse') {
      document.body.classList.add('repo-has-pointer');
      const orb = $('repo-orb');
      if (orb) orb.style.transform = `translate3d(${e.clientX}px,${e.clientY}px,0)`;
    }
  }

  function bindGlobals() {
    if (globalBound) return;
    globalBound = true;
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerMove, { passive: true });
    document.addEventListener('mouseleave', () => document.body.classList.remove('repo-has-pointer'));
    window.addEventListener('resize', updateStageRadius);
  }

  function mount() {
    destroy();
    const stage = $('repo-stage');
    if (!stage) return;

    pos.x = 0.5;
    pos.y = 0.52;
    target.x = 0.5;
    target.y = 0.52;
    par = 0;

    bindGlobals();
    updateStageRadius();

    document.querySelectorAll('.repo-frieze-btn').forEach(btn => {
      btn.addEventListener('mouseenter', () => selectRepo(btn.dataset.repoId));
      btn.addEventListener('click', () => {
        selectRepo(btn.dataset.repoId);
        const card = document.querySelector(`.repo-card[data-repo-card="${btn.dataset.repoId}"]`);
        card?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
    });

    document.querySelectorAll('.repo-card').forEach(card => {
      card.addEventListener('mouseenter', () => selectRepo(card.dataset.repoCard));
    });

    // Reveal stage cleanly once mounted
    requestAnimationFrame(() => stage.classList.add('ready'));
    last = performance.now();
    rafId = requestAnimationFrame(tick);
  }

  function destroy() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    document.body.classList.remove('repo-has-pointer');
  }

  return { getMarkup, mount, destroy };
})();
