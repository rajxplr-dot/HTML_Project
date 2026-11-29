const normalize = s => s.toLowerCase().replace(/[^a-z0-9]/g,'');
const shuffled = items => {
  const a = [...items];
  for (let i=a.length-1;i>0;i--) {
    const j=Math.floor(Math.random()*(i+1));
    [a[i],a[j]]=[a[j],a[i]];
  }
  return a;
};
export function buildQuiz(text,bank) {
  const lines=text.split(/\n/).map(s=>s.trim()).filter(Boolean);
  const blocks=[]; let item=null, field='', section='';
  for(const line of lines){
    if(/^Section\s+[A-Z]\b/i.test(line)){section=line;item=null;continue}
    const opt=line.match(/^\(([A-D])\)\s*(.+)|^([A-D])[.)]\s+(.+)/);
    const answer=line.match(/^(?:correct answer|answer|ans)\s*[:.-]\s*\(?([A-D])\b/i);
    const stem=line.match(/^(?:Q\s*)?(\d+|[a-j])[.)]\s*(.+)/);
    if(answer&&item){item.key=answer[1].toUpperCase().charCodeAt(0)-65;field='';continue}
    if(opt&&item){field=(opt[1]||opt[3]).charCodeAt(0)-65;item.opts[field]=opt[2]||opt[4];continue}
    if(stem){item={q:stem[2],opts:[],number:stem[1],section};blocks.push(item);field='q';continue}
    if(item&&field==='q')item.q+=' '+line;
    else if(item&&typeof field==='number')item.opts[field]+=' '+line;
  }
  if(blocks.some(b=>b.opts.length>=2)){
    const keyText=text.split(/answer\s+key\s*:?/i)[1]||'';
    const keyMap=new Map([...keyText.matchAll(/(?:^|[\s,;])(\d+)\s*[.):=-]\s*\(?([A-D])\b/gi)].map(m=>[m[1],m[2].toUpperCase().charCodeAt(0)-65]));
    const questions=[];
    for(const b of blocks.filter(b=>b.opts.filter(Boolean).length>=2)){
      const known=bank.find(k=>normalize(k.q)===normalize(b.q)&&k.opts.every((o,i)=>normalize(o)===normalize(b.opts[i]||'')));
      if(known){questions.push({...known,section:b.section});continue}
      const unique=blocks.filter(x=>x.number===b.number).length===1;
      const key=b.key??(unique?keyMap.get(b.number):undefined);
      if(b.opts[key])questions.push({...b,key,why:'The answer key in your PDF identifies “'+b.opts[key]+'” as correct.'});
    }
    if(!questions.length)throw Error('These MCQs need an answer key. Add “Answer: B” after each question or a numbered answer key at the end.');
    return {questions,skipped:blocks.filter(b=>b.opts.length>=2).length-questions.length};
  }
  const sentences=text.replace(/\s+/g,' ').match(/[^.!?]+[.!?](?:\s|$)/g)||[];
  const facts=[];
  for(const sentence of sentences){
    const m=sentence.trim().match(/^(?:[\s\S]*?[:•]\s*)?([A-Za-z][\w -]{1,65}?)\s+(is|are|refers to|means|describes|involves|occurs when)\s+(.{8,300})[.!?]$/i);
    if(m&&!facts.some(f=>normalize(f.term)===normalize(m[1])))facts.push({term:m[1].trim(),suffix:m[2]+' '+m[3],source:sentence.trim()});
  }
  if(facts.length<2)throw Error('Use a text PDF with numbered MCQs and an answer key, or notes with at least two definitions such as “Photosynthesis is …”. Scanned pages need selectable text.');
  const questions=facts.map(f=>{
    const opts=shuffled([f.term,...shuffled(facts.filter(g=>g!==f&&normalize(g.suffix)!==normalize(f.suffix))).slice(0,3).map(g=>g.term)]);
    return {q:'Complete the statement from your notes. “_____ '+f.suffix+'.”',opts,key:opts.indexOf(f.term),why:f.source};
  }).filter(q=>q.opts.length>1);
  if(!questions.length)throw Error('The definitions overlap. Try notes with distinct terms and meanings.');
  return {questions,skipped:0};
}
