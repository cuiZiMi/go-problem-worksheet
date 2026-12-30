const LEVELS=['13k','12k','11k','10k','9k','8k','7k','6k','5k','4k','3k','2k','1k','1d','2d','3d','4d','5d'];
const LNAME=l=>l.endsWith('k')?l.slice(0,-1)+'级':l.slice(0,-1)+'段';
const cache={};let sheet=null;
const $=id=>document.getElementById(id);
const store={get(k,d){try{return JSON.parse(localStorage.getItem('tidan_'+k))??d}catch(e){return d}},set(k,v){localStorage.setItem('tidan_'+k,JSON.stringify(v))}};
LEVELS.forEach(l=>{const o=document.createElement('option');o.value=l;o.textContent=LNAME(l);if(l==='6k')o.selected=true;$('level').appendChild(o)});
async function loadLevel(l){if(!cache[l]){const r=await fetch('data/'+l+'.json');if(!r.ok)throw new Error('题库加载失败 '+l);cache[l]=(await r.json()).map((s,i)=>parse(s,l,i))}return cache[l]}
function parse(s,level,idx){const[cat,ab,aw,mv]=s.split('|');const pts=str=>{const a=[];for(let i=0;i<str.length;i+=2)a.push([str.charCodeAt(i)-97,str.charCodeAt(i+1)-97]);return a};
 const moves=[];for(let i=0;i<mv.length;i+=3)moves.push([mv[i],mv.charCodeAt(i+1)-97,mv.charCodeAt(i+2)-97]);
 return{id:level+':'+idx,level,cat:+cat,ab:pts(ab),aw:pts(aw),moves}}
function shuffle(a){for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
async function pool(level,cat,exclude){
 const li=LEVELS.indexOf(level);
 for(let d=0;d<LEVELS.length;d++){
  const cand=[LEVELS[li-d],LEVELS[li+d]].filter((v,i,a)=>v&&a.indexOf(v)===i);
  let out=[];
  for(const l of cand){out=out.concat((await loadLevel(l)).filter(p=>p.cat===cat&&!exclude.has(p.id)))}
  if(out.length>=10||d===LEVELS.length-1)return{list:out,from:cand};
 }
}
async function pick(level,cat,n,exclude){
 const{list,from}=await pool(level,cat,exclude);
 const good=list.filter(p=>{const pts=p.ab.concat(p.aw);const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]);
  return pts.length>=8&&pts.length<=40&&Math.max(...xs)-Math.min(...xs)<=12&&Math.max(...ys)-Math.min(...ys)<=12});
 const src=good.length>=n?good:list;
 return{picks:shuffle(src.slice()).slice(0,n),borrowed:from.some(l=>l!==level)&&!(cache[level]||[]).some(p=>p.cat===cat)};
}
function today(){const d=new Date();return{d,txt:`${d.getFullYear()}年${d.getMonth()+1}月${d.getDate()}日`}}
async function generate(){
 $('msg').textContent='生成中…';
 const level=$('level').value;
 const exclude=new Set([...store.get('used',[]),...store.get('banned',[])]);
 const a=await pick(level,0,10,exclude);a.picks.forEach(p=>exclude.add(p.id));
 const b=await pick(level,1,10,exclude);
 const items=a.picks.concat(b.picks).map(p=>({id:p.id,level:p.level,cat:p.cat,ans:false,note:''}));
 sheet={id:Date.now(),date:today().txt,level,items};
 const used=new Set(store.get('used',[]));items.forEach(i=>used.add(i.id));store.set('used',[...used]);
 saveHist();await render();
 $('msg').textContent='手筋10+死活10 · 全黑先 · 点题换题'+((a.borrowed||b.borrowed)?' · 本级缺类已邻级补':'');
}
function saveHist(){if(!sheet)return;const h=store.get('history',[]).filter(x=>x.id!==sheet.id);h.unshift(sheet);store.set('history',h.slice(0,100));renderHist()}
async function prob(item){const arr=await loadLevel(item.level);return arr[+item.id.split(':')[1]]}
function crop(p){const pts=p.ab.concat(p.aw);const xs=pts.map(q=>q[0]),ys=pts.map(q=>q[1]);
 return{x0:Math.max(0,Math.min(...xs)-2),x1:Math.min(18,Math.max(...xs)+2),y0:Math.max(0,Math.min(...ys)-2),y1:Math.min(18,Math.max(...ys)+2)}}
function boardSVG(p,showAns){
 const{x0,x1,y0,y1}=crop(p),ext=.55,pad=.75;
 const gx0=x0>0?x0-ext:x0,gx1=x1<18?x1+ext:x1,gy0=y0>0?y0-ext:y0,gy1=y1<18?y1+ext:y1;
 let s=`<svg viewBox="${x0-pad} ${y0-pad} ${x1-x0+2*pad} ${y1-y0+2*pad}" xmlns="http://www.w3.org/2000/svg">`;
 for(let x=x0;x<=x1;x++)s+=`<line x1="${x}" y1="${gy0}" x2="${x}" y2="${gy1}" stroke="#000" stroke-width=".035"/>`;
 for(let y=y0;y<=y1;y++)s+=`<line x1="${gx0}" y1="${y}" x2="${gx1}" y2="${y}" stroke="#000" stroke-width=".035"/>`;
 if(x0===0)s+=`<line x1="0" y1="${y0}" x2="0" y2="${y1}" stroke="#000" stroke-width=".13"/>`;
 if(x1===18)s+=`<line x1="18" y1="${y0}" x2="18" y2="${y1}" stroke="#000" stroke-width=".13"/>`;
 if(y0===0)s+=`<line x1="${x0}" y1="0" x2="${x1}" y2="0" stroke="#000" stroke-width=".13"/>`;
 if(y1===18)s+=`<line x1="${x0}" y1="18" x2="${x1}" y2="18" stroke="#000" stroke-width=".13"/>`;
 for(const[x,y]of[[3,3],[9,3],[15,3],[3,9],[9,9],[15,9],[3,15],[9,15],[15,15]])
  if(x>=x0&&x<=x1&&y>=y0&&y<=y1)s+=`<circle cx="${x}" cy="${y}" r=".09" fill="#000"/>`;
 const stone=(x,y,black,num)=>`<circle cx="${x}" cy="${y}" r=".46" fill="${black?'#000':'#fff'}" stroke="#000" stroke-width=".045"/>`+
  (num?`<text x="${x}" y="${y}" font-size="${num>9?.42:.55}" fill="${black?'#fff':'#000'}" text-anchor="middle" dominant-baseline="central">${num}</text>`:'');
 p.ab.forEach(([x,y])=>s+=stone(x,y,true));p.aw.forEach(([x,y])=>s+=stone(x,y,false));
 if(showAns){const seen=new Map();
  p.moves.forEach(([c,x,y],i)=>{const k=x+','+y;if(seen.has(k))return;seen.set(k,i+1);s+=stone(x,y,c==='B',i+1)});
  if(p.moves.length){const[,x,y]=p.moves[0];s+=`<circle cx="${x+.34}" cy="${y-.34}" r=".11" fill="red"/>`}}
 return s+'</svg>';
}
function equations(p){const seen=new Map(),eq=[];p.moves.forEach(([c,x,y],i)=>{const k=x+','+y;if(seen.has(k))eq.push(`${i+1}=${seen.get(k)}`);else seen.set(k,i+1)});return eq.join(' ')}
async function render(){
 if(!sheet){$('title').textContent=today().txt;return}
 $('title').textContent=sheet.date;$('level').value=sheet.level;
 const grid=$('grid');grid.innerHTML='';
 for(let i=0;i<sheet.items.length;i++){
  const item=sheet.items[i],p=await prob(item);
  const cell=document.createElement('div');cell.className='cell';
  cell.innerHTML=`<div class="lab">${i+1}. ${item.cat?'死活':'手筋'} 黑先</div>
   <button class="ansbtn">${item.ans?'藏答案':'答案'}</button>
   <div class="board" title="点题换题">${boardSVG(p,item.ans)}</div>
   <div class="eq">${item.ans?equations(p):''}</div>
   <input class="note" placeholder="批注" value="${(item.note||'').replace(/"/g,'&quot;')}">`;
  cell.querySelector('.ansbtn').onclick=()=>{item.ans=!item.ans;saveHist();render()};
  cell.querySelector('.board').onclick=()=>replace(i);
  cell.querySelector('.note').oninput=e=>{item.note=e.target.value;saveHist()};
  grid.appendChild(cell);
 }
}
async function replace(i){
 const old=sheet.items[i];
 const banned=new Set(store.get('banned',[]));banned.add(old.id);store.set('banned',[...banned]);
 const exclude=new Set([...store.get('used',[]),...banned,...sheet.items.map(x=>x.id)]);
 const{picks}=await pick(sheet.level,old.cat,1,exclude);
 if(!picks.length){$('msg').textContent='没有可换的题了';return}
 const p=picks[0];sheet.items[i]={id:p.id,level:p.level,cat:p.cat,ans:false,note:''};
 const used=new Set(store.get('used',[]));used.add(p.id);store.set('used',[...used]);
 saveHist();render();
}
function renderHist(){
 const h=store.get('history',[]),el=$('hlist');el.innerHTML=h.length?'':'暂无';
 h.forEach(x=>{const d=document.createElement('div');d.className='hitem';
  d.innerHTML=`<span>${x.date} · ${LNAME(x.level)} · 20题</span>`;
  const open=document.createElement('button');open.textContent='打开';
  open.onclick=async()=>{sheet=x;await render();window.scrollTo(0,0)};
  const del=document.createElement('button');del.textContent='删除';
  del.onclick=()=>{store.set('history',store.get('history',[]).filter(y=>y.id!==x.id));renderHist()};
  d.append(open,del);el.appendChild(d)});
}
async function drawSheet(){
 const W=2480,H=3508,c=document.createElement('canvas');c.width=W;c.height=H;
 const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,W,H);g.fillStyle='#000';
 g.font='bold 72px sans-serif';g.textAlign='center';g.fillText(sheet.date,W/2,110);
 const mx=70,top=160,cw=(W-2*mx)/4,ch=(H-top-50)/5;
 for(let i=0;i<20;i++){
  const item=sheet.items[i],p=await prob(item);
  const cx=mx+(i%4)*cw,cy=top+Math.floor(i/4)*ch;
  g.font='34px sans-serif';g.textAlign='left';g.fillStyle='#000';
  g.fillText(`${i+1}. ${item.cat?'死活':'手筋'} 黑先`,cx+8,cy+40);
  const{x0,x1,y0,y1}=crop(p),pad=.75,span=Math.max(x1-x0,y1-y0)+2*pad;
  const size=Math.min(cw-16,ch-120),ox=cx+(cw-size)/2,oy=cy+52;
  const X=v=>ox+(v-(x0-pad))/span*size,Y=v=>oy+(v-(y0-pad))/span*size,cell=size/span;
  const ext=.55,gx0=x0>0?x0-ext:x0,gx1=x1<18?x1+ext:x1,gy0=y0>0?y0-ext:y0,gy1=y1<18?y1+ext:y1;
  g.strokeStyle='#000';
  for(let x=x0;x<=x1;x++){g.lineWidth=Math.max(1,cell*.035);g.beginPath();g.moveTo(X(x),Y(gy0));g.lineTo(X(x),Y(gy1));g.stroke()}
  for(let y=y0;y<=y1;y++){g.lineWidth=Math.max(1,cell*.035);g.beginPath();g.moveTo(X(gx0),Y(y));g.lineTo(X(gx1),Y(y));g.stroke()}
  g.lineWidth=Math.max(2,cell*.13);
  const edge=(a,b,d,e)=>{g.beginPath();g.moveTo(X(a),Y(b));g.lineTo(X(d),Y(e));g.stroke()};
  if(x0===0)edge(0,y0,0,y1);if(x1===18)edge(18,y0,18,y1);if(y0===0)edge(x0,0,x1,0);if(y1===18)edge(x0,18,x1,18);
  const stone=(x,y,black,num)=>{g.beginPath();g.arc(X(x),Y(y),cell*.46,0,7);g.fillStyle=black?'#000':'#fff';g.fill();g.lineWidth=Math.max(1,cell*.045);g.stroke();
   if(num){g.fillStyle=black?'#fff':'#000';g.font=`${cell*(num>9?.42:.55)}px sans-serif`;g.textAlign='center';g.textBaseline='middle';g.fillText(num,X(x),Y(y));g.textBaseline='alphabetic'}};
  p.ab.forEach(([x,y])=>stone(x,y,true));p.aw.forEach(([x,y])=>stone(x,y,false));
  if(item.ans){const seen=new Map();p.moves.forEach(([col,x,y],j)=>{const k=x+','+y;if(seen.has(k))return;seen.set(k,j+1);stone(x,y,col==='B',j+1)});
   g.font='30px sans-serif';g.textAlign='center';g.fillStyle='#000';g.fillText(equations(p),cx+cw/2,oy+size+38)}
  if(item.note){g.font='32px sans-serif';g.textAlign='center';g.fillStyle='#1450c8';g.fillText(item.note,cx+cw/2,cy+ch-14)}
 }
 return c;
}
function download(blob,name){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000)}
$('gen').onclick=()=>generate().catch(e=>$('msg').textContent=e.message);
$('allans').onclick=()=>{if(!sheet)return;const v=!sheet.items.every(i=>i.ans);sheet.items.forEach(i=>i.ans=v);saveHist();render()};
$('png').onclick=async()=>{if(!sheet)return;const c=await drawSheet();c.toBlob(b=>download(b,'围棋题单-'+sheet.date+'.png'),'image/png')};
$('pdf').onclick=async()=>{if(!sheet)return;const c=await drawSheet();
 const jpg=await new Promise(r=>c.toBlob(r,'image/jpeg',.92));const buf=new Uint8Array(await jpg.arrayBuffer());
 const enc=s=>new TextEncoder().encode(s);const parts=[];let len=0;const off=[];
 const push=b=>{parts.push(b);len+=b.length};
 push(enc('%PDF-1.4\n'));
 const obj=(n,body)=>{off[n]=len;push(enc(`${n} 0 obj\n`));push(enc(body));push(enc('\nendobj\n'))};
 obj(1,'<< /Type /Catalog /Pages 2 0 R >>');
 obj(2,'<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
 obj(3,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Im 4 0 R >> >> /Contents 5 0 R >>');
 off[4]=len;push(enc(`4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${c.width} /Height ${c.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${buf.length} >>\nstream\n`));push(buf);push(enc('\nendstream\nendobj\n'));
 const content='q 595 0 0 842 0 0 cm /Im Do Q';
 obj(5,`<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
 const xref=len;let x='xref\n0 6\n0000000000 65535 f \n';
 for(let n=1;n<=5;n++)x+=String(off[n]).padStart(10,'0')+' 00000 n \n';
 push(enc(x+`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`));
 download(new Blob(parts,{type:'application/pdf'}),'围棋题单-'+sheet.date+'.pdf')};
(async()=>{renderHist();const h=store.get('history',[]);
 if(h.length){sheet=h[0];await render()}else await generate()})().catch(e=>$('msg').textContent=e.message);
