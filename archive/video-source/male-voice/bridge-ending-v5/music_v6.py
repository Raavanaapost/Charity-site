import numpy as np, json, wave
sr=44100;D=82.3;N=int(sr*D);t=np.arange(N)/sr
mus=np.zeros(N)
def mf(m):return 440*2**((m-69)/12)
def note(st,m,dur=3.0,vel=0.3,bright=1.0):
    i=int(st*sr);n=min(int(dur*sr),N-i)
    if n<=0:return
    tt=np.arange(n)/sr;f=mf(m)
    env=np.minimum(1,tt/0.006)*np.exp(-tt*(1.1+f/900))
    s=sum((bright**k)*a*np.sin(2*np.pi*f*(k+1)*tt*(1+0.0004*k)) for k,a in enumerate([1,.45,.2,.1,.05]))
    mus[i:i+n]+=vel*env*s
def pad(a,b,ch,vol=0.06):
    i,j=int(a*sr),min(int(b*sr),N);tt=np.arange(j-i)/sr;L=(j-i)/sr
    env=np.minimum(1,tt/1.5)*np.minimum(1,(L-tt)/1.5)
    for m in ch:
        f=mf(m)
        for d in (-0.15,0.15):
            mus[i:j]+=vol*env*np.sin(2*np.pi*f*(1+d/100)*tt+m)/len(ch)
beat=60/72  # quarter
bar=4*beat
prog=[(57,[45,57,60,64]),(53,[41,53,57,60]),(60,[48,55,60,64]),(55,[43,55,59,62])]  # Am F C G
def sparse(t0,t1,vol=0.15):
    tcur=t0;k=0
    while tcur<t1:
        root,ch=prog[k%4]
        for j,c in enumerate(ch): note(tcur+j*0.08,c+12 if j else c,4,vol,0.6)
        pad(tcur,tcur+bar+1.5,[c+12 for c in ch[1:]],0.06)
        tcur+=bar;k+=1
def arps(t0,t1,vel,padv,melody=False):
    tcur=t0;k=0
    while tcur<t1:
        root,ch=prog[k%4]
        pattern=[ch[0],ch[1]+12,ch[2]+12,ch[3]+12,ch[2]+24,ch[3]+12,ch[2]+12,ch[1]+12]
        for j,m_ in enumerate(pattern): note(tcur+j*beat/2,m_,2.2,vel,0.7)
        note(tcur,ch[0]-12,4,0.2,0.4)
        pad(tcur,tcur+bar+1.5,[c+12 for c in ch[1:]],padv)
        if melody:
            for j,m_ in enumerate([ch[3]+24,ch[2]+24,ch[3]+24]): note(tcur+j*beat*1.5,m_,2.5,0.08,0.5)
        tcur+=bar;k+=1
sparse(0.3,1.4,0.13)
arps(1.4,18.65,0.11,0.06)
arps(18.65,78.16,0.14,0.08,True)
# final resolve C major at 34.0
for j,m in enumerate([36,48,55,60,64,67,72,76]): note(78.16+j*0.06,m,6,0.11,0.6)
pad(78.16,82.3,[60,64,67,72],0.09)
# soft swells/booms
for tb,v in [(0.5,.3),(12.58,.35),(30.39,.35),(35.33,.4),(48.95,.4),(52.94,.45),(61.77,.3),(68.01,.35),(74.24,.45),(78.16,.25)]:
    i=int(tb*sr);n=int(2.0*sr);tt=np.arange(n)/sr
    mus[i:i+n]+=v*np.exp(-tt*3)*np.sin(2*np.pi*(55-15*tt)*tt)
# reverb
ir_n=int(2.6*sr);ir=np.random.default_rng(1).standard_normal(ir_n)*np.exp(-np.arange(ir_n)/sr*2.4);ir[0]=0
L=N+ir_n;F=1<<int(np.ceil(np.log2(L)))
wet=np.fft.irfft(np.fft.rfft(mus,F)*np.fft.rfft(ir,F),F)[:N]
wet/=np.abs(wet).max();dry=mus/np.abs(mus).max()
mus=0.7*dry+0.45*wet
# voice
import soundfile as sf
TL=json.load(open('enA/timeline.json'))[:8];voice=np.zeros(N)
for i,l in enumerate(TL):
    if i in (0,2,7):continue
    a,s=sf.read(f'enA/v44_{i}.wav');j=int((l['s']-5.4-(6.9 if i>2 else 0))*sr);voice[j:j+len(a)]+=a[:N-j]
for i,l in enumerate(json.load(open('endA/timeline.json'))[:8]):
    a,s=sf.read(f'endA/v44_{i}.wav');j=int((35.8+l['s'])*sr);voice[j:j+len(a)]+=a[:N-j]
# duck
act=(np.abs(voice)>0.01).astype(float);k_=int(0.25*sr)
act=np.convolve(act,np.ones(k_)/k_,'same');act=np.clip(act*4,0,1)
duck=1-0.45*act
mus=mus/np.abs(mus).max()*0.42*duck
mus*=np.minimum(1,t/0.8)*np.minimum(1,(D-t)/2.2)
mix=mus+voice/np.abs(voice).max()*0.85
mix=mix/np.abs(mix).max()*0.95
sf.write('endA/mix_v6.wav',mix.astype(np.float32),sr)
