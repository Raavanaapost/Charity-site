const {chromium}=require('playwright');const fs=require('fs');
const S=JSON.parse(fs.readFileSync('script.json'));
const FONT='<link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Tamil:wght@600;800&family=Noto+Serif+Tamil:wght@700;800&display=swap" rel="stylesheet">';
const base=`<style>html,body{margin:0;background:transparent}*{box-sizing:border-box}</style>`;
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1080,height:1920}});
const shot=async(html,path,w,h,omit=true)=>{await p.setViewportSize({width:w,height:h});await p.setContent(FONT+base+html,{waitUntil:'networkidle'});await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(200);await p.screenshot({path,omitBackground:omit});};
const X=204,Y=170,SW=672,SH=1454;
// background with phone bezel
await shot(`<div style="position:absolute;inset:0;background:radial-gradient(ellipse 1000px 1200px at 540px 820px,#fffaf0 0%,#fbf6ea 55%,#efe0bf 100%)"></div>
<div style="position:absolute;left:${X-18}px;top:${Y-18}px;width:${SW+36}px;height:${SH+36}px;border-radius:64px;background:#1d1d1f;box-shadow:0 40px 90px rgba(60,40,10,.35)"></div>`,'ov/bg.png',1080,1920,false);
// rounded mask is handled by bezel corners overlay
await shot(`<svg width="1080" height="1920"><defs><mask id="m"><rect width="1080" height="1920" fill="#fff"/><rect x="${X}" y="${Y}" width="${SW}" height="${SH}" rx="46" fill="#000"/></mask></defs>
<rect x="${X-2}" y="${Y-2}" width="${SW+4}" height="${SH+4}" fill="#1d1d1f" mask="url(#m)"/></svg>`,'ov/corners.png',1080,1920);
const capCSS=`font-family:'Noto Sans Tamil',sans-serif;font-weight:800;color:#1f4d3a;text-align:center;line-height:1.38;`;
const meta={};
for(const s of S){
  if(s.step) await shot(`<div style="height:150px;display:flex;align-items:center;justify-content:center"><div style="padding:14px 34px;border-radius:999px;background:#1f4d3a;color:#fbf6ea;font-family:'Noto Sans Tamil',sans-serif;font-weight:800;font-size:36px">${s.step}</div></div>`,`ov/step_${s.id}.png`,1080,150);
  let sents=s.cap.split(/(?<=[.?!])\s+/).map(x=>x.trim()).filter(Boolean);
  sents=sents.flatMap(x=>{if(x.length<=80)return [x];const ps=[...x.matchAll(/, /g)].map(m=>m.index);if(!ps.length)return [x];const mid=x.length/2;const c=ps.reduce((a,b)=>Math.abs(b-mid)<Math.abs(a-mid)?b:a);return [x.slice(0,c+1),x.slice(c+2)]});meta[s.id]=sents.map(x=>x.length);
  for(let i=0;i<sents.length;i++) await shot(`<div style="height:300px;display:flex;align-items:center;justify-content:center;padding:0 50px"><div style="${capCSS}font-size:44px;text-shadow:0 2px 14px rgba(255,250,235,1)">${sents[i]}</div></div>`,`ov/cap_${s.id}_${i}.png`,1080,290);
}
fs.writeFileSync('ov/meta.json',JSON.stringify(meta));
const card=(title,sub)=>`<div style="position:absolute;inset:0;background:radial-gradient(ellipse 1000px 1200px at 540px 820px,#fffaf0 0%,#fbf6ea 55%,#efe0bf 100%)"></div>
<img src="file://${__dirname}/ov/logo.png" style="position:absolute;left:110px;top:430px;width:860px">
<div style="position:absolute;left:60px;right:60px;top:820px;text-align:center;font-family:'Noto Serif Tamil',serif;font-weight:800;font-size:72px;line-height:1.3;color:#1f4d3a">${title}</div>
<div style="position:absolute;left:60px;right:60px;top:1130px;text-align:center;font-family:'Noto Sans Tamil',sans-serif;font-weight:600;font-size:42px;line-height:1.4;color:#8a5a1a">${sub}</div>
<div style="position:absolute;left:50%;transform:translateX(-50%);top:1330px;padding:22px 56px;border-radius:999px;background:#1f4d3a;color:#fbf6ea;font-family:Inter,sans-serif;font-weight:700;font-size:44px">raavanaa.org</div>`;
await p.goto('file://'+__dirname+'/x.html').catch(()=>{});
fs.writeFileSync('card.html','');
for(const [f,t,s] of [['intro','ஒரு தேவையைச்<br>சமர்ப்பிப்பது எப்படி?','தொடக்கம் முதல் Impact வரை, படிப்படியாக'],['outro','அந்தத் தருணங்களை<br>உருவாக்குவோம்.','இன்றே ஒரு தேவையைச் சமர்ப்பியுங்கள்']]){
  fs.writeFileSync('card.html',FONT+base+card(t,s));await p.setViewportSize({width:1080,height:1920});await p.goto('file://'+__dirname+'/card.html',{waitUntil:'networkidle'});await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(300);await p.screenshot({path:`ov/${f}.png`});}
await b.close();console.log('ok');})();
