// Author: Le1SurE7_7
const BlogArticle = (() => {
  function headingId(title) {
    const slug = title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '');
    return 'heading-' + (slug || 'section');
  }

  function collectBlocks(root) {
    const boundaries = 'p,h1,h2,h3,h4,h5,h6,pre,li,td,th,blockquote';
    const blocks = [];
    let text = '';
    let ranges = [];

    function append(value, node, atomic = false) {
      if (!value) return;
      if (node) ranges.push({ node, atomic, start: text.length, end: text.length + value.length });
      text += value;
    }

    function flush() {
      if (text.trim()) blocks.push({ text, ranges });
      text = '';
      ranges = [];
    }

    function walk(node) {
      if (node.nodeType === 3) {
        append(node.data, node);
      } else if (node.nodeType === 11) {
        node.childNodes.forEach(walk);
      } else if (node.nodeType === 1 && !node.matches('[data-search-ignore]')) {
        if (node.matches('br')) {
          append(' ');
        } else if (node.matches('.katex, img, video')) {
          const value = node.querySelector('annotation')?.textContent ||
            node.getAttribute('alt') || node.getAttribute('aria-label');
          append(value, node, true);
        } else {
          const boundary = node.matches(boundaries);
          if (boundary) flush();
          node.childNodes.forEach(walk);
          if (boundary) flush();
        }
      }
    }

    walk(root);
    flush();
    return blocks;
  }

  function queryPattern(query) {
    const term = query.trim().replace(/\s+/g, ' ');
    if (!term) return null;
    const literal = term.replace(/[.*+?^\x24{}()|[\]\\]/g, '\\$&');
    return new RegExp(literal.replace(/ /g, '\\s+'), 'giu');
  }

  function find(post, pattern) {
    for (const text of post.blocks) {
      const match = text.matchAll(pattern).next().value;
      if (!match) continue;
      const start = Math.max(0, match.index - 28);
      const end = Math.min(text.length, match.index + match[0].length + 55);
      return ((start ? '…' : '') + text.slice(start, end) + (end < text.length ? '…' : ''))
        .trim().replace(/\s+/g, ' ');
    }
    return '';
  }

  function highlight(root, pattern) {
    const parts = new Map();
    for (const { text, ranges } of collectBlocks(root)) {
      let cursor = 0;
      for (const match of text.matchAll(pattern)) {
        const start = match.index;
        const end = start + match[0].length;
        while (cursor < ranges.length && ranges[cursor].end <= start) cursor++;
        for (let i = cursor; i < ranges.length && ranges[i].start < end; i++) {
          const range = ranges[i];
          if (!parts.has(range.node)) parts.set(range.node, []);
          if (!range.atomic) {
            parts.get(range.node).push([
              Math.max(0, start - range.start), Math.min(range.end, end) - range.start
            ]);
          }
        }
      }
    }
    let first;
    for (const [node, matches] of parts) {
      if (node.nodeType === Node.ELEMENT_NODE) {
        node.classList.add('search-highlight');
        first ||= node;
        continue;
      }
      let mark;
      for (const [start, end] of matches.reverse()) {
        const matched = node.splitText(start);
        matched.splitText(end - start);
        mark = document.createElement('mark');
        mark.textContent = matched.data;
        matched.replaceWith(mark);
      }
      first ||= mark;
    }
    return first;
  }

  function addContentsBranch({ id, item, link }, open) {
    const list = document.createElement('ol');
    list.id = 'contents-' + id;
    list.hidden = !open;
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'contents-toggle';
    toggle.setAttribute('aria-label', '「' + link.textContent + '」的子目录');
    toggle.setAttribute('aria-controls', list.id);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.addEventListener('click', () => {
      list.hidden = !list.hidden;
      toggle.setAttribute('aria-expanded', String(!list.hidden));
    });
    link.before(toggle);
    item.append(list);
    return list;
  }

  function renderContents(article, contents) {
    const ids = new Set();
    const headings = article.querySelectorAll('[data-heading-level]');
    if (!headings.length) return;
    const list = contents.querySelector('ol');
    const parents = [];
    for (const heading of headings) {
      const level = Number(heading.dataset.headingLevel);
      while (parents.length && parents.at(-1).level >= level) parents.pop();
      const parent = parents.at(-1);
      if (parent && !parent.children) {
        parent.children = addContentsBranch(parent, parents.length === 1);
      }

      const title = collectBlocks(heading).map(block => block.text.trim()).join(' ');
      const base = headingId(title);
      let id = base;
      for (let suffix = 2; ids.has(id); suffix++) id = base + '-' + suffix;
      ids.add(id);
      heading.id = id;
      const link = document.createElement('a');
      link.href = '#' + encodeURIComponent(id);
      link.textContent = title || '小节';
      const item = document.createElement('li');
      const row = document.createElement('div');
      row.className = 'contents-row';
      row.append(link);
      item.append(row);
      (parent?.children || list).append(item);
      parents.push({ level, id, item, link });
    }
    contents.hidden = false;
  }

  async function copyCode(code) {
    try {
      await navigator.clipboard.writeText(code);
      return;
    } catch {
      // Also support local files and browsers without the Clipboard API.
    }
    const previous = document.activeElement;
    const field = document.createElement('textarea');
    field.className = 'clipboard-field';
    field.value = code;
    field.readOnly = true;
    document.body.append(field);
    field.select();
    try {
      if (!document.execCommand('copy')) throw new Error('Copy failed');
    } finally {
      field.remove();
      previous?.focus({ preventScroll: true });
    }
  }

  function addCodeCopy(article, status) {
    article.addEventListener('click', async event => {
      const button = event.target.closest('.copy-code');
      if (!button) return;
      const code = button.closest('.code-block').querySelector('code').textContent;
      try {
        await copyCode(code);
        button.querySelector('span').textContent = '已复制';
        status.textContent = '代码已复制';
      } catch {
        button.querySelector('span').textContent = '重试复制';
        status.textContent = '复制失败，可以选中代码手动复制';
      }
    });
  }

  function addAnimations(article) {
    for (const demo of article.querySelectorAll('.article-animation')) {
      demo.addEventListener('toggle', () => {
        const existing = demo.querySelector('iframe');
        if (!demo.open) {
          existing?.remove();
        } else if (!existing) {
          const frame = document.createElement('iframe');
          frame.title = '文章 HTML 动画';
          frame.setAttribute('sandbox', 'allow-scripts');
          frame.srcdoc = '<!doctype html><html lang="zh-CN"><meta charset="utf-8">' +
            '<meta name="viewport" content="width=device-width,initial-scale=1">' +
            '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; ' +
            'script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; img-src data:; form-action \'none\'">' +
            '<style>:root{color-scheme:light dark} @media(prefers-reduced-motion:reduce)' +
            '{*,*::before,*::after{animation:none!important;transition:none!important}}</style>' +
            demo.querySelector('template').content.textContent;
          demo.append(frame);
        }
      });
    }
  }

  function render(article, contents, status) {
    article.addEventListener('error', event => {
      const image = event.target;
      if (image.matches?.('img[data-photo]')) {
        const message = document.createElement('span');
        message.textContent = (image.alt || '照片') + '（预览暂不可用）';
        image.replaceWith(message);
      }
    }, true);

    for (const button of article.querySelectorAll('.spoiler')) {
      button.addEventListener('touchstart', () => { button.setAttribute('data-pressed', ''); }, { passive: true });
      const hide = () => button.removeAttribute('data-pressed');
      button.addEventListener('touchend', hide);
      button.addEventListener('touchcancel', hide);
    }
    renderContents(article, contents);
    addCodeCopy(article, status);
    addAnimations(article);
  }

  return { collectBlocks, headingId, render, find, highlight, queryPattern };
})();

if (typeof module !== "undefined") module.exports = BlogArticle;
