"use strict";
const PHYS_SUPER=Object.fromEntries([...('⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁽⁾ⁿⁱ')].map((c,i)=>[c,['0','1','2','3','4','5','6','7','8','9','+','-','(',')','n','i'][i]]));
const PHYS_SUB=Object.fromEntries([...('₀₁₂₃₄₅₆₇₈₉₊₋₍₎ₐₑₕᵢⱼₖₗₘₙₒₚᵣₛₜᵤᵥₓ')].map((c,i)=>[c,['0','1','2','3','4','5','6','7','8','9','+','-','(',')','a','e','h','i','j','k','l','m','n','o','p','r','s','t','u','v','x'][i]]));
function normalizePhysicsText(value){
 let s=String(value||'').normalize('NFC');
 s=s.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁽⁾ⁿⁱ]+/gu,m=>'^'+[...m].map(c=>PHYS_SUPER[c]||c).join(''));
 s=s.replace(/[₀₁₂₃₄₅₆₇₈₉₊₋₍₎ₐₑₕᵢⱼₖₗₘₙₒₚᵣₛₜᵤᵥₓ]+/gu,m=>'_'+[...m].map(c=>PHYS_SUB[c]||c).join(''));
 const fractions={'½':'(1/2)','⅓':'(1/3)','⅔':'(2/3)','¼':'(1/4)','¾':'(3/4)','⅕':'(1/5)','⅖':'(2/5)','⅗':'(3/5)','⅘':'(4/5)','⅙':'(1/6)','⅚':'(5/6)','⅛':'(1/8)','⅜':'(3/8)','⅝':'(5/8)','⅞':'(7/8)'};
 s=s.replace(/[½⅓⅔¼¾⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞]/gu,c=>fractions[c]).replace(/⁄/g,'/').replace(/−/g,'-');
 s=s.replace(/\b([Vv])\s*_?\s*max\b/giu,'$1_max').replace(/\s*\^\s*/g,'^').replace(/\s*_\s*(?=[A-Za-z0-9(])/g,'_');
 const superscript={'0':'⁰','1':'¹','2':'²','3':'³','4':'⁴','5':'⁵','6':'⁶','7':'⁷','8':'⁸','9':'⁹','+':'⁺','-':'⁻'};
 s=s.replace(/\^([0-9]+(?:[+-])?)/gu,(_,power)=>[...power].map(c=>superscript[c]||c).join(''));
 return s;
}
// Dùng cho ô nhập (không hiển thị được HTML): S_1 -> S₁, 10^-19 -> 10⁻¹⁹
function physicsDisplayText(value){
 const sup={'0':'⁰','1':'¹','2':'²','3':'³','4':'⁴','5':'⁵','6':'⁶','7':'⁷','8':'⁸','9':'⁹','+':'⁺','-':'⁻','−':'⁻'};
 const sub={'0':'₀','1':'₁','2':'₂','3':'₃','4':'₄','5':'₅','6':'₆','7':'₇','8':'₈','9':'₉','+':'₊','-':'₋'};
 const map=(t,m)=>[...t].map(c=>m[c]).join('');
 return String(value??'')
  .replace(/\^\s*(?:\{\s*([+\-−]?\d+)\s*\}|\(\s*([+\-−]?\d+)\s*\)|([+\-−]?\d+(?:[+-](?!\d))?))/gu,(_,a,b,c)=>map(a??b??c,sup))
  .replace(/(?<=[\p{L}\d)\]}'′])_(?:\{(\d+)\}|(\d+))/gu,(_,a,b)=>map(a??b,sub));
}
/* ---- Hiển thị công thức: phân số xếp tử/mẫu, số mũ <sup>, chỉ số dưới <sub> ---- */
const PHYS_VFRAC={'½':'1/2','⅓':'1/3','⅔':'2/3','¼':'1/4','¾':'3/4','⅕':'1/5','⅖':'2/5','⅗':'3/5','⅘':'4/5','⅙':'1/6','⅚':'5/6','⅛':'1/8','⅜':'3/8','⅝':'5/8','⅞':'7/8'};
const PHYS_OPEN='([{',PHYS_CLOSE=')]}';
const PHYS_UNIT='(?:m|s|km|h|kg|g|N|J|C|V|W|A|Hz|rad|Pa|Ω|T|cm|mm|dm|μm|nm|min|ms|eV|mol|K|F|Wb|kWh|L|l)(?:\\^\\{-?\\d\\})?';
const PHYS_UNIT_RX=new RegExp('^'+PHYS_UNIT+'(?:[·.]'+PHYS_UNIT+')*$','u');
const PHYS_UNIT_PAIRS=new Set(['m/s','m/s^{2}','km/h','rad/s','kg/m^{3}','g/cm^{3}','J/kg','N/kg','N/C','V/m','C/kg','W/m^{2}','N/m','N/m^{2}','cm/s','J/s']);
function physEsc(t){return String(t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function physPrep(s){
 s=String(s??'').normalize('NFC').replace(/−/g,'-').replace(/⁄/g,'/');
 s=s.replace(/[½⅓⅔¼¾⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞]/gu,c=>'('+PHYS_VFRAC[c]+')');
 s=s.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁽⁾ⁿⁱ]+/gu,m=>'^{'+[...m].map(c=>PHYS_SUPER[c]||c).join('')+'}');
 s=s.replace(/[₀₁₂₃₄₅₆₇₈₉₊₋₍₎ₐₑₕᵢⱼₖₗₘₙₒₚᵣₛₜᵤᵥₓ]+/gu,m=>'_{'+[...m].map(c=>PHYS_SUB[c]||c).join('')+'}');
 // x^2, x^-19, x^(n+1), x^{n+1}, e^x  ->  ^{...}
 s=s.replace(/\^\s*(?:\{([^{}]*)\}|\(([^()]*)\)|([+-]?\s*\d+(?:[.,]\d+)?)|([+-]?\p{L}[\p{L}\d]*))/gu,(_,a,b,c,d)=>'^{'+(a??b??(c!=null?c.replace(/\s+/g,''):d))+'}');
 // q_1, v_max, R_{td}  ->  _{...}
 s=s.replace(/(?<=[\p{L}\d)\]}|])_(?:\{([^{}]*)\}|\(([^()]*)\)|(\d+|\p{L}+))/gu,(_,a,b,c)=>'_{'+(a??b??c)+'}');
 return s;
}
function physMatchFwd(s,i){const st=[];for(let k=i;k<s.length;k++){const o=PHYS_OPEN.indexOf(s[k]),c=PHYS_CLOSE.indexOf(s[k]);if(o>=0)st.push(o);else if(c>=0){if(st.pop()!==c)return -1;if(!st.length)return k}}return -1}
function physMatchBack(s,i,min){const st=[];for(let k=i;k>=min;k--){const c=PHYS_CLOSE.indexOf(s[k]),o=PHYS_OPEN.indexOf(s[k]);if(c>=0)st.push(c);else if(o>=0){if(st.pop()!==o)return -1;if(!st.length)return k}}return -1}
function physTermChar(s,i){const c=s[i];
 if(c===',')return /\d/.test(s[i-1]||'')&&/\d/.test(s[i+1]||'');
 if(c==='.')return /[\p{L}\d})|]/u.test(s[i-1]||'')&&/[\p{L}\d(|]/u.test(s[i+1]||''); // 1,6.10 hoặc E.d, N.m
 return /[\p{L}\p{N}√·'′^_]/u.test(c)}
function physScanBack(s,end,min){let j=end;while(j>min){const c=s[j-1];
  if(PHYS_CLOSE.includes(c)){const k=physMatchBack(s,j-1,min);if(k<0)break;j=k;continue}
  if(c==='|'){const k=s.lastIndexOf('|',j-2);if(k<min)break;j=k;continue}
  if(physTermChar(s,j-1))j--;else break}
 return j}
function physScanFwd(s,start){let j=start;if(s[j]==='-'||s[j]==='+')j++;while(j<s.length){const c=s[j];
  if(PHYS_OPEN.includes(c)){const k=physMatchFwd(s,j);if(k<0)break;j=k+1;continue}
  if(c==='|'){const k=s.indexOf('|',j+1);if(k<0)break;j=k+1;continue}
  if(physTermChar(s,j))j++;else break}
 return j}
function physUnwrap(t){t=t.trim();if(t[0]==='('&&physMatchFwd(t,0)===t.length-1)return t.slice(1,-1);return t}
function physKeepSlash(before,num,den){
 const both=num+' '+den;
 if(/[À-ÖØ-öø-ɏḀ-ỿ]/u.test(both))return true; // chữ tiếng Việt: "Đúng/Sai", "và/hoặc"
 if((both.match(/[A-Za-z]{4,}/g)||[]).some(w=>!/^(sin|cos|tan|cot|log|sqrt)/i.test(w)))return true; // từ thường: and/or
 if(PHYS_UNIT_PAIRS.has(num+'/'+den))return true;            // đơn vị: m/s, km/h…
 if(/[\d}]\s*$/.test(before)&&PHYS_UNIT_RX.test(num))return true; // "36 km/h", "9.10^9 N.m^2/C^2"
 return false}
function physFrac(num,den){
 const n=physUnwrap(num),d=physUnwrap(den);
 return `<span class="mathfrac" aria-label="${physEsc(n)} phần ${physEsc(d)}"><span>${physRender(n)}</span><span>${physRender(d)}</span></span>`}
function physScripts(t){
 let out='',i=0;
 while(i<t.length){const m=t.slice(i).search(/[\^_]\{/);if(m<0){out+=physEsc(t.slice(i));break}
  const p=i+m,k=physMatchFwd(t,p+1);out+=physEsc(t.slice(i,p));if(k<0){out+=physEsc(t.slice(p));break}
  const tag=t[p]==='^'?'sup':'sub';out+=`<${tag}>${physRender(t.slice(p+2,k))}</${tag}>`;i=k+1}
 return out}
function physRender(s){
 let out='',last=0,depth=0;
 for(let i=0;i<s.length;i++){
  const c=s[i];if(c==='{'){depth++;continue}if(c==='}'){depth=Math.max(0,depth-1);continue}
  if(c!=='/'||depth>0)continue;
  if(s[i-1]==='/'||s[i+1]==='/'||s[i-1]===':'||/:\/\/\S*$/.test(s.slice(0,i)))continue; // bỏ qua đường link
  let a=i;while(a>last&&s[a-1]===' ')a--;
  let b=i+1;while(b<s.length&&s[b]===' ')b++;
  const ns=physScanBack(s,a,last),ne=physScanFwd(s,b);
  if(ns===a||ne===b)continue;
  if(s[ns-1]==='/'||s[ne]==='/')continue; // chuỗi a/b/c hoặc ngày tháng 12/5/2024
  const num=s.slice(ns,a),den=s.slice(b,ne);
  if(physKeepSlash(s.slice(last,ns),num,den))continue;
  let L=ns,R=ne;
  if(L-1>=last&&s[L-1]==='('&&s[R]===')'&&s[R+1]!=='^'){L--;R++}
  out+=physScripts(s.slice(last,L))+physFrac(num,den);last=R;i=R-1;
 }
 return out+physScripts(s.slice(last))}
function physicsHtml(value){return physRender(physPrep(value))}
function hasPhysicsMath(value){const v=String(value??'');return physicsHtml(v)!==physEsc(v.normalize('NFC'))}
function physicsPreviewMarkup(value,key){
 return `<div class="math-preview${hasPhysicsMath(value)?' on':''}" data-preview="${key}">${physicsHtml(value)}</div>`;
}
