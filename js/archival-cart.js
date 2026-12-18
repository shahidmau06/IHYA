// =========================================================================
// ARCHIVAL CART & QUICK-SHOP DRAWER (ADAPTED FROM DRESS-RAIL.HTML)
// =========================================================================
const ArchivalCart = (() => {
  const CART_KEY = 'ihya_archival_cart_v1';
  const TIERS_META = [
    { id: 'standard', short_ar: 'PDF قياسي', short_en: 'PDF 300', priceUsd: 15, priceInr: 1200 },
    { id: 'scholarly', short_ar: 'تحقيق 600', short_en: '600 DPI', priceUsd: 39, priceInr: 3200 },
    { id: 'archival_print', short_ar: 'مطبوعة', short_en: 'Print', priceUsd: 68, priceInr: 5500 }
  ];

  let cart = [];
  let curMsId = null;
  let curTier = 'standard';
  let curView = 'cover';
  let modalsInjected = false;
  const reduce = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = id => document.getElementById(id);

  function loadCart() {
    try {
      const parsed = JSON.parse(localStorage.getItem(CART_KEY) || '[]');
      cart = Array.isArray(parsed) ? parsed.filter(x => x && x.ms_id) : [];
    } catch {
      cart = [];
    }
  }

  function saveCart() {
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(cart));
    } catch {}
  }

  function hasItem(msId) {
    return cart.some(x => x.ms_id === msId);
  }

  function getTierObj(tierId) {
    const orderTiers = t().order?.tiers || [];
    const matched = orderTiers.find(x => x.id === tierId) || orderTiers[0];
    const fallback = TIERS_META.find(x => x.id === tierId) || TIERS_META[0];
    return {
      id: fallback.id,
      name: matched ? matched.name : fallback.short_en,
      short: state.lang === 'ar' ? fallback.short_ar : fallback.short_en,
      priceUsd: matched ? matched.priceUsd : fallback.priceUsd,
      priceInr: matched ? matched.priceInr : fallback.priceInr
    };
  }

  function syncUI() {
    const countEl = $('header-shelf-count');
    const labelEl = $('header-shelf-label');
    if (countEl) countEl.textContent = String(cart.length);
    if (labelEl) labelEl.textContent = t().cart.bagBtn;

    document.querySelectorAll('[data-cart-ms]').forEach(btn => {
      const msId = btn.dataset.cartMs;
      const inCart = hasItem(msId);
      btn.setAttribute('aria-pressed', inCart ? 'true' : 'false');
      btn.classList.toggle('is-in-cart', inCart);
      const lbl = btn.querySelector('[data-cart-label]');
      if (lbl) {
        lbl.textContent = inCart ? t().cart.addedShort : t().cart.addShort;
      }
    });
  }

  function ensureModals() {
    if (modalsInjected) return;
    modalsInjected = true;

    const wrap = document.createElement('div');
    wrap.innerHTML = `
      <!-- Dress-Rail Quick Preview & Edition Picker Modal -->
      <div class="cart-scrim" id="cart-pdp-scrim" aria-hidden="true">
        <div class="cart-panel cart-pdp" role="dialog" aria-modal="true" aria-labelledby="cart-pdp-name">
          <button type="button" class="cart-x" data-cart-close aria-label="Close">
            <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M1.5 1.5l9 9M10.5 1.5l-9 9"/></svg>
          </button>
          <div class="cart-photo">
            <div class="cart-ph" id="cart-ph-cover"><img id="cart-img-cover" src="" alt="" /></div>
            <div class="cart-ph off" id="cart-ph-folio"><img id="cart-img-folio" src="" alt="" /></div>
            <div class="cart-views">
              <button type="button" aria-pressed="true" data-cart-view="cover" id="cart-btn-view-cover"></button>
              <button type="button" aria-pressed="false" data-cart-view="folio" id="cart-btn-view-folio"></button>
            </div>
          </div>
          <div class="cart-info">
            <div class="cart-mark" id="cart-pdp-msid"></div>
            <h2 id="cart-pdp-name"></h2>
            <div class="cart-price" id="cart-pdp-price"></div>
            <p class="cart-desc" id="cart-pdp-desc"></p>
            <div class="cart-lab" id="cart-pdp-tier-label"></div>
            <div class="cart-tiers" id="cart-pdp-tiers"></div>
            <div class="cart-hint" id="cart-pdp-hint"></div>
            <button type="button" class="cart-add" id="cart-pdp-add"></button>
            <details class="cart-details" id="cart-pdp-details">
              <summary id="cart-pdp-summary"></summary>
              <p id="cart-pdp-codicology"></p>
            </details>
            <div class="cart-tag" id="cart-pdp-tag"></div>
          </div>
        </div>
      </div>

      <!-- Dress-Rail Cart Bag Drawer -->
      <div class="cart-scrim" id="cart-bag-scrim" aria-hidden="true">
        <div class="cart-panel cart-bagp" role="dialog" aria-modal="true" aria-labelledby="cart-bag-title">
          <button type="button" class="cart-x" data-cart-close aria-label="Close">
            <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M1.5 1.5l9 9M10.5 1.5l-9 9"/></svg>
          </button>
          <div class="cart-bag-head">
            <h2 id="cart-bag-title"></h2>
            <span class="cart-bag-pill" id="cart-bag-pill-count">0</span>
          </div>
          <div class="cart-list" id="cart-bag-list"></div>
          <div class="cart-tot">
            <span id="cart-bag-subtotal-label"></span>
            <b id="cart-bag-subtotal">$0.00</b>
          </div>
          <div class="cart-bag-actions">
            <button type="button" class="cart-checkout-btn" id="cart-bag-checkout"></button>
            <button type="button" class="cart-secondary-btn" id="cart-bag-3d"></button>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(wrap);

    const pScrim = $('cart-pdp-scrim');
    const bScrim = $('cart-bag-scrim');

    document.querySelectorAll('[data-cart-close]').forEach(btn => {
      btn.addEventListener('click', closeAll);
    });
    [pScrim, bScrim].forEach(sc => {
      sc.addEventListener('click', e => {
        if (e.target === sc) closeAll();
      });
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && (pScrim.classList.contains('open') || bScrim.classList.contains('open'))) {
        closeAll();
      }
    });

    pScrim.querySelectorAll('[data-cart-view]').forEach(btn => {
      btn.addEventListener('click', () => setView(btn.dataset.cartView));
    });

    $('cart-pdp-add').addEventListener('click', () => {
      if (!curMsId) return;
      const addBtn = $('cart-pdp-add');
      const m = MANUSCRIPTS.find(x => x.ms_id === curMsId);
      const imgEl = curView === 'cover' ? $('cart-img-cover') : $('cart-img-folio');
      const startRect = imgEl ? imgEl.getBoundingClientRect() : null;
      const imgSrc = (m && m.cover_img) || 'assets/manuscripts/ms_hujjat_cover.jpg';

      addBtn.textContent = t().cart.inBag;
      addBtn.classList.add('done');
      addBtn.disabled = true;

      setTimeout(() => {
        closeAll();
        flyToCart(imgSrc, startRect).then(() => {
          upsertItem(curMsId, curTier);
        });
      }, reduce() ? 0 : 280);
    });

    $('cart-bag-checkout').addEventListener('click', () => {
      const firstId = cart[0]?.ms_id || 'MS-0001';
      const firstTier = cart[0]?.tier || 'standard';
      closeAll();
      state.orderSelectedMsId = firstId;
      state.orderTier = firstTier;
      navigate('order', firstId);
    });

    $('cart-bag-3d').addEventListener('click', () => {
      const firstId = cart[0]?.ms_id || null;
      closeAll();
      navigate('folio-room', null, firstId ? { openMsId: firstId } : {});
    });
  }

  function lockOpen(scrim) {
    document.body.classList.add('cart-dim');
    scrim.classList.add('open');
    scrim.setAttribute('aria-hidden', 'false');
    setTimeout(() => scrim.querySelector('.cart-x')?.focus({ preventScroll: true }), 60);
  }

  function closeAll() {
    [$('cart-pdp-scrim'), $('cart-bag-scrim')].forEach(sc => {
      if (!sc) return;
      sc.classList.remove('open');
      sc.setAttribute('aria-hidden', 'true');
    });
    document.body.classList.remove('cart-dim');
  }

  function setView(v) {
    curView = v;
    const pScrim = $('cart-pdp-scrim');
    if (!pScrim) return;
    pScrim.querySelectorAll('[data-cart-view]').forEach(b => {
      b.setAttribute('aria-pressed', b.dataset.cartView === v ? 'true' : 'false');
    });
    $('cart-ph-cover')?.classList.toggle('off', v !== 'cover');
    $('cart-ph-folio')?.classList.toggle('off', v !== 'folio');
  }

  function renderPdpTiers() {
    const box = $('cart-pdp-tiers');
    if (!box) return;
    box.innerHTML = '';
    TIERS_META.forEach(tm => {
      const obj = getTierObj(tm.id);
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = `${obj.short} · $${obj.priceUsd}`;
      b.setAttribute('aria-pressed', curTier === tm.id ? 'true' : 'false');
      b.addEventListener('click', () => {
        curTier = tm.id;
        box.querySelectorAll('button').forEach(q => q.setAttribute('aria-pressed', q === b ? 'true' : 'false'));
        const priceEl = $('cart-pdp-price');
        if (priceEl) priceEl.textContent = `$${obj.priceUsd}.00  (₹${obj.priceInr.toLocaleString()})`;
      });
      box.appendChild(b);
    });
  }

  function openQuickView(msId) {
    ensureModals();
    const m = MANUSCRIPTS.find(x => x.ms_id === msId) || MANUSCRIPTS[0];
    if (!m) return;
    curMsId = m.ms_id;
    const existing = cart.find(x => x.ms_id === m.ms_id);
    curTier = existing ? existing.tier : 'standard';

    const c = t().cart;
    const dir = state.lang === 'ar' ? 'rtl' : 'ltr';
    const panel = $('cart-pdp-scrim')?.querySelector('.cart-pdp');
    if (panel) panel.setAttribute('dir', dir);

    const coverImg = m.cover_img || 'assets/manuscripts/ms_hujjat_cover.jpg';
    const folioImg = (m.sample_folios && m.sample_folios[1]?.image) || (m.sample_folios && m.sample_folios[0]?.image) || coverImg;
    $('cart-img-cover').src = coverImg;
    $('cart-img-folio').src = folioImg;
    $('cart-btn-view-cover').textContent = c.coverView;
    $('cart-btn-view-folio').textContent = c.folioView;

    $('cart-pdp-msid').textContent = `${m.ms_id} · ${formatHijriCentury(m.hijri_century)}`;
    $('cart-pdp-name').textContent = loc(m, 'title');
    const tierObj = getTierObj(curTier);
    $('cart-pdp-price').textContent = `$${tierObj.priceUsd}.00  (₹${tierObj.priceInr.toLocaleString()})`;
    $('cart-pdp-desc').textContent = `${loc(m, 'author')} — ${loc(m, 'subject')} (${m.folios} ${t().stage.pagesLabel})`;
    $('cart-pdp-tier-label').textContent = c.chooseTier;
    $('cart-pdp-hint').textContent = c.tierHint;
    $('cart-pdp-summary').textContent = c.codicologySummary;
    $('cart-pdp-codicology').textContent = loc(m, 'codicology_notes');
    $('cart-pdp-tag').textContent = c.tagNote;

    const addBtn = $('cart-pdp-add');
    addBtn.textContent = c.putInBag;
    addBtn.classList.remove('done');
    addBtn.disabled = false;

    renderPdpTiers();
    setView('cover');
    $('cart-bag-scrim')?.classList.remove('open');
    lockOpen($('cart-pdp-scrim'));
  }

  /* Signature dress-rail.html curved parabolic flyToBag + bag squash-and-bounce */
  function flyToCart(imgSrc, startRect) {
    const bagBtn = $('header-shelf-btn');
    const bagCount = $('header-shelf-count');
    if (reduce() || !bagBtn || !startRect || !startRect.width || !document.body.animate) {
      return Promise.resolve();
    }

    const targetRect = bagBtn.getBoundingClientRect();
    if (!targetRect.width && !targetRect.height) return Promise.resolve();

    const clone = document.createElement('div');
    clone.className = 'cart-fly-clone';
    clone.innerHTML = `<img src="${escHtml(imgSrc)}" alt="" />`;
    clone.style.left = `${startRect.left}px`;
    clone.style.top = `${startRect.top}px`;
    clone.style.width = `${startRect.width}px`;
    clone.style.height = `${startRect.height}px`;
    document.body.appendChild(clone);

    const endScale = 0.16;
    const startCx = startRect.left + startRect.width / 2;
    const startCy = startRect.top + startRect.height / 2;
    const endCx = targetRect.left + targetRect.width / 2;
    const endCy = targetRect.top + targetRect.height / 2;
    const dx = endCx - startCx;
    const dy = endCy - startCy;

    const fly = clone.animate(
      [
        { transform: 'translate(0px, 0px) scale(1)', opacity: 1, offset: 0 },
        { transform: `translate(${dx * 0.08}px, -34px) scale(0.92)`, opacity: 1, offset: 0.2 },
        { transform: `translate(${dx * 0.45}px, ${dy * 0.22 - 20}px) scale(0.58)`, opacity: 0.96, offset: 0.48 },
        { transform: `translate(${dx * 0.85}px, ${dy * 0.72}px) scale(0.28)`, opacity: 0.92, offset: 0.76 },
        { transform: `translate(${dx}px, ${dy}px) scale(${endScale})`, opacity: 0.88, offset: 0.92 },
        { transform: `translate(${dx}px, ${dy + 8}px) scale(${endScale * 0.7})`, opacity: 0, offset: 1 }
      ],
      { duration: 760, easing: 'cubic-bezier(.45,.05,.55,.95)', fill: 'forwards' }
    );

    return fly.finished.then(() => {
      clone.remove();
      bagBtn.animate(
        [
          { transform: 'translateY(0) scale(1, 1)' },
          { transform: 'translateY(4px) scale(1.06, 0.94)', offset: 0.35 },
          { transform: 'translateY(-2px) scale(0.98, 1.02)', offset: 0.7 },
          { transform: 'none' }
        ],
        { duration: 420, easing: 'ease-out' }
      );
      if (bagCount) {
        bagCount.animate(
          [{ transform: 'scale(1)' }, { transform: 'scale(1.38)' }, { transform: 'scale(1)' }],
          { duration: 380, easing: 'ease-out' }
        );
      }
    }).catch(() => {
      clone.remove();
    });
  }

  function upsertItem(msId, tierId = 'standard') {
    const m = MANUSCRIPTS.find(x => x.ms_id === msId);
    if (!m) return;
    const idx = cart.findIndex(x => x.ms_id === msId);
    if (idx >= 0) {
      cart[idx].tier = tierId;
    } else {
      cart.push({ ms_id: msId, tier: tierId });
    }
    saveCart();
    syncUI();
    showToast(t().cart.addedToast.replace('{t}', loc(m, 'title')));
  }

  function addFromCard(msId, triggerEl, customImgSrc = null) {
    ensureModals();
    if (hasItem(msId)) {
      openBag();
      return;
    }
    const m = MANUSCRIPTS.find(x => x.ms_id === msId);
    if (!m) return;

    const card = triggerEl ? triggerEl.closest('article') : null;
    const imgEl = card ? card.querySelector('img') : triggerEl;
    const startRect = imgEl ? imgEl.getBoundingClientRect() : null;
    const imgSrc = customImgSrc || m.cover_img || 'assets/manuscripts/ms_hujjat_cover.jpg';

    if (triggerEl) {
      triggerEl.disabled = true;
    }
    flyToCart(imgSrc, startRect).then(() => {
      if (triggerEl) triggerEl.disabled = false;
      upsertItem(msId, 'standard');
    });
  }

  function renderBag() {
    ensureModals();
    const c = t().cart;
    const dir = state.lang === 'ar' ? 'rtl' : 'ltr';
    const panel = $('cart-bag-scrim')?.querySelector('.cart-bagp');
    if (panel) panel.setAttribute('dir', dir);

    $('cart-bag-title').textContent = c.bagTitle;
    $('cart-bag-pill-count').textContent = String(cart.length);
    $('cart-bag-subtotal-label').textContent = c.subtotal;
    $('cart-bag-checkout').textContent = c.checkout;
    $('cart-bag-3d').textContent = c.open3dRoom;

    const listEl = $('cart-bag-list');
    listEl.innerHTML = '';

    if (!cart.length) {
      listEl.innerHTML = `<div class="cart-empty">${escHtml(c.empty)}</div>`;
      $('cart-bag-subtotal').textContent = '$0.00';
      $('cart-bag-checkout').disabled = true;
      return;
    }

    $('cart-bag-checkout').disabled = false;
    let totalUsd = 0;

    cart.forEach((item, n) => {
      const m = MANUSCRIPTS.find(x => x.ms_id === item.ms_id);
      if (!m) return;
      const tier = getTierObj(item.tier);
      totalUsd += tier.priceUsd;
      const cover = m.cover_img || 'assets/manuscripts/ms_hujjat_cover.jpg';

      const row = document.createElement('div');
      row.className = 'cart-row';
      row.innerHTML = `
        <button type="button" class="cart-thumb" title="${escHtml(c.inspect)}">
          <img src="${escHtml(cover)}" alt="${escHtml(loc(m, 'title'))}" />
        </button>
        <div class="cart-row-body">
          <div class="cart-nm">${escHtml(loc(m, 'title'))}</div>
          <div class="cart-mt">${escHtml(m.ms_id)} · ${escHtml(loc(m, 'author'))}</div>
          <div class="cart-tier-pills">
            ${TIERS_META.map(tm => {
              const tObj = getTierObj(tm.id);
              const active = tm.id === item.tier;
              return `<button type="button" data-row-tier="${tm.id}" class="${active ? 'on' : ''}">${escHtml(tObj.short)}</button>`;
            }).join('')}
          </div>
          <div class="cart-pr">$${tier.priceUsd}.00 <small>(₹${tier.priceInr.toLocaleString()})</small></div>
        </div>
        <div class="cart-row-acts">
          <button type="button" class="cart-rm">${escHtml(c.remove)}</button>
          <button type="button" class="cart-inspect">${escHtml(c.inspect)} ↗</button>
        </div>
      `;

      row.querySelector('.cart-thumb').addEventListener('click', () => {
        closeAll();
        navigate('manuscript-detail', m.ms_id);
      });
      row.querySelector('.cart-inspect').addEventListener('click', () => {
        closeAll();
        navigate('manuscript-detail', m.ms_id);
      });
      row.querySelectorAll('[data-row-tier]').forEach(btn => {
        btn.addEventListener('click', () => {
          cart[n].tier = btn.dataset.rowTier;
          saveCart();
          renderBag();
        });
      });
      row.querySelector('.cart-rm').addEventListener('click', () => {
        cart.splice(n, 1);
        saveCart();
        syncUI();
        renderBag();
        showToast(c.removedToast);
      });

      listEl.appendChild(row);
    });

    $('cart-bag-subtotal').textContent = `$${totalUsd.toFixed(2)}`;
  }

  function openBag() {
    ensureModals();
    $('cart-pdp-scrim')?.classList.remove('open');
    $('cart-pdp-scrim')?.setAttribute('aria-hidden', 'true');
    renderBag();
    lockOpen($('cart-bag-scrim'));
  }

  function init() {
    loadCart();
    ensureModals();
    syncUI();
  }

  return {
    init,
    syncUI,
    hasItem,
    addFromCard,
    openQuickView,
    openBag,
    closeAll
  };
})();
