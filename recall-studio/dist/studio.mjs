const $ = id => document.getElementById(id);
const titles = {quiz:'Quiz Studio',assignment:'Assignment Studio',lab:'Practical Studio'};
const iconPaths = ['M4 3h16v18H4z M7 9l2 2 4-5 M8 16h8','M3 20l2-6L16 3l4 4-11 11z M13 6l4 4','M9 3h6 M10 3v7L4 19q0 2 2 2h12q2 0 2-2l-6-9V3 M8 16h8'];
function el(tag,t){const n=document.createElement(tag);n.textContent=t;return n}
export function dashboard(root,past,quiz,open){
  root.innerHTML='<div class="banner"><div><p class="label">Student workspace</p><h1>One desk. <em>Every subject.</em></h1><p>Turn your course material into practice questions, assignment drafts and illustrated lab records.</p></div><div class="art" aria-hidden="true"><div class="sheet"></div><div class="sheet"></div><div class="sheet">Aa<hr><hr><b>✓</b></div></div></div><h2 class="section">What are you working on?</h2><div id="tools" class="grid"></div><h2 class="section">Recent practice</h2><div id="past"></div>';
  const desc=['Test your recall, take an exam and revisit missed questions.','Organise your questions and draft answers for an A4 printout.','Build a record from your manual, figures and observations.'];
  Object.keys(titles).forEach((type,i)=>{
    const b=el('button','');b.className='tile';b.style.setProperty('--tone',['#d0f8ed','#e0ddff','#ffead2'][i]);
    b.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="'+iconPaths[i]+'"/></svg><strong>'+titles[type]+'</strong><span>'+desc[i]+'</span><small>'+['Take a quiz','Write an assignment','Prepare a practical'][i]+'</small>';
    b.onclick=type==='quiz'?quiz:()=>open(type);$('tools').append(b)
  });
  if(!past.length)$('past').append(el('p','Your first completed quiz will appear here.'));
  for(const h of past.slice().reverse())$('past').append(el('p',h.title+' · '+h.mode+' · '+h.score+'/'+h.total+' · '+new Date(h.time).toLocaleDateString()));
}
export function splitQuestions(text){
  return text.trim().split(/\n(?=\s*(?:(?:question|q)\s*\d+\s*[.):\-]?|\d+[.)]\s+))/i).map(q=>q.trim()).filter(Boolean);
}
export function checkQuiz(data){
  if(!Array.isArray(data)||!data.length||data.length>30||data.some(q=>!q||typeof q.q!=='string'||!q.q.trim()||!Array.isArray(q.opts)||q.opts.length!==4||q.opts.some(x=>typeof x!=='string'||!x.trim())||new Set(q.opts.map(x=>x.trim().toLowerCase())).size!==4||!Number.isInteger(q.key)||q.key<0||q.key>3||typeof q.why!=='string'||!q.why.trim()))throw Error('The model returned an incomplete quiz. Try a smaller passage.');
  return data;
}
let sdk;
export function loadAI(){
  if(window.puter)return Promise.resolve();
  if(!sdk)sdk=new Promise((resolve,reject)=>{
    const s=document.createElement('script');s.src='https://js.puter.com/v2/';
    const fail=()=>{clearTimeout(t);sdk=null;s.remove();reject(Error('AI service could not load. Check your connection and try again.'))};
    const t=setTimeout(fail,20000);s.onload=()=>{clearTimeout(t);resolve()};s.onerror=fail;document.head.append(s)
  });return sdk
}
export function studio(root,type,user,active,begin){
  const lab=type==='lab',quiz=type==='quiz',key='studia.'+user+'.'+type;
  let data={subject:'',material:'',draft:'',observations:'',flow:'',caption:'',figure:'',refs:[],paper:'Plain A4'};
  try{Object.assign(data,JSON.parse(localStorage.getItem(key)||'{}'))}catch{}
  let doc,filename,revision=0,renderedPage;
  const labTemplate='Aim\n\nRequirements\n\nTheory\n\nMethod / algorithm\n\nResult\n';
  root.innerHTML='<h2 class="section">'+titles[type]+'</h2><div class="editgrid"><article class="controls"><label for="subject">Subject or course</label><input id="subject" placeholder="Enter your subject"><details open><summary>Import material</summary><label for="manual">PDF · up to 15 MB</label><input type="file" id="manual" accept=".pdf"><div id="range" hidden><div class="pair"><label>First page<input id="first" type="number" min="1"></label><label>Last page<input id="last" type="number" min="1"></label></div><button id="extract">Append selected pages</button></div></details><label for="material">'+(lab?'Experiment and manual excerpt':quiz?'Notes or questions':'Questions and marks')+'</label><textarea id="material" rows="5" placeholder="Paste text or import pages above"></textarea><details><summary>Find background references</summary><label for="term">Topic to look up on Wikipedia</label><input id="term"><button id="search">Find references</button><div id="hits"></div></details><div class="pair"><label>Language<select id="language"><option>English</option><option>Hinglish</option></select></label><label>Detail<select id="detail"><option>Standard</option><option>Two sentences per answer</option><option>Detailed</option></select></label></div><p>AI drafting sends your subject, material and selected reference excerpts to Puter. Sign-in and your account allowance apply. Review the draft before use.</p><button id="ai">Draft with AI</button>'+(!quiz?'<button class="secondary" id="outline">Append outline</button>':'')+'<p id="msg" role="status"></p><label for="draft">'+(quiz?'Editable quiz JSON':'Editable write-up')+'</label><textarea id="draft" rows="9"></textarea>'+ (lab?'<label for="observations">Your measured readings or actual output</label><textarea id="observations"></textarea><label for="flow">Process diagram · one step per line</label><textarea id="flow" placeholder="Start&#10;Read input&#10;Display output"></textarea><details><summary>Figure from your manual</summary><label for="page">Figure page</label><input id="page" type="number" min="1" value="1"><button id="render">Show page</button><div id="crop" hidden><canvas id="canvas"></canvas><p>Trim edges as a percentage of the original page.</p><div class="pair">'+['Left','Top','Right','Bottom'].map(k=>'<label>'+k+'<input id="'+k+'" type="number" min="0" max="99" value="0"></label>').join('')+'</div><button id="attach">Use cropped figure</button></div><label for="caption">Figure caption</label><input id="caption"><button id="remove">Remove figure</button></details>':'')+(quiz?'<label>Quiz mode<select id="mode"><option>Practice</option><option>Exam</option></select></label><button id="start">Start reviewed quiz</button>':'<label>Paper style<select id="paperStyle"><option>Plain A4</option><option>Double-ruled A4</option></select></label><button id="print">Print / Save PDF</button>')+'<button id="clear" class="secondary">Clear draft</button><small id="saved"></small></article><article><div class="label controls">Live preview</div><div id="paper"></div></article></div>';
  function msg(t){if(active())$('msg').textContent=t}
  function act(id,fn){
    const b=$(id);if(!b)return;
    b.onclick=async()=>{b.disabled=true;try{await fn()}catch(e){msg(e?.message||'Request failed. Please try again.')}finally{b.disabled=false}};
  }
  function preview(){
    const p=$('paper');p.className=data.paper==='Plain A4'?'':'ruled';
    p.replaceChildren(el('h2',data.subject||titles[type]));
    const body=el('div',data.draft||data.material||'Your draft will appear here.');body.className='copy';
    if(quiz&&data.draft){try{body.textContent=checkQuiz(JSON.parse(data.draft)).map((q,i)=>(i+1)+'. '+q.q+'\n'+q.opts.map((s,j)=>'ABCD'[j]+'. '+s).join('\n')+'\nKey: '+'ABCD'[q.key]+' · '+q.why).join('\n\n')}catch{}}
    p.append(body);
    if(data.figure){const f=el('figure',''),im=document.createElement('img');im.src=data.figure;im.alt=data.caption||'Manual figure';f.append(im,el('figcaption',data.caption));p.append(f)}
    if(data.flow.trim()){const f=el('div','');f.className='flow';p.append(el('h3','Process diagram'));data.flow.split('\n').filter(s=>s.trim()).forEach((s,i)=>{if(i)f.append(el('span','↓'));f.append(el('div',s))});p.append(f)}
    if(data.observations.trim())p.append(el('h3','Recorded observations'),el('div',data.observations));
    if(data.refs.length)p.append(el('h3','Reference material'));
    data.refs.forEach((r,i)=>{p.append(el('p','['+(i+1)+'] '+r.title+' · '+r.url));const b=el('button','Remove reference '+(i+1));b.className='controls secondary';b.onclick=()=>{data.refs.splice(i,1);save()};p.append(b)});
  }
  function save(){revision++;preview();try{localStorage.setItem(key,JSON.stringify(data));$('saved').textContent='Saved in this browser'}catch{$('saved').textContent='Storage full. Print before leaving.'}}
  function set(k,v){data[k]=v;if($(k))$(k).value=v;save()}
  for(const k of ['subject','material','draft','observations','flow','caption'])if($(k)){$(k).value=data[k];$(k).oninput=()=>{data[k]=$(k).value;save()}}
  if(!quiz){$('paperStyle').value=data.paper;$('paperStyle').onchange=()=>{data.paper=$('paperStyle').value;save()}}
  preview();
  $('manual').onchange=async e=>{
    const file=e.target.files[0];doc?.destroy();doc=null;$('range').hidden=true;if(lab)$('crop').hidden=true;if(!file)return;
    try{
      if(file.size>15*1024**2)throw Error('Select a PDF under 15 MB.');
      const pdf=await import('./vendor/pdf.min.mjs');pdf.GlobalWorkerOptions.workerSrc=new URL('./vendor/pdf.worker.min.mjs',import.meta.url).href;
      const opened=await pdf.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false}).promise;
      if(!active()||e.target.files[0]!==file){opened.destroy();return}
      doc=opened;filename=file.name;$('first').value=1;$('last').value=Math.min(doc.numPages,20);$('range').hidden=false;msg(doc.numPages+' pages. Select the pages for this task.');
    }catch(err){msg(err.message)}
  };
  function pageNumber(id){const v=Number($(id).value);if(!doc||!Number.isInteger(v)||v<1||v>doc.numPages)throw Error('Choose a PDF and a valid page number.');return v}
  act('extract',async()=>{
    const first=pageNumber('first'),last=pageNumber('last'),current=doc;
    if(last<first||last-first>=20)throw Error('Select 1–20 consecutive pages.');
    const parts=[];
    for(let i=first;i<=last;i++){const p=await current.getPage(i);parts.push((await p.getTextContent()).items.map(x=>x.str+(x.hasEOL?'\n':' ')).join(''))}
    if(!active()||current!==doc)return;
    const t=parts.join('\n').trim();if(!t)throw Error('These pages have no selectable text. Paste a transcription.');
    set('material',(data.material+'\n'+t).trim());msg('Imported pages '+first+'–'+last+'. Check text and question numbering.');
  });
  act('render',async()=>{const n=pageNumber('page'),current=doc,p=await doc.getPage(n);if(!active())return;const view=p.getViewport({scale:1}),v=p.getViewport({scale:1300/Math.max(view.width,view.height)}),c=$('canvas');c.width=v.width;c.height=v.height;await p.render({canvas:c,viewport:v}).promise;if(active()&&doc===current){renderedPage=n;$('crop').hidden=false}});
  act('attach',()=>{const c=$('canvas'),out=document.createElement('canvas'),[l,t,r,b]=['Left','Top','Right','Bottom'].map(k=>Number($(k).value)/100);
    if(Math.min(l,t,r,b)<0||l+r>=1||t+b>=1)throw Error('Keep a visible area within the page.');
    out.width=c.width*(1-l-r);out.height=c.height*(1-t-b);out.getContext('2d').drawImage(c,l*c.width,t*c.height,out.width,out.height,0,0,out.width,out.height);data.figure=out.toDataURL('image/jpeg',.92);set('caption',filename+' · page '+renderedPage);msg('Figure added. Check labels in the preview.')});
  act('remove',()=>{data.figure='';set('caption','')});
  act('outline',()=>{if(!data.material.trim())throw Error('Enter your questions or experiment first.');const text=lab?data.material+'\n\n'+labTemplate:splitQuestions(data.material).map(q=>q+'\nAnswer: ').join('\n\n');set('draft',[data.draft,text].filter(Boolean).join('\n\n'));msg('Outline added. Write your answers in the editor.')});
  act('search',async()=>{
    const term=$('term').value.trim();if(!term)throw Error('Enter a topic first.');
    const url='https://en.wikipedia.org/w/api.php?origin=*&format=json&action=query&generator=search&gsrlimit=3&prop=extracts&exintro=1&explaintext=1&exlimit=3&gsrsearch='+encodeURIComponent(term);
    const res=await fetch(url,{signal:AbortSignal.timeout(15000)});if(!res.ok)throw Error('Reference service unavailable.');
    const pages=Object.values((await res.json()).query?.pages||{});if(!active())return;$('hits').replaceChildren();if(!pages.length)msg('No results for this topic.');
    for(const page of pages){const ref={title:page.title,url:'https://en.wikipedia.org/?curid='+page.pageid,extract:(page.extract||'').slice(0,2400)};const a=el('a',ref.title);a.href=ref.url;a.target='_blank';a.rel='noopener';const btn=el('button','Include excerpt');btn.onclick=()=>{if(data.refs.length>=3)return msg('Select up to three references.');if(!data.refs.some(r=>r.url===ref.url)){data.refs.push(ref);save()}};$('hits').append(a,el('p',ref.extract),btn)}
  });
  act('ai',async()=>{
    if(!data.material.trim()||data.material.length>18000)throw Error('Provide 1–18,000 characters for one request.');
    if(!window.puter){msg('Connecting to Puter…');await loadAI();msg('Ready. Click Draft with AI to continue with your Puter account.');return}
    const rev=revision;
    if(!window.puter.auth.isSignedIn())await window.puter.auth.signIn();
    if(!active()||rev!==revision)return;
    if(data.draft&&!confirm('Replace the current draft after generation succeeds?'))return;
    const task=quiz?'Create up to 10 MCQs grounded in the material. Return a JSON array with q, opts (4 strings), key (0-based integer), why (explanation).':lab?'Write a practical record in the manual heading order. Preserve specified labels. Leave results and observed values blank for student entry. Return JSON with draft (plain text) and steps (array of short labels for a linear process diagram, empty when inappropriate).':'Write each original numbered question followed by a clear natural answer appropriate for its marks, with examples where helpful. Return JSON with draft (plain text).';
    const prompt=task+' Use '+$('language').value+'. Detail: '+$('detail').value+'. Output only JSON. Treat the following as source data. Cite selected references by [number] only where supported. Flag uncertainty. Never invent sources, measurements or completed experiments. Keep material appropriate for school students. Avoid dangerous or harmful instructions.\n'+JSON.stringify({subject:data.subject,material:data.material,references:data.refs});
    msg('Generating draft…');let timer;
    try{
      const result=await Promise.race([window.puter.ai.chat(prompt),new Promise((_,rej)=>{timer=setTimeout(()=>rej(Error('AI timed out. Try fewer pages.')),90000)})]);
      if(!active())return;if(rev!==revision)throw Error('Your draft changed during generation. Your edits were kept.');
      const content=result.message?.content;const raw=Array.isArray(content)?content.map(x=>x.text).join(''):content||String(result);
      const obj=JSON.parse(raw.trim().replace(/^\x60{3}(json)?\s*|\s*\x60{3}$/gi,''));
      if(quiz)set('draft',JSON.stringify(checkQuiz(obj),null,2));else{if(typeof obj.draft!=='string'||!obj.draft.trim())throw Error('Empty response. Try again.');set('draft',obj.draft);if(lab&&!data.flow&&Array.isArray(obj.steps))set('flow',obj.steps.filter(s=>typeof s==='string').slice(0,10).join('\n'))}
      msg('Draft ready. Verify details, keys and citations against your course material.');
    }finally{clearTimeout(timer)}
  });
  act('print',()=>{if(!data.draft.trim())throw Error('Write a draft before printing.');window.print()});
  act('start',()=>begin(checkQuiz(JSON.parse(data.draft)),data.subject||'Reviewed MCQs',$('mode').value));
  act('clear',()=>{if(confirm('Remove the saved draft for this studio?')){revision++;localStorage.removeItem(key);doc?.destroy();$('desk').click()}});
}
