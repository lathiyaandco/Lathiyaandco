/**
 * Builds the site into dist/.
 *
 * The site is hand-written HTML. This copies it as is, then adds the articles
 * published in Sanity:
 *   - one page per article at /resources/<slug>
 *   - a card for each on /resources (inside the post grid)
 *   - a <url> for each in sitemap.xml
 *
 * The dataset is public and only published documents are read, so no token is
 * needed and a draft can never reach the site. If SANITY_PROJECT_ID is not
 * set, the site is built without Sanity articles. If Sanity is configured but
 * cannot be read, the build fails, so a broken fetch never deploys a site with
 * every article missing.
 */
import { cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(ROOT, 'dist');
const SITE = 'https://lathiyaandco.com';
// From the environment, never from the repo: .env locally (see .env.example),
// repository variables in GitHub Actions.
const cms = {
  projectId: process.env.SANITY_PROJECT_ID ?? '',
  dataset: process.env.SANITY_DATASET || 'production',
  apiVersion: '2025-02-19',
};

// Not copied to dist: tooling, sources and the build output itself.
const SKIP = new Set([
  '.git', '.github', '.scripts', 'scripts', 'studio', 'dist', 'node_modules',
  'package.json', 'package-lock.json', '.env', '.env.example', '.node-version', '.gitignore',
  'README.md', 'DEPLOY.md',
]);

export const CATEGORIES = {
  'income-tax': 'Income Tax',
  audit: 'Tax Audit',
  advisory: 'Advisory',
};

const QUERY = `*[_type == "post" && defined(slug.current)] | order(publishDate desc) {
  "slug": slug.current, title, description, category, publishDate, updatedDate,
  tldr, quickAnswer, body, faqs,
  "author": author->{ _id, name, credential, linkedin, bio, focus, "photo": photo.asset->url },
  "reviewer": reviewer->{ _id, name, credential, linkedin },
  "hero": heroImage{ alt, caption, "url": asset->url,
    "w": asset->metadata.dimensions.width, "h": asset->metadata.dimensions.height }
}`;

async function fetchPosts() {
  if (!cms.projectId) {
    console.warn('SANITY_PROJECT_ID is not set: building without Sanity articles.');
    return [];
  }
  const url = new URL(
    `https://${cms.projectId}.api.sanity.io/v${cms.apiVersion}/data/query/${cms.dataset}`,
  );
  url.searchParams.set('query', QUERY);
  url.searchParams.set('perspective', 'published');
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Sanity query failed: ${res.status} ${await res.text()}`);
  return (await res.json()).result;
}

// ---------- Portable Text to HTML ----------

const esc = (s = '') =>
  String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

function slugger() {
  const seen = new Map();
  return (text) => {
    const base = text.toLowerCase().replace(/[^\p{L}\p{M}\p{N}\p{Pc} -]/gu, '').replace(/ /g, '-');
    let slug = base;
    let n = seen.get(base) ?? 0;
    while (seen.has(slug)) slug = `${base}-${++n}`;
    seen.set(base, n);
    seen.set(slug, 0);
    return slug;
  };
}

function inline(block) {
  const defs = new Map((block.markDefs ?? []).map((d) => [d._key, d]));
  const tag = (m) => {
    if (m === 'strong') return ['<strong>', '</strong>'];
    if (m === 'em') return ['<em>', '</em>'];
    const d = defs.get(m);
    if (d?._type === 'link' && d.href) {
      const ext = /^https?:\/\//.test(d.href) ? ' rel="noopener" target="_blank"' : '';
      return [`<a href="${esc(d.href)}"${ext}>`, '</a>'];
    }
    return ['', ''];
  };
  const open = [];
  let html = '';
  const closeTo = (n) => { while (open.length > n) html += tag(open.pop())[1]; };
  for (const child of block.children ?? []) {
    const marks = child.marks ?? [];
    let common = 0;
    while (common < open.length && marks.includes(open[common])) common++;
    closeTo(common);
    for (const m of marks.filter((m) => !open.includes(m)).sort((a, b) => defs.has(b) - defs.has(a))) {
      html += tag(m)[0];
      open.push(m);
    }
    html += esc(child.text ?? '').replace(/\n/g, '<br>\n');
  }
  closeTo(0);
  return html;
}

const plain = (block) => (block.children ?? []).map((c) => c.text ?? '').join('');

export function renderBody(blocks = []) {
  const slug = slugger();
  const headings = [];
  const out = [];
  const lists = [];
  const closeLists = (n) => { while (lists.length > n) out.push(`</li>\n</${lists.pop()}>`); };

  for (const b of blocks) {
    if (b._type !== 'block') continue;
    if (b.listItem) {
      const t = b.listItem === 'number' ? 'ol' : 'ul';
      const level = b.level ?? 1;
      closeLists(level);
      if (lists.length === level && lists[level - 1] !== t) closeLists(level - 1);
      if (lists.length === level) out.push('</li>');
      while (lists.length < level) { out.push(`<${t}>`); lists.push(t); }
      out.push(`<li>${inline(b)}`);
      continue;
    }
    closeLists(0);
    const style = b.style ?? 'normal';
    if (style === 'h2' || style === 'h3') {
      const text = plain(b);
      const id = slug(text);
      if (style === 'h2') headings.push({ id, text });
      out.push(`<${style} id="${id}">${inline(b)}</${style}>`);
    } else if (style === 'blockquote') {
      out.push(`<blockquote><p>${inline(b)}</p></blockquote>`);
    } else {
      out.push(`<p>${inline(b)}</p>`);
    }
  }
  closeLists(0);
  const words = blocks.map(plain).join(' ').split(/\s+/).filter(Boolean).length;
  return { html: out.join('\n'), headings, words };
}

// ---------- Page parts ----------

const longDate = (iso) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', {
    day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
  });

const json = (o) => JSON.stringify(o, null, 2).replace(/</g, '\\u003c');

function card(p, minutes) {
  return `
          <a class="post-card" href="/resources/${esc(p.slug)}" data-category="${esc(p.category)}">
            <span class="post-tag">${esc(CATEGORIES[p.category] ?? p.category)}</span>
            <h3>${esc(p.title)}</h3>
            <p>${esc(p.description)}</p>
            <div class="post-foot"><span class="post-meta">${minutes} min read</span><span class="post-read"><span class="la-text">Read article</span> <span class="arrow" aria-hidden="true">&rarr;</span></span></div>
          </a>`;
}

function person(role, who) {
  const name = who.linkedin
    ? `<a class="byline-name" href="${esc(who.linkedin)}" rel="noopener" target="_blank">${esc(who.name)}</a>`
    : `<span class="byline-name">${esc(who.name)}</span>`;
  return `
          <div class="byline-person">
            <span class="byline-label">${role}</span>
            ${name}${who.credential ? `
            <span class="byline-cred">${esc(who.credential)}</span>` : ''}
          </div>`;
}

const initials = (name) =>
  name.replace(/^CA\s+/i, '').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');

const LINKEDIN_ICON = '<svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16"><path fill="currentColor" d="M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.34V9h3.42v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28zM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13zM7.12 20.45H3.56V9h3.56v11.45zM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0z"/></svg>';

// The "About the author" box. Always shown: name, credential and LinkedIn
// carry the article's authorship even when no bio has been written yet.
function authorCard(author, reviewer) {
  const avatar = author.photo
    ? `<img class="author-avatar" src="${esc(author.photo)}?w=192&h=192&fit=crop&auto=format" alt="" width="96" height="96" loading="lazy" />`
    : `<span class="author-avatar author-avatar-initials" aria-hidden="true">${esc(initials(author.name))}</span>`;
  return `
      <aside class="author-card" aria-label="About the author">
        ${avatar}
        <div class="author-card-body">
          <span class="author-card-label">About the author</span>
          <h3>${esc(author.name)}</h3>
${author.credential ? `          <p class="author-card-cred">${esc(author.credential)}</p>\n` : ''}${author.focus ? `          <p class="author-card-focus">Writes about ${esc(author.focus)}</p>\n` : ''}${author.bio ? `          <p class="author-card-bio">${esc(author.bio)}</p>\n` : ''}          <div class="author-card-foot">
${author.linkedin ? `            <a class="author-card-link" href="${esc(author.linkedin)}" rel="noopener" target="_blank">${LINKEDIN_ICON}<span>Follow on LinkedIn</span></a>\n` : ''}${reviewer ? `            <span class="author-card-review">Reviewed by <strong>${esc(reviewer.name)}</strong>${reviewer.credential ? `, ${esc(reviewer.credential)}` : ''}</span>\n` : ''}          </div>
        </div>
      </aside>
`;
}

const ldPerson = (who) => ({
  '@type': 'Person',
  name: who.name,
  ...(who.credential && { description: who.credential }),
  ...(who.linkedin && { sameAs: [who.linkedin] }),
  ...(who.photo && { image: who.photo }),
});

function articlePage(p, body, minutes, related, chrome) {
  const url = `${SITE}/resources/${p.slug}`;
  const cat = CATEGORIES[p.category] ?? p.category;
  const author = p.author;
  const reviewer = p.reviewer && p.reviewer._id !== author._id ? p.reviewer : null;
  const faqs = (p.faqs ?? []).filter((f) => f.question && f.answer);
  const toc = [...body.headings];
  if (faqs.length) toc.push({ id: 'faqs', text: 'FAQs' });

  const article = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: p.title,
    description: p.description,
    ...(p.hero?.url && { image: p.hero.url }),
    datePublished: p.publishDate,
    dateModified: p.updatedDate ?? p.publishDate,
    author: ldPerson(author),
    ...(reviewer && { reviewedBy: ldPerson(reviewer) }),
    publisher: { '@type': 'Organization', name: 'Lathiya & Co', url: `${SITE}/` },
    mainEntityOfPage: { '@type': 'WebPage', '@id': url },
  };
  const crumbs = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE}/` },
      { '@type': 'ListItem', position: 2, name: 'Resources', item: `${SITE}/resources` },
      { '@type': 'ListItem', position: 3, name: p.title, item: url },
    ],
  };
  const faqLd = faqs.length && {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((f) => ({
      '@type': 'Question', name: f.question,
      acceptedAnswer: { '@type': 'Answer', text: f.answer },
    })),
  };
  const img = p.hero?.url ? `${p.hero.url}?w=1600&auto=format` : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${esc(p.title)} | Lathiya & Co</title>
  <meta name="description" content="${esc(p.description)}" />
  <link rel="canonical" href="${url}" />
  <meta name="author" content="${esc(author.name)}" />
  <meta property="og:type" content="article" />
  <meta property="og:title" content="${esc(p.title)}" />
  <meta property="og:description" content="${esc(p.description)}" />
  <meta property="og:url" content="${url}" />
  <meta property="og:site_name" content="Lathiya & Co" />
${img ? `  <meta property="og:image" content="${esc(img)}" />\n  <meta name="twitter:image" content="${esc(img)}" />\n` : ''}  <meta name="twitter:card" content="${img ? 'summary_large_image' : 'summary'}" />
  <meta name="twitter:title" content="${esc(p.title)}" />
  <meta name="twitter:description" content="${esc(p.description)}" />
${img ? `  <link rel="preload" as="image" href="${esc(img)}" />\n` : ''}  <link rel="stylesheet" href="/styles.css" />
  <script type="application/ld+json">
${json(article)}
  </script>
  <script type="application/ld+json">
${json(crumbs)}
  </script>
${faqLd ? `  <script type="application/ld+json">\n${json(faqLd)}\n  </script>\n` : ''}</head>
<body>
${chrome.header}

  <main class="article">
    <div class="container">
      <div class="article-prose">

      <nav class="breadcrumb" aria-label="Breadcrumb">
        <a href="/">Home</a>
        <span aria-hidden="true">/</span>
        <a href="/resources">Resources</a>
        <span aria-hidden="true">/</span>
        <span aria-current="page">${esc(p.title)}</span>
      </nav>

      <a class="article-category" href="/resources">${esc(cat)}</a>
      <h1>${esc(p.title)}</h1>

      <div class="byline">
        <div class="byline-people">${person('Written by', author)}${reviewer ? person('Reviewed by', reviewer) : ''}
        </div>
        <div class="byline-meta">
          <span>Published ${longDate(p.publishDate)}</span>
${p.updatedDate ? `          <span aria-hidden="true">&middot;</span>\n          <span>Updated ${longDate(p.updatedDate)}</span>\n` : ''}          <span aria-hidden="true">&middot;</span>
          <span>${minutes} min read</span>
        </div>
      </div>
${img ? `
      <figure class="article-figure">
        <img src="${esc(img)}" alt="${esc(p.hero.alt ?? '')}"${p.hero.w ? ` width="1600" height="${Math.round((1600 * p.hero.h) / p.hero.w)}"` : ''} loading="eager" />
${p.hero.caption ? `        <figcaption>${esc(p.hero.caption)}</figcaption>\n` : ''}      </figure>
` : ''}${p.tldr ? `
      <aside class="callout callout-tldr">
        <h2>TL;DR</h2>
        <p>${esc(p.tldr)}</p>
      </aside>
` : ''}${p.quickAnswer ? `
      <aside class="callout callout-quick">
        <h2>Quick answer</h2>
        <p>${esc(p.quickAnswer)}</p>
      </aside>
` : ''}${toc.length >= 3 ? `
      <nav class="toc" aria-label="Table of contents">
        <h2>On this page</h2>
        <ol>
${toc.map((h) => `          <li><a href="#${h.id}">${esc(h.text)}</a></li>`).join('\n')}
        </ol>
      </nav>
` : ''}
      <div class="article-body">
${body.html}
      </div>

      <aside class="article-cta">
        <h2>Want this worked out for your situation?</h2>
        <p>The firm can review your position and handle the compliance for you.</p>
        <div class="article-cta-actions">
          <a class="btn btn-primary" href="/contact">Get in touch</a>
          <a class="btn btn-outline" href="/services${p.category ? `#${esc(p.category)}` : ''}">See ${esc(cat)} services</a>
        </div>
      </aside>
${faqs.length ? `
      <section id="faqs" class="faqs">
        <h2>Frequently asked questions</h2>
${faqs.map((f) => `        <details>\n          <summary>${esc(f.question)}</summary>\n          <p>${esc(f.answer)}</p>\n        </details>`).join('\n')}
      </section>
` : ''}${authorCard(author, reviewer)}
      </div>
${related.length ? `
      <section class="related">
        <h2>Related reading</h2>
        <div class="related-grid">${related.join('')}
        </div>
      </section>
` : ''}
    </div>
  </main>

${chrome.footer}

  <script src="/main.js"></script>
</body>
</html>
`;
}

// ---------- Build ----------

function between(html, start, end, label) {
  const a = html.indexOf(start);
  const b = html.indexOf(end, a);
  if (a < 0 || b < 0) throw new Error(`Could not find the ${label} in resources.html`);
  return html.slice(a, b + end.length);
}

async function build() {
  const posts = await fetchPosts();

  await rm(DIST, { recursive: true, force: true });
  for (const name of await readdir(ROOT)) {
    if (!SKIP.has(name)) await cp(join(ROOT, name), join(DIST, name), { recursive: true });
  }

  if (!posts.length) {
    console.log('Built dist/ with no Sanity articles.');
    return;
  }

  const resources = await readFile(join(ROOT, 'resources.html'), 'utf8');
  const chrome = {
    header: '  ' + between(resources, '<header class="site-header">', '</header>', 'site header'),
    footer: '  ' + between(resources, '<footer class="site-footer">', '</footer>', 'site footer'),
  };

  const seen = new Set();
  const built = posts.map((p) => {
    if (seen.has(p.slug)) throw new Error(`Two articles share the slug "${p.slug}"`);
    seen.add(p.slug);
    if (!p.author?.name) throw new Error(`"${p.slug}" has no author`);
    if (!CATEGORIES[p.category]) throw new Error(`"${p.slug}" has unknown category "${p.category}"`);
    const body = renderBody(p.body);
    const extra = [p.tldr, p.quickAnswer, ...(p.faqs ?? []).flatMap((f) => [f.question, f.answer])]
      .join(' ').split(/\s+/).filter(Boolean).length;
    return { p, body, minutes: Math.max(1, Math.ceil((body.words + extra) / 200)) };
  });

  await mkdir(join(DIST, 'resources'), { recursive: true });
  for (const { p, body, minutes } of built) {
    const related = built
      .filter((o) => o.p.slug !== p.slug && o.p.category === p.category)
      .slice(0, 3)
      .map((o) => card(o.p, o.minutes));
    await writeFile(join(DIST, 'resources', `${p.slug}.html`), articlePage(p, body, minutes, related, chrome));
  }

  // Cards go first in the grid. The href="#" placeholder cards are dropped
  // once real articles exist; the hand-written article card stays.
  const grid = '<div class="post-grid" id="postGrid">';
  if (!resources.includes(grid)) throw new Error('Could not find the post grid in resources.html');
  const withCards = resources
    .replace(/\r?\n[ \t]*<a class="post-card" href="#"[\s\S]*?<\/a>(?=\r?\n)/g, '')
    .replace(grid, grid + built.map((b) => card(b.p, b.minutes)).join('\n') + '\n');
  await writeFile(join(DIST, 'resources.html'), withCards);

  const sitemap = await readFile(join(ROOT, 'sitemap.xml'), 'utf8');
  const urls = built
    .map(({ p }) => `  <url>\n    <loc>${SITE}/resources/${p.slug}</loc>\n    <lastmod>${p.updatedDate ?? p.publishDate}</lastmod>\n  </url>\n`)
    .join('');
  await writeFile(join(DIST, 'sitemap.xml'), sitemap.replace('</urlset>', urls + '</urlset>'));

  console.log(`Built dist/ with ${built.length} Sanity article(s).`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  build().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
