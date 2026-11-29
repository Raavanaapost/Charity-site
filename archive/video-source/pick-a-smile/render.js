const {chromium}=require('playwright');
(async()=>{
 const [mode,...rest]=process.argv.slice(2);
 const b=await chromium.launch();const p=await b.newPage({viewport:{width:1080,height:1920}});
 await p.goto('file://'+__dirname+'/video.html');await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(800);
 const fs=require('fs');
 if(mode==='test'){for(const t of rest){await p.evaluate(t=>render(+t),t);await p.screenshot({path:`test-${t}.jpg`,type:'jpeg',quality:80});}}
 else{fs.mkdirSync('frames',{recursive:true});const fps=30,dur=+rest[0];for(let i=0;i<fps*dur;i++){await p.evaluate(t=>render(t),i/fps);await p.screenshot({path:`frames/f${String(i).padStart(4,'0')}.jpg`,type:'jpeg',quality:92});}}
 await b.close();})();
