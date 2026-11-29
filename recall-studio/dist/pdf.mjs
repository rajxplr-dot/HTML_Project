export async function readPDF(bytes,onProgress=()=>{}){
  const pdf=await import('./vendor/pdf.min.mjs');
  pdf.GlobalWorkerOptions.workerSrc=new URL('./vendor/pdf.worker.min.mjs',import.meta.url).href;
  const doc=await pdf.getDocument({data:bytes,isEvalSupported:false,useSystemFonts:true}).promise;
  try{
    if(doc.numPages>200)throw Error('Choose a PDF of up to 200 pages.');
    const pages=[];
    for(let n=1;n<=doc.numPages;n++){
      onProgress(n,doc.numPages);
      const page=await doc.getPage(n),content=await page.getTextContent();
      pages.push(content.items.map(i=>(i.str||'')+(i.hasEOL?'\n':' ')).join(''));
      page.cleanup();
    }
    return pages.join('\n');
  }finally{await doc.destroy()}
}
