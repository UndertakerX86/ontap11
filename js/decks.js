"use strict";
/* ===== Mô-đun 3: Dữ liệu (Kho đề cộng đồng & Kho đề cá nhân không giới hạn câu) ===== */
let deck={name:'',qs:[]};
const SAMPLE=[
["Thủ đô của Việt Nam là thành phố nào?",["Huế","Hà Nội","Đà Nẵng","Cần Thơ"],1,"Hà Nội là thủ đô từ năm 1010 (Thăng Long)."],
["Sông nào chảy qua thành phố Hà Nội?",["Sông Hồng","Sông Hương","Sông Đà Rằng","Sông Cửu Long"],0,"Sông Hồng chảy qua Hà Nội."],
["Đỉnh núi cao nhất Việt Nam là gì?",["Bạch Mã","Ngọc Linh","Fansipan","Tam Đảo"],2,"Fansipan cao khoảng 3.143 m, gọi là “Nóc nhà Đông Dương”."],
["Vịnh Hạ Long thuộc tỉnh nào?",["Quảng Ninh","Hải Phòng","Thanh Hóa","Quảng Bình"],0,"Vịnh Hạ Long nằm ở Quảng Ninh."],
["Quốc khánh Việt Nam là ngày nào?",["30/4","1/5","2/9","19/8"],2,"Ngày 2/9/1945 Chủ tịch Hồ Chí Minh đọc Tuyên ngôn Độc lập."],
["Đảo lớn nhất của Việt Nam là đảo nào?",["Cát Bà","Phú Quốc","Côn Đảo","Lý Sơn"],1,"Phú Quốc là đảo lớn nhất, thuộc Kiên Giang."],
["Quốc hoa của Việt Nam thường được nhắc đến là hoa gì?",["Hoa đào","Hoa mai","Hoa sen","Hoa lan"],2,"Hoa sen tượng trưng cho sự thanh cao."],
["Cố đô Huế là kinh đô của triều đại nào?",["Nhà Lý","Nhà Trần","Nhà Nguyễn","Nhà Lê"],2,"Huế là kinh đô triều Nguyễn (1802–1945)."],
["Hang Sơn Đoòng nằm ở tỉnh nào?",["Quảng Bình","Hà Giang","Lạng Sơn","Ninh Bình"],0,"Hang Sơn Đoòng ở Phong Nha – Kẻ Bàng, Quảng Bình."],
["Hành tinh nào gần Mặt Trời nhất?",["Sao Kim","Sao Hỏa","Trái Đất","Sao Thủy"],3,"Sao Thủy là hành tinh gần Mặt Trời nhất."],
["Nước tinh khiết sôi ở nhiệt độ bao nhiêu (áp suất thường)?",["90°C","100°C","110°C","120°C"],1,"Ở áp suất khí quyển chuẩn, nước sôi ở 100°C."],
["Đại dương lớn nhất thế giới là gì?",["Đại Tây Dương","Ấn Độ Dương","Bắc Băng Dương","Thái Bình Dương"],3,"Thái Bình Dương chiếm diện tích lớn nhất."],
["Tác giả của “Truyện Kiều” là ai?",["Nguyễn Du","Nguyễn Trãi","Hồ Xuân Hương","Nguyễn Đình Chiểu"],0,"Đại thi hào Nguyễn Du."],
["Chiến thắng Điện Biên Phủ diễn ra vào năm nào?",["1945","1954","1968","1975"],1,"Chiến dịch Điện Biên Phủ kết thúc ngày 7/5/1954."],
["Số nguyên tố nhỏ nhất là số nào?",["0","1","2","3"],2,"2 là số nguyên tố nhỏ nhất và là số nguyên tố chẵn duy nhất."]];

/* Kho bộ đề cộng đồng mặc định (tự động cập nhật khi xuất file HTML) */
const BUILTIN_PUB_DECKS = [
  {
    name: "Kiến thức chung",
    builtin: true,
    qs: SAMPLE.map(s=>({q:s[0],opts:[...s[1]],ans:s[2],exp:s[3],practice:false}))
  }
];

const PubDecks = {
  KEY: 'qz.pub.decks', cache: null,
  async init(){
    const deletedSet=new Set(Store.get('qz.deleted.builtin',[]));
    const builtin=JSON.parse(JSON.stringify(BUILTIN_PUB_DECKS)).filter(d=>!deletedSet.has(d.name));
    let local=await BigStore.get(this.KEY,[]);
    let remote=[];
    try{remote=await Supa.getDecks();}catch(e){console.warn('Không tải được bộ đề Supabase:',e.message);}
    const map=new Map();
    builtin.forEach(d=>map.set(d.name,d));
    (local||[]).filter(d=>!d.builtin).forEach(d=>map.set(d.name,d));
    remote.forEach(d=>map.set(d.name,d));
    this.cache=[...map.values()];
    await BigStore.set(this.KEY,this.cache);
    return this.cache;
  },
  all(){return this.cache||JSON.parse(JSON.stringify(BUILTIN_PUB_DECKS));},
  async upsert(d){
    const saved=await Supa.saveDeck(d);
    const list=this.all().filter(x=>x.name!==saved.name);list.unshift(saved);this.cache=list;
    await BigStore.set(this.KEY,list);return true;
  },
  async del(i){
    const target=this.all()[i];if(!target)return;
    if(target.docId&&!target.builtin)await Supa.deleteDeck(target.docId);
    const list=this.all().filter((_,idx)=>idx!==i);this.cache=list;await BigStore.set(this.KEY,list);
    if(target.builtin){const gone=new Set(Store.get('qz.deleted.builtin',[]));gone.add(target.name);Store.set('qz.deleted.builtin',[...gone]);}
  }
};

async function exportPublishedHtml(){
  const list = PubDecks.all().map(d => ({ name: d.name, builtin: true, qs: d.qs }));
  let src = '<!DOCTYPE html>\n' + document.documentElement.outerHTML;
  // Web đã tách css/js ra file riêng: nhúng lại vào để file xuất ra chạy độc lập
  const get = async p => { const r = await fetch(p, { cache: 'no-store' }); if (!r.ok) throw new Error(`Không đọc được ${p} (${r.status})`); return r.text(); };
  for (const m of [...src.matchAll(/<link rel="stylesheet" href="(css\/[^"]+)">/g)]) { const css = await get(m[1]); src = src.replace(m[0], () => `<style>\n${css}</style>`); }
  for (const m of [...src.matchAll(/<script src="(js\/[^"]+)"><\/script>/g)]) { const js = await get(m[1]); src = src.replace(m[0], () => `<script>\n${js}<\/script>`); }
  src = src.replace(/const BUILTIN_PUB_DECKS = \[[\s\S]*?\];/, `const BUILTIN_PUB_DECKS = ${JSON.stringify(list, null, 2)};`);
  const blob = new Blob([src], { type: 'text/html;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'index.html';
  a.click();
  URL.revokeObjectURL(a.href);
}
$('#bExportHtml').onclick = async () => {
  try { await exportPublishedHtml(); } catch (e) { return uiAlert('Chưa xuất được file', e.message); }
  uiAlert('Đã xuất file index.html', 'Tệp HTML đã đóng gói bộ đề mẫu. Bộ đề cộng đồng được đọc trực tiếp từ Supabase; quyền quản trị cần đăng nhập.');
};

const Decks={
  KEY:'qz.decks',
  cache:null,
  async init(){
    this.cache=await BigStore.get(this.KEY,[]);
    return this.cache;
  },
  all(){return this.cache!==null?this.cache:Store.get(this.KEY,[])},
  async save(){
    const a=this.all().filter(d=>d.name!==deck.name);
    a.unshift(JSON.parse(JSON.stringify(deck)));
    this.cache=a;
    await BigStore.set(this.KEY,a);
  },
  async del(i){
    const a=this.all();
    a.splice(i,1);
    this.cache=a;
    await BigStore.set(this.KEY,a);
  }
};
// Bảng xếp hạng chỉ nhận ván chơi đặt thời gian mỗi câu DƯỚI mức này (giây)
const LB_MAX_SEC=30; // chỉ giới hạn câu trắc nghiệm; câu Đúng/Sai chọn thời gian nào cũng được xếp hạng
function updateSecLbHint(){
 const set=(id,ok,max)=>{const h=$(id);if(!h)return;h.textContent=ok?'🏆 Có ghi bảng xếp hạng':`⚠️ Không ghi bảng xếp hạng (cần dưới ${max} giây)`;h.style.color=ok?'':'var(--warn)'};
 set('#secLbHint',+$('#sec').value<LB_MAX_SEC,LB_MAX_SEC);const t=$('#secTfLbHint');if(t)t.textContent='🏆 Mức nào cũng được xếp hạng'}
$('#sec').addEventListener('change',updateSecLbHint);$('#secTf').addEventListener('change',updateSecLbHint);updateSecLbHint();
const LB={
  rows:null,ok:false,err:'',sel:'',last:'',
  get:()=>Store.get('qz.lb',[]),
  add(e){
    const a=this.get();a.push(e);
    a.sort((x,y)=>y.score-x.score||x.time-y.time);
    Store.set('qz.lb',a.slice(0,100));
    this.last=e.deck||'';this.sel=this.last;
    if(e.bot)return;
    Supa.lbAdd({deck_name:e.deck||'(không tên)',name:String(e.name||'Ẩn danh').slice(0,30),score:Math.round(e.score),time_sec:Math.round(e.time),correct:e.ok??null,total:e.sc??null,sec_per_q:e.sec})
      .then(()=>this.load()).catch(err=>console.warn('Không gửi được điểm lên bảng xếp hạng:',err.message));
  },
  async load(){
    try{this.rows=await Supa.api('quiz_leaderboard?select=deck_name,name,score,time_sec,correct,total&order=score.desc,time_sec.asc&limit=500');this.ok=true;this.err=''}
    catch(e){this.ok=false;this.err=e.message;console.warn('Bảng xếp hạng online chưa sẵn sàng:',e.message)}
    this.render();
  },
  render(){$$('.lbbox').forEach(b=>b.innerHTML=this.html())},
  html(){
    const src=this.ok&&this.rows?this.rows.map(r=>({deck:r.deck_name,name:r.name,score:r.score,time:r.time_sec,ok:r.correct,sc:r.total})):this.get().filter(r=>!r.bot);
    const N=d=>d||'(không tên)',decks=[...new Set(src.map(r=>N(r.deck)))];
    if(!decks.includes(this.sel))this.sel=decks.includes(N(this.last))?N(this.last):decks[0];
    const list=src.filter(r=>N(r.deck)===this.sel).sort((x,y)=>y.score-x.score||x.time-y.time).slice(0,25);
    const note=this.ok?'<p class="mut">🟢 Bảng xếp hạng chung, mọi người chơi cùng bộ đề đều thấy.</p>':'<p class="mut">⚠️ Chưa kết nối bảng xếp hạng online, đang hiện điểm lưu trên thiết bị này.'+(this.err?`<br><small>Lý do: ${esc(this.err)}</small>`:'')+'</p>';
    const selector=decks.length?`<select class="lbsel" aria-label="Chọn bộ đề">${decks.map(d=>`<option value="${esc(d)}" ${d===this.sel?'selected':''}>${esc(d)}</option>`).join('')}</select>`:'';
    if(!list.length)return note+selector+'<p class="mut">Chưa có ai trên bảng xếp hạng. Hãy là người đầu tiên!</p>';
    const medal=['🥇','🥈','🥉'];
    return note+selector+
     '<table><tr><th>#</th><th>Tên</th><th>Điểm</th><th>Đúng</th><th>Thời gian</th></tr>'+
     list.map((e,i)=>`<tr><td>${medal[i]||i+1}</td><td>${esc(e.name)}</td><td><b>${e.score}</b></td><td>${e.sc?e.ok+'/'+e.sc:'–'}</td><td>${e.time}s</td></tr>`).join('')+'</table>';
  }
};
document.addEventListener('change',e=>{const select=e.target.closest&&e.target.closest('select.lbsel');if(select){LB.sel=select.value;LB.render()}});

