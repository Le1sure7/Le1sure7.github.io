// Author: Le1SurE7_7
import MarkdownIt from 'markdown-it';
import { katex } from '@mdit/plugin-katex';
import hljs from 'highlight.js/lib/core';
import cpp from 'highlight.js/lib/languages/cpp';
import python from 'highlight.js/lib/languages/python';
import powershell from 'highlight.js/lib/languages/powershell';
import javascript from 'highlight.js/lib/languages/javascript';
import BlogArticle from '../article.js';
for (const [name, grammar] of Object.entries({ cpp, python, powershell, javascript })) hljs.registerLanguage(name, grammar);

export function createRenderer(posts, siteVersion) {
  const base = 'https://blog.invalid/';
  const postLink = post => './' + post.id + '.html?v=' + siteVersion;
  const { headingId } = BlogArticle;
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

  // Parse at the inline level so escaped text, code fences and inline code stay literal.
  markdown.inline.ruler.before('link', 'obsidian', (state, silent) => {
    wikiLink.lastIndex = state.pos;
    const match = wikiLink.exec(state.src);
    if (!match || wikiLink.lastIndex > state.posMax) return false;
    const [, embed, target, alias] = match;
    const path = target.trim();
    if (embed) {
      if (!/\.(?:pdf|heic|heif|dng|aae|jpe?g|png|gif|webp|avif|bmp|svg|mp4|webm|ogv|flac|mp3|m4a|aac|wav|ogg|oga|opus|weba)$/i.test(path) ||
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
    if (/^(?:\.\/)?media\/.+\.pdf$/i.test(path) &&
        new URL(path, base).href.startsWith(new URL('media/', base).href)) {
      const label = escape(renderer.renderInlineAsText(token.children, options, env) || 'PDF 文档');
      const source = escape(url);
      return '<span class="pdf-card"><span class="pdf-title">' + label + '</span>' +
        '<span class="pdf-actions" data-search-ignore>' +
        '<a class="pdf-preview" href="' + source + '" target="_blank" rel="noopener" aria-label="预览' + label + '">在线预览</a>' +
        '<a download href="' + source + '" aria-label="下载' + label + '">下载 PDF</a></span></span>';
    }
    if (/^(?:\.\/)?media\/.+\.(?:flac|mp3|m4a|aac|wav|ogg|oga|opus|weba)$/i.test(path) &&
        new URL(path, base).href.startsWith(new URL('media/', base).href)) {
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


  return source => markdown.render(removeCommonIndent(source));
}
