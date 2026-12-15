"use strict";
/* ===== Mô-đun 2: Trích xuất câu hỏi ===== */
// PDF xuất từ Word hay vẽ nguyên âm có dấu (ộ, ề, ả…) bằng font phụ kèm khoảng trống giả: "đ ộ", "truy ền", "giả m".
// Ghép lại theo cấu tạo âm tiết tiếng Việt; chỉ ghép khi một nửa không thể là một từ đứng riêng.
const VI_TONED='àáảãạằắẳẵặầấẩẫậèéẻẽẹềếểễệìíỉĩịòóỏõọồốổỗộờớởỡợùúủũụừứửữựỳýỷỹỵăâêôơưđ';
// từ đứng riêng bắt đầu bằng nguyên âm có dấu: đứng sau chữ cái đơn thì không phải mảnh vần bị tách
const VI_WORDS=new Set('ở ấy ứng ước ổn ăn ẩn ấn ống ông ơi ốm ấm ẩm ồ ừ ạ ủ ý ít ích ảnh ánh áo ăng ấp ẩu ếch ồn ở. ấy.'.split(' '));
function fixViSplits(s){
 const C='(?:ngh|ng|nh|ch|gh|gi|kh|ph|th|tr|qu|[bcdđghklmnpqrstvx])',T='['+VI_TONED.slice(0,-7)+'ăâêôơư]',W='[a-zđ'+VI_TONED+']';
 return s
  // phụ âm đầu đứng trơ trọi + phần vần bắt đầu bằng nguyên âm có dấu: "đ ộ" → "độ", "t ần" → "tần"
  // (không ghép khi phần sau tự là một từ: "vật m ở", "x ứng với", "k ở đây")
  .replace(new RegExp('(^|[\\s(“"])(ngh|ng|nh|ch|gh|gi|kh|ph|th|tr|qu|[bcdđghklmnpqrstvx]) (?='+T+')(?=('+W+'+))','gu'),(m,a,c,rest)=>VI_WORDS.has(rest.toLowerCase())?m:a+c)
  // nguyên âm đôi bị cắt đôi: "truy ền", "đi ện", "bi ểu" (iê/yê), "bư ớc", "lư ợng" (ươ), "thu ốc" (uô)
  // (chỉ khi trước nguyên âm bị cắt là phụ âm: "thu ốc" ghép, "đầu ông" giữ nguyên)
  .replace(new RegExp('(^|[^a-zđ'+VI_TONED+'])('+C+'(?:i|y|uy)) (?=[êềếểễệ]'+W+')','giu'),'$1$2')
  .replace(new RegExp('(^|[^a-zđ'+VI_TONED+'])('+C+'ư) (?=[ơờớởỡợ]'+W+')','giu'),'$1$2')
  .replace(new RegExp('(^|[^a-zđ'+VI_TONED+'])('+C+'u) (?=[ôồốổỗộ]'+W+')','giu'),'$1$2')
  // nguyên âm dấu hỏi + phụ âm/bán âm cuối bị tách: "giả m", "khoả ng", "ả nh", "phả i"
  // (bỏ "y"/"u"/"o" vì là từ hoặc biến đứng riêng: "chỉ y tế"; không ghép khi sau đó là phép tính: "để t = 2s")
  .replace(new RegExp('('+W+'*[ảẳẩẻểỉỏổởủửỷ]) (ng|nh|ch|[mnctpi])(?=[.,;:!?)”"]|$|\\s+[^\\s=<>+\\-−≈≤≥×·/0-9])','gu'),'$1$2');
}
const Parser={
 parse(text,imgs=[]){
  text=normalizePhysicsText(text)
   .replace(/(^|\s)\x01\s*([A-F][.)])/g,'$1*$2')
   .replace(/(^|\s)([A-F][.)])\s*\x01/g,'$1*$2 ')
   .replace(/\r/g,'').replace(/[ \t\u00a0]+/g,' ').replace(/^.*\bPage\s+\d+\s+of\s+\d+[ \t]*$/gim,'').replace(/^[ \t]*(?:trang[ \t]*)?\d+[ \t]*\/[ \t]*\d+[ \t]*$/gim,'');

  let mode='tn',last=0,out='',h,essay=false;
  const hr=/^[ \t]*(?:(?:phần|part)[ \t]+[ivx\d]{1,4}(?=[ \t.:)\-–]|$)[^\n]*|(?:câu hỏi[ \t]*)?(?:trắc nghiệm|tự luận|trả lời ngắn)\b[^\n]*)$/gimu;
  while((h=hr.exec(text))){if(mode==='tn')out+=text.slice(last,h.index);last=h.index+h[0].length;mode=/tự luận|trả lời ngắn/i.test(h[0])?'tl':'tn';if(mode==='tl')essay=true}
  if(mode==='tn')out+=text.slice(last);text=out;

  const qre=/(?:^|\n)\s*(?:Câu|Question|Q)\s*(\d+)\s*[.:)\-]?\s*/giu,che=/(?:^|\n)[ \t]*(?:Đ|D)[ọo]c[^\n]*?câu(?: hỏi)?[ \t]*(\d[^\n]*)/giu,ev=[];let m;
  while((m=qre.exec(text)))ev.push({k:'q',s:m.index,e:qre.lastIndex,n:+m[1]});
  while((m=che.exec(text))){let nums=(m[1].match(/\d+/g)||[]).map(Number);if(nums.length===2&&/đến|–|-/.test(m[1])){const a=[];for(let x=nums[0];x<=nums[1]&&a.length<30;x++)a.push(x);nums=a}ev.push({k:'c',s:m.index,e:che.lastIndex,nums})}
  ev.sort((a,b)=>a.s-b.s);
  let cur=null;const all=[];
  ev.forEach((x,i)=>{
   let body=text.slice(x.e,i+1<ev.length?ev[i+1].s:text.length);const fig=body.match(/\x02IMG(\d+)\x02/);body=body.replace(/\x02IMG\d+\x02/g,'');
   if(x.k==='c'){cur={p:body.replace(/\s+/g,' ').trim(),rem:new Set(x.nums)};return}
   const q=this.tfBlock(body)||this.block(body);
   if(fig&&imgs[+fig[1]])q.img=imgs[+fig[1]];
   if(cur){if(q.type!=='tf'&&cur.rem.has(x.n)){q.ctx=cur.p;cur.rem.delete(x.n);if(!cur.rem.size)cur=null}else cur=null}
   all.push(q);
  });
  const qs=all.filter(q=>q.type==='tf'||q.opts.length>1);
  return{qs,dropped:all.length-qs.length,essay};
 },
 tfBlock(b){
  const rx=/(?:^|\n)[ \t]*\x01?([a-d])[.)][ \t]*/g,hits=[];let m;
  while((m=rx.exec(b))){if(m[1]==='abcd'[hits.length])hits.push({p:m.index,e:rx.lastIndex,mark:m[0].includes(RED_MARK)})}
  if(hits.length<2)return null;
  // Câu Đúng/Sai không có phương án A–F: bỏ dấu "*" do bước tô đỏ gắn nhầm trước chữ in hoa (vd "biên độ bằng *A.")
  const noStar=s=>s.replace(/(^|\s)\*(?=[A-F][.)])/g,'$1');
  const stem=noStar(b.slice(0,hits[0].p).split(RED_MARK).join('').replace(/^\s*(?:Đ|D)[ọo]c[^:\n]*:\s*/iu,'')).replace(/\s+/g,' ').trim();
  const subs=hits.map((h,k)=>{
   const raw=b.slice(h.e,k+1<hits.length?hits[k+1].p:b.length);let t=raw.split(RED_MARK).join(''),ans=null,mm;const r=/[(\[]\s*(Đ|Ð|D|S|Đúng|Sai)\s*[)\]]/giu;
   while((mm=r.exec(t)))ans={m:mm[0],v:/^(Đ|Ð|D|Đúng)$/iu.test(mm[1])};
   if(ans){t=t.replace(ans.m,' ');ans=ans.v}
   else{const r2=tfTailAnswer(t);t=r2.t;ans=r2.ans}
   return{t:noStar(t).replace(/\s+/g,' ').trim(),ans,mark:h.mark||raw.includes(RED_MARK)};
  });
  // ý được tô đỏ/dạ quang = Đúng; câu đã có ý được tô thì ý không tô = Sai
  if(subs.some(x=>x.mark))subs.forEach(x=>{if(x.ans==null)x.ans=x.mark});
  subs.forEach(x=>delete x.mark);
  return{type:'tf',q:stem,subs,opts:[],ans:-1,exp:'',practice:false};
 },
 block(b){
  let ans=-1,exp='';
  const am=b.match(/(?:đáp án(?: đúng)?|answer)\s*[:：\-]?\s*\(?\s*([A-F])(?![\p{L}\d])/iu);
  if(am){ans=L.indexOf(am[1].toUpperCase());b=b.replace(am[0],' ')}
  const em=b.match(/(?:giải thích|lời giải|hướng dẫn giải|ghi chú)\s*[:：]\s*([\s\S]*)$/iu);
  if(em){exp=em[1].split(RED_MARK).join('').replace(/\s+/g,' ').trim();b=b.slice(0,em.index)}
  const rx=/(?:^|\s)(\*?)([A-F])[.)](?:\s+|(?=\p{L}))/gu,hits=[];let m;
  while((m=rx.exec(b))){if(m[2]===L[hits.length])hits.push({p:m.index,e:rx.lastIndex,star:!!m[1]})}
  let stem=b,opts=[],st=0;
  if(hits.length){
   stem=b.slice(0,hits[0].p).split(RED_MARK).join('');
   hits.forEach((h,k)=>{
    let t=b.slice(h.e,k+1<hits.length?hits[k+1].p:b.length);
    const hasRedInside=t.includes(RED_MARK);
    t=t.split(RED_MARK).join('');
    if(/[✓✔]|\(đúng\)/i.test(t)){ans=k;t=t.replace(/[✓✔]|\(đúng\)/gi,'')}
    if(h.star||hasRedInside){ans=k;st++}
    opts.push(t.replace(/\s+/g,' ').trim());
   });
  }
  if(st>1)ans=-1;
  stem=stem.replace(/\s+/g,' ').trim();
  return{q:stem,opts,ans:opts.length>ans?ans:-1,exp,practice:false};
 }
};
// Đáp án Đúng/Sai viết ở cuối ý: "... li độ. Đ", "... – Sai", "...\tS"
// Cuộn khung câu hỏi để thấy phần nhận xét: ưu tiên ĐẦU nhận xét (dòng điểm), chỉ cuộn thêm tới đáy nếu còn chỗ.
function revealFb(fb){requestAnimationFrame(()=>{const z=fb.parentElement;if(!z||z.scrollHeight<=z.clientHeight)return;const zr=z.getBoundingClientRect(),fr=fb.getBoundingClientRect();let ty=0;try{ty=new DOMMatrixReadOnly(getComputedStyle(fb).transform).m42||0}catch(e){}/* bỏ phần lệch do hiệu ứng trượt vào */const top=fr.top-ty-zr.top-8,d=top<0?top:Math.max(0,Math.min(fr.bottom-ty-zr.bottom+8,top));if(d)z.scrollTop+=d})}
function tfTailAnswer(t){
 const tail=t.match(/(?:\s|^)(Đúng|Sai|Đ|Ð)\s*[.;]?\s*$/u)||t.match(/(?:[.:;\-–—→|\t]\s*)(S)\s*[.;]?\s*$/u);
 if(!tail)return{t,ans:null};
 return{t:(t.slice(0,tail.index).replace(/[\s\-–—→|:]+$/u,'')+(/^\./.test(tail[0])?'.':'')).replace(/\s+/g,' ').trim(),ans:/^(Đ|Ð|Đúng)$/u.test(tail[1])}
}
const isWarn=q=>q.type==='tf'?(!q.q||q.subs.length<2||q.subs.some(x=>!x.t||x.ans==null)):(!q.q||q.opts.length<2||q.ans<0||q.opts.some(o=>!o));
const TFROWS=q=>q.subs.map((x,j)=>`<div class="qo"><b>${'abcd'[j]||j+1}</b><input data-f="st" data-j="${j}" value="${esc(physicsDisplayText(x.t))}"><select data-f="sa" data-j="${j}" aria-label="Đúng hay sai"><option value="">?</option><option value="1" ${x.ans===true?'selected':''}>Đúng</option><option value="0" ${x.ans===false?'selected':''}>Sai</option></select><button type="button" class="btn sm sec odel" data-act="dels" data-j="${j}" title="Xóa ý này" aria-label="Xóa ý ${'abcd'[j]||j+1}">✕</button></div>${physicsPreviewMarkup(x.t,`st:${j}`)}`).join('');

