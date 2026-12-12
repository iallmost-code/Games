# Build a region map for a coloring page: close small gaps in the line art
# (by joining stroke ends to nearby lines), then label the enclosed spaces.
import sys, numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
from skimage.morphology import skeletonize
from collections import deque
src, out, dbg = sys.argv[1], sys.argv[2], sys.argv[3]
D_CONE, D_ANY, BACK, OWN = 26, 11, 7, 70
g = np.array(Image.open(src).convert('L'))
H, W = g.shape
line = g < 150
sk = skeletonize(line)
nb = nd.convolve(sk.astype(np.uint8), np.ones((3,3),np.uint8), mode='constant') - 1
ends = np.argwhere(sk & (nb == 1))
sklab, _ = nd.label(sk, structure=np.ones((3,3)))
sksize = np.bincount(sklab.ravel())
offs = [(-1,-1),(-1,0),(-1,1),(0,-1),(0,1),(1,-1),(1,0),(1,1)]
segs = []
for (y, x) in ends:
    if sksize[sklab[y, x]] < 12: continue
    # walk along own stroke
    seen = {(y, x): 0}; q = deque([(y, x)]); back = None
    while q:
        cy, cx = q.popleft(); d = seen[(cy, cx)]
        if d == BACK and back is None: back = (cy, cx)
        if d >= OWN: continue
        for dy, dx in offs:
            ny, nx = cy+dy, cx+dx
            if 0 <= ny < H and 0 <= nx < W and sk[ny, nx] and (ny, nx) not in seen:
                seen[(ny, nx)] = d+1; q.append((ny, nx))
    if back is None: continue
    vy, vx = y-back[0], x-back[1]; vn = (vy*vy+vx*vx) ** .5 or 1; vy /= vn; vx /= vn
    y0, y1, x0, x1 = max(0,y-D_CONE), min(H,y+D_CONE+1), max(0,x-D_CONE), min(W,x+D_CONE+1)
    cand = np.argwhere(sk[y0:y1, x0:x1]) + [y0, x0]
    best = None; bd = 1e9
    for cy, cx in cand:
        if (cy, cx) in seen: continue
        dy, dx = cy-y, cx-x; dist = (dy*dy+dx*dx) ** .5
        if dist < 1.5: continue
        # skip pixels that belong to our own stroke's body (within own-stroke ink)
        cos = (dy*vy+dx*vx)/dist
        ok = (dist <= D_CONE and cos > 0.5) or dist <= D_ANY
        if ok and dist < bd: bd = dist; best = (cy, cx)
    if best is not None:
        # do not connect if the straight path already runs through ink almost entirely (same stroke)
        n = int(bd)+1; ys = np.linspace(y, best[0], n).round().astype(int); xs = np.linspace(x, best[1], n).round().astype(int)
        segs.append((x, y, best[1], best[0]))
seg_img = Image.new('L', (W, H), 0); dr = ImageDraw.Draw(seg_img)
for x, y, bx, by in segs: dr.line((x, y, bx, by), fill=255, width=3)
wall = line | (np.array(seg_img) > 0)
wall = nd.binary_dilation(wall, structure=np.ones((3,3), bool))
lab, n = nd.label(~wall)
sizes = np.bincount(lab.ravel())
small = sizes < 40; small[0] = True
lab[small[lab]] = 0
# relabel compactly
uniq = np.unique(lab); remap = np.zeros(lab.max()+1, np.int32); remap[uniq] = np.arange(len(uniq))
lab = remap[lab]
nreg = lab.max()
assert nreg < 4096
enc = np.zeros((H, W, 3), np.uint8)
enc[..., 0] = (lab >> 8) * 17; enc[..., 1] = ((lab >> 4) & 15) * 17; enc[..., 2] = (lab & 15) * 17
Image.fromarray(enc, 'RGB').save(out, optimize=True)
rng = np.random.default_rng(1); pal = rng.integers(60, 256, (nreg+1, 3)).astype(np.uint8); pal[0] = 0
vis = pal[lab]; vis[g < 110] = 0
Image.fromarray(vis).save(dbg)
bgfrac = sizes[1:].max()/sizes[1:].sum()
print(src.split('/')[-1], 'endpoints', len(ends), 'bridges', len(segs), 'regions', nreg)
