const { Component, FileView, Plugin } = require('obsidian');

const viewType = 'blog-photo-preview';
const formats = ['heic', 'heif', 'dng', 'aae'];

function preview(app, file) {
  return app.vault.getFileByPath(file.path.replace(/\.[^.]+$/, '.preview.jpg'));
}

function missing(file) {
  return file.name + ' 缺少预览，请在博客目录运行 npm run build:photos';
}

class PhotoView extends FileView {
  getViewType() { return viewType; }
  getDisplayText() { return this.file?.name || '照片预览'; }
  async onLoadFile(file) {
    this.contentEl.empty();
    const photo = preview(this.app, file);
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
  onload() {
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
      const photo = preview(this.app, file);
      const create = photo && registry.getEmbedCreator(photo);
      if (create) return create(context, photo);
      const placeholder = new Component();
      placeholder.loadFile = () => context.containerEl.setText(missing(file));
      return placeholder;
    });
    this.register(() => registry.unregisterExtensions(extensions));
  }
};
