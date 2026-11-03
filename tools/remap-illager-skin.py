#!/usr/bin/env python3
"""Re-lays an illager skin (vindicator / evoker, 64x64, different UV layout) into the standard Steve layout the game's
PlayerCharacter uses, so illagers can reuse the humanoid rig. Usage: remap-illager-skin.py in.png out.png"""
import sys
from PIL import Image

def remap(src: Image.Image) -> Image.Image:
    src = src.convert('RGBA')
    out = Image.new('RGBA', (64, 64), (0, 0, 0, 0))
    def cp(sx, sy, w, h, dx, dy):
        out.paste(src.crop((sx, sy, sx + w, sy + h)), (dx, dy))
    cp(0, 0, 32, 16, 0, 0)  # head: same layout (the 10 px tall illager head loses its two chin rows)
    # nose (separate 2x4x2 part at 24,0): paint its front onto the middle of the face
    nose = src.crop((26, 2, 28, 6))
    out.paste(nose, (11, 11), nose)
    # body: coat (jacket box 8x18x6 at 0,38) top 12 rows; sides/back cropped from 6 to 4 px deep
    bb = src.crop((6, 44, 14, 56)).getbbox()
    if bb is None or bb[3] - bb[1] < 8:  # pillager: no jacket layer, use the body box at (16,20)
        cp(22, 20, 8, 6, 20, 16)
        cp(22, 26, 8, 12, 20, 20)
        cp(17, 26, 4, 12, 16, 20)
        cp(31, 26, 4, 12, 28, 20)
        cp(36, 26, 8, 12, 32, 20)
    else:
      cp(20, 38, 8, 6, 20, 16)      # top
      cp(6, 44, 8, 12, 20, 20)      # front
      cp(1, 44, 4, 12, 16, 20)      # right side (middle 4 of 6 px)
      cp(15, 44, 4, 12, 28, 20)     # left side
      cp(20, 44, 8, 12, 32, 20)     # back
    # legs (0,22 box 4x12x4) -> right leg at 0,16 and left leg at 16,48
    cp(0, 22, 16, 16, 0, 16)
    cp(0, 22, 16, 16, 16, 48)
    # arms (40,46 box 4x12x4) -> right arm at 40,16 and left arm at 32,48
    cp(40, 46, 16, 16, 40, 16)
    cp(40, 46, 16, 16, 32, 48)
    return out

if __name__ == '__main__':
    remap(Image.open(sys.argv[1])).save(sys.argv[2])
