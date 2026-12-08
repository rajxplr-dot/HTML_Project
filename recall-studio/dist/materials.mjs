const imageTypes = ['png','jpg','jpeg','webp','bmp','gif','avif'];
const sheets = ['xlsx','xls','xlsm','xlsb','ods'];
const docs = ['docx','pptx','odt','odp'];
const plain = ['txt','md','csv','tsv','json','log','srt'];
export const extensions = ['pdf',...imageTypes,...sheets,...docs,...plain];
const scripts = new Map();
function library(name,globalName) {
  if (window[globalName]) return Promise.resolve(window[globalName]);
  if (!scripts.has(name)) {
    const ready = new Promise((resolve,reject) => {
      const tag = document.createElement('script');
      tag.src = new URL('./vendor/'+name+'.js',import.meta.url);
      tag.onload = () => resolve(window[globalName]);
      tag.onerror = () => {scripts.delete(name);tag.remove();reject(Error('Could not load the file reader. Try again.'))};
      document.head.append(tag);
    });
    scripts.set(name,ready);
  }
  return scripts.get(name);
}
async function documentText(file,ext) {
  const zip = await (await library('zip','JSZip')).loadAsync(file);
  const paths = ext==='docx' ? ['word/document.xml'] : ext==='pptx' ?
    Object.keys(zip.files).filter(p=>/^ppt\/slides\/slide\d+\.xml$/.test(p)).sort((a,b)=>a.localeCompare(b,'en',{numeric:true})) : ['content.xml'];
  const parts=[];
  for (const path of paths) {
    const entry=zip.file(path);
    if (!entry) throw Error('Document structure could not be read.');
    const tree=new DOMParser().parseFromString(await entry.async('string'),'application/xml');
    if(tree.getElementsByTagName('parsererror').length) throw Error('Invalid document XML.');
    parts.push(Array.from(tree.getElementsByTagNameNS('*','p'),p=>p.textContent).join('\n'));
  }
  return parts.join('\n');
}
async function spreadsheet(file) {
  const XLSX=await library('sheets','XLSX');
  const book=XLSX.read(await file.arrayBuffer(),{type:'array',dense:true});
  const result=[];
  for (const name of book.SheetNames) {
    const sheet=book.Sheets[name];
    if (!sheet['!ref']) continue;
    const {s,e}=XLSX.utils.decode_range(sheet['!ref']);
    if ((e.r-s.r+1)*(e.c-s.c+1)>1000000) throw Error('Export the study rows to CSV or a smaller workbook.');
    const rows=XLSX.utils.sheet_to_csv(sheet,{blankrows:false,strip:true}).trim();
    if(rows) result.push('Sheet '+name+'\n'+rows);
  }
  return result.join('\n\n');
}
export async function readMaterial(file,progress,language='eng') {
  const ext=file.name.split('.').pop().toLowerCase();
  if(!extensions.includes(ext)) throw Error('Unsupported format. Export as PDF, XLSX, DOCX, PNG or text.');
  if(file.size>15*1024*1024) throw Error('File exceeds 15 MB.');
  let worker;
  async function recognize(input) {
    if(!worker){
      const engine=await library('ocr','Tesseract');
      worker=await engine.createWorker(language,1,{
        workerPath:new URL('./vendor/ocr-worker.js',import.meta.url).href,
        logger:m=>progress('OCR · '+m.status+' '+Math.round((m.progress||0)*100)+'%')
      });
    }
    return (await worker.recognize(input)).data.text;
  }
  async function pdfText(){
    const pdf=await import('./vendor/pdf.min.mjs');
    pdf.GlobalWorkerOptions.workerSrc=new URL('./vendor/pdf.worker.min.mjs',import.meta.url).href;
    const doc=await pdf.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false}).promise;
    try {
      if(doc.numPages>200) throw Error('Select a PDF with at most 200 pages.');
      const pages=[];
      for(let n=1;n<=doc.numPages;n++){
        progress('Reading page '+n+' / '+doc.numPages);
        const page=await doc.getPage(n);
        let t=(await page.getTextContent()).items.map(i=>(i.str||'')+(i.hasEOL?'\n':' ')).join('').trim();
        if(!t){
          const base=page.getViewport({scale:1});
          const v=page.getViewport({scale:1800/Math.max(base.width,base.height)});
          const canvas=document.createElement('canvas');canvas.width=Math.ceil(v.width);canvas.height=Math.ceil(v.height);
          await page.render({canvas,viewport:v}).promise;
          t=await recognize(canvas);canvas.width=canvas.height=0;
        }
        pages.push(t);page.cleanup();
      }
      return pages.join('\n');
    }finally{await doc.destroy()}
  }
  try {
    let t;
    if(ext==='pdf') t=await pdfText();
    else if(sheets.includes(ext)) t=await spreadsheet(file);
    else if(docs.includes(ext)) t=await documentText(file,ext);
    else if(imageTypes.includes(ext)) t=await recognize(file);
    else t=await file.text();
    if(!t.trim()||t.includes('\u0000')) throw Error('No readable text found. Try a clearer screenshot or paste the text.');
    return t.trim();
  }finally{if(worker)await worker.terminate()}
}
