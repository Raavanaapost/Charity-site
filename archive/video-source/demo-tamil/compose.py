import json,subprocess,numpy as np,soundfile as sf
M=json.load(open('marks.json'));S=json.load(open('script.json'));Dur=json.load(open('durs.json'));meta=json.load(open('ov/meta.json'))
END=M['end'];ids=[s['id'] for s in S]
nxt={ids[i]:(M[ids[i+1]] if i+1<len(ids) else END) for i in range(len(ids))}
inputs=['-loop','1','-i','ov/bg.png','-i','screen.mp4','-loop','1','-i','ov/corners.png']
f=["[1:v]scale=672:1454,setpts=PTS-STARTPTS[scr]","[0:v][scr]overlay=204:170:shortest=1[a0]","[a0][2:v]overlay=0:0[b0]"]
cur='b0';k=3;n=0
def add(path,x,y,a,b):
    global cur,k,n
    inputs.extend(['-loop','1','-i',path]);o=f'o{n}';f.append(f"[{cur}][{k}:v]overlay={x}:{y}:enable='between(t,{a:.2f},{b:.2f})'[{o}]");cur=o;k+=1;n+=1
voice=[]
for s in S:
    i=s['id'];t0=M[i];t1=nxt[i]
    if i in('intro','outro'):add(f'ov/{i}.png',0,0,t0,t1+0.1 if i=='intro' else END+1)
    if s['step']:add(f'ov/step_{i}.png',0,10,t0,t1)
    vs=t0+0.35;voice.append((vs,i));L=meta[i];tot=sum(L);acc=0
    for j,l in enumerate(L):
        a=vs+Dur[i]*acc/tot;acc+=l;b=vs+Dur[i]*acc/tot+(0.5 if j==len(L)-1 else 0)
        add(f'ov/cap_{i}_{j}.png',0,1625,a,min(b-0.05 if j<len(L)-1 else b,t1))
open('fc.txt','w').write(';\n'.join(f))
# audio: voice + soft music
sr=44100;N=int(sr*(END+0.5));v=np.zeros(N)
for st,i in voice:
    a,_=sf.read(f'v_{i}.wav');j=int(st*sr);v[j:j+len(a)]+=a[:N-j]
t=np.arange(N)/sr;mus=np.zeros(N)
def mf(m):return 440*2**((m-69)/12)
def note(st,m,dur,vel):
    i=int(st*sr);n_=min(int(dur*sr),N-i)
    if n_<=0:return
    tt=np.arange(n_)/sr;fr=mf(m);env=np.minimum(1,tt/0.01)*np.exp(-tt*(1.0+fr/1000))
    mus[i:i+n_]+=vel*env*sum(a*np.sin(2*np.pi*fr*(h+1)*tt) for h,a in enumerate([1,.4,.15]))
prog=[[45,57,60,64],[41,53,57,60],[48,55,60,64],[43,55,59,62]];bar=60/66*4;tc=0.3;kk=0
while tc<END-2:
    ch=prog[kk%4]
    for j,m in enumerate(ch):note(tc+j*0.12,m+12 if j else m,5,0.10)
    note(tc+bar/2,ch[2]+12,3,0.05);tc+=bar;kk+=1
L_=len(mus);ir=np.random.default_rng(1).standard_normal(int(2.4*sr))*np.exp(-np.arange(int(2.4*sr))/sr*2.5)
F=1<<int(np.ceil(np.log2(L_+len(ir))));wet=np.fft.irfft(np.fft.rfft(mus,F)*np.fft.rfft(ir,F),F)[:L_]
mus=0.7*mus/np.abs(mus).max()+0.4*wet/np.abs(wet).max()
act=np.convolve((np.abs(v)>0.01).astype(float),np.ones(int(0.3*sr))/int(0.3*sr),'same');duck=1-0.5*np.clip(act*4,0,1)
mus=mus/np.abs(mus).max()*0.28*duck*np.minimum(1,t/1.0)*np.minimum(1,(END+0.5-t)/2.5)
mix=mus+v/np.abs(v).max()*0.85;mix/=np.abs(mix).max()/0.95
sf.write('mix.wav',mix.astype(np.float32),sr)
cmd=['ffmpeg','-y','-v','error']+inputs+['-i','mix.wav','-filter_complex_script','fc.txt','-map',f'[{cur}]','-map',f'{k}:a','-t',f'{END:.2f}','-r','30','-c:v','libx264','-preset','medium','-crf','20','-pix_fmt','yuv420p','-af','loudnorm=I=-15:TP=-1.5:LRA=11','-ar','44100','-c:a','aac','-b:a','160k','-movflags','+faststart','demo-ta.mp4']
subprocess.run(cmd,check=True);print('ok',END,n)
