"""Optional local speech worker. Input and audio stay in memory."""
import base64
import contextlib
import io
from functools import lru_cache
import json
from pathlib import Path
import sys

import mlx.core as mx
import soundfile as sf
from mlx_audio.tts.utils import load_model

lab = Path(__file__).resolve().parents[1] / 'Voice Lab'
prompt = 'Suppose two machines are trying to agree on a single value. One of them sends a message and waits for a reply.'
with contextlib.redirect_stdout(sys.stderr):
    model = load_model(str(lab / 'base'))

@lru_cache(maxsize=6)
def reference(name):
    if name not in ('Architect','Pioneer','Engineer','Professor','Visionary','Logician'):
        raise ValueError('Unknown narrator')
    clip, rate = sf.read(lab / f'{name}-reference.wav', dtype='float32')
    assert rate == 24000
    return mx.array(clip)

def synthesize(name,text):
    mx.random.seed(21)
    result = next(model.generate(text=text, ref_audio=reference(name), ref_text=prompt,
                                lang_code='english', temperature=0.65,
                                max_tokens=min(480, max(65, len(text.split()) * 12 + 30))))
    out = io.BytesIO()
    sf.write(out, result.audio.tolist(), result.sample_rate, format='WAV', subtype='PCM_16')
    return out.getvalue()

for line in sys.stdin:
    try:
        with contextlib.redirect_stdout(sys.stderr):
            audio = synthesize(*json.loads(line))
        print(base64.b64encode(audio).decode(), flush=True)
    except Exception:
        print('Speech generation failed',file=sys.stderr)
        print('',flush=True)
