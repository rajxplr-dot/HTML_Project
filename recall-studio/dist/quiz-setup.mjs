import {readMaterial,extensions} from './materials.mjs';
import {generateQuestions} from './quiz-generation.mjs';
import {loadAI} from './studio.mjs';
import {buildQuiz} from './engine.mjs';
function timeout(promise,ms){
  let timer;
  return Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Request timed out. Check your connection and try again.')),ms)})]).finally(()=>clearTimeout(timer));
}
export function setupQuiz(root,active,begin,openDraft){
  root.innerHTML=`<article class="quizsetup narrow"><div class="label">Quiz Studio</div><h2>Build your quiz</h2>
    <fieldset><legend>Study material</legend>
    <label class="droparea" id="drop" for="files"><strong>Add files or drop them here</strong><span>Notes, screenshots, spreadsheets and question papers</span><input id="files" type="file" multiple></label>
    <small>PDF, images, Excel, Word, PowerPoint, OpenDocument, CSV and text · 15 MB per file</small>
    <ul id="filelist"></ul><button type="button" class="secondary" id="sample">Try the USS 101 sample paper</button>
    <details><summary>Paste text instead or add extra notes</summary><textarea rows="4" id="pasted" aria-label="Pasted study material"></textarea></details></fieldset>
    <fieldset><legend>Question source</legend><label><input type="radio" name="source" value="ai" checked> Generate MCQs with AI</label><label><input type="radio" name="source" value="paper"> Use questions from my paper</label><small id="privacy"></small></fieldset>
    <fieldset><legend>Quiz settings</legend><label for="count">Question count <output id="total">10</output></label>
    <input type="range" id="count" min="10" max="50" step="10" value="10"><div class="ticks" aria-hidden="true"><span>10</span><span>20</span><span>30</span><span>40</span><span>50</span></div>
    <div class="pair"><label>Mode<select id="qmode"><option>Practice</option><option>Exam</option></select></label><label>Screenshot text<select id="lang"><option value="eng">English</option><option value="eng+hin">Hindi + English</option></select></label></div>
    <small>Practice explains each answer. Exam shows solutions at the end.</small></fieldset>
    <p id="qstatus" role="status"></p><button id="make">Generate 10 MCQs</button><button id="draft" class="secondary">Open quiz draft</button></article>`;
  const get=id=>root.querySelector('#'+id),form=root.querySelector('article'),input=get('files'),fileList=get('filelist');
  const files=[],cache=new WeakMap();
  let sample=false,busy=false,aiReady=Boolean(window.puter);
  const source=()=>form.querySelector('[name=source]:checked').value;
  const status=t=>{if(active())get('qstatus').textContent=t};
  function sync(){
    const count=get('count').value,ai=source()==='ai';
    get('total').textContent=count;
    get('make').textContent=(ai?'Generate ':'Prepare ')+count+' MCQs';
    get('privacy').textContent=ai?'Extracted text goes to Puter when you generate. Your Puter sign-in and account allowance apply.':'Reads keyed questions and supported definitions on this device.';
    if(ai&&!aiReady)loadAI().then(()=>aiReady=true).catch(()=>{});
  }
  function list(){
    fileList.replaceChildren();
    const rows=files.map(f=>f.name);if(sample)rows.push('USS 101 · Sample PDF');
    rows.forEach((name,i)=>{
      const li=document.createElement('li'),remove=document.createElement('button');
      li.append(document.createTextNode(name+' '));remove.textContent='Remove';remove.className='secondary';remove.setAttribute('aria-label','Remove '+name);
      remove.onclick=()=>{if(busy)return;if(i===files.length)sample=false;else files.splice(i,1);list()};li.append(remove);fileList.append(li);
    });
  }
  function add(items){
    if(busy)return;
    for(const f of items)if(!files.some(x=>x.name===f.name&&x.size===f.size&&x.lastModified===f.lastModified))files.push(f);
    list();status('');
  }
  input.accept=extensions.map(e=>'.'+e).join(',');input.onchange=()=>{add(input.files);input.value=''};
  get('drop').ondragover=e=>e.preventDefault();get('drop').ondrop=e=>{e.preventDefault();add(e.dataTransfer.files)};
  get('sample').onclick=()=>{sample=true;form.querySelector('[value=paper]').checked=true;list();sync()};
  get('count').oninput=sync;form.querySelectorAll('[name=source]').forEach(r=>r.onchange=sync);
  get('draft').onclick=openDraft;sync();
  function ready(items,title,mode,count,ai,skipped){
    root.innerHTML='<article class="narrow quizsetup"><div class="label">Quiz Studio</div><h2>Your quiz is ready</h2><p id="summary"></p><label for="section">Section</label><select id="section"></select><p id="available" role="status"></p><button id="start"></button><button id="change" class="secondary">New quiz</button></article>';
    const select=get('section');select.add(new Option('All sections',''));
    for(const s of new Set(items.map(q=>q.section).filter(Boolean)))select.add(new Option(s,s));
    get('summary').textContent=(ai?'Generated ':'Found ')+items.length+' questions from '+title+'.'+(skipped?' '+skipped+' unkeyed questions skipped.':'');
    let chosen;
    function update(){
      const pool=items.filter(q=>!select.value||q.section===select.value);chosen=pool.slice(0,count);
      get('available').textContent=chosen.length<count?'Requested '+count+' · '+pool.length+' available here.':'';
      get('start').textContent='Start '+chosen.length+'-question '+mode.toLowerCase();
    }
    select.onchange=update;update();get('start').onclick=()=>begin(chosen,title,mode);get('change').onclick=()=>setupQuiz(root,active,begin,openDraft);
  }
  get('make').onclick=async()=>{
    if(busy)return;
    const ai=source()==='ai',count=Number(get('count').value),mode=get('qmode').value,lang=get('lang').value,paste=get('pasted').value.trim();
    if(!files.length&&!sample&&!paste)return status('Add a file, select the sample, or paste notes first.');
    for(const f of files){
      if(!extensions.includes(f.name.split('.').pop().toLowerCase()))return status(f.name+' · Unsupported file. Export it as PDF, PNG, XLSX or text.');
      if(f.size>15*1024**2)return status(f.name+' · Choose a file under 15 MB.');
    }
    busy=true;const controls=[...form.querySelectorAll('button,input,textarea,select')];controls.forEach(b=>b.disabled=true);
    try{
      if(ai){
        if(!aiReady&&!window.puter){await loadAI();aiReady=true;if(!window.puter.auth.isSignedIn()){status('AI connected. Click Generate to sign in to Puter.');return}}
        if(!window.puter.auth.isSignedIn())await window.puter.auth.signIn();
        if(!active())return;
      }
      const sources=[];const localFiles=[...files];
      if(sample){const res=await fetch('./Quiz-Set-1.pdf');if(!res.ok)throw Error('Sample PDF unavailable.');localFiles.push(new File([await res.blob()],'USS 101.pdf'))}
      for(const [i,file] of localFiles.entries()){
        if(!active())return;
        const report=t=>status((i+1)+' / '+localFiles.length+' · '+file.name+' · '+t);report('Reading…');
        try{
          let entry=cache.get(file);
          if(entry?.lang!==lang){entry={lang,text:await readMaterial(file,report,lang)};cache.set(file,entry)}
          sources.push({name:file.name,text:entry.text});
        }catch(e){throw Error(file.name+' · '+e.message)}
      }
      if(paste)sources.push({name:'Pasted notes',text:paste});
      if(!active())return;
      let items,skipped=0;
      if(ai){
        const ask=async prompt=>{
          const result=await timeout(window.puter.ai.chat(prompt),120000);
          const body=result?.message?.content;
          return Array.isArray(body)?body.map(x=>x.text||'').join(''):String(body||'');
        };
        items=await generateQuestions(sources,count,ask,status,active);
      }else{
        const res=await fetch('./bank.json');const bank=await res.json();items=[];
        for(const s of sources){try{const parsed=buildQuiz(s.text,bank);items.push(...parsed.questions);skipped+=parsed.skipped}catch(e){throw Error(s.name+' · '+e.message+' You can also choose AI generation.')}}
      }
      if(active())ready(items,sources.map(s=>s.name).join(', '),mode,count,ai,skipped);
    }catch(err){status(err?.message||'Generation stopped. Check sign-in or account allowance, then retry.')}
    finally{busy=false;controls.forEach(b=>b.disabled=false)}
  };
}
