import {buildQuiz} from './engine.mjs';
import {readPDF} from './pdf.mjs';
const $=id=>document.getElementById(id),root=$('app');
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const read=(k,d)=>JSON.parse(localStorage.getItem(k)||JSON.stringify(d));
let profile=sessionStorage.getItem('recall.user'),round,version=0;
const history=()=>read('recall.history.'+profile,[]);
function button(id,fn){$(id).onclick=fn}
async function digest(str){const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(str));return Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('')}
function register(login=false){
  $('nav').textContent='Student workspace';
  root.innerHTML='<div class="split"><section class="hero"><div><p class="label">PDF practice</p><h1>Your notes.<br>Your next quiz.</h1><p>Practise one question at a time or save your answers for exam review.</p></div><div class="cards" aria-hidden="true"></div></section><article><h2>'+ (login?'Welcome back':'Create your profile')+'</h2><p>Your profile and scores stay in this browser. Use the same email and phone to return.</p><form><label for="email">Email address</label><input id="email" type="email" autocomplete="email" placeholder="student@example.com" required maxlength="254"><label for="phone">Phone number</label><input id="phone" type="tel" autocomplete="tel" placeholder="10–15 digits" required><p class="error" role="alert" id="error"></p><button id="submit">'+(login?'Open workspace':'Register')+'</button></form><button class="secondary" id="switch">'+(login?'Create a profile':'Already registered? Sign in')+'</button></article></div>';
  button('switch',()=>register(!login));
  root.querySelector('form').onsubmit=async e=>{
    e.preventDefault();const phone=$('phone').value.replace(/[\s()+-]/g,'');
    if(!/^\d{10,15}$/.test(phone)){$('error').textContent='Enter a phone number with 10–15 digits.';return}
    $('submit').disabled=true;
    try{
      const id=await digest($('email').value.trim().toLowerCase()), record=read('recall.profile.'+id,null);
      const salt=record?.salt||crypto.randomUUID(), proof=await digest(salt+phone);
      if(login&&(!record||record.proof!==proof))throw Error('These details do not match a profile in this browser.');
      if(!login&&record)throw Error('This email already has a profile on this browser. Choose Sign in.');
      if(!login)localStorage.setItem('recall.profile.'+id,JSON.stringify({salt,proof}));
      sessionStorage.setItem('recall.user',id);profile=id;home();
    }catch(err){$('error').textContent=err.message;if($('submit'))$('submit').disabled=false}
  };
}
function home(){
  version++;round=null;$('nav').innerHTML='<button id="logout" class="secondary">Sign out</button>';button('logout',()=>{version++;sessionStorage.removeItem('recall.user');profile=null;register(true)});
  const past=history();
  root.innerHTML='<div class="split"><section class="hero"><div><p class="label">Practice workspace</p><h1>Take a quiz</h1><p>Choose a PDF of your notes or question paper.</p><button id="take" class="secondary">Choose a PDF</button></div><div class="cards" aria-hidden="true"></div></section><article><div class="label">Your progress</div><h2>Practice history</h2>'+ (past.length?past.slice().reverse().map(h=>'<div class="history"><b>'+escape(h.title)+'</b><br>'+escape(h.mode)+' · '+escape(h.score)+'/'+escape(h.total)+' correct<br><small>'+escape(new Date(h.time).toLocaleString())+'</small></div>').join(''):'<p>Your completed quizzes and scores will appear here.</p>')+'</article></div>';
  button('take',upload);
}
function upload(){
  const ticket=++version;
  root.innerHTML='<article class="narrow"><div class="label">New quiz</div><h2>Choose your material</h2><p>Upload a selectable-text PDF with definitions or numbered MCQs and an answer key. Your PDF is processed on this device.</p><label for="file">Study PDF</label><input type="file" id="file" accept="application/pdf,.pdf"><small>Up to 15 MB and 200 pages</small><label for="mode">Quiz mode</label><select id="mode"><option>Practice</option><option>Exam</option></select><small>Practice gives instant feedback. Exam reveals solutions after submission.</small><p id="status" role="status"></p><button id="generate">Generate quiz</button><button id="sample" class="secondary">Use USS 101 sample PDF</button><button id="home" class="secondary">Home</button></article>';
  button('home',home);
  async function load(sample){
    const file=$('file').files[0];if(!sample&&!file){$('status').textContent='Choose a PDF first.';return}
    const mode=$('mode').value;
    try{
      $('generate').disabled=$('sample').disabled=true;
      if(!sample&&file.size>15*1024*1024)throw Error('Choose a file under 15 MB.');
      const bytes=new Uint8Array(sample?await (await fetch('./Quiz-Set-1.pdf')).arrayBuffer():await file.arrayBuffer());
      const text=await readPDF(bytes,(n,total)=>{if(ticket===version)$('status').textContent='Reading page '+n+' of '+total+'…'});
      const bank=await (await fetch('./bank.json')).json();
      if(ticket!==version)return;
      const {questions,skipped}=buildQuiz(text,bank);
      round={items:questions,answers:[],index:0,title:sample?'USS 101 · Quiz Set 1':file.name,mode};
      root.innerHTML='<article class="narrow"><div class="label">'+escape(mode)+' mode</div><h2>Your quiz is ready</h2><p>'+questions.length+' questions from '+escape(round.title)+'.</p>'+(skipped?'<p>'+skipped+' questions skipped because their answers could not be verified.</p>':'')+'<button id="begin">Start quiz</button><button id="back" class="secondary">Change PDF</button></article>';button('begin',question);button('back',upload);
    }catch(err){if(ticket===version){$('status').textContent=err.message;$('generate').disabled=$('sample').disabled=false}}
  }
  button('generate',()=>load(false));button('sample',()=>load(true));
}
function question(){
  const {items,index,answers,mode}=round,q=items[index],picked=answers[index],done=picked!==undefined,practice=mode==='Practice';
  root.innerHTML='<article class="narrow"><div class="row"><span class="label">'+mode+' mode</span><span>'+ (index+1)+' / '+items.length+'</span></div><progress max="'+items.length+'" value="'+answers.length+'"></progress><h2>'+escape(q.q)+'</h2><div id="options"></div><div aria-live="polite" id="feedback"></div><button id="next" '+(done?'':'disabled')+'>'+(index+1===items.length?'Finish quiz':'Next question')+'</button></article>';
  q.opts.forEach((s,i)=>{const b=document.createElement('button');b.className='opt';b.textContent='ABCD'[i]+'.  '+s;b.disabled=done;
    if(done&&practice&&i===q.key)b.classList.add('good');
    if(done&&i===picked){if(practice&&picked!==q.key)b.classList.add('bad');b.textContent+='  · Your answer'}
    b.onclick=()=>{answers[index]=i;question()};$('options').append(b)});
  if(done&&practice)$('feedback').innerHTML='<div class="feedback"><b>'+(picked===q.key?'Correct':'Correct answer: '+escape(q.opts[q.key]))+'</b><br>'+escape(q.why)+'</div>';
  button('next',()=>{if(!done)return;if(index+1===items.length)finish();else{round.index++;question()}});
}
function finish(){
  const {items,answers,title,mode}=round,wrong=items.map((q,i)=>({q,i})).filter(({q,i})=>q.key!==answers[i]);
  const score=items.length-wrong.length,entry={title,mode,score,total:items.length,time:Date.now()};
  localStorage.setItem('recall.history.'+profile,JSON.stringify([...history(),entry].slice(-100)));
  root.innerHTML='<article class="narrow"><div class="label">Quiz results</div><h1>'+score+' / '+items.length+'</h1><p>'+Math.round(score*100/items.length)+'% accuracy · '+escape(title)+'</p><button id="home">Back to home</button>'+(wrong.length?'<button class="secondary" id="retry">Retry missed questions</button><h2 class="space">Review your answers</h2>'+wrong.map(({q,i})=>'<div class="history"><b>'+escape(q.q)+'</b><p>Your answer · '+escape(q.opts[answers[i]])+'<br>Correct answer · '+escape(q.opts[q.key])+'</p><p>'+escape(q.why)+'</p></div>').join(''):'<p class="space">Every answer was correct.</p>')+'</article>';
  button('home',home);if(wrong.length)button('retry',()=>{round={items:wrong.map(o=>o.q),index:0,answers:[],mode:'Practice',title:title+' (review)'};question()});
}
if(profile&&read('recall.profile.'+profile,null))home();else register();
