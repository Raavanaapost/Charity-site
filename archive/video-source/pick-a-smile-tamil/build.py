import json,re,shutil,os,subprocess,soundfile as sf
TR_COMMON={"'A school trip'":"'பள்ளிச் சுற்றுலா'","'A birthday party'":"'பிறந்தநாள் விழா'","'A good meal'":"'நல்ல உணவு'","'New books'":"'புதிய புத்தகங்கள்'","'A day at the sea'":"'கடற்கரையில் ஒரு நாள்'","'Playtime'":"'விளையாட்டு நேரம்'","'Waiting for a smile'":"'புன்னகைக்காகக் காத்திருக்கிறது'","'Almost there'":"'கிட்டத்தட்ட நிறைவு'","'New today'":"'இன்று புதிது'","'Because of you'":"'உங்களால்தான்'","'A trip'":"'சுற்றுலா'","'A birthday'":"'பிறந்தநாள்'","'One person'":"'ஒருவர்'","'A family'":"'ஒரு குடும்பம்'","'A group'":"'ஒரு குழு'","'An organisation'":"'ஒரு அமைப்பு'",
 ">A good meal<":">நல்ல உணவு<",">The whole moment<":">முழுத் தருணம்<",">A part of it<":">அதில் ஒரு பகுதி<",">What it costs<":">அதன் செலவு<",">Made possible by<":">சாத்தியமாக்கியவர்கள்<",
 "Pick<br>a smile.":"ஒரு புன்னகையைத்<br>தேர்ந்தெடுங்கள்.","Make it<br>happen.":"அதை<br>நிகழ்த்துங்கள்.",">Create a moment.<":">ஒரு தருணத்தை உருவாக்குங்கள்.<",
 ">Submit a need<":">தேவையைச் சமர்ப்பியுங்கள்<",">What is needed<":">என்ன தேவை<",">Where<":">எங்கே<",">Why it matters<":">அது ஏன் முக்கியம்<",">Submit<":">சமர்ப்பி<",
 "Vouched &#10003;":"உறுதியளிக்கப்பட்டது &#10003;","Submit<br>a need.":"ஒரு தேவையைச்<br>சமர்ப்பியுங்கள்.","Let's create<br>those moments.":"அந்தத் தருணங்களை<br>உருவாக்குவோம்.","Together, we make<br>it happen.":"ஒன்றாக, நாம்<br>அதை நிகழ்த்துவோம்."}
FONT='<link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Tamil:wght@500;700;800&family=Noto+Serif+Tamil:wght@700;800&display=swap" rel="stylesheet">'
CSS='''<style>
#cap,.tx,.chip,.pc b,.ps,.plusL,.fl,.send,.req .rt,.pill{font-family:'Noto Sans Tamil',Inter,sans-serif!important;letter-spacing:0!important}
#cap{font-size:54px!important;line-height:1.35!important;top:1440px!important}#cap span{margin:0 9px!important}
.big,.lh,.stamp,.ser{font-family:'Noto Serif Tamil',serif!important;font-style:normal!important;line-height:1.3!important}
.pol .cap{font-family:'Noto Sans Tamil',sans-serif!important;font-size:34px!important;font-weight:700!important}
.big{font-size:76px!important}.ser{font-size:60px!important}.stamp{font-size:30px!important}.lh{font-size:40px!important}
.pc b{font-size:28px!important}.ps{font-size:19px!important}.chip{font-size:26px!important}.plusL{font-size:38px!important}.fl{font-size:30px!important}.req .rt{font-size:40px!important}
</style>'''
CAPJS='''
caption=function(t0,hide){const t=window.REAL_T??t0;
  let li=-1;for(let i=0;i<TL.length;i++){if(t>=TL[i].s-0.15&&t<TL[i].e+0.6)li=i}
  if(hide.includes(li))li=-1;const c=$('cap');
  if(li<0){c.innerHTML='';window._ck='';return}
  const ws=TL[li].words;const grp=[];let g=0;ws.forEach((w,i)=>{grp.push(g);if(/[.?!]$/.test(w[0])&&i<ws.length-1)g++});
  let cw=0;ws.forEach((w,i)=>{if(t>=w[1]-0.15)cw=i});const cg=grp[cw];
  const key=li+':'+cg;const idx=ws.map((w,i)=>i).filter(i=>grp[i]===cg);
  if(window._ck!==key){window._ck=key;c.innerHTML=idx.map(i=>`<span>${ws[i][0]}</span>`).join('')}
  const last=g===cg;const gEnd=last?TL[li].e:ws[idx[idx.length-1]+1][1];const end=last?TL[li].e+0.6:gEnd;
  [...c.children].forEach((s,k)=>{const i=idx[k];const st=ws[i][1];const p=ez((t-st+0.05)/0.22);
    const cur=t>=st&&(i===ws.length-1?t<TL[li].e:t<ws[i+1][1]);
    s.style.opacity=p*(last?(1-ez((t-end+0.35)/0.35)):1);s.style.transform=`translateY(${(1-p)*26}px) scale(${cur?1.06:1})`;
    s.style.color=cur?'#c8381e':'#1f4d3a';s.style.textShadow='0 2px 18px rgba(255,250,235,.95)'});
};
'''
def tl_for(tag,src):
    EN=json.load(open(f'{src}/timeline.json'));lines=json.load(open(f'lines{tag}.json'))
    T=[];cur=1.4
    for i,l in enumerate(lines):
        a,sr=sf.read(f'f_{tag}{i}.wav');d=len(a)/sr
        words=l.split();L=sum(len(w)+1 for w in words);acc=0;W=[]
        for w in words:W.append([w,round(cur+d*acc/L,3)]);acc+=len(w)+1
        T.append({'s':round(cur,3),'e':round(cur+d,3),'words':W});cur+=d+1.4
    return EN,T
def mapper(EN,T):
    K=[(0,0)]+[p for a,b in zip(EN,T) for p in ((a['s'],b['s']),(a['e'],b['e']))]
    def M(x):
        if x>=K[-1][0]:return x-K[-1][0]+K[-1][1]
        for (a,b),(c,d) in zip(K,K[1:]):
            if x<=c:return b+(d-b)*((x-a)/(c-a) if c>a else 0)
    return M
for tag,src,name in [('A','v8A','pick-a-smile'),('B','v8B','list-your-project')]:
    dst=f'ta{tag}';src=f'../{src}'
    os.makedirs(dst,exist_ok=True)
    for f in ['render.js','timeline_old.js']:shutil.copy(f'{src}/{f}',dst)
    if not os.path.exists(f'{dst}/assets'):shutil.copytree(f'{src}/assets',f'{dst}/assets')
    EN,T=tl_for(tag,src);M=mapper(EN,T)
    json.dump(T,open(f'{dst}/timeline.json','w'),ensure_ascii=False)
    open(f'{dst}/timeline.js','w').write('window.TL='+json.dumps(T,ensure_ascii=False)+';')
    for i in range(len(T)):shutil.copy(f'f_{tag}{i}.wav',f'{dst}/v44_{i}.wav')
    h=open(f'{src}/video.html').read()
    for k in sorted(TR_COMMON,key=len,reverse=True):h=h.replace(k,TR_COMMON[k])
    h=h.replace('</head>',FONT+CSS+'</head>',1)
    i=h.rindex('window.render=function');h=h[:i]+CAPJS+h[i:]
    h=h.replace('../v8common.js','../v8common.js')
    open(f'{dst}/video.html','w').write(h)
    # music: remap numeric times
    m=open(f'{src}/music.py').read()
    Dold=float(re.search(r'D=([\d.]+)',m).group(1));Dnew=round(M(Dold),1)
    m=m.replace(f'D={Dold}',f'D={Dnew}',1)
    m=re.sub(r'^(sparse|arps)\(([\d.]+),([\d.]+)',lambda g:f'{g.group(1)}({M(float(g.group(2))):.2f},{M(float(g.group(3))):.2f}',m,flags=re.M)
    m=re.sub(r'\((\d+\.\d+),(\.\d+)\)',lambda g:f'({M(float(g.group(1))):.2f},{g.group(2)})',m)
    m=re.sub(r'note\((\d+\.\d+)\+j',lambda g:f'note({M(float(g.group(1))):.2f}+j',m)
    m=re.sub(r'^pad\(([\d.]+),([\d.]+)',lambda g:f'pad({M(float(g.group(1))):.2f},{Dnew}',m,flags=re.M)
    open(f'{dst}/music.py','w').write(m)
    print(tag,name,'D',Dold,'->',Dnew,'end',T[-1]['e'])
