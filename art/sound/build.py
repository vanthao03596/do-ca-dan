#!/usr/bin/env python3
"""Makes the 8-bit sounds of the game in src/assets/sound/ out of square waves, triangle waves and noise.

Run it from anywhere: python3 art/sound/build.py
The same script gives the same bytes. It prints the length, the peak and the size of every file.
"""
import math
import random
import wave
from pathlib import Path

OUT = Path(__file__).resolve().parents[2] / 'src' / 'assets' / 'sound'
RATE = 22050
MAX_BYTES = 200 * 1000
# Higher harmonics would fold back as a harsh whistle.
TOP_HZ = 9000
MAX_HARMONIC = 15

C5, E5, G5, B5, C6 = 523.25, 659.26, 783.99, 987.77, 1046.50


def square(phase, hz):
    """A square wave without the harmonics that are too high. Phase counts whole waves."""
    top = min(MAX_HARMONIC, TOP_HZ / hz)
    return sum(math.sin(math.tau * k * phase) / k for k in range(1, MAX_HARMONIC + 1, 2) if k <= top)


def triangle(phase, _hz):
    return 1 - 4 * abs((phase + 0.25) % 1 - 0.5)


def sweep(seconds, wave_shape, hz_at):
    """A tone whose pitch follows `hz_at`, given how far the sound is, from 0 to 1."""
    count = round(seconds * RATE)
    samples, phase = [], 0.0
    for i in range(count):
        hz = hz_at(i / count)
        samples.append(wave_shape(phase, hz))
        phase += hz / RATE
    return samples


def tone(seconds, wave_shape, hz):
    return sweep(seconds, wave_shape, lambda _: hz)


def noise(seconds, softness, seed):
    """Noise with its high end taken off: the closer `softness` is to 1, the duller."""
    source, level, samples = random.Random(seed), 0.0, []
    for _ in range(round(seconds * RATE)):
        level = softness * level + (1 - softness) * (2 * source.random() - 1)
        samples.append(level)
    top = max(map(abs, samples))
    return [sample / top for sample in samples]


def mix(*parts):
    """Adds sounds of the same length. Every part is (volume, samples)."""
    return [sum(volume * samples[i] for volume, samples in parts) for i in range(len(parts[0][1]))]


def shape(samples, attack, release, halving=None):
    """Fades in and out, in seconds, so that nothing clicks. `halving` is how long the sound takes to halve."""
    last = len(samples) - 1
    return [
        sample * min(1, i / (attack * RATE), (last - i) / (release * RATE))
        * (0.5 ** (i / RATE / halving) if halving else 1)
        for i, sample in enumerate(samples)
    ]


def pulse(samples, beats, depth):
    """The putt-putt of an engine: the volume drops `depth` deep, `beats` times in all."""
    return [
        sample * (1 - depth * (0.5 + 0.5 * math.cos(math.tau * beats * i / len(samples))))
        for i, sample in enumerate(samples)
    ]


def tune(notes):
    """Notes one after another. Every note is (seconds, hz)."""
    samples = []
    for seconds, hz in notes:
        voice = mix((0.35, tone(seconds, square, hz)), (0.65, tone(seconds, triangle, hz)))
        samples += shape(voice, 0.006, min(0.04, seconds / 3), halving=0.25)
    return samples


def start():
    """The engine catches: three putts, each a little higher. Phone speakers lose most of what lies below 300 Hz."""
    body = mix(
        (0.7, sweep(0.25, square, lambda t: 190 + 130 * t)),
        (0.4, noise(0.25, 0.6, seed=1)),
    )
    return shape(pulse(body, 3, 0.9), 0.005, 0.03)


def drive():
    """The engine speeds up and gets quieter with the distance."""
    hz_at = lambda t: 240 + 200 * t
    body = mix(
        (0.6, sweep(0.4, square, hz_at)),
        (0.3, sweep(0.4, triangle, lambda t: 2 * hz_at(t))),
        (0.2, noise(0.4, 0.7, seed=2)),
    )
    return shape(pulse(body, 11, 0.5), 0.01, 0.2)


def horn():
    first, second = tone(0.09, square, G5), tone(0.11, square, B5)
    return shape(first, 0.005, 0.015) + shape(second, 0.005, 0.03)


def fall():
    """Overtones that do not fit together sound like metal. The noise is the blow itself."""
    ring = mix((1, tone(0.12, triangle, 640)), (0.7, tone(0.12, triangle, 1510)), (0.45, tone(0.12, triangle, 2370)))
    blow = shape(noise(0.12, 0.35, seed=3), 0.002, 0.02, halving=0.008)
    return shape(mix((0.5, ring), (0.8, blow)), 0.002, 0.03, halving=0.025)


def stand():
    """A short hop upwards."""
    hop = sweep(0.12, triangle, lambda t: 380 + 340 * t)
    return shape(mix((0.8, hop), (0.2, tone(0.12, square, 190))), 0.004, 0.04, halving=0.06)


def win():
    return tune([(0.13, C5), (0.13, E5), (0.13, G5), (0.51, C6)])


def lose():
    return tune([(0.17, G5), (0.17, E5), (0.36, C5)])


def talk():
    """The guide opens his mouth: three short, soft notes."""
    return [sample for hz in (E5, G5, E5) for sample in shape(tone(0.06, triangle, hz), 0.004, 0.02, halving=0.03)]


# Length in seconds and peak level, where 1 is full scale. `horn` never fades, so it sounds louder than its peak.
SOUNDS = [
    (start, 0.25, 0.42), (drive, 0.4, 0.36), (horn, 0.2, 0.25), (fall, 0.12, 0.42),
    (stand, 0.12, 0.42), (win, 0.9, 0.46), (lose, 0.7, 0.42),
    (talk, 0.18, 0.30),
]


def write(name, samples, peak):
    top = max(map(abs, samples))
    # 8-bit WAV has no sign: 128 is silence.
    data = bytes(128 + round(127 * peak * sample / top) for sample in samples)
    path = OUT / f'{name}.wav'
    with wave.open(str(path), 'wb') as file:
        file.setnchannels(1)
        file.setsampwidth(1)
        file.setframerate(RATE)
        file.writeframes(data)
    size = path.stat().st_size
    print(f'{name:6} {len(data) / RATE:5.3f} s  peak {max(abs(b - 128) for b in data) / 128:.2f}  {size:6} bytes')
    return size


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    total = 0
    for make, seconds, peak in SOUNDS:
        samples = make()
        if abs(len(samples) / RATE - seconds) > 0.001:
            raise SystemExit(f'{make.__name__} lasts {len(samples) / RATE:.3f} s, not {seconds} s')
        total += write(make.__name__, samples, peak)
    print(f'total {total} bytes')
    if total >= MAX_BYTES:
        raise SystemExit(f'The sounds must stay under {MAX_BYTES} bytes')


if __name__ == '__main__':
    main()
