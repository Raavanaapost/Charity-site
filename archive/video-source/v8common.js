// shared pieces for the two final Raavanaa videos
const $=id=>document.getElementById(id), NS='http://www.w3.org/2000/svg';
const cl=x=>Math.max(0,Math.min(1,x)), ez=x=>{x=cl(x);return x*x*(3-2*x)};
const ob=x=>{x=cl(x);const c=1.7;return 1+(c+1)*Math.pow(x-1,3)+c*Math.pow(x-1,2)};
const win=(t,a,b,c,d)=>ez((t-a)/(b-a))*(1-ez((t-c)/(d-c)));
const lerp=(a,b,p)=>a+(b-a)*p;
const TL=window.TL, TLO=window.TLO||window.TL, W=(l,i)=>TLO[l].words[i][1];
function warp(t){const K=[[0,0]];TL.forEach((l,i)=>{K.push([l.s,TLO[i].s]);K.push([l.e,TLO[i].e])});K.push([1e4,1e4-TL[TL.length-1].e+TLO[TLO.length-1].e]);for(let i=0;i<K.length-1;i++){const[a,b]=K[i],[c,d]=K[i+1];if(t<=c)return b+(d-b)*(c>a?(t-a)/(c-a):0)}return t}
function rnd(i){const x=Math.sin(i*127.1+311.7)*43758.5453;return x-Math.floor(x)}
function el(tag,attrs,parent){const e=document.createElementNS(NS,tag);for(const k in attrs)e.setAttribute(k,attrs[k]);parent.appendChild(e);return e}
const COLS=['#1f7a47','#b97a06','#c8381e','#e5851a','#3f9a5f','#f3c867'];
const P=(x,y,s,c,up=true)=>`<g transform="translate(${x} ${y}) scale(${s})" fill="${c}"><circle cx="0" cy="-31" r="6.6"/><path d="${up?'M-4.5-19-13-31M4.5-19 13-31':'M-4.5-18-10-5M4.5-18 10-5'}" stroke-width="5.4" stroke-linecap="round" fill="none" stroke="${c}"/><rect x="-6.5" y="-23" width="13" height="30" rx="5.5"/></g>`;
const HRT=(x,y,s,c)=>`<path transform="translate(${x} ${y}) scale(${s})" d="M0 3.2C-5.5-3.4-13 2.6 0 12.5 13 2.6 5.5-3.4 0 3.2Z" fill="${c}"/>`;
const DR={
 sea:`<rect width="300" height="300" fill="#fde9c4"/><circle cx="220" cy="80" r="34" fill="#f7c63a"/><path d="M0 150C50 140 100 160 150 150 200 140 250 160 300 150V300H0Z" fill="#2f8fa3"/><path d="M0 185C50 175 100 195 150 185 200 175 250 195 300 185V300H0Z" fill="#1f6f86"/><path d="M0 240C80 225 200 232 300 220V300H0Z" fill="#f0d9a6"/>${P(110,262,2.4,'#c8381e')}${P(170,262,2.0,'#1f7a47')}`,
 party:`<rect width="300" height="300" fill="#fdeedd"/><path d="M60 40q-6 30 4 60M240 30q8 30-4 64" stroke="#8a7650" stroke-width="2" fill="none"/><ellipse cx="60" cy="40" rx="22" ry="28" fill="#c8381e"/><ellipse cx="240" cy="30" rx="22" ry="28" fill="#3f9a5f"/><ellipse cx="205" cy="58" rx="18" ry="23" fill="#f7c63a"/><rect x="95" y="150" width="110" height="60" rx="10" fill="#f3c867"/><rect x="95" y="150" width="110" height="16" rx="8" fill="#fff"/><rect x="110" y="112" width="80" height="40" rx="8" fill="#e5851a"/><rect x="110" y="112" width="80" height="12" rx="6" fill="#fff"/><g fill="#fff6c8"><rect x="128" y="88" width="6" height="24" rx="2"/><rect x="147" y="84" width="6" height="28" rx="2"/><rect x="166" y="88" width="6" height="24" rx="2"/></g><g fill="#ffb347"><ellipse cx="131" cy="82" rx="5" ry="8"/><ellipse cx="150" cy="78" rx="5" ry="8"/><ellipse cx="169" cy="82" rx="5" ry="8"/></g><rect x="60" y="210" width="180" height="10" rx="5" fill="#8c5a2a"/>${P(60,280,2.2,'#1f7a47')}${P(240,280,2.2,'#c8381e')}${P(150,292,1.9,'#e5851a')}`,
 uniform:`<rect width="300" height="300" fill="#dfeef2"/><path d="M150 40v18" stroke="#8a7650" stroke-width="5"/><path d="M150 58L70 92M150 58L230 92" stroke="#8a7650" stroke-width="5"/><path d="M118 92L66 116L82 156L98 148V250H202V148L218 156L234 116L182 92Q150 116 118 92Z" fill="#fff" stroke="#c9d3d6" stroke-width="3"/><path d="M150 112V250" stroke="#e1e6e8" stroke-width="3"/><circle cx="150" cy="140" r="4" fill="#c9d3d6"/><circle cx="150" cy="172" r="4" fill="#c9d3d6"/><path d="M230 56l6 16 16 6-16 6-6 16-6-16-16-6 16-6z" fill="#f7c63a"/>`,
 meal:`<rect width="300" height="300" fill="#fdf0d2"/><path d="M30 160Q150 40 280 150 150 270 30 160Z" fill="#3f9a5f"/><ellipse cx="150" cy="160" rx="90" ry="62" fill="#fff"/><ellipse cx="132" cy="156" rx="40" ry="26" fill="#fff" stroke="#eee6d6" stroke-width="3"/><circle cx="186" cy="140" r="16" fill="#e5851a"/><circle cx="190" cy="176" r="14" fill="#c8381e"/><circle cx="156" cy="190" r="12" fill="#b97a06"/>${P(40,290,1.6,'#1f7a47')}${P(260,290,1.6,'#c8381e')}${P(150,300,1.4,'#e5851a')}`,
 bus:`<rect width="300" height="300" fill="#fdf0d2"/><path d="M0 170L90 70 150 140 220 60 300 170Z" fill="#3f9a5f"/><path d="M0 210C80 190 220 200 300 215V300H0Z" fill="#1f7a47"/><rect x="0" y="236" width="300" height="14" fill="#8c7a5a"/><rect x="70" y="170" width="160" height="70" rx="16" fill="#eaa21c"/><g fill="#fff8e6"><rect x="84" y="180" width="30" height="22" rx="5"/><rect x="120" y="180" width="30" height="22" rx="5"/><rect x="156" y="180" width="30" height="22" rx="5"/><rect x="192" y="180" width="28" height="22" rx="5"/></g><circle cx="104" cy="242" r="15" fill="#2b2b2b"/><circle cx="198" cy="242" r="15" fill="#2b2b2b"/>`,
 books:`<rect width="300" height="300" fill="#f6ecd9"/><rect x="70" y="200" width="160" height="34" rx="6" fill="#1f7a47"/><rect x="84" y="166" width="140" height="34" rx="6" fill="#c8381e"/><rect x="62" y="132" width="170" height="34" rx="6" fill="#b97a06"/><path d="M200 70L250 120" stroke="#e5851a" stroke-width="16" stroke-linecap="round"/><path d="M250 120l12 12" stroke="#4a3a20" stroke-width="8" stroke-linecap="round"/>`,
 swing:`<rect width="300" height="300" fill="#e9f3df"/><path d="M0 240C100 225 200 230 300 240V300H0Z" fill="#3f9a5f"/><path d="M60 240V60H240V240" stroke="#8c5a2a" stroke-width="12" fill="none"/><path d="M130 60V170M170 60V170" stroke="#6b5a42" stroke-width="4"/><rect x="122" y="168" width="56" height="10" rx="4" fill="#8c5a2a"/>${P(150,168,2.2,'#e5851a')}`
};
const svgDR=(k,w=300)=>`<svg width="${w}" height="${w}" viewBox="0 0 300 300">${DR[k]}</svg>`;
function pol(id,k,cap){return `<div class="pol" id="${id}"><div class="ph">${svgDR(k)}</div><div class="cap">${cap}</div></div>`}
function polT(e,o,x,y,rot,sc,gray=0,blur=0){e.style.opacity=o;e.style.transform=`translate(${x}px,${y}px) rotate(${rot}deg) scale(${sc})`;e.style.filter=((gray?`grayscale(${gray}) `:'')+(blur?`blur(${blur}px)`:''))||'none'}
// a phone with a list of needs
function phoneHTML(items){return `<div class="phone" id="phone"><div class="scr"><div class="ph-h"><img src="assets/logo.png"></div><div class="ph-list" id="phList">${items.map((it,i)=>`<div class="pc" id="pc${i}"><div class="th">${svgDR(it[0],130)}</div><div class="pt"><b>${it[1]}</b><div class="pb"><i style="width:${it[2]}%"></i></div><div class="ps">${it[3]}</div></div><div class="hh">${'<svg width="44" height="44" viewBox="-16 -16 32 32"><path d="M0 3.2C-5.5-3.4-13 2.6 0 12.5 13 2.6 5.5-3.4 0 3.2Z" transform="scale(1.6) translate(0 -5)" fill="#c8381e"/></svg>'}</div></div>`).join('')}</div></div></div>`}
const COMMON_CSS=`
html,body{margin:0;width:1080px;height:1920px;overflow:hidden;background:#fbf6ea}
#stage{position:relative;width:1080px;height:1920px;overflow:hidden;background:radial-gradient(ellipse 1000px 1200px at 540px 820px,#fffaf0 0%,#fbf6ea 55%,#efe0bf 100%)}
svg.full{position:absolute;left:0;top:0}
.pol{position:absolute;width:300px;padding:20px 20px 0;margin-left:-170px;margin-top:-200px;background:#fff;box-shadow:0 22px 50px rgba(70,45,10,.22);border-radius:6px;opacity:0}
.pol .cap{height:80px;line-height:80px;text-align:center;font-family:Caveat,cursive;font-weight:600;font-size:44px;color:#4a3a20}
.pol .ph{width:300px;height:300px;overflow:hidden}
.pol svg,.pc svg{display:block}
.phone{position:absolute;left:250px;top:170px;width:580px;height:1080px;border-radius:76px;background:#1b1b1b;padding:20px;box-sizing:border-box;box-shadow:0 40px 90px rgba(60,40,10,.3);opacity:0}
.scr{width:100%;height:100%;border-radius:58px;background:#fbf6ea;overflow:hidden;position:relative}
.ph-h{position:relative;z-index:2;background:#fbf6ea;height:130px;display:flex;align-items:center;justify-content:center;border-bottom:2px solid #efe3c8}
.ph-h img{width:300px}
.ph-list{padding:20px 22px}
.pc{display:flex;gap:18px;align-items:center;background:#fff;border-radius:26px;padding:14px;margin-bottom:18px;box-shadow:0 6px 18px rgba(60,40,10,.08);position:relative}
.pc .th{width:130px;height:130px;border-radius:18px;overflow:hidden;flex:none}
.pc .pt{flex:1}.pc b{font-family:Inter,sans-serif;font-weight:800;font-size:30px;color:#1f4d3a}
.pb{height:14px;border-radius:7px;background:#efe3c8;margin:12px 0 8px;overflow:hidden}.pb i{display:block;height:100%;background:#1f7a47;border-radius:7px}
.ps{font-family:Inter,sans-serif;font-weight:700;font-size:22px;color:#8a7650}
.pc .hh{position:absolute;right:14px;top:10px;opacity:0}
#cap{position:absolute;left:60px;right:60px;top:1450px;text-align:center;font-family:Inter,sans-serif;font-weight:800;font-size:66px;line-height:1.22;letter-spacing:-.5px}
#cap span{display:inline-block;margin:0 12px}
.big{position:absolute;left:30px;right:30px;text-align:center;font-family:Cinzel,serif;font-weight:800;line-height:1.02;opacity:0}
.ser{position:absolute;left:60px;right:60px;text-align:center;font-family:'Cormorant Garamond',serif;font-style:italic;font-weight:600;opacity:0}
.pill{position:absolute;left:50%;padding:24px 60px;border-radius:999px;background:#1f4d3a;color:#fbf6ea;font-family:Inter,sans-serif;font-weight:700;font-size:48px;white-space:nowrap;opacity:0}
.card{position:absolute;left:150px;top:300px;width:780px;box-sizing:border-box;padding:30px;border-radius:44px;background:#fff;box-shadow:0 30px 80px rgba(60,40,10,.2);opacity:0}
.ledger .lh,.card .lh{font-family:Cinzel,serif;font-weight:800;font-size:46px;color:#1f4d3a;text-align:center;margin:6px 0 20px}
.lr{display:flex;align-items:center;gap:20px;margin:16px 0}
.dot{width:54px;height:54px;border-radius:50%;flex:none}
.lb{height:18px;border-radius:9px;background:#ece2cc;flex:1}
.lam{width:120px;height:18px;border-radius:9px;background:#d9c7a3;flex:none}
.tx{font-family:Inter,sans-serif;font-weight:800;font-size:34px;color:#1f4d3a}
`;
document.head.insertAdjacentHTML('beforeend',`<style>${COMMON_CSS}</style>`);
const capEl=()=>$('cap');let capLine=-2;
function caption(t0,hide){const t=window.REAL_T??t0;
  let li=-1;for(let i=0;i<TL.length;i++){if(t>=TL[i].s-0.15&&t<TL[i].e+0.6)li=i}
  if(hide.includes(li))li=-1;
  const c=capEl();
  if(li!==capLine){capLine=li;c.innerHTML=li<0?'':TL[li].words.map(w=>`<span>${w[0]}</span>`).join('')}
  if(li<0)return;const end=TL[li].e+0.6,sp=c.children;
  [...sp].forEach((s,i)=>{const ws=TL[li].words[i][1];const p=ez((t-ws+0.05)/0.22);
    const cur=t>=ws&&(i===sp.length-1?t<TL[li].e:t<TL[li].words[i+1][1]);
    s.style.opacity=p*(1-ez((t-end+0.35)/0.35));s.style.transform=`translateY(${(1-p)*26}px) scale(${cur?1.06:1})`;
    s.style.color=cur?'#c8381e':'#1f4d3a';s.style.textShadow='0 2px 18px rgba(255,250,235,.95)'});
}
function show(e,v,dy=40,sc=0.04){e.style.opacity=v;e.style.transform=`translateY(${(1-v)*dy}px) scale(${1-sc+sc*v})`}
function bigIn(e,v,out){e.style.opacity=v*out;e.style.transform=`scale(${1.4-0.4*v})`;e.style.filter=`blur(${(1-v)*12}px)`}
// dignity: two people with a heart between, equal
const DIGNITY=`<g id="dig"><circle cx="540" cy="820" r="380" fill="url(#glow)"/>
 <g id="dgA">${P(330,1000,7,'#e5851a')}</g><g id="dgB">${P(750,1000,7,'#1f7a47')}</g>
 <g id="dgH">${HRT(540,760,9,'#c8381e')}</g>
 <rect x="230" y="1012" width="200" height="22" rx="11" fill="#e0a422"/><rect x="650" y="1012" width="200" height="22" rx="11" fill="#e0a422"/></g>`;
