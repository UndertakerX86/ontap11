"use strict";
/* ===== Mô-đun 5: Gacha ===== */
const RAR=[{n:'Thường',c:'#8a94a6'},{n:'Hiếm',c:'#3b82f6'},{n:'Sử thi',c:'#a855f7'},{n:'Huyền thoại',c:'#f59e0b'}];
const ITEMS=[
{r:0,e:'💰',n:'Túi điểm nhỏ',d:'+30 điểm ngay',p:35,f:g=>g.score+=30},
{r:0,e:'⏳',n:'Đồng hồ cát',d:'+5 giây cho câu kế tiếp (tối đa +10 giây)',p:25,f:g=>g.bonusT=Math.min(10,g.bonusT+5)},
{r:1,e:'✖️',n:'Nhân đôi',d:'×2 điểm câu kế tiếp nếu đúng',p:18,f:g=>g.mult=Math.max(g.mult,2)},
{r:1,e:'🪙',n:'Rương vàng',d:'+80 điểm ngay',p:10,f:g=>g.score+=80},
{r:2,e:'🛡️',n:'Khiên thần',d:'Chặn 1 lần bị trừ điểm (tối đa 1)',p:8,f:g=>g.shield=1},
{r:3,e:'🌟',n:'Ngôi sao huyền thoại',d:'×3 điểm câu kế tiếp nếu đúng',p:4,f:g=>g.mult=3}];
$('#gtab').innerHTML=ITEMS.map(i=>`<tr><td style="color:${RAR[i.r].c};font-weight:700">${RAR[i.r].n}</td><td>${i.e} ${i.n}</td><td>${i.d}</td><td>${i.p}%</td></tr>`).join('');
function gacha(done){
 const ov=$('#gacha'),box=$('#gbox');ov.hidden=false;box.style.setProperty('--rc','var(--bd)');
 box.innerHTML='<div class="gift" aria-hidden="true">🎁</div><h2>Đang mở quà…</h2>';beep([440,520,620]);
 setTimeout(()=>{let r=Math.random()*100,it=ITEMS[0];for(const i of ITEMS){if((r-=i.p)<0){it=i;break}}
  it.f(G);box.style.setProperty('--rc',RAR[it.r].c);beep(it.r>1?[660,880,1100,1320]:[660,880]);
  box.innerHTML=`<div class="spark" aria-hidden="true">✨✨✨</div><div class="pop" style="font-size:4rem">${it.e}</div><h2>${it.n}</h2><b style="color:${RAR[it.r].c}">${RAR[it.r].n}</b><p>${it.d}</p><button class="btn" id="gget">Nhận!</button>`;
  $('#gget').focus();$('#gget').onclick=()=>{ov.hidden=true;done()};hud()},RM?200:1500)}

