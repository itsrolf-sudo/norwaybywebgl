"""Run with numpy and ffmpeg after replacing guest recordings."""
# Guest cues require Rhubarb Lip Sync 1.14 in phonetic mode (no English dictionary).
import json
import tempfile
import base64

# Jaw, rounding, spread and lip compression. Rhubarb groups sounds by
# visible articulation. Use the spectrum below to vary vowels within groups.
poses = {
    'X': (0,0,0,0),            # rest
    'A': (0,0,0,.95),         # p b m
    'B': (.105,0,.32,0),      # t d s n
    'C': (.39,0,.67,0),       # e i
    'D': (.92,0,.17,0),       # a æ
    'E': (.53,.65,0,0),       # å ø
    'F': (.21,.94,0,0),       # o u y
    'G': (.11,0,.18,.46),     # f v
    'H': (.36,0,.29,0),       # l
}

# The boy and Santa keep their existing controls.
adult = set(range(39)) - {4, 7, 18, 19, 22, 23, 34, 37}
delivery = ['']*39

def delivery_keys(frames, strength, tongue, teeth):
    # Normalized autocorrelation over 32 ms, searching lags corresponding
    # to 74-400 Hz. Ignore unvoiced consonants and reject octave multiples.
    signal = frames - frames.mean(1, keepdims=True)
    corr = np.fft.irfft(abs(np.fft.rfft(signal, 1024))**2)[:,:217]
    energy = np.cumsum(signal**2, axis=1)
    lag = np.arange(40,216)
    score = 2*corr[:,lag]/(energy[:,511-lag]+energy[:,511,None]-energy[:,lag-1]+1e-8)
    peaks = (score[:,1:-1] > score[:,:-2]) & (score[:,1:-1] >= score[:,2:])
    score = np.where(peaks,score[:,1:-1],0)
    period = 41+np.argmax(score>=.89*score.max(1,keepdims=True),axis=1)
    voiced = (score.max(1)>.51) & (strength>.18)
    pitch = np.zeros_like(strength)
    if voiced.any():
        pitch[voiced] = np.clip(2.6*np.log2(np.median(period[voiced])/period[voiced]),-1,1)
    def smooth(x,width):
        kernel = np.hanning(width)
        return np.convolve(x,kernel/kernel.sum(),'same')
    pitch = smooth(pitch,11)
    syllable = smooth(strength,9)
    # Prominence relative to the surrounding phrase, including rising pitch.
    accent = smooth(np.clip(.39*syllable + 1.45*(syllable-smooth(strength,29))
                            + .41*np.maximum(0,pitch),0,1),9)
    # Two bytes per key. Interpolate the four controls separately at playback.
    def nibble(x):
        return np.rint(np.clip(x,0,1)*15).astype('uint8')
    articulation = (nibble(smooth(tongue,7))<<4) | nibble(smooth(teeth,5))
    prosody = (np.rint(7*np.clip(pitch,-1,1)+7).astype('uint8')<<4) | nibble(accent)
    keys = np.column_stack([articulation,prosody])
    keys[[0,-1]] = [0,112]
    return base64.b64encode(keys.tobytes()).decode()

def phonetic(i, frames, strength, opening, rounded, spread):
    with tempfile.TemporaryDirectory() as folder:
        path = folder + '/line.wav'
        subprocess.run(['ffmpeg','-v','error','-i',f'guest-{i}.mp3','-ar','16000','-ac','1',path],check=True)
        cues = json.loads(subprocess.check_output(['rhubarb','-r','phonetic','--quiet',
                            '-f','json','--extendedShapes','GHX',path]))['mouthCues']
    time = np.arange(len(strength))*.02
    raw = np.zeros((len(time),4))
    tongue = np.zeros_like(time)
    teeth = np.zeros_like(time)
    for cue in cues:
        selection = (time>=cue['start']) & (time<cue['end'])
        shape = cue['value']
        raw[selection] = poses[shape]
        tongue[selection] = {'H':1, 'B':.57, 'C':.23, 'D':.08}.get(shape,0)
        teeth[selection] = shape=='G'
    if i in adult:
        delivery[i] = delivery_keys(frames, strength, tongue, teeth)
    # Use the audio envelope within a viseme. Keep the bilabial and
    # labiodental contacts distinct, even next to an accented vowel.
    closure = raw[:,3].copy()
    energy = np.minimum(1,strength*2.55)
    rest = ~np.any(raw,axis=1)
    raw[:,:3] *= energy[:,None]
    raw[:,0] = (.72*raw[:,0]+.28*opening)*(1-closure)
    raw[:,1] = (.83*raw[:,1]+.17*rounded)*(1-closure)
    raw[:,2] = (.82*raw[:,2]+.18*spread)*(1-closure)
    raw[rest] *= .22
    raw[strength < .018,:3] = 0
    # Anticipatory coarticulation, with faster attack for plosives.
    out = np.empty_like(raw)
    for k,kernel in enumerate(([.10,.26,.36,.20,.08],[.18,.32,.29,.16,.05],
                               [.12,.29,.33,.19,.07],[.22,.65,.13])):
        out[:,k] = np.convolve(raw[:,k],kernel,'same')
    if i in adult:
        # Let a rounded vowel recruit the lips before the jaw opens.
        # Sustain the corners just beyond a vowel while preserving closures.
        lead = np.convolve(raw[:,1],[.16,.26,.23,.18,.11,.05,.01],'same')
        out[:,1] = np.maximum(out[:,1],lead*.94)
        out[:,2] = np.maximum(out[:,2],np.convolve(raw[:,2],[.04,.15,.28,.32,.21],'same')*.87)
        out[:,0] *= 1-.21*teeth
    out[:,3] = np.maximum(out[:,3],.91*closure)
    out[:,0] *= (1-out[:,3])**1.5
    out[:,1:3] *= 1-.65*out[:,3,None]
    out[:4] *= np.linspace(0,1,4)[:,None]
    out[-4:] *= np.linspace(1,0,4)[:,None]
    return out

import subprocess
import numpy as np

def motion(i):
    pcm = subprocess.check_output(['ffmpeg','-v','error','-i',f'guest-{i}.mp3',
                                   '-ar','16000','-ac','1','-f','f32le','-'])
    x = np.frombuffer(pcm, dtype='<f')
    # 32 ms Hann windows, 20 ms apart. Vocal tract resonances provide
    # approximate vowel shapes, while hiss and closures suppress jaw motion.
    frames = np.lib.stride_tricks.sliding_window_view(np.pad(x,256),512)[::320]
    power = abs(np.fft.rfft(frames*np.hanning(512)))**2
    bass, low, mid, bright, hiss = [power[:,a:b].sum(1) for a,b in
                                   [(3,14),(14,31),(31,53),(53,110),(110,230)]]
    total = bass+low+mid+bright+hiss+1e-8
    rms = np.sqrt(total)
    strength = np.clip((rms/np.percentile(rms,94)-.045)*1.25,0,1)**.68
    voiced = strength*(1-hiss/total)
    opening = voiced*(.35+.65*np.clip(2.8*low/total,0,1))
    roundness = voiced*np.clip((bass+mid-2*bright)/total-.24,0,1)
    spread = strength*np.clip((3*bright+hiss)/total,0,1)
    # Anticipate lip articulation slightly ahead of the acoustic onset.
    jaw = np.convolve(opening,[.07,.17,.28,.27,.15,.06],'same')
    shapes = [np.convolve(v,[.10,.25,.35,.21,.09],'same') for v in (roundness,spread)]
    data = np.column_stack([jaw,*[np.roll(v,-1) for v in shapes]])
    if i == 22:
        # Preserve Santa's existing separate departure envelope.
        data = np.column_stack([data,np.zeros(len(data))])
    else:
        data = phonetic(i,frames,strength,opening,roundness,spread)
    # Limit displacement at the narrow lower lip triangles of the woman.
    if i in (1,3,5,8,13,15,16,21,24,26,29,31,33,36):
        data[:,:3] *= .86
    data[[0,-1]]=0
    return base64.b64encode(np.rint(np.clip(data,0,1)*255).astype('uint8')).decode()

tracks = [motion(i) for i in range(39)]
with open('speech.js','w') as f:
    print('// Generated by bake-speech.py. Interleaved jaw, rounding, spread and compression at 50 Hz.',file=f)
    print('export const speech = [',file=f)
    for track in tracks:
        print("  '"+track+"',",file=f)
    print(']',file=f)
    print('// Tongue lift, lip-to-tooth contact, pitch and accent at 50 Hz.',file=f)
    print('export const delivery = [',file=f)
    for track in delivery:
        print('  "'+track+'",',file=f)
    print(']',file=f)
