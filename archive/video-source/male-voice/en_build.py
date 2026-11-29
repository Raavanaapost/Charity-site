import json,re,shutil,os,subprocess,soundfile as sf,numpy as np,librosa
from kokoro_onnx import Kokoro
from faster_whisper import WhisperModel
k=Kokoro('/tmp/claude-0/tts/kokoro-v1.0.onnx','/tmp/claude-0/tts/voices-v1.0.bin')
V=0.6*k.get_voice_style('am_michael')+0.4*k.get_voice_style('am_onyx')
w=WhisperModel('small.en',compute_type='int8')

def mapper(EN,T):
    K=[(0,0)]+[p for a,b in zip(EN,T) for p in ((a['s'],b['s']),(a['e'],b['e']))]
    def M(x):
        if x>=K[-1][0]:return x-K[-1][0]+K[-1][1]
        for (a,b),(c,d) in zip(K,K[1:]):
            if x<=c:return b+(d-b)*((x-a)/(c-a) if c>a else 0)
    return M
for tag,src in [('A','v8A'),('B','v8B')]:
    dst=f'en{tag}';src=f'../{src}';os.makedirs(dst,exist_ok=True)
    for f in ['render.js','timeline_old.js','video.html']:shutil.copy(f'{src}/{f}',dst)
    if not os.path.exists(f'{dst}/assets'):shutil.copytree(f'{src}/assets',f'{dst}/assets')
    EN=json.load(open(f'{src}/timeline.json'));L=json.load(open(f'{src}/lines.json'))
    T=[];cur=1.4
    for i,l in enumerate(L):
        a,sr=k.create(l['say'],voice=V,speed=l.get('speed',0.84)*0.95,lang='en-us')
        nz=np.where(np.abs(a)>0.01)[0];a=a[max(0,nz[0]-400):nz[-1]+800]
        sf.write(f'{dst}/raw{i}.wav',a,sr)
        subprocess.run(['ffmpeg','-y','-v','error','-i',f'{dst}/raw{i}.wav','-af','bass=g=3:f=150,aecho=0.85:0.6:45|80:0.12|0.08','-ar','44100','-ac','1',f'{dst}/v44_{i}.wav'],check=True)
        seg,_=w.transcribe(librosa.resample(a,orig_sr=sr,target_sr=16000));heard=' '.join(s.text for s in seg).strip()
        print(tag,i,'|',l['say'],'|',heard)
        d=len(a)/sr;words=[x for x in EN[i]['words']];ws=[x[0] for x in words]
        Lc=sum(len(x)+1 for x in ws);acc=0;W=[]
        for x in ws:W.append([x,round(cur+d*acc/Lc,3)]);acc+=len(x)+1
        T.append({'s':round(cur,3),'e':round(cur+d,3),'words':W});cur+=d+1.3
    M=mapper(EN,T)
    json.dump(T,open(f'{dst}/timeline.json','w'));open(f'{dst}/timeline.js','w').write('window.TL='+json.dumps(T)+';')
    m=open(f'{src}/music.py').read()
    Dold=float(re.search(r'D=([\d.]+)',m).group(1));Dnew=round(M(Dold),1)
    m=m.replace(f'D={Dold}',f'D={Dnew}',1)
    m=re.sub(r'^(sparse|arps)\(([\d.]+),([\d.]+)',lambda g:f'{g.group(1)}({M(float(g.group(2))):.2f},{M(float(g.group(3))):.2f}',m,flags=re.M)
    m=re.sub(r'\((\d+\.\d+),(\.\d+)\)',lambda g:f'({M(float(g.group(1))):.2f},{g.group(2)})',m)
    m=re.sub(r'note\((\d+\.\d+)\+j',lambda g:f'note({M(float(g.group(1))):.2f}+j',m)
    m=re.sub(r'^pad\(([\d.]+),([\d.]+)',lambda g:f'pad({M(float(g.group(1))):.2f},{Dnew}',m,flags=re.M)
    open(f'{dst}/music.py','w').write(m);print(tag,'D',Dold,'->',Dnew)
