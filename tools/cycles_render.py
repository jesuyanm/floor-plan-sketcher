"""Renders an exported view (lab/out/<name>.glb and .json) with Blender Cycles. Nothing is set up by hand.
Run:  blender -b --factory-startup -P tools/cycles_render.py -- <name> [--device cpu] [--width 1920] [--samples 256] [--seconds 0] [--out file.png]
Prints one line starting with RESULT, holding the timings as JSON."""
import bpy, json, math, os, re, sys, time
from mathutils import Matrix, Vector

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
args = sys.argv[sys.argv.index('--') + 1:]
name = args[0]
opt = {args[i][2:]: args[i + 1] for i in range(1, len(args) - 1, 2)}
width, samples, seconds = int(opt.get('width', 1920)), int(opt.get('samples', 256)), float(opt.get('seconds', 0))
out = os.path.abspath(opt.get('out', os.path.join(ROOT, 'lab', 'out', f'{name}-cycles.png')))
side = json.load(open(os.path.join(ROOT, 'lab', 'out', name + '.json'), encoding='utf8'))
shared = json.load(open(os.path.join(ROOT, 'lab', 'settings.json'), encoding='utf8'))
view = shared['views'][name]
started = time.time()
spent = {}

def up(p):  # glTF has y up, Blender has z up
    return Vector((p[0], -p[2], p[1]))

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
bpy.ops.import_scene.gltf(filepath=os.path.join(ROOT, 'lab', 'out', name + '.glb'))
spent['import'] = time.time() - started

# Window glass must let lamp and sky light through: to a shadow ray it is simply clear.
for m in bpy.data.materials:
    if not m.name.startswith(('glass',)):
        continue
    nodes, links = m.node_tree.nodes, m.node_tree.links
    output = next(n for n in nodes if n.type == 'OUTPUT_MATERIAL')
    surface = output.inputs['Surface'].links[0].from_socket
    path, clear, mix = nodes.new('ShaderNodeLightPath'), nodes.new('ShaderNodeBsdfTransparent'), nodes.new('ShaderNodeMixShader')
    links.new(path.outputs['Is Shadow Ray'], mix.inputs['Fac'])
    links.new(surface, mix.inputs[1])
    links.new(clear.outputs[0], mix.inputs[2])
    links.new(mix.outputs[0], output.inputs['Surface'])

for i, lamp in enumerate(side['lights']):
    omni = lamp['beam'] >= 360
    candela = lamp['lumens'] / (4 * math.pi if omni else 2 * math.pi * (1 - math.cos(math.radians(lamp['beam']) / 2)))
    data = bpy.data.lights.new(f"{lamp['type']} {i}", 'POINT' if omni else 'SPOT')
    data.energy = 4 * math.pi * candela * shared['lightScale']
    data.color = [v * k for v, k in zip(lamp['colour'], view['balance'])]
    data.shadow_soft_size = shared['lampRadius']
    if not omni:
        data.spot_size, data.spot_blend = math.radians(lamp['beam']), shared['spotBlend']
    thing = bpy.data.objects.new(data.name, data)
    thing.location = up(lamp['position'])
    scene.collection.objects.link(thing)

c = side['camera']
camera = bpy.data.cameras.new('view')
camera.sensor_fit, camera.angle_y = 'VERTICAL', c['fovY']
camera.clip_start, camera.clip_end = 0.05, 2000
holder = bpy.data.objects.new('view', camera)
right, high, back = up(c['right']), up(c['up']), up(c['back'])
turn = Matrix((right, high, back)).transposed().to_4x4()
turn.translation = up(c['position'])
holder.matrix_world = turn
scene.collection.objects.link(holder)
scene.camera = holder

world = bpy.data.worlds.new('sky')
scene.world = world
world.use_nodes = True
picture = world.node_tree.nodes.new('ShaderNodeTexEnvironment')
picture.image = bpy.data.images.load(os.path.abspath(os.path.join(ROOT, 'assets', 'hdri', 'sky.hdr')))
back_ = world.node_tree.nodes['Background']
gain = world.node_tree.nodes.new('ShaderNodeVectorMath')
gain.operation = 'MULTIPLY'
gain.inputs[1].default_value = view['balance']
world.node_tree.links.new(picture.outputs['Color'], gain.inputs[0])
world.node_tree.links.new(gain.outputs[0], back_.inputs['Color'])
back_.inputs['Strength'].default_value = shared['skyIntensity']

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
cy.samples, cy.time_limit = samples, seconds
cy.use_adaptive_sampling, cy.adaptive_threshold = True, 0.01
cy.use_denoising, cy.denoiser = True, 'OPENIMAGEDENOISE'
cy.max_bounces = cy.diffuse_bounces = cy.glossy_bounces = cy.transmission_bounces = shared['bounces']
cy.transparent_max_bounces = 32
cy.sample_clamp_indirect = 10
cy.use_light_tree = True
scene.render.resolution_x, scene.render.resolution_y = width, width * 9 // 16
scene.render.filepath = out
scene.view_settings.view_transform = 'AgX'
scene.view_settings.exposure = math.log2(view['exposure'])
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
print('RESULT ' + json.dumps({'engine': 'cycles', 'view': name, 'width': width, 'samples': samples, 'reached': reached[0], 'limit': seconds,
                              'blender': bpy.app.version_string, 'device': used, 'threads': scene.render.threads, **{k: round(v, 1) for k, v in spent.items()}}))
