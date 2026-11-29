import json, soundfile as sf, numpy as np, sys
from kokoro_onnx import Kokoro
k=Kokoro('/tmp/claude-0/tts/kokoro-v1.0.onnx','/tmp/claude-0/tts/voices-v1.0.bin')
lines=json.load(open('lines.json'))
voice=sys.argv[1] if len(sys.argv)>1 else 'af_heart'
out=[]
for i,l in enumerate(lines):
    a,sr=k.create(l['say'],voice=voice,speed=l.get('speed',0.9),lang='en-us')
    # trim silence
    nz=np.where(np.abs(a)>0.01)[0]; a=a[max(0,nz[0]-400):nz[-1]+800]
    sf.write(f'line{i}.wav',a,sr); out.append(len(a)/sr)
json.dump(out,open('durs.json','w')); print(out, sr)
