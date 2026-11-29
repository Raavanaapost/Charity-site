import json,sys,subprocess
from gtts import gTTS
for tag in 'AB':
    for i,l in enumerate(json.load(open(f'lines{tag}.json'))):
        gTTS(l,lang='ta').save(f'{tag}{i}.mp3')
        # trim silence, 44.1k mono
        subprocess.run(['ffmpeg','-y','-v','error','-i',f'{tag}{i}.mp3','-af','silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse','-ar','44100','-ac','1',f'{tag}{i}.wav'],check=True)
