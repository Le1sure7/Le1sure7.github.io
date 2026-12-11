const { Component, FileView, Notice, Platform, Plugin } = require('obsidian');

const viewType = 'blog-photo-preview';
const formats = ['heic', 'heif', 'dng', 'aae'];

function stem(file) {
  return file.path.slice(0, -file.extension.length - 1);
}

function isInput(file) {
  return /\.(heic|heif|dng|aae|jpe?g)$/i.test(file.path) &&
    !/\.preview\.jpg$/i.test(file.path) && !file.path.startsWith('node_modules/');
}

function buildPreviews(root, paths) {
  const { execFile } = require('child_process');
  const { join } = require('path');
  const uv = join(require('os').homedir(), '.local', 'bin', Platform.isWin ? 'uv.exe' : 'uv');
  const executable = require('fs').existsSync(uv) ? uv : 'uv';
  const args = ['run', '--no-project', '--no-config', '--script', 'scripts/build-photos.py', '--vault-files'];
  return new Promise((resolve, reject) => {
    const child = execFile(executable, args, {
      cwd: root, windowsHide: true, env: { ...process.env, PYTHONUTF8: '1' }
    }, (error, stdout, stderr) => {
      if (error) reject(new Error(error.code === 'ENOENT' ? '找不到 uv，请先安装 uv 并重启 Obsidian' :
        stderr.trim().split('\n').pop() || error.message));
      else resolve();
    });
    child.stdin.on('error', reject);
    child.stdin.end(JSON.stringify(paths));
  });
}

// Keep already-open notes and photo tabs in sync when a conversion finishes.
function watchPreview(owner, vault, file, render) {
  const path = stem(file) + '.preview.jpg';
  const update = changed => {
    if (changed.path === path) render(changed);
  };
  for (const event of ['create', 'modify']) owner.registerEvent(vault.on(event, update));
  render(vault.getFileByPath(path));
}

function missing(file) {
  if (!Platform.isDesktopApp) return file.name + ' 尚未同步预览';
  return file.extension.toLowerCase() === 'aae' ? '等待同名照片的预览…' : '正在生成照片预览…';
}

class PhotoView extends FileView {
  getViewType() { return viewType; }
  getDisplayText() { return this.file?.name || '照片预览'; }
  async onLoadFile(file) {
    this.watcher = this.addChild(new Component());
    watchPreview(this.watcher, this.app.vault, file, photo => this.showPhoto(file, photo));
  }
  async onUnloadFile() {
    if (this.watcher) this.removeChild(this.watcher);
    this.watcher = null;
  }
  showPhoto(file, photo) {
    this.contentEl.empty();
    if (!photo) {
      this.contentEl.setText(missing(file));
      return;
    }
    const image = this.contentEl.createEl('img', {
      attr: { src: this.app.vault.getResourcePath(photo), alt: file.name }
    });
    image.style.cssText = 'display:block;max-width:100%;max-height:100%;margin:auto';
  }
}

module.exports = class BlogPhotoPreview extends Plugin {
  watchImports() {
    const { vault } = this.app;
    const root = vault.adapter.getBasePath();
    const pending = new Set();
    let timer, running = false, stopped = false;
    this.register(() => {
      stopped = true;
      clearTimeout(timer);
    });

    const flush = async () => {
      if (stopped || running || !pending.size) return;
      const groups = new Map();
      for (const file of vault.getFiles()) {
        if (!isInput(file)) continue;
        const key = stem(file);
        if (!pending.has(key)) continue;
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(file);
      }
      pending.clear();
      const paths = [];
      for (const files of groups.values()) {
        // A standalone JPEG needs no conversion. A lone AAE can wait for its photo.
        if (!files.some(f => formats.includes(f.extension.toLowerCase())) ||
            !files.some(f => f.extension.toLowerCase() !== 'aae')) continue;
        paths.push(...files.map(f => f.path));
      }
      if (!paths.length) return;
      running = true;
      try {
        await buildPreviews(root, paths);
      } catch (error) {
        if (!stopped) new Notice('生成照片预览失败，' + error.message, 10000);
      } finally {
        running = false;
        if (!stopped && pending.size) schedule();
      }
    };
    const schedule = () => {
      clearTimeout(timer);
      timer = setTimeout(flush, 900);
    };
    const changed = file => {
      if (!file.extension || !isInput(file)) return;
      pending.add(stem(file));
      schedule();
    };
    this.app.workspace.onLayoutReady(() => {
      if (stopped) return;
      for (const event of ['create', 'modify', 'rename']) this.registerEvent(vault.on(event, changed));
      // Catch imports made while the vault was closed without rewriting current previews.
      for (const file of vault.getFiles()) {
        if (!isInput(file)) continue;
        const key = stem(file);
        const photo = vault.getFileByPath(key + '.preview.jpg');
        if (!photo || file.stat.mtime > photo.stat.mtime) pending.add(key);
      }
      if (pending.size) schedule();
    });
  }

  onload() {
    if (Platform.isDesktopApp && this.app.vault.adapter.getBasePath) this.watchImports();
    this.registerView(viewType, leaf => new PhotoView(leaf));
    const views = this.app.viewRegistry;
    const available = formats.filter(ext => !views?.getTypeByExtension?.(ext));
    if (available.length) this.registerExtensions(available, viewType);

    // Obsidian's embed registry is internal. Keep the file view usable if it changes.
    const registry = this.app.embedRegistry;
    if (!registry?.registerExtensions || !registry.unregisterExtensions ||
        !registry.isExtensionRegistered || !registry.getEmbedCreator) return;
    const extensions = formats.filter(ext => !registry.isExtensionRegistered(ext));
    if (!extensions.length) return;
    registry.registerExtensions(extensions, (context, file) => {
      const embed = new Component();
      let image;
      embed.loadFile = () => watchPreview(embed, this.app.vault, file, photo => {
        const create = photo && registry.getEmbedCreator(photo);
        if (!create) return context.containerEl.setText(missing(file));
        if (image) embed.removeChild(image);
        context.containerEl.empty();
        image = embed.addChild(create(context, photo));
        image.loadFile();
      });
      return embed;
    });
    this.register(() => registry.unregisterExtensions(extensions));
  }
};
