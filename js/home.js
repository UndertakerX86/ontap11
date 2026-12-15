"use strict";
/* ===== Mô-đun 4: Giao diện — trang chủ & rà soát danh sách cuộn + thanh số câu ===== */
function renderPubDecks(){
  const a = PubDecks.all();
  $('#pubDecks').innerHTML = a.length ? a.map((d, i) => `
    <div class="deck-item">
      <div>
        <b>📘 ${esc(d.name)}</b> <span class="deck-badge">${d.qs.length} câu</span>
      </div>
      <div style="display:flex;gap:6px;flex-wrap:wrap">
        <button class="btn sm sec" data-pub-view="${i}">👁 Xem đề</button>
        <button class="btn sm" data-pub-play="${i}">▶ Chơi ngay</button>
      </div>
    </div>
  `).join('') : '<p class="mut">Chưa có bộ đề cộng đồng nào được đăng tải.</p>';
}

$('#pubDecks').addEventListener('click', e => {
  const playIdx = e.target.dataset.pubPlay;
  const viewIdx = e.target.dataset.pubView;
  if(playIdx !== undefined){
    const d = PubDecks.all()[+playIdx];
    if(!d) return;
    deck = JSON.parse(JSON.stringify(d));
    show('rules');
  }
  if(viewIdx !== undefined){
    const d = PubDecks.all()[+viewIdx];
    if(!d) return;
    deck = JSON.parse(JSON.stringify(d));
    uploadTarget = 'personal';
    openReview('<div class="msg info">Đang xem trước bộ đề cộng đồng. Bạn có thể bấm <b>Tiếp tục →</b> để vào chơi ngay.</div>');
  }
});

const triggerAdminUpload = () => {
  Tracker.openProtected(() => {
    const ov = $('#modalOv'), box = $('#modalBox');
    ov.hidden = false;
    box.innerHTML = `
      <h2 style="margin-top:0">📤 Tải đề cương lên Cộng đồng</h2>
      <p class="mut">Chọn tệp đề cương (<b>PDF</b> có lớp chữ, <b>DOCX</b> hoặc <b>TXT</b>) để tải lên và rà soát trước khi công khai cho tất cả mọi người:</p>
      <div style="text-align:right;margin-top:16px">
        <button class="btn sec" id="upCancel">Hủy</button>
        <button class="btn" id="upChooseFile">📁 Chọn tệp từ máy...</button>
      </div>`;
    $('#upCancel').onclick = () => { ov.hidden = true; };
    $('#upChooseFile').onclick = () => {
      ov.hidden = true;
      uploadTarget = 'public';
      $('#file').click();
    };
  });
};
$('#bUploadPub').onclick = triggerAdminUpload;
$('#bAdminUploadPub').onclick = triggerAdminUpload;

function renderSaved(){
  const a=Decks.all();
  $('#saved').innerHTML=a.length?a.map((d,i)=>`<div class="deck-item"><span>📄 ${esc(d.name)} <span class="mut">(${d.qs.length} câu)</span></span><span><button class="btn sm" data-load="${i}">Mở</button><button class="btn sm sec" data-del="${i}">Xóa</button></span></div>`).join(''):'<p class="mut">Chưa có bộ đề cá nhân nào được lưu trên máy này.</p>';
}
let rcur=0;

function renderNav(keepChipInView=true){
 const n=deck.qs.length;
 $('#rnav').innerHTML=n?`<div class="rrow"><button class="btn sm sec" data-go="-1" aria-label="Câu trước">↑ Câu trước</button><b>Đang xem: Câu ${rcur+1} / ${n}</b><button class="btn sm sec" data-go="1" aria-label="Câu sau">Câu sau ↓</button></div><div class="chips">${deck.qs.map((q,i)=>`<button class="cn${i===rcur?' on':''}${isWarn(q)&&!q.practice?' w':''}" data-i="${i}">${i+1}</button>`).join('')}</div>`:'<p class="mut">Chưa có câu nào. Bấm “Thêm câu” để nhập.</p>';
 const ch=$('#rnav .chips'),on=$('#rnav .on');
 if(ch&&on&&keepChipInView){const left=on.offsetLeft-ch.scrollLeft,right=left+on.clientWidth;if(left<0||right>ch.clientWidth)ch.scrollTo({left:on.offsetLeft-ch.clientWidth/2+on.clientWidth/2,behavior:'smooth'});}
}

function updateReviewNavState(keepChipInView=false){
 const nav=$('#rnav'),label=nav.querySelector('.rrow b');
 if(label)label.textContent=`Đang xem: Câu ${rcur+1} / ${deck.qs.length}`;
 const active=nav.querySelector('.cn.on'),chip=nav.querySelector(`.cn[data-i="${rcur}"]`),row=nav.querySelector('.chips');
 if(active!==chip){if(active)active.classList.remove('on');if(chip)chip.classList.add('on');}
 if(keepChipInView&&chip&&row){const left=chip.offsetLeft-row.scrollLeft,right=left+chip.clientWidth;if(left<0||right>row.clientWidth)row.scrollTo({left:chip.offsetLeft-row.clientWidth/2+chip.clientWidth/2,behavior:'smooth'});}
}

function goR(i,scroll=true){
 if(i<0||i>=deck.qs.length)return;
 const previous=rcur;rcur=i;
 const prevCard=$(`#rlist .q[data-i="${previous}"]`),nextCard=$(`#rlist .q[data-i="${i}"]`);
 if(prevCard)prevCard.classList.remove('cur');if(nextCard)nextCard.classList.add('cur');
 updateReviewNavState(true);
 if(scroll){
  const el=$$('#rlist .q')[i];
  if(el)el.scrollIntoView({behavior:'smooth',block:'start'});
 }
}

$('#rnav').addEventListener('click',e=>{
 const b=e.target.closest('button');
 if(!b)return;
 goR(b.dataset.go?rcur+ +b.dataset.go:+b.dataset.i,true);
});

let reviewCardObserver=null;
function observeReviewCards(){
 if(reviewCardObserver)reviewCardObserver.disconnect();
 if(!('IntersectionObserver'in window))return;
 reviewCardObserver=new IntersectionObserver(entries=>{
  if($('#review').hidden)return;
  let candidate=null,dist=Infinity;
  for(const entry of entries){if(!entry.isIntersecting)continue;const d=Math.abs(entry.boundingClientRect.top-135);if(d<dist){dist=d;candidate=entry.target;}}
  if(!candidate)return;
  const next=+candidate.dataset.i;if(next===rcur)return;
  const previous=rcur;rcur=next;
  const prevCard=$(`#rlist .q[data-i="${previous}"]`);if(prevCard)prevCard.classList.remove('cur');candidate.classList.add('cur');
  updateReviewNavState(false);
 },{root:null,rootMargin:'-135px 0px -70% 0px',threshold:0});
 $$('#rlist .q').forEach(card=>reviewCardObserver.observe(card));
}

function openReview(msg){
 (deck.qs||[]).forEach(q=>{if(q.type==='tf')(q.subs||[]).forEach(x=>{if(x.ans==null&&x.t){const r=tfTailAnswer(x.t);if(r.ans!==null){x.t=r.t;x.ans=r.ans}}})});
 rcur=0;
 renderReview();
 $('#rmsg').innerHTML=msg||'';
 $('#reviewModeBadge').textContent = uploadTarget === 'public' ? '🔒 Đang chuẩn bị đăng Cộng đồng' : 'Chế độ cá nhân';
 show('review');
}

let reviewGroups=[];
function ctxGroups(){
 const out=[];let cur=null;
 deck.qs.forEach((q,i)=>{
  if(typeof q.ctx!=='string'){cur=null;return}
  if(cur&&cur.ctx===q.ctx&&cur.idxs[cur.idxs.length-1]===i-1){cur.idxs.push(i);return}
  cur={ctx:q.ctx,idxs:[i]};out.push(cur);
 });
 return out;
}

function renderReview(){
 reviewGroups=ctxGroups();
 const gOf=new Map();
 reviewGroups.forEach((g,gi)=>g.idxs.forEach(k=>gOf.set(k,gi)));
 $('#rlist').innerHTML=deck.qs.map((q,i)=>{
  const gi=gOf.get(i),g=gi===undefined?null:reviewGroups[gi];
  const head=(g&&g.idxs[0]===i)?`<div class="card readcard" data-gi="${gi}">
   <div class="row" style="margin-bottom:6px"><b>📖 Đoạn đọc thông tin</b><span class="mut">Dùng cho ${g.idxs.length} câu hỏi</span></div>
   <textarea data-rd="${gi}" aria-label="Đoạn thông tin dùng chung" placeholder="Dán đoạn thông tin cần đọc vào đây…">${esc(g.ctx)}</textarea>
   <div class="row" style="margin-top:6px"><span class="mut">Đoạn này sẽ hiện bên trái khi chơi.</span><button class="btn sm sec" data-act="addq" data-g="${gi}">＋ Thêm câu vào đoạn</button></div>
  </div>`:'';
  return head+`<div class="card q ${isWarn(q)&&!q.practice?'warn':''}${i===rcur?' cur':''}" data-i="${i}">
  <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
   <div><b>Câu ${i+1}</b>${g?' <span class="deck-badge">📖 Đọc</span>':''}${isWarn(q)&&!q.practice?'<span class="tag">Cần kiểm tra</span>':''}</div>
   <button class="btn sm sec" data-act="del">🗑 Xóa câu</button>
  </div>
  ${q.img?`<div><img src="${q.img}" alt="Hình minh hoạ" style="max-width:260px;max-height:160px;border-radius:8px;background:#fff"> <button class="btn sm sec" data-act="delimg">Xóa ảnh</button></div>`:''}${q.type==='tf'?'<b class="mut">Đề lớn (câu đúng/sai)</b>':''}<textarea data-f="q" aria-label="Nội dung câu hỏi">${esc(physicsDisplayText(q.q))}</textarea>${physicsPreviewMarkup(q.q,'q')}
  ${q.type==='tf'?TFROWS(q):''}${(q.opts||[]).map((o,j)=>`<div class="qo"><input type="radio" name="a${i}" data-f="ans" value="${j}" ${q.ans===j?'checked':''} aria-label="Đáp án đúng ${L[j]}"><b>${L[j]}</b><input data-f="o" data-j="${j}" value="${esc(physicsDisplayText(o))}"><button type="button" class="btn sm sec odel" data-act="delo" data-j="${j}" title="Xóa lựa chọn này" aria-label="Xóa lựa chọn ${L[j]}">✕</button></div>${physicsPreviewMarkup(o,`o:${j}`)}`).join('')}
  <div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap;margin-top:6px">
   ${q.type==='tf'?(q.subs.length<4?'<button class="btn sm sec" data-act="adds">+ Thêm ý</button>':''):'<button class="btn sm sec" data-act="addo">+ Lựa chọn</button>'}
   <label class="mut"><input type="checkbox" data-f="practice" style="width:auto" ${q.practice?'checked':''}> Luyện tập (không tính điểm)</label>
  </div>
  <textarea data-f="exp" placeholder="Giải thích (nếu có)" style="margin-top:6px">${esc(physicsDisplayText(q.exp))}</textarea>${physicsPreviewMarkup(q.exp,'exp')}</div>`;
 }).join('');
 const w=deck.qs.filter(q=>isWarn(q)&&!q.practice).length;
 $('#rsum').textContent=`Tổng cộng: ${deck.qs.length} câu${w?` · ${w} câu cần kiểm tra`:''}`;
 renderNav();
 observeReviewCards();
}

// Đổi ngay khi gõ: S_2 -> S₂, x^2 -> x², 10^-19 -> 10⁻¹⁹. Gõ tiếp số ngay sau ký tự nhỏ thì vẫn nhỏ (x²⁰, R₁₂).
const PHYS_SUP_CH={'0':'⁰','1':'¹','2':'²','3':'³','4':'⁴','5':'⁵','6':'⁶','7':'⁷','8':'⁸','9':'⁹','+':'⁺','-':'⁻'};
const PHYS_SUB_CH={'0':'₀','1':'₁','2':'₂','3':'₃','4':'₄','5':'₅','6':'₆','7':'₇','8':'₈','9':'₉'};
function physLiveConvert(el,e){
 if(e.isComposing||(e.inputType&&!/^insert/.test(e.inputType)))return; // không đổi khi đang xóa
 const v=el.value,pos=el.selectionStart??v.length;
 let before=v.slice(0,pos);const after=v.slice(pos);
 const ch=before.slice(-1),prev=before.slice(-2,-1);
 if(e.data&&e.data.length===1){
  if(/\d/.test(ch)&&/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺]/u.test(prev))before=before.slice(0,-1)+PHYS_SUP_CH[ch];
  else if(/\d/.test(ch)&&/[₀₁₂₃₄₅₆₇₈₉]/u.test(prev))before=before.slice(0,-1)+PHYS_SUB_CH[ch];
 }
 before=physicsDisplayText(before);
 if(before+after===v)return;
 el.value=before+after;el.setSelectionRange(before.length,before.length);
}
$('#rlist').addEventListener('input',e=>{
 if(e.target.dataset.rd!==undefined){
  const g=reviewGroups[+e.target.dataset.rd];if(!g)return;
  g.ctx=e.target.value;
  g.idxs.forEach(k=>deck.qs[k].ctx=e.target.value);
  return;
 }
 const c=e.target.closest('.q');if(!c)return;
 const idx=+c.dataset.i,q=deck.qs[idx],f=e.target.dataset.f;
 if(['q','o','exp','st'].includes(f))physLiveConvert(e.target,e);
 if(f==='q')q.q=e.target.value;
 else if(f==='exp')q.exp=e.target.value;
 else if(f==='o')q.opts[+e.target.dataset.j]=e.target.value;
 else if(f==='st')q.subs[+e.target.dataset.j].t=e.target.value;
 else if(f==='sa')q.subs[+e.target.dataset.j].ans=e.target.value===''?null:e.target.value==='1';
 else if(f==='ans')q.ans=+e.target.value;
 else if(f==='practice')q.practice=e.target.checked;
 if(['q','o','exp','st'].includes(f)){
  const key=f==='o'||f==='st'?`${f}:${e.target.dataset.j}`:f,preview=c.querySelector(`[data-preview="${key}"]`);
  if(preview){preview.innerHTML=physicsHtml(e.target.value);preview.classList.toggle('on',hasPhysicsMath(e.target.value));}
 }
 if(f==='ans'||f==='practice'||f==='sa'){
  const w=isWarn(q)&&!q.practice;
  c.classList.toggle('warn',w);
  const t=c.querySelector('.tag');if(!w&&t)t.remove();
  const warnCount=deck.qs.filter(x=>isWarn(x)&&!x.practice).length;
  $('#rsum').textContent=`Tổng cộng: ${deck.qs.length} câu${warnCount?` · ${warnCount} câu cần kiểm tra`:''}`;
  renderNav();
 }
});

$('#rlist').addEventListener('click',e=>{
 const b=e.target.closest('button[data-act]');if(!b)return;
 const a=b.dataset.act;
 if(a==='addq'){
  const g=reviewGroups[+b.dataset.g];if(!g)return;
  const at=g.idxs[g.idxs.length-1]+1;
  deck.qs.splice(at,0,{q:'',opts:['','','',''],ans:-1,exp:'',practice:false,ctx:g.ctx});
  rcur=at;renderReview();goR(at,true);
  return;
 }
 const c=b.closest('.q');if(!c)return;
 const i=+c.dataset.i;
 if(a==='del'){deck.qs.splice(i,1);rcur=Math.max(0,Math.min(rcur,deck.qs.length-1))}
 if(a==='delimg')delete deck.qs[i].img;
 if(a==='addo'&&deck.qs[i].opts.length<6)deck.qs[i].opts.push('');
 if(a==='delo'){const q=deck.qs[i],j=+b.dataset.j;q.opts.splice(j,1);if(q.ans===j)q.ans=-1;else if(q.ans>j)q.ans--}
 if(a==='adds'&&deck.qs[i].subs.length<4)deck.qs[i].subs.push({t:'',ans:null});
 if(a==='dels')deck.qs[i].subs.splice(+b.dataset.j,1);
 renderReview();
});

/* ===== Tạo / gắn đoạn đọc thông tin cho một nhóm câu hỏi ===== */
let pendingReading='';
function openReadingSetup(){
 const ov=$('#modalOv'),box=$('#modalBox');
 ov.hidden=false;
 let n=0;
 box.innerHTML=`<h2 style="margin-top:0">📖 Đoạn đọc thông tin</h2>
  <p class="mut" style="margin:0 0 8px">Khi chơi, đoạn đọc hiện bên trái và câu hỏi ở bên phải. Các câu hỏi dùng chung một đoạn sẽ nằm trong cùng một nhóm.</p>
  <textarea id="rdPassage" rows="5" placeholder="Dán đoạn thông tin cần đọc vào đây…">${esc(pendingReading)}</textarea>
  <div style="display:flex;gap:14px;flex-wrap:wrap;margin:10px 0 4px">
   <label class="mut" style="display:flex;align-items:center;gap:6px"><input type="radio" name="rdMode" value="new" checked style="width:auto"> Tạo câu hỏi mới</label>
   <label class="mut" style="display:flex;align-items:center;gap:6px"><input type="radio" name="rdMode" value="link" style="width:auto"> Gắn vào câu đã có</label>
  </div>
  <p class="mut" style="margin:0 0 8px">Chọn đáp án đúng bằng nút tròn bên trái mỗi lựa chọn; nếu để trống, câu đó sẽ thành câu luyện tập.</p>
  <div id="rdNewBox">
   <div id="rdQs" style="display:flex;flex-direction:column;gap:12px"></div>
   <div class="row" style="margin-top:10px"><button class="btn sm sec" id="rdAdd" type="button">＋ Thêm câu hỏi</button><span class="mut" id="rdCount"></span></div>
  </div>
  <div id="rdLinkBox" hidden>
   <div class="row-grid" style="margin-top:8px">
    <label>Từ câu<input id="rdFrom" type="number" min="1" value="1"></label>
    <label>Đến câu<input id="rdTo" type="number" min="1" value="1"></label>
   </div>
   <p class="mut" style="margin:6px 0 0">Đoạn đọc được gắn cho các câu trong khoảng này. Muốn gỡ đoạn khỏi các câu đó, để trống ô đoạn đọc rồi bấm Lưu.</p>
  </div>
  <div id="rdErr" class="msg" hidden></div>
  <div style="text-align:right;margin-top:12px"><button class="btn sec" id="rdCancel" type="button">Hủy</button><button class="btn" id="rdSave" type="button">💾 Lưu đoạn đọc</button></div>`;
 const syncRows=()=>{
  const rows=$$('#rdQs .rdq');
  rows.forEach((r,i)=>{const t=r.querySelector('.row b');if(t)t.textContent='Câu hỏi '+(i+1)});
  $('#rdCount').textContent=rows.length?rows.length+' câu hỏi':'Chưa có câu hỏi nào';
 };
 const addRow=()=>{
  const k=n++;
  const el=document.createElement('div');
  el.className='rdq';el.dataset.k=k;
  el.innerHTML=`<div class="row" style="margin-bottom:6px"><b></b><button class="btn sm danger" data-rdel="${k}" type="button">Xóa</button></div>
   <textarea data-rq="${k}" placeholder="Nội dung câu hỏi…"></textarea>
   ${[0,1,2,3].map(j=>`<div class="qo"><input type="radio" name="rdans${k}" value="${j}" data-ran="${k}"><b>${L[j]}</b><input data-ro="${k}-${j}" placeholder="Lựa chọn ${L[j]}"></div>`).join('')}
   <textarea data-rex="${k}" placeholder="Giải thích (không bắt buộc)" style="margin-top:6px"></textarea>`;
  $('#rdQs').appendChild(el);syncRows();
 };
 $('#rdAdd').onclick=addRow;
 $('#rdQs').addEventListener('click',e=>{
  const d=e.target.closest('[data-rdel]');if(!d)return;
  d.closest('.rdq').remove();syncRows();
 });
 const maxQ=Math.max(1,deck.qs.length);
 $('#rdFrom').max=maxQ;$('#rdTo').max=maxQ;
 $('#rdFrom').value=1;$('#rdTo').value=maxQ;
 if(pendingReading&&deck.qs.length){
  const lk=box.querySelector('input[name="rdMode"][value="link"]');
  if(lk){lk.checked=true;$('#rdNewBox').hidden=true;$('#rdLinkBox').hidden=false}
 }
 box.querySelectorAll('input[name="rdMode"]').forEach(r=>{
  r.onchange=()=>{
   const mode=box.querySelector('input[name="rdMode"]:checked').value;
   $('#rdNewBox').hidden=mode!=='new';
   $('#rdLinkBox').hidden=mode!=='link';
  };
 });
 $('#rdCancel').onclick=()=>{ov.hidden=true};
 $('#rdSave').onclick=()=>{
  const err=$('#rdErr');const fail=m=>{err.textContent=m;err.hidden=false};
  err.hidden=true;
  const passage=$('#rdPassage').value.replace(/\s+$/,'');
  const mode=box.querySelector('input[name="rdMode"]:checked').value;
  if(mode==='link'){
   if(!deck.qs.length)return fail('Chưa có câu hỏi nào trong bộ đề.');
   const from=Math.max(1,Math.min(deck.qs.length,parseInt($('#rdFrom').value,10)||1));
   const to=Math.max(from,Math.min(deck.qs.length,parseInt($('#rdTo').value,10)||from));
   const txt=passage.trim();
   for(let k=from-1;k<to;k++){const q=deck.qs[k];if(txt)q.ctx=passage;else delete q.ctx}
   ov.hidden=true;pendingReading='';
   renderReview();goR(from-1,true);
   $('#rmsg').innerHTML='<div class="msg info">'+(txt?'✅ Đã gắn đoạn đọc cho <b>Câu '+from+'–'+to+'</b>.':'✅ Đã gỡ đoạn đọc khỏi <b>Câu '+from+'–'+to+'</b>.')+'</div>';
   return;
  }
  if(!passage.trim())return fail('Hãy nhập đoạn thông tin cần đọc.');
  const rows=$$('#rdQs .rdq');
  if(!rows.length)return fail('Hãy thêm ít nhất 1 câu hỏi cho đoạn đọc.');
  const made=[];
  let bad=false;
  rows.forEach((row,idx)=>{
   if(bad)return;
   const q=row.querySelector('[data-rq]').value.trim();
   const raw=[...row.querySelectorAll('[data-ro]')].map(i=>i.value.trim());
   const sel=row.querySelector('input[type=radio]:checked');
   const ex=row.querySelector('[data-rex]').value;
   if(!q&&raw.every(v=>!v))return;
   if(!q){bad=true;return fail('Câu hỏi '+(idx+1)+': chưa nhập nội dung câu hỏi.')}
   if(raw.filter(Boolean).length<2){bad=true;return fail('Câu hỏi '+(idx+1)+': cần ít nhất 2 lựa chọn.')}
   let ans=sel?+sel.value:-1;
   if(ans>=0&&!raw[ans]){bad=true;return fail('Câu hỏi '+(idx+1)+': đáp án đúng đang gắn với lựa chọn còn trống.')}
   if(ans>=0)ans=raw.slice(0,ans).filter(Boolean).length;
   made.push({q,opts:raw.filter(Boolean),ans,exp:ex.trim(),practice:ans<0,ctx:passage});
  });
  if(bad)return;
  if(!made.length)return fail('Chưa có câu hỏi hợp lệ nào.');
  const at=deck.qs.length;
  deck.qs.push(...made);
  ov.hidden=true;pendingReading='';
  renderReview();goR(at,true);
  $('#rmsg').innerHTML='<div class="msg info">✅ Đã thêm <b>'+made.length+'</b> câu hỏi dùng chung đoạn đọc vừa nhập.</div>';
 };
 addRow();
}
$('#bReading').onclick=openReadingSetup;

$('#bAdd').onclick=()=>{
 deck.qs.push({q:'',opts:['','','',''],ans:-1,exp:'',practice:false});
 rcur=deck.qs.length-1;
 renderReview();
 goR(rcur,true);
};

$('#bSave').onclick=async ()=>{if(!deck.name)deck.name='Bộ câu hỏi '+new Date().toLocaleDateString('vi-VN');await Decks.save();renderSaved();$('#rmsg').innerHTML='<div class="msg info">Đã lưu vào mục cá nhân trên trình duyệt này (không giới hạn số câu).</div>'};

$('#bPublishDeck').onclick=()=>{
 Tracker.openProtected(async ()=>{
  deck.qs=deck.qs.filter(q=>q.q.trim()||(q.opts||[]).some(o=>o.trim()));
  deck.qs.forEach(q=>q.opts=q.opts.filter(o=>o.trim()));
  const ok=deck.qs.filter(q=>q.q.trim()&&(q.type==='tf'?q.subs.length>1:q.opts.length>1));
  if(!ok.length){$('#rmsg').innerHTML='<div class="msg">Cần ít nhất 1 câu có nội dung và 2 lựa chọn để đăng lên cộng đồng.</div>';return}
  deck.qs=ok;
  if(!deck.name)deck.name='Bộ đề cộng đồng '+new Date().toLocaleDateString('vi-VN');
  $('#rmsg').innerHTML='<div class="msg info">⏳ Đang đồng bộ bộ đề lên đám mây cho tất cả người dùng...</div>';
  const synced = await PubDecks.upsert(deck);
  renderPubDecks();
  if(synced){
   $('#rmsg').innerHTML=`<div class="msg info">✅ Đã lưu bộ đề <b>“${esc(deck.name)}”</b> (${deck.qs.length} câu) lên Supabase. Mọi người mở web đều sẽ thấy bộ đề này.</div>`;
  } else {
   $('#rmsg').innerHTML=`<div class="msg">⚠️ Không lưu được bộ đề lên Supabase. Hãy kiểm tra đăng nhập quản trị, policy RLS và cấu hình bảng quiz_decks.</div>`;
  }
 });
};

$('#bBack1').onclick=$('#bBack2').onclick=()=>{renderSaved();renderPubDecks();show('home')};
$('#bBack3').onclick=$('#bHome').onclick=()=>{renderSaved();renderPubDecks();show('home')};
$('#bNext').onclick=()=>{deck.qs=deck.qs.filter(q=>q.q.trim()||(q.opts||[]).some(o=>o.trim()));deck.qs.forEach(q=>q.opts=q.opts.filter(o=>o.trim()));
 const ok=deck.qs.filter(q=>q.q.trim()&&(q.type==='tf'?q.subs.length>1:q.opts.length>1));if(!ok.length){$('#rmsg').innerHTML='<div class="msg">Cần ít nhất 1 câu có nội dung và 2 lựa chọn.</div>';return}
 deck.qs=ok;show('rules')};
$('#bLb').onclick=()=>{LB.render();LB.load();show('lb')};
$('#saved').addEventListener('click',async e=>{const d=e.target.dataset;if(d.load!==undefined){deck=JSON.parse(JSON.stringify(Decks.all()[+d.load]));uploadTarget='personal';openReview()}if(d.del!==undefined){await Decks.del(+d.del);renderSaved()}});
$('#name').value=Store.get('qz.name','');
acctBoot();

$('#file').onchange=async e=>{
 const f=e.target.files[0];if(!f)return;const err=$('#err');err.hidden=true;$('#prog').hidden=false;$('#pbar').style.width='5%';$('#ptxt').textContent='Đang đọc “'+f.name+'”…';
 try{
  const{text,empty,ocr,imgs}=await Loader.read(f,p=>$('#pbar').style.width=(5+p*85)+'%');
  $('#pbar').style.width='95%';$('#ptxt').textContent='Đang nhận diện câu hỏi & đáp án màu đỏ…';
  const red=text.includes(RED_MARK),{qs,dropped,essay}=Parser.parse(text,imgs);deck={name:f.name.replace(/\.[^.]+$/,''),qs};
  pendingReading='';
  if(qs.length&&!qs.some(q=>q.ctx)){
   const m=text.replace(/\x01|\x02IMG\d+\x02/g,'').match(/(?:^|\n)[ \t]*(?:Đọc|Dọc)[^\n]*?(?:trả lời|thông tin)[^\n]*\n([\s\S]*?)(?=\n[ \t]*(?:Câu|Question|Q)[ \t]*\d)/iu);
   if(m){const p=m[1].replace(/\s+/g,' ').trim();if(p.length>60)pendingReading=p}
  }
  let msg='';
  if(uploadTarget==='public')msg+=`<div class="msg info">🔒 Bạn đang tải đề với quyền <b>Quản trị viên</b>. Kiểm tra xong hãy bấm <b>🌐 Đăng lên cộng đồng (Admin)</b> ở thanh dưới cùng để công khai cho mọi người!</div>`;
  if(ocr&&ocr.length)msg+=`<div class="msg info">🔎 Trang ${ocr.join(', ')} là PDF không có lớp chữ nên đã dùng OCR. Chữ có thể sai dấu hoặc sai ký tự, hãy kiểm tra kỹ từng câu, nhất là các ý Đúng/Sai và đáp án.</div>`;
  if(empty.length)msg+=`<div class="msg">Trang ${empty.slice(0,12).join(', ')}${empty.length>12?'…':''} gần như không có chữ (có thể là bản scan). Hãy dùng nút “Thêm câu” để nhập lại nội dung các trang đó.</div>`;
  if(red&&qs.some(q=>q.ans>=0))msg+=`<div class="msg info">🔴 Đã tự động nhận diện đáp án tô màu đỏ / dạ quang: <b>${qs.filter(q=>q.ans>=0).length}/${qs.length}</b> câu. Hãy kiểm tra nhanh các câu có viền đỏ nếu còn sót.</div>`;
  {const ntf=qs.filter(q=>q.type==='tf').length,nctx=qs.filter(q=>q.ctx).length;if(ntf||nctx)msg+=`<div class="msg info">🧩 Nhận diện thêm: <b>${ntf}</b> câu đúng/sai, <b>${nctx}</b> câu thuộc nhóm đọc thông tin. Hãy kiểm tra các ý có dấu ? (chưa rõ Đúng/Sai).</div>`}
  if(pendingReading)msg+=`<div class="msg info">📖 Đã nhận diện một đoạn đọc ở đầu đề nhưng đề không ghi số câu cho đoạn đó. Bấm <b>📖 Đoạn đọc &amp; câu hỏi</b> ở thanh dưới → chọn <b>Gắn vào câu đã có</b> để gắn đoạn này cho các câu đọc hiểu.</div>`;
  const nImg=qs.filter(q=>q.img).length;if(nImg)msg+=`<div class="msg info">🖼 Đã tự gắn <b>${nImg}</b> hình (đồ thị, hình vẽ) vào câu hỏi tương ứng. Kiểm tra lại bên dưới; gắn nhầm thì bấm <b>Xóa ảnh</b>.</div>`;
  if(essay||dropped)msg+=`<div class="msg info">Đã tự động bỏ ${essay?'phần tự luận / trả lời ngắn':''}${essay&&dropped?' và ':''}${dropped?dropped+' câu không có lựa chọn A/B/C/D':''}. Chỉ giữ lại câu trắc nghiệm.</div>`;
  if(!qs.length)msg+='<div class="msg">Chưa nhận ra câu hỏi nào. Tài liệu cần có dạng “Câu 1.” kèm lựa chọn “A. B. C. D.”. Bạn có thể nhập tay bằng nút “Thêm câu”.</div>';
  $('#prog').hidden=true;openReview(msg);
 }catch(x){$('#prog').hidden=true;err.hidden=false;
  err.textContent=x.message==='type'?'Định dạng này chưa được hỗ trợ. Hãy chọn PDF, DOCX hoặc TXT.':x.message==='lib'?'Không tải được thư viện đọc tệp (cần mạng để tải từ cdnjs).':'Không đọc được tệp này (có thể bị lỗi hoặc có mật khẩu).'}
 e.target.value='';
};

