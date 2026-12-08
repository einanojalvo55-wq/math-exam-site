#!/usr/bin/env python3
"""הכנת קבצי הקריינות לאתר.

מריצים מתיקיית הפרויקט:  python3 tools/audio.py

לכל קובץ assets/audio/narration-<topic>-<video>.(ogg|opus|mp3|m4a|wav) שיש לידו
קובץ תזמונים narration-<topic>-<video>.json, הסקריפט:
  1. יוצר גרסת ogg (לכרום ואנדרואיד) וגרסת mp3 (לאייפון), אם חסרה אחת מהן.
  2. מחשב "מעטפת עוצמה" (env): 20 ערכים בשנייה, 0–9, כדי שפה של המורה ינוע לפי הקול.
דורש ffmpeg.

פורמט קובץ התזמונים (כמו שסופק לגאומטריה אנליטית):
  {"steps": [{"step": "klm-a_s01", "start": 0.0, "end": 15.57}, ...]}
אפשר גם רשימה פשוטה: [{"start":0,"end":7.9}, ...]
"""
import json, os, struct, subprocess, sys, glob

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
AUD = os.path.join(ROOT, 'assets', 'audio')
RATE = 20  # ערכי מעטפת בשנייה


def run(args):
    subprocess.run(args, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def encode(src, dst, ss=None, to=None):
    a = ['ffmpeg', '-y', '-v', 'error']
    if ss is not None:
        a += ['-ss', str(ss)]
    if to is not None:
        a += ['-to', str(to)]
    a += ['-i', src, '-ac', '1']
    if dst.endswith('.ogg'):
        a += ['-c:a', 'libopus', '-b:a', '40k', '-application', 'voip']
    else:
        a += ['-c:a', 'libmp3lame', '-b:a', '56k', '-ar', '44100']
    run(a + [dst])


def envelope(src):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', src, '-ac', '1', '-ar', '8000', '-f', 's16le', '-'],
                         check=True, stdout=subprocess.PIPE).stdout
    n = len(raw) // 2
    smp = struct.unpack('<%dh' % n, raw[:n * 2])
    win = 8000 // RATE
    vals = []
    for i in range(0, n, win):
        chunk = smp[i:i + win]
        if not chunk:
            break
        vals.append((sum(x * x for x in chunk) / len(chunk)) ** .5)
    peak = sorted(vals)[int(len(vals) * .97)] or 1
    out = ''
    for v in vals:
        r = min(1, v / peak)
        out += str(0 if r < .08 else min(9, int(r * 10)))
    return out


def duration(src):
    r = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', src],
                       check=True, stdout=subprocess.PIPE, text=True)
    return float(r.stdout.strip())


def norm_steps(j):
    steps = j['steps'] if isinstance(j, dict) else j
    return [{'start': round(float(s['start']), 3), 'end': round(float(s['end']), 3)} for s in steps]


def process(base):
    """base = נתיב בלי סיומת, למשל assets/audio/narration-analytic-klm-a"""
    srcs = [base + e for e in ('.ogg', '.mp3', '.opus', '.m4a', '.wav') if os.path.exists(base + e)]
    if not srcs or not os.path.exists(base + '.json'):
        return False
    src = srcs[0]
    if not os.path.exists(base + '.ogg'):
        encode(src, base + '.ogg')
    if not os.path.exists(base + '.mp3'):
        encode(src, base + '.mp3')
    with open(base + '.json', encoding='utf-8') as f:
        j = json.load(f)
    out = {'steps': norm_steps(j), 'duration': round(duration(base + '.ogg'), 2), 'rate': RATE, 'env': envelope(base + '.ogg')}
    with open(base + '.json', 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False)
    print('ok', os.path.basename(base), len(out['steps']), 'steps', out['duration'], 's')
    return True


def split(src, manifest, video_key, out_base, groups):
    """חיתוך הקלטה אחת לכמה סרטונים. groups: [(שם, [מספרי צעדים מ-1])]"""
    steps = manifest[video_key]['steps']
    for name, idx in groups:
        sel = [steps[i - 1] for i in idx]
        t0, t1 = sel[0]['start'], sel[-1]['end']
        base = out_base + name
        encode(src, base + '.ogg', t0, t1)
        encode(src, base + '.mp3', t0, t1)
        with open(base + '.json', 'w', encoding='utf-8') as f:
            json.dump({'steps': [{'start': round(s['start'] - t0, 3), 'end': round(s['end'] - t0, 3)} for s in sel]}, f)


if __name__ == '__main__':
    if len(sys.argv) > 1 and sys.argv[1] == 'split':
        # python3 tools/audio.py split <source> <manifest.json> <video_key> <out_base> name:1-5 name:6-8 ...
        src, man, key, out_base = sys.argv[2:6]
        with open(man, encoding='utf-8') as f:
            m = json.load(f)
        groups = []
        for g in sys.argv[6:]:
            name, rng = g.split(':')
            a, b = map(int, rng.split('-'))
            groups.append((name, list(range(a, b + 1))))
        split(src, m, key, out_base, groups)
    for js in sorted(glob.glob(os.path.join(AUD, 'narration-*.json'))):
        process(js[:-5])
