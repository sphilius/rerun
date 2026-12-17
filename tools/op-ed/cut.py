"""R61: cuts the episode intro (op) or outro (ed) from the takes of take.sh, frame-exact at 30 fps, lays the
supers (the show's titles and credits) and the music, and writes an H.264 + AAC mp4.

Usage: python3 tools/op-ed/cut.py op|ed <take dir> <out.mp4> [height]

Times are film (output) seconds. A clip is (shot, T in, T out, start, hit): `start` is the shot's first frame used
in 60 fps frames of the shot, or `hit` = (frame, T) puts that shot frame on time T (a blow on its sung word).
op takes are every other frame (STEP=32): shot frame f is take frame f // 2, played in real time.
ed takes are every frame (STEP=16) played at 30 fps: every shot runs at half speed.
"""
import os
import subprocess
import sys

FPS = 30
ROOT = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(os.path.dirname(ROOT))
FONT = '/usr/share/fonts/opentype/inter/InterDisplay-Bold.otf'
FONT_LIGHT = '/usr/share/fonts/opentype/inter/InterDisplay-Medium.otf'

# Word times of the theme (R37 trailer research): Red 17.74, Blue 18.06, Yellow 18.42, Green 18.76, Pink 19.10;
# second chorus Red 31.38; bridge "Full steam" 40.54, "hit" 44.86; last chorus Red 47.70, Blue 48.06, Yellow 48.42,
# Green 48.78, Pink 49.14; "Five colours" 51.48, "Colour blast!" 57.26.
OP = {
    'music': os.path.join(REPO, 'public/assets/music/theme-song.mp3'),
    'end': 60.0,
    'clips': [
        # verse and first chorus: the R37 trailer cut
        ('t01-line', 0.00, 1.20, 6, None),
        ('t02-greylings', 1.20, 3.86, 40, None),
        ('t03-marco', 3.86, 6.50, 50, None, 6.02),
        ('t04-ingrid', 6.50, 7.82, 60, None, 7.40),
        ('t05-dolly', 7.82, 8.72, 70, None, 8.36),
        ('t06-leon', 8.72, 9.52, 70, None, 9.16),
        ('t07-keisha', 9.52, 11.96, 3, None, 11.48),
        ('t08-morph', 11.96, 13.24, 0, None),
        ('t09-solvent', 13.24, 14.64, 20, None),
        ('t10-strike', 14.64, 15.95, None, (47, 15.06)),
        ('t11-violet', 15.95, 17.59, 2, None),
        ('t12-blow-red', 17.59, 17.96, None, (37, 17.74)),
        ('t13-blow-blue', 17.96, 18.32, None, (29, 18.06)),
        ('t14-blow-yellow', 18.32, 18.66, None, (32, 18.42)),
        ('t15-blow-green', 18.66, 19.00, None, (33, 18.76)),
        ('t16-blow-pink', 19.00, 19.30, None, (32, 19.10)),
        ('t16b-shine', 19.30, 20.10, 12, None),
        # instrumental, then the second half of the chorus
        ('op-city', 20.10, 22.48, 0, None),
        ('t17-monster', 22.48, 24.22, None, (100, 24.02)),
        ('t18b-hold', 24.22, 25.56, 40, None),
        ('t19-lime', 25.56, 27.12, None, (31, 26.06)),
        ('t20-finale', 27.12, 28.48, 4, None),
        # second chorus: the monster grows, the five again, the mechs
        ('t18-line', 28.48, 29.98, 12, None),
        ('t20b-giant', 29.98, 31.38, 30, None),
        ('t16b-shine', 31.38, 33.94, 0, None),
        ('t20b-giant', 33.94, 37.02, 120, None),
        ('t21-mechs', 37.02, 40.90, None, (211, 40.54)),
        # bridge: the robot
        ('ed-robot', 40.90, 43.09, 0, None),
        ('t22-colossus', 43.09, 45.02, 0, None),
        # last chorus
        ('t23-finisher', 45.02, 47.55, 0, None),
        # sentai roll call: each hero's explosion on their sung name, then all five (op-boom: Red's at 1150 ms)
        ('op-boom', 47.55, 51.48, None, (69, 47.70)),
        # the button, then the title for the last shout
        ('t24-achrom', 51.48, 54.42, 20, None),
        ('t23-finisher', 54.42, 60.00, 150, None),
    ],
    # (text, T in, T out, size as a share of the height, x, y): x/y are ffmpeg expressions
    'supers': [
        ('SPECTRUM FIVE!', 0.05, 1.20, 0.11, '(w-text_w)/2', 'h*0.70'),
        ('MARCO REYES  /  RED', 4.10, 6.40, 0.045, 'w*0.06', 'h*0.82'),
        ('INGRID LUNDORF  /  BLUE', 6.60, 7.78, 0.045, 'w*0.06', 'h*0.82'),
        ('DOLLY ALBRIGHT  /  YELLOW', 7.90, 8.70, 0.045, 'w*0.06', 'h*0.82'),
        ('LEON THOMPSON  /  GREEN', 8.78, 9.50, 0.045, 'w*0.06', 'h*0.82'),
        ('KEISHA MOORE  /  PINK', 9.70, 11.90, 0.045, 'w*0.06', 'h*0.82'),
        ('COLORBURST!', 12.30, 13.20, 0.10, '(w-text_w)/2', 'h*0.76'),
        ('FULL SPECTRUM', 43.20, 45.00, 0.07, '(w-text_w)/2', 'h*0.80'),
    ],
    # name cards (sentai reference: a freeze frame per hero, a bar in their colour under the name): (colour, T in, T out)
    'bands': [
        ('0xff3b3b', 6.02, 6.50), ('0x3b7bff', 7.40, 7.82), ('0xffd23b', 8.36, 8.72), ('0x3bd16a', 9.16, 9.52), ('0xff6fb5', 11.48, 11.96),
    ],
}

# Bars of anime-title-take2 (librosa, 172 bpm): a shot every four bars.
ED = {
    'music': '/mnt/project-files/second-game/idle-music/r2/full-60s/anime-title-take2.mp3',
    'end': 69.0,
    'clips': [
        ('ed-back', 0.00, 5.74, 0, None),
        ('ed-walk', 5.74, 11.38, 90, None),
        ('t03-marco', 11.38, 17.04, 0, None),
        ('t04-ingrid', 17.04, 22.69, 0, None),
        ('t05-dolly', 22.69, 28.35, 0, None),
        ('t06-leon', 28.35, 33.97, 0, None),
        ('t07-keisha', 33.97, 39.64, 0, None),
        ('t02-greylings', 39.64, 45.28, 0, None),
        ('ed-robot', 45.28, 50.92, 120, None),
        ('t01-line', 50.92, 56.56, 0, None),
        # sentai ending dance, the last pose held as a freeze frame under the sign-off
        ('ed-dance', 56.56, 69.00, 0, None, 66.30),
    ],
    'supers': [
        ('SPECTRUM FIVE!', 1.20, 5.40, 0.085, 'w*0.07', 'h*0.72'),
        ('an Evermore Original', 2.00, 5.40, 0.036, 'w*0.07', 'h*0.84'),
        ('Starring', 6.40, 11.00, 0.040, 'w*0.07', 'h*0.80'),
        ('MARCO REYES', 12.00, 16.60, 0.060, 'w*0.07', 'h*0.74'),
        ('as Red', 12.40, 16.60, 0.036, 'w*0.07', 'h*0.84'),
        ('INGRID LUNDORF', 17.60, 22.30, 0.060, 'w*0.07', 'h*0.74'),
        ('as Blue', 18.00, 22.30, 0.036, 'w*0.07', 'h*0.84'),
        ('DOLORES "DOLLY" ALBRIGHT', 23.30, 27.90, 0.060, 'w*0.07', 'h*0.74'),
        ('as Yellow', 23.70, 27.90, 0.036, 'w*0.07', 'h*0.84'),
        ('LEON THOMPSON', 28.90, 33.50, 0.060, 'w*0.07', 'h*0.74'),
        ('as Green', 29.30, 33.50, 0.036, 'w*0.07', 'h*0.84'),
        ('KEISHA MOORE', 34.60, 39.20, 0.060, 'w*0.07', 'h*0.74'),
        ('as Pink', 35.00, 39.20, 0.036, 'w*0.07', 'h*0.84'),
        ('and the Greylings', 40.30, 44.80, 0.050, 'w*0.07', 'h*0.80'),
        ('FULL SPECTRUM', 45.90, 50.50, 0.060, 'w*0.07', 'h*0.74'),
        ('five mechs, one robot', 46.30, 50.50, 0.036, 'w*0.07', 'h*0.84'),
        ('Executive Producer', 51.60, 56.10, 0.036, 'w*0.07', 'h*0.72'),
        ('ROYCE MYERS', 51.90, 56.10, 0.060, 'w*0.07', 'h*0.79'),
        ('Recorded at Evermore Studios, Stage 4', 57.20, 61.80, 0.036, 'w*0.07', 'h*0.82'),
        ('SEE YOU NEXT EPISODE!', 66.30, 68.70, 0.075, '(w-text_w)/2', 'h*0.76'),
    ],
}


def frames_for(kind, clip):
    shot, t0, t1, start, hit = clip[:5]
    n = round(t1 * FPS) - round(t0 * FPS)
    if kind == 'op':
        s60 = start if hit is None else hit[0] - round((hit[1] - t0) * 60)
        first = max(0, s60 // 2)
    else:
        first = start if hit is None else hit[0] - round((hit[1] - t0) * FPS)
        first = max(0, first)
    return shot, first, n


def esc(t):
    return t.replace('\\', '\\\\').replace(':', '\\:').replace("'", "’").replace('%', '\\%')


def main():
    kind, takes, out = sys.argv[1], sys.argv[2], sys.argv[3]
    height = int(sys.argv[4]) if len(sys.argv) > 4 else 720
    spec = OP if kind == 'op' else ED
    seq = os.path.join(os.path.dirname(os.path.abspath(out)), f'.{kind}-seq')
    subprocess.run(['rm', '-rf', seq], check=True)
    os.makedirs(seq)
    i = 0
    report = []
    for clip in spec['clips']:
        shot, first, n = frames_for(kind, clip)
        have = len([f for f in os.listdir(os.path.join(takes, shot)) if f.endswith('.png')])
        hold = round((clip[5] - clip[1]) * FPS) if len(clip) > 5 else n
        for k in range(n):
            f = min(first + min(k, hold), have - 1)
            os.symlink(os.path.join(takes, shot, f'{f:05d}.png'), os.path.join(seq, f'{i:05d}.png'))
            i += 1
        short = first + min(n - 1, hold) + 1 - have
        report.append(f'{clip[1]:6.2f}-{clip[2]:6.2f} {shot:18s} take {first}..{first + n - 1} of {have}' + (f'  HELD {short}' if short > 0 else ''))
    print('\n'.join(report))
    fade = 0.25
    draws = []
    for text, a, b, size, x, y in spec['supers']:
        alpha = f"if(lt(t,{a}+{fade}),(t-{a})/{fade},if(gt(t,{b}-{fade}),({b}-t)/{fade},1))"
        font = FONT if size >= 0.045 else FONT_LIGHT
        draws.append(
            f"drawtext=fontfile={font}:text='{esc(text)}':fontsize={round(height * size)}:x={x}:y={y}:fontcolor=#f4f1ea"
            f":borderw={max(1, round(height * size * 0.09))}:bordercolor=#120d18:shadowx={max(1, round(height * 0.004))}"
            f":shadowy={max(1, round(height * 0.004))}:shadowcolor=#000000@0.6"
            f":alpha='{alpha}':enable='between(t,{a},{b})'"
        )
    bars = [
        f"drawbox=x=0:y=ih*0.795:w=iw:h=ih*0.115:color={c}@0.88:t=fill:enable='between(t,{a},{b})'"
        for c, a, b in spec.get('bands', [])
    ]
    vf = ','.join([f'scale=-2:{height}:flags=lanczos'] + bars + draws)
    end = spec['end']
    af = f'afade=t=out:st={end - 1.2}:d=1.2' if kind == 'ed' else 'anull'
    subprocess.run([
        'ffmpeg', '-y', '-v', 'error', '-framerate', str(FPS), '-i', os.path.join(seq, '%05d.png'), '-i', spec['music'],
        '-vf', vf, '-af', af, '-t', f'{end}', '-c:v', 'libx264', '-crf', '18', '-preset', 'medium', '-pix_fmt', 'yuv420p',
        '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', out,
    ], check=True)
    print(f'{out}: {i} frames, {i / FPS:.2f} s')


if __name__ == '__main__':
    main()
