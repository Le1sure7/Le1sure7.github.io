// Author: Le1SurE7_7
const MusicPlayer = (() => {
  const defaultVolume = 0.3;
  const modes = new Map([
    ['order', '顺序播放'], ['one', '单曲循环'], ['all', '列表循环'], ['shuffle', '随机播放']
  ]);
  const modeControl = '<select class="music-mode" aria-label="播放模式" title="播放模式">' +
    [...modes].map(([value, text]) => '<option value="' + value + '">' + text + '</option>').join('') +
    '</select>';
  const seekControl = '<input class="music-seek" aria-label="播放进度" type="range" min="0" max="1" step="0.1" value="0" disabled>';
  const skipIcon = '<img class="emoji" src="assets/emoji/skip-track.svg" width="20" height="20" alt="">';

  const playIcon = '<span class="music-play-icon" aria-hidden="true"></span>';
  const coverButton = '<button type="button" class="music-cover" data-search-ignore>' +
    '<span class="music-disc" aria-hidden="true"><img alt="" hidden></span>' +
    '<span class="music-cover-overlay" aria-hidden="true">' + playIcon + '</span></button>';
  const speakerIcon = '<img class="emoji music-speaker" width="20" height="20" alt="">';
  const volumeControl = '<span class="music-volume">' +
    '<button type="button" class="music-volume-trigger" aria-label="音量" aria-expanded="false">' + speakerIcon +
    '</button><span class="music-volume-panel" hidden>' +
    '<input type="range" min="0" max="1" step="0.01" value="' + defaultVolume + '" aria-label="音量" aria-orientation="vertical">' +
    '<span class="music-volume-percent" aria-hidden="true"></span>' +
    '<button type="button" class="music-mute" aria-label="静音">' + speakerIcon + '</button></span></span>';

  function formatTime(seconds) {
    const whole = Math.floor(seconds || 0);
    return Math.floor(whole / 60) + ':' + String(whole % 60).padStart(2, '0');
  }

  // Keep an in-progress drag on its original song, even if the queue advances.
  function bindSeek(root, getTrack) {
    const seek = root.querySelector('.music-seek');
    const [elapsed, duration] = root.querySelectorAll('.music-time');
    let drag;

    function preview(time) {
      elapsed.textContent = formatTime(time);
      seek.setAttribute('aria-valuetext', elapsed.textContent + ' / ' + duration.textContent);
    }

    function update() {
      const item = getTrack();
      seek.disabled = !Number.isFinite(item?.duration);
      if (!seek.disabled) seek.max = item.duration;
      duration.textContent = seek.disabled ? '--:--' : formatTime(item.duration);
      if (!drag || drag.item !== item) {
        seek.value = item?.position || 0;
        preview(item?.position || 0);
      }
    }

    function finish(commit) {
      const current = drag;
      drag = undefined;
      if (commit && current.item === getTrack() && !seek.disabled && current.time !== undefined) {
        current.item.seekTo(current.time);
      } else {
        update();
      }
    }

    seek.addEventListener('pointerdown', event => {
      if (event.isPrimary && event.button === 0 && !seek.disabled) {
        drag = { pointerId: event.pointerId, item: getTrack() };
      }
    });
    seek.addEventListener('input', () => {
      if (!drag) return getTrack()?.seekTo(seek.valueAsNumber);
      drag.time = seek.valueAsNumber;
      preview(drag.time);
    });
    window.addEventListener('pointerup', event => {
      const current = drag;
      if (current?.pointerId !== event.pointerId) return;
      // A native range may send the final input just after pointerup.
      setTimeout(() => { if (drag === current) finish(true); }, 0);
    });
    window.addEventListener('pointercancel', event => {
      if (drag?.pointerId === event.pointerId) finish(false);
    });
    window.addEventListener('blur', () => { if (drag) finish(false); });
    return update;
  }

  function parseLyrics(source) {
    const offset = Number(source.match(/^\s*\[offset:([+-]?\d+)\]/im)?.[1] || 0) / 1000;
    const lines = [];
    for (const line of source.split(/\r?\n/)) {
      const stamps = [...line.matchAll(/\[(\d+):([0-5]\d)(?:[.:](\d{1,3}))?\]/g)];
      const last = stamps.at(-1);
      if (!last) continue;
      const text = line.slice(last.index + last[0].length).trim();
      if (!text) continue;
      for (const [, minutes, seconds, fraction] of stamps) {
        const time = Number(minutes) * 60 + Number(seconds) + Number('0.' + (fraction || '0'));
        lines.push({ time: Math.max(0, time - offset), text });
      }
    }
    return lines.sort((first, second) => first.time - second.time);
  }

  function setCover(button, source) {
    const cover = button.querySelector('img');
    cover.addEventListener('error', () => { cover.hidden = true; });
    setArtwork(button, source);
  }

  function setArtwork(button, source) {
    const cover = button.querySelector('img');
    cover.hidden = !source;
    if (source) cover.src = source;
    else cover.removeAttribute('src');
  }

  function setPlayback(button, playing, title) {
    const label = playing ? '暂停' : '播放';
    button.setAttribute('aria-label', label + ' ' + title);
    button.dataset.playing = playing;
  }

  function sessionArtwork(item) {
    const image = item.cover.querySelector('img');
    if (!item.artwork || image.hidden) return [];
    const src = image.currentSrc || image.src;
    const artwork = { src };
    const extension = new URL(src).pathname.split('.').pop().toLowerCase();
    const type = { jpg: 'jpeg', jpeg: 'jpeg', png: 'png', webp: 'webp', avif: 'avif' }[extension];
    if (type) artwork.type = 'image/' + type;
    if (image.naturalWidth) artwork.sizes = image.naturalWidth + 'x' + image.naturalHeight;
    return [artwork];
  }

  function setNowPlaying(item) {
    if (!navigator.mediaSession || !window.MediaMetadata) return;
    try {
      navigator.mediaSession.metadata = item ? new MediaMetadata({
        title: item.title, artist: item.track.artist || '', album: item.track.album || '',
        artwork: sessionArtwork(item)
      }) : null;
    } catch {
      // Optional lock-screen metadata must never interrupt playback.
    }
  }

  function bindVolume(root, output) {
    const trigger = root.querySelector('.music-volume-trigger');
    const panel = root.querySelector('.music-volume-panel');
    const input = panel.querySelector('input');
    const percent = panel.querySelector('.music-volume-percent');
    const mute = panel.querySelector('.music-mute');
    const icons = root.querySelectorAll('.music-speaker');

    function update() {
      const { audio, adjustable } = output;
      const value = audio.muted ? 0 : audio.volume;
      const level = value === 0 ? 'mute' : value <= 1 / 3 ? 'low' : value <= 2 / 3 ? 'medium' : 'high';
      const label = Math.round(value * 100) + '%';
      if (root.dataset.level !== level) {
        root.dataset.level = level;
        for (const icon of icons) icon.src = 'assets/emoji/volume-' + level + '.svg';
      }
      input.hidden = !adjustable;
      input.value = value;
      input.setAttribute('aria-valuetext', label);
      percent.textContent = adjustable ? label : '请用手机音量键';
      trigger.setAttribute('aria-label', adjustable ? '音量 ' + label : audio.muted ? '已静音' : '系统音量');
      mute.setAttribute('aria-label', value === 0 ? '取消静音' : '静音');
    }

    function toggleMute() {
      const { audio } = output;
      if (output.adjustable && !audio.volume) {
        audio.volume = output.lastVolume;
        audio.muted = false;
      } else {
        audio.muted = !audio.muted;
      }
      output.syncVolume();
    }

    function positionPanel() {
      const { top, bottom } = trigger.getBoundingClientRect();
      const remainingBelow = window.innerHeight - bottom;
      root.toggleAttribute('data-opens-down', top < panel.offsetHeight && remainingBelow > top);
    }

    function setOpen(open) {
      if (open === !panel.hidden) return;
      if (!open && panel.contains(document.activeElement)) trigger.focus({ preventScroll: true });
      panel.hidden = !open;
      trigger.setAttribute('aria-expanded', open);
      if (open) positionPanel();
    }

    root.addEventListener('pointerenter', event => {
      if (event.pointerType === 'mouse') setOpen(true);
    });
    root.addEventListener('pointerleave', event => {
      if (event.pointerType === 'mouse') setOpen(false);
    });
    function bindButton(button, click, tap) {
      let contact;
      let tappedAt = -Infinity;
      button.addEventListener('pointerdown', event => {
        if (event.pointerType === 'touch' && event.isPrimary) {
          contact = { id: event.pointerId, x: event.clientX, y: event.clientY };
        }
      });
      button.addEventListener('pointercancel', () => { contact = undefined; });
      button.addEventListener('pointerup', event => {
        if (contact?.id !== event.pointerId) return;
        const { x, y } = contact;
        contact = undefined;
        if (Math.hypot(event.clientX - x, event.clientY - y) > 10) return;
        tappedAt = performance.now();
        tap();
      });
      button.addEventListener('click', event => {
        if (event.pointerType === 'touch' ||
            (!event.pointerType && event.detail && performance.now() - tappedAt < 700)) return;
        click(event);
      });
    }

    bindButton(trigger, event => {
      if (event.pointerType === 'mouse') {
        toggleMute();
      } else {
        setOpen(panel.hidden);
        if (event.detail === 0 && !panel.hidden) (input.hidden ? mute : input).focus({ preventScroll: true });
      }
    }, () => setOpen(panel.hidden));
    root.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !panel.hidden) {
        event.stopPropagation();
        setOpen(false);
      }
    });
    root.addEventListener('focusout', event => {
      if (!root.contains(event.relatedTarget) && !root.matches(':hover')) setOpen(false);
    });
    document.addEventListener('pointerdown', event => {
      if (!root.contains(event.target)) setOpen(false);
    });
    window.addEventListener('resize', () => {
      if (!panel.hidden) positionPanel();
    });
    bindButton(mute, toggleMute, toggleMute);
    input.addEventListener('input', () => {
      const value = Number(input.value);
      if (value > 0) output.lastVolume = value;
      output.audio.volume = value;
      output.audio.muted = false;
      output.syncVolume();
    });
    return { update, close: () => setOpen(false) };
  }

  function addLyrics(player, source, translation, seekTo) {
    const lines = parseLyrics(source || '');
    if (!lines.length) return;
    const translations = new Map(parseLyrics(translation || '').map(line =>
      [Math.round(line.time * 1000), line.text]));
    const panel = player.querySelector('.music-lyrics');
    if (lines[0].time > 0) lines.unshift({ time: 0, text: '前奏', intro: true });
    for (const line of lines) {
      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'music-line';
      const stamp = document.createElement('time');
      stamp.className = 'music-line-time';
      stamp.dateTime = 'PT' + line.time + 'S';
      stamp.textContent = formatTime(line.time);
      const lyric = document.createElement('span');
      lyric.className = 'music-line-text';
      lyric.textContent = line.text;
      row.append(stamp, lyric);
      row.addEventListener('click', () => seekTo(line.time));
      line.translation = translations.get(Math.round(line.time * 1000));
      if (line.translation) {
        const second = document.createElement('span');
        second.className = 'music-line-translation';
        second.lang = 'zh-CN';
        second.textContent = line.translation;
        lyric.append(second);
      }
      line.row = row;
      panel.append(row);
    }
    const lyrics = { panel, lines, index: -1, browsingUntil: 0 };
    const browse = () => { lyrics.browsingUntil = performance.now() + 2000; };
    panel.addEventListener('wheel', browse, { passive: true });
    panel.addEventListener('touchmove', browse, { passive: true });
    return lyrics;
  }

  function lineIndex(lyrics, time) {
    return lyrics.lines.findLastIndex(line => line.time <= time);
  }

  function syncLyrics(lyrics, time) {
    if (!lyrics) return;
    const index = lineIndex(lyrics, time);
    if (index === lyrics.index) return;
    lyrics.lines[lyrics.index]?.row.removeAttribute('aria-current');
    lyrics.index = index;
    const row = lyrics.lines[index].row;
    row.setAttribute('aria-current', 'true');
    if (performance.now() < lyrics.browsingUntil) return;
    lyrics.panel.scrollTo({
      top: row.offsetTop - (lyrics.panel.clientHeight - row.offsetHeight) / 2,
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
    });
  }


  function enableDockDragging(dock) {
    const handle = dock.querySelector('.music-dock-copy');
    const cover = dock.querySelector('.music-cover');
    const sizeButton = dock.querySelector('.music-size');
    const tab = document.createElement('button');
    tab.type = 'button';
    tab.className = 'music-edge-tab';
    tab.setAttribute('aria-label', '展开悬浮播放器');
    tab.setAttribute('aria-controls', dock.id);
    tab.setAttribute('aria-expanded', 'false');
    tab.hidden = true;
    dock.after(tab);

    const margin = 8;
    const hideThreshold = 1 / 5;
    const pullThreshold = 10;
    const inward = { left: [1, 0], right: [-1, 0], top: [0, 1], bottom: [0, -1] };
    const directions = new Map([
      ['ArrowLeft', [-1, 0]], ['ArrowRight', [1, 0]],
      ['ArrowUp', [0, -1]], ['ArrowDown', [0, 1]]
    ]);
    const clamp = (value, min, max) => Math.max(min, Math.min(value, max));
    const viewportWidth = () => document.documentElement.clientWidth;
    let position;
    let edge = '';
    let gesture;
    let skipClick;
    let hideTimer;
    let pinned = false;
    let parkedAt = -Infinity;
    let idleTimer;
    let lastTap;
    let zoom;

    function wake() {
      clearTimeout(idleTimer);
      delete dock.dataset.idle;
      if (!dock.hidden) idleTimer = setTimeout(() => { dock.dataset.idle = ''; }, 4000);
    }
    for (const event of ['pointerenter', 'pointermove', 'pointerdown', 'pointerup', 'keydown', 'focusin', 'change']) {
      dock.addEventListener(event, wake, { passive: true });
    }

    function reveal(show) {
      const tucked = Boolean(edge && !show);
      if (tucked && dock.contains(document.activeElement) && !tab.hidden) tab.focus({ preventScroll: true });
      dock.toggleAttribute('data-tucked', tucked);
      dock.inert = tucked;
      tab.setAttribute('aria-expanded', Boolean(edge && show));
      if (show) wake();
    }

    function setEdge(next) {
      edge = next;
      pinned = false;
      dock.dataset.edge = edge;
      tab.dataset.edge = edge;
      tab.hidden = !edge || dock.hidden;
      if (edge) parkedAt = performance.now();
      reveal(!edge);
    }

    function place(left, top, allowOverflow = false) {
      const { offsetWidth: width, offsetHeight: height } = dock;
      const viewport = viewportWidth();
      const limitX = Math.max(0, viewport - width);
      const limitY = Math.max(0, window.innerHeight - height);
      const gapX = Math.min(margin, limitX / 2);
      const gapY = Math.min(margin, limitY / 2);
      const alignedEdge = gesture?.kind === 'pull' && gesture.moved ? '' : edge;
      if (allowOverflow) {
        left = clamp(left, 22 - width, viewport - 22);
        top = clamp(top, 22 - height, window.innerHeight - 22);
      } else {
        left = clamp(left, gapX, limitX - gapX);
        top = clamp(top, gapY, limitY - gapY);
        if (alignedEdge === 'left') left = gapX;
        if (alignedEdge === 'right') left = limitX - gapX;
        if (alignedEdge === 'top') top = gapY;
        if (alignedEdge === 'bottom') top = limitY - gapY;
      }
      position = { left, top };
      dock.style.setProperty('--dock-left', left + 'px');
      dock.style.setProperty('--dock-top', top + 'px');
      dock.dataset.positioned = '';
      if (alignedEdge) {
        const side = alignedEdge === 'left' || alignedEdge === 'right';
        const center = side ? top + height / 2 : left + width / 2;
        const limit = side ? window.innerHeight : viewport;
        const length = side ? tab.offsetHeight : tab.offsetWidth;
        const gap = Math.min(margin, Math.max(0, (limit - length) / 2));
        tab.style.setProperty('--edge-offset', clamp(center - length / 2, gap, limit - length - gap) + 'px');
      }
    }

    function keepInView() {
      tab.hidden = !edge || dock.hidden;
      if (dock.hidden) {
        pinned = false;
        reveal(false);
      } else if (position && !gesture?.moved) {
        place(position.left, position.top);
      }
    }

    function toggleSize() {
      wake();
      zoom?.cancel();
      const before = dock.getBoundingClientRect();
      const small = dock.toggleAttribute('data-compact');
      sizeButton.textContent = small ? '放大' : '缩小';
      sizeButton.setAttribute('aria-label', sizeButton.textContent + '悬浮播放器');
      // Stay anchored to the nearest corner after dragging the window.
      if (position) {
        dock.dataset.dragging = '';
        const left = before.left + before.width / 2 > viewportWidth() / 2 ? before.right - dock.offsetWidth : before.left;
        const top = before.top + before.height / 2 > innerHeight / 2 ? before.bottom - dock.offsetHeight : before.top;
        place(left, top);
      }
      const after = dock.getBoundingClientRect();
      delete dock.dataset.dragging;
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
        const dx = before.left + before.width / 2 - after.left - after.width / 2;
        const dy = before.top + before.height / 2 - after.top - after.height / 2;
        zoom = dock.animate([
          { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(' + before.width / after.width + ',' + before.height / after.height + ')' },
          { transform: 'none' }
        ], { duration: 200, easing: 'ease-out' });
      }
    }
    sizeButton.addEventListener('click', toggleSize);
    dock.addEventListener('dblclick', event => {
      if (event.target.closest('button, select, input, .music-volume')) return;
      // Touch already toggled on pointerup. Ignore the synthesized double click.
      if (event.sourceCapabilities?.firesTouchEvents || performance.now() - lastTouchZoom < 500) return;
      toggleSize();
    });
    let lastTouchZoom = -Infinity;

    function closeAfterLeave() {
      clearTimeout(hideTimer);
      hideTimer = setTimeout(() => {
        if (edge && !pinned && !gesture && !tab.matches(':hover') && !dock.matches(':hover') &&
            !dock.matches(':has(:focus-visible)')) reveal(false);
      }, 220);
    }

    for (const target of [dock, tab]) {
      target.addEventListener('pointerenter', event => {
        if (event.pointerType !== 'mouse') return;
        clearTimeout(hideTimer);
        if (edge && performance.now() - parkedAt > 300) reveal(true);
      });
      target.addEventListener('pointerleave', event => {
        if (event.pointerType === 'mouse') closeAfterLeave();
      });
      target.addEventListener('keydown', event => {
        if (event.key === 'Escape' && edge && !dock.inert) {
          event.stopPropagation();
          pinned = false;
          reveal(false);
        }
      });
    }
    function toggleTab(focusCover) {
      pinned = !pinned;
      reveal(pinned);
      if (pinned && focusCover) cover.focus({ preventScroll: true });
    }

    tab.addEventListener('click', event => {
      if (event.detail && skipClick === tab) {
        skipClick = undefined;
        return;
      }
      if (event.pointerType === 'mouse') {
        reveal(true);
      } else {
        toggleTab(event.detail === 0);
      }
    });
    document.addEventListener('pointerdown', event => {
      if (edge && !dock.inert && !tab.contains(event.target) && !dock.contains(event.target)) {
        pinned = false;
        reveal(false);
      }
    });

    function start(event, kind, side) {
      if (!event.isPrimary || event.button !== 0 || gesture) return;
      zoom?.cancel();
      skipClick = undefined;
      gesture = {
        target: event.currentTarget, id: event.pointerId, kind, side,
        rect: kind === 'pull' ? position : dock.getBoundingClientRect(),
        x: event.clientX, y: event.clientY, moved: false
      };
      if (event.pointerType === 'mouse') {
        event.preventDefault();
        if (kind === 'move') event.currentTarget.focus({ preventScroll: true });
      }
      event.currentTarget.setPointerCapture(event.pointerId);
    }

    function move(event) {
      if (gesture?.id !== event.pointerId || dock.hidden) return;
      const dx = event.clientX - gesture.x;
      const dy = event.clientY - gesture.y;
      const { kind, rect, side } = gesture;
      if (!gesture.moved) {
        if (kind === 'pull') {
          if (Math.hypot(dx, dy) < pullThreshold) return;
          gesture.swiped = true;
          const [x, y] = inward[side];
          if (dx * x + dy * y < pullThreshold) return;
        } else if (Math.hypot(dx, dy) < 5) return;
        gesture.moved = true;
        lastTap = undefined;
        dock.dataset.dragging = '';
        if (kind === 'move' && edge) setEdge('');
        // Keep the tab available for pointer capture until the pull ends.
        if (kind === 'pull') reveal(true);
      }
      place(rect.left + dx, rect.top + dy, kind === 'move');
    }

    function finish(event, commit) {
      if (gesture?.id !== event.pointerId) return;
      const { moved, swiped, target, kind, rect, x, y } = gesture;
      gesture = undefined;
      delete dock.dataset.dragging;
      if (moved || (kind === 'pull' && commit)) skipClick = target;
      if (dock.hidden) return;
      if (!moved) {
        if (commit && target === handle && event.pointerType === 'touch') {
          const now = performance.now();
          if (lastTap && now - lastTap.time < 350 && Math.hypot(x - lastTap.x, y - lastTap.y) < 26) {
            lastTap = undefined;
            lastTouchZoom = now;
            toggleSize();
          } else {
            lastTap = { x, y, time: now };
          }
        }
        if (kind === 'pull' && commit && !swiped && Math.hypot(event.clientX - x, event.clientY - y) < pullThreshold) {
          toggleTab(false);
        }
        return;
      }
      if (kind === 'pull') {
        if (commit) setEdge('');
        else {
          reveal(pinned);
          place(rect.left, rect.top);
        }
      } else if (kind === 'move' && commit) {
        const { left, right, top, bottom, width, height } = dock.getBoundingClientRect();
        const overflow = [
          ['left', -left / width], ['right', (right - viewportWidth()) / width],
          ['top', -top / height], ['bottom', (bottom - window.innerHeight) / height]
        ];
        const [side, fraction] = overflow.reduce((largest, current) => current[1] > largest[1] ? current : largest);
        if (fraction > hideThreshold) setEdge(side);
      }
      keepInView();
    }

    handle.addEventListener('pointerdown', event => start(event, 'move'));
    tab.addEventListener('pointerdown', event => {
      if (event.pointerType === 'mouse') {
        if (skipClick === tab) skipClick = undefined;
      } else if (edge) {
        start(event, 'pull', edge);
      }
    });
    for (const target of [handle, tab]) {
      target.addEventListener('pointermove', move);
      target.addEventListener('pointerup', event => finish(event, true));
      target.addEventListener('pointercancel', event => finish(event, false));
      target.addEventListener('lostpointercapture', event => finish(event, false));
    }
    dock.addEventListener('click', event => {
      if (event.detail && skipClick?.contains(event.target)) {
        event.stopImmediatePropagation();
        skipClick = undefined;
      }
    }, true);

    handle.addEventListener('keydown', event => {
      const direction = directions.get(event.key);
      if (!direction) return;
      event.preventDefault();
      const { left, top } = dock.getBoundingClientRect();
      if (edge) setEdge('');
      place(left + direction[0] * 16, top + direction[1] * 16);
    });
    window.addEventListener('resize', keepInView);
    return { keepInView, wake };
  }

  function mount(article, tracks = {}) {
    const players = [...article.querySelectorAll('.article-audio')];
    if (!players.length) return;

    const settings = new Map(Object.entries(tracks).map(([source, track]) =>
      [new URL(source, document.baseURI).href, track]));
    // Reuse the element started by the user's gesture for every source, including
    // background transitions. Each card keeps its own progress.
    const audio = players[0].querySelector('audio');
    const videos = [...article.querySelectorAll('.article-video')];
    const playlist = [];
    const modeKey = 'music-mode:' + location.pathname;
    let mode = 'order';
    try {
      const saved = localStorage.getItem(modeKey);
      if (modes.has(saved)) mode = saved;
    } catch { /* Storage may be unavailable in private browsing. */ }
    let shuffled = [];
    let cursor = 0;
    const output = {
      audio, adjustable: false, lastVolume: defaultVolume,
      syncVolume() {
        for (const item of playlist) item.volume.update();
        dockVolume.update();
      }
    };
    let active;
    let sessionTrack;
    let sessionLine;
    let loading = false;
    let dockTrack;
    const dock = document.createElement('aside');
    dock.className = 'music-dock';
    dock.id = 'music-dock';
    dock.setAttribute('aria-label', '悬浮音乐播放器');
    dock.hidden = true;
    dock.innerHTML = coverButton + '<div class="music-dock-copy" tabindex="0" role="group" ' +
      'aria-label="移动播放器，可用方向键，双击切换大小" aria-keyshortcuts="ArrowUp ArrowDown ArrowLeft ArrowRight" title="拖动播放器，双击切换大小">' +
      '<strong></strong><span class="music-dock-details"></span><span class="music-dock-lyric" hidden></span>' +
      '<span class="music-dock-translation" lang="zh-CN" hidden></span></div>' +
      '<div class="music-dock-tools"><button type="button" class="music-size" aria-label="缩小悬浮播放器">缩小</button>' +
      '<button type="button" class="music-return" aria-label="回到播放器" title="回到播放器">返回</button></div>' +
      '<div class="music-dock-progress"><span class="music-time"></span>' + seekControl + '<span class="music-time"></span></div>' +
      '<div class="music-dock-actions">' + modeControl + '<div class="music-transport">' +
      '<button type="button" class="music-prev" aria-label="上一首" title="上一首">' + skipIcon + '</button>' +
      '<button type="button" class="music-play-button">' + playIcon + '</button>' +
      '<button type="button" class="music-next" aria-label="下一首" title="下一首">' + skipIcon + '</button>' +
      '</div>' + volumeControl + '</div>';
    document.body.append(dock);
    const { keepInView: keepDockInView, wake } = enableDockDragging(dock);
    const floatingCover = dock.querySelector('.music-cover');
    const dockTitle = dock.querySelector('strong');
    const dockDetail = dock.querySelector('.music-dock-details');
    const dockLyric = dock.querySelector('.music-dock-lyric');
    const dockTranslation = dock.querySelector('.music-dock-translation');
    const dockVolume = bindVolume(dock.querySelector('.music-volume'), output);
    const dockSeek = bindSeek(dock, () => active);
    const dockPlay = dock.querySelector('.music-play-button');
    const prevButton = dock.querySelector('.music-prev');
    const nextButton = dock.querySelector('.music-next');
    prevButton.addEventListener('click', () => skip(-1));
    nextButton.addEventListener('click', () => skip(1));
    dockPlay.addEventListener('click', () => active?.toggle());
    setCover(floatingCover);
    floatingCover.addEventListener('click', () => active?.toggle());
    dock.querySelector('.music-return').addEventListener('click', () => {
      active.player.scrollIntoView({ block: 'center' });
      active.cover.focus({ preventScroll: true });
    });

    function refreshDock() {
      const show = active && !active.visible && !audio.ended;
      const wasHidden = dock.hidden;
      dock.hidden = !show;
      if (!show) {
        dockVolume.close();
        if (!wasHidden) keepDockInView();
        return;
      }
      const changed = dockTrack !== active;
      if (wasHidden || changed) wake();
      if (changed) {
        dockTrack = active;
        setArtwork(floatingCover, active.artwork);
        dockTitle.textContent = active.title;
        dockDetail.textContent = active.details;
        dockDetail.hidden = !active.details;
        dockVolume.update();
      }
      const { title, lyrics } = active;
      const playing = !audio.paused;
      dock.dataset.playing = playing;
      setPlayback(floatingCover, playing, title);
      setPlayback(dockPlay, playing, title);
      dockSeek();
      const currentLine = lyrics?.lines[lyrics.index];
      const text = currentLine?.text || '';
      const translation = currentLine?.translation || '';
      if (wasHidden || changed || dockLyric.textContent !== text || dockTranslation.textContent !== translation) {
        dockLyric.hidden = !text;
        dockLyric.textContent = text;
        dockTranslation.hidden = !translation;
        dockTranslation.textContent = translation;
        keepDockInView();
      }
    }

    // System panels have no separate lyrics field. Change only the secondary
    // line so that the title, album and artwork stay stable throughout a song.
    function syncSessionLine(line) {
      if (sessionTrack !== active || !sessionTrack || sessionLine === line) return;
      sessionLine = line;
      const metadata = navigator.mediaSession?.metadata;
      if (!metadata) return;
      const lyric = line && !line.intro ? [line.text, line.translation].filter(Boolean).join(' / ') : '';
      try {
        metadata.artist = [sessionTrack.track.artist, lyric].filter(Boolean).join(' · ');
      } catch {
        // Some system players only accept the initial metadata.
      }
    }

    function syncSessionPosition() {
      const session = navigator.mediaSession;
      if (!session || sessionTrack !== active || !sessionTrack) return;
      try {
        session.playbackState = audio.paused ? 'paused' : 'playing';
        const { duration, currentTime, playbackRate } = audio;
        if (!loading && Number.isFinite(duration) && duration > 0 && playbackRate > 0) {
          session.setPositionState?.({ duration, playbackRate, position: Math.min(currentTime, duration) });
        } else {
          session.setPositionState?.();
        }
      } catch {
        // The browser can still infer playback progress from the audio element.
      }
    }

    function canSkip(offset) {
      if (!active || playlist.length < 2) return false;
      if (mode === 'shuffle') return offset > 0 || cursor > 0;
      return mode === 'all' || Boolean(playlist[active.index + offset]);
    }

    function shuffleBatch(items) {
      for (let i = items.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [items[i], items[j]] = [items[j], items[i]];
      }
      return items;
    }

    function resetShuffle() {
      cursor = 0;
      shuffled = mode === 'shuffle' && active
        ? [active, ...shuffleBatch(playlist.filter(item => item !== active))]
        : [];
    }

    function skip(offset) {
      if (!canSkip(offset) || videos.some(video => !video.paused && !video.ended)) return;
      const count = playlist.length;
      if (mode === 'shuffle') {
        if (cursor + offset === shuffled.length) {
          const batch = shuffleBatch([...playlist]);
          if (batch[0] === active) [batch[0], batch[1]] = [batch[1], batch[0]];
          // Retain the preceding round for Back without growing history forever.
          shuffled = shuffled.slice(-count).concat(batch);
          cursor = count - 1;
        }
        cursor += offset;
        play(shuffled[cursor], true);
      } else {
        play(playlist[(active.index + offset + count) % count], true);
      }
    }

    function setAction(name, handler) {
      try {
        navigator.mediaSession?.setActionHandler?.(name, handler);
      } catch {
        // Browsers support different subsets of the system media actions.
      }
    }

    function updateNavigation() {
      for (const [button, action, offset] of [[prevButton, 'previoustrack', -1], [nextButton, 'nexttrack', 1]]) {
        button.disabled = !canSkip(offset);
        const item = sessionTrack;
        setAction(action, item && !button.disabled ? () => {
          if (active === item && sessionTrack === item) skip(offset);
        } : null);
      }
    }

    function applyMode() {
      for (const select of modeControls) select.value = mode;
      // Native looping continues even when background scripts are throttled.
      audio.loop = mode === 'one' || (playlist.length === 1 && mode !== 'order');
      resetShuffle();
      updateNavigation();
    }

    function setSession(item) {
      if (sessionTrack === item) return;
      sessionTrack = item;
      sessionLine = undefined;
      setNowPlaying(item);
      if (!item && navigator.mediaSession) {
        try {
          navigator.mediaSession.playbackState = 'none';
          navigator.mediaSession.setPositionState?.();
        } catch {
          // The system may have already released this session.
        }
      }
      updateNavigation();
      setAction('seekto', item ? ({ seekTime, fastSeek }) => {
        if (active !== item || sessionTrack !== item || loading || !Number.isFinite(seekTime)) return;
        if (!Number.isFinite(audio.duration) || audio.duration <= 0) return;
        item.seekTo(seekTime, fastSeek);
      } : null);
    }

    async function play(item, fromStart = false) {
      if (videos.some(video => !video.paused && !video.ended)) return;
      if (active !== item) {
        const previous = active;
        previous?.syncProgress();
        active = item;
        if (!fromStart) resetShuffle();
        if (previous) {
          previous.setLyricsExpanded(false);
          previous.syncPlayback();
        }
        if (fromStart || item.position >= item.duration) item.position = 0;
        audio.setAttribute('aria-label', item.title);
        loading = true;
        audio.src = item.src;
      }
      item.status.hidden = true;
      try {
        if (navigator.audioSession) navigator.audioSession.type = 'playback';
      } catch {
        // Browsers may expose a read-only or restricted audio session.
      }
      try {
        await audio.play();
      } catch (error) {
        if (active !== item || error.name === 'AbortError') return;
        setSession();
        item.syncPlayback();
        item.status.textContent = error.name === 'NotAllowedError' ? '请点播放继续收听' : '无法播放此音频';
        item.status.hidden = false;
      }
    }

    const states = new Map();
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) {
        active?.syncProgress();
        syncSessionPosition();
      }
    });
    for (const video of videos) {
      video.addEventListener('play', () => {
        audio.pause();
        setSession();
      });
    }
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) states.get(entry.target).visible = entry.isIntersecting;
      refreshDock();
    });

    for (const player of players) {
      const source = player.querySelector('audio');
      const src = source.src;
      const titleNode = player.querySelector('.article-audio-title');
      const title = titleNode.textContent;
      const track = settings.get(src) || {};
      const details = [track.artist, track.album].filter(Boolean).join('\u2002·\u2002');

      const layout = document.createElement('span');
      layout.className = 'music-layout';
      layout.innerHTML = '<span class="music-header">' + coverButton +
        '<span class="music-info"><span class="music-details" data-search-ignore></span>' +
        seekControl +
        '<span class="music-controls" data-search-ignore>' +
        '<button type="button" class="music-play-button">' + playIcon + '</button>' +
        '<span class="music-timestamps"><span class="music-time"></span><span class="music-time"></span></span>' +
        modeControl + volumeControl + '</span>' +
        '<span class="music-status" role="status" data-search-ignore hidden></span></span></span>' +
        '<span class="music-lyrics-reveal" data-search-ignore hidden inert>' +
        '<span class="music-lyrics" role="region" aria-label="同步歌词" tabindex="0"></span></span>';
      player.prepend(layout);
      layout.querySelector('.music-info').prepend(titleNode);
      const detailsNode = layout.querySelector('.music-details');
      detailsNode.textContent = details;
      detailsNode.hidden = !details;
      const cover = layout.querySelector('.music-cover');
      const playButton = layout.querySelector('.music-play-button');
      const updateSeek = bindSeek(layout, () => state);
      const volume = bindVolume(layout.querySelector('.music-volume'), output);
      const status = layout.querySelector('.music-status');
      const lyricsReveal = layout.querySelector('.music-lyrics-reveal');
      const lyrics = addLyrics(layout, track.lyrics, track.translation, seekTo);
      lyricsReveal.hidden = !lyrics;
      setCover(cover, track.cover);

      function setLyricsExpanded(expanded) {
        if (!lyrics) return;
        lyricsReveal.toggleAttribute('data-expanded', expanded);
        lyricsReveal.inert = !expanded;
      }

      function syncProgress() {
        if (active === state && !loading && audio.readyState >= 1) {
          state.position = audio.currentTime;
          state.duration = audio.duration;
        }
        updateSeek();
        syncLyrics(lyrics, state.position);
        if (active === state) {
          syncSessionLine(lyrics?.lines[lyrics.index]);
          refreshDock();
        }
      }

      function seekTo(time, fast = false) {
        if (lyrics) lyrics.browsingUntil = 0;
        const limit = active === state && !loading ? audio.duration : state.duration;
        state.position = Math.max(0, Number.isFinite(limit) ? Math.min(time, limit) : time);
        if (active === state && !loading) {
          if (fast && typeof audio.fastSeek === 'function') audio.fastSeek(state.position);
          else audio.currentTime = state.position;
          syncSessionPosition();
        }
        syncProgress();
      }

      function syncPlayback() {
        const playing = active === state && !audio.paused && !audio.ended;
        player.dataset.playing = playing;
        setPlayback(cover, playing, title);
        setPlayback(playButton, playing, title);
        syncProgress();
      }

      function toggle() {
        if (active === state && !audio.paused && !audio.ended) audio.pause();
        else play(state);
      }

      const state = {
        player, src, track, cover, title, details, lyrics, artwork: track.cover,
        index: playlist.length, position: 0, duration: NaN, visible: true,
        volume, status, toggle, seekTo, syncPlayback, syncProgress, setLyricsExpanded
      };
      playlist.push(state);
      cover.querySelector('img').addEventListener('load', () => {
        if (state !== sessionTrack || !navigator.mediaSession?.metadata) return;
        try {
          navigator.mediaSession.metadata.artwork = sessionArtwork(state);
        } catch {
          // Keep the original artwork URL on browsers with read-only artwork.
        }
      }, { once: true });
      states.set(player, state);
      observer.observe(player);
      cover.addEventListener('click', toggle);
      playButton.addEventListener('click', toggle);
      player.dataset.enhanced = '';
      if (source !== audio) source.remove();
      syncPlayback();
    }

    const modeControls = [...playlist.map(item => item.player.querySelector('.music-mode')), dock.querySelector('.music-mode')];
    for (const select of modeControls) {
      select.addEventListener('change', () => {
        mode = select.value;
        applyMode();
        try { localStorage.setItem(modeKey, mode); } catch { /* Keep the mode in memory. */ }
      });
    }
    applyMode();
    audio.controls = false;
    audio.hidden = true;
    // Some phones echo the assigned volume but never apply it or fire volumechange.
    audio.addEventListener('volumechange', () => {
      if (audio.volume === defaultVolume) output.adjustable = true;
      output.syncVolume();
    });
    audio.volume = defaultVolume;
    output.syncVolume();
    audio.addEventListener('loadedmetadata', () => {
      // durationchange may arrive first. Preserve the card's saved position until now.
      loading = false;
      if (active?.position) audio.currentTime = active.position;
      active?.syncProgress();
    });
    audio.addEventListener('play', () => {
      if (!active || audio.paused) return;
      setSession(active);
      active.syncPlayback();
    });
    audio.addEventListener('playing', () => {
      if (active && !audio.paused) active.setLyricsExpanded(true);
    });
    audio.addEventListener('pause', () => active?.syncPlayback());
    audio.addEventListener('ended', () => {
      if (!active || !audio.ended || sessionTrack !== active) return;
      active.syncPlayback();
      if (audio.loop) play(active);
      else if (canSkip(1)) skip(1);
      else setSession();
    });
    audio.addEventListener('error', () => {
      if (!audio.error) return;
      setSession();
      active?.syncPlayback();
    });
    audio.addEventListener('timeupdate', () => {
      if (!document.hidden) active?.syncProgress();
      else if (active?.lyrics && !loading) {
        // No scrolling or layout work in a hidden tab.
        const { lyrics } = active;
        syncSessionLine(lyrics.lines[lineIndex(lyrics, audio.currentTime)]);
      }
    });
    for (const event of ['play', 'playing', 'pause', 'loadedmetadata', 'durationchange', 'seeked', 'ratechange']) {
      audio.addEventListener(event, syncSessionPosition);
    }
    for (const event of ['durationchange', 'seeking']) audio.addEventListener(event, () => active?.syncProgress());
  }

  return { mount };
})();
