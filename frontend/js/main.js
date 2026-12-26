// Elite Drone Service - Main Client Logic
document.documentElement.classList.add('js-enabled');

// Toast Notification Utility
function showToast(message, type = 'info') {
  let container = document.querySelector('.toast-container');
  if (!container) {
    container = document.createElement('div');
    container.className = 'toast-container';
    document.body.appendChild(container);
  }

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  
  let icon = '<span style="font-weight: bold; color: var(--primary-light);">[i]</span>';
  if (type === 'success') icon = '<span style="font-weight: bold; color: #10b981;">&check;</span>';
  if (type === 'error') icon = '<span style="font-weight: bold; color: #ef4444;">&times;</span>';

  toast.innerHTML = `<span>${icon}</span> <div>${message}</div>`;
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(100%)';
    toast.style.transition = 'all 0.3s ease-out';
    setTimeout(() => toast.remove(), 300);
  }, 4000);
}
window.showToast = showToast;

// Lightbox Modal Controller
const Lightbox = {
  modal: null,
  container: null,
  title: null,
  caption: null,

  init() {
    this.modal = document.getElementById('lightbox-modal');
    this.container = document.getElementById('lightbox-media');
    this.title = document.getElementById('lightbox-title');
    this.caption = document.getElementById('lightbox-caption');

    if (!this.modal) return;

    const closeBtn = document.getElementById('lightbox-close');
    if (closeBtn) {
      closeBtn.addEventListener('click', () => this.close());
    }

    this.modal.addEventListener('click', (e) => {
      if (e.target === this.modal) this.close();
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.modal.classList.contains('active')) {
        this.close();
      }
    });
  },

  open(mediaUrl, mediaType, itemTitle, itemDescription, isLogo = false) {
    if (!this.modal || !this.container) return;

    const modalBox = this.modal.querySelector('.modal-box');
    if (modalBox) {
      if (isLogo) {
        modalBox.classList.add('logo-preview-mode');
      } else {
        modalBox.classList.remove('logo-preview-mode');
      }
    }

    this.container.innerHTML = '';
    if (mediaType === 'video') {
      const video = document.createElement('video');
      video.src = mediaUrl;
      video.controls = true;
      video.autoplay = true;
      video.style.width = '100%';
      video.style.maxHeight = '65vh';
      this.container.appendChild(video);
    } else {
      const img = document.createElement('img');
      img.src = mediaUrl;
      img.alt = itemTitle || 'Drone Capture';
      if (isLogo) {
        img.className = 'lightbox-logo-img';
      } else {
        img.style.maxWidth = '100%';
        img.style.maxHeight = '65vh';
      }
      this.container.appendChild(img);
    }

    if (this.title) this.title.textContent = itemTitle || 'Elite Drone Showcase';
    if (this.caption) this.caption.textContent = itemDescription || 'Aerial cinematography by Elite Drone Service certified pilots.';

    this.modal.classList.add('active');
    document.body.style.overflow = 'hidden';
  },

  close() {
    if (!this.modal) return;
    this.modal.classList.remove('active');
    const modalBox = this.modal.querySelector('.modal-box');
    if (modalBox) modalBox.classList.remove('logo-preview-mode');
    if (this.container) this.container.innerHTML = '';
    document.body.style.overflow = 'auto';
  }
};
window.Lightbox = Lightbox;

// DOM Initialization
document.addEventListener('DOMContentLoaded', () => {
  Lightbox.init();

  // Interactive Brand Logo Preview (touch/click to preview official Logo)
  const brandLogo = document.querySelector('.brand-logo');
  const brandLogoImg = document.querySelector('.brand-logo-img');
  
  function triggerLogoModal(e) {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (window.Lightbox) {
      window.Lightbox.open(
        'images/logo.png',
        'image',
        '',
        '',
        true
      );
    }
  }
  window.triggerLogoModal = triggerLogoModal;

  if (brandLogoImg) {
    brandLogoImg.style.cursor = 'pointer';
    brandLogoImg.setAttribute('title', 'Touch to view Elite Drone Logo');
    brandLogoImg.addEventListener('click', triggerLogoModal);
  }

  // On index.html, clicking the brand logo also opens the preview
  const isIndexPage = window.location.pathname.endsWith('index.html') || window.location.pathname === '/' || window.location.pathname === '';
  if (isIndexPage && brandLogo) {
    brandLogo.setAttribute('title', 'Touch to view Elite Drone Logo');
    brandLogo.addEventListener('click', (e) => {
      triggerLogoModal(e);
    });
  }

  // 1. Header scroll effect
  const header = document.querySelector('.site-header');
  window.addEventListener('scroll', () => {
    if (window.scrollY > 40) {
      header?.classList.add('scrolled');
    } else {
      header?.classList.remove('scrolled');
    }
  });

  // 2. Mobile Navigation Toggle (Slide-down Action Drawer for Login/Register/Book/Dashboard)
  const navToggle = document.getElementById('nav-toggle');
  const navActions = document.querySelector('.nav-actions');
  const navLinks = document.querySelector('.nav-links');

  function closeMobileMenu() {
    if (!navActions) return;
    navActions.classList.remove('mobile-open');
    if (navToggle) {
      navToggle.setAttribute('aria-expanded', 'false');
      navToggle.textContent = '☰';
    }
  }

  if (navToggle && navActions) {
    navToggle.addEventListener('click', (e) => {
      e.stopPropagation();
      const willOpen = !navActions.classList.contains('mobile-open');
      navActions.classList.toggle('mobile-open', willOpen);
      navToggle.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
      navToggle.textContent = willOpen ? '✕' : '☰';
    });

    // Close menu when clicking any action link/button inside it
    navActions.addEventListener('click', (e) => {
      if (e.target.closest('a, button')) {
        closeMobileMenu();
      }
    });

    // Close on outside tap
    document.addEventListener('click', (e) => {
      if (
        navActions.classList.contains('mobile-open') &&
        !navActions.contains(e.target) &&
        !navToggle.contains(e.target)
      ) {
        closeMobileMenu();
      }
    });

    // Close on Escape key
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && navActions.classList.contains('mobile-open')) {
        closeMobileMenu();
        navToggle.focus();
      }
    });

    // Reset on resize to desktop
    window.addEventListener('resize', () => {
      if (window.innerWidth > 960 && navActions.classList.contains('mobile-open')) {
        closeMobileMenu();
      }
    });
  }

  // Smooth scroll offset for second-row nav links
  if (navLinks) {
    navLinks.querySelectorAll('a[href^="#"]').forEach(link => {
      link.addEventListener('click', () => {
        closeMobileMenu();
      });
    });
  }

  // 3. Scrollspy: dynamically update active navbar link as user scrolls
  initScrollspy();

  // 3b. Scroll-reveal animations (IntersectionObserver)
  initScrollReveal();

  // 4. Load Dynamic Services if container exists
  const servicesContainer = document.getElementById('services-container');
  if (servicesContainer) {
    loadServicesOverview(servicesContainer);
  }

  // 4. Load Featured Portfolio if container exists
  const portfolioContainer = document.getElementById('portfolio-container');
  if (portfolioContainer) {
    loadFeaturedPortfolio(portfolioContainer);
  }

  // 5. Initialize Live Journey Stats
  initLiveJourneyStats();

  // 6. Handle Consultation Form Submission
  const consultForm = document.getElementById('quick-inquiry-form');
  if (consultForm) {
    consultForm.addEventListener('submit', (e) => {
      e.preventDefault();
      showToast('Thank you! Our flight director will contact you within 2 hours.', 'success');
      consultForm.reset();
    });
  }
});

// Fetch and render services overview
async function loadServicesOverview(container) {
  try {
    const res = await API.get('/api/services');
    if (res.success && res.data && res.data.length > 0) {
      container.classList.add('services-grid-5');
      container.innerHTML = res.data.map(svc => {
        const numFormatted = String(svc.badge || svc.display_order || '01').padStart(2, '0');
        const emoji = svc.emoji || '🚁';

        return `
          <div class="service-card">
            <div class="service-card-header">
              <div class="service-emoji-box">${emoji}</div>
              <span class="service-card-num">${numFormatted}</span>
            </div>
            <h3>${escapeHtml(svc.name)}</h3>
            <p>${escapeHtml(svc.short_description)}</p>
            <div class="service-card-action">
              <a href="booking.html?service=${svc.slug}" class="btn btn-outline-gold btn-sm" style="width: 100%;">
                Book Shoot →
              </a>
            </div>
          </div>
        `;
      }).join('');
    }
  } catch (err) {
    console.warn('Using pre-rendered services fallback');
  }
}

// Fetch and render portfolio items with category filtering
let allGalleryItems = [];
async function loadFeaturedPortfolio(container) {
  try {
    const res = await API.get('/api/gallery');
    if (res.success && res.data && res.data.length > 0) {
      allGalleryItems = res.data;
      renderPortfolioItems(container, allGalleryItems.slice(0, 4));
      setupPortfolioFilters(container);
    }
  } catch (err) {
    console.warn('Using pre-rendered portfolio fallback');
  }
}

function renderPortfolioItems(container, items) {
  container.innerHTML = items.map(item => `
    <div class="portfolio-card" onclick="Lightbox.open('${item.media_url}', '${item.media_type}', '${escapeHtml(item.title)}', '${escapeHtml(item.description || '')}')">
      <div class="portfolio-img-wrap">
        <img src="${item.thumbnail_url || item.media_url}" alt="${escapeHtml(item.title)}" loading="lazy">
      </div>
      <div class="portfolio-content">
        <h4 class="portfolio-title">${escapeHtml(item.title)}</h4>
        ${item.description ? `<p class="portfolio-desc">${escapeHtml(item.description)}</p>` : ''}
      </div>
    </div>
  `).join('');
}

function setupPortfolioFilters(container) {
  const filterBtns = document.querySelectorAll('.filter-btn');
  filterBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      filterBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');

      const category = btn.dataset.filter;
      if (category === 'all') {
        renderPortfolioItems(container, allGalleryItems.slice(0, 4));
      } else {
        const filtered = allGalleryItems.filter(item => item.category === category);
        renderPortfolioItems(container, filtered);
      }
    });
  });
}

function escapeHtml(text) {
  if (!text) return '';
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

// ==========================================================================
// SCROLLSPY & HORIZONTAL NAV STRIP AUTO-CENTERING
// ==========================================================================
function initScrollspy() {
  const navStrip = document.querySelector('.nav-links');
  const navAnchorLinks = Array.from(document.querySelectorAll('.nav-links a[href^="#"]'));
  if (!navStrip || navAnchorLinks.length === 0) return;

  const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const sections = navAnchorLinks
    .map(link => {
      const id = link.getAttribute('href').replace('#', '');
      const el = document.getElementById(id);
      return el ? { id, el, link } : null;
    })
    .filter(Boolean);

  if (sections.length === 0) return;

  let currentActiveId = null;

  function updateStripEdgeFades() {
    if (window.innerWidth >= 768) {
      navStrip.classList.remove('can-scroll-left', 'can-scroll-right');
      return;
    }
    const maxScroll = navStrip.scrollWidth - navStrip.clientWidth;
    navStrip.classList.toggle('can-scroll-left', navStrip.scrollLeft > 6);
    navStrip.classList.toggle('can-scroll-right', maxScroll > 6 && navStrip.scrollLeft < maxScroll - 6);
  }

  function centerNavItem(link) {
    if (window.innerWidth >= 768 || !link) return;
    const stripRect = navStrip.getBoundingClientRect();
    const linkRect = link.getBoundingClientRect();
    const targetLeft = navStrip.scrollLeft + (linkRect.left - stripRect.left) - (stripRect.width / 2) + (linkRect.width / 2);
    navStrip.scrollTo({
      left: Math.max(0, targetLeft),
      behavior: prefersReduced ? 'auto' : 'smooth'
    });
  }

  function setActive(activeId, shouldCenter = true) {
    if (!activeId || currentActiveId === activeId) return;
    currentActiveId = activeId;

    let activeLink = null;
    sections.forEach(({ id, link }) => {
      if (id === activeId) {
        link.classList.add('active');
        link.setAttribute('aria-current', 'true');
        activeLink = link;
      } else {
        link.classList.remove('active');
        link.removeAttribute('aria-current');
      }
    });

    if (shouldCenter && activeLink) {
      centerNavItem(activeLink);
    }
  }

  function updateActiveSection() {
    const scrollY = window.scrollY;
    const windowHeight = window.innerHeight;
    const docHeight = document.documentElement.scrollHeight;

    if (scrollY + windowHeight >= docHeight - 80) {
      setActive(sections[sections.length - 1].id);
      return;
    }

    const threshold = window.innerWidth <= 960 ? 150 : 130;
    let currentId = sections[0].id;
    for (let i = 0; i < sections.length; i++) {
      const rect = sections[i].el.getBoundingClientRect();
      if (rect.top <= threshold) {
        currentId = sections[i].id;
      }
    }
    setActive(currentId);
  }

  // IntersectionObserver for sections + scroll fallback for tall sections
  if ('IntersectionObserver' in window) {
    const secObserver = new IntersectionObserver((entries) => {
      const visible = entries
        .filter(e => e.isIntersecting)
        .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
      if (visible.length > 0) {
        setActive(visible[0].target.id);
      }
    }, {
      rootMargin: '-25% 0px -55% 0px',
      threshold: [0, 0.15, 0.4]
    });
    sections.forEach(({ el }) => secObserver.observe(el));
  }

  // Smooth click handler on anchor links
  navAnchorLinks.forEach(link => {
    link.addEventListener('click', () => {
      const targetId = link.getAttribute('href').replace('#', '');
      setActive(targetId, true);
    });
  });

  navStrip.addEventListener('scroll', updateStripEdgeFades, { passive: true });
  window.addEventListener('resize', () => {
    updateStripEdgeFades();
    const activeLink = navStrip.querySelector('.nav-link.active');
    if (activeLink) centerNavItem(activeLink);
  });

  let ticking = false;
  window.addEventListener('scroll', () => {
    if (!ticking) {
      window.requestAnimationFrame(() => {
        updateActiveSection();
        ticking = false;
      });
      ticking = true;
    }
  }, { passive: true });

  updateStripEdgeFades();

  // Handle URL hash on initial load
  if (window.location.hash) {
    const hashId = window.location.hash.replace('#', '');
    if (sections.some(s => s.id === hashId)) {
      setActive(hashId);
    }
  }

  // Run on initial render
  updateActiveSection();
  setTimeout(updateActiveSection, 300);
}

// ==========================================================================
// REAL-TIME JOURNEY STATS CONTROLLER
// ==========================================================================
function initLiveJourneyStats() {
  const usersEl = document.getElementById('stat-registered-users');
  if (!usersEl) return;

  let hasAnimated = false;
  const runAnimation = async () => {
    if (hasAnimated) return;
    hasAnimated = true;

    try {
      const res = await API.get('/api/stats');
      if (res && res.success && res.data) {
        animateStatNumber('stat-registered-users', res.data.registeredUsers, '+');
        animateStatNumber('stat-projects-completed', res.data.projectsCompleted, '+');
        animateStatNumber('stat-aerial-works', res.data.aerialWorks, '+');
        animateStatNumber('stat-passion-rate', res.data.passionRate, '%');
        return;
      }
    } catch (e) {
      console.warn('Real-time stats fallback applied:', e);
    }

    // Default baseline fallback
    animateStatNumber('stat-registered-users', 24, '+');
    animateStatNumber('stat-projects-completed', 21, '+');
    animateStatNumber('stat-aerial-works', 5, '+');
    animateStatNumber('stat-passion-rate', 100, '%');
  };

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          runAnimation();
          observer.disconnect();
        }
      });
    }, { threshold: 0.15 });

    const statsGrid = document.querySelector('.journey-stats-grid');
    if (statsGrid) observer.observe(statsGrid);
    else runAnimation();
  } else {
    runAnimation();
  }
}

function initScrollReveal() {
  document.querySelectorAll('.section-header, .service-card, .portfolio-card, .feature-card, .process-step, .testimonial-card, .contact-section-grid > *').forEach(el => {
    if (!el.classList.contains('reveal') && !el.classList.contains('reveal-side')) {
      el.classList.add('reveal');
    }
  });
  document.querySelectorAll('.about-grid > *:last-child').forEach(el => {
    el.classList.remove('reveal');
    el.classList.add('reveal-side');
  });

  const targets = document.querySelectorAll('.reveal, .reveal-side');
  if (!targets.length) return;

  const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (prefersReduced || !('IntersectionObserver' in window)) {
    targets.forEach(el => el.classList.add('is-visible'));
    return;
  }

  // Apply light stagger within sibling groups
  document.querySelectorAll('.services-grid, .portfolio-grid, .features-grid, .process-grid, .testimonials-grid, .journey-stats-grid').forEach(group => {
    const items = group.querySelectorAll('.reveal, .reveal-side');
    items.forEach((item, idx) => {
      item.style.transitionDelay = `${(idx % 6) * 100}ms`;
    });
  });

  const observer = new IntersectionObserver((entries, obs) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        obs.unobserve(entry.target);
      }
    });
  }, {
    threshold: 0.12,
    rootMargin: '0px 0px -30px 0px'
  });

  targets.forEach(el => observer.observe(el));
}

function animateStatNumber(id, target, suffix = '') {
  const el = document.getElementById(id);
  if (!el) return;
  const numTarget = parseInt(target, 10) || 0;
  if (numTarget <= 0) {
    el.textContent = `0${suffix}`;
    return;
  }

  const duration = 1600;
  const frameRate = 30;
  const totalFrames = Math.max(1, Math.round(duration / (1000 / frameRate)));
  let frame = 0;

  const timer = setInterval(() => {
    frame++;
    const progress = frame / totalFrames;
    const easeProgress = 1 - Math.pow(1 - progress, 3);
    const current = Math.round(numTarget * easeProgress);
    el.textContent = `${current}${suffix}`;

    if (frame >= totalFrames) {
      clearInterval(timer);
      el.textContent = `${numTarget}${suffix}`;
    }
  }, 1000 / frameRate);
}
