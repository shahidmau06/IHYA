// =========================================================================
// 3. CENTRALIZED APPLICATION STATE
// =========================================================================
const state = {
  lang: 'ar', // 'ar' (RTL) | 'en' (LTR)
  view: 'home', // 'home' | 'folio-room' | 'about' | 'manuscripts' | 'manuscript-detail' | 'scholars' | 'scholar-detail' | 'repositories' | 'order'
  msViewMode: 'shelf', // 'shelf' | 'cards' | 'table'
  schViewMode: 'casebook', // 'casebook' | 'grid' | 'marquee'
  folioViewMode: 'split', // 'photo' | 'split' | 'text'
  activeMsId: null,
  activeScholarId: null,
  msFilters: {
    q: '',
    language: '',
    subject: '',
    author: '',
    hijriCentury: '',
    gregorianCentury: '',
    repository: '',
    access: ''
  },
  schFilters: {
    q: '',
    century: '',
    region: '',
    specialty: ''
  },
  folioIndex: 0,
  folioZoom: 100,
  orderSelectedMsId: 'MS-0001',
  orderTier: 'standard',
  orderForm: {
    customTitle: '',
    customAuthor: '',
    customRepo: '',
    name: '',
    email: '',
    phone: '',
    country: '',
    inst: '',
    payment: 'upi_india',
    notes: ''
  },
  orderSubmitted: null,
  requestModalMsId: null
};

// =========================================================================
// 4. UTILITY HELPERS
// =========================================================================
function t() {
  return UI[state.lang];
}

function loc(obj, baseKey) {
  if (!obj) return '';
  const primary = obj[`${baseKey}_${state.lang}`];
  const fallback = obj[`${baseKey}_${state.lang === 'ar' ? 'en' : 'ar'}`];
  return primary || fallback || '';
}

function escHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function ordinalEn(n) {
  const num = parseInt(n, 10);
  if (isNaN(num)) return n;
  const s = ['th', 'st', 'nd', 'rd'];
  const v = num % 100;
  return num + (s[(v - 20) % 10] || s[v] || s[0]);
}

function formatHijriCentury(c) {
  if (!c) return '';
  const n = parseInt(c, 10);
  if (isNaN(n)) return c;
  return state.lang === 'ar' ? `القرن ${n}هـ` : `${ordinalEn(n)} Cent. AH`;
}

function formatGregorianCentury(c) {
  if (!c) return '';
  const n = parseInt(c, 10);
  if (isNaN(n)) return c;
  return state.lang === 'ar' ? `القرن ${n}م` : `${ordinalEn(n)} Cent. CE`;
}

function buildRange(start, end) {
  const arr = [];
  for (let i = start; i <= end; i++) arr.push(String(i));
  return arr;
}

const HIJRI_CENTURIES = buildRange(1, 14);
const GREGORIAN_CENTURIES = buildRange(6, 21);

function refreshIcons() {
  if (window.lucide && typeof window.lucide.createIcons === 'function') {
    window.lucide.createIcons();
  }
}

let toastTimer = null;
function showToast(message) {
  const toast = document.getElementById('toast');
  const msgEl = document.getElementById('toast-message');
  if (!toast || !msgEl) return;
  msgEl.textContent = message;
  toast.classList.remove('hidden');
  toast.classList.add('flex');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.add('hidden');
    toast.classList.remove('flex');
  }, 2800);
}

function copyTextSafe(text) {
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
    showToast(t().ms.copiedToast);
  } catch (err) {
    console.warn('Clipboard copy failed:', err);
  }
}

function getAccessBadgeHtml(status) {
  const u = t().ms;
  if (status === 'public') {
    return `<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200"><span class="w-1.5 h-1.5 rounded-full bg-emerald-600"></span>${u.accessPublic}</span>`;
  }
  if (status === 'preview') {
    return `<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200"><span class="w-1.5 h-1.5 rounded-full bg-amber-500"></span>${u.accessPreview}</span>`;
  }
  return `<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-800 border border-rose-200"><span class="w-1.5 h-1.5 rounded-full bg-rose-600"></span>${u.accessRestricted}</span>`;
}

// =========================================================================
// 5. NAVIGATION, LANGUAGE SWITCHING & CHROME UPDATES
// =========================================================================
function applyDirectionAndChrome() {
  const u = t();
  const html = document.documentElement;
  html.lang = state.lang;
  html.dir = state.lang === 'ar' ? 'rtl' : 'ltr';

  document.body.classList.toggle('folio-fullscreen', state.view === 'folio-room');

  document.getElementById('brand-title').textContent = u.brandTitle;
  document.getElementById('brand-subtitle').textContent = u.brandSubtitle;
  document.getElementById('lang-toggle-label').textContent = u.langSwitch;
  document.getElementById('header-json-label').textContent = u.nav.json;
  document.getElementById('mobile-json-label').textContent = `${u.nav.json} (JSON)`;
  const hsLbl = document.getElementById('header-shelf-label');
  if (hsLbl) hsLbl.textContent = u.cart?.bagBtn || '';
  if (typeof ArchivalCart !== 'undefined') ArchivalCart.syncUI();
  else MotionFrames.syncGlobalShelfBadge();

  const backBtn = document.getElementById('header-back-btn');
  if (backBtn) {
    const canGoBack = navHistory.length > 0 || state.view !== 'home';
    backBtn.classList.toggle('hidden', !canGoBack);
    backBtn.classList.toggle('inline-flex', canGoBack);
    const backLbl = state.lang === 'ar' ? 'العودة للصفحة السابقة' : 'Go back to previous page';
    backBtn.setAttribute('aria-label', backLbl);
    backBtn.setAttribute('title', backLbl);
  }

  const navMap = {
    home: u.nav.home,
    'folio-room': u.nav.folioRoom,
    manuscripts: u.nav.manuscripts,
    scholars: u.nav.scholars,
    repositories: u.nav.repositories,
    about: u.nav.about,
    order: u.nav.order
  };

  const activeTab =
    state.view === 'manuscript-detail' ? 'manuscripts' :
    state.view === 'scholar-detail' ? 'scholars' :
    state.view;

  document.querySelectorAll('.nav-btn').forEach(btn => {
    const key = btn.getAttribute('data-nav');
    btn.textContent = navMap[key] || '';
    const isActive = key === activeTab;
    const isMobile = Boolean(btn.closest('#mobile-menu'));
    const layoutCls = isMobile
      ? 'nav-btn nav-3d-btn block w-full text-start px-3.5 py-2.5 rounded-xl text-sm'
      : 'nav-btn nav-3d-btn whitespace-nowrap px-3 py-1.5 rounded-xl text-xs';

    if (key === 'order') {
      btn.className = isActive
        ? `${layoutCls} is-order is-active font-semibold`
        : `${layoutCls} is-order font-semibold`;
    } else if (key === 'folio-room') {
      btn.className = isActive
        ? `${layoutCls} is-active font-semibold`
        : `${layoutCls} is-folio font-semibold`;
    } else {
      btn.className = isActive
        ? `${layoutCls} is-active font-semibold`
        : `${layoutCls} font-medium`;
    }
  });

  // Footer texts
  const setText = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
  setText('footer-brand-title', u.brandTitle);
  setText('footer-brand-desc', u.footer.desc);
  setText('footer-seal-label', u.footer.seal);
  setText('footer-links-title', u.footer.linksTitle);
  setText('footer-link-home', u.nav.home);
  setText('footer-link-room', u.nav.folioRoom);
  setText('footer-link-ms', u.nav.manuscripts);
  setText('footer-link-sch', u.nav.scholars);
  setText('footer-link-rep', u.nav.repositories);
  setText('footer-link-about', u.nav.about);
  setText('footer-services-title', u.footer.servicesTitle);
  setText('footer-link-order', u.nav.order);
  setText('footer-link-json', u.footer.jsonLink);
  setText('footer-link-rampur', u.footer.rampur);
  setText('footer-link-khuda', u.footer.khuda);
  setText('footer-link-salar', u.footer.salar);
  setText('footer-standards-title', u.footer.standardsTitle);
  setText('footer-standards-desc', u.footer.standardsDesc);
  setText('footer-follow-label', u.footer.followLabel);
  setText('footer-top-btn', u.footer.topBtn);
  setText('float-wa-tip', state.lang === 'ar' ? 'واتساب' : 'WhatsApp');
  setText('float-tg-tip', state.lang === 'ar' ? 'تيليجرام' : 'Telegram');
  setText('float-chat-text', state.lang === 'ar' ? 'تحدث معنا' : 'Chat with us');
  setText('footer-copyright', u.footer.copyright);

  // Modals
  document.getElementById('jm-title').textContent = u.modals.jmTitle;
  document.getElementById('jm-desc').textContent = u.modals.jmDesc;
  document.getElementById('jm-export-title').textContent = u.modals.jmExportTitle;
  document.getElementById('jm-dl-ms').textContent = u.modals.jmDlMs;
  document.getElementById('jm-dl-sch').textContent = u.modals.jmDlSch;
  document.getElementById('jm-import-title').textContent = u.modals.jmImportTitle;
  document.getElementById('jm-file-label').textContent = u.modals.jmFileLabel;
  document.getElementById('jm-cancel').textContent = u.modals.jmCancel;
  document.getElementById('jm-apply').textContent = u.modals.jmApply;

  document.getElementById('rm-title').textContent = u.modals.rmTitle;
  document.getElementById('rm-ms-prefix').textContent = u.modals.rmMsPrefix;
  document.getElementById('rm-name-label').textContent = u.modals.rmName;
  document.getElementById('rm-email-label').textContent = u.modals.rmEmail;
  document.getElementById('rm-inst-label').textContent = u.modals.rmInst;
  document.getElementById('rm-purpose-label').textContent = u.modals.rmPurpose;
  document.getElementById('rm-cancel').textContent = u.modals.rmCancel;
  document.getElementById('rm-submit').textContent = u.modals.rmSubmit;
}

function toggleLanguage() {
  state.lang = state.lang === 'ar' ? 'en' : 'ar';
  applyDirectionAndChrome();
  render();
}

function toggleMobileMenu(force) {
  const menu = document.getElementById('mobile-menu');
  if (!menu) return;
  if (typeof force === 'boolean') {
    menu.classList.toggle('hidden', !force);
  } else {
    menu.classList.toggle('hidden');
  }
}

const navHistory = [];

function backArrowSvg(cls = 'w-4 h-4') {
  return `<svg viewBox="0 0 24 24" class="${cls} rtl:rotate-180" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5"></path><path d="m12 19-7-7 7-7"></path></svg>`;
}

function navigate(view, id = null, options = {}) {
  const isSameRoute =
    view === state.view &&
    (view !== 'manuscript-detail' || !id || id === state.activeMsId) &&
    (view !== 'scholar-detail' || !id || id === state.activeScholarId);

  if (!options.fromBack && !isSameRoute) {
    navHistory.push({
      view: state.view,
      activeMsId: state.activeMsId,
      activeScholarId: state.activeScholarId,
      orderSelectedMsId: state.orderSelectedMsId
    });
    if (navHistory.length > 30) navHistory.shift();
  }

  state.view = view;
  if (view === 'manuscript-detail' && id) {
    state.activeMsId = id;
    state.folioIndex = 0;
    state.folioZoom = 100;
  } else if (view === 'scholar-detail' && id) {
    state.activeScholarId = id;
  } else if (view === 'order' && id) {
    state.orderSelectedMsId = id;
    state.orderSubmitted = null;
  }
  applyDirectionAndChrome();
  render();
  if (view === 'folio-room' && options.openMsId) {
    setTimeout(() => FolioStage.openByMsId(options.openMsId), 120);
  }
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function goBack(fallbackView = 'home') {
  const prev = navHistory.pop();
  if (prev) {
    state.activeMsId = prev.activeMsId;
    state.activeScholarId = prev.activeScholarId;
    state.orderSelectedMsId = prev.orderSelectedMsId;
    navigate(prev.view, null, { fromBack: true });
  } else if (state.view !== fallbackView) {
    navigate(fallbackView, null, { fromBack: true });
  } else if (state.view !== 'home') {
    navigate('home', null, { fromBack: true });
  }
}

function filterByRepository(repoId) {
  state.msFilters.repository = repoId;
  navigate('manuscripts');
}

// =========================================================================
// 6. MAIN VIEW ROUTER
// =========================================================================
function render() {
  FolioStage.destroy();
  CatalogShelf.destroy();
  RepositoriesOasis.destroy();
  ScholarsMarquee.destroy();
  ScholarsCasebook.destroy();
  const app = document.getElementById('app');
  if (!app) return;

  let html = '';
  switch (state.view) {
    case 'home':
      html = renderHome();
      break;
    case 'folio-room':
      html = FolioStage.getMarkup();
      break;
    case 'about':
      html = renderAboutPage();
      break;
    case 'manuscripts':
      html = renderManuscriptsCatalog();
      break;
    case 'manuscript-detail':
      html = renderManuscriptDetail();
      break;
    case 'scholars':
      html = renderScholarsDirectory();
      break;
    case 'scholar-detail':
      html = renderScholarDetail();
      break;
    case 'repositories':
      html = renderRepositories();
      break;
    case 'order':
      html = renderOrderManuscriptPage();
      break;
    default:
      html = renderHome();
  }

  app.innerHTML = html;
  refreshIcons();
  if (typeof ArchivalCart !== 'undefined') ArchivalCart.syncUI();
  else MotionFrames.syncGlobalShelfBadge();

  if (state.view === 'home' || state.view === 'folio-room') {
    FolioStage.mount();
  } else if (state.view === 'manuscripts' && state.msViewMode === 'shelf') {
    CatalogShelf.mount(getFilteredManuscripts());
    refreshIcons();
  } else if (state.view === 'repositories') {
    RepositoriesOasis.mount();
  } else if (state.view === 'scholars' && state.schViewMode === 'marquee') {
    ScholarsMarquee.mount(getFilteredScholars());
  } else if (state.view === 'scholars' && state.schViewMode === 'casebook') {
    ScholarsCasebook.mount(getFilteredScholars());
  }

  MotionFrames.bindFrames();
}

// =========================================================================
// 7. HOME VIEW (3D FOLIO STAGE + KPI RIBBON + PHOTO GALLERY + FEATURED)
// =========================================================================
function renderHome() {
  const h = t().home;
  const ab = t().about;
  const totalFolios = MANUSCRIPTS.reduce((acc, m) => acc + (Number(m.folios) || 0), 0);

  return `
    <div class="fade-in">
      <!-- 3D Interactive Manuscript Stage (Book-Library Experience) -->
      ${FolioStage.getMarkup()}

      <div id="portal-below-stage">
        <!-- Live KPI Metrics Ribbon -->
        <section class="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 mt-4 md:-mt-7 relative z-20">
          <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div class="motion-frame p-4 sm:p-5 text-center" data-reveal data-reveal-delay="0">
              <div class="font-heading text-2xl sm:text-3xl font-bold text-emeraldDeep">${MANUSCRIPTS.length}</div>
              <div class="text-[11px] sm:text-xs font-semibold text-slateMuted mt-1">${h.statMs}</div>
            </div>
            <div class="motion-frame p-4 sm:p-5 text-center" data-reveal data-reveal-delay="1">
              <div class="font-heading text-2xl sm:text-3xl font-bold text-emeraldDeep">${SCHOLARS.length}</div>
              <div class="text-[11px] sm:text-xs font-semibold text-slateMuted mt-1">${h.statSch}</div>
            </div>
            <div class="motion-frame p-4 sm:p-5 text-center" data-reveal data-reveal-delay="2">
              <div class="font-heading text-2xl sm:text-3xl font-bold text-emeraldDeep">${REPOSITORIES.length}</div>
              <div class="text-[11px] sm:text-xs font-semibold text-slateMuted mt-1">${h.statRep}</div>
            </div>
            <div class="motion-frame p-4 sm:p-5 text-center" data-reveal data-reveal-delay="3">
              <div class="font-heading text-2xl sm:text-3xl font-bold text-antiqueGold">${totalFolios.toLocaleString()}</div>
              <div class="text-[11px] sm:text-xs font-semibold text-slateMuted mt-1">${h.statFolios}</div>
            </div>
          </div>
        </section>

        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-10 sm:space-y-16">
          <!-- High-Resolution Arabic Manuscript Photography Gallery -->
          <section class="bg-parchment/60 rounded-2xl sm:rounded-3xl border border-borderSubtle p-4 sm:p-8" data-reveal>
            <div class="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
              <div>
                <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-antiqueGold/40 text-emeraldDeep text-xs font-bold mb-3">
                  <i data-lucide="camera" class="w-3.5 h-3.5 text-antiqueGold"></i>
                  <span>${h.galleryBadge}</span>
                </span>
                <h2 class="font-heading text-2xl sm:text-3xl font-bold text-emeraldDeep">${h.galleryTitle}</h2>
                <p class="text-sm text-slateMuted max-w-2xl mt-1.5 leading-relaxed">${h.galleryDesc}</p>
              </div>
              <button onclick="navigate('manuscripts')" class="shrink-0 inline-flex items-center gap-1.5 text-sm font-semibold text-antiqueGold hover:text-emeraldDeep transition">
                <span>${h.viewAll}</span>
                <i data-lucide="arrow-up-right" class="w-4 h-4"></i>
              </button>
            </div>

            <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-4 max-w-5xl mx-auto">
              ${GALLERY_PHOTOS.map((gp, idx) => `
                <article class="motion-frame gallery-folio-card group overflow-hidden flex flex-col" data-reveal data-reveal-delay="${idx}">
                  <button type="button" onclick="openLightbox('${escHtml(gp.id)}')" class="gallery-folio-media relative aspect-[5/6] overflow-hidden bg-slate-900 block w-full text-start">
                    <img src="${escHtml(gp.img)}" alt="${escHtml(loc(gp, 'title'))}" class="gallery-folio-img w-full h-full object-cover" loading="lazy" />
                    <div class="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent opacity-80 group-hover:opacity-95 transition"></div>
                    <div class="absolute top-2.5 end-2.5 w-7 h-7 rounded-full bg-white/90 text-emeraldDeep flex items-center justify-center shadow opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition">
                      <i data-lucide="zoom-in" class="w-3.5 h-3.5"></i>
                    </div>
                    <div class="absolute bottom-2.5 inset-x-2.5 text-white">
                      <span class="inline-block font-mono text-[9.5px] px-1.5 py-0.5 rounded bg-antiqueGold/90 text-white font-bold mb-1">${escHtml(gp.ms_id)}</span>
                      <h3 class="font-heading text-xs sm:text-sm font-bold leading-snug line-clamp-2">${escHtml(loc(gp, 'title'))}</h3>
                    </div>
                  </button>
                  <div class="p-3 sm:p-3.5 flex-1 flex flex-col justify-between gap-2">
                    <p class="text-[11px] sm:text-xs text-slateMuted leading-relaxed line-clamp-2">${escHtml(loc(gp, 'caption'))}</p>
                    <div class="flex flex-wrap items-center justify-between gap-1.5 pt-1 border-t border-borderSubtle/70">
                      <button type="button" onclick="navigate('manuscript-detail', '${escHtml(gp.ms_id)}')" class="inline-flex items-center gap-1 text-[11px] sm:text-xs font-bold text-emeraldDeep hover:text-antiqueGold transition">
                        <span>${t().ms.openDetails}</span>
                        <i data-lucide="arrow-up-right" class="w-3 h-3"></i>
                      </button>
                      <div class="flex items-center gap-1">
                        <button type="button" onclick="ArchivalCart.openQuickView('${escHtml(gp.ms_id)}')" class="cart-quick-eye" title="${escHtml(t().cart.quickBuy)}" aria-label="${escHtml(t().cart.quickBuy)}">
                          <i data-lucide="sliders-horizontal" class="w-3 h-3"></i>
                        </button>
                        <button type="button" data-cart-ms="${escHtml(gp.ms_id)}" onclick="ArchivalCart.addFromCard('${escHtml(gp.ms_id)}', this, '${escHtml(gp.img)}')" class="cart-card-btn">
                          <i data-lucide="shopping-bag" class="w-3 h-3"></i>
                          <span data-cart-label>${escHtml(t().cart.addShort)}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              `).join('')}
            </div>
          </section>

          <!-- Featured Manuscripts -->
          <section>
            <div class="flex items-center justify-between gap-4 mb-6">
              <h2 class="font-heading text-2xl sm:text-3xl font-bold text-emeraldDeep">${h.featuredMsTitle}</h2>
              <button onclick="navigate('manuscripts')" class="inline-flex items-center gap-1 text-sm font-semibold text-antiqueGold hover:text-emeraldDeep transition">
                <span>${h.viewAll}</span>
                <i data-lucide="arrow-up-right" class="w-4 h-4"></i>
              </button>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              ${MANUSCRIPTS.slice(0, 6).map(m => renderManuscriptCard(m)).join('')}
            </div>
          </section>

          <!-- Featured Scholars -->
          <section>
            <div class="flex items-center justify-between gap-4 mb-6">
              <h2 class="font-heading text-2xl sm:text-3xl font-bold text-emeraldDeep">${h.featuredSchTitle}</h2>
              <button onclick="navigate('scholars')" class="inline-flex items-center gap-1 text-sm font-semibold text-antiqueGold hover:text-emeraldDeep transition">
                <span>${h.viewAll}</span>
                <i data-lucide="arrow-up-right" class="w-4 h-4"></i>
              </button>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
              ${SCHOLARS.slice(0, 4).map(s => renderScholarCard(s)).join('')}
            </div>
          </section>

          <!-- Areas of Work Teaser -->
          <section class="bg-parchment/70 rounded-3xl border border-borderSubtle p-7 sm:p-10">
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
              <div>
                <h2 class="font-heading text-2xl sm:text-3xl font-bold text-emeraldDeep">${h.areasTeaserTitle}</h2>
                <p class="text-sm text-slateMuted mt-1">${ab.areasSubtitle}</p>
              </div>
              <button onclick="navigate('about')" class="shrink-0 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emeraldDeep hover:bg-emeraldForest text-white text-sm font-semibold transition">
                <span>${h.areasTeaserBtn}</span>
                <i data-lucide="landmark" class="w-4 h-4 text-antiqueGoldLight"></i>
              </button>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              ${ab.areas.map((item, idx) => `
                <div class="motion-frame p-6 text-center" data-reveal data-reveal-delay="${idx % 3}">
                  <div class="w-12 h-12 rounded-full bg-parchment text-emeraldDeep flex items-center justify-center mx-auto mb-3 border border-borderSubtle">
                    <i data-lucide="${item.icon}" class="w-5 h-5"></i>
                  </div>
                  <h3 class="font-heading text-xl font-bold text-emeraldDeep mb-1.5">${item.title}</h3>
                  <p class="text-xs text-slateMuted leading-relaxed">${item.desc}</p>
                </div>
              `).join('')}
            </div>
          </section>
        </div>
      </div>
    </div>
  `;
}

// =========================================================================
// 8. MANUSCRIPTS CATALOG VIEW
// =========================================================================
function getFilteredManuscripts() {
  const f = state.msFilters;
  const q = f.q.trim().toLowerCase();

  return MANUSCRIPTS.filter(m => {
    if (q) {
      const hay = [
        m.ms_id, m.title_ar, m.title_en, m.alt_title_ar, m.alt_title_en,
        m.author_ar, m.author_en, m.subject_ar, m.subject_en,
        m.language_ar, m.language_en, m.repository_ar, m.repository_en,
        m.call_number, m.incipit_ar
      ].join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (f.language && m.language_ar !== f.language) return false;
    if (f.subject && m.subject_ar !== f.subject) return false;
    if (f.author && m.scholar_id !== f.author) return false;
    if (f.hijriCentury && String(m.hijri_century) !== String(f.hijriCentury)) return false;
    if (f.gregorianCentury && String(m.gregorian_century) !== String(f.gregorianCentury)) return false;
    if (f.repository && m.repository_id !== f.repository) return false;
    if (f.access && m.access_status !== f.access) return false;
    return true;
  });
}

function updateMsFilter(key, val, skipFullRender = false) {
  state.msFilters[key] = val;
  if (skipFullRender) {
    refreshMsResultsOnly();
  } else {
    render();
  }
}

function setMsViewMode(mode) {
  state.msViewMode = mode;
  render();
}

function resetMsFilters() {
  state.msFilters = {
    q: '',
    language: '',
    subject: '',
    author: '',
    hijriCentury: '',
    gregorianCentury: '',
    repository: '',
    access: ''
  };
  render();
}

function refreshMsResultsOnly() {
  const list = getFilteredManuscripts();
  const countEl = document.getElementById('ms-count-badge');
  const container = document.getElementById('ms-results-container');
  if (countEl) countEl.textContent = `${list.length} ${t().ms.foundCount}`;
  if (container) {
    CatalogShelf.destroy();
    container.innerHTML = renderManuscriptsResultsMarkup(list);
    refreshIcons();
    if (state.msViewMode === 'shelf' && list.length) {
      CatalogShelf.mount(list);
      refreshIcons();
    }
    MotionFrames.bindFrames();
  }
}

function renderManuscriptCard(m) {
  const u = t().ms;
  const cover = m.cover_img || 'assets/manuscripts/ms_hujjat_cover.jpg';
  const saved = MotionFrames.hasBookmark(m.ms_id);
  return `
    <article class="motion-frame overflow-hidden flex flex-col justify-between" data-reveal>
      <div>
        <!-- Manuscript Cover Thumbnail -->
        <div class="relative h-48 w-full overflow-hidden bg-slate-900 group">
          <button type="button" onclick="navigate('manuscript-detail', '${escHtml(m.ms_id)}')" class="w-full h-full block">
            <img src="${escHtml(cover)}" alt="${escHtml(loc(m, 'title'))}" class="w-full h-full object-cover group-hover:scale-105 transition duration-500" loading="lazy" />
          </button>
          <div class="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-black/25 pointer-events-none"></div>
          <div class="absolute top-3 start-3 flex items-center gap-1.5">
            <span class="font-mono text-[11px] font-bold px-2.5 py-1 rounded-lg bg-ivoryBg/95 text-emeraldDeep shadow-sm">${escHtml(m.ms_id)}</span>
            <button
              type="button"
              data-bookmark-ms="${escHtml(m.ms_id)}"
              aria-pressed="${saved ? 'true' : 'false'}"
              onclick="MotionFrames.toggleBookmark('${escHtml(m.ms_id)}')"
              class="w-7 h-7 rounded-lg border flex items-center justify-center shadow-sm transition ${saved ? 'bg-emeraldDeep text-antiqueGoldLight border-emeraldDeep' : 'bg-white/95 text-emeraldDeep border-borderSubtle hover:border-antiqueGold'}"
              title="${state.lang === 'ar' ? 'حفظ في الإشارات المرجعية' : 'Bookmark manuscript'}"
            >
              <i data-lucide="bookmark" class="w-3.5 h-3.5"></i>
            </button>
          </div>
          <div class="absolute top-3 end-3 pointer-events-none">
            ${getAccessBadgeHtml(m.access_status)}
          </div>
          <div class="absolute bottom-2.5 start-3 end-3 flex items-center justify-between text-[11px] text-white/95 font-medium pointer-events-none">
            <span>${escHtml(loc(m, 'script'))}</span>
            <span>${escHtml(m.folios)} ${t().stage.pagesLabel}</span>
          </div>
        </div>

        <div class="p-5 space-y-3">
          <div>
            <h3 class="font-heading text-xl font-bold text-emeraldDeep leading-snug mb-1">
              <button onclick="navigate('manuscript-detail', '${escHtml(m.ms_id)}')" class="text-start hover:text-antiqueGold transition">
                ${escHtml(loc(m, 'title'))}
              </button>
            </h3>
            <button onclick="navigate('scholar-detail', '${escHtml(m.scholar_id)}')" class="text-xs font-semibold text-slateMuted hover:text-emeraldDeep inline-flex items-center gap-1 transition">
              <i data-lucide="user" class="w-3.5 h-3.5 text-antiqueGold"></i>
              <span>${escHtml(loc(m, 'author'))}</span>
            </button>
          </div>

          <div class="flex flex-wrap gap-1.5 text-[11px] font-semibold">
            <span class="px-2.5 py-1 rounded-lg bg-ivoryBg border border-borderSubtle text-slateDeep">${escHtml(loc(m, 'subject'))}</span>
            <span class="px-2.5 py-1 rounded-lg bg-ivoryBg border border-borderSubtle text-slateDeep">${escHtml(loc(m, 'language'))}</span>
            <span class="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emeraldDeep">${formatHijriCentury(m.hijri_century)}</span>
            <span class="px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-900">${formatGregorianCentury(m.gregorian_century)}</span>
          </div>
        </div>
      </div>

      <div class="px-5 py-3.5 bg-parchment/35 border-t border-borderSubtle flex items-center justify-between gap-2 text-xs">
        <span class="text-slateMuted truncate flex items-center gap-1">
          <i data-lucide="building-2" class="w-3.5 h-3.5 text-antiqueGold shrink-0"></i>
          <span class="truncate">${escHtml(loc(m, 'repository'))}</span>
        </span>
        <div class="flex items-center gap-1.5 shrink-0">
          <button type="button" onclick="ArchivalCart.openQuickView('${escHtml(m.ms_id)}')" class="cart-quick-eye" title="${escHtml(t().cart.quickBuy)}" aria-label="${escHtml(t().cart.quickBuy)}">
            <i data-lucide="sliders-horizontal" class="w-3.5 h-3.5"></i>
          </button>
          <button type="button" data-cart-ms="${escHtml(m.ms_id)}" onclick="ArchivalCart.addFromCard('${escHtml(m.ms_id)}', this)" class="cart-card-btn">
            <i data-lucide="shopping-bag" class="w-3 h-3"></i>
            <span data-cart-label>${escHtml(t().cart.addShort)}</span>
          </button>
          <button onclick="navigate('manuscript-detail', '${escHtml(m.ms_id)}')" class="inline-flex items-center gap-1 font-bold text-emeraldDeep hover:text-antiqueGold transition">
            <span>${u.openDetails}</span>
            <i data-lucide="arrow-up-right" class="w-3.5 h-3.5"></i>
          </button>
        </div>
      </div>
    </article>
  `;
}

function renderManuscriptsResultsMarkup(list) {
  const u = t().ms;
  if (!list.length) {
    return `
      <div class="bg-white rounded-2xl border border-borderSubtle p-12 text-center space-y-3">
        <div class="w-14 h-14 rounded-full bg-parchment text-antiqueGold flex items-center justify-center mx-auto">
          <i data-lucide="search-x" class="w-7 h-7"></i>
        </div>
        <h3 class="font-heading text-xl font-bold text-emeraldDeep">${u.emptyTitle}</h3>
        <p class="text-sm text-slateMuted max-w-md mx-auto">${u.emptyDesc}</p>
        <button onclick="resetMsFilters()" class="mt-2 px-5 py-2 rounded-xl bg-emeraldDeep hover:bg-emeraldForest text-white text-xs font-semibold transition">${u.resetBtn}</button>
      </div>
    `;
  }

  if (state.msViewMode === 'shelf') {
    return CatalogShelf.getMarkup(list);
  }

  if (state.msViewMode === 'cards') {
    return `
      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        ${list.map(m => renderManuscriptCard(m)).join('')}
      </div>
    `;
  }

  return `
    <div class="bg-white rounded-2xl border border-borderSubtle shadow-sm overflow-hidden">
      <div class="overflow-x-auto">
        <table class="w-full text-start border-collapse text-sm">
          <thead>
            <tr class="bg-emeraldDeep text-white text-xs">
              <th class="py-3.5 px-4 text-start font-semibold whitespace-nowrap">${u.colId}</th>
              <th class="py-3.5 px-4 text-start font-semibold">${u.colTitle}</th>
              <th class="py-3.5 px-4 text-start font-semibold whitespace-nowrap">${u.colSubject}</th>
              <th class="py-3.5 px-4 text-start font-semibold whitespace-nowrap bg-emeraldForest/70">${u.colHijri}</th>
              <th class="py-3.5 px-4 text-start font-semibold whitespace-nowrap bg-antiqueGold/30">${u.colGregorian}</th>
              <th class="py-3.5 px-4 text-start font-semibold">${u.colRepo}</th>
              <th class="py-3.5 px-4 text-start font-semibold whitespace-nowrap">${u.colAccess}</th>
              <th class="py-3.5 px-4 text-center font-semibold whitespace-nowrap">${u.colAction}</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-borderSubtle">
            ${list.map(m => `
              <tr class="hover:bg-parchment/45 transition">
                <td class="py-3.5 px-4 whitespace-nowrap">
                  <div class="flex items-center gap-2.5">
                    <img src="${escHtml(m.cover_img || 'assets/manuscripts/ms_hujjat_cover.jpg')}" alt="" class="w-9 h-12 rounded object-cover border border-borderSubtle shadow-xs shrink-0" loading="lazy" />
                    <span class="font-mono text-xs font-bold text-emeraldDeep">${escHtml(m.ms_id)}</span>
                  </div>
                </td>
                <td class="py-3.5 px-4 min-w-[210px]">
                  <button onclick="navigate('manuscript-detail', '${escHtml(m.ms_id)}')" class="font-heading text-base font-bold text-emeraldDeep hover:text-antiqueGold transition text-start block">
                    ${escHtml(loc(m, 'title'))}
                  </button>
                  <button onclick="navigate('scholar-detail', '${escHtml(m.scholar_id)}')" class="text-xs text-slateMuted hover:text-emeraldDeep mt-0.5 inline-block">
                    ${escHtml(loc(m, 'author'))}
                  </button>
                </td>
                <td class="py-3.5 px-4 text-xs whitespace-nowrap">
                  <div class="font-semibold text-slateDeep">${escHtml(loc(m, 'subject'))}</div>
                  <div class="text-slateMuted mt-0.5">${escHtml(loc(m, 'language'))}</div>
                </td>
                <td class="py-3.5 px-4 whitespace-nowrap">
                  <span class="inline-flex px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emeraldDeep text-xs font-semibold">
                    ${formatHijriCentury(m.hijri_century)}
                  </span>
                </td>
                <td class="py-3.5 px-4 whitespace-nowrap">
                  <span class="inline-flex px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold">
                    ${formatGregorianCentury(m.gregorian_century)}
                  </span>
                </td>
                <td class="py-3.5 px-4 text-xs text-slateMuted min-w-[160px]">
                  <div>${escHtml(loc(m, 'repository'))}</div>
                  <div class="font-mono text-[11px] text-slateDeep/70 mt-0.5">${escHtml(m.call_number)}</div>
                </td>
                <td class="py-3.5 px-4 whitespace-nowrap">${getAccessBadgeHtml(m.access_status)}</td>
                <td class="py-3.5 px-4 text-center whitespace-nowrap">
                  <button onclick="navigate('manuscript-detail', '${escHtml(m.ms_id)}')" class="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-parchment hover:bg-emeraldDeep hover:text-white text-emeraldDeep text-xs font-semibold border border-borderSubtle transition">
                    <span>${u.openDetails}</span>
                  </button>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function renderManuscriptsCatalog() {
  const u = t().ms;
  const f = state.msFilters;
  const list = getFilteredManuscripts();
  const languages = [...new Set(MANUSCRIPTS.map(m => m.language_ar).filter(Boolean))];
  const subjects = [...new Set(MANUSCRIPTS.map(m => m.subject_ar).filter(Boolean))];

  return `
    <div class="fade-in">
      <section class="bg-emeraldDeep text-white border-b-4 border-antiqueGold/70 py-10">
        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 class="font-heading text-3xl sm:text-4xl font-bold text-white mb-2">${u.pageTitle}</h1>
            <p class="text-sm sm:text-base text-ivoryBg/80 max-w-3xl">${u.pageDesc}</p>
          </div>
          <button onclick="navigate('folio-room')" class="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-antiqueGold hover:bg-antiqueGoldLight text-white text-xs sm:text-sm font-semibold shadow transition">
            <i data-lucide="box" class="w-4 h-4"></i>
            <span>${t().nav.folioRoom}</span>
          </button>
        </div>
      </section>

      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div class="bg-white rounded-2xl border border-borderSubtle p-5 shadow-sm space-y-4">
          <div class="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div class="md:col-span-6 relative">
              <i data-lucide="search" class="w-4 h-4 text-antiqueGold absolute top-1/2 -translate-y-1/2 start-3.5"></i>
              <input
                type="text"
                value="${escHtml(f.q)}"
                oninput="updateMsFilter('q', this.value, true)"
                placeholder="${escHtml(u.searchPh)}"
                class="w-full ps-10 pe-4 py-2.5 rounded-xl border border-borderSubtle bg-ivoryBg text-sm focus:outline-none focus:border-emeraldDeep"
              />
            </div>

            <div class="md:col-span-3">
              <select onchange="updateMsFilter('language', this.value)" class="w-full px-3 py-2.5 rounded-xl border border-borderSubtle bg-ivoryBg text-sm focus:outline-none focus:border-emeraldDeep">
                <option value="">${u.allLangs}</option>
                ${languages.map(langAr => {
                  const sample = MANUSCRIPTS.find(m => m.language_ar === langAr);
                  return `<option value="${escHtml(langAr)}" ${f.language === langAr ? 'selected' : ''}>${escHtml(loc(sample, 'language'))}</option>`;
                }).join('')}
              </select>
            </div>

            <div class="md:col-span-3">
              <select onchange="updateMsFilter('subject', this.value)" class="w-full px-3 py-2.5 rounded-xl border border-borderSubtle bg-ivoryBg text-sm focus:outline-none focus:border-emeraldDeep">
                <option value="">${u.allSubjects}</option>
                ${subjects.map(subAr => {
                  const sample = MANUSCRIPTS.find(m => m.subject_ar === subAr);
                  return `<option value="${escHtml(subAr)}" ${f.subject === subAr ? 'selected' : ''}>${escHtml(loc(sample, 'subject'))}</option>`;
                }).join('')}
              </select>
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
            <select onchange="updateMsFilter('author', this.value)" class="px-3 py-2 rounded-xl border border-borderSubtle bg-ivoryBg text-xs sm:text-sm focus:outline-none focus:border-emeraldDeep">
              <option value="">${u.allAuthors}</option>
              ${SCHOLARS.map(s => `<option value="${escHtml(s.scholar_id)}" ${f.author === s.scholar_id ? 'selected' : ''}>${escHtml(loc(s, 'known_as'))}</option>`).join('')}
            </select>

            <select onchange="updateMsFilter('hijriCentury', this.value)" class="px-3 py-2 rounded-xl border-2 border-emerald-200 bg-emerald-50/40 text-emeraldDeep font-semibold text-xs sm:text-sm focus:outline-none focus:border-emeraldDeep">
              <option value="">${u.allHijri}</option>
              ${HIJRI_CENTURIES.map(c => `<option value="${c}" ${String(f.hijriCentury) === c ? 'selected' : ''}>${formatHijriCentury(c)}</option>`).join('')}
            </select>

            <select onchange="updateMsFilter('gregorianCentury', this.value)" class="px-3 py-2 rounded-xl border-2 border-amber-200 bg-amber-50/40 text-amber-900 font-semibold text-xs sm:text-sm focus:outline-none focus:border-antiqueGold">
              <option value="">${u.allGregorian}</option>
              ${GREGORIAN_CENTURIES.map(c => `<option value="${c}" ${String(f.gregorianCentury) === c ? 'selected' : ''}>${formatGregorianCentury(c)}</option>`).join('')}
            </select>

            <select onchange="updateMsFilter('repository', this.value)" class="px-3 py-2 rounded-xl border border-borderSubtle bg-ivoryBg text-xs sm:text-sm focus:outline-none focus:border-emeraldDeep">
              <option value="">${u.allRepos}</option>
              ${REPOSITORIES.map(r => `<option value="${escHtml(r.repository_id)}" ${f.repository === r.repository_id ? 'selected' : ''}>${escHtml(loc(r, 'name'))}</option>`).join('')}
            </select>

            <select onchange="updateMsFilter('access', this.value)" class="px-3 py-2 rounded-xl border border-borderSubtle bg-ivoryBg text-xs sm:text-sm focus:outline-none focus:border-emeraldDeep">
              <option value="">${u.allAccess}</option>
              <option value="public" ${f.access === 'public' ? 'selected' : ''}>${u.accessPublic}</option>
              <option value="preview" ${f.access === 'preview' ? 'selected' : ''}>${u.accessPreview}</option>
              <option value="restricted" ${f.access === 'restricted' ? 'selected' : ''}>${u.accessRestricted}</option>
            </select>

            <button onclick="resetMsFilters()" class="px-3 py-2 rounded-xl border border-borderSubtle bg-parchment hover:bg-emeraldDeep hover:text-white text-emeraldDeep text-xs sm:text-sm font-semibold transition flex items-center justify-center gap-1.5">
              <i data-lucide="rotate-ccw" class="w-3.5 h-3.5"></i>
              <span>${u.resetBtn}</span>
            </button>
          </div>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-3">
          <div id="ms-count-badge" class="text-sm font-semibold text-emeraldDeep">
            ${list.length} ${u.foundCount}
          </div>

          <div class="inline-flex flex-wrap justify-center w-full sm:w-auto rounded-xl border border-borderSubtle bg-white p-1 shadow-xs">
            <button onclick="setMsViewMode('shelf')" class="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold transition ${state.msViewMode === 'shelf' ? 'bg-emeraldDeep text-white' : 'text-slateMuted hover:text-emeraldDeep'}">
              <i data-lucide="library" class="w-3.5 h-3.5"></i>
              <span>${u.shelfView}</span>
            </button>
            <button onclick="setMsViewMode('cards')" class="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold transition ${state.msViewMode === 'cards' ? 'bg-emeraldDeep text-white' : 'text-slateMuted hover:text-emeraldDeep'}">
              <i data-lucide="layout-grid" class="w-3.5 h-3.5"></i>
              <span>${u.cardsView}</span>
            </button>
            <button onclick="setMsViewMode('table')" class="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold transition ${state.msViewMode === 'table' ? 'bg-emeraldDeep text-white' : 'text-slateMuted hover:text-emeraldDeep'}">
              <i data-lucide="table" class="w-3.5 h-3.5"></i>
              <span>${u.tableView}</span>
            </button>
          </div>
        </div>

        <div id="ms-results-container">
          ${renderManuscriptsResultsMarkup(list)}
        </div>
      </div>
    </div>
  `;
}

// =========================================================================
// 9. MANUSCRIPT DETAIL VIEW (PHOTO + TRANSCRIPTION DIGITAL FOLIO VIEWER)
// =========================================================================
function changeFolio(delta) {
  const m = MANUSCRIPTS.find(x => x.ms_id === state.activeMsId);
  if (!m || !m.sample_folios || !m.sample_folios.length) return;
  const next = state.folioIndex + delta;
  if (next >= 0 && next < m.sample_folios.length) {
    state.folioIndex = next;
    render();
  }
}

function setFolioViewMode(mode) {
  state.folioViewMode = mode;
  render();
}

function changeFolioZoom(delta) {
  state.folioZoom = Math.min(160, Math.max(80, state.folioZoom + delta));
  render();
}

function triggerPdfDownload() {
  showToast(t().modals.pdfSim);
}

function copyCitation(langCode) {
  const m = MANUSCRIPTS.find(x => x.ms_id === state.activeMsId);
  if (!m) return;
  const text = langCode === 'ar'
    ? `${m.author_ar}، «${m.title_ar}»، مخطوط رقم (${m.call_number})، ${m.repository_ar}، تاريخ النسخ: ${m.copy_date_ar}، فهرس دار إحياء تراث علماء الهند (${m.ms_id}).`
    : `${m.author_en}, "${m.title_en}," MS ${m.call_number} (${m.copy_date_en}), ${m.repository_en}. Institute for Ihya of Indian Ulama Heritage Catalog, ID: ${m.ms_id}.`;
  copyTextSafe(text);
}

function renderManuscriptDetail() {
  const u = t().ms;
  const m = MANUSCRIPTS.find(x => x.ms_id === state.activeMsId) || MANUSCRIPTS[0];
  if (!m) return '';

  const scholar = SCHOLARS.find(s => s.scholar_id === m.scholar_id);
  const hasFolios = m.access_status !== 'restricted' && Array.isArray(m.sample_folios) && m.sample_folios.length > 0;
  const activeFolio = hasFolios ? m.sample_folios[Math.min(state.folioIndex, m.sample_folios.length - 1)] : null;
  const coverImg = m.cover_img || 'assets/manuscripts/ms_hujjat_cover.jpg';
  const folioImg = (activeFolio && activeFolio.image) ? activeFolio.image : coverImg;

  return `
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 fade-in space-y-8">
      <!-- Back Breadcrumb -->
      <div class="flex flex-wrap items-center justify-between gap-3">
        <button onclick="goBack('manuscripts')" class="inline-flex items-center gap-2 text-sm font-semibold text-emeraldDeep hover:text-antiqueGold transition group">
          ${backArrowSvg('w-4 h-4 transition-transform group-hover:-translate-x-0.5 rtl:group-hover:translate-x-0.5')}
          <span>${u.backToCatalog}</span>
        </button>
        <div class="flex items-center gap-2">
          <button onclick="navigate('folio-room', null, {openMsId:'${escHtml(m.ms_id)}'})" class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-parchment hover:bg-emeraldDeep hover:text-white text-emeraldDeep text-xs font-semibold border border-antiqueGold/50 transition">
            <i data-lucide="box" class="w-3.5 h-3.5"></i>
            <span>3D</span>
          </button>
          <span class="font-mono text-xs font-bold px-3 py-1 rounded-lg bg-parchment text-emeraldDeep border border-borderSubtle">${escHtml(m.ms_id)}</span>
          ${getAccessBadgeHtml(m.access_status)}
        </div>
      </div>

      <!-- Header Card with Cover Plate -->
      <div class="motion-frame p-4 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-4 sm:gap-6" data-reveal>
        <div class="flex items-start gap-3.5 sm:gap-5">
          <button type="button" onclick="openImageModal('${escHtml(coverImg)}', '${escHtml(loc(m, 'title'))}')" class="w-16 h-22 sm:w-24 sm:h-32 rounded-xl overflow-hidden border-2 border-antiqueGold/50 shadow-md shrink-0 group relative">
            <img src="${escHtml(coverImg)}" alt="${escHtml(loc(m, 'title'))}" class="w-full h-full object-cover group-hover:scale-105 transition" />
          </button>
          <div class="space-y-2 min-w-0">
            <h1 class="font-heading text-2xl sm:text-4xl font-bold text-emeraldDeep leading-snug">${escHtml(loc(m, 'title'))}</h1>
            ${loc(m, 'alt_title') ? `<p class="text-sm text-slateMuted">${escHtml(loc(m, 'alt_title'))}</p>` : ''}
            <div class="flex flex-wrap items-center gap-3 pt-1">
              <span class="text-sm font-semibold text-slateDeep">${escHtml(loc(m, 'author'))}</span>
              ${scholar ? `
                <button onclick="navigate('scholar-detail', '${escHtml(scholar.scholar_id)}')" class="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-parchment hover:bg-emeraldDeep hover:text-white text-emeraldDeep text-xs font-semibold border border-borderSubtle transition">
                  <i data-lucide="user-check" class="w-3.5 h-3.5"></i>
                  <span>${u.authorProfileLink}</span>
                </button>
              ` : ''}
            </div>
          </div>
        </div>

        <div class="flex flex-wrap gap-2 shrink-0">
          <span class="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emeraldDeep text-xs font-bold">${u.hijriLabel}: ${formatHijriCentury(m.hijri_century)}</span>
          <span class="px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-bold">${u.gregorianLabel}: ${formatGregorianCentury(m.gregorian_century)}</span>
        </div>
      </div>

      <!-- Digital Folio Photo & Transcription Viewer -->
      <div class="rounded-2xl overflow-hidden border border-borderSubtle shadow-md bg-slate-900">
        <div class="bg-emeraldDeep text-white px-3.5 sm:px-5 py-3 sm:py-3.5 flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 border-b border-white/10">
          <div class="flex items-center gap-2 text-sm font-semibold">
            <i data-lucide="book-open" class="w-4 h-4 text-antiqueGoldLight"></i>
            <span>${u.viewerTitle}</span>
          </div>

          ${hasFolios ? `
            <div class="flex flex-wrap items-center gap-2 text-xs">
              <div class="inline-flex rounded-lg bg-black/25 p-0.5 border border-white/15">
                <button onclick="setFolioViewMode('photo')" class="px-2 sm:px-2.5 py-1 rounded-md font-semibold transition ${state.folioViewMode === 'photo' ? 'bg-antiqueGold text-white' : 'text-white/80 hover:text-white'}">${u.modePhoto}</button>
                <button onclick="setFolioViewMode('split')" class="px-2 sm:px-2.5 py-1 rounded-md font-semibold transition ${state.folioViewMode === 'split' ? 'bg-antiqueGold text-white' : 'text-white/80 hover:text-white'}">${u.modeSplit}</button>
                <button onclick="setFolioViewMode('text')" class="px-2 sm:px-2.5 py-1 rounded-md font-semibold transition ${state.folioViewMode === 'text' ? 'bg-antiqueGold text-white' : 'text-white/80 hover:text-white'}">${u.modeText}</button>
              </div>
              <div class="inline-flex items-center gap-1">
                <button onclick="changeFolioZoom(-10)" class="px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 transition" title="Zoom Out">-</button>
                <span class="font-mono px-1">${state.folioZoom}%</span>
                <button onclick="changeFolioZoom(10)" class="px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 transition" title="Zoom In">+</button>
              </div>
              <button onclick="triggerPdfDownload()" class="inline-flex items-center gap-1 px-3 py-1 rounded bg-antiqueGold hover:bg-antiqueGoldLight text-white font-semibold transition">
                <i data-lucide="download" class="w-3.5 h-3.5"></i> ${u.downloadPdf}
              </button>
              <button onclick="navigate('order', '${escHtml(m.ms_id)}')" class="inline-flex items-center gap-1 px-3 py-1 rounded bg-white/15 hover:bg-white/25 text-white font-semibold transition border border-white/20">
                <i data-lucide="shopping-bag" class="w-3.5 h-3.5 text-antiqueGoldLight"></i> ${u.orderPaidCopyBtn}
              </button>
            </div>
          ` : ''}
        </div>

        ${hasFolios ? `
          <div class="p-3 sm:p-8 bg-slate-900/95 flex flex-col items-center">
            <div class="w-full max-w-6xl ${state.folioViewMode === 'split' ? 'grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6 items-start' : 'flex justify-center'}">
              ${state.folioViewMode !== 'text' ? `
                <!-- Real Archival Manuscript Photograph -->
                <div class="w-full overflow-auto rounded-xl border-2 border-antiqueGold/50 bg-black/50 p-2 sm:p-3 flex flex-col items-center">
                  <div class="transition-transform origin-top" style="width: ${state.folioZoom}%; max-width: 100%;">
                    <img
                      src="${escHtml(folioImg)}"
                      alt="${escHtml(state.lang === 'ar' ? activeFolio.label_ar : activeFolio.label_en)}"
                      onclick="openImageModal('${escHtml(folioImg)}', '${escHtml(state.lang === 'ar' ? activeFolio.label_ar : activeFolio.label_en)}')"
                      class="w-full rounded-lg shadow-2xl cursor-zoom-in"
                    />
                  </div>
                </div>
              ` : ''}

              ${state.folioViewMode !== 'photo' ? `
                <!-- Parchment Diplomatic Transcription -->
                <div class="w-full max-w-2xl overflow-auto rounded-xl mx-auto">
                  <div class="folio-paper rounded-xl border-4 border-antiqueGold/60 p-4 sm:p-9 text-emeraldDeep transition-transform origin-top mx-auto" style="font-size: ${state.folioZoom}%;">
                    <div class="border-2 border-antiqueGold/45 p-3.5 sm:p-7 rounded-lg relative" dir="rtl">
                      <div class="text-center font-arabicHeading text-lg sm:text-xl font-bold text-red-900 pb-3 mb-4 border-b border-antiqueGold/50">
                        ${escHtml(activeFolio.heading)}
                      </div>
                      <div class="space-y-3 font-arabicBody text-base sm:text-lg leading-loose text-slate-900">
                        ${activeFolio.lines.map(line => `<p>${escHtml(line)}</p>`).join('')}
                      </div>
                      ${activeFolio.margin_note ? `
                        <div class="mt-6 pt-3 border-t border-dashed border-antiqueGold/60 text-xs sm:text-sm text-emeraldDeep/85 italic font-arabicBody">
                          ${escHtml(activeFolio.margin_note)}
                        </div>
                      ` : ''}
                    </div>
                  </div>
                </div>
              ` : ''}
            </div>

            <!-- Folio Navigation Bar -->
            <div class="mt-6 flex flex-wrap items-center justify-center gap-3 text-xs text-white">
              <button onclick="changeFolio(-1)" ${state.folioIndex <= 0 ? 'disabled' : ''} class="px-4 py-2 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-40 transition">
                ${u.prevFolio}
              </button>
              <span class="px-3 py-1.5 rounded-lg bg-black/40 border border-white/10 text-antiqueGoldLight font-semibold">
                ${escHtml(state.lang === 'ar' ? activeFolio.label_ar : activeFolio.label_en)} (${state.folioIndex + 1} / ${m.sample_folios.length})
              </span>
              <button onclick="changeFolio(1)" ${state.folioIndex >= m.sample_folios.length - 1 ? 'disabled' : ''} class="px-4 py-2 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-40 transition">
                ${u.nextFolio}
              </button>
            </div>
          </div>
        ` : `
          <div class="bg-parchment/85 p-8 sm:p-10 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
            <div class="md:col-span-4 flex justify-center">
              <img src="${escHtml(coverImg)}" alt="${escHtml(loc(m, 'title'))}" class="w-48 rounded-xl shadow-lg border-2 border-antiqueGold/60" />
            </div>
            <div class="md:col-span-8 text-center md:text-start">
              <div class="w-12 h-12 rounded-full bg-white text-antiqueGold flex items-center justify-center mb-3 shadow-sm border border-borderSubtle mx-auto md:mx-0">
                <i data-lucide="lock" class="w-6 h-6"></i>
              </div>
              <h3 class="font-heading text-2xl font-bold text-emeraldDeep mb-2">${u.restrictedTitle}</h3>
              <p class="text-sm text-slateMuted max-w-xl mb-5">${u.restrictedDesc}</p>
              <div class="flex flex-wrap items-center justify-center md:justify-start gap-3">
                <button onclick="navigate('order', '${escHtml(m.ms_id)}')" class="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-antiqueGold hover:bg-antiqueGoldLight text-white text-sm font-semibold shadow transition">
                  <i data-lucide="shopping-bag" class="w-4 h-4"></i>
                  <span>${u.orderPaidCopyBtn}</span>
                </button>
                <button onclick="openRequestModal('${escHtml(m.ms_id)}')" class="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-emeraldDeep hover:bg-emeraldForest text-white text-sm font-semibold shadow transition">
                  <i data-lucide="mail" class="w-4 h-4 text-antiqueGoldLight"></i>
                  <span>${u.requestCopyBtn}</span>
                </button>
              </div>
            </div>
          </div>
        `}
      </div>

      <!-- Codicological Metadata & Citation Grid -->
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div class="lg:col-span-8 motion-frame p-6 space-y-6" data-reveal>
          <h2 class="font-heading text-2xl font-bold text-emeraldDeep border-b border-borderSubtle pb-3">${u.metaTitle}</h2>

          <dl class="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4 text-sm">
            <div><dt class="text-xs text-slateMuted">${u.fields.msId}</dt><dd class="font-mono font-bold text-emeraldDeep mt-0.5">${escHtml(m.ms_id)}</dd></div>
            <div><dt class="text-xs text-slateMuted">${u.fields.author}</dt><dd class="font-semibold text-slateDeep mt-0.5">${escHtml(loc(m, 'author'))}</dd></div>
            <div><dt class="text-xs text-slateMuted">${u.fields.authorDeath}</dt><dd class="font-medium text-slateDeep mt-0.5">${escHtml(loc(m, 'author_death'))}</dd></div>
            <div><dt class="text-xs text-slateMuted">${u.fields.subject}</dt><dd class="font-medium text-slateDeep mt-0.5">${escHtml(loc(m, 'subject'))}</dd></div>
            <div><dt class="text-xs text-slateMuted">${u.fields.language}</dt><dd class="font-medium text-slateDeep mt-0.5">${escHtml(loc(m, 'language'))}</dd></div>
            <div><dt class="text-xs text-slateMuted">${u.fields.script}</dt><dd class="font-medium text-slateDeep mt-0.5">${escHtml(loc(m, 'script'))}</dd></div>
            <div><dt class="text-xs text-slateMuted">${u.fields.scribe}</dt><dd class="font-medium text-slateDeep mt-0.5">${escHtml(loc(m, 'scribe'))}</dd></div>
            <div><dt class="text-xs text-slateMuted">${u.fields.copyDate}</dt><dd class="font-medium text-slateDeep mt-0.5">${escHtml(loc(m, 'copy_date'))}</dd></div>
            <div><dt class="text-xs text-slateMuted">${u.fields.hijriCentury}</dt><dd class="font-semibold text-emeraldDeep mt-0.5">${formatHijriCentury(m.hijri_century)}</dd></div>
            <div><dt class="text-xs text-slateMuted">${u.fields.gregorianCentury}</dt><dd class="font-semibold text-amber-900 mt-0.5">${formatGregorianCentury(m.gregorian_century)}</dd></div>
            <div><dt class="text-xs text-slateMuted">${u.fields.copyPlace}</dt><dd class="font-medium text-slateDeep mt-0.5">${escHtml(loc(m, 'copy_place'))}</dd></div>
            <div><dt class="text-xs text-slateMuted">${u.fields.folios}</dt><dd class="font-medium text-slateDeep mt-0.5">${escHtml(m.folios)}</dd></div>
            <div><dt class="text-xs text-slateMuted">${u.fields.lines}</dt><dd class="font-medium text-slateDeep mt-0.5">${escHtml(m.lines_per_page)}</dd></div>
            <div><dt class="text-xs text-slateMuted">${u.fields.dimensions}</dt><dd class="font-mono text-xs font-medium text-slateDeep mt-0.5">${escHtml(m.dimensions)}</dd></div>
            <div class="sm:col-span-2"><dt class="text-xs text-slateMuted">${u.fields.condition}</dt><dd class="font-medium text-slateDeep mt-0.5">${escHtml(loc(m, 'condition'))}</dd></div>
            <div><dt class="text-xs text-slateMuted">${u.fields.repository}</dt><dd class="font-semibold text-emeraldDeep mt-0.5">${escHtml(loc(m, 'repository'))}</dd></div>
            <div><dt class="text-xs text-slateMuted">${u.fields.callNumber}</dt><dd class="font-mono font-bold text-slateDeep mt-0.5">${escHtml(m.call_number)}</dd></div>
          </dl>

          <div class="space-y-4 pt-4 border-t border-borderSubtle">
            <div class="bg-parchment/60 rounded-xl p-4 border border-borderSubtle">
              <div class="text-xs font-bold text-emeraldDeep mb-1">${u.incipitLabel}</div>
              <p class="font-arabicBody text-sm sm:text-base text-slateDeep leading-relaxed" dir="rtl">${escHtml(m.incipit_ar)}</p>
            </div>
            <div class="bg-parchment/60 rounded-xl p-4 border border-borderSubtle">
              <div class="text-xs font-bold text-emeraldDeep mb-1">${u.explicitLabel}</div>
              <p class="font-arabicBody text-sm sm:text-base text-slateDeep leading-relaxed" dir="rtl">${escHtml(m.explicit_ar)}</p>
            </div>
            <div class="bg-ivoryBg rounded-xl p-4 border border-borderSubtle">
              <div class="text-xs font-bold text-emeraldDeep mb-1">${u.notesLabel}</div>
              <p class="text-sm text-slateMuted leading-relaxed">${escHtml(loc(m, 'codicology_notes'))}</p>
            </div>
          </div>
        </div>

        <aside class="lg:col-span-4 space-y-5">
          <div class="motion-frame p-6 space-y-4" data-reveal>
            <h3 class="font-heading text-xl font-bold text-emeraldDeep flex items-center gap-2">
              <i data-lucide="quote" class="w-4 h-4 text-antiqueGold"></i>
              <span>${u.citationTitle}</span>
            </h3>
            <div class="space-y-2.5">
              <button onclick="copyCitation('ar')" class="w-full py-2.5 px-4 rounded-xl bg-parchment hover:bg-emeraldDeep hover:text-white text-emeraldDeep text-xs font-semibold border border-borderSubtle transition flex items-center justify-center gap-2">
                <i data-lucide="copy" class="w-3.5 h-3.5"></i>
                <span>${u.copyArCite}</span>
              </button>
              <button onclick="copyCitation('en')" class="w-full py-2.5 px-4 rounded-xl bg-ivoryBg hover:bg-emeraldDeep hover:text-white text-emeraldDeep text-xs font-semibold border border-borderSubtle transition flex items-center justify-center gap-2">
                <i data-lucide="copy" class="w-3.5 h-3.5"></i>
                <span>${u.copyEnCite}</span>
              </button>
            </div>
          </div>

          <div class="bg-emeraldDeep text-white rounded-2xl p-6 shadow-sm space-y-3 border border-antiqueGold/40">
            <h3 class="font-heading text-xl font-bold text-antiqueGoldLight">${t().nav.order}</h3>
            <p class="text-xs text-ivoryBg/80 leading-relaxed">${t().about.ctaDesc}</p>
            <button onclick="navigate('order', '${escHtml(m.ms_id)}')" class="w-full py-2.5 px-4 rounded-xl bg-antiqueGold hover:bg-antiqueGoldLight text-white text-xs font-semibold transition flex items-center justify-center gap-2">
              <i data-lucide="shopping-bag" class="w-4 h-4"></i>
              <span>${u.orderPaidCopyBtn}</span>
            </button>
          </div>
        </aside>
      </div>
    </div>
  `;
}

// =========================================================================
// 10. SCHOLARS DIRECTORY & BIOGRAPHY DETAIL
// =========================================================================
function getFilteredScholars() {
  const f = state.schFilters;
  const q = f.q.trim().toLowerCase();

  return SCHOLARS.filter(s => {
    if (q) {
      const hay = [
        s.scholar_id, s.name_ar, s.name_en, s.known_as_ar, s.known_as_en,
        s.search_aliases, s.region_ar, s.region_en, s.specialty_ar, s.specialty_en,
        s.bio_short_ar, s.bio_short_en
      ].join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (f.century && String(s.hijri_century) !== String(f.century)) return false;
    if (f.region && s.region_ar !== f.region) return false;
    if (f.specialty && s.specialty_ar !== f.specialty) return false;
    return true;
  });
}

function updateSchFilter(key, val, skipFullRender = false) {
  state.schFilters[key] = val;
  if (skipFullRender) {
    refreshSchResultsOnly();
  } else {
    render();
  }
}

function setSchViewMode(mode) {
  state.schViewMode = mode;
  render();
}

function resetSchFilters() {
  state.schFilters = { q: '', century: '', region: '', specialty: '' };
  render();
}

function refreshSchResultsOnly() {
  const list = getFilteredScholars();
  const countEl = document.getElementById('sch-count-badge');
  const container = document.getElementById('sch-results-container');
  if (countEl) countEl.textContent = `${list.length} ${t().sch.foundCount}`;
  if (container) {
    ScholarsMarquee.destroy();
    ScholarsCasebook.destroy();
    container.innerHTML = renderScholarsResultsMarkup(list);
    refreshIcons();
    if (state.schViewMode === 'marquee' && list.length) {
      ScholarsMarquee.mount(list);
    } else if (state.schViewMode === 'casebook' && list.length) {
      ScholarsCasebook.mount(list);
    }
    MotionFrames.bindFrames();
  }
}

function renderScholarCard(s, idx = null, opts = {}) {
  const u = t().sch;
  const linkedList = MANUSCRIPTS.filter(m => m.scholar_id === s.scholar_id);
  const linkedCount = linkedList.length;
  const thumbMs = linkedList[0] || MANUSCRIPTS[0];
  const showBookJump = Boolean(opts.showBookJump);
  const caseIdxAttr = idx !== null ? `data-casebook-idx="${idx}"` : '';
  const activeCls = showBookJump && idx === 0 ? ' is-casebook-active' : '';

  const revealAttr = showBookJump ? '' : 'data-reveal';

  return `
    <article class="sch-3d-frame${activeCls}" ${caseIdxAttr} ${revealAttr}>
      <div class="sch-3d-edges" aria-hidden="true"></div>
      <div class="sch-3d-surface p-6 flex flex-col justify-between gap-4">
        <div class="sch-3d-lens" aria-hidden="true"></div>

        <div class="relative z-10 space-y-3">
          <div class="flex items-start justify-between gap-2">
            <div class="flex items-center gap-2.5">
              <div class="sch-3d-layer-crest w-11 h-11 rounded-xl bg-parchment border border-antiqueGold/50 text-emeraldDeep flex items-center justify-center font-heading font-bold text-lg shrink-0 shadow-xs">
                <span class="sch-3d-pin-dot" aria-hidden="true"></span>
                ${escHtml(loc(s, 'known_as').charAt(0))}
              </div>
              ${thumbMs ? `
                <div class="sch-3d-thumb" title="${escHtml(loc(thumbMs, 'title'))}">
                  <img src="${escHtml(thumbMs.cover_img)}" alt="" loading="lazy" />
                </div>
              ` : ''}
            </div>
            <span class="sch-3d-layer-badge px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emeraldDeep text-[11px] font-semibold">
              ${formatHijriCentury(s.hijri_century)}
            </span>
          </div>

          <div>
            <h3 class="font-heading text-xl font-bold text-emeraldDeep leading-snug">
              <button onclick="${showBookJump ? `ScholarsCasebook.jumpToScholar('${escHtml(s.scholar_id)}')` : `navigate('scholar-detail', '${escHtml(s.scholar_id)}')`}" class="text-start hover:text-antiqueGold transition">
                ${escHtml(loc(s, 'known_as'))}
              </button>
            </h3>
            <div class="text-xs text-slateMuted mt-1">${escHtml(loc(s, 'death'))} • ${escHtml(loc(s, 'region'))}</div>
          </div>

          <p class="text-xs sm:text-sm text-slateMuted leading-relaxed line-clamp-3">
            ${escHtml(loc(s, 'bio_short'))}
          </p>
        </div>

        <div class="relative z-10 pt-3 border-t border-borderSubtle flex flex-wrap items-center justify-between gap-2 text-xs">
          <span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-parchment text-emeraldDeep font-semibold">
            <i data-lucide="scroll-text" class="w-3.5 h-3.5 text-antiqueGold"></i>
            ${linkedCount} ${u.linkedMsBadge}
          </span>
          <div class="flex items-center gap-3">
            ${showBookJump ? `
              <button type="button" onclick="ScholarsCasebook.jumpToScholar('${escHtml(s.scholar_id)}')" class="inline-flex items-center gap-1 font-semibold text-antiqueGold hover:text-emeraldDeep transition">
                <i data-lucide="book-open" class="w-3.5 h-3.5"></i>
                <span>${u.openInBook}</span>
              </button>
            ` : ''}
            <button onclick="navigate('scholar-detail', '${escHtml(s.scholar_id)}')" class="inline-flex items-center gap-1 font-semibold text-emeraldDeep hover:text-antiqueGold transition">
              <span>${u.viewBio}</span>
              <i data-lucide="arrow-up-right" class="w-3.5 h-3.5"></i>
            </button>
          </div>
        </div>
      </div>
    </article>
  `;
}

function renderScholarsResultsMarkup(list) {
  const u = t().sch;
  if (!list.length) {
    return `
      <div class="bg-white rounded-2xl border border-borderSubtle p-12 text-center space-y-3">
        <div class="w-14 h-14 rounded-full bg-parchment text-antiqueGold flex items-center justify-center mx-auto">
          <i data-lucide="user-x" class="w-7 h-7"></i>
        </div>
        <h3 class="font-heading text-xl font-bold text-emeraldDeep">${u.emptyTitle}</h3>
        <p class="text-sm text-slateMuted max-w-md mx-auto">${u.emptyDesc}</p>
        <button onclick="resetSchFilters()" class="mt-2 px-5 py-2 rounded-xl bg-emeraldDeep hover:bg-emeraldForest text-white text-xs font-semibold transition">${u.resetBtn}</button>
      </div>
    `;
  }

  if (state.schViewMode === 'marquee') {
    return ScholarsMarquee.getMarkup(list);
  }

  if (state.schViewMode === 'casebook') {
    return `
      <div class="space-y-8">
        ${ScholarsCasebook.getMarkup(list)}

        <div class="space-y-4">
          <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <h2 class="font-heading text-2xl font-bold text-emeraldDeep">${u.casebookListingTitle}</h2>
              <p class="text-xs sm:text-sm text-slateMuted mt-0.5">${u.casebookListingDesc}</p>
            </div>
          </div>
          <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            ${list.map((s, idx) => renderScholarCard(s, idx, { showBookJump: true })).join('')}
          </div>
        </div>
      </div>
    `;
  }

  return `
    <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      ${list.map((s, idx) => renderScholarCard(s, idx)).join('')}
    </div>
  `;
}

function renderScholarsDirectory() {
  const u = t().sch;
  const f = state.schFilters;
  const list = getFilteredScholars();
  const regions = [...new Set(SCHOLARS.map(s => s.region_ar).filter(Boolean))];
  const specialties = [...new Set(SCHOLARS.map(s => s.specialty_ar).filter(Boolean))];

  return `
    <div class="fade-in">
      <section class="bg-emeraldDeep text-white border-b-4 border-antiqueGold/70 py-10">
        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <h1 class="font-heading text-3xl sm:text-4xl font-bold text-white mb-2">${u.pageTitle}</h1>
          <p class="text-sm sm:text-base text-ivoryBg/80 max-w-3xl">${u.pageDesc}</p>
        </div>
      </section>

      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div class="bg-white rounded-2xl border border-borderSubtle p-5 shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
          <div class="sm:col-span-2 lg:col-span-4 relative">
            <i data-lucide="search" class="w-4 h-4 text-antiqueGold absolute top-1/2 -translate-y-1/2 start-3.5"></i>
            <input
              type="text"
              value="${escHtml(f.q)}"
              oninput="updateSchFilter('q', this.value, true)"
              placeholder="${escHtml(u.searchPh)}"
              class="w-full ps-10 pe-4 py-2.5 rounded-xl border border-borderSubtle bg-ivoryBg text-sm focus:outline-none focus:border-emeraldDeep"
            />
          </div>

          <select onchange="updateSchFilter('century', this.value)" class="lg:col-span-3 px-3 py-2.5 rounded-xl border-2 border-emerald-200 bg-emerald-50/40 text-emeraldDeep font-semibold text-xs sm:text-sm focus:outline-none focus:border-emeraldDeep">
            <option value="">${u.allCenturies}</option>
            ${HIJRI_CENTURIES.map(c => `<option value="${c}" ${String(f.century) === c ? 'selected' : ''}>${formatHijriCentury(c)}</option>`).join('')}
          </select>

          <select onchange="updateSchFilter('region', this.value)" class="lg:col-span-2 px-3 py-2.5 rounded-xl border border-borderSubtle bg-ivoryBg text-xs sm:text-sm focus:outline-none focus:border-emeraldDeep">
            <option value="">${u.allRegions}</option>
            ${regions.map(r => {
              const sample = SCHOLARS.find(s => s.region_ar === r);
              return `<option value="${escHtml(r)}" ${f.region === r ? 'selected' : ''}>${escHtml(loc(sample, 'region'))}</option>`;
            }).join('')}
          </select>

          <select onchange="updateSchFilter('specialty', this.value)" class="lg:col-span-2 px-3 py-2.5 rounded-xl border border-borderSubtle bg-ivoryBg text-xs sm:text-sm focus:outline-none focus:border-emeraldDeep">
            <option value="">${u.allSpecialties}</option>
            ${specialties.map(sp => {
              const sample = SCHOLARS.find(s => s.specialty_ar === sp);
              return `<option value="${escHtml(sp)}" ${f.specialty === sp ? 'selected' : ''}>${escHtml(loc(sample, 'specialty'))}</option>`;
            }).join('')}
          </select>

          <button onclick="resetSchFilters()" class="lg:col-span-1 px-3 py-2.5 rounded-xl border border-borderSubtle bg-parchment hover:bg-emeraldDeep hover:text-white text-emeraldDeep text-xs font-semibold transition">
            ${u.resetBtn}
          </button>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-3">
          <div id="sch-count-badge" class="text-sm font-semibold text-emeraldDeep">
            ${list.length} ${u.foundCount}
          </div>

          <div class="inline-flex flex-wrap justify-center w-full sm:w-auto rounded-xl border border-borderSubtle bg-white p-1 shadow-xs">
            <button onclick="setSchViewMode('casebook')" class="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold transition ${state.schViewMode === 'casebook' ? 'bg-emeraldDeep text-white' : 'text-slateMuted hover:text-emeraldDeep'}">
              <i data-lucide="book-open-check" class="w-3.5 h-3.5"></i>
              <span>${u.casebookView}</span>
            </button>
            <button onclick="setSchViewMode('grid')" class="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold transition ${state.schViewMode === 'grid' ? 'bg-emeraldDeep text-white' : 'text-slateMuted hover:text-emeraldDeep'}">
              <i data-lucide="layout-grid" class="w-3.5 h-3.5"></i>
              <span>${u.gridView}</span>
            </button>
            <button onclick="setSchViewMode('marquee')" class="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold transition ${state.schViewMode === 'marquee' ? 'bg-emeraldDeep text-white' : 'text-slateMuted hover:text-emeraldDeep'}">
              <i data-lucide="gallery-horizontal" class="w-3.5 h-3.5"></i>
              <span>${u.marqueeView}</span>
            </button>
          </div>
        </div>

        <div id="sch-results-container">
          ${renderScholarsResultsMarkup(list)}
        </div>
      </div>
    </div>
  `;
}

function renderScholarDetail() {
  const u = t().sch;
  const s = SCHOLARS.find(x => x.scholar_id === state.activeScholarId) || SCHOLARS[0];
  if (!s) return '';

  const linkedMs = MANUSCRIPTS.filter(m => m.scholar_id === s.scholar_id);
  const works = state.lang === 'ar' ? (s.major_works_ar || []) : (s.major_works_en || []);

  return `
    <div class="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 fade-in space-y-8">
      <button onclick="goBack('scholars')" class="inline-flex items-center gap-2 text-sm font-semibold text-emeraldDeep hover:text-antiqueGold transition group">
        ${backArrowSvg('w-4 h-4 transition-transform group-hover:-translate-x-0.5 rtl:group-hover:translate-x-0.5')}
        <span>${u.backToList}</span>
      </button>

      <div class="bg-emeraldDeep text-white rounded-2xl sm:rounded-3xl p-5 sm:p-10 border-b-4 border-antiqueGold shadow-md">
        <div class="flex flex-wrap items-center gap-2 mb-3">
          <span class="font-mono text-xs px-2.5 py-1 rounded-lg bg-white/10 text-antiqueGoldLight">${escHtml(s.scholar_id)}</span>
          <span class="text-xs font-semibold px-3 py-1 rounded-lg bg-antiqueGold/25 border border-antiqueGold/50 text-antiqueGoldLight">
            ${formatHijriCentury(s.hijri_century)}
          </span>
        </div>
        <h1 class="font-heading text-3xl sm:text-4xl font-bold text-white mb-2">${escHtml(loc(s, 'name'))}</h1>
        <p class="text-sm sm:text-base text-ivoryBg/85 max-w-3xl leading-relaxed">${escHtml(loc(s, 'bio_short'))}</p>

        <div class="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-6 pt-6 border-t border-white/15 text-xs">
          <div><div class="text-antiqueGoldLight/90">${u.birthLabel}</div><div class="font-semibold text-sm mt-0.5">${escHtml(loc(s, 'birth'))}</div></div>
          <div><div class="text-antiqueGoldLight/90">${u.deathLabel}</div><div class="font-semibold text-sm mt-0.5">${escHtml(loc(s, 'death'))}</div></div>
          <div><div class="text-antiqueGoldLight/90">${u.regionLabel}</div><div class="font-semibold text-sm mt-0.5">${escHtml(loc(s, 'region'))}</div></div>
          <div><div class="text-antiqueGoldLight/90">${u.specialtyLabel}</div><div class="font-semibold text-sm mt-0.5">${escHtml(loc(s, 'specialty'))}</div></div>
        </div>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div class="lg:col-span-8 space-y-6">
          <div class="bg-white rounded-2xl border border-borderSubtle p-6 sm:p-8 shadow-sm">
            <h2 class="font-heading text-2xl font-bold text-emeraldDeep mb-3">${u.bioSection}</h2>
            <p class="text-sm sm:text-base text-slateDeep/90 leading-loose">${escHtml(loc(s, 'bio_full'))}</p>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div class="bg-white rounded-2xl border border-borderSubtle p-5 shadow-sm">
              <h3 class="font-heading text-lg font-bold text-emeraldDeep mb-2 flex items-center gap-2">
                <i data-lucide="graduation-cap" class="w-4 h-4 text-antiqueGold"></i> ${u.teachersSection}
              </h3>
              <p class="text-sm text-slateMuted leading-relaxed">${escHtml(loc(s, 'teachers'))}</p>
            </div>
            <div class="bg-white rounded-2xl border border-borderSubtle p-5 shadow-sm">
              <h3 class="font-heading text-lg font-bold text-emeraldDeep mb-2 flex items-center gap-2">
                <i data-lucide="users" class="w-4 h-4 text-antiqueGold"></i> ${u.studentsSection}
              </h3>
              <p class="text-sm text-slateMuted leading-relaxed">${escHtml(loc(s, 'students'))}</p>
            </div>
          </div>
        </div>

        <aside class="lg:col-span-4 space-y-5">
          <div class="bg-white rounded-2xl border border-borderSubtle p-6 shadow-sm">
            <h3 class="font-heading text-xl font-bold text-emeraldDeep mb-3 flex items-center gap-2">
              <i data-lucide="book-marked" class="w-4 h-4 text-antiqueGold"></i> ${u.worksSection}
            </h3>
            <ul class="space-y-2 text-sm text-slateDeep">
              ${works.map(w => `<li class="flex items-start gap-2"><span class="text-antiqueGold mt-1">•</span><span>${escHtml(w)}</span></li>`).join('')}
            </ul>
          </div>

          <div class="bg-parchment/70 rounded-2xl border border-borderSubtle p-5 space-y-2">
            <div class="text-xs font-bold text-emeraldDeep">${u.schoolLabel}</div>
            <div class="text-sm text-slateDeep">${escHtml(loc(s, 'school'))}</div>
            <div class="text-xs font-bold text-emeraldDeep pt-2 border-t border-borderSubtle">${u.sourcesSection}</div>
            <div class="text-xs text-slateMuted leading-relaxed">${escHtml(loc(s, 'sources'))}</div>
          </div>
        </aside>
      </div>

      <section class="space-y-4">
        <h2 class="font-heading text-2xl font-bold text-emeraldDeep flex items-center gap-2">
          <i data-lucide="scroll-text" class="w-5 h-5 text-antiqueGold"></i>
          <span>${u.linkedMsSection} (${linkedMs.length})</span>
        </h2>
        ${linkedMs.length ? `
          <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            ${linkedMs.map(m => renderManuscriptCard(m)).join('')}
          </div>
        ` : `
          <div class="bg-white rounded-2xl border border-borderSubtle p-6 text-sm text-slateMuted">${u.noLinkedMs}</div>
        `}
      </section>
    </div>
  `;
}

// =========================================================================
// 11. REPOSITORIES DIRECTORY VIEW (OASIS LANTERN & PARALLAX STAGE)
// =========================================================================
function renderRepositories() {
  return RepositoriesOasis.getMarkup();
}

// =========================================================================
// 12. ABOUT THE INSTITUTE VIEW
// =========================================================================
function renderAboutPage() {
  const u = t().about;
  return `
    <div class="fade-in">
      <section class="heritage-pattern text-white border-b-4 border-antiqueGold/70 py-14 sm:py-16">
        <div class="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <div class="ihya-logo-badge w-32 h-32 sm:w-36 sm:h-36 mx-auto mb-5 rounded-3xl bg-ivoryBg p-1.5 border-2 border-antiqueGold/80 shadow-xl overflow-hidden">
            <img src="assets/logo-ihya.jpg" alt="Dar Ihya Logo" class="ihya-logo-img w-full h-full object-contain rounded-2xl" />
          </div>
          <span class="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/10 border border-antiqueGold/50 text-antiqueGoldLight text-xs font-semibold mb-4">
            <i data-lucide="landmark" class="w-3.5 h-3.5"></i>
            ${u.badge}
          </span>
          <h1 class="font-heading text-3xl sm:text-5xl font-bold text-white mb-4">${u.pageTitle}</h1>
          <p class="text-sm sm:text-base text-ivoryBg/85 max-w-3xl mx-auto leading-relaxed">${u.subtitle}</p>
        </div>
      </section>

      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-14">
        <section class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div class="lg:col-span-7 motion-frame p-7 sm:p-8" data-reveal>
            <div class="flex items-center gap-2.5 mb-4">
              <div class="w-9 h-9 rounded-xl bg-parchment flex items-center justify-center text-antiqueGold border border-borderSubtle">
                <i data-lucide="book-marked" class="w-5 h-5"></i>
              </div>
              <h2 class="font-heading text-2xl sm:text-3xl font-bold text-emeraldDeep">${u.introTitle}</h2>
            </div>
            <div class="space-y-4 text-sm sm:text-base text-slateDeep/90 leading-loose">
              <p>${u.introP1}</p>
              <p>${u.introP2}</p>
            </div>
          </div>

          <div class="lg:col-span-5 space-y-4">
            <div class="motion-frame p-5" data-reveal data-reveal-delay="1">
              <h3 class="font-heading text-xl font-bold text-emeraldDeep mb-1.5 flex items-center gap-2">
                <i data-lucide="eye" class="w-4 h-4 text-antiqueGold"></i> ${u.visionTitle}
              </h3>
              <p class="text-sm text-slateMuted leading-relaxed">${u.visionDesc}</p>
            </div>
            <div class="motion-frame p-5" data-reveal data-reveal-delay="2">
              <h3 class="font-heading text-xl font-bold text-emeraldDeep mb-1.5 flex items-center gap-2">
                <i data-lucide="compass" class="w-4 h-4 text-antiqueGold"></i> ${u.missionTitle}
              </h3>
              <p class="text-sm text-slateMuted leading-relaxed">${u.missionDesc}</p>
            </div>
            <div class="motion-frame p-5" data-reveal data-reveal-delay="3">
              <h3 class="font-heading text-xl font-bold text-emeraldDeep mb-1.5 flex items-center gap-2">
                <i data-lucide="award" class="w-4 h-4 text-antiqueGold"></i> ${u.valuesTitle}
              </h3>
              <p class="text-sm text-slateMuted leading-relaxed">${u.valuesDesc}</p>
            </div>
          </div>
        </section>

        <section>
          <div class="text-center max-w-2xl mx-auto mb-10" data-reveal>
            <h2 class="font-heading text-3xl sm:text-4xl font-bold text-emeraldDeep mb-3">${u.areasTitle}</h2>
            <div class="w-20 h-1 bg-antiqueGold mx-auto rounded-full mb-4"></div>
            <p class="text-sm sm:text-base text-slateMuted leading-relaxed">${u.areasSubtitle}</p>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            ${u.areas.map((item, idx) => `
              <article class="motion-frame p-8 text-center flex flex-col items-center" data-reveal data-reveal-delay="${idx % 3}">
                <div class="w-16 h-16 rounded-full bg-parchment flex items-center justify-center text-emeraldDeep mb-5 border border-borderSubtle/80">
                  <i data-lucide="${item.icon}" class="w-7 h-7"></i>
                </div>
                <h3 class="font-heading text-2xl font-bold text-emeraldDeep mb-3">${item.title}</h3>
                <p class="text-sm text-slateMuted leading-relaxed">${item.desc}</p>
              </article>
            `).join('')}
          </div>
        </section>

        <section class="motion-frame bg-parchment/90 p-7 sm:p-10 flex flex-col md:flex-row items-center justify-between gap-6" data-reveal>
          <div>
            <h3 class="font-heading text-2xl font-bold text-emeraldDeep mb-1.5">${u.ctaTitle}</h3>
            <p class="text-sm text-slateMuted max-w-2xl">${u.ctaDesc}</p>
          </div>
          <div class="flex flex-wrap items-center gap-3 shrink-0">
            <button onclick="navigate('order')" class="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-antiqueGold hover:bg-antiqueGoldLight text-white text-sm font-semibold shadow-sm transition">
              <i data-lucide="shopping-bag" class="w-4 h-4"></i>
              <span>${u.ctaOrderBtn}</span>
            </button>
            <button onclick="navigate('manuscripts')" class="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-emeraldDeep hover:bg-emeraldForest text-white text-sm font-semibold shadow-sm transition">
              <i data-lucide="scroll-text" class="w-4 h-4 text-antiqueGoldLight"></i>
              <span>${u.ctaCatalogBtn}</span>
            </button>
          </div>
        </section>
      </div>
    </div>
  `;
}

// =========================================================================
// 13. ORDER A MANUSCRIPT VIEW
// =========================================================================
function updateOrderField(key, val) {
  state.orderForm[key] = val;
}

function selectOrderTier(tierId) {
  state.orderTier = tierId;
  render();
}

function handleOrderMsChange(val) {
  state.orderSelectedMsId = val;
  render();
}

function submitManuscriptOrder(e) {
  e.preventDefault();
  const form = e.target;
  const o = t().order;
  const selectedTierObj = o.tiers.find(x => x.id === state.orderTier) || o.tiers[0];
  const msObj = MANUSCRIPTS.find(m => m.ms_id === state.orderSelectedMsId);
  const customTitle = state.orderForm.customTitle.trim();
  const msLabel = msObj
    ? `${msObj.ms_id} — ${loc(msObj, 'title')}`
    : (customTitle || o.customOption);

  const paymentSelect = form.querySelector('#ord-payment');
  const paymentLabel = paymentSelect ? paymentSelect.options[paymentSelect.selectedIndex].text : '';

  const refNum = `ORD-${new Date().getFullYear()}-${String(Math.floor(1000 + Math.random() * 9000))}`;
  state.orderSubmitted = {
    ref: refNum,
    msLabel,
    tierName: selectedTierObj.name,
    priceInr: selectedTierObj.priceInr,
    priceUsd: selectedTierObj.priceUsd,
    name: state.orderForm.name.trim(),
    email: state.orderForm.email.trim(),
    payment: paymentLabel
  };
  render();
  showToast(o.orderSuccessToast);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function resetOrderForm() {
  state.orderSubmitted = null;
  state.orderForm = {
    customTitle: '',
    customAuthor: '',
    customRepo: '',
    name: '',
    email: '',
    phone: '',
    country: '',
    inst: '',
    payment: 'upi_india',
    notes: ''
  };
  render();
}

function renderOrderManuscriptPage() {
  const o = t().order;
  const of = state.orderForm;
  const selectedTierObj = o.tiers.find(x => x.id === state.orderTier) || o.tiers[0];
  const selectedMsObj = MANUSCRIPTS.find(m => m.ms_id === state.orderSelectedMsId);
  const isCustom = state.orderSelectedMsId === 'CUSTOM';

  if (state.orderSubmitted) {
    const sub = state.orderSubmitted;
    return `
      <div class="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12 fade-in">
        <div class="bg-white rounded-2xl border border-borderSubtle border-t-4 border-t-emeraldDeep p-8 shadow-md text-center space-y-5">
          <div class="w-16 h-16 rounded-full bg-emerald-50 text-emeraldDeep flex items-center justify-center mx-auto border border-emerald-200">
            <i data-lucide="check-circle-2" class="w-9 h-9"></i>
          </div>
          <h1 class="font-heading text-3xl font-bold text-emeraldDeep">${o.successTitle}</h1>
          <p class="text-sm text-slateMuted max-w-xl mx-auto leading-relaxed">${o.successDesc}</p>

          <div class="bg-parchment/80 rounded-xl border border-antiqueGold/40 p-4 sm:p-5 text-start space-y-2.5 text-sm">
            <div class="flex flex-wrap justify-between gap-2 sm:gap-3 border-b border-borderSubtle pb-2">
              <span class="text-slateMuted font-medium">${o.refLabel}:</span>
              <span class="font-mono font-bold text-emeraldDeep">${escHtml(sub.ref)}</span>
            </div>
            <div class="flex justify-between gap-3 border-b border-borderSubtle pb-2">
              <span class="text-slateMuted font-medium">${o.selectedMsLabel}:</span>
              <span class="font-semibold text-slateDeep text-end">${escHtml(sub.msLabel)}</span>
            </div>
            <div class="flex justify-between gap-3 border-b border-borderSubtle pb-2">
              <span class="text-slateMuted font-medium">${o.selectedTierLabel}:</span>
              <span class="font-semibold text-slateDeep text-end">${escHtml(sub.tierName)}</span>
            </div>
            <div class="flex justify-between gap-3 border-b border-borderSubtle pb-2">
              <span class="text-slateMuted font-medium">${o.paymentLabel}:</span>
              <span class="font-medium text-slateDeep text-end">${escHtml(sub.payment)}</span>
            </div>
            <div class="flex justify-between gap-3 pt-1">
              <span class="text-slateMuted font-medium">${o.feeLabel}:</span>
              <span class="font-bold text-emeraldDeep text-base">₹${sub.priceInr.toLocaleString()} / $${sub.priceUsd} USD</span>
            </div>
          </div>

          <div class="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button onclick="resetOrderForm()" class="px-6 py-2.5 rounded-xl bg-emeraldDeep hover:bg-emeraldForest text-white text-sm font-semibold transition">
              ${o.newOrderBtn}
            </button>
            <button onclick="navigate('manuscripts')" class="px-6 py-2.5 rounded-xl border border-borderSubtle bg-parchment hover:bg-white text-emeraldDeep text-sm font-semibold transition">
              ${t().about.ctaCatalogBtn}
            </button>
          </div>
        </div>
      </div>
    `;
  }

  return `
    <div class="fade-in">
      <section class="heritage-pattern text-white border-b-4 border-antiqueGold/70 py-12">
        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <span class="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white/10 border border-antiqueGold/50 text-antiqueGoldLight text-xs font-semibold mb-3">
            <i data-lucide="shopping-bag" class="w-3.5 h-3.5"></i>
            ${o.badge}
          </span>
          <h1 class="font-heading text-3xl sm:text-4xl font-bold text-white mb-2">${o.pageTitle}</h1>
          <p class="text-sm sm:text-base text-ivoryBg/85 max-w-3xl leading-relaxed">${o.pageDesc}</p>
        </div>
      </section>

      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <form onsubmit="submitManuscriptOrder(event)" class="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
          <div class="lg:col-span-8 space-y-6">
            <div class="motion-frame p-6 space-y-4" data-reveal>
              <h2 class="font-heading text-xl font-bold text-emeraldDeep border-b border-borderSubtle pb-3">${o.step1Title}</h2>
              <div>
                <label class="block text-xs font-semibold text-slateMuted mb-1.5">${o.selectLabel}</label>
                <select onchange="handleOrderMsChange(this.value)" class="w-full px-3.5 py-2.5 rounded-xl border border-borderSubtle bg-ivoryBg text-sm font-medium focus:outline-none focus:border-emeraldDeep">
                  ${MANUSCRIPTS.map(m => `
                    <option value="${escHtml(m.ms_id)}" ${state.orderSelectedMsId === m.ms_id ? 'selected' : ''}>
                      ${escHtml(m.ms_id)} — ${escHtml(loc(m, 'title'))} (${escHtml(loc(m, 'author'))})
                    </option>
                  `).join('')}
                  <option value="CUSTOM" ${isCustom ? 'selected' : ''}>${o.customOption}</option>
                </select>
              </div>

              ${isCustom ? `
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-borderSubtle/70">
                  <div class="sm:col-span-2">
                    <label class="block text-xs font-semibold text-slateMuted mb-1">${o.customTitleLabel}</label>
                    <input id="ord-custom-title" type="text" required value="${escHtml(of.customTitle)}" oninput="updateOrderField('customTitle', this.value)" placeholder="${escHtml(o.customTitlePh)}" class="w-full px-3.5 py-2.5 rounded-xl border border-borderSubtle bg-ivoryBg text-sm focus:outline-none focus:border-emeraldDeep" />
                  </div>
                  <div>
                    <label class="block text-xs font-semibold text-slateMuted mb-1">${o.customAuthorLabel}</label>
                    <input id="ord-custom-author" type="text" value="${escHtml(of.customAuthor)}" oninput="updateOrderField('customAuthor', this.value)" placeholder="${escHtml(o.customAuthorPh)}" class="w-full px-3.5 py-2.5 rounded-xl border border-borderSubtle bg-ivoryBg text-sm focus:outline-none focus:border-emeraldDeep" />
                  </div>
                  <div>
                    <label class="block text-xs font-semibold text-slateMuted mb-1">${o.customRepoLabel}</label>
                    <input id="ord-custom-repo" type="text" value="${escHtml(of.customRepo)}" oninput="updateOrderField('customRepo', this.value)" placeholder="${escHtml(o.customRepoPh)}" class="w-full px-3.5 py-2.5 rounded-xl border border-borderSubtle bg-ivoryBg text-sm focus:outline-none focus:border-emeraldDeep" />
                  </div>
                </div>
              ` : ''}
            </div>

            <div class="motion-frame p-6 space-y-4" data-reveal data-reveal-delay="1">
              <h2 class="font-heading text-xl font-bold text-emeraldDeep border-b border-borderSubtle pb-3">${o.step2Title}</h2>
              <div class="space-y-3">
                ${o.tiers.map(tier => {
                  const active = state.orderTier === tier.id;
                  return `
                    <button type="button" onclick="selectOrderTier('${tier.id}')" class="w-full text-start p-4 rounded-xl border-2 transition flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${active ? 'border-emeraldDeep bg-parchment/70 shadow-sm' : 'border-borderSubtle bg-ivoryBg/50 hover:border-antiqueGold/60'}">
                      <div class="space-y-1">
                        <div class="font-semibold text-emeraldDeep text-sm sm:text-base flex items-center gap-2">
                          <span class="w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${active ? 'border-emeraldDeep bg-emeraldDeep' : 'border-slateMuted'}">
                            ${active ? '<span class="w-1.5 h-1.5 rounded-full bg-white"></span>' : ''}
                          </span>
                          <span>${tier.name}</span>
                        </div>
                        <p class="text-xs text-slateMuted ps-6">${tier.desc}</p>
                        <div class="text-[11px] font-semibold text-emeraldForest ps-6">${o.turnaroundLabel}: ${tier.turnaround}</div>
                      </div>
                      <div class="shrink-0 ps-6 sm:ps-0 sm:text-end">
                        <div class="font-bold text-lg text-emeraldDeep">₹${tier.priceInr.toLocaleString()}</div>
                        <div class="text-xs font-semibold text-antiqueGold">$${tier.priceUsd} USD</div>
                      </div>
                    </button>
                  `;
                }).join('')}
              </div>
            </div>

            <div class="motion-frame p-6 space-y-4" data-reveal data-reveal-delay="2">
              <h2 class="font-heading text-xl font-bold text-emeraldDeep border-b border-borderSubtle pb-3">${o.step3Title}</h2>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label class="block text-xs font-semibold text-slateMuted mb-1">${o.nameLabel}</label>
                  <input id="ord-name" type="text" required value="${escHtml(of.name)}" oninput="updateOrderField('name', this.value)" class="w-full px-3.5 py-2.5 rounded-xl border border-borderSubtle bg-ivoryBg text-sm focus:outline-none focus:border-emeraldDeep" />
                </div>
                <div>
                  <label class="block text-xs font-semibold text-slateMuted mb-1">${o.emailLabel}</label>
                  <input id="ord-email" type="email" required value="${escHtml(of.email)}" oninput="updateOrderField('email', this.value)" class="w-full px-3.5 py-2.5 rounded-xl border border-borderSubtle bg-ivoryBg text-sm focus:outline-none focus:border-emeraldDeep" />
                </div>
                <div>
                  <label class="block text-xs font-semibold text-slateMuted mb-1">${o.phoneLabel}</label>
                  <input id="ord-phone" type="tel" required value="${escHtml(of.phone)}" oninput="updateOrderField('phone', this.value)" class="w-full px-3.5 py-2.5 rounded-xl border border-borderSubtle bg-ivoryBg text-sm focus:outline-none focus:border-emeraldDeep" />
                </div>
                <div>
                  <label class="block text-xs font-semibold text-slateMuted mb-1">${o.countryLabel}</label>
                  <input id="ord-country" type="text" required value="${escHtml(of.country)}" oninput="updateOrderField('country', this.value)" class="w-full px-3.5 py-2.5 rounded-xl border border-borderSubtle bg-ivoryBg text-sm focus:outline-none focus:border-emeraldDeep" />
                </div>
                <div>
                  <label class="block text-xs font-semibold text-slateMuted mb-1">${o.instLabel}</label>
                  <input id="ord-inst" type="text" value="${escHtml(of.inst)}" oninput="updateOrderField('inst', this.value)" class="w-full px-3.5 py-2.5 rounded-xl border border-borderSubtle bg-ivoryBg text-sm focus:outline-none focus:border-emeraldDeep" />
                </div>
                <div>
                  <label class="block text-xs font-semibold text-slateMuted mb-1">${o.paymentLabel}</label>
                  <select id="ord-payment" required onchange="updateOrderField('payment', this.value)" class="w-full px-3.5 py-2.5 rounded-xl border border-borderSubtle bg-ivoryBg text-sm focus:outline-none focus:border-emeraldDeep">
                    ${o.paymentMethods.map(pm => `<option value="${pm.id}" ${of.payment === pm.id ? 'selected' : ''}>${pm.label}</option>`).join('')}
                  </select>
                </div>
                <div class="sm:col-span-2">
                  <label class="block text-xs font-semibold text-slateMuted mb-1">${o.notesLabel}</label>
                  <textarea id="ord-notes" rows="3" oninput="updateOrderField('notes', this.value)" class="w-full px-3.5 py-2.5 rounded-xl border border-borderSubtle bg-ivoryBg text-sm focus:outline-none focus:border-emeraldDeep">${escHtml(of.notes)}</textarea>
                </div>
              </div>
            </div>
          </div>

          <aside class="lg:col-span-4 lg:sticky lg:top-24">
            <div class="motion-frame p-6 space-y-4" data-reveal>
              <h3 class="font-heading text-xl font-bold text-emeraldDeep">${o.summaryTitle}</h3>
              ${selectedMsObj && selectedMsObj.cover_img ? `
                <div class="rounded-xl overflow-hidden border border-borderSubtle h-36">
                  <img src="${escHtml(selectedMsObj.cover_img)}" alt="${escHtml(loc(selectedMsObj, 'title'))}" class="w-full h-full object-cover" />
                </div>
              ` : ''}
              <div class="space-y-3 text-sm border-y border-borderSubtle py-4">
                <div>
                  <div class="text-xs text-slateMuted mb-0.5">${o.selectedMsLabel}</div>
                  <div class="font-semibold text-emeraldDeep">
                    ${selectedMsObj ? `${escHtml(selectedMsObj.ms_id)} — ${escHtml(loc(selectedMsObj, 'title'))}` : o.customOption}
                  </div>
                </div>
                <div>
                  <div class="text-xs text-slateMuted mb-0.5">${o.selectedTierLabel}</div>
                  <div class="font-semibold text-slateDeep">${selectedTierObj.name}</div>
                </div>
                <div class="flex items-center justify-between">
                  <span class="text-xs text-slateMuted">${o.turnaroundLabel}</span>
                  <span class="text-xs font-semibold text-emeraldForest">${selectedTierObj.turnaround}</span>
                </div>
                <div class="flex items-center justify-between pt-2 border-t border-borderSubtle">
                  <span class="font-semibold text-slateDeep">${o.feeLabel}</span>
                  <div class="text-end">
                    <div class="font-bold text-xl text-emeraldDeep">₹${selectedTierObj.priceInr.toLocaleString()}</div>
                    <div class="text-xs font-semibold text-antiqueGold">$${selectedTierObj.priceUsd} USD</div>
                  </div>
                </div>
              </div>

              <button type="submit" class="w-full py-3.5 rounded-xl bg-emeraldDeep hover:bg-emeraldForest text-white font-semibold text-sm shadow-md transition flex items-center justify-center gap-2">
                <i data-lucide="credit-card" class="w-4 h-4 text-antiqueGoldLight"></i>
                <span>${o.submitBtn}</span>
              </button>

              <p class="text-[11px] text-slateMuted leading-relaxed bg-parchment/70 p-3 rounded-xl border border-borderSubtle">
                ${o.feeNote}
              </p>
            </div>
          </aside>
        </form>
      </div>
    </div>
  `;
}

// =========================================================================
// 14. MODALS LOGIC (JSON DATA BRIDGE, RESEARCH REQUEST & PHOTO LIGHTBOX)
// =========================================================================
function openJsonModal() {
  const modal = document.getElementById('json-modal');
  const feedback = document.getElementById('jm-feedback');
  if (feedback) feedback.classList.add('hidden');
  if (modal) {
    modal.classList.remove('hidden');
    refreshIcons();
  }
}

function closeJsonModal() {
  document.getElementById('json-modal')?.classList.add('hidden');
}

function downloadJsonData(type) {
  try {
    const data = type === 'scholars' ? SCHOLARS : MANUSCRIPTS;
    const filename = type === 'scholars' ? 'scholars.json' : 'manuscripts.json';
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  } catch (err) {
    console.error('JSON download error:', err);
  }
}

function handleJsonFileUpload(e) {
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    const ta = document.getElementById('jm-textarea');
    if (ta) ta.value = reader.result;
  };
  reader.readAsText(file, 'utf-8');
}

function applyJsonFromTextarea() {
  const ta = document.getElementById('jm-textarea');
  const target = document.getElementById('jm-target-select')?.value || 'manuscripts';
  const feedback = document.getElementById('jm-feedback');
  const u = t().modals;

  try {
    const parsed = JSON.parse(ta.value.trim());
    if (!Array.isArray(parsed) || parsed.length === 0 || typeof parsed[0] !== 'object') {
      throw new Error('Invalid array');
    }
    if (target === 'scholars') {
      SCHOLARS = parsed;
    } else {
      MANUSCRIPTS = parsed;
    }
    if (feedback) {
      feedback.textContent = u.jmSuccess;
      feedback.className = 'text-xs font-semibold px-3 py-2 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200';
    }
    render();
    showToast(u.jmSuccess);
    setTimeout(() => closeJsonModal(), 900);
  } catch (err) {
    if (feedback) {
      feedback.textContent = u.jmInvalid;
      feedback.className = 'text-xs font-semibold px-3 py-2 rounded-lg bg-red-50 text-red-700 border border-red-200';
    }
  }
}

function openRequestModal(msId) {
  state.requestModalMsId = msId;
  const m = MANUSCRIPTS.find(x => x.ms_id === msId);
  const nameEl = document.getElementById('rm-ms-name');
  if (nameEl && m) nameEl.textContent = `${m.ms_id} — ${loc(m, 'title')}`;
  const modal = document.getElementById('request-modal');
  if (modal) {
    modal.classList.remove('hidden');
    refreshIcons();
  }
}

function closeRequestModal() {
  document.getElementById('request-modal')?.classList.add('hidden');
}

function submitCopyRequest(e) {
  e.preventDefault();
  e.target.reset();
  closeRequestModal();
  showToast(t().modals.rmSentToast);
}

// Photo Lightbox Modal
function openLightbox(gpId) {
  const gp = GALLERY_PHOTOS.find(x => x.id === gpId);
  if (!gp) return;
  openImageModal(gp.img, loc(gp, 'title'), loc(gp, 'caption'), gp.ms_id);
}

function openImageModal(src, title, caption = '', msId = null) {
  const modal = document.getElementById('lightbox-modal');
  const card = document.getElementById('lb-card');
  const img = document.getElementById('lb-img');
  if (!modal) return;
  if (img) img.src = src;
  document.getElementById('lb-title').textContent = title || '';
  document.getElementById('lb-caption').textContent = caption || '';
  const actionBtn = document.getElementById('lb-ms-btn');
  if (actionBtn) {
    if (msId) {
      actionBtn.classList.remove('hidden');
      actionBtn.textContent = t().ms.openDetails + ` (${msId})`;
      actionBtn.onclick = () => {
        closeLightbox();
        navigate('manuscript-detail', msId);
      };
    } else {
      actionBtn.classList.add('hidden');
    }
  }
  modal.classList.remove('hidden');
  refreshIcons();

  const rm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!rm && modal.animate) {
    modal.getAnimations().forEach(a => a.cancel());
    modal.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, easing: 'ease-out', fill: 'both' });
    if (card) {
      card.getAnimations().forEach(a => a.cancel());
      card.animate(
        [
          { opacity: 0, transform: 'perspective(1200px) translateY(26px) rotateX(8deg) scale(0.92)' },
          { opacity: 1, transform: 'perspective(1200px) translateY(0) rotateX(0deg) scale(1)' }
        ],
        { duration: 460, easing: 'cubic-bezier(.16, 1, .3, 1)', fill: 'both' }
      );
    }
    if (img) {
      img.getAnimations().forEach(a => a.cancel());
      img.animate(
        [
          { opacity: 0.4, transform: 'scale(1.06)', filter: 'blur(6px)' },
          { opacity: 1, transform: 'scale(1)', filter: 'blur(0)' }
        ],
        { duration: 540, delay: 80, easing: 'cubic-bezier(.16, 1, .3, 1)', fill: 'both' }
      );
    }
  }
}

function closeLightbox() {
  const modal = document.getElementById('lightbox-modal');
  const card = document.getElementById('lb-card');
  const img = document.getElementById('lb-img');
  if (!modal || modal.classList.contains('hidden')) return;

  const rm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (rm || !modal.animate) {
    modal.classList.add('hidden');
    img?.removeAttribute('src');
    return;
  }
  const fade = modal.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, easing: 'ease-in', fill: 'forwards' });
  if (card) {
    card.animate(
      [
        { opacity: 1, transform: 'perspective(1200px) translateY(0) rotateX(0deg) scale(1)' },
        { opacity: 0, transform: 'perspective(1200px) translateY(16px) rotateX(6deg) scale(0.95)' }
      ],
      { duration: 200, easing: 'ease-in', fill: 'forwards' }
    );
  }
  fade.onfinish = () => {
    modal.classList.add('hidden');
    modal.getAnimations().forEach(a => a.cancel());
    card?.getAnimations().forEach(a => a.cancel());
    img?.removeAttribute('src');
  };
}

// =========================================================================
// 15. INITIALIZATION
// =========================================================================
function initApp() {
  if (typeof ArchivalCart !== 'undefined') ArchivalCart.init();
  applyDirectionAndChrome();
  render();
}

if (document.readyState === 'loading') {
  window.addEventListener('DOMContentLoaded', initApp);
} else {
  initApp();
}
