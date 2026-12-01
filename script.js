/* ============================================================
   ELENA FERRER — PORTFOLIO SCRIPTS
   ============================================================ */

'use strict';

/* ── 1. DOM READY ── */
document.addEventListener('DOMContentLoaded', () => {
  initProgressBar();
  initHeader();
  initHamburger();
  initReveal();
  initHeroTitle();
  initHeroReel();
  initWhyMeCta();
  initVideoOverlays();
  initVideoExpand();
  initActiveNav();
  setYear();
});

/* ── 2. PROGRESS BAR ── */
function initProgressBar() {
  const bar = document.getElementById('progressBar');
  if (!bar) return;

  window.addEventListener('scroll', () => {
    const scrollTop = window.scrollY;
    const docHeight = document.documentElement.scrollHeight - window.innerHeight;
    const pct = docHeight > 0 ? (scrollTop / docHeight) * 100 : 0;
    bar.style.width = pct.toFixed(2) + '%';
  }, { passive: true });
}

/* ── 3. STICKY HEADER ── */
function initHeader() {
  const header = document.getElementById('siteHeader');
  if (!header) return;

  const onScroll = () => {
    header.classList.toggle('scrolled', window.scrollY > 10);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll(); // initial
}

/* ── 4. HAMBURGER MENU ── */
function initHamburger() {
  const btn  = document.getElementById('hamburger');
  const menu = document.getElementById('mobileMenu');
  if (!btn || !menu) return;

  const links = menu.querySelectorAll('.mob-link');

  const open  = () => {
    btn.classList.add('open');
    btn.setAttribute('aria-expanded', 'true');
    menu.classList.add('open');
    menu.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  };

  const close = () => {
    btn.classList.remove('open');
    btn.setAttribute('aria-expanded', 'false');
    menu.classList.remove('open');
    menu.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  };

  btn.addEventListener('click', () => {
    btn.classList.contains('open') ? close() : open();
  });

  links.forEach(link => link.addEventListener('click', close));

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') close();
  });
}

/* ── 5. SCROLL REVEAL ── */
function initReveal() {
  const els = document.querySelectorAll('.reveal');
  if (!els.length) return;

  if (!window.IntersectionObserver) {
    els.forEach(el => el.classList.add('visible'));
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry, i) => {
        if (entry.isIntersecting) {
          // Stagger siblings slightly
          const siblings = Array.from(entry.target.parentElement?.querySelectorAll('.reveal') || []);
          const idx = siblings.indexOf(entry.target);
          setTimeout(() => {
            entry.target.classList.add('visible');
          }, idx * 60);
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12, rootMargin: '0px 0px -48px 0px' }
  );

  els.forEach(el => observer.observe(el));
}

/* ── 6. HERO TITLE ENTRANCE ── */
function initHeroTitle() {
  // Small delay so CSS transition has time to hook in
  requestAnimationFrame(() => {
    setTimeout(() => {
      document.body.classList.add('loaded');
    }, 80);
  });
}

/* ── 6B. HERO AUTO-CYCLING VIDEO REEL ── */
function initHeroReel() {
  const reel = document.getElementById('heroReel');
  if (!reel) return;

  const videos    = Array.from(reel.querySelectorAll('.reel-video'));
  const segs      = Array.from(reel.querySelectorAll('.reel-progress-seg'));
  const tabs      = Array.from(reel.querySelectorAll('.reel-tab'));
  const counterEl = document.getElementById('reelCounter');
  const titleEl   = document.getElementById('reelTitle');
  const subEl     = document.getElementById('reelSub');
  const muteBtn   = document.getElementById('reelMuteBtn');
  const expandBtn = document.getElementById('reelExpandBtn');
  const nextBtn   = document.getElementById('reelNextBtn');

  if (!videos.length) return;

  const SLIDE_DURATION_MS = 7000; // Auto-advance every 7s while muted; full length if unmuted
  let current = 0;
  let isMuted = true;
  let rafId   = null;
  let startTs = null;

  function updateMuteIcons() {
    const iconMuted   = muteBtn?.querySelector('.icon-muted');
    const iconUnmuted = muteBtn?.querySelector('.icon-unmuted');
    if (iconMuted)   iconMuted.toggleAttribute('hidden', !isMuted);
    if (iconUnmuted) iconUnmuted.toggleAttribute('hidden', isMuted);
    muteBtn?.setAttribute('aria-label', isMuted ? 'Activar sonido del vídeo' : 'Silenciar vídeo');
  }

  function resetProgressBars(activeIndex) {
    segs.forEach((seg, i) => {
      const fill = seg.querySelector('.reel-progress-fill');
      seg.classList.toggle('done', i < activeIndex);
      seg.classList.toggle('active', i === activeIndex);
      if (fill) {
        fill.style.width = i < activeIndex ? '100%' : '0%';
      }
    });
  }

  function startProgressTimer() {
    cancelAnimationFrame(rafId);
    startTs = performance.now();

    const step = (now) => {
      const activeVideo = videos[current];
      const activeFill  = segs[current]?.querySelector('.reel-progress-fill');
      if (!activeFill) return;

      // If unmuted, sync progress bar to actual video duration; if muted, cycle every 7s
      let ratio = 0;
      if (!isMuted && activeVideo.duration > 0) {
        ratio = Math.min(activeVideo.currentTime / activeVideo.duration, 1);
      } else {
        ratio = Math.min((now - startTs) / SLIDE_DURATION_MS, 1);
      }

      activeFill.style.width = `${(ratio * 100).toFixed(1)}%`;

      if (isMuted && ratio >= 1) {
        goTo((current + 1) % videos.length);
        return;
      }

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
  }

  function goTo(index) {
    current = (index + videos.length) % videos.length;

    videos.forEach((vid, i) => {
      const isActive = i === current;
      vid.classList.toggle('active', isActive);
      vid.muted = isMuted;
      if (isActive) {
        vid.currentTime = 0;
        vid.play().catch(() => {});
      } else {
        vid.pause();
      }
    });

    tabs.forEach((tab, i) => {
      const isActive = i === current;
      tab.classList.toggle('active', isActive);
      tab.setAttribute('aria-selected', String(isActive));
    });

    const activeVid = videos[current];
    if (counterEl) counterEl.textContent = `0${current + 1} / 0${videos.length}`;
    if (titleEl)   titleEl.textContent   = activeVid.dataset.title || '';
    if (subEl)     subEl.textContent     = activeVid.dataset.sub || '';

    resetProgressBars(current);
    startProgressTimer();
  }

  // Advance automatically when a video ends (especially when unmuted)
  videos.forEach((vid, i) => {
    vid.addEventListener('ended', () => {
      if (i === current) goTo((current + 1) % videos.length);
    });
  });

  // Tab & progress segment clicks
  tabs.forEach(tab => {
    tab.addEventListener('click', () => goTo(Number(tab.dataset.index)));
  });
  segs.forEach(seg => {
    seg.addEventListener('click', () => goTo(Number(seg.dataset.index)));
  });

  // Next button
  nextBtn?.addEventListener('click', () => goTo((current + 1) % videos.length));

  // Mute / unmute toggle
  muteBtn?.addEventListener('click', () => {
    isMuted = !isMuted;
    videos[current].muted = isMuted;
    updateMuteIcons();
    startProgressTimer();
  });

  // Expand button → open existing lightbox modal with active video
  expandBtn?.addEventListener('click', () => {
    const activeVid = videos[current];
    const modal      = document.getElementById('modal');
    const modalVideo = document.getElementById('modalVideo');
    const modalTitle = document.getElementById('modalTitle');
    if (!modal || !modalVideo) return;

    modalTitle.textContent = activeVid.dataset.title || '';
    modalVideo.src = activeVid.getAttribute('src') || '';
    modal.removeAttribute('hidden');
    document.body.style.overflow = 'hidden';
    modalVideo.play().catch(() => {});
  });

  // Pause hero reel while off-screen to save CPU
  if (window.IntersectionObserver) {
    const obs = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          videos[current].play().catch(() => {});
          startProgressTimer();
        } else {
          videos[current].pause();
          cancelAnimationFrame(rafId);
        }
      });
    }, { threshold: 0.25 });
    obs.observe(reel);
  }

  updateMuteIcons();
  goTo(0);
}

/* ── 6C. OPEN AI ASSISTANT FROM WHY-ME CTA ── */
function initWhyMeCta() {
  const btn = document.getElementById('openAiFromWhy');
  if (!btn) return;
  btn.addEventListener('click', () => {
    const fab = document.getElementById('chatFab');
    if (fab) fab.click();
  });
}

/* ── 7. VIDEO PLAY BUTTON OVERLAYS ── */
function initVideoOverlays() {
  document.querySelectorAll('.video-frame').forEach(frame => {
    const video   = frame.querySelector('.vid');
    const overlay = frame.querySelector('.video-overlay');
    const playBtn = frame.querySelector('.play-btn');
    if (!video) return;

    // Click on play button → start video
    playBtn?.addEventListener('click', () => {
      video.play();
    });

    // Hide overlay while playing
    video.addEventListener('play', () => {
      frame.classList.add('playing');
      if (overlay) overlay.style.opacity = '0';
    });

    video.addEventListener('pause', () => {
      frame.classList.remove('playing');
      if (overlay) overlay.style.opacity = '1';
    });

    video.addEventListener('ended', () => {
      frame.classList.remove('playing');
      if (overlay) overlay.style.opacity = '1';
    });
  });
}

/* ── 8. VIDEO LIGHTBOX / EXPAND ── */
function initVideoExpand() {
  const modal      = document.getElementById('modal');
  const backdrop   = document.getElementById('modalBackdrop');
  const closeBtn   = document.getElementById('modalClose');
  const modalVideo = document.getElementById('modalVideo');
  const modalTitle = document.getElementById('modalTitle');

  if (!modal || !modalVideo) return;

  const openModal = (src, title) => {
    modalTitle.textContent = title || '';
    modalVideo.src = src;
    modal.removeAttribute('hidden');
    document.body.style.overflow = 'hidden';
    modalVideo.focus();
  };

  const closeModal = () => {
    modalVideo.pause();
    modalVideo.src = '';
    modal.setAttribute('hidden', '');
    document.body.style.overflow = '';
  };

  // Expand buttons
  document.querySelectorAll('.expand-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const src   = btn.dataset.src;
      const title = btn.dataset.title;
      openModal(src, title);
    });
  });

  closeBtn?.addEventListener('click', closeModal);
  backdrop?.addEventListener('click', closeModal);

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !modal.hasAttribute('hidden')) {
      closeModal();
    }
  });
}

/* ── 9. ACTIVE NAV LINK (SCROLLSPY) ── */
function initActiveNav() {
  const sections = document.querySelectorAll('section[id], footer[id]');
  const navLinks = document.querySelectorAll('.nav-link[data-section]');
  if (!navLinks.length || !sections.length) return;

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          navLinks.forEach(link => {
            link.classList.toggle('active', link.dataset.section === entry.target.id);
          });
        }
      });
    },
    { threshold: 0.4 }
  );

  sections.forEach(s => observer.observe(s));
}

/* ── 10. FOOTER YEAR ── */
function setYear() {
  const el = document.getElementById('year');
  if (el) el.textContent = new Date().getFullYear();
}
