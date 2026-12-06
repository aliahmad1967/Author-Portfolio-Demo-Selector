/**
 * Ansari Author Control Panel (لوحة تحكم الكاتب)
 * Supports live local Node CMS API (/api/content, /api/save, /api/delete, /api/rebuild)
 * and graceful static fallback via admin-data.json with .md file download.
 */

(function () {
  const adminRoot = document.querySelector('.admin-workspace');
  if (!adminRoot) return;

  const state = {
    liveApi: false,
    manifest: null,
    selectedBookIdx: 0,
    selectedArticleIdx: 0,
    selectedPageIdx: 0,
    isNewBook: false,
    isNewArticle: false,
  };

  // DOM refs
  const modeBadge = document.getElementById('admin-mode-badge');
  const overviewModeText = document.getElementById('overview-mode-text');
  const overviewBuiltAt = document.getElementById('overview-built-at');
  const rebuildBtn = document.getElementById('admin-rebuild-btn');
  const globalStatus = document.getElementById('admin-global-status');
  const loginForm = document.getElementById('admin-login-form');
  const passwordInput = document.getElementById('admin-password');
  const logoutBtn = document.getElementById('admin-logout-btn');

  const tabs = Array.from(document.querySelectorAll('[data-admin-tab]'));
  const panels = Array.from(document.querySelectorAll('[data-admin-panel]'));

  // Escape HTML safely
  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function renderInline(text) {
    return escapeHtml(text)
      .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" class="md-link">$1</a>')
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/\*([^*]+)\*/g, '<em>$1</em>');
  }

  function renderPreviewHtml(markdown) {
    const lines = String(markdown || '').replace(/\r\n/g, '\n').split('\n');
    const out = [];
    let i = 0;
    while (i < lines.length) {
      const trimmed = lines[i].trim();
      if (!trimmed) {
        i += 1;
        continue;
      }
      if (/^(-{3,}|\*{3,})$/.test(trimmed)) {
        out.push('<hr class="md-hr" />');
        i += 1;
        continue;
      }
      const hMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
      if (hMatch) {
        const lvl = hMatch[1].length;
        out.push(`<h${lvl}>${renderInline(hMatch[2])}</h${lvl}>`);
        i += 1;
        continue;
      }
      if (trimmed.startsWith('>')) {
        const q = [];
        while (i < lines.length && lines[i].trim().startsWith('>')) {
          q.push(lines[i].trim().replace(/^>\s?/, ''));
          i += 1;
        }
        out.push(`<blockquote class="md-quote"><p>${renderInline(q.join(' '))}</p></blockquote>`);
        continue;
      }
      if (/^[-*]\s+/.test(trimmed)) {
        const items = [];
        while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
          items.push(`<li>${renderInline(lines[i].trim().replace(/^[-*]\s+/, ''))}</li>`);
          i += 1;
        }
        out.push(`<ul class="md-list">${items.join('')}</ul>`);
        continue;
      }
      if (/^\d+\.\s+/.test(trimmed)) {
        const items = [];
        while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
          items.push(`<li>${renderInline(lines[i].trim().replace(/^\d+\.\s+/, ''))}</li>`);
          i += 1;
        }
        out.push(`<ol class="md-olist">${items.join('')}</ol>`);
        continue;
      }
      const p = [];
      while (
        i < lines.length &&
        lines[i].trim() &&
        !/^(#{1,4}\s+|>\s?|[-*]\s+|\d+\.\s+|---|\*\*\*)/.test(lines[i].trim())
      ) {
        p.push(lines[i].trim());
        i += 1;
      }
      out.push(`<p>${renderInline(p.join(' '))}</p>`);
    }
    return out.join('\n') || '<p class="meta-text">اكتب نصاً بصيغة Markdown لتظهر المعاينة هنا...</p>';
  }

  function serializeMd(frontmatter, markdown) {
    const lines = ['---'];
    Object.entries(frontmatter).forEach(([k, v]) => {
      lines.push(`${k}: ${String(v ?? '').replace(/\r?\n/g, ' ').trim()}`);
    });
    lines.push('---', '', String(markdown ?? '').trim(), '');
    return lines.join('\n');
  }

  function downloadFile(fileName, content) {
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function showStatus(message, isError = false) {
    globalStatus.hidden = false;
    globalStatus.textContent = message;
    globalStatus.classList.toggle('is-error', isError);
  }

  function switchTab(tabName) {
    tabs.forEach((t) => {
      const active = t.getAttribute('data-admin-tab') === tabName;
      t.classList.toggle('is-active', active);
      t.setAttribute('aria-selected', String(active));
    });
    panels.forEach((p) => {
      p.hidden = p.getAttribute('data-admin-panel') !== tabName;
    });
  }

  tabs.forEach((tab, idx) => {
    tab.addEventListener('click', () => switchTab(tab.getAttribute('data-admin-tab')));
    tab.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        const next = tabs[(idx + 1) % tabs.length];
        next.focus();
        switchTab(next.getAttribute('data-admin-tab'));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        const prev = tabs[(idx - 1 + tabs.length) % tabs.length];
        prev.focus();
        switchTab(prev.getAttribute('data-admin-tab'));
      }
    });
  });

  document.querySelectorAll('[data-jump-tab]').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.getAttribute('data-jump-tab')));
  });

  function populateImageSelect(selectEl, selectedValue) {
    if (!selectEl || !state.manifest) return;
    selectEl.innerHTML = state.manifest.images
      .map((img) => `<option value="${escapeHtml(img)}">${escapeHtml(img.replace('assets/images/', ''))}</option>`)
      .join('');
    if (selectedValue && state.manifest.images.includes(selectedValue)) {
      selectEl.value = selectedValue;
    }
  }

  // --- BOOKS ---
  const booksListEl = document.getElementById('books-list');
  const bookForm = document.getElementById('book-editor-form');
  const bookMarkdownEl = document.getElementById('book-markdown');
  const bookPreviewEl = document.getElementById('book-preview');
  const bookHeadingEl = document.getElementById('book-editor-heading');
  const deleteBookBtn = document.getElementById('delete-book-btn');
  const saveBookBtn = document.getElementById('save-book-btn');

  function renderBooksSidebar() {
    if (!booksListEl || !state.manifest) return;
    booksListEl.innerHTML = state.manifest.books
      .map((b, idx) => {
        const active = !state.isNewBook && idx === state.selectedBookIdx;
        return `<li><button type="button" class="admin-list-btn${active ? ' is-active' : ''}" data-book-idx="${idx}">
          <span class="admin-list-title">${escapeHtml(b.data.title || b.fileName)}</span>
          <span class="admin-list-meta">${escapeHtml(b.data.category || '')} · ${escapeHtml(b.fileName)}</span>
        </button></li>`;
      })
      .join('');

    booksListEl.querySelectorAll('[data-book-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.isNewBook = false;
        state.selectedBookIdx = Number(btn.getAttribute('data-book-idx'));
        loadBookIntoForm();
        renderBooksSidebar();
      });
    });
  }

  function loadBookIntoForm() {
    if (!state.manifest) return;
    const book = state.isNewBook
      ? {
          fileName: `0${state.manifest.books.length + 1}-new-book.md`,
          data: {
            title: '',
            subtitle: '',
            slug: `book-${state.manifest.books.length + 1}`,
            category: 'رواية',
            year: '٢٠٢٦',
            pages: '٢٢٠ صفحة',
            publisher: 'دار الأفق للنشر والتوزيع',
            isbn: '978-9953-88-000-0',
            cover: state.manifest.images[0] || '',
            coverAlt: 'غلاف كتاب جديد للكاتب الأنصاري',
            featured: true,
            awards: 'إصدار جديد ٢٠٢٦',
            summary: '',
            sampleLabel: 'اقرأ الفصل الأول',
          },
          markdown: '## عن الكتاب\n\nاكتب نبذةً تعريفيةً عن الكتاب هنا.\n\n## مقتطف من الفصل الأول\n\n> أضف اقتباساً أو مقطعاً افتتاحياً هنا.\n',
        }
      : state.manifest.books[state.selectedBookIdx];

    if (!book) return;
    const d = book.data;
    bookHeadingEl.textContent = state.isNewBook ? 'إضافة كتاب جديد' : `تحرير: ${d.title || book.fileName}`;
    document.getElementById('book-filename').value = book.fileName || '';
    document.getElementById('book-filename').readOnly = !state.isNewBook;
    document.getElementById('book-slug').value = d.slug || '';
    document.getElementById('book-title').value = d.title || '';
    document.getElementById('book-subtitle').value = d.subtitle || '';
    document.getElementById('book-category').value = d.category || '';
    document.getElementById('book-year').value = d.year || '';
    document.getElementById('book-pages').value = d.pages || '';
    document.getElementById('book-publisher').value = d.publisher || '';
    document.getElementById('book-isbn').value = d.isbn || '';
    populateImageSelect(document.getElementById('book-cover'), d.cover);
    document.getElementById('book-awards').value = d.awards || '';
    document.getElementById('book-sample-label').value = d.sampleLabel || '';
    document.getElementById('book-summary').value = d.summary || '';
    bookMarkdownEl.value = book.markdown || '';
    bookPreviewEl.innerHTML = renderPreviewHtml(bookMarkdownEl.value);
    deleteBookBtn.disabled = state.isNewBook || !state.liveApi;
    saveBookBtn.disabled = !state.liveApi;
  }

  function collectBookPayload() {
    const fileName = document.getElementById('book-filename').value.trim();
    const title = document.getElementById('book-title').value.trim();
    const cover = document.getElementById('book-cover').value;
    return {
      scope: 'books',
      fileName,
      frontmatter: {
        title,
        subtitle: document.getElementById('book-subtitle').value.trim(),
        slug: document.getElementById('book-slug').value.trim(),
        category: document.getElementById('book-category').value.trim(),
        year: document.getElementById('book-year').value.trim(),
        pages: document.getElementById('book-pages').value.trim(),
        publisher: document.getElementById('book-publisher').value.trim(),
        isbn: document.getElementById('book-isbn').value.trim(),
        cover,
        coverAlt: `غلاف كتاب ${title}`,
        featured: true,
        awards: document.getElementById('book-awards').value.trim(),
        summary: document.getElementById('book-summary').value.trim(),
        sampleLabel: document.getElementById('book-sample-label').value.trim() || 'اقرأ المقتطف',
      },
      markdown: bookMarkdownEl.value,
    };
  }

  bookMarkdownEl.addEventListener('input', () => {
    bookPreviewEl.innerHTML = renderPreviewHtml(bookMarkdownEl.value);
  });

  document.getElementById('new-book-btn').addEventListener('click', () => {
    state.isNewBook = true;
    loadBookIntoForm();
    renderBooksSidebar();
  });

  document.getElementById('quick-new-book').addEventListener('click', () => {
    switchTab('books');
    state.isNewBook = true;
    loadBookIntoForm();
    renderBooksSidebar();
  });

  document.getElementById('download-book-btn').addEventListener('click', () => {
    const p = collectBookPayload();
    downloadFile(p.fileName || 'book.md', serializeMd(p.frontmatter, p.markdown));
    showStatus(`تم تنزيل الملف ${p.fileName} بصيغة Markdown.`);
  });

  // --- ARTICLES ---
  const articlesListEl = document.getElementById('articles-list');
  const articleForm = document.getElementById('article-editor-form');
  const articleMarkdownEl = document.getElementById('article-markdown');
  const articlePreviewEl = document.getElementById('article-preview');
  const articleHeadingEl = document.getElementById('article-editor-heading');
  const deleteArticleBtn = document.getElementById('delete-article-btn');
  const saveArticleBtn = document.getElementById('save-article-btn');

  function renderArticlesSidebar() {
    if (!articlesListEl || !state.manifest) return;
    articlesListEl.innerHTML = state.manifest.articles
      .map((a, idx) => {
        const active = !state.isNewArticle && idx === state.selectedArticleIdx;
        return `<li><button type="button" class="admin-list-btn${active ? ' is-active' : ''}" data-article-idx="${idx}">
          <span class="admin-list-title">${escapeHtml(a.data.title || a.fileName)}</span>
          <span class="admin-list-meta">${escapeHtml(a.data.category || '')} · ${escapeHtml(a.fileName)}</span>
        </button></li>`;
      })
      .join('');

    articlesListEl.querySelectorAll('[data-article-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.isNewArticle = false;
        state.selectedArticleIdx = Number(btn.getAttribute('data-article-idx'));
        loadArticleIntoForm();
        renderArticlesSidebar();
      });
    });
  }

  function loadArticleIntoForm() {
    if (!state.manifest) return;
    const article = state.isNewArticle
      ? {
          fileName: `0${state.manifest.articles.length + 1}-new-essay.md`,
          data: {
            title: '',
            slug: `essay-${state.manifest.articles.length + 1}`,
            date: '2026-12-02',
            dateFormatted: '٢ ديسمبر ٢٠٢٦',
            category: 'مقالات نقدية',
            readingTime: '٥ دقائق للقراءة',
            cover: state.manifest.images[0] || '',
            coverAlt: 'صورة تعبيرية للمقالة',
            excerpt: '',
            featured: true,
          },
          markdown: 'اكتب الفقرة الافتتاحية للمقالة هنا.\n\n## المحور الأول\n\nأضف أفكار المقالة وتأملاتها هنا.\n',
        }
      : state.manifest.articles[state.selectedArticleIdx];

    if (!article) return;
    const d = article.data;
    articleHeadingEl.textContent = state.isNewArticle ? 'كتابة مقالة جديدة' : `تحرير: ${d.title || article.fileName}`;
    document.getElementById('article-filename').value = article.fileName || '';
    document.getElementById('article-filename').readOnly = !state.isNewArticle;
    document.getElementById('article-slug').value = d.slug || '';
    document.getElementById('article-title').value = d.title || '';
    document.getElementById('article-category').value = d.category || '';
    document.getElementById('article-date').value = d.date || '';
    document.getElementById('article-date-formatted').value = d.dateFormatted || '';
    document.getElementById('article-reading-time').value = d.readingTime || '';
    populateImageSelect(document.getElementById('article-cover'), d.cover);
    document.getElementById('article-excerpt').value = d.excerpt || '';
    articleMarkdownEl.value = article.markdown || '';
    articlePreviewEl.innerHTML = renderPreviewHtml(articleMarkdownEl.value);
    deleteArticleBtn.disabled = state.isNewArticle || !state.liveApi;
    saveArticleBtn.disabled = !state.liveApi;
  }

  function collectArticlePayload() {
    const fileName = document.getElementById('article-filename').value.trim();
    const title = document.getElementById('article-title').value.trim();
    return {
      scope: 'articles',
      fileName,
      frontmatter: {
        title,
        slug: document.getElementById('article-slug').value.trim(),
        date: document.getElementById('article-date').value.trim(),
        dateFormatted: document.getElementById('article-date-formatted').value.trim(),
        category: document.getElementById('article-category').value.trim(),
        readingTime: document.getElementById('article-reading-time').value.trim(),
        cover: document.getElementById('article-cover').value,
        coverAlt: title,
        excerpt: document.getElementById('article-excerpt').value.trim(),
        featured: true,
      },
      markdown: articleMarkdownEl.value,
    };
  }

  articleMarkdownEl.addEventListener('input', () => {
    articlePreviewEl.innerHTML = renderPreviewHtml(articleMarkdownEl.value);
  });

  document.getElementById('new-article-btn').addEventListener('click', () => {
    state.isNewArticle = true;
    loadArticleIntoForm();
    renderArticlesSidebar();
  });

  document.getElementById('quick-new-article').addEventListener('click', () => {
    switchTab('articles');
    state.isNewArticle = true;
    loadArticleIntoForm();
    renderArticlesSidebar();
  });

  document.getElementById('download-article-btn').addEventListener('click', () => {
    const p = collectArticlePayload();
    downloadFile(p.fileName || 'article.md', serializeMd(p.frontmatter, p.markdown));
    showStatus(`تم تنزيل الملف ${p.fileName} بصيغة Markdown.`);
  });

  // --- SINGLETON PAGES ---
  const pagesListEl = document.getElementById('pages-list');
  const pageForm = document.getElementById('page-editor-form');
  const pageFmFieldsEl = document.getElementById('page-frontmatter-fields');
  const pageMarkdownEl = document.getElementById('page-markdown');
  const pagePreviewEl = document.getElementById('page-preview');
  const pageHeadingEl = document.getElementById('page-editor-heading');
  const savePageBtn = document.getElementById('save-page-btn');

  function renderPagesSidebar() {
    if (!pagesListEl || !state.manifest) return;
    pagesListEl.innerHTML = state.manifest.singletons
      .map((s, idx) => {
        const active = idx === state.selectedPageIdx;
        return `<li><button type="button" class="admin-list-btn${active ? ' is-active' : ''}" data-page-idx="${idx}">
          <span class="admin-list-title">${escapeHtml(s.label)}</span>
          <span class="admin-list-meta" dir="ltr">${escapeHtml(s.key)}</span>
        </button></li>`;
      })
      .join('');

    pagesListEl.querySelectorAll('[data-page-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.selectedPageIdx = Number(btn.getAttribute('data-page-idx'));
        loadPageIntoForm();
        renderPagesSidebar();
      });
    });
  }

  function loadPageIntoForm() {
    if (!state.manifest) return;
    const item = state.manifest.singletons[state.selectedPageIdx];
    if (!item) return;

    pageHeadingEl.textContent = `تحرير: ${item.label} (${item.key})`;
    pageFmFieldsEl.innerHTML = Object.entries(item.data)
      .map(([k, v]) => {
        const inputId = `page-fm-${k}`;
        return `<div class="form-field">
          <label for="${escapeHtml(inputId)}" class="form-label" dir="ltr">${escapeHtml(k)}</label>
          <input id="${escapeHtml(inputId)}" data-fm-key="${escapeHtml(k)}" type="text" class="form-input" value="${escapeHtml(v)}" />
        </div>`;
      })
      .join('');

    pageMarkdownEl.value = item.markdown || '';
    pagePreviewEl.innerHTML = renderPreviewHtml(pageMarkdownEl.value);
    savePageBtn.disabled = !state.liveApi;
  }

  function collectPagePayload() {
    const item = state.manifest.singletons[state.selectedPageIdx];
    const frontmatter = {};
    pageFmFieldsEl.querySelectorAll('[data-fm-key]').forEach((input) => {
      frontmatter[input.getAttribute('data-fm-key')] = input.value;
    });
    return {
      scope: 'singletons',
      fileName: item.key,
      frontmatter,
      markdown: pageMarkdownEl.value,
    };
  }

  pageMarkdownEl.addEventListener('input', () => {
    pagePreviewEl.innerHTML = renderPreviewHtml(pageMarkdownEl.value);
  });

  document.getElementById('download-page-btn').addEventListener('click', () => {
    const p = collectPagePayload();
    downloadFile(p.fileName, serializeMd(p.frontmatter, p.markdown));
    showStatus(`تم تنزيل الملف ${p.fileName} بصيغة Markdown.`);
  });

  // --- AUTHOR PROFILE ---
  const authorProfileForm = document.getElementById('author-profile-form');
  const authorProfileSaveBtn = document.getElementById('save-author-profile-btn');

  function loadAuthorProfile() {
    if (!state.manifest) return;
    const item = state.manifest.singletons.find((s) => s.key === 'author.md');
    if (!item) return;
    populateImageSelect(document.getElementById('author-profile-portrait'), item.data.portrait);
    document.getElementById('author-profile-title').value = item.data.title || '';
    document.getElementById('author-profile-subtitle').value = item.data.subtitle || '';
    document.getElementById('author-profile-portrait-alt').value = item.data.portraitAlt || '';
    document.getElementById('author-profile-years').value = item.data.yearsActive || '';
    document.getElementById('author-profile-books').value = item.data.booksCount || '';
    document.getElementById('author-profile-articles').value = item.data.articlesCount || '';
    document.getElementById('author-profile-awards').value = item.data.awardsCount || '';
    document.getElementById('author-profile-markdown').value = item.markdown || '';
    authorProfileSaveBtn.disabled = !state.liveApi;
  }

  authorProfileForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!state.liveApi) return;
    const payload = {
      scope: 'singletons',
      fileName: 'author.md',
      frontmatter: {
        title: document.getElementById('author-profile-title').value.trim(),
        subtitle: document.getElementById('author-profile-subtitle').value.trim(),
        portrait: document.getElementById('author-profile-portrait').value,
        portraitAlt: document.getElementById('author-profile-portrait-alt').value.trim(),
        yearsActive: document.getElementById('author-profile-years').value.trim(),
        booksCount: document.getElementById('author-profile-books').value.trim(),
        articlesCount: document.getElementById('author-profile-articles').value.trim(),
        awardsCount: document.getElementById('author-profile-awards').value.trim(),
      },
      markdown: document.getElementById('author-profile-markdown').value,
    };
    authorProfileSaveBtn.disabled = true;
    try {
      const data = await postJson('/api/save', payload);
      applyManifest(data.manifest);
      showStatus('تم حفظ الملف الشخصي للكاتب وإعادة بناء الموقع بنجاح.');
    } catch (err) {
      showStatus(err.message, true);
    } finally {
      authorProfileSaveBtn.disabled = false;
    }
  });
  // --- MEDIA GALLERY ---
  const mediaGridEl = document.getElementById('media-grid');
  function renderMediaGallery() {
    if (!mediaGridEl || !state.manifest) return;
    mediaGridEl.innerHTML = state.manifest.images
      .map(
        (img) => `
      <article class="media-card">
        <img src="${escapeHtml(img)}" alt="${escapeHtml(img)}" class="media-thumb" loading="lazy" />
        <div class="media-card-body">
          <code class="media-path" dir="ltr">${escapeHtml(img)}</code>
          <button type="button" class="btn btn-secondary btn-sm copy-path-btn" data-copy-path="${escapeHtml(img)}">نسخ المسار</button>
        </div>
      </article>`
      )
      .join('');

    mediaGridEl.querySelectorAll('.copy-path-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const val = btn.getAttribute('data-copy-path');
        try {
          await navigator.clipboard.writeText(val);
          showStatus(`تم نسخ مسار الصورة: ${val}`);
        } catch {
          showStatus(`مسار الصورة: ${val}`);
        }
      });
    });
  }

  const mediaUploadForm = document.getElementById('media-upload-form');
  const mediaUploadInput = document.getElementById('media-upload-input');
  const mediaUploadBtn = document.getElementById('media-upload-btn');

  mediaUploadForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!state.liveApi) {
      showStatus('يجب تسجيل الدخول وفتح لوحة التحكم من خادم npm run dev لرفع الصور.', true);
      return;
    }
    const file = mediaUploadInput.files && mediaUploadInput.files[0];
    if (!file) {
      showStatus('يرجى اختيار صورة أولاً.', true);
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      showStatus('حجم الصورة كبير جداً. الحد الأقصى 8 ميغابايت.', true);
      return;
    }
    mediaUploadBtn.disabled = true;
    try {
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error('تعذر قراءة ملف الصورة.'));
        reader.readAsDataURL(file);
      });
      const data = await postJson('/api/upload', {
        fileName: file.name,
        contentType: file.type,
        data: dataUrl,
      });
      applyManifest(data.manifest);
      mediaUploadInput.value = '';
      showStatus(`تم رفع الصورة بنجاح واختيار مسارها: ${data.path}`);
    } catch (err) {
      showStatus(err.message, true);
    } finally {
      mediaUploadBtn.disabled = false;
    }
  });

  // --- API OPERATIONS ---
  async function postJson(url, body) {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const responseText = await res.text();
    let data;
    try {
      data = JSON.parse(responseText);
    } catch {
      if (responseText.trimStart().startsWith('<')) {
        throw new Error('تعذر الوصول إلى واجهة لوحة التحكم. أوقف خادم npm run dev وأعد تشغيله ثم حدّث الصفحة.');
      }
      throw new Error('استجابة الخادم غير صالحة. أعد تشغيل npm run dev وحاول مرة أخرى.');
    }
    if (!res.ok || !data.ok) {
      throw new Error(data.error || 'تعذر تنفيذ العملية.');
    }
    return data;
  }

  function applyManifest(manifest) {
    state.manifest = manifest;
    document.getElementById('kpi-books').textContent = manifest.books.length;
    document.getElementById('kpi-articles').textContent = manifest.articles.length;
    document.getElementById('kpi-images').textContent = manifest.images.length;
    if (overviewBuiltAt) overviewBuiltAt.textContent = manifest.builtAt;

    tabs.forEach((t) => {
      const name = t.getAttribute('data-admin-tab');
      if (name === 'books') t.textContent = `المؤلفات (${manifest.books.length})`;
      if (name === 'articles') t.textContent = `المقالات (${manifest.articles.length})`;
      if (name === 'media') t.textContent = `مكتبة الصور (${manifest.images.length})`;
    });

    if (state.selectedBookIdx >= manifest.books.length) state.selectedBookIdx = 0;
    if (state.selectedArticleIdx >= manifest.articles.length) state.selectedArticleIdx = 0;

    renderBooksSidebar();
    loadBookIntoForm();
    renderArticlesSidebar();
    loadArticleIntoForm();
    loadAuthorProfile();
    renderPagesSidebar();
    loadPageIntoForm();
    renderMediaGallery();
  }

  bookForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!state.liveApi) return;
    const payload = collectBookPayload();
    if (!payload.fileName || !payload.frontmatter.title) {
      showStatus('يرجى إدخال اسم الملف وعنوان الكتاب.', true);
      return;
    }
    saveBookBtn.disabled = true;
    try {
      const data = await postJson('/api/save', payload);
      state.isNewBook = false;
      const idx = data.manifest.books.findIndex((b) => b.fileName === payload.fileName);
      if (idx !== -1) state.selectedBookIdx = idx;
      applyManifest(data.manifest);
      showStatus(`تم حفظ «${payload.frontmatter.title}» وإعادة بناء الموقع بنجاح.`);
    } catch (err) {
      showStatus(err.message, true);
    } finally {
      saveBookBtn.disabled = false;
    }
  });

  deleteBookBtn.addEventListener('click', async () => {
    if (!state.liveApi || state.isNewBook) return;
    const target = state.manifest.books[state.selectedBookIdx];
    if (!target) return;
    if (!window.confirm(`هل تريد حذف ملف الكتاب «${target.data.title || target.fileName}» نهائياً؟`)) return;
    deleteBookBtn.disabled = true;
    try {
      const data = await postJson('/api/delete', { scope: 'books', fileName: target.fileName });
      state.selectedBookIdx = 0;
      applyManifest(data.manifest);
      showStatus(`تم حذف ${target.fileName} وإعادة بناء الموقع.`);
    } catch (err) {
      showStatus(err.message, true);
    }
  });

  articleForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!state.liveApi) return;
    const payload = collectArticlePayload();
    if (!payload.fileName || !payload.frontmatter.title) {
      showStatus('يرجى إدخال اسم الملف وعنوان المقالة.', true);
      return;
    }
    saveArticleBtn.disabled = true;
    try {
      const data = await postJson('/api/save', payload);
      state.isNewArticle = false;
      const idx = data.manifest.articles.findIndex((a) => a.fileName === payload.fileName);
      if (idx !== -1) state.selectedArticleIdx = idx;
      applyManifest(data.manifest);
      showStatus(`تم حفظ المقالة «${payload.frontmatter.title}» وإعادة بناء الموقع بنجاح.`);
    } catch (err) {
      showStatus(err.message, true);
    } finally {
      saveArticleBtn.disabled = false;
    }
  });

  deleteArticleBtn.addEventListener('click', async () => {
    if (!state.liveApi || state.isNewArticle) return;
    const target = state.manifest.articles[state.selectedArticleIdx];
    if (!target) return;
    if (!window.confirm(`هل تريد حذف المقالة «${target.data.title || target.fileName}» نهائياً؟`)) return;
    deleteArticleBtn.disabled = true;
    try {
      const data = await postJson('/api/delete', { scope: 'articles', fileName: target.fileName });
      state.selectedArticleIdx = 0;
      applyManifest(data.manifest);
      showStatus(`تم حذف ${target.fileName} وإعادة بناء الموقع.`);
    } catch (err) {
      showStatus(err.message, true);
    }
  });

  pageForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!state.liveApi) return;
    const payload = collectPagePayload();
    savePageBtn.disabled = true;
    try {
      const data = await postJson('/api/save', payload);
      applyManifest(data.manifest);
      showStatus(`تم حفظ ${payload.fileName} وإعادة بناء الموقع بنجاح.`);
    } catch (err) {
      showStatus(err.message, true);
    } finally {
      savePageBtn.disabled = false;
    }
  });

  rebuildBtn.addEventListener('click', async () => {
    if (!state.liveApi) return;
    rebuildBtn.disabled = true;
    try {
      const data = await postJson('/api/rebuild', {});
      applyManifest(data.manifest);
      showStatus('تمت إعادة بناء جميع صفحات الموقع من ملفات Markdown بنجاح.');
    } catch (err) {
      showStatus(err.message, true);
    } finally {
      rebuildBtn.disabled = false;
    }
  });

  if (loginForm && passwordInput) {
    loginForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      const submitBtn = loginForm.querySelector('button[type="submit"]');
      submitBtn.disabled = true;
      try {
        const res = await fetch('/api/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ password: passwordInput.value }),
        });
        const data = await res.json();
        if (!res.ok || !data.ok) throw new Error(data.error || 'تعذر تسجيل الدخول.');
        passwordInput.value = '';
        loginForm.hidden = true;
        logoutBtn.hidden = false;
        modeBadge.textContent = 'متصل بالخادم المحلي · الحفظ الفوري مفعّل';
        modeBadge.classList.add('is-live');
        await boot();
        showStatus(data.message);
      } catch (err) {
        showStatus(err.message, true);
      } finally {
        submitBtn.disabled = false;
      }
    });
  }

  if (logoutBtn) {
    logoutBtn.addEventListener('click', async () => {
      await fetch('/api/logout', { method: 'POST' });
      logoutBtn.hidden = true;
      loginForm.hidden = false;
      state.liveApi = false;
      rebuildBtn.disabled = true;
      modeBadge.textContent = 'غير متصل · مطلوب تسجيل الدخول';
      modeBadge.classList.remove('is-live');
      showStatus('تم تسجيل الخروج.');
    });
  }

  // Boot sequence: try live Node CMS API first, fallback to admin-data.json
  async function boot() {
    try {
      const res = await fetch('/api/content', { cache: 'no-store' });
      if (res.status === 401) {
        state.liveApi = false;
        modeBadge.textContent = 'غير متصل · مطلوب تسجيل الدخول';
        modeBadge.classList.remove('is-live');
        overviewModeText.textContent = 'مصادقة لوحة التحكم مطلوبة';
        rebuildBtn.disabled = true;
        if (loginForm) loginForm.hidden = false;
        if (logoutBtn) logoutBtn.hidden = true;
        return;
      }
      if (res.ok) {
        const data = await res.json();
        if (data.ok && data.manifest) {
          state.liveApi = true;
          modeBadge.textContent = 'متصل بالخادم المحلي · الحفظ الفوري مفعّل';
          modeBadge.classList.add('is-live');
          overviewModeText.textContent = 'خادم محلي مباشر (npm run dev)';
          rebuildBtn.disabled = false;
          applyManifest(data.manifest);
          return;
        }
      }
    } catch {
      // Fallback to static JSON
    }

    try {
      const res = await fetch('admin-data.json', { cache: 'no-store' });
      const manifest = await res.json();
      state.liveApi = false;
      modeBadge.textContent = 'وضع المعاينة الثابتة · استخدم تنزيل .md';
      overviewModeText.textContent = 'معاينة ثابتة (شغّل npm run dev للحفظ المباشر)';
      rebuildBtn.disabled = true;
      applyManifest(manifest);
    } catch {
      showStatus('تعذر تحميل بيانات لوحة التحكم. تأكد من تشغيل npm run build.', true);
    }
  }

  boot();
})();
