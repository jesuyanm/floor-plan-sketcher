"""Animals for tools/build_people_pets.py. Each body is one smooth skin wrapped round rounded parts (so no seams
where a leg meets the chest), coloured by the nearest part, with eyes and noses set on top.
Y up, x across, head toward +z, standing on y = 0. Sizes are relative; the builder scales to real length."""
import numpy as np
from mesh_kit import Mesh, ball, hexc, shade

INK = hexc('171210'); SHINE = hexc('f6f3ec')

def V(*a): return np.array(a, float)

class Body:
    def __init__(self): self.parts = []; self.marks = []; self.extra = Mesh()

    def bone(self, a, b, ra, rb, col, blend=0.05, flat=(1, 1, 1)):
        """A tapered rounded limb from a to b. `flat` squashes it along an axis (ears, tails)."""
        a, b, f = V(*a), V(*b), V(*flat)
        def d(p):
            q = a + (p - a) / f; ab = b - a
            t = np.clip(((q - a) @ ab) / max(ab @ ab, 1e-12), 0, 1)
            return (np.linalg.norm(q - a - t[..., None] * ab, axis=-1) - (ra + (rb - ra) * t)) * f.min()
        lo = np.minimum(a - ra * f, b - rb * f); hi = np.maximum(a + ra * f, b + rb * f)
        self.parts.append((d, col, blend, lo, hi))

    def lump(self, c, r, col, blend=0.05):
        c, r = V(*c), V(*r)
        def d(p):
            q = p - c
            k0 = np.linalg.norm(q / r, axis=-1); k1 = np.linalg.norm(q / (r * r), axis=-1)
            return k0 * (k0 - 1) / np.maximum(k1, 1e-9)
        self.parts.append((d, col, blend, c - r, c + r))

    def mark(self, c, r, col):
        """Recolour the skin inside an ellipsoid (a bib, a blaze, a tail tip)."""
        c, r = V(*c), V(*r)
        self.marks.append((lambda p: np.linalg.norm((p - c) / r, axis=-1) < 1, col))

    def eyes(self, x, y, z, r, col=INK, iris=None):
        for s in (-1, 1):
            if iris: ball(self.extra, s * x, y, z, r * 1.35, r * 1.2, r * 0.9, iris, seg=8, rings=5)
            ball(self.extra, s * x, y, z + (r * 0.6 if iris else 0), r * (0.55 if iris else 1), r, r * 0.8, col, seg=8, rings=5)
            ball(self.extra, s * x + s * r * 0.25, y + r * 0.4, z + r * (1.3 if iris else 0.8), r * 0.28, r * 0.28, r * 0.2, SHINE, seg=6, rings=4)

    def nose(self, y, z, rx, col=INK):
        ball(self.extra, 0, y, z, rx, rx * 0.72, rx * 0.7, col, seg=8, rings=5)

    def done(self, cells=46):
        lo = np.min([p[3] for p in self.parts], axis=0); hi = np.max([p[4] for p in self.parts], axis=0)
        cell = (hi - lo).max() / cells
        lo = lo - cell * 2.5; hi = hi + cell * 2.5
        n = np.ceil((hi - lo) / cell).astype(int) + 1
        grid = lo + np.stack(np.meshgrid(*[np.arange(k) for k in n], indexing='ij'), axis=-1) * cell
        field = None
        for d, col, k, *_ in self.parts:
            v = d(grid)
            if field is None: field = v; continue
            h = np.clip(0.5 + 0.5 * (v - field) / k, 0, 1)
            field = v + (field - v) * h - k * h * (1 - h)
        tris = surface(field, lo, cell)
        mid = tris.mean(axis=1)
        near = np.argmin(np.stack([p[0](mid) for p in self.parts]), axis=0)
        cols = np.array([p[1] for p in self.parts], float)[near]
        for inside, col in self.marks: cols[inside(mid)] = col
        m = Mesh(); m.t.append(tris); m.c.append(cols)
        m.t += self.extra.t; m.c += self.extra.c
        return m

def surface(f, lo, cell):
    """Surface nets: one point in every grid cell the skin passes through, joined into quads."""
    inside = f < 0
    cube = tuple(k - 1 for k in f.shape)
    total = np.zeros(cube + (3,)); count = np.zeros(cube)
    corners = [(i, j, k) for i in (0, 1) for j in (0, 1) for k in (0, 1)]
    cut = lambda a, off: a[tuple(slice(o, o + s) for o, s in zip(off, cube))]
    for a in corners:
        for axis in range(3):
            if a[axis]: continue
            b = list(a); b[axis] = 1
            fa, fb = cut(f, a), cut(f, b)
            hit = (fa < 0) != (fb < 0)
            t = np.where(hit, fa / np.where(hit, fa - fb, 1), 0)
            p = np.zeros(cube + (3,)) + np.array(a, float); p[..., axis] += t
            total += p * hit[..., None]; count += hit
    index = -np.ones(cube, int); used = count > 0
    index[used] = np.arange(used.sum())
    at = np.stack(np.meshgrid(*[np.arange(k) for k in cube], indexing='ij'), axis=-1)
    verts = lo + (at[used] + total[used] / count[used][:, None]) * cell
    tris = []
    for axis in range(3):
        u, v = (axis + 1) % 3, (axis + 2) % 3
        step = np.eye(3, dtype=int)
        head = tuple(slice(0, -1) if d == axis else slice(None) for d in range(3))
        tail = tuple(slice(1, None) if d == axis else slice(None) for d in range(3))
        edges = np.argwhere(inside[head] != inside[tail])
        edges = edges[(edges[:, u] > 0) & (edges[:, v] > 0) & (edges[:, u] < f.shape[u] - 1) & (edges[:, v] < f.shape[v] - 1)]
        if not len(edges): continue
        ring = [edges - step[u] - step[v], edges - step[v], edges, edges - step[u]]
        q = np.stack([index[tuple(r.T)] for r in ring], axis=1)
        flip = ~inside[tuple(edges.T)]
        q[flip] = q[flip][:, ::-1]
        tris += [verts[q[:, [0, 1, 2]]], verts[q[:, [0, 2, 3]]]]
    return np.vstack(tris)

def both(fn):
    for s in (-1, 1): fn(s)

def dog(coat, light, ear, legs=1.0, head=1.0, muzzle=1.0, bulk=1.0, tail='up'):
    """A standing dog, shoulder height about 1. `legs` shortens them, `head` enlarges it (puppies)."""
    b = Body(); c, c2, dk = hexc(coat), hexc(light), hexc(ear)
    drop = (1 - legs) * 0.55
    Y = lambda y: y - drop
    k = bulk
    b.lump((0, Y(.68), .26), (.20 * k, .25 * k, .27), c)
    b.bone((0, Y(.70), .14), (0, Y(.72), -.28), .19 * k, .165 * k, c, .09)
    b.lump((0, Y(.71), -.32), (.19 * k, .21 * k, .21), c, .08)
    hx, hy, hz = 0, Y(1.10), .62
    H = lambda x, y, z: (x * head, hy + y * head, hz + z * head)
    b.bone((0, Y(.74), .34), H(0, -.04, -.03), .15 * k, .11 * head, c, .08)
    b.lump(H(0, .02, .02), (.145 * head, .14 * head, .155 * head), c, .05)
    b.bone(H(0, -.035, .10), H(0, -.055, .10 + .19 * muzzle), .085 * head, .06 * head, c2, .045)
    both(lambda s: b.bone(H(s * .115, .11, -.04), H(s * .19, -.11, .0), .048 * head, .068 * head, dk, .012, flat=(.55, 1, 1)))
    b.eyes(.072 * head, hy + .055 * head, hz + .148 * head, .027 * head)
    b.nose(hy - .032 * head, hz + (.155 + .19 * muzzle) * head, .042 * head)
    for s in (-1, 1):
        x = s * .12 * k
        b.bone((x, Y(.62), .30), (x, Y(.34) , .31), .085 * k, .056 * k, c, .05)
        b.bone((x, Y(.34), .31), (x, .07, .33), .056 * k, .047 * k, c, .02)
        b.lump((x, .046, .37), (.064 * k, .046, .088), c2, .02)
        x = s * .13 * k
        b.bone((x, Y(.66), -.32), (x, Y(.42), -.22), .125 * k, .075 * k, c, .05)
        b.bone((x, Y(.42), -.22), (x, .20 * legs, -.42), .072 * k, .044 * k, c, .02)
        b.bone((x, .20 * legs, -.42), (x, .06, -.39), .044 * k, .044 * k, c, .02)
        b.lump((x, .046, -.355), (.062 * k, .046, .083), c2, .02)
    if tail == 'curl':
        b.bone((0, Y(.80), -.48), (0, Y(1.02), -.58), .06, .048, c, .03)
        b.bone((0, Y(1.02), -.58), (0, Y(1.08), -.43), .048, .032, c2, .02)
    else:
        b.bone((0, Y(.78), -.48), (0, Y(.80), -.70), .07, .052, c, .04)
        b.bone((0, Y(.80), -.70), (0, Y(.99), -.86), .052, .028, c, .02)
    b.mark((0, Y(.55), .50), (.13, .20, .14), c2)
    return b.done()

def cat(coat, light, legs=1.0, head=1.0):
    """A walking cat, tail carried high."""
    b = Body(); c, c2 = hexc(coat), hexc(light); pink = hexc('d99a9e'); stripe = shade(c, 0.74)
    drop = (1 - legs) * 0.5
    Y = lambda y: y - drop
    b.lump((0, Y(.66), .24), (.17, .21, .24), c)
    b.bone((0, Y(.67), .14), (0, Y(.68), -.28), .165, .155, c, .09)
    b.lump((0, Y(.68), -.30), (.17, .19, .2), c, .08)
    hy, hz = Y(.98), .55
    H = lambda x, y, z: (x * head, hy + y * head, hz + z * head)
    b.bone((0, Y(.72), .32), H(0, -.03, -.04), .13, .11 * head, c, .08)
    b.lump(H(0, .02, 0), (.175 * head, .15 * head, .14 * head), c, .04)
    both(lambda s: b.lump(H(s * .045, -.055, .11), (.06 * head, .045 * head, .05 * head), c2, .02))
    both(lambda s: b.bone(H(s * .095, .09, -.02), H(s * .14, .26, -.03), .065 * head, .008, c, .02, flat=(1, 1, .5)))
    both(lambda s: ball(b.extra, *H(s * .112, .152, .013), .024 * head, .05 * head, .008, pink, seg=8, rings=5))
    b.eyes(.072 * head, hy + .032 * head, hz + .122 * head, .03 * head, iris=hexc('8cba45'))
    b.nose(hy - .032 * head, hz + .155 * head, .024 * head, pink)
    for s in (-1, 1):
        x = s * .095
        b.bone((x, Y(.60), .27), (x, .08, .30), .068, .042, c, .04)
        b.lump((x, .042, .335), (.052, .042, .072), c2, .02)
        x = s * .105
        b.bone((x, Y(.64), -.28), (x, Y(.38), -.20), .105, .062, c, .05)
        b.bone((x, Y(.38), -.20), (x, .19 * legs, -.40), .06, .036, c, .02)
        b.bone((x, .19 * legs, -.40), (x, .06, -.36), .036, .036, c, .02)
        b.lump((x, .042, -.325), (.05, .042, .07), c2, .02)
    path = [(0, Y(.76), -.45), (0, Y(.90), -.64), (0, Y(1.14), -.70), (0, Y(1.34), -.62), (0, Y(1.41), -.50)]
    for i in range(4): b.bone(path[i], path[i + 1], .055 - .004 * i, .051 - .004 * i, c, .02)
    b.mark((0, Y(.55), .44), (.11, .17, .12), c2)
    b.mark((0, Y(1.41), -.50), (.08, .08, .08), c2)
    for z in (-.30, -.14, .02): b.mark((0, Y(.9), z), (.19, .12, .032), stripe)
    return b.done()

def cat_sit(coat, light):
    """Sitting upright, forepaws together, tail wrapped round the feet."""
    b = Body(); c, c2 = hexc(coat), hexc(light); pink = hexc('d99a9e'); stripe = shade(c, 0.74)
    both(lambda s: b.lump((s * .13, .17, -.09), (.12, .17, .19), c, .06))
    both(lambda s: b.lump((s * .17, .035, .09), (.055, .036, .11), c2, .02))
    b.bone((0, .22, -.09), (0, .50, .05), .19, .135, c, .1)
    b.lump((0, .46, .08), (.135, .17, .12), c, .08)
    both(lambda s: b.bone((s * .066, .42, .15), (s * .062, .05, .20), .062, .042, c, .025))
    both(lambda s: b.lump((s * .062, .038, .235), (.052, .038, .066), c2, .018))
    hy, hz = .75, .10
    b.bone((0, .52, .07), (0, .70, .09), .115, .10, c, .05)
    b.lump((0, hy, hz), (.175, .15, .14), c, .035)
    both(lambda s: b.lump((s * .045, hy - .055, hz + .11), (.062, .045, .05), c2, .018))
    both(lambda s: b.bone((s * .095, hy + .09, hz - .02), (s * .14, hy + .265, hz - .03), .068, .008, c, .02, flat=(1, 1, .5)))
    both(lambda s: ball(b.extra, s * .112, hy + .155, hz + .015, .025, .052, .008, pink, seg=8, rings=5))
    b.eyes(.072, hy + .03, hz + .122, .031, iris=hexc('8cba45'))
    b.nose(hy - .032, hz + .157, .024, pink)
    path = [(.06, .06, -.27), (.27, .048, -.13), (.29, .045, .08), (.19, .042, .23), (.05, .042, .29)]
    for i in range(4): b.bone(path[i], path[i + 1], .052 - .003 * i, .049 - .003 * i, c, .02)
    b.mark((0, .46, .22), (.10, .19, .10), c2)
    b.mark((.05, .042, .29), (.08, .07, .07), c2)
    for y in (.30, .42): b.mark((0, y, -.2), (.2, .028, .14), stripe)
    return b.done(cells=36)

def dog_sleeping(coat, light, ear):
    """Curled up on the floor: chin on the forepaws, tail round to the nose."""
    b = Body(); c, c2, dk = hexc(coat), hexc(light), hexc(ear)
    ring = [(-.02, .17, .25), (-.24, .18, .10), (-.23, .19, -.15), (-.01, .20, -.27), (.20, .19, -.16)]
    for i, (ra, rb) in enumerate([(.14, .165), (.165, .165), (.165, .17), (.17, .15)]):
        b.bone(ring[i], ring[i + 1], ra, rb, c, .07)
    b.lump((.19, .17, -.13), (.16, .17, .17), c, .05)                       # haunch
    b.bone((.27, .08, -.10), (.25, .055, .10), .07, .048, c, .025)            # hind leg folded forward
    b.lump((.245, .042, .14), (.052, .042, .072), c2, .018)
    b.bone((-.05, .10, .24), (.13, .05, .30), .07, .048, c, .03)              # forelegs
    b.lump((.16, .042, .31), (.072, .042, .052), c2, .018)
    hx, hy, hz = .02, .165, .25
    b.lump((hx, hy, hz), (.135, .12, .125), c, .05)
    b.bone((hx + .08, hy - .04, hz + .05), (hx + .22, hy - .075, hz + .10), .072, .05, c2, .035)
    b.bone((hx - .04, hy + .085, hz - .05), (hx - .10, hy - .06, hz + .03), .042, .062, dk, .01)
    b.bone((hx + .10, hy + .075, hz - .045), (hx + .14, hy - .0, hz - .10), .042, .055, dk, .01)
    b.bone((.18, .10, -.25), (.33, .05, -.07), .058, .042, c, .025)           # tail
    b.bone((.33, .05, -.07), (.33, .038, .17), .042, .026, c, .02)
    for x, z, y in ((.035, .355, .212), (.125, .315, .212)):                  # closed eyes
        for i in (-1, 0, 1): ball(b.extra, x + i * .011, y - abs(i) * .006, z - i * .005, .009, .006, .009, INK, seg=6, rings=4)
    ball(b.extra, hx + .265, hy - .055, hz + .117, .034, .028, .03, INK, seg=8, rings=5)
    return b.done(cells=34)

def rabbit(coat, light):
    """Crouched: round haunches, forepaws down, ears up."""
    b = Body(); c, c2 = hexc(coat), hexc(light); pink = hexc('d99a9e')
    b.lump((0, .30, -.14), (.23, .27, .30), c)
    b.bone((0, .30, -.08), (0, .36, .18), .21, .15, c, .1)
    both(lambda s: b.lump((s * .15, .18, -.20), (.11, .18, .21), c, .05))
    both(lambda s: b.lump((s * .15, .038, -.03), (.065, .04, .17), c2, .02))
    both(lambda s: b.bone((s * .075, .28, .24), (s * .075, .05, .31), .062, .04, c, .03))
    both(lambda s: b.lump((s * .075, .036, .345), (.048, .036, .066), c2, .018))
    hy, hz = .54, .29
    b.lump((0, hy, hz), (.135, .14, .16), c, .06)
    both(lambda s: b.lump((s * .04, hy - .055, hz + .125), (.058, .048, .05), c2, .02))
    both(lambda s: b.bone((s * .055, hy + .10, hz - .05), (s * .10, hy + .44, hz - .13), .045, .042, c, .015, flat=(1, 1, .55)))
    both(lambda s: ball(b.extra, s * .083, hy + .30, hz - .075, .019, .11, .008, pink, seg=8, rings=6))
    b.eyes(.108, hy + .035, hz + .098, .028)
    b.nose(hy - .025, hz + .175, .024, pink)
    b.lump((0, .34, -.45), (.085, .085, .085), hexc('f4f2ec'), .02)
    return b.done(cells=36)

def horse(coat, dark, hair):
    b = Body(); c, dk, hr = hexc(coat), hexc(dark), hexc(hair); hoof = hexc('211a16')
    b.lump((0, .72, .26), (.17, .22, .24), c)
    b.bone((0, .74, .16), (0, .74, -.28), .185, .175, c, .09)
    b.lump((0, .76, -.32), (.18, .2, .2), c, .08)
    b.bone((0, .78, .34), (0, 1.14, .64), .145, .08, c, .08)
    b.bone((0, 1.18, .66), (0, 1.03, .83), .092, .062, c, .035)
    b.bone((0, 1.03, .83), (0, .93, .93), .062, .055, dk, .03)
    both(lambda s: b.bone((s * .055, 1.23, .62), (s * .075, 1.36, .62), .034, .006, c, .012, flat=(1, 1, .6)))
    b.eyes(.076, 1.155, .715, .019)
    both(lambda s: ball(b.extra, s * .032, .935, .975, .012, .016, .012, INK, seg=6, rings=4))
    for s in (-1, 1):
        x = s * .105
        b.bone((x, .64, .30), (x, .36, .31), .07, .036, c, .04)
        b.bone((x, .36, .31), (x, .07, .31), .034, .03, dk, .015)
        b.bone((x, .075, .315), (x, .02, .33), .036, .048, hoof, .006)
        b.bone((x, .70, -.32), (x, .45, -.26), .115, .055, c, .05)
        b.bone((x, .45, -.26), (x, .28, -.42), .05, .033, c, .015)
        b.bone((x, .28, -.42), (x, .07, -.39), .033, .03, dk, .015)
        b.bone((x, .075, -.385), (x, .02, -.37), .036, .048, hoof, .006)
    crest = [(0, 1.29, .66), (0, 1.22, .55), (0, 1.07, .46), (0, .95, .34)]
    for i in range(3): b.bone(crest[i], crest[i + 1], .04, .048, hr, .02, flat=(.6, 1, 1))
    b.bone((0, 1.28, .66), (0, 1.22, .75), .032, .018, hr, .012)
    b.bone((0, .86, -.48), (0, .72, -.64), .05, .08, hr, .025)
    b.bone((0, .72, -.64), (0, .30, -.66), .08, .03, hr, .02)
    return b.done(cells=56)
