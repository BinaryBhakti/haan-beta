"""Reads scenes.json aloud with Kokoro-82M (Apache 2.0) into recordings/film/voice/, with the time of every sentence for the captions.
usage: python scripts/film/voice.py <folder with kokoro.onnx and voices.bin>   needs: pip install kokoro-onnx soundfile"""
import json, re, subprocess, sys
from pathlib import Path
import numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
here = Path(__file__).parent; out = here / '../../recordings/film/voice'; out.mkdir(parents=True, exist_ok=True)
k = Kokoro(f'{sys.argv[1]}/kokoro.onnx', f'{sys.argv[1]}/voices.bin')
PAPA = '“Haan beta, kar li.”'
# What the English rules get wrong: espeak's sounds -> the right ones.
FIX = {'hˈɑːn bˈeɪɾə': 'hˈɑːn bˈeɪtɑː', 'kˈɑːɹ lˈaɪ': 'kˈʌɹ lˈiː', 'pˈoʊstɡɚz': 'pˈoʊstɡɹɛs'}
used = set(); report = []
def speak(line):
    if line == PAPA: a, r = k.create(k.tokenizer.phonemize('हाँ बेटा, कर ली।', 'hi'), 'hm_omega', 0.9, is_phonemes=True)
    else:
        p = k.tokenizer.phonemize(line, 'en-us')
        for a, b in FIX.items():
            if a in p: used.add(a); p = p.replace(a, b)
        a, r = k.create(p, 'af_heart', 0.95, is_phonemes=True)
    loud = np.flatnonzero(np.abs(a) > 0.01); a = a[max(0, loud[0] - r // 50):loud[-1] + r // 12]
    return a * (0.075 / np.sqrt(np.mean(a[np.abs(a) > 0.01] ** 2))), r
times = []
for i, s in enumerate(json.loads((here / 'scenes.json').read_text())['scenes'], 1):
    lines = [x.strip() for x in re.findall(r'“[^”]*[.?!]”|[^.?!“]*(?:“[^”]*[^.?!]”[^.?!]*)?[.?!]', s['say']) if x.strip()]
    assert ''.join(''.join(lines).split()) == ''.join(s['say'].split()), (i, lines)
    said = [speak(x) for x in lines]; r = said[0][1]; talk = sum(len(a) for a, _ in said) / r
    gap = min(1.5, max(0.35, (s['secs'] - 1.6 - talk) / max(1, len(lines) - 1))); t, parts, at = 0, [], []
    for (a, _), line in zip(said, lines): at.append([round(t, 2), round(t + len(a) / r, 2), line]); parts += [a, np.zeros(int(gap * r))]; t += len(a) / r + gap
    sf.write(out / f'{i}.wav', np.concatenate(parts[:-1]), r); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', out / f'{i}.wav', '-c:a', 'aac', '-b:a', '160k', out / f'{i}.m4a'], check=True); (out / f'{i}.wav').unlink()
    times.append(at); print(i, f'scene {s["secs"]} s, voice {t - gap:.1f} s, {len(lines)} sentences, pauses {gap:.2f} s')
assert used == set(FIX), set(FIX) - used
(out / 'times.json').write_text(json.dumps(times, ensure_ascii=False))
