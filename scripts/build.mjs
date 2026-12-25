// Author: Le1SurE7_7
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { existsSync, mkdirSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { parseHTML } from 'linkedom';
import { parse } from 'yaml';
import manifest from '../content.js';
import BlogArticle from '../article.js';
import { createRenderer } from './markdown.mjs';

const { libraryFiles } = manifest;
const read = file => readFileSync(file, 'utf8').replace(/\r\n?/g, '\n');
const version = read('hugo.toml').match(/^\s*version = "(\d{8}-\d+)"$/m)?.[1];
if (!version || new Set(libraryFiles).size !== libraryFiles.length) throw Error('检查版本号和文章清单');
const posts = libraryFiles.map(id => {
  if (!/^[a-z0-9][a-z0-9-]*$/.test(id) || ['index', 'post'].includes(id)) throw Error('无效的文章 ID ' + id);
  const source = read('library/' + id + '.md');
  const match = /^---\n([\s\S]*?)\n---\n/.exec(source);
  if (!match) throw Error('缺少 YAML 头 ' + id);
  const meta = parse(match[1]);
  if (meta.id !== id || !meta.title) throw Error('请检查文章 ID 和标题 ' + id);
  return { ...meta, markdown: source.slice(match[0].length) };
});

// Preserve the original Markdown dialect, search boundaries and reading-time estimate.
const render = createRenderer(posts, version);
const json = value => JSON.stringify(value).replaceAll('<', '\\u003c');
const staging = '.hugo/content';
mkdirSync(staging, { recursive: true });
const pages = new Set([...libraryFiles, 'post'].map(id => id + '.html'));
for (const name of readdirSync(staging)) {
  if (/^[a-z0-9-]+\.html$/.test(name) && !pages.has(name)) unlinkSync(staging + '/' + name);
}
for (const [i, post] of posts.entries()) {
  const { markdown, audio, videoPosters, ...meta } = post;
  const inlineAigcNotice = /^\s*> \*\*AIGC 提醒(?:｜未审查)?\*\*：[^\n]+\n(?:\n|$)/;
  const html = render(markdown.replace(inlineAigcNotice, ''));
  const { document } = parseHTML('<html><body>' + html + '</body></html>');
  const blocks = BlogArticle.collectBlocks(document.body).map(block => block.text);
  const text = blocks.join(' ');
  const cjk = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/gu;
  const characters = (text.match(cjk) || []).length;
  const words = (text.replace(cjk, ' ').match(/[\p{L}\p{N}]+/gu) || []).length;
  meta.minutes = Math.max(1, Math.ceil(characters / 400 + words / 220));
  const tags = new Set([...(meta.tags || []), meta.tag].filter(Boolean));
  const aigcTag = [...tags].some(tag => /^AIGC$/i.test(tag));
  const markedSection = [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')]
    .some(heading => /^AIGC\s*[|｜]/i.test(heading.textContent.trim()));
  const hasAigc = aigcTag || markedSection || inlineAigcNotice.test(markdown);
  const aigcUnreviewed = hasAigc && tags.has('未审查');
  const header = {
    title: meta.title, date: meta.date, description: meta.summary, weight: i + 1,
    params: {
      day: meta.date || '日期待填写', titleEn: meta.titleEn || '', minutes: meta.minutes,
      hasAigc, aigcUnreviewed, aigcPartial: markedSection && !aigcTag,
      hasPDF: html.includes('class="pdf-card"'),
      labels: [meta.category || '未分类', ...tags].join(' · '),
      search: json({ ...meta, blocks }), player: json({ ...meta, audio, videoPosters })
    }
  };
  writeFileSync(staging + '/' + meta.id + '.html', JSON.stringify(header) + '\n' + html);
}
writeFileSync(staging + '/post.html', JSON.stringify({
  title: 'Blog正文', layout: 'legacy', build: { list: 'never' }, sitemap: { disable: true }
}) + '\n');

const hugo = process.env.HUGO_BIN || (existsSync('.codex/hugo/hugo.exe') ? '.codex/hugo/hugo.exe' : 'hugo');
execFileSync(hugo, ['--cacheDir', resolve('.hugo/cache'), '--panicOnWarning'], { stdio: 'inherit' });
// Publish only generated HTML and the sitemap. Media stays in place.
for (const file of ['index.html', ...pages, 'sitemap.xml']) {
  const output = read('.hugo/public/' + file);
  if (!existsSync(file) || read(file) !== output) writeFileSync(file, output);
}
