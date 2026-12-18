// =========================================================================
// UNIFIED ARCHIVAL MOTION-FRAME & GLOBAL SHELF CONTROLLER
// =========================================================================
const MotionFrames = (() => {
  const SHELF_KEY = 'ihya_manuscript_shelf_v1';
  let observer = null;
  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');

  function getShelfIds() {
    try {
      const parsed = JSON.parse(localStorage.getItem(SHELF_KEY) || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function hasBookmark(msId) {
    return getShelfIds().includes(msId);
  }

  function syncGlobalShelfBadge() {
    if (typeof ArchivalCart !== 'undefined') {
      ArchivalCart.syncUI();
      return;
    }
    const count = getShelfIds().length;
    const badge = document.getElementById('header-shelf-count');
    if (badge) badge.textContent = String(count);
  }

  function toggleBookmark(msId) {
    const ids = new Set(getShelfIds());
    const m = MANUSCRIPTS.find(x => x.ms_id === msId);
    if (!m) return;
    if (ids.has(msId)) {
      ids.delete(msId);
      showToast(t().stage.removedToast);
    } else {
      ids.add(msId);
      showToast(t().stage.addedToast.replace('{t}', loc(m, 'title')));
    }
    try {
      localStorage.setItem(SHELF_KEY, JSON.stringify([...ids]));
    } catch {}
    syncGlobalShelfBadge();

    // Update bookmark buttons in DOM without jarring scroll
    document.querySelectorAll(`[data-bookmark-ms="${msId}"]`).forEach(btn => {
      const saved = ids.has(msId);
      btn.classList.toggle('bg-emeraldDeep', saved);
      btn.classList.toggle('text-antiqueGoldLight', saved);
      btn.classList.toggle('border-emeraldDeep', saved);
      btn.classList.toggle('bg-white/95', !saved);
      btn.classList.toggle('text-emeraldDeep', !saved);
      btn.setAttribute('aria-pressed', saved ? 'true' : 'false');
    });
  }

  function bindFrames() {
    if (observer) observer.disconnect();

    const reveals = [...document.querySelectorAll('[data-reveal]')];
    if (reduce?.matches || !('IntersectionObserver' in window)) {
      reveals.forEach(el => el.classList.add('is-revealed'));
    } else {
      observer = new IntersectionObserver(
        entries => {
          entries.forEach(entry => {
            if (!entry.isIntersecting) return;
            const el = entry.target;
            const idx = parseInt(el.dataset.revealDelay || '0', 10);
            const delayMs = Math.min(idx, 10) * 65;
            el.style.transitionDelay = `${delayMs}ms`;
            el.style.animationDelay = `${delayMs}ms`;
            el.classList.add('is-revealed');
            setTimeout(() => {
              el.style.transitionDelay = '';
            }, delayMs + 750);
            observer.unobserve(el);
          });
        },
        { threshold: 0.08, rootMargin: '0px 0px -24px 0px' }
      );
      reveals.forEach((el, i) => {
        if (!el.dataset.revealDelay) el.dataset.revealDelay = String(i % 6);
        observer.observe(el);
      });
    }

    // Bind 3D pointer tilt & golden lantern highlight on every .motion-frame and .sch-3d-frame
    if (reduce?.matches) return;
    document.querySelectorAll('.motion-frame, .sch-3d-frame').forEach(frame => {
      if (frame.dataset.mfBound) return;
      frame.dataset.mfBound = '1';
      const isCaseFrame = frame.classList.contains('sch-3d-frame');
      const persp = isCaseFrame ? 1100 : 900;
      const lift = isCaseFrame ? -5 : -4;
      const maxTilt = isCaseFrame ? 7.2 : 5.2;

      frame.addEventListener('pointermove', e => {
        if (e.pointerType && e.pointerType !== 'mouse') return;
        const r = frame.getBoundingClientRect();
        if (!r.width || !r.height) return;
        const x = e.clientX - r.left;
        const y = e.clientY - r.top;
        const nx = (x / r.width) - 0.5;
        const ny = (y / r.height) - 0.5;
        const rx = (-ny * maxTilt).toFixed(2);
        const ry = (nx * maxTilt).toFixed(2);
        frame.style.setProperty('--fx', `${x.toFixed(1)}px`);
        frame.style.setProperty('--fy', `${y.toFixed(1)}px`);
        frame.style.setProperty('--mf-glow', '1');
        frame.style.transform = `perspective(${persp}px) translateY(${lift}px) rotateX(${rx}deg) rotateY(${ry}deg)`;
      });

      frame.addEventListener('pointerleave', () => {
        frame.style.setProperty('--mf-glow', '0');
        frame.style.transform = '';
      });
    });
  }

  return {
    bindFrames,
    toggleBookmark,
    hasBookmark,
    syncGlobalShelfBadge
  };
})();
