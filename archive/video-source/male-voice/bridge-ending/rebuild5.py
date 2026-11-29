import json,re,subprocess,numpy as np,soundfile as sf,librosa
from kokoro_onnx import Kokoro
from faster_whisper import WhisperModel
k=Kokoro('/tmp/claude-0/tts/kokoro-v1.0.onnx','/tmp/claude-0/tts/voices-v1.0.bin')
V=0.6*k.get_voice_style('am_michael')+0.4*k.get_voice_style('am_onyx')
L=json.load(open('../v8A/lines.json'));EN=json.load(open('../v8A/timeline.json'))
new5="Every cost has a reason. Every request has a name behind it. And every step, from the first request to the last smile, is witnessed in the open."
a,sr=k.create(new5,voice=V,speed=L[5].get('speed',0.84)*0.95,lang='en-us');nz=np.where(np.abs(a)>0.01)[0];a=a[max(0,nz[0]-400):nz[-1]+800]
sf.write('enA/raw5.wav',a,sr)
subprocess.run(['ffmpeg','-y','-v','error','-i','enA/raw5.wav','-af','bass=g=3:f=150,aecho=0.85:0.6:45|80:0.12|0.08','-ar','44100','-ac','1','enA/v44_5.wav'],check=True)
w=WhisperModel('small.en',compute_type='int8');seg,_=w.transcribe(librosa.resample(a,orig_sr=sr,target_sr=16000));print('heard:',' '.join(s.text for s in seg))
T=[];cur=1.4
for i in range(len(L)):
    r,s_=sf.read(f'enA/raw{i}.wav');d=len(r)/s_
    text=new5 if i==5 else L[i]['say'];ws=text.split() if i==5 else [x[0] for x in EN[i]['words']]
    Lc=sum(len(x)+1 for x in ws);acc=0;Wd=[]
    for x in ws:Wd.append([x,round(cur+d*acc/Lc,3)]);acc+=len(x)+1
    T.append({'s':round(cur,3),'e':round(cur+d,3),'words':Wd});cur+=d+1.3
json.dump(T,open('enA/timeline.json','w'));open('enA/timeline.js','w').write('window.TL='+json.dumps(T)+';')
K=[(0,0)]+[p for a_,b in zip(EN,T) for p in ((a_['s'],b['s']),(a_['e'],b['e']))]
def M(x):
    if x>=K[-1][0]:return x-K[-1][0]+K[-1][1]
    for (a_,b),(c,d) in zip(K,K[1:]):
        if x<=c:return b+(d-b)*((x-a_)/(c-a_) if c>a_ else 0)
CUT=round(T[7]['e']+1.0,2);E=json.load(open('endA/timeline.json'));D=round(CUT+32,1)
m=open('../v8A/music.py').read()
m=m.replace('D=54.0',f'D={D}',1)
m=re.sub(r'^sparse\(0.3,1.4,0.13\)','sparse(0.3,1.4,0.13)',m,flags=re.M)
m=re.sub(r'^arps\(1.4,25.6,0.11,0.06\)',f'arps(1.4,{M(25.6):.2f},0.11,0.06)',m,flags=re.M)
m=re.sub(r'^arps\(25.6,46.5,0.14,0.08,True\)',f'arps({M(25.6):.2f},{CUT+E[3]["s"]:.2f},0.14,0.08,True)',m,flags=re.M)
fin=CUT+E[5]['s']-0.2
m=re.sub(r'note\(46.8\+j',f'note({fin:.2f}+j',m);m=re.sub(r'^pad\(46.8,54.0',f'pad({fin:.2f},{D}',m,flags=re.M)
m=m.replace('[(0.5,.3),(20.6,.35),(33.0,.35),(37.2,.4),(43.3,.45),(46.8,.25)]',f'[(0.5,.3),({M(20.6):.2f},.35),({M(33.0):.2f},.35),({M(37.2):.2f},.4),({M(43.3):.2f},.45),({CUT+E[2]["s"]:.2f},.4),({CUT+E[3]["s"]:.2f},.45),({fin:.2f},.25)]')
old="TL=json.load(open('timeline.json'));voice=np.zeros(N)\nfor i,l in enumerate(TL):\n    a,s=sf.read(f'v44_{i}.wav');j=int(l['s']*sr);voice[j:j+len(a)]+=a[:N-j]"
assert old in m and 'D='+str(D) in m and f'note({fin:.2f}' in m
m=m.replace(old,"TL=json.load(open('enA/timeline.json'))[:8];voice=np.zeros(N)\nfor i,l in enumerate(TL):\n    a,s=sf.read(f'enA/v44_{i}.wav');j=int(l['s']*sr);voice[j:j+len(a)]+=a[:N-j]\nfor i,l in enumerate(json.load(open('endA/timeline.json'))):\n    a,s=sf.read(f'endA/v44_{i}.wav');j=int((%s+l['s'])*sr);voice[j:j+len(a)]+=a[:N-j]"%CUT)
m=m.replace("sf.write('mix.wav'","sf.write('endA/mix_full.wav'")
open('music_full.py','w').write(m);json.dump({'CUT':CUT,'D':D},open('cut.json','w'));print('CUT',CUT,'D',D)
