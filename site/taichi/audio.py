"""Trim the two authorized audio excerpts and remux the rendered 3D video."""
from pathlib import Path
import subprocess
import sys
import imageio_ffmpeg


def encode(*args):
    subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(), '-nostdin', '-v', 'error', '-n',
                    *args[:-1], '-map_metadata', '-1', '-map_chapters', '-1',
                    '-movflags', '+faststart', args[-1]], check=True)


if __name__ == '__main__':
    lesson, routine, render, out = map(Path, sys.argv[1:])
    out.mkdir(parents=True, exist_ok=True)
    # Re-encode only the selected interval, so there is no hidden lead-in.
    for src, start, length, rate, name in [(lesson, 12, 838, '160k', 'lesson'),
                                            (routine, 18, 348, '96k', 'routine')]:
        encode('-ss', str(start), '-i', src, '-t', str(length), '-map', '0:a:0',
               '-c:a', 'aac', '-b:a', rate, out / f'taichi-{name}-v2.m4a')
    encode('-i', render, '-i', out / 'taichi-routine-v2.m4a',
           '-map', '0:v:0', '-map', '1:a:0', '-c', 'copy', out / 'taichi24-v2.mp4')
