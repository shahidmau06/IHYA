// =========================================================================
// SCHOLARS CURVED KINETIC MARQUEE (ADAPTED FROM CUSTOM-SPACES.HTML)
// =========================================================================
const ScholarsMarquee = (() => {
  let rafId = null;
  let off = 0;
  let vel = 0;
  let drag = false;
  let dragMoved = false;
  let hovered = false;
  let sx = 0, so = 0, lx = 0, lt = 0;
  const SPEED = 0.72;

  function getScholarCover(scholarId) {
    const linked = MANUSCRIPTS.find(m => m.scholar_id === scholarId && m.cover_img);
    return linked ? linked.cover_img : 'assets/manuscripts/ms_hujjat_cover.jpg';
  }

  function renderSlideCard(s) {
    const u = t().sch;
    const linkedCount = MANUSCRIPTS.filter(m => m.scholar_id === s.scholar_id).length;
    const coverImg = getScholarCover(s.scholar_id);
    const dir = state.lang === 'ar' ? 'rtl' : 'ltr';

    return `
      <article class="sch-slide motion-frame" data-scholar-id="${escHtml(s.scholar_id)}" dir="${dir}">
        <div>
          <div class="sch-slide-cover">
            <img src="${escHtml(coverImg)}" alt="${escHtml(loc(s, 'known_as'))}" draggable="false" />
            <div class="absolute top-3 start-3 z-10 w-10 h-10 rounded-xl bg-parchment/95 border border-antiqueGold/60 text-emeraldDeep flex items-center justify-center font-heading font-bold text-lg shadow-sm">
              ${escHtml(loc(s, 'known_as').charAt(0))}
            </div>
            <div class="absolute top-3 end-3 z-10">
              <span class="px-2.5 py-1 rounded-lg bg-ivoryBg/95 border border-emerald-200 text-emeraldDeep text-[11px] font-bold shadow-sm">
                ${formatHijriCentury(s.hijri_century)}
              </span>
            </div>
            <div class="absolute bottom-2.5 start-3 end-3 z-10 flex items-center justify-between text-[11px] text-ivoryBg/95 font-semibold">
              <span class="truncate">${escHtml(loc(s, 'region'))}</span>
              <span class="font-mono text-antiqueGoldLight">${escHtml(s.scholar_id)}</span>
            </div>
          </div>

          <div class="p-5 space-y-2.5">
            <div>
              <h3 class="font-heading text-xl font-bold text-emeraldDeep leading-snug">
                ${escHtml(loc(s, 'known_as'))}
              </h3>
              <div class="text-xs text-slateMuted mt-1">${escHtml(loc(s, 'death'))} • ${escHtml(loc(s, 'specialty'))}</div>
            </div>

            <p class="text-xs sm:text-sm text-slateMuted leading-relaxed line-clamp-4">
              ${escHtml(loc(s, 'bio_short'))}
            </p>
          </div>
        </div>

        <div class="px-5 py-3.5 bg-parchment/40 border-t border-borderSubtle flex items-center justify-between gap-2 text-xs">
          <span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-parchment text-emeraldDeep font-semibold border border-borderSubtle/70">
            <i data-lucide="scroll-text" class="w-3.5 h-3.5 text-antiqueGold"></i>
            ${linkedCount} ${u.linkedMsBadge}
          </span>
          <button
            type="button"
            class="sch-open-bio inline-flex items-center gap-1 font-bold text-emeraldDeep hover:text-antiqueGold transition"
            data-scholar-id="${escHtml(s.scholar_id)}"
          >
            <span>${u.viewBio}</span>
            <i data-lucide="arrow-up-right" class="w-3.5 h-3.5"></i>
          </button>
        </div>
      </article>
    `;
  }

  function getMarkup(list) {
    const isAr = state.lang === 'ar';
    const subText = isAr
      ? 'اسحب المسار يميناً أو يساراً لاستعراض تراجم أعلام علماء الهند، أو انقر على أي ترجمة لقراءة سيرته ومصنفاته ومخطوطاته.'
      : 'Drag the panoramic track left or right to browse prominent Indian Ulama, or click any portrait card to open their full biography and manuscripts.';

    return `
      <section class="sch-mq-wrap" id="sch-mq-wrap">
        <div class="sch-mask t" aria-hidden="true">
          <svg viewBox="0 0 1440 100" preserveAspectRatio="none">
            <path fill="#FBF9F4" d="M0 0H1440V42C1440 42 1200 100 720 100C240 100 0 42 0 42V0Z"></path>
          </svg>
        </div>

        <div class="sch-track" id="sch-track"></div>

        <div class="sch-mask b" aria-hidden="true">
          <svg viewBox="0 0 1440 100" preserveAspectRatio="none">
            <path fill="#FBF9F4" d="M0 100H1440V58C1440 58 1200 0 720 0C240 0 0 58 0 58V100Z"></path>
          </svg>
        </div>
      </section>

      <div class="sch-bottom-note">
        <p class="text-sm text-slateMuted leading-relaxed">${subText}</p>
        <div class="sch-bottom-ctas">
          <button type="button" onclick="setSchViewMode('grid')">${isAr ? 'التبديل إلى العرض الشبكي الكامل' : 'Switch to Full Grid View'}</button>
          <button type="button" onclick="navigate('manuscripts')">${isAr ? 'استعراض فهرس المخطوطات' : 'Explore Manuscripts Catalog'}</button>
        </div>
      </div>
    `;
  }

  function mount(list) {
    destroy();
    const tr = document.getElementById('sch-track');
    if (!tr || !list || !list.length) return;

    // Ensure enough cards for seamless infinite wrap even when filtered to 1-3 scholars
    let base = [...list];
    while (base.length < 6) {
      base = base.concat(list);
    }
    const doubled = base.concat(base);
    tr.innerHTML = doubled.map(renderSlideCard).join('');
    refreshIcons();

    off = 0;
    vel = 0;
    drag = false;
    dragMoved = false;
    hovered = false;

    const onDown = e => {
      drag = true;
      dragMoved = false;
      vel = 0;
      sx = lx = e.clientX;
      so = off;
      lt = performance.now();
      tr.classList.add('drag');
      try { tr.setPointerCapture(e.pointerId); } catch (_) {}
    };

    const onMove = e => {
      if (!drag) return;
      const n = performance.now();
      const dt = Math.max(n - lt, 1);
      vel = ((e.clientX - lx) / dt) * 16;
      lx = e.clientX;
      lt = n;
      if (Math.abs(e.clientX - sx) > 6) dragMoved = true;
      off = so + (e.clientX - sx);
    };

    const onUp = () => {
      drag = false;
      tr.classList.remove('drag');
      setTimeout(() => { dragMoved = false; }, 20);
    };

    tr.addEventListener('pointerdown', onDown);
    tr.addEventListener('pointermove', onMove);
    tr.addEventListener('pointerup', onUp);
    tr.addEventListener('pointercancel', onUp);
    tr.addEventListener('mouseenter', () => { hovered = true; });
    tr.addEventListener('mouseleave', () => { hovered = false; });

    tr.querySelectorAll('.sch-slide').forEach(card => {
      card.addEventListener('click', () => {
        if (dragMoved) return;
        const id = card.dataset.scholarId;
        if (id) navigate('scholar-detail', id);
      });
    });

    function tick() {
      const track = document.getElementById('sch-track');
      if (!track) {
        rafId = null;
        return;
      }
      const h = track.scrollWidth / 2;
      if (h > 0) {
        if (!drag) {
          if (Math.abs(vel) > 0.1) {
            off += vel;
            vel *= 0.95;
          } else if (!hovered) {
            vel = 0;
            off -= SPEED;
          }
        }
        if (off <= -h) off += h;
        if (off > 0) off -= h;
        track.style.transform = `translate3d(${off}px,0,0)`;
      }
      rafId = requestAnimationFrame(tick);
    }

    rafId = requestAnimationFrame(tick);
  }

  function destroy() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    drag = false;
    dragMoved = false;
    hovered = false;
  }

  return { getMarkup, mount, destroy };
})();
