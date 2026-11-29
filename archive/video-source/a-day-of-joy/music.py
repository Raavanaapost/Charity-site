import numpy as np, json, wave
sr=44100;D=66.0;N=int(sr*D);t=np.arange(N)/sr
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
# night: sparse chords 0-9.4
tcur=0.3;k=0
while tcur<26.4:
    root,ch=prog[k%4]
    for j,m in enumerate(ch): note(tcur+j*0.05,m+12 if j else m,4,0.16,0.6)
    pad(tcur,tcur+bar+1.5,[c+12 for c in ch[1:]],0.05)
    tcur+=bar;k+=1
# dawn onward: arpeggios
tcur=26.4;k=0
while tcur<49.0:
    root,ch=prog[k%4]
    pattern=[ch[0],ch[1]+12,ch[2]+12,ch[3]+12,ch[2]+12+12,ch[3]+12,ch[2]+12,ch[1]+12]
    for j,m in enumerate(pattern): note(tcur+j*beat/2,m,2.2,0.13 if tcur<29.6 else 0.15,0.7)
    note(tcur,ch[0]-12,4,0.2,0.4)
    pad(tcur,tcur+bar+1.5,[c+12 for c in ch[1:]],0.06 if tcur<29.6 else 0.08)
    if 36<=tcur<46: # melody on top
        for j,m in enumerate([ch[3]+24,ch[2]+24,ch[3]+24]): note(tcur+j*beat*1.5,m,2.5,0.09,0.5)
    tcur+=bar;k+=1
tcur=49.0;k=0
while tcur<59.0:
    root,ch=prog[k%4]
    for j,c in enumerate(ch): note(tcur+j*0.08,c+12 if j else c,4,0.15,0.6)
    pad(tcur,tcur+bar+1.5,[c+12 for c in ch[1:]],0.06)
    tcur+=bar;k+=1
# final resolve C major at 34.0
for j,m in enumerate([36,48,55,60,64,67,72,76]): note(59.3+j*0.06,m,6.5,0.11,0.6)
pad(59.3,66.0,[60,64,67,72],0.09)
# soft swells/booms
for tb,v in [(26.7,.45),(29.7,.45),(40.2,.3),(55.5,.45),(59.3,.25)]:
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
TL=json.load(open('timeline.json'));voice=np.zeros(N)
for i,l in enumerate(TL):
    a,s=sf.read(f'v44_{i}.wav');j=int(l['s']*sr);voice[j:j+len(a)]+=a[:N-j]
# duck
act=(np.abs(voice)>0.01).astype(float);k_=int(0.25*sr)
act=np.convolve(act,np.ones(k_)/k_,'same');act=np.clip(act*4,0,1)
duck=1-0.45*act
mus=mus/np.abs(mus).max()*0.42*duck
mus*=np.minimum(1,t/0.8)*np.minimum(1,(D-t)/2.2)
mix=mus+voice/np.abs(voice).max()*0.85
mix=mix/np.abs(mix).max()*0.95
sf.write('mix.wav',mix.astype(np.float32),sr)
