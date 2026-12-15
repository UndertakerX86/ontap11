"use strict";
/* ===== Mô-đun 6: Trò chơi ===== */
const REVIEW_BATCH = 7;
let G=null,timer=null;
const GAME_RESUME_KEY='qz.game.resume.v1',GAME_RESUME_CLOCK='qz.game.resume.clock';
let resumeWrite=Promise.resolve();
function renderResumeCard(snapshot){
 const card=$('#resumeCard');if(!card)return;
 const g=snapshot&&snapshot.state;
 if(!g||!Array.isArray(g.qs)||!g.qs.length){card.hidden=true;return}
 const shown=g.curRetry?Math.min(g.i+1,g.qs.length):Math.min(g.i+1,g.qs.length);
 $('#resumeInfo').textContent=`${g.name||'Người chơi'} · ${g.deckName||'Bộ đề'} · Câu ${shown}/${g.qs.length} · ${g.score||0} điểm`;
 card.hidden=false;
}
function resumeStepKey(g){return `${g.sessionId||''}:${g.i}:${g.curRetry?g.curRetry.id:'-'}`}
function saveGameProgress(){
 if(!G||G.finished||$('#game').hidden||!$('#gacha').hidden)return resumeWrite;
 const savedAt=Date.now(),stepKey=resumeStepKey(G),remainingMs=G.lock?0:Math.max(0,G.dl-Date.now());
 const state=JSON.parse(JSON.stringify(G,(k,v)=>k==='adv'?undefined:v));
 const snapshot={version:1,savedAt,stepKey,remainingMs,locked:!!G.lock,state};
 Store.set(GAME_RESUME_CLOCK,{savedAt,stepKey,remainingMs});
 resumeWrite=resumeWrite.catch(()=>{}).then(()=>BigStore.set(GAME_RESUME_KEY,snapshot)).then(ok=>{if(ok!==false)renderResumeCard(snapshot);return ok});
 return resumeWrite;
}
function clearGameProgress(){
 Store.set(GAME_RESUME_CLOCK,null);renderResumeCard(null);
 resumeWrite=resumeWrite.catch(()=>{}).then(()=>BigStore.set(GAME_RESUME_KEY,null));
 return resumeWrite;
}
async function loadResumeCard(){renderResumeCard(await BigStore.get(GAME_RESUME_KEY,null));}
async function guardedStart(){const n=$('#name').value.trim();if(!n){uiAlert('Thiếu tên người chơi','Hãy nhập tên hoặc biệt danh trước khi bắt đầu.');$('#name').focus();return}
 if(Acct.s?.sid&&!(await withLoading([$('#bAgain'),$('#bStart')].find(b=>b?.offsetParent),acctUseToken)))return;Store.set('qz.name',n);start(true)}
// Ván mới trừ 1 token trên máy chủ và nhận vé (gắn vào G, lưu cùng ván dở); hết token thì mở màn nạp
var gameTicket=null; // var: playEvent ở trên đọc được, không vướng TDZ
async function acctUseToken(){
 if(!(await acctPing()))return false;
 try{const d=await Acct.call('acct_play',{session_id:Acct.s.sid});gameTicket=d.ticket;Acct.save({...Acct.s,tokens:d.tokens});renderAcct();return true}
 catch(e){if(e.code==='no_tokens'){Acct.save({...Acct.s,tokens:0});renderAcct();showBuy(e.message)}else uiAlert('Chưa bắt đầu được',e instanceof TypeError?'Mất kết nối mạng, hãy thử lại.':e.message);return false}
}
$('#bStart').onclick=()=>{
  const n=$('#name').value.trim();
  if(!n){
    uiAlert('Thiếu tên người chơi', 'Hãy nhập tên hoặc biệt danh ở trang chủ trước khi bắt đầu nhé!', () => {
      show('home');
      $('#name').focus();
    });
    return;
  }
  Store.set('qz.name',n);
  guardedStart();
};
$('#bAgain').onclick=()=>guardedStart();
$('#bResume').onclick=resumeSavedGame;
$('#bDiscardResume').onclick=()=>uiConfirm('Bỏ tiến trình đang lưu?','Ván chơi này sẽ bị xóa khỏi thiết bị.',clearGameProgress);

function start(deviceChecked=false){
 if(!deviceChecked){guardedStart();return}
 clearGameProgress();
 const so=$('#shO').checked;
 let qs=deck.qs.filter(q=>q.q&&(q.type==='tf'?q.subs&&q.subs.length>1:q.opts.length>1)).map((q,idx)=>{
  if(q.type==='tf')return{id:idx,type:'tf',q:physicsDisplayText(q.q),subs:q.subs.map(x=>({t:physicsDisplayText(x.t),ok:x.ans===true})),exp:physicsDisplayText(q.exp),img:q.img,prac:q.practice||q.subs.some(x=>x.ans==null)};
  let o=q.opts.map((t,j)=>({t:physicsDisplayText(t),ok:j===q.ans}));
  if(so)o=shuf(o);
  return{id:idx,q:physicsDisplayText(q.q),o,exp:physicsDisplayText(q.exp),ctx:physicsDisplayText(q.ctx||''),img:q.img,prac:q.practice||q.ans<0};
 });
 if($('#shQ').checked){const un=[];qs.forEach(q=>{const u=un[un.length-1];if(q.ctx&&u&&u[0].ctx===q.ctx)u.push(q);else un.push([q])});qs=shuf(un).flat()}
 const playerName = $('#name').value.trim();
 const sessionId = Tracker.startSession(playerName, deck.name, qs.length);

 G={
  ticket:gameTicket,qs,i:0,score:0,ok:0,sc:0,n:0,
  mult:1,shield:0,bonusT:0,pulls:0,
  sec:+$('#sec').value,secTf:+$('#secTf').value,t0:Date.now(),name:playerName,
  sessionId, finished:false, deckName:deck.name,
  wrongBatch:[], retryQueue:[], curRetry:null, retryDone:0, retryTotal:0
 };
 $('#who').textContent='🎮 '+G.name;
 syncBgmBtn();
 show('game');
 BGM.start();
 ask();
}

async function resumeSavedGame(){
 const snapshot=await BigStore.get(GAME_RESUME_KEY,null),s=snapshot&&snapshot.state;
 if(!s||!Array.isArray(s.qs)||!s.qs.length){renderResumeCard(null);return}
 if(Acct.s?.sid&&!(await withLoading($('#bResume'),acctPing)))return;
 const clock=Store.get(GAME_RESUME_CLOCK,null);
 const savedClock=clock&&clock.stepKey===snapshot.stepKey&&clock.savedAt>=snapshot.savedAt;
 const remainingMs=Math.max(0,Number(savedClock?clock.remainingMs:snapshot.remainingMs)||0);
 G={...s,finished:false,busy:false,adv:null};gameTicket=G.ticket||null;
 G.sessionId=Tracker.startSession(G.name,G.deckName,G.qs.length);
 Tracker.updateSession(G.sessionId,{answered:G.n,correct:G.ok,score:G.score,startedAt:G.t0});
 G.dl=Date.now()+remainingMs;
 $('#who').textContent='🎮 '+G.name;
 syncBgmBtn();show('game');BGM.start();
 if(snapshot.locked||G.lock){G.lock=true;hud();next()}else ask(true);
}

function hud(){
 const to=G.score,from=G.shown||0,t0=performance.now(),el=$('#hScore');G.shown=to;
 const step=t=>{const k=RM?1:Math.min(1,(t-t0)/600);el.textContent='🏆 '+Math.round(from+(to-from)*k);if(k<1)requestAnimationFrame(step)};requestAnimationFrame(step);
 $('#hOk').textContent='✔ '+G.ok+'/'+G.sc;
 if(G.curRetry){
  $('#hRetry').hidden=false;
  $('#hRetry').textContent=`🔁 Ôn lại câu sai (còn ${G.retryQueue.length+1} câu)`;
  $('#qpill').textContent=`🔁 Ôn tập câu sai`;
 }else{
  $('#hRetry').hidden=true;
  $('#qpill').textContent=`${Math.min(G.i+1,G.qs.length)} / ${G.qs.length}`;
 }
 $('#hBuff').innerHTML=(G.mult>1?`<span class="chip">✖️${G.mult}</span>`:'')+(G.shield?'<span class="chip">🛡️</span>':'')+(G.bonusT?`<span class="chip">⏳+${G.bonusT}s</span>`:'');
}

/* ===== Bố cục đọc thông tin: thông tin bên trái, câu hỏi bên phải ===== */
function applyReading(q){
 const ctx=q.type==='tf'?(q.q||''):(q.ctx||'');
 const show=!!(ctx||q.img),st=$('#stage');
 st.classList.remove('read-open');
 $('#readpane').hidden=!show;
 $('#rlabel').textContent=q.type==='tf'?'📖 Đề bài':ctx?'📖 Thông tin cần đọc':'🖼 Hình minh hoạ';
 $('#gctx').innerHTML=(ctx?'<div>'+physicsHtml(ctx)+'</div>':'')+(q.img?'<img alt="Hình minh hoạ" src="'+esc(q.img)+'" style="max-width:100%;margin-top:8px;border-radius:8px;background:#fff;display:block">':'');
 const split=show&&q.type!=='tf'&&!!ctx&&$('#spRead').checked;
 st.classList.toggle('reading',show);
 st.classList.toggle('split',split);
 $('#gsplit').hidden=!(show&&q.type!=='tf'&&!!ctx);
 $('#gsplit').textContent=split?'🖥 Chia đôi: Bật':'🖥 Chia đôi: Tắt';
 const phone=matchMedia('(max-width:640px)').matches;
 $('#rfold').hidden=!show;
 $('#rfold').textContent=phone?'Mở rộng':(st.classList.contains('fold')?'Mở rộng':'Thu gọn');
}
$('#spRead').checked=Store.get('qz.split',true)!==false;
$('#spRead').onchange=()=>{
 Store.set('qz.split',$('#spRead').checked);
 const q=(G&&!$('#game').hidden)?(G.curRetry||G.qs[G.i]):null;
 if(q)applyReading(q);
};
$('#gsplit').onclick=()=>{
 $('#spRead').checked=!$('#spRead').checked;
 Store.set('qz.split',$('#spRead').checked);
 const q=G?(G.curRetry||G.qs[G.i]):null;
 if(q)applyReading(q);
};
$('#rfold').onclick=()=>{
 const st=$('#stage'),phone=matchMedia('(max-width:640px)').matches;

 if(phone)return;

 st.classList.toggle('fold');
 $('#rfold').textContent=st.classList.contains('fold')?'Mở rộng':'Thu gọn';
};
$('#readpane .rhead').onclick=e=>{if(!e.target.closest('#rfold'))$('#rfold').click()};
addEventListener('keydown',e=>{
 if(e.key!=='Escape'||!$('#stage').classList.contains('read-open'))return;
 $('#stage').classList.remove('read-open');
 $('#rfold').textContent='Mở rộng';
});

function ask(resume=false){
 const q = G.curRetry ? G.curRetry : G.qs[G.i];
 if(!resume){G.sel=-1;G.tsel=[];G.lock=false;G.busy=false;G.ctxT=(q.ctx&&!G.curRetry&&(G.i===0||G.qs[G.i-1].ctx!==q.ctx)?10:0);G.total=(q.type==='tf'?(G.secTf||G.sec*2):G.sec)+G.ctxT+G.bonusT;G.bonusT=0;G.dl=Date.now()+G.total*1000}
 else{G.lock=false;G.busy=false;G.tsel=Array.isArray(G.tsel)?G.tsel:[]}
 $('#stage').classList.remove('out');
 applyReading(q);
 $('#gconf').hidden=q.type!=='tf';$('#gopts').classList.toggle('tf',q.type==='tf');
 $('#gq').innerHTML=physicsHtml(q.type==='tf'?'Bấm chọn các ý ĐÚNG rồi bấm Xác nhận (ý không chọn = Sai)':q.q);
 $('#gopts').innerHTML=(q.type==='tf'?q.subs.map((x,j)=>({t:'abcd'[j]+') '+x.t})):q.o).map((o,j)=>`<button class="tile" data-j="${j}" style="--d:${j}"><span class="n">${j+1}</span><span>${physicsHtml(o.t)}</span></button>`).join('');
 if(resume&&q.type==='tf')$$('#gopts .tile').forEach((b,j)=>{if(G.tsel[j]){b.classList.add('sel');b.querySelector('.n').textContent='✓'}});
 $('#gfb').hidden=true;$('#gnext').hidden=true;hud();
 clearInterval(timer);timer=setInterval(tick,200);tick();saveGameProgress();
}

function tick(){
 const left=Math.max(0,(G.dl-Date.now())/1000);
 $('#tbar').style.width=(left/G.total*100)+'%';
 $('#tbar').style.background=left<5?'#ff5a5f':'#35d49a';
 $('#ttxt').textContent='⏱ '+Math.ceil(left);
 if(left<=0)judge(true);
}

function pick(j){if(G.lock)return;G.sel=j;judge(false)}
$('#gopts').addEventListener('click',e=>{const b=e.target.closest('.tile');if(!b)return;const q=G.curRetry||G.qs[G.i];if(q.type==='tf'){if(G.lock)return;const j=+b.dataset.j;G.tsel[j]=!G.tsel[j];b.classList.toggle('sel',!!G.tsel[j]);b.querySelector('.n').textContent=G.tsel[j]?'✓':j+1;saveGameProgress();return}pick(+b.dataset.j)});
$('#gconf').onclick=()=>{if(!G.lock)judge(false)};
addEventListener('keydown',e=>{
 if($('#game').hidden||!$('#gacha').hidden||!$('#modalOv').hidden||e.target.matches('input,textarea'))return;
 const q=G.curRetry||G.qs[G.i];
 if(e.key==='Enter'){e.preventDefault();if(!$('#gconf').hidden&&!G.lock)$('#gconf').click();else if(!$('#gnext').hidden)$('#gnext').click()}
 else if(/^[1-6]$/.test(e.key)&&+e.key<=(q.o||q.subs).length){if(q.type==='tf'){const b=$$('#gopts .tile')[+e.key-1];if(b)b.click()}else pick(+e.key-1)}
});

$('#gexit').onclick=async e=>{
 const b=e.currentTarget;
 if(b.dataset.arm){
  await saveGameProgress();
  clearInterval(timer);clearTimeout(G.adv);clearInterval(G.advTick);BGM.stop();
  G.busy=true;G.lock=true;G.finished=true;
  Tracker.endSession(G.sessionId, 'incomplete');
  b.dataset.arm='';b.textContent='✕ Thoát';
  renderSaved();renderPubDecks();show('home');
 }else{
  b.dataset.arm='1';b.textContent='Bấm lại để lưu & thoát';
  setTimeout(()=>{if(b){b.dataset.arm='';b.textContent='✕ Thoát'}},3000);
 }
};

// Thưởng trả lời nhanh (tối đa +50) tính theo SỐ GIÂY THẬT đã dùng, không theo % thời gian đã chọn —
// chọn nhiều giây hơn không được thêm điểm. Mốc: 15 giây (trắc nghiệm), 40 giây (Đúng/Sai), +10 giây nếu có đoạn đọc.
function speedBonus(q,left){const ref=(q.type==='tf'?40:15)+(G.ctxT||0),used=Math.max(0,G.total-left);return Math.round(50*Math.max(0,1-used/ref))}
function judge(timeout){
 if(G.lock)return;G.lock=true;clearInterval(timer);
 const isRetry = !!G.curRetry;
 const q = isRetry ? G.curRetry : G.qs[G.i];
 if(q.type==='tf')return judgeTF(timeout,q,isRetry);
 const left=Math.max(0,(G.dl-Date.now())/1000),fb=$('#gfb');let html='';

 if(isRetry){
  const good=!timeout&&q.o[G.sel]&&q.o[G.sel].ok;
  if(good){
   G.score+=50;G.retryDone++;
   html='🎯 Chuẩn rồi! Bạn đã nhớ được câu này (+50 điểm ôn tập).';
   beep([660,880]);
  }else{
   const ans=q.o.findIndex(o=>o.ok);
   html=(timeout?'⏰ Hết giờ! ':'❌ Vẫn nhầm rồi! ')+`Đáp án đúng là ô <b>${ans+1}</b>: <b>${physicsHtml(q.o[ans].t)}</b>. Hệ thống sẽ hỏi lại câu này lần nữa nhé!`;
   G.retryQueue.push(q);
   beep([260,200]);
  }
 }else{
  G.n++;
  if(q.prac){html='📝 Câu luyện tập: tài liệu chưa nêu đáp án nên không tính điểm.';beep([500])}
  else{
   G.sc++;
   const good=!timeout&&q.o[G.sel]&&q.o[G.sel].ok;
   if(good){
    const base=100+speedBonus(q,left),pts=base*G.mult;G.score+=pts;G.ok++;
    html=`✅ Chính xác! +${pts} điểm${G.mult>1?` (×${G.mult})`:''}${base>140?' ⚡ Siêu nhanh!':''}`;
    G.mult=1;beep([660,880]);
   }else{
    const ans=q.o.findIndex(o=>o.ok);
    html=(timeout?'⏰ Hết giờ! ':'❌ Chưa đúng. ')+`Đáp án đúng: ô <b>${ans+1}</b> — <b>${physicsHtml(q.o[ans].t)}</b>. `;
    if(G.shield){G.shield=0;html+='🛡️ Khiên đã chặn việc trừ điểm!'}
    else{G.score=Math.max(0,G.score-20);html+='−20 điểm.'}
    if(!G.wrongBatch.some(x=>x.id===q.id)){
     G.wrongBatch.push(q);
     G.retryTotal++;
    }
    html+=' <br><small>📌 Câu này đã được lưu để ôn lại sau vài câu nữa.</small>';
    beep([260,200]);
   }
  }
 }

 Tracker.updateSession(G.sessionId, {
  answered: G.n,
  correct: G.ok,
  score: G.score
 });

 $$('#gopts .tile').forEach((b,j)=>{b.disabled=true;b.classList.remove('sel');const n=b.querySelector('.n');
  if(q.prac)b.classList.toggle('dim',j!==G.sel);
  else if(q.o[j].ok){b.classList.add('ok');n.textContent='✓'}
  else if(j===G.sel){b.classList.add('bad');n.textContent='✗'}
  else b.classList.add('dim')});
 if(q.exp)html+=`<br><small>💡 ${physicsHtml(q.exp)}</small>`;
 fb.innerHTML=html;fb.hidden=false;revealFb(fb);saveGameProgress();
 if(q.exp){$('#gnext').hidden=false;$('#gnext').textContent='Tiếp →'}
 clearTimeout(G.adv);G.adv=setTimeout(next,RM?900:q.exp?3200:1100);hud();
}

function judgeTF(timeout,q,isRetry){
 const left=Math.max(0,(G.dl-Date.now())/1000),fb=$('#gfb'),n=q.subs.length,sel=G.tsel||[];
 const right=q.subs.filter((x,j)=>!!sel[j]===x.ok).length,all=right===n,frac=n===4?[0,.1,.25,.5,1][right]:right/n;
 let html='';
 if(isRetry){
  if(all){G.score+=50;G.retryDone++;html=`🎯 Chuẩn rồi! Cả ${n} ý đều đúng (+50 điểm ôn tập).`;beep([660,880])}
  else{html=(timeout?'⏰ Hết giờ! ':'❌ ')+`Mới đúng ${right}/${n} ý. Hệ thống sẽ hỏi lại câu này nhé!`;G.retryQueue.push(q);beep([260,200])}
 }else{
  G.n++;
  if(q.prac){html='📝 Câu luyện tập: tài liệu chưa nêu đủ đáp án Đúng/Sai nên không tính điểm.';beep([500])}
  else{
   G.sc++;
   if(all){const base=100+speedBonus(q,left),pts=base*G.mult;G.score+=pts;G.ok++;html=`✅ Đúng cả ${n} ý! +${pts} điểm${G.mult>1?` (×${G.mult})`:''}`;G.mult=1;beep([660,880])}
   else{
    const pts=Math.round(120*frac);G.score+=pts;
    html=(timeout?'⏰ Hết giờ! ':'')+`Đúng ${right}/${n} ý → +${pts} điểm.`;
    if(!G.wrongBatch.some(x=>x.id===q.id)){G.wrongBatch.push(q);G.retryTotal++}
    html+=' <br><small>📌 Câu này đã được lưu để ôn lại sau vài câu nữa.</small>';beep([260,200]);
   }
  }
 }
 Tracker.updateSession(G.sessionId,{answered:G.n,correct:G.ok,score:G.score});
 $$('#gopts .tile').forEach((b,j)=>{
  const x=q.subs[j],good=!!sel[j]===x.ok;b.disabled=true;b.classList.remove('sel');b.querySelector('.n').textContent=good?'✓':'✗';
  b.classList.add(q.prac?'dim':good?'ok':'bad');
  // Ghi rõ: người chơi đã chọn gì cho ý này, và đáp án thật của ý này là gì (màu ô = trả lời đúng/sai)
  if(!q.prac){const picked=sel[j]?'Bạn chọn <b>Đúng</b>':'Bạn không chọn (tính là <b>Sai</b>)';
   b.querySelector('span:not(.n)').insertAdjacentHTML('beforeend',`<span class="tf-res">${good?`✅ ${picked} — chính xác, ý này <b>${x.ok?'ĐÚNG':'SAI'}</b>`:`❌ ${picked} — nhưng ý này <b>${x.ok?'ĐÚNG':'SAI'}</b>`}</span>`)}});
 $('#gconf').hidden=true;
 if(q.exp)html+=`<br><small>💡 ${physicsHtml(q.exp)}</small>`;
 fb.innerHTML=html;fb.hidden=false;revealFb(fb);saveGameProgress();
 autoNext(RM?1500:6000);hud();
}

// Câu Đúng/Sai: tự sang câu sau khi hết giờ chờ (mặc định 6 s); nút "Bỏ qua" đếm ngược để sang ngay.
function autoNext(ms){
 clearTimeout(G.adv);clearInterval(G.advTick);
 const b=$('#gnext'),end=Date.now()+ms;b.hidden=false;
 const upd=()=>{b.textContent=`⏭ Bỏ qua (${Math.max(1,Math.ceil((end-Date.now())/1000))}s)`};
 upd();G.advTick=setInterval(upd,250);G.adv=setTimeout(next,ms);
}
function next(){
 if(G.busy||!G.lock)return;G.busy=true;clearTimeout(G.adv);clearInterval(G.advTick);
 $('#stage').classList.add('out');
 setTimeout(()=>{
  if(G.retryQueue.length>0){
   G.curRetry = G.retryQueue.shift();
   if($('#shO').checked&&G.curRetry.o) G.curRetry = {...G.curRetry, o: shuf(G.curRetry.o)};
   ask();
   return;
  }

  if(G.curRetry){
   G.curRetry = null;
   G.i++;
   if(G.i>=G.qs.length){finish();return}
   if(G.n>0 && G.n%5===0 && G.pulls<4){G.pulls++;gacha(ask)}else ask();
   return;
  }

  const reachedBatch = (G.n % REVIEW_BATCH === 0);
  const reachedEnd = (G.i >= G.qs.length - 1);

  if((reachedBatch || reachedEnd) && G.wrongBatch.length > 0){
   G.retryQueue = [...G.wrongBatch];
   G.wrongBatch = [];
   G.curRetry = G.retryQueue.shift();
   if($('#shO').checked&&G.curRetry.o) G.curRetry = {...G.curRetry, o: shuf(G.curRetry.o)};
   beep([523,659,784]);
   ask();
   return;
  }

  if(reachedEnd){finish();return}

  G.i++;
  if(G.n%5===0&&G.pulls<4){G.pulls++;gacha(ask)}else ask();
 },RM?0:300);
}
$('#gnext').onclick=next;

function finish(){
 BGM.stop();
 G.finished = true;
 clearGameProgress();
 Tracker.updateSession(G.sessionId, { answered: G.n, correct: G.ok, score: G.score });
 Tracker.endSession(G.sessionId, 'completed');

 const time=Math.round((Date.now()-G.t0)/1000),acc=G.sc?G.ok/G.sc:0;
 const hasMc=G.qs.some(q=>q.type!=='tf');
 // Chỉ giới hạn giây của câu trắc nghiệm; bộ đề toàn Đúng/Sai thì luôn được xếp hạng
 const lbOk=!hasMc||+G.sec<LB_MAX_SEC;
 if(lbOk)LB.add({name:G.name,score:G.score,time,deck:G.deckName,ok:G.ok,sc:G.sc,sec:hasMc?+G.sec:Math.min(+G.sec,LB_MAX_SEC-1)});
 const[em,rk]=acc>=.9?['🏆','Xuất sắc! Bạn nắm bài rất chắc.']:acc>=.7?['🎉','Rất tốt! Chỉ cần ôn thêm vài chỗ nữa.']:acc>=.5?['👍','Khá ổn! Hãy xem lại các câu sai và chơi lại nhé.']:['💪','Cố lên! Ôn lại đề cương rồi thử lại, bạn sẽ tiến bộ nhanh.'];
 $('#rEmo').textContent=em;$('#rTitle').textContent=`${G.name}: ${G.score} điểm`;$('#rRemark').textContent=rk;
 $('#rStats').innerHTML=`<p>Đúng lượt đầu: <b>${G.ok}/${G.sc}</b> câu${G.retryTotal?` · Đã ôn lại: <b>${G.retryDone}/${G.retryTotal}</b> câu sai`:''} · Thời gian <b>${time}s</b></p>${lbOk?'':`<p class="msg info">ℹ️ Ván này đặt <b>${G.sec} giây</b>/câu trắc nghiệm nên không được ghi lên bảng xếp hạng. Chỉ xếp hạng khi chọn dưới ${LB_MAX_SEC} giây/câu trắc nghiệm.</p>`}`;
 $$('.lbbox').forEach(b=>b.innerHTML=LB.html());beep([523,659,784,1047]);show('result');
}

