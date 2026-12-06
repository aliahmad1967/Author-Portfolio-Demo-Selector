import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { buildSite } from './build.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const contentDir = path.join(rootDir, 'content');
const distDir = path.join(rootDir, 'dist');
const port = Number(process.env.PORT || 4173);
const cmsPassword = process.env.CMS_PASSWORD || crypto.randomBytes(24).toString('hex');
const sessions = new Set();
const publicDataDir = path.join(rootDir, 'data');
const submissionLogPath = path.join(publicDataDir, 'submissions.ndjson');

const ALLOWED_SINGLETONS = new Set(['site.md', 'author.md', 'events.md', 'reviews.md', 'contact.md']);
const COLLECTION_FILE_RE = /^[a-z0-9][a-z0-9-]*\.md$/i;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
};

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(payload));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 12 * 1024 * 1024) {
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error('Invalid JSON payload'));
      }
    });
    req.on('error', reject);
  });
}

function serializeMarkdown(frontmatter, markdown) {
  const lines = ['---'];
  for (const [k, v] of Object.entries(frontmatter || {})) {
    if (!/^[a-zA-Z0-9_]+$/.test(k)) continue;
    const cleanVal = String(v ?? '').replace(/\r?\n/g, ' ').trim();
    lines.push(`${k}: ${cleanVal}`);
  }
  lines.push('---', '', String(markdown ?? '').trim(), '');
  return lines.join('\n');
}

function resolveTargetFile(scope, fileName) {
  if (scope === 'singletons') {
    if (!ALLOWED_SINGLETONS.has(fileName)) return null;
    return path.join(contentDir, fileName);
  }
  if (scope === 'books' || scope === 'articles') {
    if (!COLLECTION_FILE_RE.test(fileName)) return null;
    return path.join(contentDir, scope, fileName);
  }
  return null;
}

function readManifest() {
  const manifestPath = path.join(distDir, 'admin-data.json');
  if (!fs.existsSync(manifestPath)) {
    buildSite();
  }
  return JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
}

function getCookie(req, name) {
  const cookies = String(req.headers.cookie || '').split(';');
  for (const cookie of cookies) {
    const [key, ...rest] = cookie.trim().split('=');
    if (key === name) return decodeURIComponent(rest.join('='));
  }
  return '';
}

function isCmsAuthorized(req) {
  return sessions.has(getCookie(req, 'cms_session'));
}

function requireCmsAuth(req, res) {
  if (isCmsAuthorized(req)) return true;
  sendJson(res, 401, { ok: false, error: 'يجب تسجيل الدخول إلى لوحة التحكم أولاً.' });
  return false;
}

function appendSubmission(type, payload) {
  fs.mkdirSync(publicDataDir, { recursive: true });
  fs.appendFileSync(
    submissionLogPath,
    `${JSON.stringify({ type, createdAt: new Date().toISOString(), ...payload })}\n`,
    'utf8'
  );
}

function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || '').trim());
}

const server = http.createServer(async (req, res) => {
  const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);

  if (urlPath === '/api/login' && req.method === 'POST') {
    try {
      const body = await readJsonBody(req);
      const provided = Buffer.from(String(body.password || ''));
      const expected = Buffer.from(cmsPassword);
      const valid =
        provided.length === expected.length &&
        crypto.timingSafeEqual(provided, expected);
      if (!valid) {
        sendJson(res, 401, { ok: false, error: 'كلمة المرور غير صحيحة.' });
        return;
      }
      const token = crypto.randomBytes(32).toString('hex');
      sessions.add(token);
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Set-Cookie': `cms_session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800`,
      });
      res.end(JSON.stringify({ ok: true, message: 'تم تسجيل الدخول بنجاح.' }));
    } catch (err) {
      sendJson(res, 400, { ok: false, error: err.message });
    }
    return;
  }

  if (urlPath === '/api/logout' && req.method === 'POST') {
    sessions.delete(getCookie(req, 'cms_session'));
    res.writeHead(200, {
      'Content-Type': 'application/json; charset=utf-8',
      'Set-Cookie': 'cms_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0',
    });
    res.end(JSON.stringify({ ok: true }));
    return;
  }

  if (urlPath === '/api/subscribe' && req.method === 'POST') {
    try {
      const body = await readJsonBody(req);
      const email = String(body.email || '').trim();
      if (!isValidEmail(email)) {
        sendJson(res, 400, { ok: false, error: 'يرجى إدخال بريد إلكتروني صحيح للاشتراك.' });
        return;
      }
      appendSubmission('newsletter', { email, firstName: String(body.firstName || '').trim() });
      sendJson(res, 200, { ok: true, message: 'تم اشتراكك بنجاح في نشرة «رسائل الحبر». أهلاً بك!' });
    } catch (err) {
      sendJson(res, 400, { ok: false, error: err.message });
    }
    return;
  }

  if (urlPath === '/api/contact' && req.method === 'POST') {
    try {
      const body = await readJsonBody(req);
      const name = String(body.name || '').trim();
      const email = String(body.email || '').trim();
      const message = String(body.message || '').trim();
      if (!name) {
        sendJson(res, 400, { ok: false, error: 'يرجى كتابة الاسم الكامل.' });
        return;
      }
      if (!isValidEmail(email)) {
        sendJson(res, 400, { ok: false, error: 'يرجى إدخال بريد إلكتروني صحيح.' });
        return;
      }
      if (!message) {
        sendJson(res, 400, { ok: false, error: 'يرجى كتابة نص الرسالة قبل الإرسال.' });
        return;
      }
      appendSubmission('contact', {
        name,
        email,
        subject: String(body.subject || 'reader').trim(),
        message,
      });
      sendJson(res, 200, { ok: true, message: 'شكراً لتواصلك مع مكتب الكاتب الأنصاري. تم استلام رسالتك وسيتم الرد قريباً.' });
    } catch (err) {
      sendJson(res, 400, { ok: false, error: err.message });
    }
    return;
  }

  // Local CMS API Endpoints
  if (urlPath === '/api/content' && req.method === 'GET') {
    if (!requireCmsAuth(req, res)) return;
    const manifest = readManifest();
    sendJson(res, 200, { ok: true, liveApi: true, manifest });
    return;
  }

  if (urlPath === '/api/rebuild' && req.method === 'POST') {
    if (!requireCmsAuth(req, res)) return;
    buildSite();
    const manifest = readManifest();
    sendJson(res, 200, { ok: true, manifest });
    return;
  }

  if (urlPath === '/api/save' && req.method === 'POST') {
    if (!requireCmsAuth(req, res)) return;
    try {
      const body = await readJsonBody(req);
      const targetPath = resolveTargetFile(body.scope, body.fileName);
      if (!targetPath) {
        sendJson(res, 400, { ok: false, error: 'اسم الملف أو المسار غير صالح.' });
        return;
      }
      const mdContent = serializeMarkdown(body.frontmatter, body.markdown);
      fs.writeFileSync(targetPath, mdContent, 'utf8');
      if (body.scope === 'singletons' && body.fileName === 'author.md') {
        const sitePath = path.join(contentDir, 'site.md');
        let siteContent = fs.readFileSync(sitePath, 'utf8');
        const portrait = String(body.frontmatter.portrait || '').replace(/\r?\n/g, ' ').trim();
        const portraitAlt = String(body.frontmatter.portraitAlt || '').replace(/\r?\n/g, ' ').trim();
        if (portrait) {
          siteContent = siteContent.replace(/^authorImage:\s.*$/m, `authorImage: ${portrait}`);
        }
        if (portraitAlt) {
          siteContent = siteContent.replace(/^authorImageAlt:\s.*$/m, `authorImageAlt: ${portraitAlt}`);
        }
        fs.writeFileSync(sitePath, siteContent, 'utf8');
      }
      buildSite();
      const manifest = readManifest();
      sendJson(res, 200, { ok: true, manifest });
    } catch (err) {
      sendJson(res, 400, { ok: false, error: err.message });
    }
    return;
  }

  if (urlPath === '/api/delete' && req.method === 'POST') {
    if (!requireCmsAuth(req, res)) return;
    try {
      const body = await readJsonBody(req);
      if (body.scope !== 'books' && body.scope !== 'articles') {
        sendJson(res, 400, { ok: false, error: 'لا يمكن حذف ملفات الإعدادات الأساسية.' });
        return;
      }
      const targetPath = resolveTargetFile(body.scope, body.fileName);
      if (!targetPath || !fs.existsSync(targetPath)) {
        sendJson(res, 404, { ok: false, error: 'الملف غير موجود.' });
        return;
      }
      fs.unlinkSync(targetPath);
      buildSite();
      const manifest = readManifest();
      sendJson(res, 200, { ok: true, manifest });
    } catch (err) {
      sendJson(res, 400, { ok: false, error: err.message });
    }
    return;
  }

  if (urlPath === '/api/upload' && req.method === 'POST') {
    if (!requireCmsAuth(req, res)) return;
    try {
      const body = await readJsonBody(req);
      const originalName = String(body.fileName || '').trim();
      const base64 = String(body.data || '').replace(/^data:[^;]+;base64,/, '');
      const allowedTypes = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml']);
      const contentType = String(body.contentType || '');
      if (!allowedTypes.has(contentType)) {
        sendJson(res, 400, { ok: false, error: 'يجب رفع صورة بصيغة JPG أو PNG أو WebP أو SVG.' });
        return;
      }
      if (!base64) {
        sendJson(res, 400, { ok: false, error: 'لم يتم اختيار ملف صورة.' });
        return;
      }
      const extMap = {
        'image/jpeg': '.jpg',
        'image/png': '.png',
        'image/webp': '.webp',
        'image/svg+xml': '.svg',
      };
      const stem = originalName
        .replace(/\.[^.]+$/, '')
        .normalize('NFKD')
        .replace(/[^\x20-\x7E]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '') || 'author-image';
      const fileName = `${stem}${extMap[contentType]}`;
      const imagesDir = path.join(rootDir, 'assets', 'images');
      fs.mkdirSync(imagesDir, { recursive: true });
      fs.writeFileSync(path.join(imagesDir, fileName), Buffer.from(base64, 'base64'));
      buildSite();
      const manifest = readManifest();
      sendJson(res, 200, {
        ok: true,
        path: `assets/images/${fileName}`,
        manifest,
      });
    } catch (err) {
      sendJson(res, 400, { ok: false, error: err.message });
    }
    return;
  }

  // Static files from dist/
  const safePath = path.normalize(urlPath).replace(/^(\.\.[/\\])+/, '');
  let filePath = path.join(distDir, safePath === '/' ? 'index.html' : safePath);

  if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
    filePath = path.join(filePath, 'index.html');
  }

  if (!fs.existsSync(filePath)) {
    const notFoundPath = path.join(distDir, '404.html');
    res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
    fs.createReadStream(fs.existsSync(notFoundPath) ? notFoundPath : path.join(distDir, 'index.html')).pipe(res);
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
  fs.createReadStream(filePath).pipe(res);
});

server.listen(port, '127.0.0.1', () => {
  console.log(`Ansari Arabic author site & control panel running at http://127.0.0.1:${port}`);
  if (!process.env.CMS_PASSWORD) {
    console.log(`CMS login password (generated for this session): ${cmsPassword}`);
  }
});
