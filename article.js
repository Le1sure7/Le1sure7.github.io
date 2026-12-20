const BlogArticle = (() => {
  const { MarkdownIt, katex, hljs } = BlogVendor;
  const markdown = new MarkdownIt({ breaks: true }).use(katex, {
    delimiters: 'all',
    trust: false,
    throwOnError: false
  });
  const escape = markdown.utils.escapeHtml;
  const defaultImage = markdown.renderer.rules.image;
  const photoExtension = /\.(?:heic|heif|dng|aae)$/i;
  const wikiLink = /(!?)\[\[([^\[\]|\r\n]+)(?:\|([^\[\]\r\n]*))?\]\]/y;
  const dimensions = /^([1-9]\d{0,4})(?:x([1-9]\d{0,4}))?$/i;

  markdown.renderer.rules.link_open = (tokens, index, options, env, renderer) => {
    const link = tokens[index];
    const href = link.attrGet('href');
    if (/^(?:https?:)?\/\//i.test(href) || /\.md$/i.test(href.split(/[?#]/, 1)[0])) {
      link.attrSet('target', '_blank');
      link.attrSet('rel', 'noopener noreferrer');
    }
    return renderer.renderToken(tokens, index, options);
  };

  function headingId(title) {
    const slug = title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '');
    return 'heading-' + (slug || 'section');
  }

  // Parse at the inline level so escaped text, code fences and inline code stay literal.
  markdown.inline.ruler.before('link', 'obsidian', (state, silent) => {
    wikiLink.lastIndex = state.pos;
    const match = wikiLink.exec(state.src);
    if (!match || wikiLink.lastIndex > state.posMax) return false;
    const [, embed, target, alias] = match;
    const path = target.trim();
    if (embed) {
      if (!/\.(?:heic|heif|dng|aae|jpe?g|png|gif|webp|avif|bmp|svg|mp4|webm|ogv|flac|mp3|m4a|aac|wav|ogg|oga|opus|weba)$/i.test(path) ||
          /[\\:?#]|^\/|(?:^|\/)\.\.(?:\/|$)/.test(path)) return false;
      if (!silent) {
        const token = state.push('image', 'img', 0);
        const label = new state.Token('text', '', 0);
        const size = dimensions.exec(alias);
        label.content = alias && !size ? alias : path.split('/').pop();
        token.attrs = [['src', path.split('/').map(encodeURIComponent).join('/')], ['alt', '']];
        token.children = [label];
        token.content = label.content;
        if (size) token.attrSet('width', size[1]);
        if (size?.[2]) token.attrSet('style', 'aspect-ratio:' + size[1] + '/' + size[2] + ';object-fit:contain');
      }
    } else {
      if (state.linkLevel) return false;
      const [note, section] = path.split('#');
      const name = note.split('/').pop().replace(/\.md$/i, '');
      const post = name && posts.find(item => item.id === name || item.title === name);
      if (name ? !post : !section) return false;
      if (!silent) {
        const hash = section ? '#' + encodeURIComponent(headingId(section)) : '';
        const link = state.push('link_open', 'a', 1);
        link.attrSet('href', (post ? postLink(post) : '') + hash);
        state.push('text', '', 0).content = alias || name || section;
        state.push('link_close', 'a', -1);
      }
    }
    state.pos = wikiLink.lastIndex;
    return true;
  });

  const spoiler = /<button type="button" class="spoiler">([^<>\r\n]+)<\/button>/y;

  markdown.inline.ruler.before('html_inline', 'spoiler', (state, silent) => {
    spoiler.lastIndex = state.pos;
    const match = spoiler.exec(state.src);
    if (!match || spoiler.lastIndex > state.posMax) return false;
    if (!silent) state.push('spoiler', '', 0).content = match[1];
    state.pos = spoiler.lastIndex;
    return true;
  });

  markdown.renderer.rules.spoiler = (tokens, index) =>
    '<button type="button" class="spoiler" data-search-ignore>' +
    escape(tokens[index].content) + '</button>';

  function codeBlock(source, language) {
    const name = language === 'c++' ? 'cpp' : language;
    const grammar = hljs.getLanguage(name);
    const code = grammar ? hljs.highlight(source, { language: name, ignoreIllegals: true }).value : escape(source);
    const plainText = ['text', 'txt', 'plaintext', 'plain'].includes(language);
    const label = !language || plainText ? '' :
      '<span class="code-language">' + escape(grammar?.name || language) + '</span>';
    // Keep the gutter outside the source so copying and search only use the code.
    const lineCount = source.replace(/\n$/, '').split('\n').length;
    const gutter = plainText ? '' : '<span class="code-lines" aria-hidden="true" data-search-ignore>' +
      Array.from({ length: lineCount }, (_, i) => i + 1).join('\n') + '</span>';
    return '<div class="code-block' + (plainText ? ' plain-text' : '') + '">' +
      '<div class="code-toolbar" data-search-ignore>' + label +
      '<button type="button" class="copy-code" aria-label="复制代码">' +
      '<img class="emoji" src="assets/emoji/copy.svg" alt="" width="15" height="15"><span>复制</span></button></div>' +
      '<div class="code-body">' + gutter + '<pre><code class="hljs">' + code + '</code></pre></div></div>\n';
  }

  markdown.renderer.rules.code_block = (tokens, index) => codeBlock(tokens[index].content, '');
  markdown.renderer.rules.fence = (tokens, index) => {
    const { content, info } = tokens[index];
    const language = info.trim().split(/\s+/, 1)[0].toLowerCase();
    if (language === 'animation') {
      return '<details class="article-animation" data-search-ignore><summary>播放 HTML 动画</summary>' +
        '<template>' + escape(content) + '</template></details>\n';
    }
    return codeBlock(content, language);
  };

  markdown.renderer.rules.image = (tokens, index, options, env, renderer) => {
    const token = tokens[index];
    const url = token.attrGet('src');
    const path = url.split(/[?#]/, 1)[0];
    if (/^(?:\.\/)?media\/.+\.(?:flac|mp3|m4a|aac|wav|ogg|oga|opus|weba)$/i.test(path) &&
        new URL(path, document.baseURI).href.startsWith(new URL('media/', document.baseURI).href)) {
      const label = escape(renderer.renderInlineAsText(token.children, options, env) || '文章音频');
      const source = escape(url);
      return '<span class="article-audio"><span class="article-audio-title">' + label + '</span>' +
        '<audio src="' + source + '" aria-label="' + label + '" controls preload="none" data-search-ignore>' +
        '<a href="' + source + '">打开音频文件</a></audio></span>';
    }
    if (/\.(?:mp4|webm|ogv)$/i.test(path) && !/^data:/i.test(url)) {
      const label = escape(renderer.renderInlineAsText(token.children, options, env) || '文章视频');
      return '<video class="article-video" src="' + escape(url) + '" aria-label="' + label +
        '" controls playsinline preload="none"><a href="' + escape(url) + '">' + label + '</a></video>';
    }
    if (photoExtension.test(path) && !/^(?:[a-z]+:|\/\/)/i.test(url)) {
      const suffix = url.slice(path.length);
      const version = siteVersion && !suffix.includes('?') ? '?v=' + encodeURIComponent(siteVersion) : '';
      token.attrSet('src', path.replace(photoExtension, '.preview.jpg') + version + suffix);
      token.attrSet('data-photo', '');
    }
    token.attrSet('loading', 'lazy');
    token.attrSet('decoding', 'async');
    return defaultImage(tokens, index, options, env, renderer);
  };

  markdown.core.ruler.push('article_headings', state => {
    for (const token of state.tokens) {
      if (token.type !== 'heading_open' && token.type !== 'heading_close') continue;
      const level = Number(token.tag.slice(1));
      token.tag = 'h' + Math.min(level + 1, 6);
      if (token.type === 'heading_open') token.attrSet('data-heading-level', level);
    }
  });

  function removeCommonIndent(source) {
    const lines = source.replace(/\r\n?/g, '\n').split('\n');
    const first = lines.find(line => line.trim());
    let indent = first?.match(/^[ \t]*/)[0] || '';
    for (const line of lines) {
      if (!line.trim()) continue;
      while (!line.startsWith(indent)) indent = indent.slice(0, -1);
      if (!indent) break;
    }
    return lines.map(line => line.slice(indent.length)).join('\n');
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
      if (node.nodeType === Node.TEXT_NODE) {
        append(node.data, node);
      } else if (node.nodeType === Node.DOCUMENT_FRAGMENT_NODE) {
        node.childNodes.forEach(walk);
      } else if (node.nodeType === Node.ELEMENT_NODE && !node.matches('[data-search-ignore]')) {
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

  const articles = new WeakMap();
  function get(post) {
    if (!articles.has(post)) {
      const template = document.createElement('template');
      if (post.markdown) {
        template.innerHTML = markdown.render(removeCommonIndent(post.markdown));
      } else {
        for (const text of post.paragraphs || []) {
          const paragraph = document.createElement('p');
          paragraph.textContent = text;
          template.content.append(paragraph);
        }
      }
      const blocks = collectBlocks(template.content);
      const text = blocks.map(block => block.text).join(' ');
      const cjk = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/gu;
      const characters = (text.match(cjk) || []).length;
      const words = (text.replace(cjk, ' ').match(/[\p{L}\p{N}]+/gu) || []).length;
      const minutes = Math.max(1, Math.ceil(characters / 400 + words / 220));
      articles.set(post, { template, blocks, minutes });
    }
    return articles.get(post);
  }

  function queryPattern(query) {
    const term = query.trim().replace(/\s+/g, ' ');
    if (!term) return null;
    const literal = term.replace(/[.*+?^\x24{}()|[\]\\]/g, '\\$&');
    return new RegExp(literal.replace(/ /g, '\\s+'), 'giu');
  }

  function find(post, pattern) {
    for (const { text } of get(post).blocks) {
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

  function render(post, article, contents, status) {
    article.addEventListener('error', event => {
      const image = event.target;
      if (image.matches?.('img[data-photo]')) {
        const message = document.createElement('span');
        message.textContent = (image.alt || '照片') + '（预览暂不可用）';
        image.replaceWith(message);
      }
    }, true);
    article.append(get(post).template.content.cloneNode(true));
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

  return { get, render, find, highlight, queryPattern };
})();
