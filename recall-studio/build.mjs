import {copyFile,mkdir,writeFile} from 'node:fs/promises';
await mkdir('dist/vendor',{recursive:true});
for(const name of ['pdf.min.mjs','pdf.worker.min.mjs'])await copyFile('node_modules/pdfjs-dist/legacy/build/'+name,'dist/vendor/'+name);
await copyFile('node_modules/pdfjs-dist/LICENSE','dist/vendor/LICENSE');
import {readFile} from 'node:fs/promises';
await writeFile('dist/Quiz-Set-1.pdf',Buffer.from(await readFile('sample-pdf.base64','utf8'),'base64'));
await writeFile('dist/logo.webp',Buffer.from(await readFile('logo.base64','utf8'),'base64'));

for (const [source, target] of [
  ['@e965/xlsx/dist/xlsx.full.min.js', 'sheets.js'],
  ['jszip/dist/jszip.min.js', 'zip.js'],
  ['tesseract.js/dist/tesseract.min.js', 'ocr.js'],
  ['tesseract.js/dist/worker.min.js', 'ocr-worker.js']
]) await copyFile('node_modules/' + source, 'dist/vendor/' + target);
