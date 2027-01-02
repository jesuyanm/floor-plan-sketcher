"""Renders an exported view (lab/out/<name>.glb and .json) with Blender Cycles. Nothing is set up by hand.
Run:  blender -b --factory-startup -P tools/cycles_render.py -- <name> [--device cpu] [--width 1920] [--samples 512] [--seconds 0] [--out file.png]
Prints one line starting with RESULT, holding the timings and the camera settings it chose, as JSON.

Light is in real units, so it carries from one house to another: a lamp by its lumens, the sky by the lux it
throws on open ground. The camera then does what a photographer's does: stands level and shifts the lens so that
walls stay upright, takes its white balance from the light in the room, and sets exposure from how much of it
there is (as an incident-light meter would, so a dark house stays dark-finished and a white one stays white)."""
import bpy, json, math, os, re, sys, tempfile, time
import numpy as np
import OpenImageIO as oiio
from mathutils import Matrix, Vector

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
args = sys.argv[sys.argv.index('--') + 1:]
name = args[0]
opt = {args[i][2:]: args[i + 1] for i in range(1, len(args) - 1, 2)}
width, samples, seconds = int(opt.get('width', 1920)), int(opt.get('samples', 512)), float(opt.get('seconds', 0))
out = os.path.abspath(opt.get('out', os.path.join(ROOT, 'lab', 'out', f'{name}-cycles.png')))
side = json.load(open(os.path.join(ROOT, 'lab', 'out', name + '.json'), encoding='utf8'))
shared = json.load(open(os.path.join(ROOT, 'lab', 'settings.json'), encoding='utf8'))
photo = shared['cycles']
started = time.time()
spent = {}
LUMENS_PER_WATT = 683.0
LUMA = np.array([0.2126, 0.7152, 0.0722])


def up(p):  # glTF has y up, Blender has z up
    return Vector((p[0], -p[2], p[1]))


bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
bpy.ops.import_scene.gltf(filepath=os.path.join(ROOT, 'lab', 'out', name + '.glb'))
spent['import'] = time.time() - started

# ---------- what glTF cannot say about a surface ----------
about = {m['name']: m for m in side['materials']}


def thin_glass(m, tint=None):
    """A single sheet of glass: see straight through it, with the reflection rising toward grazing angles."""
    nodes, links = m.node_tree.nodes, m.node_tree.links
    output = next(n for n in nodes if n.type == 'OUTPUT_MATERIAL')
    facing, power, scale = nodes.new('ShaderNodeLayerWeight'), nodes.new('ShaderNodeMath'), nodes.new('ShaderNodeMapRange')
    facing.inputs['Blend'].default_value = 0.5
    power.operation = 'POWER'
    links.new(facing.outputs['Facing'], power.inputs[0])
    power.inputs[1].default_value = 5.0
    links.new(power.outputs[0], scale.inputs['Value'])
    scale.inputs['To Min'].default_value, scale.inputs['To Max'].default_value = 0.05, 0.9
    clear, shine, mix = nodes.new('ShaderNodeBsdfTransparent'), nodes.new('ShaderNodeBsdfGlossy'), nodes.new('ShaderNodeMixShader')
    clear.inputs['Color'].default_value = (*(tint or (0.95, 0.97, 0.96)), 1)
    shine.inputs['Roughness'].default_value = 0.0
    path, shadow = nodes.new('ShaderNodeLightPath'), nodes.new('ShaderNodeMath')
    shadow.operation = 'MULTIPLY'
    invert = nodes.new('ShaderNodeMath')
    invert.operation = 'SUBTRACT'
    invert.inputs[0].default_value = 1.0
    links.new(path.outputs['Is Shadow Ray'], invert.inputs[1])
    links.new(scale.outputs['Result'], shadow.inputs[0])
    links.new(invert.outputs[0], shadow.inputs[1])
    links.new(shadow.outputs[0], mix.inputs['Fac'])
    links.new(clear.outputs[0], mix.inputs[1])
    links.new(shine.outputs[0], mix.inputs[2])
    links.new(mix.outputs[0], output.inputs['Surface'])


def frosted_glass(m):
    """An etched sheet: light comes through spread out, so shapes behind it cannot be made out, under a soft shine."""
    nodes, links = m.node_tree.nodes, m.node_tree.links
    output = next(n for n in nodes if n.type == 'OUTPUT_MATERIAL')
    through, shine, mix = nodes.new('ShaderNodeBsdfTranslucent'), nodes.new('ShaderNodeBsdfGlossy'), nodes.new('ShaderNodeMixShader')
    through.inputs['Color'].default_value = (0.82, 0.85, 0.84, 1)
    shine.inputs['Roughness'].default_value = 0.25
    mix.inputs['Fac'].default_value = 0.08
    links.new(through.outputs[0], mix.inputs[1])
    links.new(shine.outputs[0], mix.inputs[2])
    links.new(mix.outputs[0], output.inputs['Surface'])


def sheer_cloth(m, bsdf, opacity):
    """Thin cloth: daylight passes through its threads, and some of the view through the gaps between them."""
    nodes, links = m.node_tree.nodes, m.node_tree.links
    output = next(n for n in nodes if n.type == 'OUTPUT_MATERIAL')
    clear = nodes.new('ShaderNodeBsdfTransparent')
    face, through = nodes.new('ShaderNodeBsdfDiffuse'), nodes.new('ShaderNodeBsdfTranslucent')
    colour = bsdf.inputs['Base Color']
    for shader in (face, through):
        if colour.links:
            links.new(colour.links[0].from_socket, shader.inputs['Color'])
        else:
            shader.inputs['Color'].default_value = colour.default_value
    threads, mix = nodes.new('ShaderNodeMixShader'), nodes.new('ShaderNodeMixShader')
    threads.inputs['Fac'].default_value = 0.75  # most of what meets a thread glows through it
    links.new(face.outputs[0], threads.inputs[1])
    links.new(through.outputs[0], threads.inputs[2])
    mix.inputs['Fac'].default_value = opacity * 0.45  # a fold is drawn with a face and a back, and both count
    links.new(clear.outputs[0], mix.inputs[1])
    links.new(threads.outputs[0], mix.inputs[2])
    links.new(mix.outputs[0], output.inputs['Surface'])


glowers = []
for m in bpy.data.materials:
    spec = about.get(m.name.split('.0')[0]) or about.get(m.name)
    if not spec:
        continue
    if spec['name'] in ('glass.frosted', 'glass.textfrost', 'glass.opal'):
        frosted_glass(m)
        continue
    if spec['name'].startswith('glass'):
        thin_glass(m, spec.get('tint'))
        continue
    nodes, links = m.node_tree.nodes, m.node_tree.links
    bsdf = next((n for n in nodes if n.type == 'BSDF_PRINCIPLED'), None)
    if not bsdf:
        continue
    if spec.get('opacity'):
        sheer_cloth(m, bsdf, spec['opacity'])
        continue
    if spec.get('emission'):
        glowers.append(bsdf)
    if spec.get('sheen'):
        bsdf.inputs['Sheen Weight'].default_value = spec['sheen']
        bsdf.inputs['Sheen Roughness'].default_value = 0.4
    if spec.get('bevel') and not spec.get('cutout') and opt.get('bevel') != '0' and spec['name'] != 'paint':  # edges catch a line of light, as real ones are never sharp
        bevel = nodes.new('ShaderNodeBevel')
        bevel.samples = 2
        bevel.inputs['Radius'].default_value = spec['bevel']
        into = bsdf.inputs['Normal']
        if into.links:
            links.new(into.links[0].from_socket, bevel.inputs['Normal'])
        links.new(bevel.outputs['Normal'], into)

# ---------- lamps, in watts of light ----------
lamps = []
for i, lamp in enumerate(side['lights']):
    omni = lamp['beam'] >= 360
    intensity = lamp['lumens'] * float(opt.get('lamps', 1)) / LUMENS_PER_WATT / (4 * math.pi if omni else 2 * math.pi * (1 - math.cos(math.radians(lamp['beam']) / 2)))
    data = bpy.data.lights.new(f"{lamp['type']} {i}", 'POINT' if omni else 'SPOT')
    data.energy = 4 * math.pi * intensity
    data.color = lamp['colour']
    data.shadow_soft_size = shared['lampRadius']
    if not omni:
        data.spot_size, data.spot_blend = math.radians(lamp['beam']), shared['spotBlend']
    thing = bpy.data.objects.new(data.name, data)
    thing.location = up(lamp['position'])
    scene.collection.objects.link(thing)
    lamps.append(data)

# ---------- the camera: level, with a shifted lens ----------
c = side['camera']
camera = bpy.data.cameras.new('view')
camera.sensor_fit, camera.angle_y = 'VERTICAL', c['fovY']
camera.clip_start, camera.clip_end = 0.05, 2000
forward = -up(c['back'])
pitch = math.asin(max(-1, min(1, forward.z)))
level = Vector((forward.x, forward.y, 0)).normalized()
right = level.cross(Vector((0, 0, 1)))
holder = bpy.data.objects.new('view', camera)
turn = Matrix((right, Vector((0, 0, 1)), -level)).transposed().to_4x4()
turn.translation = up(c['position'])
holder.matrix_world = turn
camera.shift_y = math.tan(pitch) / (2 * math.tan(c['fovY'] / 2))
scene.collection.objects.link(holder)
scene.camera = holder

# ---------- the sky, scaled to the lux asked for ----------
world = bpy.data.worlds.new('sky')
scene.world = world
world.use_nodes = True
tree = world.node_tree
env = tree.nodes.new('ShaderNodeTexEnvironment')
env.image = bpy.data.images.load(os.path.abspath(os.path.join(ROOT, 'assets', 'hdri', 'sky.hdr')))
w, h = env.image.size
pixels = np.empty(w * h * 4, np.float32)
env.image.pixels.foreach_get(pixels)
radiance = pixels.reshape(h, w, 4)[::-1, :, :3] @ LUMA  # top row first
theta = (np.arange(h) + 0.5) / h * math.pi
open_ground = float((radiance.sum(axis=1) * np.sin(theta) * np.maximum(np.cos(theta), 0)).sum() * (math.pi / h) * (2 * math.pi / w))
sky_strength = float(opt.get('skyLux', photo['skyLux'])) / LUMENS_PER_WATT / open_ground
background = tree.nodes['Background']
tint = tree.nodes.new('ShaderNodeVectorMath')
tint.operation = 'MULTIPLY'
tint.inputs[1].default_value = (1, 1, 1)
tree.links.new(env.outputs['Color'], tint.inputs[0])
tree.links.new(tint.outputs[0], background.inputs['Color'])
background.inputs['Strength'].default_value = sky_strength

# ---------- the renderer ----------
scene.render.engine = 'CYCLES'
cy = scene.cycles
# the graphics card if Cycles can drive it, else the processor
used = 'CPU'
prefs = bpy.context.preferences.addons['cycles'].preferences
for kind in ('OPTIX', 'CUDA', 'HIP', 'ONEAPI', 'METAL'):
    try:
        prefs.compute_device_type = kind
    except TypeError:
        continue
    prefs.get_devices()
    cards = [d for d in prefs.devices if d.type == kind]
    if cards and opt.get('device') != 'cpu':
        for d in prefs.devices:
            d.use = d.type == kind
        used = kind + ' ' + cards[0].name
        break
cy.device = 'CPU' if used == 'CPU' else 'GPU'
cy.max_bounces = cy.diffuse_bounces = cy.glossy_bounces = cy.transmission_bounces = shared['bounces']
cy.transparent_max_bounces = 32
cy.sample_clamp_indirect = 10
cy.use_light_tree = True
scene.view_settings.view_transform = 'AgX'


# ---------- the meter: the colour and amount of the light falling on what the camera sees ----------
def meter():
    layer = scene.view_layers[0]
    layer.use_pass_diffuse_direct = layer.use_pass_diffuse_indirect = layer.use_pass_diffuse_color = True
    to = os.path.join(tempfile.mkdtemp(prefix='meter'), 'meter.exr')
    settings = scene.render.image_settings
    if hasattr(settings, 'media_type'):  # Blender 5 and on
        settings.media_type = 'MULTI_LAYER_IMAGE'
    settings.file_format = 'OPEN_EXR_MULTILAYER'
    scene.render.resolution_x, scene.render.resolution_y = 384, round(384 * c['height'] / c['width'])
    cy.samples, cy.time_limit, cy.use_adaptive_sampling, cy.use_denoising = 64, 0, False, False
    scene.render.filepath = to
    bpy.ops.render.render(write_still=True)
    channels = {}
    reader = oiio.ImageInput.open(to)
    part = 0
    while reader.seek_subimage(part, 0):
        data = reader.read_image(part, 0, 0, reader.spec().nchannels, oiio.FLOAT)
        for k, channel in enumerate(reader.spec().channelnames):
            channels[f'{reader.spec().get_string_attribute("name")}.{channel}'] = data[..., k]
        part += 1
    reader.close()

    def passes(*labels):  # Blender 4 and 5 spell them differently
        found = [next((v for key, v in channels.items() for label in labels if f'{label}.{x}' in key), None) for x in 'RGB']
        if any(f is None for f in found):
            raise RuntimeError(f'no {labels[0]} pass among {list(channels)}')
        return np.stack(found, axis=-1)

    lit, surface = passes('Diffuse Direct', 'DiffDir') + passes('Diffuse Indirect', 'DiffInd'), passes('Diffuse Color', 'DiffCol')
    seen = lit[surface.sum(axis=-1) > 0.02]
    brightness = seen @ LUMA
    low, high = np.percentile(brightness, [5, 92])  # leave out the deepest shade and the pools under lamps
    kept = seen[(brightness > low) & (brightness < high)]
    return kept.mean(axis=0), float(np.median(brightness))


calibrate = opt.get('calibrate') == '1'  # plain white light from all round, so colours can be read back and compared
if calibrate:
    for link in list(background.inputs['Color'].links):
        tree.links.remove(link)
    background.inputs['Color'].default_value = (1, 1, 1, 1)
    background.inputs['Strength'].default_value = 1.0
light, middle = (np.ones(3), 1.0) if calibrate else meter()
spent['meter'] = time.time() - started
neutral = (float(light @ LUMA) / np.maximum(light, 1e-6)) ** photo['whiteAdapt']  # part way: lamplight stays a little warm
for data in lamps:
    data.color = [float(v * k) for v, k in zip(data.color, neutral)]
tint.inputs[1].default_value = tuple(float(v) for v in neutral)
for bsdf in glowers:  # light the surfaces give out is balanced with the rest
    into = bsdf.inputs['Emission Color']
    if not into.links:
        into.default_value = tuple(float(v * k) for v, k in zip(into.default_value[:3], neutral)) + (1,)
exposure = 1.0 if calibrate else photo['key'] * float(opt.get('brighten', 1)) / max(middle, 1e-4)

# ---------- the picture ----------
layer = scene.view_layers[0]
layer.use_pass_diffuse_direct = layer.use_pass_diffuse_indirect = layer.use_pass_diffuse_color = False
settings = scene.render.image_settings
if hasattr(settings, 'media_type'):
    settings.media_type = 'IMAGE'
settings.file_format = 'PNG'
settings.color_depth = '8'
scene.render.resolution_x, scene.render.resolution_y = width, round(width * c['height'] / c['width'])
cy.samples, cy.time_limit = samples, seconds
cy.use_adaptive_sampling, cy.adaptive_threshold = True, 0.015
cy.use_denoising, cy.denoiser = True, 'OPENIMAGEDENOISE'
cy.denoising_input_passes, cy.denoising_prefilter = 'RGB_ALBEDO_NORMAL', 'ACCURATE'
scene.render.filepath = out
scene.view_settings.look = photo['look']
if calibrate:  # the plain sRGB curve: what is measured is the surface, not the film
    scene.view_settings.view_transform, scene.view_settings.look = 'Standard', 'None'
scene.view_settings.exposure = math.log2(exposure)
spent['setup'] = time.time() - started
reached = [0]


def watch(*told):  # Blender reports progress as text: keep the highest sample number in it
    for text in told:
        found = re.search(r'Sample (\d+)/', text) if isinstance(text, str) else None
        if found:
            reached[0] = max(reached[0], int(found.group(1)))


bpy.app.handlers.render_stats.append(watch)
bpy.ops.render.render(write_still=True)
spent['total'] = time.time() - started
spent['render'] = spent['total'] - spent['setup']
result = {'engine': 'cycles', 'view': name, 'width': width, 'samples': samples, 'reached': reached[0], 'limit': seconds,
                              'exposure': round(exposure, 3), 'light': [round(float(v), 3) for v in light], 'gain': [round(float(v), 3) for v in neutral],
                              'blender': bpy.app.version_string, 'device': used, 'threads': scene.render.threads, **{k: round(v, 1) for k, v in spent.items()}}
# what the camera chose, for other renderers to take the same
result.update(skyStrength=sky_strength)
if not calibrate:
    with open(os.path.join(ROOT, 'lab', 'out', name + '.meter.json'), 'w', encoding='utf8') as f:
        json.dump(result, f)
print('RESULT ' + json.dumps(result))
