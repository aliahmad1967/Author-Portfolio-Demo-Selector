/**
 * Interactive client behaviors for Ansari Arabic RTL Author Website:
 * - Accessible mobile navigation drawer (Escape & click-outside support)
 * - Category filtering & keyboard Arrow-key tab navigation
 * - Live Arabic keyword search on archive pages
 * - Reading progress bar on article & book reading pages
 * - Newsletter and Contact form validation with disabled/loading/status feedback
 */

(function () {
  // 0. Theme (dark mode) toggle
  const themeToggle = document.getElementById('theme-toggle');
  const rootElement = document.documentElement;

  const syncThemeToggle = (theme) => {
    if (!themeToggle) return;
    const isDark = theme === 'dark';
    themeToggle.setAttribute('aria-pressed', String(isDark));
    themeToggle.setAttribute('aria-label', isDark ? 'تفعيل الوضع النهاري' : 'تفعيل الوضع الليلي');
    themeToggle.setAttribute('title', isDark ? 'الوضع النهاري' : 'الوضع الليلي');
    const themeColorMeta = document.querySelector('meta[name="theme-color"]');
    if (themeColorMeta) {
      themeColorMeta.setAttribute('content', isDark ? '#0B1118' : '#FFFFFF');
    }
  };

  syncThemeToggle(rootElement.getAttribute('data-theme') || 'light');

  if (themeToggle) {
    themeToggle.addEventListener('click', () => {
      const nextTheme = rootElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      rootElement.setAttribute('data-theme', nextTheme);
      try {
        localStorage.setItem('theme', nextTheme);
      } catch (error) {
        /* Storage unavailable — theme still applies for this session. */
      }
      syncThemeToggle(nextTheme);
    });
  }

  // 1. Mobile navigation toggle
  const menuToggle = document.getElementById('menu-toggle');
  const primaryNav = document.getElementById('primary-nav');

  if (menuToggle && primaryNav) {
    const closeMenu = () => {
      primaryNav.classList.remove('is-open');
      menuToggle.setAttribute('aria-expanded', 'false');
    };

    menuToggle.addEventListener('click', () => {
      const expanded = menuToggle.getAttribute('aria-expanded') === 'true';
      menuToggle.setAttribute('aria-expanded', String(!expanded));
      primaryNav.classList.toggle('is-open', !expanded);
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && primaryNav.classList.contains('is-open')) {
        closeMenu();
        menuToggle.focus();
      }
    });

    document.addEventListener('click', (event) => {
      if (
        primaryNav.classList.contains('is-open') &&
        !primaryNav.contains(event.target) &&
        !menuToggle.contains(event.target)
      ) {
        closeMenu();
      }
    });
  }

  // 2. Category filter tabs + search filtering
  const filterGroups = document.querySelectorAll('[data-filter-group]');

  filterGroups.forEach((tablist) => {
    const groupName = tablist.getAttribute('data-filter-group');
    const tabs = Array.from(tablist.querySelectorAll('[role="tab"]'));
    const grid = document.querySelector(`[data-filter-target="${groupName}"]`);
    const emptyNotice = document.querySelector(`[data-empty-for="${groupName}"]`);
    const searchInput = document.querySelector(`[data-search-target="${groupName}"]`);

    if (!grid) return;

    const cards = Array.from(grid.children);
    let activeCategory = 'الكل';

    const applyFilters = () => {
      const query = searchInput ? searchInput.value.trim().toLowerCase() : '';
      let visibleCount = 0;

      cards.forEach((card) => {
        const cardCat = (card.getAttribute('data-category') || '').trim();
        const cardSearch = (card.getAttribute('data-search') || '').toLowerCase();
        const matchesCat = activeCategory === 'الكل' || cardCat === activeCategory.trim();
        const matchesQuery = !query || cardSearch.includes(query);
        const visible = matchesCat && matchesQuery;
        card.hidden = !visible;
        if (visible) visibleCount += 1;
      });

      if (emptyNotice) {
        emptyNotice.hidden = visibleCount > 0;
      }
    };

    const activateTab = (tab) => {
      tabs.forEach((t) => {
        const isCurrent = t === tab;
        t.classList.toggle('is-active', isCurrent);
        t.setAttribute('aria-selected', String(isCurrent));
      });
      activeCategory = tab.getAttribute('data-filter') || 'الكل';
      applyFilters();
    };

    tabs.forEach((tab, index) => {
      tab.addEventListener('click', () => activateTab(tab));
      tab.addEventListener('keydown', (event) => {
        // RTL: ArrowLeft moves to next tab visually, ArrowRight moves to previous
        if (event.key === 'ArrowLeft') {
          event.preventDefault();
          const next = tabs[(index + 1) % tabs.length];
          next.focus();
          activateTab(next);
        } else if (event.key === 'ArrowRight') {
          event.preventDefault();
          const prev = tabs[(index - 1 + tabs.length) % tabs.length];
          prev.focus();
          activateTab(prev);
        }
      });
    });

    if (searchInput) {
      searchInput.addEventListener('input', applyFilters);
    }
  });

  // 3. Reading progress indicator
  const progressBar = document.getElementById('reading-progress-bar');
  if (progressBar) {
    const updateProgress = () => {
      const scrollTop = window.scrollY;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      const pct = docHeight > 0 ? Math.min(100, Math.max(0, (scrollTop / docHeight) * 100)) : 0;
      progressBar.style.width = `${pct}%`;
    };
    window.addEventListener('scroll', updateProgress, { passive: true });
    updateProgress();
  }

  // 4. Scroll to top button
  const scrollTopBtn = document.getElementById('scroll-top-btn');
  if (scrollTopBtn) {
    scrollTopBtn.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  // 5. Newsletter form validation & accessible state handling
  const newsletterForm = document.getElementById('newsletter-form');
  const newsletterEmail = document.getElementById('newsletter-email');
  const newsletterFeedback = document.getElementById('newsletter-feedback');

  if (newsletterForm && newsletterEmail && newsletterFeedback) {
    newsletterForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      const submitBtn = newsletterForm.querySelector('button[type="submit"]');
      const value = newsletterEmail.value.trim();

      if (!value || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
        newsletterFeedback.textContent = 'يرجى إدخال بريد إلكتروني صحيح للاشتراك.';
        newsletterFeedback.classList.add('is-error');
        newsletterEmail.focus();
        return;
      }

      newsletterFeedback.classList.remove('is-error');
      if (submitBtn) submitBtn.disabled = true;
      newsletterFeedback.textContent = 'جارٍ تسجيل اشتراكك...';
      const leadName = document.getElementById('lead-name');

      try {
        const response = await fetch('/api/subscribe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: value,
            firstName: leadName ? leadName.value.trim() : '',
          }),
        });
        const data = await response.json();
        if (!response.ok || !data.ok) throw new Error(data.error || 'تعذر تسجيل اشتراكك الآن.');
        newsletterFeedback.textContent = data.message;
        newsletterForm.reset();
      } catch (error) {
        newsletterFeedback.textContent = error.message || 'تعذر تسجيل اشتراكك الآن. حاول مرة أخرى.';
        newsletterFeedback.classList.add('is-error');
      } finally {
        if (submitBtn) submitBtn.disabled = false;
      }
    });
  }

  // 6. Contact form validation & accessible state handling
  const contactForm = document.getElementById('contact-form');
  const contactFeedback = document.getElementById('contact-feedback');

  if (contactForm && contactFeedback) {
    contactForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      const nameInput = document.getElementById('contact-name');
      const emailInput = document.getElementById('contact-email');
      const messageInput = document.getElementById('contact-message');
      const submitBtn = contactForm.querySelector('button[type="submit"]');

      if (!nameInput.value.trim()) {
        contactFeedback.textContent = 'يرجى كتابة الاسم الكامل.';
        contactFeedback.classList.add('is-error');
        nameInput.focus();
        return;
      }

      if (!emailInput.value.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailInput.value.trim())) {
        contactFeedback.textContent = 'يرجى إدخال بريد إلكتروني صحيح.';
        contactFeedback.classList.add('is-error');
        emailInput.focus();
        return;
      }

      if (!messageInput.value.trim()) {
        contactFeedback.textContent = 'يرجى كتابة نص الرسالة قبل الإرسال.';
        contactFeedback.classList.add('is-error');
        messageInput.focus();
        return;
      }

      contactFeedback.classList.remove('is-error');
      if (submitBtn) submitBtn.disabled = true;
      contactFeedback.textContent = 'جارٍ إرسال رسالتك...';

      try {
        const subjectInput = document.getElementById('contact-subject');
        const response = await fetch('/api/contact', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: nameInput.value.trim(),
            email: emailInput.value.trim(),
            subject: subjectInput ? subjectInput.value : '',
            message: messageInput.value.trim(),
          }),
        });
        const data = await response.json();
        if (!response.ok || !data.ok) throw new Error(data.error || 'تعذر إرسال رسالتك الآن.');
        contactFeedback.textContent = data.message;
        contactForm.reset();
      } catch (error) {
        contactFeedback.textContent = error.message || 'تعذر إرسال رسالتك الآن. حاول مرة أخرى.';
        contactFeedback.classList.add('is-error');
      } finally {
        if (submitBtn) submitBtn.disabled = false;
      }
    });
  }
})();
