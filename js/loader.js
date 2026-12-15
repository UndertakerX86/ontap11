"use strict";
/* ===== Mô-đun 1: Tải & đọc tệp (Bắt màu đỏ chuẩn cho cả PDF & DOCX) ===== */
const WORKER="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
function medianNum(a){a=a.filter(Number.isFinite).sort((x,y)=>x-y);return a.length?a[a.length>>1]:0}
function quantileNum(a,q=.75){a=a.filter(Number.isFinite).sort((x,y)=>x-y);return a.length?a[Math.min(a.length-1,Math.floor(a.length*q))]:0}
function isRedCssColor(c){
 if(!c)return false;
 c=c.trim().toLowerCase();
 if(['red','darkred','crimson','firebrick','maroon','indianred','tomato','orangered'].includes(c))return true;
 let r=0,g=0,b=0;
 if(c.startsWith('#')){
  let h=c.slice(1);
  if(h.length===3)h=h.split('').map(x=>x+x).join('');
  if(h.length>=6){r=parseInt(h.slice(0,2),16);g=parseInt(h.slice(2,4),16);b=parseInt(h.slice(4,6),16);}
 }else if(c.startsWith('rgb')){
  const m=c.match(/[\d.]+/g);
  if(m&&m.length>=3){r=+m[0];g=+m[1];b=+m[2];}
 }
 return r>120 && (r-g)>50 && (r-b)>50;
}

const FIGURES_ON=false;
const Loader={
 async read(file,prog){
  const ext=file.name.split('.').pop().toLowerCase();
  if(ext==='txt')return{text:await file.text(),empty:[]};
  const buf=await file.arrayBuffer();
  if(ext==='docx'){
   if(!window.mammoth)throw Error('lib');
   const res=await mammoth.convertToHtml({arrayBuffer:buf},{
    styleMap:["r[style-name*='Red'] => span.red-ans:fresh"]
   });
   const div=document.createElement('div');
   div.innerHTML=res.value;
   const lines=[];
   const walk=(node,redParent)=>{
    if(node.nodeType===3){
     const txt=node.nodeValue;
     if(txt.trim())lines.push((redParent?RED_MARK:'')+txt);
     else lines.push(txt);
     return;
    }
    if(node.nodeType!==1)return;
    const tag=node.tagName;
    const styleColor=node.style&&node.style.color;
    const attrColor=node.getAttribute('color');
    const isRed=redParent||node.classList.contains('red-ans')||isRedCssColor(styleColor)||isRedCssColor(attrColor);
    const isBlock=/^(P|DIV|LI|TR|H[1-6]|BR)$/.test(tag);
    if(tag==='BR'){lines.push('\n');return;}
    for(const ch of node.childNodes)walk(ch,isRed);
    if(isBlock)lines.push('\n');
   };
   walk(div,false);
   const rawText=lines.join('').split('\n').map(ln=>{
    if(ln.includes(RED_MARK))return RED_MARK+ln.split(RED_MARK).join('');
    return ln;
   }).join('\n');
   return{text:rawText,empty:[]};
  }
  if(ext==='pdf'){
   if(!window.pdfjsLib)throw Error('lib');
   pdfjsLib.GlobalWorkerOptions.workerSrc=WORKER;
   const pdf=await pdfjsLib.getDocument({data:buf}).promise;let text='',empty=[],ocr=[],imgs=[];
   for(let p=1;p<=pdf.numPages;p++){
    const page=await pdf.getPage(p),c=await page.getTextContent();
    await Loader.colors(page,c.items);
    // Tự gắn hình (đồ thị, hình vẽ) tạm tắt vì chưa ổn định; bật lại: FIGURES_ON=true
    if(FIGURES_ON)try{await Loader.figures(page,c.items,imgs)}catch(e){console.warn('Không cắt được hình trang',p,e)}
    const t=Loader.pdfText(c.items);
    let t2=t;
    if(t.replace(/\s/g,'').length<15){try{$('#ptxt').textContent=`Trang ${p}/${pdf.numPages} không có lớp chữ, đang nhận dạng bằng OCR (lần đầu có thể mất vài chục giây)…`;t2=await Loader.ocr(page);ocr.push(p)}catch(e){console.warn(e)}if(t2.replace(/\s/g,'').length<15)empty.push(p)}
    text+=t2+'\n';prog(p/pdf.numPages)}
   if(Loader.w){try{await Loader.w.terminate()}catch(e){}Loader.w=null}
   return{text,empty,ocr,imgs}}
  throw Error('type')
 },
 // Ảnh trong trang (đồ thị, hình vẽ): cắt từ bản vẽ trang rồi chèn dấu \x02IMGn\x02 ở giữa chiều cao ảnh,
 // để Parser gắn ảnh vào câu hỏi nằm cạnh nó. Bỏ ảnh nhỏ (logo, biểu tượng).
 async figures(page,items,imgs){
  const ol=await page.getOperatorList(),O=pdfjsLib.OPS,boxes=[];let ctm=[1,0,0,1,0,0];const st=[];
  const mul=(a,b)=>[a[0]*b[0]+a[2]*b[1],a[1]*b[0]+a[3]*b[1],a[0]*b[2]+a[2]*b[3],a[1]*b[2]+a[3]*b[3],a[0]*b[4]+a[2]*b[5]+a[4],a[1]*b[4]+a[3]*b[5]+a[5]];
  ol.fnArray.forEach((f,i)=>{
   if(f===O.save)st.push(ctm);else if(f===O.restore)ctm=st.pop()||ctm;else if(f===O.transform)ctm=mul(ctm,ol.argsArray[i]);
   else if(f===O.paintImageXObject||f===O.paintJpegXObject||f===O.paintInlineImageXObject){
    const xs=[ctm[4],ctm[4]+ctm[0],ctm[4]+ctm[2],ctm[4]+ctm[0]+ctm[2]],ys=[ctm[5],ctm[5]+ctm[1],ctm[5]+ctm[3],ctm[5]+ctm[1]+ctm[3]];
    const b={x0:Math.min(...xs),x1:Math.max(...xs),y0:Math.min(...ys),y1:Math.max(...ys)};
    if(b.x1-b.x0>=40&&b.y1-b.y0>=30)boxes.push(b);
   }});
  if(!boxes.length)return;
  const sc=2,vp=page.getViewport({scale:sc}),cv=document.createElement('canvas');cv.width=Math.ceil(vp.width);cv.height=Math.ceil(vp.height);
  await page.render({canvasContext:cv.getContext('2d'),viewport:vp}).promise;
  const fh=Math.max(...items.map(it=>it.height||0),10);
  for(const b of boxes){
   const m=3,[x0,y0]=vp.convertToViewportPoint(b.x0-m,b.y1+m),[x1,y1]=vp.convertToViewportPoint(b.x1+m,b.y0-m);
   const w=Math.round(x1-x0),h=Math.round(y1-y0),k=Math.min(1,640/w),out=document.createElement('canvas');
   out.width=Math.round(w*k);out.height=Math.round(h*k);const o=out.getContext('2d');o.fillStyle='#fff';o.fillRect(0,0,out.width,out.height);
   o.drawImage(cv,Math.round(x0),Math.round(y0),w,h,0,0,out.width,out.height);
   items.push({str:`\x02IMG${imgs.length}\x02`,transform:[1,0,0,1,b.x1,(b.y0+b.y1)/2],width:1,height:fh});
   imgs.push(out.toDataURL('image/jpeg',.85));
  }
 },
 async ocr(page){
  if(!window.Tesseract){await new Promise((ok,no)=>{const sc=document.createElement('script');sc.src='https://cdnjs.cloudflare.com/ajax/libs/tesseract.js/5.0.5/tesseract.min.js';sc.onload=ok;sc.onerror=()=>no(Error('ocrlib'));document.head.appendChild(sc)})}
  if(!Loader.w)Loader.w=await Tesseract.createWorker('vie');
  const vp=page.getViewport({scale:2.5}),cv=document.createElement('canvas');
  cv.width=Math.ceil(vp.width);cv.height=Math.ceil(vp.height);
  const ctx=cv.getContext('2d',{willReadFrequently:true});
  ctx.fillStyle='#fff';ctx.fillRect(0,0,cv.width,cv.height);
  await page.render({canvasContext:ctx,viewport:vp}).promise;
  const W=cv.width,px=ctx.getImageData(0,0,W,cv.height).data;
  const{data}=await Loader.w.recognize(cv);
  const ws=(data.words||[]).filter(w=>w.text.trim()).map(w=>{
   const b=w.bbox;let ink=0,rd=0;
   for(let y=Math.max(0,b.y0);y<b.y1;y++)for(let x=Math.max(0,b.x0);x<b.x1;x++){
    const i=(y*W+x)*4,r=px[i],g=px[i+1],bl=px[i+2];
    if(r>230&&g>230&&bl>230)continue;ink++;
    if(r>115&&(r-g)>45&&(r-bl)>45&&r>g*1.4&&r>bl*1.4)rd++;
   }
   return{text:w.text.trim(),x0:b.x0,y0:b.y0,y1:b.y1,red:ink>4&&rd/ink>=0.2};
  });
  const hs=ws.map(w=>w.y1-w.y0).sort((a,b)=>a-b),mh=quantileNum(hs,.75)||20;
  ws.sort((a,b)=>(a.y0+a.y1)-(b.y0+b.y1));
  const rows=[];
  ws.forEach(w=>{const yc=(w.y0+w.y1)/2,r=rows[rows.length-1];
   if(r&&Math.abs(yc-r.yc)<mh*.85){r.w.push(w);r.yc=(r.yc*(r.w.length-1)+yc)/r.w.length}else rows.push({yc,w:[w]})});
  return rows.map(r=>Loader.ocrLine(r.w)).join('\n');
 },
 ocrLine(words){
  const rowH=quantileNum(words.map(w=>w.y1-w.y0),.75)||medianNum(words.map(w=>w.y1-w.y0)),main=words.filter(w=>w.y1-w.y0>=rowH*.82),small=words.filter(w=>w.y1-w.y0<rowH*.82),baseline=medianNum(main.map(w=>(w.y0+w.y1)/2)),used=new Set(),fractions=[];
  for(const top of small.filter(w=>(w.y0+w.y1)/2<baseline-rowH*.14)){
   const topY=(top.y0+top.y1)/2;
   const pair=small.filter(w=>w!==top&&!used.has(w)&&(w.y0+w.y1)/2>baseline+rowH*.14).map(w=>({w,overlap:Math.max(0,Math.min(top.x1,w.x1)-Math.max(top.x0,w.x0)),center:Math.abs((top.x0+top.x1-w.x0-w.x1)/2),mid:Math.abs((topY+(w.y0+w.y1)/2)/2-baseline),dy:(w.y0+w.y1)/2-topY})).filter(x=>x.overlap>=Math.min(top.x1-top.x0,x.w.x1-x.w.x0)*.45&&x.center<=rowH*.55&&x.mid<=rowH*.25&&x.dy<=rowH*1.25).sort((x,y)=>x.mid-y.mid||y.overlap-x.overlap)[0];
   if(!pair)continue;
   const left=Math.min(top.x0,pair.w.x0),scriptPair=main.some(w=>/[A-Za-zΑ-Ωα-ω]$/.test(w.text.trim())&&w.x1<=left+rowH*.12&&left-w.x1<=rowH*.45);
   if(scriptPair)continue;
   used.add(top);used.add(pair.w);fractions.push({text:`(${top.text}/${pair.w.text})`,x0:left,x1:Math.max(top.x1,pair.w.x1),y0:baseline-rowH/2,y1:baseline+rowH/2,red:top.red||pair.w.red});
  }
  const tokens=[];
  for(const w of [...words.filter(w=>!used.has(w)),...fractions].sort((a,b)=>Math.abs(a.x0-b.x0)>.12*rowH?a.x0-b.x0:Math.abs((a.y0+a.y1)/2-baseline)-Math.abs((b.y0+b.y1)/2-baseline))){
   if(fractions.includes(w)){tokens.push({...w});continue}
   const prev=tokens[tokens.length-1],h=w.y1-w.y0,gap=prev?w.x0-prev.x1:Infinity;
   if(prev&&h<rowH*.82&&gap<Math.max(5,rowH*.55)){
    if(w.y1<prev.y1-rowH*.12){prev.text+='^'+w.text;prev.scriptEnd=Math.max(prev.scriptEnd||prev.x1,w.x1);continue}
    if(w.y0>prev.y0+rowH*.12){prev.text+='_'+w.text;prev.scriptEnd=Math.max(prev.scriptEnd||prev.x1,w.x1);continue}
   }
   tokens.push({...w});
  }
  tokens.forEach(w=>{if(w.scriptEnd)w.x1=Math.max(w.x1,w.scriptEnd)});
  return tokens.map(w=>(w.red?RED_MARK:'')+normalizePhysicsText(w.text)).join(' ');
 },
 pdfText(items){
  const raw=items.filter(it=>it.str&&it.str.trim()).map(it=>({...it,x0:it.transform[4],y:it.transform[5],x1:it.transform[4]+it.width,h:it.height||10}));
  if(!raw.length)return'';
  const fontH=quantileNum(raw.map(it=>it.h),.75)||10,rows=[];
  // Gộp các mẩu chữ NHỎ liền nhau trên cùng một dòng (vd tử số "λ" + ".a" -> "λ.a"),
  // để cả cụm được ghép đúng vào phân số thay vì bị bỏ rơi lên dòng khác.
  const a=[];
  for(const it of [...raw].sort((p,q)=>q.y-p.y||p.x0-q.x0)){
   const prev=a[a.length-1],small=it.h<fontH*.97;
   if(prev&&prev._small&&small&&Math.abs(prev.y-it.y)<=.6&&Math.abs(prev.h-it.h)<=1&&it.x0-prev.x1<=fontH*.25&&it.x0>=prev.x1-fontH*.2&&!/\s/.test(it.str.trim()+prev.str.trim())){
    prev.str=prev.str.trim()+it.str.trim();prev.x1=Math.max(prev.x1,it.x1);prev.width=prev.x1-prev.x0;prev.ink=(prev.ink||0)+(it.ink||0);prev.rd=(prev.rd||0)+(it.rd||0);prev.hl=Math.max(prev.hl||0,it.hl||0);continue}
   a.push({...it,_small:small});
  }
  a.sort((x,y)=>y.y-x.y||x.x0-y.x0).forEach(it=>{let row=rows.find(r=>Math.abs(r.y-it.y)<=Math.max(1.2,fontH*.18));if(!row){row={y:it.y,items:[]};rows.push(row)}row.items.push(it);row.y=medianNum(row.items.map(x=>x.y))});
  // PDF text layers often encode a stacked fraction as two ordinary text items
  // on separate baselines. Rejoin the pair at the formula row between them.
  const consumed=new Set();
  for(const top of a){
   if(consumed.has(top)||top.str.trim().length>5||/\s/.test(top.str.trim()))continue;
   for(const bottom of a){
    if(bottom===top||consumed.has(bottom)||bottom.str.trim().length>5||/\s/.test(bottom.str.trim())||top.y<=bottom.y)continue;
    const dy=top.y-bottom.y;if(dy<fontH*.22||dy>fontH*1.3)continue;
    const overlap=Math.max(0,Math.min(top.x1,bottom.x1)-Math.max(top.x0,bottom.x0));
    const minWidth=Math.min(top.x1-top.x0,bottom.x1-bottom.x0),center=Math.abs((top.x0+top.x1-bottom.x0-bottom.x1)/2);
    if(overlap<minWidth*.45||center>fontH*.55)continue;
    const mid=(top.y+bottom.y)/2,row=rows.map(r=>({r,d:Math.abs(r.y-mid)})).filter(x=>x.d<=fontH*.3&&x.r.items.some(it=>it!==top&&it!==bottom)).sort((x,y)=>x.d-y.d)[0]?.r;
    if(!row)continue;
    // Cặp chỉ số trên+dưới (x₁²) nằm sát nhau; tử/mẫu phân số cách nhau gần một dòng -> không phải chỉ số
    const left=Math.min(top.x0,bottom.x0),scriptPair=dy<fontH*.9&&row.items.some(it=>it!==top&&it!==bottom&&/[A-Za-zΑ-Ωα-ω]$/.test(it.str.trim())&&it.x1<=left+fontH*.12&&left-it.x1<=fontH*.45);
    if(scriptPair)continue;
    const right=Math.max(top.x1,bottom.x1),ink=(top.ink||0)+(bottom.ink||0),rd=(top.rd||0)+(bottom.rd||0);
    row.items.push({...top,str:`(${top.str.trim()}/${bottom.str.trim()})`,transform:[1,0,0,1,left,row.y],x0:left,x1:right,width:right-left,h:fontH,ink,rd,y:row.y,_fraction:true});
    consumed.add(top);consumed.add(bottom);break;
   }
  }
  for(const row of rows)row.items=row.items.filter(it=>!consumed.has(it));
  // Join raised/lowered glyphs to their base even when the PDF keeps them at
  // the same font size and places them on a nearby baseline.
  for(const row of rows){
   for(const it of [...row.items]){
    if(it.str.trim().length>5||/\s/.test(it.str.trim())||it._fraction)continue;
    // Gốc là chữ cái (d₂, v²) — hoặc là số/ngoặc nếu mẩu nhỏ nằm CAO hơn (số mũ: 3.10⁸, (a+b)²)
    const candidates=rows.filter(other=>other!==row&&Math.abs(other.y-row.y)<=fontH*.48).flatMap(other=>other.items.filter(base=>/[A-Za-zΑ-Ωα-ω]$/.test(base.str.trim())||(/[\d)]$/.test(base.str.trim())&&row.y>other.y&&it.h<fontH*.9)).map(base=>({other,base,gap:it.x0-(base.x0+base.width)}))).filter(x=>x.gap>=-fontH*.18&&x.gap<=fontH*.55).sort((x,y)=>Math.abs(x.other.y-row.y)-Math.abs(y.other.y-row.y));
    if(candidates.length){const target=candidates[0];target.other.items.push(it);row.items=row.items.filter(x=>x!==it)}
   }
  }
  return this.columnLines(rows.filter(r=>r.items.length).sort((x,y)=>y.y-x.y),fontH).join('\n');
 },
 // Đáp án xếp nhiều cột (A cạnh B, C cạnh D): phần chữ bị xuống dòng của A nằm ở hàng dưới,
 // đọc theo hàng ngang sẽ bị dính vào cuối B. Gom phần xuống dòng về đúng cột của nó.
 columnLines(rows,fontH){
  const out=[],isMarker=it=>/^\s*\*?[A-F][.)](\s|$)/.test(it.str),startsQ=r=>/^\s*(Câu|Question|Bài)\s*\d/i.test([...r.items].sort((a,b)=>a.x0-b.x0).map(i=>i.str).join(''));
  for(let i=0;i<rows.length;i++){
   const r=rows[i];
   // Các đáp án cùng một hàng nhưng lệch nhau vài điểm ảnh (A,C cao hơn B,D chút xíu) bị tách thành 2 hàng:
   // gom lại thành một cụm để giữ đúng thứ tự A, B, C, D.
   const cluster=[r];
   if(r.items.some(isMarker))while(i+cluster.length<rows.length){const n=rows[i+cluster.length];if(r.y-n.y<=fontH*.5&&n.items.some(isMarker))cluster.push(n);else break}
   const marks=cluster.flatMap(c=>c.items.filter(isMarker)).sort((a,b)=>a.x0-b.x0);
   const cols=marks.filter((m,k)=>k===0||m.x0-marks[k-1].x0>fontH*3).map(m=>m.x0);
   if(cols.length<2){out.push(this.mathLine(r.items,r.y,fontH));continue}
   i+=cluster.length-1;
   const colOf=it=>{let c=0;cols.forEach((x,k)=>{if(it.x0>=x-fontH*.5)c=k});return c};
   const groups=cols.map(()=>[]);
   const add=(row)=>{const parts=cols.map(()=>[]);row.items.forEach(it=>parts[colOf(it)].push(it));parts.forEach((p,k)=>{if(p.some(it=>it.str.trim()))groups[k].push(this.mathLine(p,row.y,fontH))})};
   // phần trước cột đầu tiên (vd "Câu 3." cùng hàng) giữ nguyên
   const lead=r.items.filter(it=>it.x0<cols[0]-fontH*.5);
   if(lead.length)out.push(this.mathLine(lead,r.y,fontH));
   add({y:r.y,items:r.items.filter(it=>!lead.includes(it))});
   cluster.slice(1).forEach(c=>add(c));
   let prevY=Math.min(...cluster.map(c=>c.y));
   while(i+1<rows.length){
    const n=rows[i+1];
    const fits=n.items.every(it=>{const k=colOf(it);return k+1>=cols.length||it.x0+(it.width||0)<=cols[k+1]+fontH*.3});
    const txt=[...n.items].sort((a,b)=>a.x0-b.x0).map(x=>x.str).join('').trim();
    if(prevY-n.y>fontH*2.2||!fits||startsQ(n)||n.items.some(isMarker)||/^(Phần|PHẦN|Part|[IVX]+\.|Đọc|Dọc|Lời giải|Giải thích|Đáp án)/u.test(txt))break;
    add(n);prevY=n.y;i++;
   }
   groups.forEach(g=>{if(g.length)out.push(g.join(' '))});
  }
  return out;
 },
 mathLine(items,baseline,fontH){
  const small=items.filter(it=>it.h<fontH*.82||Math.abs(it.y-baseline)>fontH*.16),used=new Set(),synthetic=[];
  for(const top of small.filter(it=>it.y>baseline+fontH*.16)){
   const bottom=small.filter(it=>!used.has(it)&&it!==top&&it.y<baseline-fontH*.16)
    .map(it=>({it,overlap:Math.max(0,Math.min(top.x1,it.x1)-Math.max(top.x0,it.x0)),center:Math.abs((top.x0+top.x1-it.x0-it.x1)/2),mid:Math.abs((top.y+it.y)/2-baseline),dy:top.y-it.y}))
    .filter(x=>x.overlap>=Math.min(top.x1-top.x0,x.it.x1-x.it.x0)*.45&&x.center<=fontH*.55&&x.mid<=fontH*.28&&x.dy<=fontH*1.25)
    .sort((x,y)=>x.mid-y.mid||y.overlap-x.overlap);
   const pair=bottom[0];if(!pair||used.has(top))continue;
   const fracLeft=Math.min(top.x0,pair.it.x0);
   const isScriptPair=(top.y-pair.it.y)<fontH*.9&&items.some(it=>it.h>=fontH*.82&&/[A-Za-zΑ-Ωα-ω]$/.test(it.str.trim())&&it.x1<=fracLeft+fontH*.12&&fracLeft-it.x1<=fontH*.45&&Math.abs(it.y-baseline)<=fontH*.16);
   if(isScriptPair)continue;
   const lo=pair.it;used.add(top);used.add(lo);
   const tx=top.str.trim(),lx=lo.str.trim(),x0=Math.min(top.x0,lo.x0),x1=Math.max(top.x1,lo.x1);
   const ink=(top.ink||0)+(lo.ink||0),rd=(top.rd||0)+(lo.rd||0);
   synthetic.push({...top,str:`(${tx}/${lx})`,transform:[1,0,0,1,x0,baseline],x0,x1,width:x1-x0,h:fontH,ink,rd,y:baseline,_fraction:true});
  }
  let tokens=items.filter(it=>!used.has(it)).map(it=>({...it,str:it.str.trim()})).concat(synthetic);
  const base=tokens.filter(it=>!it._fraction&&it.h>=fontH*.82&&Math.abs(it.y-baseline)<=fontH*.16).sort((x,y)=>x.x0-y.x0);
  const attached=new Set(),suffixes=new Map(),suffixEnds=new Map();
  for(const it of tokens.filter(x=>(x.h<fontH*.82||Math.abs(x.y-baseline)>fontH*.16)&&!used.has(x)).sort((x,y)=>x.x0-y.x0)){
   const candidates=base.map(b=>({b,gap:it.x0-b.x1,dist:Math.abs(it.x0-b.x1)})).filter(x=>x.gap>=-fontH*.18&&x.gap<=fontH*.55).sort((x,y)=>x.dist-y.dist);
   const target=candidates[0];if(!target)continue;
   const dx=it.y-baseline,script=/^max$/i.test(it.str)&&/[Vv]$/.test(target.b.str.trim())?'_':dx>fontH*.16?'^':dx<-fontH*.16?'_':'';
   if(script){if(!suffixes.has(target.b))suffixes.set(target.b,[]);suffixes.get(target.b).push({order:script.startsWith('_')?0:1,text:script+it.str});suffixEnds.set(target.b,Math.max(suffixEnds.get(target.b)||target.b.x1,it.x1));attached.add(it)}
  }
  for(const [b,scripts] of suffixes){b.str+=scripts.sort((x,y)=>x.order-y.order).map(x=>x.text).join('');b.x1=Math.max(b.x1,suffixEnds.get(b)||b.x1)}
  tokens=tokens.filter(it=>!attached.has(it)).sort((x,y)=>x.x0-y.x0);
  let s='',end=null;
  for(const it of tokens){
   if(!it.str)continue;
   if(end!==null&&!s.endsWith(' ')&&!/^[\s.,;:!?)\]]/.test(it.str)&&it.x0-end>Math.max(1,(it.h||fontH)*.12))s+=' ';
   const isRedItem=(it.ink>4 && (it.rd/it.ink)>=0.20)||it.hl>=.35; // chữ đỏ hoặc tô dạ quang = đáp án
   s+=(isRedItem?RED_MARK:'')+normalizePhysicsText(it.str);
   end=it.x1;
  }
  return fixViSplits(s);
 },
 async colors(page,items){
  try{
   const vp=page.getViewport({scale:1.8}),cv=document.createElement('canvas');
   cv.width=Math.ceil(vp.width);cv.height=Math.ceil(vp.height);
   const ctx=cv.getContext('2d',{willReadFrequently:true});
   ctx.fillStyle='#fff';ctx.fillRect(0,0,cv.width,cv.height);
   await page.render({canvasContext:ctx,viewport:vp}).promise;
   const W=cv.width,H=cv.height,d=ctx.getImageData(0,0,W,H).data;
   for(const it of items){
    if(!it.str.trim())continue;
    const m=pdfjsLib.Util.transform(vp.transform,it.transform),h=Math.hypot(m[2],m[3])||12;
    const x0=Math.max(0,Math.floor(m[4]-2));
    const x1=Math.min(W,Math.ceil(m[4]+it.width*vp.scale+2));
    const y0=Math.max(0,Math.floor(m[5]-h*.85));
    const y1=Math.min(H,Math.ceil(m[5]+h*.22));
    let ink=0,rd=0,hl=0;
    for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
     const i=(y*W+x)*4,r=d[i],g=d[i+1],b=d[i+2];
     if(r>230&&g>230&&b>230)continue;
     ink++;
     if(r>115 && (r-g)>45 && (r-b)>45 && r>g*1.4 && r>b*1.4)rd++;
     // nền tô dạ quang (vàng / xanh lá / xanh lơ): sáng, rực màu — khác chữ đỏ
     else if(g>180&&Math.max(r,g,b)-Math.min(r,g,b)>110)hl++;
    }
    it.ink=ink;it.rd=rd;it.hl=hl/Math.max(1,(x1-x0)*(y1-y0));
   }
  }catch(e){}
 }
};

