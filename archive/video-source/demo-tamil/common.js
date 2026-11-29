const fs=require('fs');
exports.BASE='https://draft--charity-projects-draft.netlify.app';
exports.setup=async(c,{signedIn=false}={})=>{
  if(signedIn)await c.addInitScript(()=>{try{localStorage.setItem('demo-in','1')}catch(e){}});
  // block anything else that writes
  await c.route('**/api/**',r=>['POST','PUT','DELETE','PATCH'].includes(r.request().method())?r.fulfill({status:200,contentType:'application/json',body:'{"ok":true}'}):r.fallback());
  await c.route('https://esm.sh/@netlify/identity@2.0.0**',r=>r.fulfill({status:200,contentType:'application/javascript',body:fs.readFileSync(__dirname+'/stub-identity.js','utf8')}));
  await c.route('**/api/portal/me',r=>r.fulfill({status:401,body:'{}'}));
  await c.route('**/api/suggest',r=>r.request().method()==='POST'?r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({ok:true,ref:'R-1042'})}):r.fallback());
  await c.route('**/api/my-requests',r=>r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({requests:[{title:'A day at the sea for Grade 5',step:'We are reading it',ref:'R-1042',received:'2026-11-23',link:'/projects'}]})}));
  await c.route(u=>u.pathname==='/',r=>r.request().method()==='POST'?r.fulfill({status:200,body:'ok'}):r.fallback());
};
