import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseFrontmatter, renderMarkdown, escapeHtml } from './md.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const contentDir = path.join(rootDir, 'content');
const srcDir = path.join(rootDir, 'src');
const assetsDir = path.join(rootDir, 'assets');
const distDir = path.join(rootDir, 'dist');

/**
 * Read and parse a single Markdown file with frontmatter.
 */
function readMdFile(filePath) {
  const raw = fs.readFileSync(filePath, 'utf8');
  const { data, content } = parseFrontmatter(raw);
  const { html, headings } = renderMarkdown(content);
  return { data, markdown: content, html, headings, fileName: path.basename(filePath) };
}

/**
 * Read and sort all Markdown files in a collection directory.
 */
function readCollection(dirName) {
  const dirPath = path.join(contentDir, dirName);
  const files = fs
    .readdirSync(dirPath)
    .filter((f) => f.endsWith('.md'))
    .sort((a, b) => a.localeCompare(b, 'en'));
  return files.map((file) => readMdFile(path.join(dirPath, file)));
}

/**
 * Parse bullet items from reviews.md into structured testimonial objects.
 */
function parseReviews(markdown) {
  const items = [];
  for (const line of markdown.split('\n')) {
    const m = line.trim().match(/^-\s+\*\*([^*]+):\*\*\s+(.+)$/);
    if (!m) continue;
    const [source, context = ''] = m[1].split('|').map((s) => s.trim());
    items.push({ source, context, quote: m[2].trim() });
  }
  return items;
}

/**
 * Recursively copy directory contents.
 */
function copyDir(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDir(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

/**
 * Shared HTML page shell enforcing Arabic RTL and design tokens.
 */
function renderLayout({
  site,
  pageTitle,
  pageDescription,
  activeNav,
  basePrefix,
  bodyContent,
  includeReadingProgress = false,
  compactNewsletter = true,
  canonicalPath = '',
  jsonLd = null,
}) {
  const siteUrl = String(site.data.siteUrl || '').replace(/\/+$/, '');
  const canonicalUrl = siteUrl ? `${siteUrl}/${canonicalPath}` : '';
  const jsonLdHtml = jsonLd
    ? `<script type="application/ld+json">${JSON.stringify(jsonLd)}</script>`
    : '';
  const navItems = [
    { key: 'home', label: 'الرئيسية', href: `${basePrefix}index.html` },
    { key: 'books', label: 'المؤلفات', href: `${basePrefix}books/index.html` },
    { key: 'timeline', label: 'مسار القراءة', href: `${basePrefix}index.html#reading-order` },
    { key: 'articles', label: 'المقالات', href: `${basePrefix}articles/index.html` },
    { key: 'about', label: 'عن الكاتب', href: `${basePrefix}about.html` },
    { key: 'contact', label: 'التواصل', href: `${basePrefix}contact.html` },
  ];

  const navLinksHtml = navItems
    .map(
      (item) =>
        `<li><a href="${item.href}" class="nav-link${
          activeNav === item.key ? ' is-active' : ''
        }"${activeNav === item.key ? ' aria-current="page"' : ''}>${escapeHtml(item.label)}</a></li>`
    )
    .join('\n');

  const compactNewsletterHtml = compactNewsletter
    ? `
  <section class="newsletter-band" aria-labelledby="newsletter-heading">
    <div class="container newsletter-inner">
      <div class="newsletter-copy">
        <h2 id="newsletter-heading" class="section-heading">${escapeHtml(site.data.leadMagnetTitle)}</h2>
        <p class="section-lead">${escapeHtml(site.data.leadMagnetLead)}</p>
      </div>
      <form class="newsletter-form" id="newsletter-form" novalidate>
        <label for="newsletter-email" class="sr-only">البريد الإلكتروني للاشتراك في النشرة</label>
        <input
          id="newsletter-email"
          name="email"
          type="email"
          inputmode="email"
          autocomplete="email"
          required
          placeholder="${escapeHtml(site.data.newsletterPlaceholder)}"
          class="form-input"
        />
        <button type="submit" class="btn btn-primary">${escapeHtml(site.data.newsletterButton)}</button>
        <p class="form-feedback" id="newsletter-feedback" role="status" aria-live="polite"></p>
      </form>
    </div>
  </section>`
    : '';

  return `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(pageTitle)} | ${escapeHtml(site.data.brandName)}</title>
  <meta name="description" content="${escapeHtml(pageDescription)}" />
  ${canonicalUrl ? `<link rel="canonical" href="${escapeHtml(canonicalUrl)}" />` : ''}
  <meta property="og:type" content="website" />
  <meta property="og:locale" content="ar_AR" />
  <meta property="og:title" content="${escapeHtml(pageTitle)} | ${escapeHtml(site.data.brandName)}" />
  <meta property="og:description" content="${escapeHtml(pageDescription)}" />
  ${canonicalUrl ? `<meta property="og:url" content="${escapeHtml(canonicalUrl)}" />` : ''}
  <meta name="twitter:card" content="summary_large_image" />
  <link rel="icon" href="${basePrefix}assets/favicon.svg" type="image/svg+xml" />
  <meta name="theme-color" content="#FFFFFF" />
  <script>
    (function () {
      try {
        var stored = localStorage.getItem('theme');
        var theme = stored === 'dark' || stored === 'light'
          ? stored
          : (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
        document.documentElement.setAttribute('data-theme', theme);
      } catch (e) {}
    })();
  </script>
  ${jsonLdHtml}
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Arabic:wght@400;700&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="${basePrefix}styles.css" />
</head>
<body>
  <a class="skip-link" href="#main-content">تخطّ إلى المحتوى الرئيسي</a>
  ${includeReadingProgress ? '<div class="reading-progress" aria-hidden="true"><div class="reading-progress-bar" id="reading-progress-bar"></div></div>' : ''}

  <header class="site-header" role="banner">
    <div class="container header-inner">
      <div class="brand-wrap">
        <a href="${basePrefix}index.html" class="brand-link">
          <span class="brand-mark" aria-hidden="true">أ</span>
          <span class="brand-text">
            <span class="brand-name">${escapeHtml(site.data.brandName)}</span>
            <span class="brand-sub">${escapeHtml(site.data.brandSubtitle)}</span>
          </span>
        </a>
      </div>

      <nav class="primary-nav" id="primary-nav" aria-label="التنقل الرئيسي">
        <ul class="nav-list">
          ${navLinksHtml}
        </ul>
      </nav>

      <div class="header-utilities">
        <a href="${basePrefix}books/index.html" class="utility-circle" aria-label="البحث في المؤلفات" title="المؤلفات">ك</a>
        <a href="${basePrefix}articles/index.html" class="utility-circle" aria-label="أرشيف المقالات" title="المقالات">م</a>
        <a href="${basePrefix}contact.html" class="utility-circle" aria-label="التواصل والندوات" title="التواصل">@</a>
        <button
          type="button"
          class="icon-btn theme-toggle"
          id="theme-toggle"
          aria-label="تفعيل الوضع الليلي"
          aria-pressed="false"
          title="الوضع الليلي"
        >
          <svg class="theme-icon theme-icon-moon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d="M20.5 14.6A8.5 8.5 0 0 1 9.4 3.5a8.5 8.5 0 1 0 11.1 11.1Z" fill="currentColor" />
          </svg>
          <svg class="theme-icon theme-icon-sun" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <circle cx="12" cy="12" r="4.4" fill="currentColor" />
            <g stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
              <path d="M12 2.4v2.2M12 19.4v2.2M4.2 4.2l1.6 1.6M18.2 18.2l1.6 1.6M2.4 12h2.2M19.4 12h2.2M4.2 19.8l1.6-1.6M18.2 5.8l1.6-1.6" />
            </g>
          </svg>
        </button>
        <button
          type="button"
          class="menu-toggle"
          id="menu-toggle"
          aria-expanded="false"
          aria-controls="primary-nav"
          aria-label="فتح قائمة التنقل"
        >
          <span class="menu-toggle-line" aria-hidden="true"></span>
          <span class="menu-toggle-line" aria-hidden="true"></span>
          <span class="menu-toggle-line" aria-hidden="true"></span>
        </button>
      </div>
    </div>
  </header>

  <main id="main-content" tabindex="-1">
    ${bodyContent}
  </main>

  ${compactNewsletterHtml}

  <footer class="site-footer" role="contentinfo">
    <div class="container footer-centered">
      <div class="footer-social-row" aria-label="روابط سريعة">
        <a href="${basePrefix}books/index.html" class="utility-circle" aria-label="المؤلفات">ك</a>
        <a href="${basePrefix}articles/index.html" class="utility-circle" aria-label="المقالات">م</a>
        <a href="${basePrefix}about.html" class="utility-circle" aria-label="عن الكاتب">أ</a>
        <a href="${basePrefix}contact.html" class="utility-circle" aria-label="التواصل">@</a>
        <button type="button" class="icon-btn" id="scroll-top-btn" aria-label="العودة إلى أعلى الصفحة" title="العودة إلى الأعلى">↑</button>
      </div>

      <ul class="footer-links" aria-label="روابط الصفحات">
        <li><a href="${basePrefix}index.html" class="footer-link">الرئيسية</a></li>
        <li><a href="${basePrefix}books/index.html" class="footer-link">المؤلفات</a></li>
        <li><a href="${basePrefix}index.html#reading-order" class="footer-link">مسار القراءة</a></li>
        <li><a href="${basePrefix}articles/index.html" class="footer-link">المقالات</a></li>
        <li><a href="${basePrefix}about.html" class="footer-link">عن الكاتب</a></li>
        <li><a href="${basePrefix}contact.html" class="footer-link">التواصل</a></li>
        <li><a href="${basePrefix}admin.html" class="footer-link">لوحة التحكم</a></li>
      </ul>

      <p class="footer-note">${escapeHtml(site.data.footerCopyright)}</p>
    </div>
  </footer>

  <script src="${basePrefix}app.js" defer></script>
</body>
</html>`;
}

/**
 * Render a Book card component inspired by the clean white framed card layout.
 */
function renderBookCard(book, basePrefix) {
  const d = book.data;
  const href = `${basePrefix}books/${encodeURIComponent(d.slug)}.html`;
  return `
  <article class="book-card" data-category="${escapeHtml(d.category)}" data-search="${escapeHtml(`${d.title} ${d.subtitle} ${d.category} ${d.summary}`)}">
    <div class="book-cover-stage">
      <a href="${href}" class="book-cover-link" aria-label="عرض تفاصيل كتاب ${escapeHtml(d.title)}">
        <img src="${basePrefix}${escapeHtml(d.cover)}" alt="${escapeHtml(d.coverAlt)}" class="book-cover" loading="lazy" />
      </a>
    </div>
    <div class="book-card-body">
      <span class="meta-tag">${escapeHtml(d.category)}</span>
      <h3 class="card-title">
        <a href="${href}" class="card-title-link">${escapeHtml(d.title)}</a>
      </h3>
      <p class="card-subtitle">${escapeHtml(d.subtitle)}</p>
      <div class="meta-row card-meta-footer">
        <span class="meta-text">${escapeHtml(d.pages)}</span>
        <span class="meta-sep" aria-hidden="true">·</span>
        <span class="meta-text">${escapeHtml(d.year)}</span>
      </div>
      <a href="${href}" class="btn btn-primary btn-block">${escapeHtml(d.sampleLabel || 'اقرأ التفاصيل والمقتطف')}</a>
    </div>
  </article>`;
}

/**
 * Render an Article card component without nested interactive elements.
 */
function renderArticleCard(article, basePrefix) {
  const d = article.data;
  const href = `${basePrefix}articles/${encodeURIComponent(d.slug)}.html`;
  return `
  <article class="article-card" data-category="${escapeHtml(d.category)}" data-search="${escapeHtml(`${d.title} ${d.category} ${d.excerpt}`)}">
    <a href="${href}" class="article-cover-link" aria-label="قراءة مقالة ${escapeHtml(d.title)}">
      <img src="${basePrefix}${escapeHtml(d.cover)}" alt="${escapeHtml(d.coverAlt)}" class="article-cover" loading="lazy" />
    </a>
    <div class="article-card-body">
      <div class="meta-row">
        <span class="meta-tag">${escapeHtml(d.category)}</span>
        <span class="meta-sep" aria-hidden="true">·</span>
        <span class="meta-text">${escapeHtml(d.dateFormatted)}</span>
        <span class="meta-sep" aria-hidden="true">·</span>
        <span class="meta-text">${escapeHtml(d.readingTime)}</span>
      </div>
      <h3 class="card-title">
        <a href="${href}" class="card-title-link">${escapeHtml(d.title)}</a>
      </h3>
      <p class="card-excerpt">${escapeHtml(d.excerpt)}</p>
      <div class="card-actions">
        <a href="${href}" class="text-link">اقرأ المقالة كاملة ←</a>
      </div>
    </div>
  </article>`;
}

/**
 * Render category filter tabs (shared across Books and Articles archives).
 */
function renderCategoryTabs(categories, groupName, centered = false) {
  const allCats = ['الكل', ...categories];
  return `
  <div class="filter-bar${centered ? ' filter-bar-centered' : ''}" role="tablist" aria-label="تصفية حسب التصنيف" data-filter-group="${escapeHtml(groupName)}">
    ${allCats
      .map(
        (cat, idx) => `
      <button
        type="button"
        role="tab"
        class="filter-tab${idx === 0 ? ' is-active' : ''}"
        aria-selected="${idx === 0 ? 'true' : 'false'}"
        data-filter="${escapeHtml(cat)}"
      >${escapeHtml(cat)}</button>`
      )
      .join('')}
  </div>`;
}

/**
 * Main static site generation pipeline.
 */
export function buildSite() {
  const site = readMdFile(path.join(contentDir, 'site.md'));
  const author = readMdFile(path.join(contentDir, 'author.md'));
  const events = readMdFile(path.join(contentDir, 'events.md'));
  const contact = readMdFile(path.join(contentDir, 'contact.md'));
  const reviewsDoc = readMdFile(path.join(contentDir, 'reviews.md'));
  const books = readCollection('books');
  const articles = readCollection('articles');
  const reviews = parseReviews(reviewsDoc.markdown);

  fs.rmSync(distDir, { recursive: true, force: true });
  fs.mkdirSync(path.join(distDir, 'books'), { recursive: true });
  fs.mkdirSync(path.join(distDir, 'articles'), { recursive: true });

  copyDir(assetsDir, path.join(distDir, 'assets'));
  fs.copyFileSync(path.join(srcDir, 'styles.css'), path.join(distDir, 'styles.css'));
  fs.copyFileSync(path.join(srcDir, 'app.js'), path.join(distDir, 'app.js'));
  if (fs.existsSync(path.join(srcDir, 'admin.js'))) {
    fs.copyFileSync(path.join(srcDir, 'admin.js'), path.join(distDir, 'admin.js'));
  }

  const defaultBookCategories = ['رواية', 'مقالات', 'أدب رحلات', 'نصوص', 'دين', 'سياسة', 'علم اجتماع', 'فلسفة'];
  const bookCategories = [...new Set([...defaultBookCategories, ...books.map((b) => b.data.category)])];
  const articleCategories = [...new Set(articles.map((a) => a.data.category))];
  const latestBook = books[0];
  // Chronological reading order of the four flagship literary milestones (2016 -> 2026)
  const chronologicalBooks = books.slice(0, 4).reverse();
  const arabicOrdinals = ['الكتاب الأول', 'الكتاب الثاني', 'الكتاب الثالث', 'الكتاب الرابع'];
  const collectorFeatures = String(site.data.collectorFeatures || '').split('|').filter(Boolean);
  const leadBenefits = String(site.data.leadMagnetBenefits || '').split('|').filter(Boolean);

  // 1. Build Reference-Inspired Home Page (dist/index.html)
  const homeBody = `
  <section class="hero-section" aria-labelledby="hero-title">
    <div class="container hero-grid">
      <div class="hero-content">
        <span class="eyebrow-badge">${escapeHtml(site.data.heroBadge)}</span>
        <h1 id="hero-title" class="hero-title">
          ${escapeHtml(site.data.heroTitlePrefix)}
          <span class="hero-title-accent">${escapeHtml(site.data.heroTitleAccent)}</span>
          ${escapeHtml(site.data.heroTitleSuffix)}
        </h1>
        <p class="hero-lead">${escapeHtml(site.data.heroLead)}</p>

        <dl class="hero-kpis" aria-label="إحصائيات المسيرة الأدبية">
          <div class="kpi-item">
            <dt class="kpi-label">الخبرة الأدبية</dt>
            <dd class="kpi-value">${escapeHtml(author.data.yearsActive)}</dd>
          </div>
          <div class="kpi-item">
            <dt class="kpi-label">الإصدارات</dt>
            <dd class="kpi-value">${escapeHtml(author.data.booksCount)}</dd>
          </div>
          <div class="kpi-item">
            <dt class="kpi-label">التكريمات</dt>
            <dd class="kpi-value">${escapeHtml(author.data.awardsCount)}</dd>
          </div>
        </dl>

        <div class="hero-actions">
          <a href="books/index.html" class="btn btn-primary">${escapeHtml(site.data.heroPrimaryCta)}</a>
          <a href="about.html" class="btn btn-secondary">${escapeHtml(site.data.heroSecondaryCta)}</a>
        </div>

        <p class="author-signature" aria-label="توقيع الكاتب">${escapeHtml(site.data.signatureText)}</p>
      </div>

      <div class="hero-portrait-col">
        <figure class="hero-portrait-card">
          <img src="${escapeHtml(site.data.authorImage)}" alt="${escapeHtml(site.data.authorImageAlt)}" class="hero-portrait-img" />
          <figcaption class="hero-portrait-badge">${escapeHtml(site.data.heroPortraitBadge)}</figcaption>
        </figure>
      </div>
    </div>
  </section>

  <section class="section-block" aria-labelledby="books-section-title">
    <div class="container">
      <div class="section-header-centered">
        <span class="section-eyebrow">المكتبة الأدبية</span>
        <h2 id="books-section-title" class="section-heading">استكشف المؤلفات والعوالم السردية</h2>
        <p class="section-lead">مؤلفات مطبوعة بين الرواية والمقالة وأدب الرحلات والدين والسياسة وعلم الاجتماع والفلسفة، متاحة للتصفح مع مقتطفات مقروءة.</p>
      </div>

      ${renderCategoryTabs(bookCategories, 'home-books', true)}

      <div class="books-grid" data-filter-target="home-books">
        ${books.map((b) => renderBookCard(b, '')).join('\n')}
      </div>
      <p class="empty-state" data-empty-for="home-books" hidden>لا توجد مؤلفات مطابقة لهذا التصنيف حالياً.</p>

      <div class="section-cta-centered">
        <a href="books/index.html" class="btn btn-secondary">استعرض المكتبة الكاملة</a>
      </div>
    </div>
  </section>

  <section class="section-block section-tinted" id="reading-order" aria-labelledby="timeline-section-title">
    <div class="container">
      <div class="section-header-centered">
        <span class="section-eyebrow">دليل القارئ</span>
        <h2 id="timeline-section-title" class="section-heading">مسار القراءة الزمني للأعمال</h2>
        <p class="section-lead">تدرّج الكتب من النصوص التأملية الأولى إلى أحدث الروايات، لتجربة قراءةٍ مترابطة.</p>
      </div>

      <ol class="timeline-list">
        ${chronologicalBooks
          .map((book, idx) => {
            const d = book.data;
            const sideClass = idx % 2 === 0 ? 'timeline-item-start' : 'timeline-item-end';
            const stepNum = String(idx + 1).padStart(2, '0');
            const href = `books/${encodeURIComponent(d.slug)}.html`;
            return `
          <li class="timeline-item ${sideClass}">
            <div class="timeline-node" aria-hidden="true">${stepNum}</div>
            <article class="timeline-card">
              <a href="${href}" class="timeline-thumb-link" aria-label="معاينة كتاب ${escapeHtml(d.title)}">
                <img src="${escapeHtml(d.cover)}" alt="${escapeHtml(d.coverAlt)}" class="timeline-thumb" loading="lazy" />
              </a>
              <div class="timeline-card-body">
                <span class="timeline-step-label">${escapeHtml(arabicOrdinals[idx] || `الإصدار ${idx + 1}`)} · ${escapeHtml(d.year)}</span>
                <h3 class="timeline-title">
                  <a href="${href}" class="card-title-link">${escapeHtml(d.title)}</a>
                </h3>
                <p class="timeline-excerpt">${escapeHtml(d.summary)}</p>
                <div class="timeline-tags">
                  <span class="tag-chip">${escapeHtml(d.category)}</span>
                  <span class="tag-chip">${escapeHtml(d.pages)}</span>
                </div>
                <a href="${href}" class="text-link">اقرأ المقتطف ←</a>
              </div>
            </article>
          </li>`;
          })
          .join('\n')}
      </ol>

      <div class="section-cta-centered">
        <a href="books/index.html" class="btn btn-secondary">تصفح جميع الإصدارات بالترتيب</a>
      </div>
    </div>
  </section>

  <section class="collector-band" aria-labelledby="collector-title">
    <div class="container collector-grid">
      <div class="collector-media">
        <div class="collector-cover-frame">
          <img src="${escapeHtml(latestBook.data.cover)}" alt="${escapeHtml(latestBook.data.coverAlt)}" class="collector-cover-img" loading="lazy" />
          <span class="collector-cover-badge">${escapeHtml(site.data.collectorBadge)}</span>
        </div>
      </div>

      <div class="collector-content">
        <span class="collector-eyebrow">${escapeHtml(site.data.collectorBadge)}</span>
        <h2 id="collector-title" class="collector-title">${escapeHtml(site.data.collectorTitle)}</h2>
        <p class="collector-desc">${escapeHtml(site.data.collectorDescription)}</p>

        <ul class="collector-features" aria-label="مزايا الطبعة الخاصة">
          ${collectorFeatures.map((feat) => `<li class="collector-chip">${escapeHtml(feat)}</li>`).join('')}
        </ul>

        <div class="hero-actions">
          <a href="books/${encodeURIComponent(latestBook.data.slug)}.html" class="btn btn-primary">${escapeHtml(site.data.collectorPrimaryCta)}</a>
          <a href="books/${encodeURIComponent(latestBook.data.slug)}.html#book-excerpt" class="btn btn-dark-outline">${escapeHtml(site.data.collectorSecondaryCta)}</a>
        </div>

        <p class="collector-footnote">${escapeHtml(site.data.collectorFootnote)}</p>
      </div>
    </div>
  </section>

  <section class="section-block section-tinted" aria-labelledby="reviews-section-title">
    <div class="container">
      <div class="section-header-centered">
        <span class="section-eyebrow">أصداء نقدية</span>
        <h2 id="reviews-section-title" class="section-heading">${escapeHtml(reviewsDoc.data.title)}</h2>
        <p class="section-lead">${escapeHtml(reviewsDoc.data.subtitle)}</p>
      </div>

      <div class="reviews-grid">
        ${reviews
          .map(
            (rev) => `
          <article class="review-card">
            <div class="review-badge" aria-hidden="true">★★★★★</div>
            <blockquote class="review-quote">
              <p>«${escapeHtml(rev.quote)}»</p>
            </blockquote>
            <div class="review-author">
              <span class="review-source">${escapeHtml(rev.source)}</span>
              <span class="review-context">${escapeHtml(rev.context)}</span>
            </div>
          </article>`
          )
          .join('\n')}
      </div>
    </div>
  </section>

  <section class="section-block" aria-labelledby="articles-section-title">
    <div class="container">
      <div class="section-header-centered">
        <span class="section-eyebrow">من مكتب الكاتب</span>
        <h2 id="articles-section-title" class="section-heading">أحدث المقالات والدراسات</h2>
        <p class="section-lead">تأملات في الكتابة البطيئة، واللغة العربية، وقراءة المدن والمكتبات.</p>
      </div>

      <div class="articles-grid">
        ${articles.slice(0, 3).map((a) => renderArticleCard(a, '')).join('\n')}
      </div>

      <div class="section-cta-centered">
        <a href="articles/index.html" class="btn btn-secondary">عرض جميع المقالات</a>
      </div>
    </div>
  </section>

  <section class="section-block section-tinted" aria-labelledby="lead-magnet-title">
    <div class="container">
      <div class="lead-card">
        <div class="lead-card-media">
          <div class="lead-cover-wrap">
            <img src="${escapeHtml(articles[0].data.cover)}" alt="${escapeHtml(articles[0].data.coverAlt)}" class="lead-cover-img" loading="lazy" />
            <span class="lead-badge">${escapeHtml(site.data.leadMagnetBadge)}</span>
          </div>
        </div>

        <div class="lead-card-content">
          <h2 id="lead-magnet-title" class="section-heading">${escapeHtml(site.data.leadMagnetTitle)}</h2>
          <p class="lead-desc">${escapeHtml(site.data.leadMagnetLead)}</p>

          <ul class="lead-benefits">
            ${leadBenefits.map((item) => `<li><span class="check-dot" aria-hidden="true">✓</span><span>${escapeHtml(item)}</span></li>`).join('')}
          </ul>

          <form class="lead-form" id="newsletter-form" novalidate>
            <div class="lead-form-fields">
              <div>
                <label for="lead-name" class="sr-only">الاسم الأول</label>
                <input id="lead-name" name="firstName" type="text" class="form-input" placeholder="${escapeHtml(site.data.leadMagnetNamePlaceholder)}" />
              </div>
              <div>
                <label for="newsletter-email" class="sr-only">البريد الإلكتروني</label>
                <input
                  id="newsletter-email"
                  name="email"
                  type="email"
                  inputmode="email"
                  autocomplete="email"
                  required
                  placeholder="${escapeHtml(site.data.newsletterPlaceholder)}"
                  class="form-input"
                />
              </div>
            </div>
            <button type="submit" class="btn btn-primary btn-block">${escapeHtml(site.data.newsletterButton)}</button>
            <p class="form-feedback" id="newsletter-feedback" role="status" aria-live="polite"></p>
          </form>
        </div>
      </div>
    </div>
  </section>`;

  fs.writeFileSync(
    path.join(distDir, 'index.html'),
    renderLayout({
      site,
      pageTitle: site.data.siteTitle,
      pageDescription: site.data.heroLead,
      activeNav: 'home',
      basePrefix: '',
      bodyContent: homeBody,
      compactNewsletter: false,
      canonicalPath: '',
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'Person',
        name: site.data.brandName,
        description: site.data.brandSubtitle,
        url: String(site.data.siteUrl || '').replace(/\/+$/, ''),
        image: `${String(site.data.siteUrl || '').replace(/\/+$/, '')}/${String(site.data.authorImage || '')}`,
        knowsLanguage: 'Arabic',
      },
    }),
    'utf8'
  );

  // 2. Build Books Index (dist/books/index.html)
  const booksIndexBody = `
  <section class="page-header">
    <div class="container">
      <nav class="breadcrumb" aria-label="مسار التنقل">
        <a href="../index.html" class="breadcrumb-link">الرئيسية</a>
        <span aria-hidden="true">/</span>
        <span aria-current="page">المؤلفات</span>
      </nav>
      <h1 class="page-title">المؤلفات الكاملة</h1>
      <p class="page-subtitle">جميع الكتب المنشورة للكاتب الأنصاري، متاحة للتصفح مع مقتطفات مقروءة وبيانات الطبعات.</p>
      <div class="archive-controls">
        ${renderCategoryTabs(bookCategories, 'archive-books')}
        <div class="search-wrap">
          <label for="books-search" class="sr-only">ابحث في المؤلفات</label>
          <input id="books-search" type="search" class="form-input search-input" placeholder="ابحث بعنوان الكتاب أو موضوعه..." data-search-target="archive-books" />
        </div>
      </div>
    </div>
  </section>

  <section class="section-block">
    <div class="container">
      <div class="books-grid" data-filter-target="archive-books">
        ${books.map((b) => renderBookCard(b, '../')).join('\n')}
      </div>
      <p class="empty-state" data-empty-for="archive-books" hidden>لم يُعثر على كتب تطابق بحثك. جرّب كلمةً أخرى أو أعد ضبط التصنيف.</p>
    </div>
  </section>`;

  fs.writeFileSync(
    path.join(distDir, 'books', 'index.html'),
    renderLayout({
      site,
      pageTitle: 'المؤلفات الكاملة',
      pageDescription: 'أرشيف كتب ومؤلفات الكاتب الأنصاري مع مقتطفات مقروءة.',
      activeNav: 'books',
      basePrefix: '../',
      bodyContent: booksIndexBody,
      canonicalPath: 'books/',
    }),
    'utf8'
  );

  // 3. Build Individual Book Pages (dist/books/<slug>.html)
  for (const book of books) {
    const d = book.data;
    const relatedBooks = books.filter((b) => b.data.slug !== d.slug).slice(0, 3);
    const bookDetailBody = `
    <section class="page-header">
      <div class="container">
        <nav class="breadcrumb" aria-label="مسار التنقل">
          <a href="../index.html" class="breadcrumb-link">الرئيسية</a>
          <span aria-hidden="true">/</span>
          <a href="index.html" class="breadcrumb-link">المؤلفات</a>
          <span aria-hidden="true">/</span>
          <span aria-current="page">${escapeHtml(d.title)}</span>
        </nav>
      </div>
    </section>

    <section class="section-block">
      <div class="container book-detail-grid">
        <div class="book-detail-cover-wrap">
          <img src="../${escapeHtml(d.cover)}" alt="${escapeHtml(d.coverAlt)}" class="book-detail-cover" />
        </div>

        <div class="book-detail-info">
          <span class="eyebrow-badge">${escapeHtml(d.category)} · ${escapeHtml(d.year)}</span>
          <h1 class="detail-title">${escapeHtml(d.title)}</h1>
          <p class="detail-subtitle">${escapeHtml(d.subtitle)}</p>
          <p class="detail-summary">${escapeHtml(d.summary)}</p>

          <dl class="book-meta-table">
            <div class="meta-pair"><dt>الناشر</dt><dd>${escapeHtml(d.publisher)}</dd></div>
            <div class="meta-pair"><dt>سنة الإصدار</dt><dd>${escapeHtml(d.year)}</dd></div>
            <div class="meta-pair"><dt>عدد الصفحات</dt><dd>${escapeHtml(d.pages)}</dd></div>
            <div class="meta-pair"><dt>الترقيم الدولي</dt><dd dir="ltr">${escapeHtml(d.isbn)}</dd></div>
            <div class="meta-pair"><dt>التكريم / الطبعة</dt><dd>${escapeHtml(d.awards)}</dd></div>
          </dl>

          <div class="hero-actions">
            <a href="#book-excerpt" class="btn btn-primary">${escapeHtml(d.sampleLabel || 'اقرأ مقتطفاً من الكتاب')}</a>
            <a href="../contact.html" class="btn btn-secondary">طلب نسخة أو حقوق نشر</a>
          </div>
        </div>
      </div>
    </section>

    <section class="section-block section-bordered" id="book-excerpt">
      <div class="container reading-container">
        <div class="editorial-prose reading-prose">
          ${book.html}
        </div>
      </div>
    </section>

    <section class="section-block section-bordered" aria-labelledby="related-books-title">
      <div class="container">
        <h2 id="related-books-title" class="section-heading">مؤلفات أخرى للكاتب</h2>
        <div class="books-grid books-grid-3">
          ${relatedBooks.map((b) => renderBookCard(b, '../')).join('\n')}
        </div>
      </div>
    </section>`;

    fs.writeFileSync(
      path.join(distDir, 'books', `${d.slug}.html`),
      renderLayout({
        site,
        pageTitle: d.title,
        pageDescription: d.summary,
        activeNav: 'books',
        basePrefix: '../',
        bodyContent: bookDetailBody,
        includeReadingProgress: true,
        canonicalPath: `books/${encodeURIComponent(d.slug)}.html`,
      }),
      'utf8'
    );
  }

  // 4. Build Articles Index (dist/articles/index.html)
  const articlesIndexBody = `
  <section class="page-header">
    <div class="container">
      <nav class="breadcrumb" aria-label="مسار التنقل">
        <a href="../index.html" class="breadcrumb-link">الرئيسية</a>
        <span aria-hidden="true">/</span>
        <span aria-current="page">المقالات</span>
      </nav>
      <h1 class="page-title">المقالات والدراسات</h1>
      <p class="page-subtitle">نصوص ومقالات ثقافية في الأدب واللغة والمدن، صُممت لقراءةٍ هادئةٍ ومريحة.</p>
      <div class="archive-controls">
        ${renderCategoryTabs(articleCategories, 'archive-articles')}
        <div class="search-wrap">
          <label for="articles-search" class="sr-only">ابحث في المقالات</label>
          <input id="articles-search" type="search" class="form-input search-input" placeholder="ابحث في المقالات..." data-search-target="archive-articles" />
        </div>
      </div>
    </div>
  </section>

  <section class="section-block">
    <div class="container">
      <div class="articles-grid" data-filter-target="archive-articles">
        ${articles.map((a) => renderArticleCard(a, '../')).join('\n')}
      </div>
      <p class="empty-state" data-empty-for="archive-articles" hidden>لا توجد مقالات مطابقة لبحثك حالياً.</p>
    </div>
  </section>`;

  fs.writeFileSync(
    path.join(distDir, 'articles', 'index.html'),
    renderLayout({
      site,
      pageTitle: 'المقالات والدراسات',
      pageDescription: 'مقالات ودراسات أدبية بقلم الكاتب الأنصاري.',
      activeNav: 'articles',
      basePrefix: '../',
      bodyContent: articlesIndexBody,
      canonicalPath: 'articles/',
    }),
    'utf8'
  );

  // 5. Build Individual Article Reader Pages (dist/articles/<slug>.html)
  for (let idx = 0; idx < articles.length; idx += 1) {
    const article = articles[idx];
    const d = article.data;
    const prevArticle = articles[idx - 1];
    const nextArticle = articles[idx + 1];

    const tocHtml =
      article.headings.length > 0
        ? `<aside class="article-toc" aria-label="محتويات المقالة">
            <h2 class="toc-title">محتويات المقالة</h2>
            <ul class="toc-list">
              ${article.headings
                .map((h) => `<li><a href="#${h.id}" class="toc-link">${escapeHtml(h.text)}</a></li>`)
                .join('')}
            </ul>
          </aside>`
        : '';

    const articleBody = `
    <article class="article-reader">
      <header class="page-header">
        <div class="container reading-container">
          <nav class="breadcrumb" aria-label="مسار التنقل">
            <a href="../index.html" class="breadcrumb-link">الرئيسية</a>
            <span aria-hidden="true">/</span>
            <a href="index.html" class="breadcrumb-link">المقالات</a>
            <span aria-hidden="true">/</span>
            <span aria-current="page">${escapeHtml(d.category)}</span>
          </nav>

          <div class="meta-row">
            <span class="meta-tag">${escapeHtml(d.category)}</span>
            <span class="meta-sep" aria-hidden="true">·</span>
            <time datetime="${escapeHtml(d.date)}" class="meta-text">${escapeHtml(d.dateFormatted)}</time>
            <span class="meta-sep" aria-hidden="true">·</span>
            <span class="meta-text">${escapeHtml(d.readingTime)}</span>
          </div>

          <h1 class="detail-title">${escapeHtml(d.title)}</h1>
          <p class="page-subtitle">${escapeHtml(d.excerpt)}</p>
        </div>
      </header>

      <div class="container reading-container">
        <figure class="article-hero-figure">
          <img src="../${escapeHtml(d.cover)}" alt="${escapeHtml(d.coverAlt)}" class="article-hero-image" />
          <figcaption class="article-caption">${escapeHtml(d.coverAlt)}</figcaption>
        </figure>

        ${tocHtml}

        <div class="editorial-prose reading-prose">
          ${article.html}
        </div>

        <nav class="article-pager" aria-label="التنقل بين المقالات">
          <div>
            ${
              prevArticle
                ? `<span class="meta-text">المقالة السابقة</span><a href="${encodeURIComponent(
                    prevArticle.data.slug
                  )}.html" class="pager-link">${escapeHtml(prevArticle.data.title)}</a>`
                : ''
            }
          </div>
          <div>
            ${
              nextArticle
                ? `<span class="meta-text">المقالة التالية</span><a href="${encodeURIComponent(
                    nextArticle.data.slug
                  )}.html" class="pager-link">${escapeHtml(nextArticle.data.title)}</a>`
                : ''
            }
          </div>
        </nav>
      </div>
    </article>`;

    fs.writeFileSync(
      path.join(distDir, 'articles', `${d.slug}.html`),
      renderLayout({
        site,
        pageTitle: d.title,
        pageDescription: d.excerpt,
        activeNav: 'articles',
        basePrefix: '../',
        bodyContent: articleBody,
        includeReadingProgress: true,
        canonicalPath: `articles/${encodeURIComponent(d.slug)}.html`,
      }),
      'utf8'
    );
  }

  // 6. Build Author Biography Page (dist/about.html)
  const aboutBody = `
  <section class="page-header">
    <div class="container">
      <nav class="breadcrumb" aria-label="مسار التنقل">
        <a href="index.html" class="breadcrumb-link">الرئيسية</a>
        <span aria-hidden="true">/</span>
        <span aria-current="page">عن الكاتب</span>
      </nav>
      <div class="about-hero">
        <div class="portrait-frame">
          <img src="${escapeHtml(author.data.portrait)}" alt="${escapeHtml(author.data.portraitAlt)}" class="author-portrait" />
        </div>
        <div>
          <h1 class="page-title">${escapeHtml(author.data.title)}</h1>
          <p class="page-subtitle">${escapeHtml(author.data.subtitle)}</p>
          <dl class="hero-kpis">
            <div class="kpi-item"><dt class="kpi-label">الخبرة</dt><dd class="kpi-value">${escapeHtml(author.data.yearsActive)}</dd></div>
            <div class="kpi-item"><dt class="kpi-label">المؤلفات</dt><dd class="kpi-value">${escapeHtml(author.data.booksCount)}</dd></div>
            <div class="kpi-item"><dt class="kpi-label">المقالات</dt><dd class="kpi-value">${escapeHtml(author.data.articlesCount)}</dd></div>
            <div class="kpi-item"><dt class="kpi-label">الجوائز</dt><dd class="kpi-value">${escapeHtml(author.data.awardsCount)}</dd></div>
          </dl>
        </div>
      </div>
    </div>
  </section>

  <section class="section-block">
    <div class="container reading-container">
      <div class="editorial-prose reading-prose">
        ${author.html}
      </div>
    </div>
  </section>`;

  fs.writeFileSync(
    path.join(distDir, 'about.html'),
    renderLayout({
      site,
      pageTitle: author.data.title,
      pageDescription: author.data.subtitle,
      activeNav: 'about',
      basePrefix: '',
      bodyContent: aboutBody,
      canonicalPath: 'about.html',
    }),
    'utf8'
  );

  // 7. Build Events & Contact Page (dist/contact.html)
  const contactBody = `
  <section class="page-header">
    <div class="container">
      <nav class="breadcrumb" aria-label="مسار التنقل">
        <a href="index.html" class="breadcrumb-link">الرئيسية</a>
        <span aria-hidden="true">/</span>
        <span aria-current="page">الندوات والتواصل</span>
      </nav>
      <h1 class="page-title">${escapeHtml(contact.data.title)}</h1>
      <p class="page-subtitle">${escapeHtml(contact.data.subtitle)}</p>
    </div>
  </section>

  <section class="section-block">
    <div class="container two-col-editorial">
      <div>
        <div class="editorial-prose">
          ${events.html}
          <hr class="md-hr" />
          ${contact.html}
        </div>
        <dl class="book-meta-table">
          <div class="meta-pair"><dt>البريد الرسمي</dt><dd dir="ltr">${escapeHtml(contact.data.email)}</dd></div>
          <div class="meta-pair"><dt>المدن</dt><dd>${escapeHtml(contact.data.location)}</dd></div>
          <div class="meta-pair"><dt>الوكالة الأدبية</dt><dd>${escapeHtml(contact.data.agentName)}</dd></div>
        </dl>
      </div>

      <div class="contact-card">
        <h2 class="section-heading">أرسل رسالة مباشرة</h2>
        <p class="section-lead">للدعوات الثقافية، الاستفسارات الإعلامية، أو رسائل القراء.</p>
        <form id="contact-form" class="contact-form" novalidate>
          <div class="form-field">
            <label for="contact-name" class="form-label">الاسم الكامل</label>
            <input id="contact-name" name="name" type="text" required class="form-input" placeholder="مثال: ليلى المنصور" />
          </div>
          <div class="form-field">
            <label for="contact-email" class="form-label">البريد الإلكتروني</label>
            <input id="contact-email" name="email" type="email" required class="form-input" placeholder="name@example.com" />
          </div>
          <div class="form-field">
            <label for="contact-subject" class="form-label">موضوع الرسالة</label>
            <select id="contact-subject" name="subject" class="form-input">
              <option value="reader">رسالة قارئ</option>
              <option value="event">دعوة ندوة أو محاضرة</option>
              <option value="press">مقابلة صحفية</option>
              <option value="rights">حقوق النشر والترجمة</option>
            </select>
          </div>
          <div class="form-field">
            <label for="contact-message" class="form-label">نص الرسالة</label>
            <textarea id="contact-message" name="message" rows="5" required class="form-input form-textarea" placeholder="اكتب رسالتك هنا..."></textarea>
          </div>
          <button type="submit" class="btn btn-primary">إرسال الرسالة</button>
          <p id="contact-feedback" class="form-feedback" role="status" aria-live="polite"></p>
        </form>
      </div>
    </div>
  </section>`;

  fs.writeFileSync(
    path.join(distDir, 'contact.html'),
    renderLayout({
      site,
      pageTitle: contact.data.title,
      pageDescription: contact.data.subtitle,
      activeNav: 'contact',
      basePrefix: '',
      bodyContent: contactBody,
      canonicalPath: 'contact.html',
    }),
    'utf8'
  );

  // 8. Build Control Panel Data Manifest (dist/admin-data.json) & Page (dist/admin.html)
  const imageFiles = fs
    .readdirSync(path.join(assetsDir, 'images'))
    .filter((f) => /\.(png|jpe?g|webp|svg)$/i.test(f))
    .sort()
    .map((f) => `assets/images/${f}`);

  const adminManifest = {
    builtAt: new Date().toISOString(),
    images: imageFiles,
    singletons: [
      { key: 'site.md', label: 'إعدادات الموقع والواجهة', data: site.data, markdown: site.markdown },
      { key: 'author.md', label: 'السيرة الأدبية للكاتب', data: author.data, markdown: author.markdown },
      { key: 'events.md', label: 'الندوات واللقاءات', data: events.data, markdown: events.markdown },
      { key: 'reviews.md', label: 'شهادات النقاد', data: reviewsDoc.data, markdown: reviewsDoc.markdown },
      { key: 'contact.md', label: 'بيانات التواصل', data: contact.data, markdown: contact.markdown },
    ],
    books: books.map((b) => ({ fileName: b.fileName, data: b.data, markdown: b.markdown })),
    articles: articles.map((a) => ({ fileName: a.fileName, data: a.data, markdown: a.markdown })),
  };

  fs.writeFileSync(path.join(distDir, 'admin-data.json'), JSON.stringify(adminManifest, null, 2), 'utf8');

  const adminBody = `
  <section class="page-header">
    <div class="container admin-header-row">
      <div>
        <nav class="breadcrumb" aria-label="مسار التنقل">
          <a href="index.html" class="breadcrumb-link">الرئيسية</a>
          <span aria-hidden="true">/</span>
          <span aria-current="page">لوحة التحكم</span>
        </nav>
        <h1 class="page-title">لوحة تحكم الكاتب والمحتوى</h1>
        <p class="page-subtitle">إدارة ملفات Markdown الخاصة بالمؤلفات، والمقالات، والسيرة الذاتية، وإعدادات الموقع مع معاينة عربية فورية.</p>
      </div>
      <div class="admin-status-box">
        <span class="status-pill" id="admin-mode-badge">جارٍ التحقق من الاتصال...</span>
        <form id="admin-login-form" class="admin-login-form" hidden>
          <label for="admin-password" class="sr-only">كلمة مرور لوحة التحكم</label>
          <input id="admin-password" type="password" class="form-input" autocomplete="current-password" required placeholder="كلمة مرور لوحة التحكم" />
          <button type="submit" class="btn btn-primary btn-sm">تسجيل الدخول</button>
        </form>
        <button type="button" class="btn btn-secondary btn-sm" id="admin-logout-btn" hidden>تسجيل الخروج</button>
        <div class="admin-header-actions">
          <a href="index.html" class="btn btn-secondary">معاينة الموقع</a>
          <button type="button" class="btn btn-primary" id="admin-rebuild-btn">إعادة بناء الموقع</button>
        </div>
      </div>
    </div>
  </section>

  <section class="section-block admin-workspace">
    <div class="container">
      <div class="admin-tabs" role="tablist" aria-label="أقسام لوحة التحكم">
        <button type="button" role="tab" class="filter-tab is-active" aria-selected="true" data-admin-tab="overview">نظرة عامة</button>
        <button type="button" role="tab" class="filter-tab" aria-selected="false" data-admin-tab="books">المؤلفات (${books.length})</button>
        <button type="button" role="tab" class="filter-tab" aria-selected="false" data-admin-tab="articles">المقالات (${articles.length})</button>
        <button type="button" role="tab" class="filter-tab" aria-selected="false" data-admin-tab="profile">الملف الشخصي للكاتب</button>
        <button type="button" role="tab" class="filter-tab" aria-selected="false" data-admin-tab="pages">الصفحات والإعدادات</button>
        <button type="button" role="tab" class="filter-tab" aria-selected="false" data-admin-tab="media">مكتبة الصور (${imageFiles.length})</button>
      </div>

      <p id="admin-global-status" class="admin-banner" role="status" aria-live="polite" hidden></p>

      <!-- Tab 1: Overview -->
      <div class="admin-panel" data-admin-panel="overview">
        <div class="admin-kpi-grid">
          <div class="admin-kpi-card">
            <span class="kpi-label">المؤلفات المنشورة</span>
            <strong class="admin-kpi-num" id="kpi-books">${books.length}</strong>
            <button type="button" class="text-link admin-jump-btn" data-jump-tab="books">إدارة الكتب ←</button>
          </div>
          <div class="admin-kpi-card">
            <span class="kpi-label">المقالات والدراسات</span>
            <strong class="admin-kpi-num" id="kpi-articles">${articles.length}</strong>
            <button type="button" class="text-link admin-jump-btn" data-jump-tab="articles">إدارة المقالات ←</button>
          </div>
          <div class="admin-kpi-card">
            <span class="kpi-label">الصفحات الأساسية</span>
            <strong class="admin-kpi-num">5</strong>
            <button type="button" class="text-link admin-jump-btn" data-jump-tab="pages">تعديل الإعدادات ←</button>
          </div>
          <div class="admin-kpi-card">
            <span class="kpi-label">الصور والأغلفة</span>
            <strong class="admin-kpi-num" id="kpi-images">${imageFiles.length}</strong>
            <button type="button" class="text-link admin-jump-btn" data-jump-tab="media">تصفح المكتبة ←</button>
          </div>
        </div>

        <div class="admin-overview-grid">
          <div class="contact-card">
            <h2 class="section-heading">إجراءات سريعة</h2>
            <p class="section-lead">أضف محتوى جديداً بصيغة Markdown مباشرة أو افتح الملفات الحالية للتعديل.</p>
            <div class="hero-actions admin-quick-actions">
              <button type="button" class="btn btn-primary" id="quick-new-book">+ إضافة كتاب جديد</button>
              <button type="button" class="btn btn-secondary" id="quick-new-article">+ كتابة مقالة جديدة</button>
              <button type="button" class="btn btn-secondary" data-jump-tab="profile">تعديل الملف الشخصي</button>
              <button type="button" class="btn btn-secondary" data-jump-tab="media">رفع صورة أو غلاف</button>
            </div>
          </div>
          <div class="contact-card">
            <h2 class="section-heading">حالة البناء المصدري</h2>
            <p class="section-lead">آخر تحديث للموقع الثابت في <code>dist/</code>:</p>
            <dl class="book-meta-table">
              <div class="meta-pair"><dt>وقت البناء</dt><dd id="overview-built-at" dir="ltr">${escapeHtml(adminManifest.builtAt)}</dd></div>
              <div class="meta-pair"><dt>الوضع النشط</dt><dd id="overview-mode-text">جارٍ الفحص...</dd></div>
            </dl>
          </div>
        </div>
      </div>

      <!-- Tab 2: Books Manager -->
      <div class="admin-panel" data-admin-panel="books" hidden>
        <div class="admin-split">
          <aside class="admin-sidebar" aria-label="قائمة المؤلفات">
            <div class="admin-sidebar-head">
              <h2 class="toc-title">ملفات الكتب (.md)</h2>
              <button type="button" class="btn btn-primary btn-sm" id="new-book-btn">+ كتاب جديد</button>
            </div>
            <ul class="admin-item-list" id="books-list"></ul>
          </aside>

          <div class="admin-editor-wrap">
            <form id="book-editor-form" class="admin-form" novalidate>
              <div class="admin-editor-head">
                <h2 class="section-heading" id="book-editor-heading">تحرير كتاب</h2>
                <div class="admin-editor-actions">
                  <button type="button" class="btn btn-secondary btn-sm" id="download-book-btn">تنزيل .md</button>
                  <button type="button" class="btn btn-danger btn-sm" id="delete-book-btn">حذف</button>
                  <button type="submit" class="btn btn-primary btn-sm" id="save-book-btn">حفظ وإعادة البناء</button>
                </div>
              </div>

              <div class="admin-fields-grid">
                <div class="form-field">
                  <label for="book-filename" class="form-label">اسم الملف (.md)</label>
                  <input id="book-filename" name="fileName" type="text" class="form-input" dir="ltr" required placeholder="05-new-book.md" />
                </div>
                <div class="form-field">
                  <label for="book-slug" class="form-label">المعرّف (Slug)</label>
                  <input id="book-slug" name="slug" type="text" class="form-input" dir="ltr" required placeholder="new-book" />
                </div>
                <div class="form-field">
                  <label for="book-title" class="form-label">عنوان الكتاب</label>
                  <input id="book-title" name="title" type="text" class="form-input" required />
                </div>
                <div class="form-field">
                  <label for="book-subtitle" class="form-label">العنوان الفرعي</label>
                  <input id="book-subtitle" name="subtitle" type="text" class="form-input" />
                </div>
                <div class="form-field">
                  <label for="book-category" class="form-label">التصنيف</label>
                  <input id="book-category" name="category" type="text" class="form-input" placeholder="رواية" />
                </div>
                <div class="form-field">
                  <label for="book-year" class="form-label">سنة الإصدار</label>
                  <input id="book-year" name="year" type="text" class="form-input" placeholder="٢٠٢٦" />
                </div>
                <div class="form-field">
                  <label for="book-pages" class="form-label">عدد الصفحات</label>
                  <input id="book-pages" name="pages" type="text" class="form-input" placeholder="٢٤٠ صفحة" />
                </div>
                <div class="form-field">
                  <label for="book-publisher" class="form-label">الناشر</label>
                  <input id="book-publisher" name="publisher" type="text" class="form-input" />
                </div>
                <div class="form-field">
                  <label for="book-isbn" class="form-label">ISBN</label>
                  <input id="book-isbn" name="isbn" type="text" class="form-input" dir="ltr" />
                </div>
                <div class="form-field">
                  <label for="book-cover" class="form-label">صورة الغلاف</label>
                  <select id="book-cover" name="cover" class="form-input"></select>
                </div>
                <div class="form-field">
                  <label for="book-awards" class="form-label">الجوائز / الطبعة</label>
                  <input id="book-awards" name="awards" type="text" class="form-input" />
                </div>
                <div class="form-field">
                  <label for="book-sample-label" class="form-label">نص زر المقتطف</label>
                  <input id="book-sample-label" name="sampleLabel" type="text" class="form-input" placeholder="اقرأ الفصل الأول" />
                </div>
              </div>

              <div class="form-field">
                <label for="book-summary" class="form-label">الملخص التعريفي</label>
                <textarea id="book-summary" name="summary" rows="2" class="form-input"></textarea>
              </div>

              <div class="admin-split-preview">
                <div class="form-field">
                  <label for="book-markdown" class="form-label">محتوى Markdown (التعريف والمقتطف)</label>
                  <textarea id="book-markdown" name="markdown" rows="12" class="form-input admin-code-area"></textarea>
                </div>
                <div class="admin-preview-box">
                  <span class="form-label">معاينة عربية فورية (RTL)</span>
                  <div id="book-preview" class="editorial-prose admin-preview-body"></div>
                </div>
              </div>
            </form>
          </div>
        </div>
      </div>

      <!-- Tab 3: Articles Manager -->
      <div class="admin-panel" data-admin-panel="articles" hidden>
        <div class="admin-split">
          <aside class="admin-sidebar" aria-label="قائمة المقالات">
            <div class="admin-sidebar-head">
              <h2 class="toc-title">ملفات المقالات (.md)</h2>
              <button type="button" class="btn btn-primary btn-sm" id="new-article-btn">+ مقالة جديدة</button>
            </div>
            <ul class="admin-item-list" id="articles-list"></ul>
          </aside>

          <div class="admin-editor-wrap">
            <form id="article-editor-form" class="admin-form" novalidate>
              <div class="admin-editor-head">
                <h2 class="section-heading" id="article-editor-heading">تحرير مقالة</h2>
                <div class="admin-editor-actions">
                  <button type="button" class="btn btn-secondary btn-sm" id="download-article-btn">تنزيل .md</button>
                  <button type="button" class="btn btn-danger btn-sm" id="delete-article-btn">حذف</button>
                  <button type="submit" class="btn btn-primary btn-sm" id="save-article-btn">حفظ وإعادة البناء</button>
                </div>
              </div>

              <div class="admin-fields-grid">
                <div class="form-field">
                  <label for="article-filename" class="form-label">اسم الملف (.md)</label>
                  <input id="article-filename" name="fileName" type="text" class="form-input" dir="ltr" required placeholder="05-new-essay.md" />
                </div>
                <div class="form-field">
                  <label for="article-slug" class="form-label">المعرّف (Slug)</label>
                  <input id="article-slug" name="slug" type="text" class="form-input" dir="ltr" required placeholder="new-essay" />
                </div>
                <div class="form-field">
                  <label for="article-title" class="form-label">عنوان المقالة</label>
                  <input id="article-title" name="title" type="text" class="form-input" required />
                </div>
                <div class="form-field">
                  <label for="article-category" class="form-label">التصنيف</label>
                  <input id="article-category" name="category" type="text" class="form-input" placeholder="مقالات نقدية" />
                </div>
                <div class="form-field">
                  <label for="article-date" class="form-label">التاريخ (ISO)</label>
                  <input id="article-date" name="date" type="text" class="form-input" dir="ltr" placeholder="2026-12-02" />
                </div>
                <div class="form-field">
                  <label for="article-date-formatted" class="form-label">التاريخ بالعربية</label>
                  <input id="article-date-formatted" name="dateFormatted" type="text" class="form-input" placeholder="٢ ديسمبر ٢٠٢٦" />
                </div>
                <div class="form-field">
                  <label for="article-reading-time" class="form-label">مدة القراءة</label>
                  <input id="article-reading-time" name="readingTime" type="text" class="form-input" placeholder="٥ دقائق للقراءة" />
                </div>
                <div class="form-field">
                  <label for="article-cover" class="form-label">صورة المقالة</label>
                  <select id="article-cover" name="cover" class="form-input"></select>
                </div>
              </div>

              <div class="form-field">
                <label for="article-excerpt" class="form-label">المقتطف الافتتاحي</label>
                <textarea id="article-excerpt" name="excerpt" rows="2" class="form-input"></textarea>
              </div>

              <div class="admin-split-preview">
                <div class="form-field">
                  <label for="article-markdown" class="form-label">نص المقالة (Markdown)</label>
                  <textarea id="article-markdown" name="markdown" rows="12" class="form-input admin-code-area"></textarea>
                </div>
                <div class="admin-preview-box">
                  <span class="form-label">معاينة عربية فورية (RTL)</span>
                  <div id="article-preview" class="editorial-prose admin-preview-body"></div>
                </div>
              </div>
            </form>
          </div>
        </div>
      </div>

      <!-- Tab 4: Author Profile -->
      <div class="admin-panel" data-admin-panel="profile" hidden>
        <form id="author-profile-form" class="admin-form admin-editor-wrap" novalidate>
          <div class="admin-editor-head">
            <h2 class="section-heading">الملف الشخصي للكاتب</h2>
            <div class="admin-editor-actions">
              <button type="submit" class="btn btn-primary btn-sm" id="save-author-profile-btn">حفظ الملف الشخصي</button>
            </div>
          </div>
          <div class="admin-fields-grid">
            <div class="form-field">
              <label for="author-profile-title" class="form-label">عنوان الصفحة</label>
              <input id="author-profile-title" type="text" class="form-input" />
            </div>
            <div class="form-field">
              <label for="author-profile-subtitle" class="form-label">العنوان الفرعي</label>
              <input id="author-profile-subtitle" type="text" class="form-input" />
            </div>
            <div class="form-field">
              <label for="author-profile-portrait" class="form-label">الصورة الشخصية</label>
              <select id="author-profile-portrait" class="form-input"></select>
            </div>
            <div class="form-field">
              <label for="author-profile-portrait-alt" class="form-label">الوصف البديل للصورة</label>
              <input id="author-profile-portrait-alt" type="text" class="form-input" />
            </div>
            <div class="form-field">
              <label for="author-profile-years" class="form-label">سنوات النشاط</label>
              <input id="author-profile-years" type="text" class="form-input" />
            </div>
            <div class="form-field">
              <label for="author-profile-books" class="form-label">عدد الكتب</label>
              <input id="author-profile-books" type="text" class="form-input" />
            </div>
            <div class="form-field">
              <label for="author-profile-articles" class="form-label">عدد المقالات</label>
              <input id="author-profile-articles" type="text" class="form-input" />
            </div>
            <div class="form-field">
              <label for="author-profile-awards" class="form-label">عدد الجوائز</label>
              <input id="author-profile-awards" type="text" class="form-input" />
            </div>
          </div>
          <div class="form-field">
            <label for="author-profile-markdown" class="form-label">السيرة الذاتية (Markdown)</label>
            <textarea id="author-profile-markdown" rows="14" class="form-input admin-code-area"></textarea>
          </div>
        </form>
      </div>

      <!-- Tab 5: Singleton Pages & Settings -->
      <div class="admin-panel" data-admin-panel="pages" hidden>
        <div class="admin-split">
          <aside class="admin-sidebar" aria-label="ملفات الإعدادات والصفحات">
            <div class="admin-sidebar-head">
              <h2 class="toc-title">الصفحات والإعدادات</h2>
            </div>
            <ul class="admin-item-list" id="pages-list"></ul>
          </aside>

          <div class="admin-editor-wrap">
            <form id="page-editor-form" class="admin-form" novalidate>
              <div class="admin-editor-head">
                <h2 class="section-heading" id="page-editor-heading">تحرير صفحة</h2>
                <div class="admin-editor-actions">
                  <button type="button" class="btn btn-secondary btn-sm" id="download-page-btn">تنزيل .md</button>
                  <button type="submit" class="btn btn-primary btn-sm" id="save-page-btn">حفظ وإعادة البناء</button>
                </div>
              </div>

              <div id="page-frontmatter-fields" class="admin-fields-grid"></div>

              <div class="admin-split-preview">
                <div class="form-field">
                  <label for="page-markdown" class="form-label">محتوى Markdown</label>
                  <textarea id="page-markdown" name="markdown" rows="12" class="form-input admin-code-area"></textarea>
                </div>
                <div class="admin-preview-box">
                  <span class="form-label">معاينة عربية فورية (RTL)</span>
                  <div id="page-preview" class="editorial-prose admin-preview-body"></div>
                </div>
              </div>
            </form>
          </div>
        </div>
      </div>

      <!-- Tab 6: Media Library -->
      <div class="admin-panel" data-admin-panel="media" hidden>
        <div class="admin-upload-card">
          <div>
            <h2 class="section-heading">رفع صورة أو غلاف</h2>
            <p class="section-lead">اختر صورة JPG أو PNG أو WebP أو SVG ليتم حفظها في مكتبة الموقع وإتاحتها فوراً للأغلفة والصورة الشخصية.</p>
          </div>
          <form id="media-upload-form" class="admin-upload-form">
            <input id="media-upload-input" type="file" class="form-input" accept="image/jpeg,image/png,image/webp,image/svg+xml" />
            <button type="submit" class="btn btn-primary" id="media-upload-btn">رفع الصورة</button>
          </form>
        </div>
        <div class="media-grid" id="media-grid"></div>
      </div>
    </div>
  </section>`;

  fs.writeFileSync(
    path.join(distDir, 'admin.html'),
    renderLayout({
      site,
      pageTitle: 'لوحة التحكم',
      pageDescription: 'لوحة تحكم الكاتب الأنصاري لإدارة ملفات Markdown والموقع.',
      activeNav: 'admin',
      basePrefix: '',
      bodyContent: adminBody,
      compactNewsletter: false,
      canonicalPath: 'admin.html',
    }).replace('</body>', '  <script src="admin.js" defer></script>\n</body>'),
    'utf8'
  );

  const siteUrl = String(site.data.siteUrl || '').replace(/\/+$/, '');
  const pagePaths = [
    '',
    'about.html',
    'contact.html',
    'admin.html',
    'books/',
    'articles/',
    ...books.map((book) => `books/${encodeURIComponent(book.data.slug)}.html`),
    ...articles.map((article) => `articles/${encodeURIComponent(article.data.slug)}.html`),
  ];
  if (siteUrl) {
    fs.writeFileSync(
      path.join(distDir, 'sitemap.xml'),
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pagePaths
        .map((pagePath) => `  <url><loc>${escapeHtml(`${siteUrl}/${pagePath}`)}</loc></url>`)
        .join('\n')}\n</urlset>\n`,
      'utf8'
    );
    fs.writeFileSync(
      path.join(distDir, 'robots.txt'),
      `User-agent: *\nAllow: /\nDisallow: /admin.html\n\nSitemap: ${siteUrl}/sitemap.xml\n`,
      'utf8'
    );
  }

  fs.writeFileSync(
    path.join(distDir, '404.html'),
    `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>الصفحة غير موجودة | ${escapeHtml(site.data.brandName)}</title>
  <link rel="icon" href="/assets/favicon.svg" type="image/svg+xml" />
  <link rel="stylesheet" href="/styles.css" />
</head>
<body>
  <main id="main-content" class="container not-found-page">
    <h1>٤٠٤ — الصفحة غير موجودة</h1>
    <p>تعذّر العثور على الصفحة المطلوبة.</p>
    <p><a class="btn btn-primary" href="/">العودة إلى الرئيسية</a></p>
  </main>
</body>
</html>`,
    'utf8'
  );

  console.log(`Built ${books.length} book pages, ${articles.length} article pages, admin control panel, and 4 core pages into dist/`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  buildSite();
}
