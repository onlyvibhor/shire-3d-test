"""2 x 2 m of old copper gone green: pale verdigris in clouds, runs down the wall, brown metal at the edges.
Near-neutral in brightness so the game can tint it. Seamless. Run: python patina.py"""
import os
import numpy as np
from PIL import Image
N = 512
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/assets/city/patina')
rng = np.random.default_rng(3)


def noise(power, sx=1.0, sy=1.0):
    f = np.fft.fftfreq(N) * N
    r = np.hypot(f[None, :] * sx, f[:, None] * sy)
    r[0, 0] = 1e9
    a = np.fft.fft2(rng.normal(size=(N, N))) / r ** power
    x = np.fft.ifft2(a).real
    x = (x - x.min()) / (x.max() - x.min())
    return np.clip((x - x.mean()) / (x.std() * 4) + 0.5, 0, 1)


cloud = noise(1.5)
runs = noise(1.3, 1.0, 9.0)
fine = noise(0.7)
g = np.clip((cloud * 0.55 + runs * 0.45 - 0.36) * 4.2, 0, 1)[..., None]
green = np.array([92, 158, 134.0]) * (0.86 + 0.28 * fine[..., None])
deep = np.array([58, 112, 94.0]) * (0.86 + 0.28 * fine[..., None])
brown = np.array([146, 96, 66.0]) * (0.8 + 0.4 * fine[..., None])
base = green * cloud[..., None] + deep * (1 - cloud[..., None])
col = base * g + brown * (1 - g)
Image.fromarray(np.clip(col, 0, 255).astype('uint8')).save(OUT + '-color.webp', quality=86)
h = cloud * 0.4 + fine * 0.6
dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * 3
dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * 3
n = np.stack([-dx, dy, np.ones_like(h)], -1)
n /= np.linalg.norm(n, axis=-1, keepdims=True)
Image.fromarray(((n * 0.5 + 0.5) * 255).astype('uint8')).save(OUT + '-normal.webp', quality=88)
