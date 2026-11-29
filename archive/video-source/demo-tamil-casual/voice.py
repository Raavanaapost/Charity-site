import json,subprocess,parselmouth
from parselmouth.praat import call
from gtts import gTTS
S=json.load(open('script.json'));D={}
for s in S:
    i=s['id'];gTTS(s['say'],lang='ta').save(f'n_{i}.mp3')
    subprocess.run(['ffmpeg','-y','-v','error','-i',f'n_{i}.mp3','-af','silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse','-ar','44100','-ac','1',f'r_{i}.wav'],check=True)
    o=call(parselmouth.Sound(f'r_{i}.wav'),'Change gender',75,500,0.9,122,1.0,0.94);o.save(f'g_{i}.wav','WAV')
    subprocess.run(['ffmpeg','-y','-v','error','-i',f'g_{i}.wav','-af','bass=g=2:f=150','-ar','44100','-ac','1',f'v_{i}.wav'],check=True)
    D[i]=float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',f'v_{i}.wav']))
json.dump(D,open('durs.json','w'),indent=0);print(D,sum(D.values()))
