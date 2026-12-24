// Author: Le1SurE7_7
import { copyFile, mkdir } from 'node:fs/promises';

const source = 'node_modules/pdfjs-dist/';
const target = 'vendor/pdfjs/';
await mkdir(target, { recursive: true });
for (const file of ['pdf.min', 'pdf.worker.min']) {
  await copyFile(source + 'build/' + file + '.mjs', target + file + '.js');
}
await copyFile(source + 'LICENSE', target + 'LICENSE.txt');
