"""Pack Poly Haven 2k JPGs (diff, nor_gl, rough) into one linear data texture per surface."""
from pathlib import Path
import sys
import numpy as np
from PIL import Image

def pack(name, file, size):
    def read(channel):
        p = Path(sys.argv[1]) / (name + '_' + channel + '.jpg')
        return np.float32(Image.open(p).convert("RGB").resize((size,size), Image.Resampling.LANCZOS))
    diff = read('diff').mean(axis=2)
    normal = read('nor_gl')[:,:,:2]
    rough = read('rough')[:,:,0]
    print(name, diff.mean(), rough.mean(), normal.std())
    channels = np.dstack((normal, diff*110/diff.mean(), (rough-rough.mean())*2+128))
    Image.fromarray(np.uint8(channels.clip(0,255))).save('public/northworks/'+file+'.webp', quality=91, alpha_quality=54)
pack('hangar_concrete_floor', 'floor', 1536)
pack('blue_metal_plate', 'steel', 1024)
