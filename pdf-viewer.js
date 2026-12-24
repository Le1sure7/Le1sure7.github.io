// Author: Le1SurE7_7
(() => {
  const reader = document.querySelector('#pdf-reader');
  // A local file cannot fetch its siblings through PDF.js. Keep the native link.
  if (!reader?.showModal || location.protocol === 'file:') return;
  const version = new URL(document.currentScript.src).search;
  const select = selector => reader.querySelector(selector);
  const sheet = select('.pdf-sheet');
  const status = select('[role="status"]');
  const input = select('input');
  const zoom = select('select');
  const prev = select('[data-prev]');
  const next = select('[data-next]');
  let loading, pdf, rendering, pageNumber, revision = 0;

  function reset() {
    revision++;
    rendering?.cancel();
    loading?.destroy().catch(() => {});
    loading = pdf = rendering = null;
    input.disabled = zoom.disabled = prev.disabled = next.disabled = true;
    input.value = zoom.value = '1';
    select('[data-count]').textContent = '';
    select('canvas').replaceWith(Object.assign(document.createElement('canvas'), { hidden: true }));
  }

  async function showPage(number) {
    if (!pdf) return;
    const ticket = ++revision;
    rendering?.cancel();
    pageNumber = Math.max(1, Math.min(pdf.numPages, Math.trunc(number) || pageNumber || 1));
    input.value = pageNumber;
    prev.disabled = pageNumber === 1;
    next.disabled = pageNumber === pdf.numPages;
    status.textContent = '正在加载第 ' + pageNumber + ' 页…';
    const old = select('canvas');
    old.hidden = true;
    try {
      const page = await pdf.getPage(pageNumber);
      if (ticket !== revision) return;
      const unit = page.getViewport({ scale: 1 });
      const width = sheet.clientWidth * Number(zoom.value);
      const scale = Math.min(width * Math.max(1.5, devicePixelRatio), 3200) / unit.width;
      const viewport = page.getViewport({ scale });
      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      canvas.style.width = Number(zoom.value) * 100 + '%';
      canvas.setAttribute('aria-label', '第 ' + pageNumber + ' 页，共 ' + pdf.numPages + ' 页');
      rendering = page.render({ canvas, viewport });
      await rendering.promise;
      if (ticket !== revision) return;
      old.replaceWith(canvas);
      status.textContent = '';
      sheet.scrollTo(0, 0);
    } catch {
      if (ticket === revision) status.textContent = '此页暂时无法显示，请打开原件或下载 PDF。';
    }
  }

  async function open(link) {
    reset();
    const ticket = revision;
    select('#pdf-heading').textContent = decodeURIComponent(new URL(link.href).pathname.split('/').pop());
    select('[data-open]').href = select('[download]').href = link.href;
    status.textContent = '正在打开 PDF…';
    reader.showModal();
    try {
      const lib = await import('./vendor/pdfjs/pdf.min.js' + version);
      if (ticket !== revision) return;
      lib.GlobalWorkerOptions.workerSrc = new URL('./vendor/pdfjs/pdf.worker.min.js' + version, document.baseURI).href;
      loading = lib.getDocument({ url: link.href });
      const documentPDF = await loading.promise;
      if (ticket !== revision) return;
      pdf = documentPDF;
      input.disabled = zoom.disabled = false;
      input.max = pdf.numPages;
      select('[data-count]').textContent = '/ ' + pdf.numPages;
      showPage(1);
    } catch {
      if (ticket === revision) status.textContent = '无法加载预览，请打开原件或下载 PDF。';
    }
  }

  for (const link of document.querySelectorAll('.pdf-preview')) {
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      open(link);
    });
  }
  select('[data-close]').onclick = () => reader.close();
  reader.addEventListener('close', reset);
  prev.onclick = () => showPage(pageNumber - 1);
  next.onclick = () => showPage(pageNumber + 1);
  zoom.onchange = () => showPage(pageNumber);
  input.onchange = () => showPage(input.valueAsNumber);
  input.onkeydown = event => { if (event.key === 'Enter') input.blur(); };
  reader.addEventListener('keydown', event => {
    if (event.target.matches('input,select') || !pdf || zoom.value !== '1') return;
    if (event.key === 'ArrowLeft' && !prev.disabled) prev.click();
    if (event.key === 'ArrowRight' && !next.disabled) next.click();
  });
  let resize;
  window.addEventListener('resize', () => {
    clearTimeout(resize);
    if (pdf) resize = setTimeout(() => showPage(pageNumber), 150);
  });
})();
