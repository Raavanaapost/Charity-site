import json,subprocess
T=json.load(open('sc/times.json'));M=json.load(open('marks.json'));END=M['end']
L=[]
for i,t in enumerate(T):
    nx=T[i+1] if i+1<len(T) else END
    d=max(0.001,nx-(0 if i==0 else t))
    L.append(f"file 'sc/f{i:05d}.jpg'\nduration {d:.4f}")
L.append(f"file 'sc/f{len(T)-1:05d}.jpg'")
open('sc.txt','w').write('\n'.join(L))
subprocess.run(['ffmpeg','-y','-v','error','-f','concat','-safe','0','-i','sc.txt','-vf','scale=780:1688,fps=30','-c:v','libx264','-preset','fast','-crf','16','-pix_fmt','yuv420p','screen.mp4'],check=True);print(len(T))
