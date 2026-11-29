const {chromium}=require('playwright');const {BASE,setup}=require('./common');const fs=require('fs');
const LIVE='https://raavanaa.org';
const D=JSON.parse(fs.readFileSync('durs.json'));
(async()=>{
const b=await chromium.launch();
const c=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:false,serviceWorkers:'block'});
await setup(c);
// block visit counters on live
await c.route(/raavanaa\.org\/api\/(traffic|visit|hit|t)\b/,r=>r.fulfill({status:204,body:''}));
await c.addInitScript(()=>{
  const css=`.demo-tap{position:fixed;width:46px;height:46px;margin:-23px 0 0 -23px;border-radius:50%;background:rgba(229,133,26,.35);border:3px solid #e5851a;pointer-events:none;z-index:2147483647;animation:dtap .7s ease-out forwards}
  @keyframes dtap{0%{transform:scale(.4);opacity:1}100%{transform:scale(1.6);opacity:0}}
  .funders .f-name,.funders .avatar,[data-v-list] b,[data-v-list] span{filter:blur(6px)!important}
  .demo-hl{outline:4px solid #e5851a!important;outline-offset:4px;border-radius:14px;transition:outline .3s}`;
  addEventListener('DOMContentLoaded',()=>{const s=document.createElement('style');s.textContent=css;document.head.appendChild(s)});
  
  window.__find=(re)=>[...document.querySelectorAll('h1,h2,h3,h4,h5,p,span,b,strong,div,small,button,a')].find(x=>x.children.length===0&&re.test(x.textContent.trim()));
  window.__blurGivers=()=>{const h=window.__find(/^Making it happen$/i);if(!h)return 0;let box=h.parentElement;for(let i=0;i<3&&box&&box.querySelectorAll('*').length<6;i++)box=box.parentElement;
    let n=0;box.querySelectorAll('*').forEach(e=>{if(e.children.length===0&&e!==h&&!/Rs|LKR|\d{3}/.test(e.textContent)&&e.textContent.trim()){e.classList.add('demo-blur');n++}});return n};
  window.__go=(re,off)=>{const e=window.__find(re);if(e)window.scrollTo({top:e.getBoundingClientRect().top+scrollY-off,behavior:'smooth'});return !!e};
  addEventListener('pointerdown',e=>{const d=document.createElement('div');d.className='demo-tap';d.style.left=e.clientX+'px';d.style.top=e.clientY+'px';document.body.appendChild(d);setTimeout(()=>d.remove(),800)},true);
});
const p=await c.newPage();
const t0=Date.now();fs.mkdirSync('sc',{recursive:true});const FR=[];const cdp=await c.newCDPSession(p);
cdp.on('Page.screencastFrame',async f=>{const n=FR.length;fs.writeFileSync(`sc/f${String(n).padStart(5,'0')}.jpg`,Buffer.from(f.data,'base64'));FR.push((Date.now()-t0)/1000);cdp.send('Page.screencastFrameAck',{sessionId:f.sessionId}).catch(()=>{})});
await cdp.send('Page.startScreencast',{format:'jpeg',quality:88,maxWidth:780,maxHeight:1688,everyNthFrame:1});const marks={};let sceneStart=0;
const W=ms=>p.waitForTimeout(ms);
const scene=async(id,fn)=>{sceneStart=Date.now();marks[id]=(sceneStart-t0)/1000;await fn();const need=(D[id]+1.0)*1000-(Date.now()-sceneStart);if(need>0)await W(need);};
const tap=async(loc,pre=500)=>{await loc.scrollIntoViewIfNeeded();const bb=await loc.boundingBox();const x=bb.x+bb.width/2,y=bb.y+bb.height/2;
  await p.mouse.move(x,y,{steps:8});await W(pre);await p.mouse.down();await W(90);await p.mouse.up();};
const smooth=async(y)=>{try{await p.evaluate(y=>window.scrollTo({top:y,behavior:'smooth'}),y)}catch(e){console.log('smooth err',e.message.slice(0,80))}await W(900)};
const toEl=async(sel,off=90)=>{await p.evaluate(([s,o])=>{const e=document.querySelector(s);if(e)window.scrollTo({top:e.getBoundingClientRect().top+scrollY-o,behavior:'smooth'})},[sel,off]).catch(e=>console.log('toEl err',sel));await W(900)};
const type=async(loc,txt)=>{await tap(loc,250);await loc.focus();if(/[\u0B80-\u0BFF]/.test(txt)){for(const w of txt.split(' ')){await p.keyboard.insertText(w+' ');await W(260)}}else await p.keyboard.type(txt,{delay:85})};

// warm-up page (blank cream) for intro
await p.setContent('<body style="margin:0;background:#fbf6ea"></body>');
await scene('intro',async()=>{});
await scene('home',async()=>{await p.goto(BASE+'/overview',{waitUntil:'networkidle'});await W(1800);
  await tap(p.locator('header a:has-text("Submit"), .site-header a:has-text("Submit"), a.submit-need').first(),900);await p.waitForLoadState('networkidle');});
await scene('gate',async()=>{await W(1200);await tap(p.getByText('தமிழ்',{exact:true}).first(),700);await W(1800);
  await tap(p.locator('[data-gate] a, [data-gate] button').first(),900);await p.waitForLoadState('networkidle');});
await scene('signup',async()=>{await W(1000);
  const su=p.getByText('Sign up',{exact:true}).first();if(await su.count())await tap(su,400);await W(500);
  await type(p.locator('input[name=name]').first(),'Kumar');await type(p.locator('input[name=email]').first(),'kumar@example.com');
  await type(p.locator('input[name=password]').first(),'••••••••••');await W(400);
  await tap(p.locator('button[type=submit]').first(),600);await W(1500);
  await p.goto(BASE+'/initiate',{waitUntil:'networkidle'});await W(600);
  const ta=p.getByText('தமிழ்',{exact:true}).first();if(await ta.count())await ta.click();});
await scene('kind',async()=>{await W(800);await toEl('[data-who]',80);await W(700);
  await tap(p.locator('[data-pick="kind"] [data-pick-open]'),700);await W(1800);
  await tap(p.locator('.pk-opt').nth(0),900);await W(600);});
await scene('tell',async()=>{await toEl('#o-description',330);await W(800);
  await p.locator('.i-ev, [data-ev]').first().evaluate(e=>e.classList.add('demo-hl'),null,{timeout:3000}).catch(()=>{});
  await W(2500);
  await type(p.locator('#o-description'),'ஐந்தாம் வகுப்பு பிள்ளைகள் இதுவரை கடற்கரைக்குச் சென்றதில்லை. ஒரு நாள் கடற்கரைப் பயணம், அவர்களுக்கு மறக்க முடியாத நினைவாக இருக்கும்.');});
await scene('where',async()=>{await toEl('[data-pick="city"]',200);await tap(p.locator('[data-pick="city"] [data-pick-open]'),500);await W(900);
  const o=p.locator('.pk-opt:has-text("Mullaitivu")');await o.scrollIntoViewIfNeeded().catch(()=>{});await W(400);await tap(o.first(),500);await W(500);
  await tap(p.locator('[data-pick="village"] [data-pick-open]'),500);await W(1000);await tap(p.locator('.pk-opt').nth(1),600);});
await scene('many',async()=>{await toEl('[data-pick="many"]',200);await tap(p.locator('[data-pick="many"] [data-pick-open]'),500);await W(1000);await tap(p.locator('.pk-opt').nth(2),700);});
await scene('who',async()=>{await toEl('[name=request_type]',220);await W(1500);
  const r=p.locator('[name=request_type][value=referred]');await tap(r.locator('xpath=ancestor::label[1]'),600);await W(2600);
  const me=p.locator('[name=request_type]').first();await tap(me.locator('xpath=ancestor::label[1]'),600);});
await scene('send',async()=>{await toEl('#o-contact',260);await W(1600);await tap(p.locator('form[name=opportunity] button[type=submit]'),900);});
await scene('done',async()=>{await W(800);await p.locator('.rq-ticket').evaluate(e=>e.classList.add('demo-hl'),null,{timeout:3000}).catch(()=>{});});
await scene('next',async()=>{await toEl('.rq-next',120);await p.locator('.rq-ticket').evaluate(e=>e.classList.remove('demo-hl'),null,{timeout:3000}).catch(()=>{});
  const li=p.locator('.rq-steps li');const n=await li.count();for(let i=0;i<n;i++){await li.nth(i).evaluate(e=>e.classList.add('demo-hl'));await W(4200);await li.nth(i).evaluate(e=>e.classList.remove('demo-hl'))}});
await scene('account',async()=>{await tap(p.locator('.rq-btns a').first(),700);await p.waitForLoadState('networkidle');await W(1200);
  await toEl('[data-my-requests]',120);await p.locator('[data-my-requests]').evaluate(e=>e.classList.add('demo-hl'),null,{timeout:3000}).catch(()=>{});});
await scene('projects',async()=>{await p.goto(LIVE+'/projects',{waitUntil:'networkidle'});await W(1500);await smooth(250);await W(1500);
  await p.locator('a[href*="prefect-uniforms"]').first().evaluate(e=>e.classList.add('demo-hl'),null,{timeout:3000}).catch(()=>{});await W(2500);await smooth(700);await W(1500);await smooth(250);});
await scene('initiated',async()=>{await tap(p.locator('a[href*="prefect-uniforms"]').first(),600);await p.waitForLoadState('networkidle');await W(800);await W(1700);
  await smooth(500);await W(2500);await smooth(1100);await W(1800);
  await toEl('.share, [data-share], h2:has-text("Share")',140).catch(()=>{});await p.evaluate(()=>{const h=[...document.querySelectorAll('h2,h3')].find(x=>/Share this/.test(x.textContent));if(h)window.scrollTo({top:h.getBoundingClientRect().top+scrollY-120,behavior:'smooth'})});await W(2500);
  await p.evaluate(()=>{const h=[...document.querySelectorAll('h2,h3')].find(x=>/Vouched for/.test(x.textContent));if(h)window.scrollTo({top:h.getBoundingClientRect().top+scrollY-120,behavior:'smooth'})});});
await scene('fund',async()=>{await p.goto(LIVE+'/projects/pussellawa-kandy-trip',{waitUntil:'networkidle'});await W(600);
  await W(1400);await smooth(450);await W(2000);
  await p.evaluate(()=>window.__go(/^Making it happen$/i,420));await W(3500);
  await p.evaluate(()=>{const e=[...document.querySelectorAll('a,button')].find(x=>/Make the (smile|moment)|Complete the day/i.test(x.textContent));if(e)e.classList.add('demo-hl')});await W(3000);
  await p.evaluate(()=>window.__go(/^Making it happen$/i,200));await W(3000);});
await scene('impact',async()=>{await p.goto(BASE+'/projects/pussellawa-kids-trip',{waitUntil:'networkidle'});await W(2500);await smooth(420);await W(2500);
  await p.evaluate(()=>{const h=[...document.querySelectorAll('*')].find(x=>x.children.length<2&&/The journey/.test(x.textContent));if(h)window.scrollTo({top:h.getBoundingClientRect().top+scrollY-80,behavior:'smooth'})});await W(3000);
  await smooth((await p.evaluate(()=>scrollY))+500);await W(2000);
  await p.evaluate(()=>{const h=[...document.querySelectorAll('*')].find(x=>x.children.length<2&&/How did the day go/.test(x.textContent));if(h)window.scrollTo({top:h.getBoundingClientRect().top+scrollY-200,behavior:'smooth'})});});
await p.setContent('<body style="margin:0;background:#fbf6ea"></body>');
await scene('outro',async()=>{});
marks.end=(Date.now()-t0)/1000;
fs.writeFileSync('marks.json',JSON.stringify(marks,null,1));
await cdp.send('Page.stopScreencast').catch(()=>{});fs.writeFileSync('sc/times.json',JSON.stringify(FR));await c.close();await b.close();console.log(marks);
})();
