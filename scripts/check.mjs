// Author: Le1SurE7_7
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { parseHTML } from 'linkedom';
import manifest from '../content.js';
import BlogArticle from '../article.js';
import { createRenderer } from './markdown.mjs';

const read = name => readFileSync(name, 'utf8').replaceAll('\r\n', '\n');
const version = read('hugo.toml').match(/version = "([\d-]+)"/)[1];
const ids = manifest.libraryFiles;
const sitemap = read('sitemap.xml');
const getPage = name => parseHTML(read(name + '.html')).document;
const data = doc => JSON.parse(doc.querySelector('#post-data').textContent);
const home = getPage('index');
const posts = data(home);
assert.deepEqual(posts.map(post => post.id), ids);
assert.deepEqual([...home.querySelectorAll('#entries a')].map(a => a.getAttribute('href')),
  ids.map(id => './' + id + '.html?v=' + version));
const legacy = read('post.html');
for (const name of ['index', 'post', ...ids]) {
  const doc = getPage(name);
  const check = src => {
    if (!src || /^(?:[a-z]+:|\/\/|#)/i.test(src)) return;
    const file = decodeURIComponent(src.split(/[?#]/, 1)[0]);
    assert(!file.startsWith('/') && existsSync(file), name + ' → ' + file);
  };
  for (const el of doc.querySelectorAll('[src], [href], [poster]')) {
    for (const attr of ['src', 'href', 'poster']) check(el.getAttribute(attr));
  }
  for (const el of doc.querySelectorAll('script[src],link[rel="stylesheet"]')) {
    assert((el.getAttribute('src') || el.getAttribute('href')).endsWith('?v=' + version));
  }
  if (!ids.includes(name)) continue;
  const [post] = data(doc);
  assert.equal(post.id, name);
  assert(legacy.includes(JSON.stringify(name)) && sitemap.includes('/' + name + '.html</loc>'));
  const article = doc.querySelector('article');
  const aigc = doc.querySelector('#story > .aigc-notice');
  const taggedAigc = [...(post.tags || []), post.tag].some(tag => /^AIGC$/i.test(tag || ''));
  const markedAigc = [...article.querySelectorAll('h1,h2,h3,h4,h5,h6')]
    .some(heading => /^AIGC\s*[|｜]/i.test(heading.textContent.trim()));
  if (taggedAigc || markedAigc) assert(aigc, name + ' missing AIGC notice');
  if (aigc) {
    assert.equal(doc.querySelector('#story').firstElementChild, aigc, name + ' notice must be first');
    assert.equal(doc.querySelectorAll('.aigc-notice').length, 1, name + ' duplicate AIGC notice');
    assert(!article.firstElementChild?.textContent.trim().startsWith('AIGC 提醒'), name + ' duplicate body notice');
  }
  const papers = article.querySelectorAll('.pdf-card');
  if (papers.length) {
    assert(doc.querySelector('#pdf-reader') && doc.querySelector('script[src^="pdf-viewer.js"]'));
    check('vendor/pdfjs/pdf.min.js');
    check('vendor/pdfjs/pdf.worker.min.js');
    for (const card of papers) {
      const file = card.querySelector('a[download]').getAttribute('href');
      assert.equal(card.querySelector('.pdf-preview').getAttribute('href'), file);
      assert.equal(readFileSync(decodeURIComponent(file.split(/[?#]/, 1)[0])).toString('ascii', 0, 5), '%PDF-');
    }
  }
  assert(article.textContent.trim() || article.querySelector('img,video,audio'));
  const indexed = posts.find(p => p.id === name);
  assert.deepEqual(BlogArticle.collectBlocks(article).map(b => b.text), indexed.blocks);
  for (const [src, track] of Object.entries(post.audio || {})) {
    check(src);
    check(track.cover);
  }
  for (const src of Object.values(post.videoPosters || {})) check(src);
}
const render = createRenderer(posts, version);
assert(render('[[first-blog|示例]]').includes('./first-blog.html?v=' + version));
assert(render('~~~animation\n<div>demo</div>\n~~~').includes('<template>&lt;div&gt;'));
assert(render('![[media/X.HEIC|320]]').includes('X.preview.jpg?v=' + version));
assert(render('x\ny').includes('<br>'));
assert(render('![题目](<media/期末 试卷.pdf>)').includes('class="pdf-preview"'));
console.log(ids.length + ' 篇文章的链接、资源、搜索索引与 Markdown 扩展检查通过。');
