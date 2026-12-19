# Renders the backdrops the fight tray stands on, one for each kind of island and one for a fight at sea, and saves them
# as apps/web/assets/scenes/<biome>.webp (the biomes of packages/world/seachart.ts).
#
# Run it from the project folder whenever a backdrop should change (Blender 4.2 or newer):
#   "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" --background --factory-startup --python art/backdrops.py
#   ... --python art/backdrops.py -- desert snow      (only some of them)
#
# Every scene is built from simple shapes in a low-poly style: a painted sky, ground shaped with noise, a few landmarks,
# and distance fading into the sky's colour so the names and dice on top stay easy to read. Nothing here is drawn from
# the original series; the places are generic (a meadow, a harbour town, dunes, snowy peaks, a jungle, ...).
import math
import os
import random
import sys

import bpy
from mathutils import Vector, noise

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(os.path.join(HERE, '..', 'apps', 'web', 'assets', 'scenes'))
WIDTH, HEIGHT = 1600, 800


# --- Building blocks ---------------------------------------------------------------------------------------------------
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = 'BLENDER_EEVEE'
    scene.eevee.taa_render_samples = 48
    scene.render.resolution_x, scene.render.resolution_y = WIDTH, HEIGHT
    scene.render.image_settings.file_format = 'WEBP'
    scene.render.image_settings.quality = 80
    scene.view_settings.view_transform = 'Standard'
    scene.view_settings.look = 'None'
    world = bpy.data.worlds.new('world')
    scene.world = world
    world.use_nodes = True
    return scene


def material(name, colour, fog, near=18.0, far=170.0, rough=.85, emit=0.0):
    """A flat-ish surface that fades into the fog colour with distance from the camera."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nodes, links = m.node_tree.nodes, m.node_tree.links
    bsdf = nodes['Principled BSDF']
    bsdf.inputs['Roughness'].default_value = rough
    cam = nodes.new('ShaderNodeCameraData')
    ramp = nodes.new('ShaderNodeMapRange')
    ramp.inputs['From Min'].default_value, ramp.inputs['From Max'].default_value = near, far
    ramp.interpolation_type = 'SMOOTHSTEP'
    mix = nodes.new('ShaderNodeMix')
    mix.data_type = 'RGBA'
    mix.inputs['A'].default_value = (*colour, 1)
    mix.inputs['B'].default_value = (*fog, 1)
    links.new(cam.outputs['View Z Depth'], ramp.inputs['Value'])
    links.new(ramp.outputs['Result'], mix.inputs['Factor'])
    links.new(mix.outputs['Result'], bsdf.inputs['Base Color'])
    # Far things glow with the sky a little, so they read as air rather than as dark shapes.
    links.new(mix.outputs['Result'], bsdf.inputs['Emission Color'])
    glow = nodes.new('ShaderNodeMath')
    glow.operation = 'MULTIPLY'
    glow.inputs[1].default_value = .3
    links.new(ramp.outputs['Result'], glow.inputs[0])
    add = nodes.new('ShaderNodeMath')
    add.inputs[1].default_value = emit
    links.new(glow.outputs['Value'], add.inputs[0])
    links.new(add.outputs['Value'], bsdf.inputs['Emission Strength'])
    return m


def sky(scene, top, bottom, sun=None, sun_colour=(1, .95, .8), stars=False):
    """A gradient behind everything, as the world's background, with a sun or moon disc if asked."""
    nodes, links = scene.world.node_tree.nodes, scene.world.node_tree.links
    background = nodes['Background']
    # Painted from the bottom of the picture to its top, whatever way the camera looks.
    coords = nodes.new('ShaderNodeTexCoord')
    sep = nodes.new('ShaderNodeSeparateXYZ')
    links.new(coords.outputs['Window'], sep.inputs['Vector'])
    ramp = nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].position, ramp.color_ramp.elements[0].color = .45, (*bottom, 1)
    ramp.color_ramp.elements[1].position, ramp.color_ramp.elements[1].color = 1.0, (*top, 1)
    links.new(sep.outputs['Y'], ramp.inputs['Fac'])
    links.new(ramp.outputs['Color'], background.inputs['Color'])
    background.inputs['Strength'].default_value = 1.0
    # The camera sees the sky at full strength; as light on the scene it counts for much less, so the sun can shade.
    ambient = nodes.new('ShaderNodeBackground')
    links.new(ramp.outputs['Color'], ambient.inputs['Color'])
    ambient.inputs['Strength'].default_value = .32
    path = nodes.new('ShaderNodeLightPath')
    pick = nodes.new('ShaderNodeMixShader')
    links.new(path.outputs['Is Camera Ray'], pick.inputs['Fac'])
    links.new(ambient.outputs['Background'], pick.inputs[1])
    links.new(background.outputs['Background'], pick.inputs[2])
    links.new(pick.outputs['Shader'], nodes['World Output'].inputs['Surface'])
    if sun:
        disc = bpy.data.objects.new('sun-disc', bpy.data.meshes.new('sun-disc'))
        scene.collection.objects.link(disc)
        bpy.context.view_layer.objects.active = disc
        bpy.ops.mesh.primitive_circle_add(vertices=48, radius=sun[2], fill_type='NGON', location=(sun[0], 140, sun[1]), rotation=(math.pi / 2, 0, 0))
        obj = bpy.context.active_object
        m = bpy.data.materials.new('sun')
        m.use_nodes = True
        b = m.node_tree.nodes['Principled BSDF']
        b.inputs['Base Color'].default_value = (*sun_colour, 1)
        b.inputs['Emission Color'].default_value = (*sun_colour, 1)
        b.inputs['Emission Strength'].default_value = 3.0
        obj.data.materials.append(m)
    if stars:
        rng = random.Random(7)
        m = bpy.data.materials.new('star')
        m.use_nodes = True
        b = m.node_tree.nodes['Principled BSDF']
        b.inputs['Emission Color'].default_value = (1, 1, 1, 1)
        b.inputs['Emission Strength'].default_value = 4.0
        for _ in range(120):
            bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=rng.uniform(.08, .22), location=(rng.uniform(-110, 110), 150, rng.uniform(18, 70)))
            bpy.context.active_object.data.materials.append(m)


def camera(scene, z=2.0, tilt=88, lens=30):
    cam = bpy.data.objects.new('camera', bpy.data.cameras.new('camera'))
    scene.collection.objects.link(cam)
    cam.location = (0, -12, z)
    cam.rotation_euler = (math.radians(tilt), 0, 0)
    cam.data.lens = lens
    cam.data.clip_end = 400
    scene.camera = cam


def sunlight(scene, colour, energy=2.0, angle=(50, 0, 30)):
    energy *= 1.9
    light = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
    scene.collection.objects.link(light)
    light.data.color = colour
    light.data.energy = energy
    light.rotation_euler = tuple(math.radians(a) for a in angle)
    fill = bpy.data.objects.new('fill', bpy.data.lights.new('fill', 'SUN'))
    scene.collection.objects.link(fill)
    fill.data.energy = energy * .18
    fill.rotation_euler = (math.radians(70), 0, math.radians(200))


def ground(name, mat, size=160, cuts=90, height=lambda x, y: 0.0, y0=0.0):
    bpy.ops.mesh.primitive_grid_add(x_subdivisions=cuts, y_subdivisions=cuts, size=size, location=(0, y0 + size / 2 - 14, 0))
    obj = bpy.context.active_object
    obj.name = name
    for v in obj.data.vertices:
        world = obj.matrix_world @ v.co
        v.co.z = height(world.x, world.y)
    obj.data.materials.append(mat)
    return obj


def place(op, mat, location, scale=(1, 1, 1), rotation=(0, 0, 0), **options):
    op(location=location, rotation=tuple(math.radians(r) for r in rotation), **options)
    obj = bpy.context.active_object
    obj.scale = scale
    obj.data.materials.append(mat)
    return obj


def hills(x, y, amp=1.0, freq=.06, base=0.0):
    return base + amp * noise.noise(Vector((x * freq, y * freq, .3))) + amp * .35 * noise.noise(Vector((x * freq * 3, y * freq * 3, 1.7)))


def tree(at, trunk, leaves, size=1.0, kind='round'):
    x, y, z = at
    place(bpy.ops.mesh.primitive_cylinder_add, trunk, (x, y, z + .6 * size), (.12 * size, .12 * size, .6 * size), vertices=6)
    if kind == 'pine':
        for i, r in enumerate((1.0, .78, .55)):
            place(bpy.ops.mesh.primitive_cone_add, leaves, (x, y, z + (1.2 + i * .7) * size), (r * size, r * size, .9 * size), vertices=7)
    elif kind == 'palm':
        for k in range(6):
            a = k / 6 * math.tau
            place(bpy.ops.mesh.primitive_cone_add, leaves, (x + math.cos(a) * .7 * size, y + math.sin(a) * .7 * size, z + 2.3 * size), (.25 * size, .9 * size, .08 * size), (0, 0, math.degrees(a) + 90), vertices=4)
        place(bpy.ops.mesh.primitive_cylinder_add, trunk, (x, y, z + 1.3 * size), (.1 * size, .1 * size, 1.2 * size), vertices=6)
    else:
        place(bpy.ops.mesh.primitive_ico_sphere_add, leaves, (x, y, z + 1.6 * size), (.95 * size, .95 * size, .85 * size), subdivisions=1)


def house(at, wall, roof, w=1.6, d=1.4, h=1.3):
    x, y, z = at
    place(bpy.ops.mesh.primitive_cube_add, wall, (x, y, z + h / 2), (w / 2, d / 2, h / 2))
    place(bpy.ops.mesh.primitive_cone_add, roof, (x, y, z + h + .5), (w * .8, d * .8, .55), (0, 0, 45), vertices=4)


def rough(obj, amount=.22, seed=0):
    """Knocks a smooth shape about so it reads as rock."""
    rng = random.Random(seed)
    for v in obj.data.vertices:
        v.co += Vector((rng.uniform(-1, 1), rng.uniform(-1, 1), rng.uniform(-1, 1))) * amount
    return obj


def height_at(obj, x, y):
    """The ground's height under (x, y), from the same noise it was shaped with."""
    return obj['height'](x, y)


# --- The scenes -------------------------------------------------------------------------------------------------------
def scatter(rng, count, xs, ys, keep_clear=7.0):
    """Spots for props, away from the middle where the fight's names stand."""
    out = []
    while len(out) < count:
        x, y = rng.uniform(*xs), rng.uniform(*ys)
        if abs(x) < keep_clear and y < 8:
            continue
        out.append((x, y))
    return out


def frame(rng, make, count=3):
    """Big props close to the camera on both sides, framing the clear middle where the names stand."""
    for side in (-1, 1):
        for k in range(count):
            make(side * rng.uniform(11, 17) + side * k * 2.5, rng.uniform(-6, 6) + k * 4)


def green(scene):
    fog = (.78, .88, .95)
    sky(scene, (.33, .58, .9), fog, sun=(-38, 46, 6))
    sunlight(scene, (1, .96, .86), 1.98)
    grass, far = material('grass', (.32, .6, .26), fog), material('far', (.4, .62, .4), fog)
    h = lambda x, y: hills(x, y, 1.2 + max(0, y) * .05)
    ground('meadow', grass, height=h)
    rng = random.Random(1)
    trunk, leaves = material('trunk', (.36, .24, .14), fog), material('leaves', (.2, .46, .2), fog)
    for x, y in scatter(rng, 26, (-40, 40), (-2, 60)):
        tree((x, y, h(x, y) - .2), trunk, leaves, rng.uniform(.8, 1.6))
    frame(rng, lambda x, y: tree((x, y, h(x, y) - .2), trunk, leaves, rng.uniform(1.8, 2.6)))
    for i in range(5):
        place(bpy.ops.mesh.primitive_ico_sphere_add, far, (-70 + i * 35, 110, -6), (22, 8, 12), subdivisions=2)
    # A windmill on the hill, turning nothing.
    wall, roof = material('mill', (.92, .88, .78), fog), material('mill-roof', (.62, .25, .18), fog)
    place(bpy.ops.mesh.primitive_cylinder_add, wall, (17, 30, h(17, 30) + 2.2), (1.3, 1.3, 2.4), vertices=8)
    place(bpy.ops.mesh.primitive_cone_add, roof, (17, 30, h(17, 30) + 5.2), (1.6, 1.6, 1.1), vertices=8)
    for a in (0, 90):
        place(bpy.ops.mesh.primitive_cube_add, wall, (17, 28.6, h(17, 30) + 4.4), (.25, .05, 3.6), (0, a + 20, 0))
    clouds(rng, fog)


def clouds(rng, fog, count=7, y=110, z=(9, 18), colour=(1, 1, 1)):
    m = material('cloud', colour, fog, near=120, far=260, rough=1, emit=.15)
    for _ in range(count):
        cx, cz = rng.uniform(-90, 90), rng.uniform(*z)
        for k in range(4):
            place(bpy.ops.mesh.primitive_uv_sphere_add, m, (cx + k * 4 - 6, y + rng.uniform(-4, 4), cz + rng.uniform(-1, 1.5)), (5, 3, 2.6), segments=12, ring_count=8)


def town(scene):
    fog = (.86, .85, .9)
    sky(scene, (.42, .62, .88), fog, sun=(30, 40, 5))
    sunlight(scene, (1, .93, .82), 1.86, (55, 0, -35))
    stone = material('street', (.62, .58, .52), fog)
    ground('street', stone, height=lambda x, y: 0.0)
    rng = random.Random(2)
    walls = [material('wall%d' % i, c, fog) for i, c in enumerate([(.93, .86, .72), (.85, .74, .62), (.94, .93, .9), (.78, .82, .86)])]
    roofs = [material('roof%d' % i, c, fog) for i, c in enumerate([(.66, .27, .2), (.25, .42, .55), (.55, .35, .2)])]
    for row, y in enumerate((10, 22, 36, 52)):
        for k in range(-7, 8):
            x = k * 4.2 + rng.uniform(-.8, .8) + (row % 2) * 2
            if abs(x) < 7 and y < 12:
                continue
            house((x, y, 0), rng.choice(walls), rng.choice(roofs), rng.uniform(2.4, 3.6), rng.uniform(2.4, 3.2), rng.uniform(2, 4.5))
    # A clock tower over the roofs.
    place(bpy.ops.mesh.primitive_cube_add, walls[2], (-14, 44, 7), (1.6, 1.6, 7))
    place(bpy.ops.mesh.primitive_cone_add, roofs[1], (-14, 44, 15.5), (2.4, 2.4, 2), (0, 0, 45), vertices=4)
    clouds(rng, fog, 5)


def desert(scene):
    fog = (.98, .86, .66)
    sky(scene, (.36, .6, .9), fog, sun=(26, 30, 7), sun_colour=(1, .92, .7))
    sunlight(scene, (1, .88, .7), 2.48, (45, 0, -40))
    sand = material('sand', (.86, .68, .4), fog, rough=1)
    h = lambda x, y: 2.2 * abs(noise.noise(Vector((x * .045, y * .07, .5)))) + .6 * noise.noise(Vector((x * .2, y * .2, 2)))
    ground('dunes', sand, height=h)
    rng = random.Random(3)
    rock = material('rock', (.66, .44, .3), fog)
    for x, y in scatter(rng, 7, (-45, 45), (6, 60), 10):
        rough(place(bpy.ops.mesh.primitive_ico_sphere_add, rock, (x, y, h(x, y) + .4), (rng.uniform(1.5, 4), rng.uniform(1.5, 3), rng.uniform(1.2, 3)), subdivisions=2), .25, int(x * 10))
    cactus = material('cactus', (.3, .5, .3), fog)
    frame(rng, lambda x, y: rough(place(bpy.ops.mesh.primitive_ico_sphere_add, rock, (x, y, h(x, y) + .3), (rng.uniform(1.6, 2.6), 1.6, rng.uniform(1.0, 1.8)), subdivisions=2), .25, int(y * 10)), 2)
    for x, y in scatter(rng, 8, (-35, 35), (0, 30), 8):
        place(bpy.ops.mesh.primitive_cylinder_add, cactus, (x, y, h(x, y) + 1.2), (.3, .3, 1.4), vertices=8)
        place(bpy.ops.mesh.primitive_cylinder_add, cactus, (x + .5, y, h(x, y) + 1.6), (.2, .2, .6), (0, 0, 0), vertices=8)
    # Domes of a far city on the horizon.
    city = material('city', (.95, .9, .8), fog, near=40, far=140)
    dome = material('dome', (.4, .7, .7), fog, near=40, far=140)
    for k in range(-3, 4):
        x = k * 9 + 20
        place(bpy.ops.mesh.primitive_cube_add, city, (x, 120, 3), (3.5, 3, 4 + (k % 2) * 2))
        place(bpy.ops.mesh.primitive_uv_sphere_add, dome, (x, 120, 8 + (k % 2) * 2), (2.6, 2.6, 2.6), segments=16, ring_count=8)


def snow(scene):
    fog = (.86, .9, .96)
    sky(scene, (.55, .66, .82), fog)
    sunlight(scene, (.92, .95, 1), 1.61, (60, 0, 25))
    snowy = material('snow', (.94, .96, 1), fog, rough=.6)
    h = lambda x, y: hills(x, y, 1.0)
    ground('snowfield', snowy, height=h)
    rng = random.Random(4)
    for k in range(6):
        x = -90 + k * 36 + rng.uniform(-6, 6)
        peak = place(bpy.ops.mesh.primitive_cone_add, material('peak%d' % k, (.82, .86, .94), fog, near=30, far=150), (x, 100 + rng.uniform(-10, 10), 0), (24, 18, rng.uniform(24, 38)), vertices=7)
    trunk, pine = material('trunk', (.3, .22, .16), fog), material('pine', (.2, .36, .3), fog)
    frame(rng, lambda x, y: tree((x, y, h(x, y) - .2), trunk, pine, rng.uniform(2, 2.8), 'pine'))
    for x, y in scatter(rng, 30, (-40, 40), (-2, 55)):
        tree((x, y, h(x, y) - .2), trunk, pine, rng.uniform(.9, 1.8), 'pine')
        place(bpy.ops.mesh.primitive_cone_add, snowy, (x, y, h(x, y) + 3.3 * 1.2), (.4, .4, .35), vertices=7)
    flake = material('flake', (1, 1, 1), fog, emit=.8)
    for _ in range(160):
        place(bpy.ops.mesh.primitive_ico_sphere_add, flake, (rng.uniform(-22, 22), rng.uniform(-6, 30), rng.uniform(0, 14)), (.06, .06, .06), subdivisions=1)


def jungle(scene):
    fog = (.72, .86, .76)
    sky(scene, (.36, .62, .74), fog, sun=(-30, 44, 5))
    sunlight(scene, (1, .95, .8), 1.86)
    floor = material('floor', (.24, .42, .2), fog)
    h = lambda x, y: hills(x, y, 1.4)
    ground('jungle', floor, height=h)
    rng = random.Random(5)
    trunk = material('trunk', (.32, .22, .12), fog)
    greens = [material('leaf%d' % i, c, fog) for i, c in enumerate([(.16, .42, .16), (.24, .52, .2), (.1, .34, .18)])]
    frame(rng, lambda x, y: tree((x, y, h(x, y) - .3), trunk, rng.choice(greens), rng.uniform(2.4, 3.2), 'palm'), 2)
    for x, y in scatter(rng, 80, (-50, 50), (-2, 70), 8):
        tree((x, y, h(x, y) - .3), trunk, rng.choice(greens), rng.uniform(1.2, 2.6), rng.choice(['round', 'round', 'palm']))
    # A smoking volcano behind the canopy.
    volcano = rough(place(bpy.ops.mesh.primitive_cone_add, material('volcano', (.34, .27, .24), fog, near=90, far=320), (34, 130, -2), (34, 28, 26), vertices=10), 1.2, 3)
    smoke = material('smoke', (.7, .68, .66), fog, near=120, far=340, emit=.1)
    for k in range(5):
        place(bpy.ops.mesh.primitive_ico_sphere_add, smoke, (34 - k * 4, 130 + k, 26 + k * 3.2), (4 + k * 1.4, 4 + k, 2.6 + k * .8), subdivisions=2)


def stone(scene):
    fog = (.82, .8, .76)
    sky(scene, (.46, .6, .76), fog, sun=(36, 36, 5))
    sunlight(scene, (1, .94, .85), 1.98, (40, 0, -30))
    rock = material('ground', (.55, .5, .44), fog)
    h = lambda x, y: hills(x, y, 1.6)
    ground('rocks', rock, height=h)
    rng = random.Random(6)
    cliff = material('cliff', (.58, .48, .4), fog)
    # Crags on both sides, and a long ridge of mesas behind; the middle stays open.
    for x, y in scatter(rng, 14, (-50, 50), (0, 60), 14):
        rough(place(bpy.ops.mesh.primitive_ico_sphere_add, cliff, (x, y, h(x, y) + 1.5), (rng.uniform(2, 4.5), rng.uniform(2, 3.5), rng.uniform(2.5, 6)), subdivisions=2), .35, int(x * 7 + y))
    mesa = material('mesa', (.62, .46, .36), fog, near=60, far=260)
    for k in range(-5, 6):
        rough(place(bpy.ops.mesh.primitive_cube_add, mesa, (k * 16 + rng.uniform(-4, 4), 120 + rng.uniform(-8, 8), 4), (rng.uniform(6, 10), 5, rng.uniform(5, 12))), .6, k + 40)
    pillar = material('pillar', (.84, .8, .72), fog)
    for k in range(6):
        x = -22 + k * 9
        if abs(x) < 6:
            continue
        place(bpy.ops.mesh.primitive_cylinder_add, pillar, (x, 26, h(x, 26) + 3.5), (.7, .7, 3.6 - (k % 3)), vertices=10)


def dark(scene):
    fog = (.2, .17, .28)
    sky(scene, (.05, .04, .12), fog, sun=(-30, 46, 5), sun_colour=(.95, .92, .8), stars=True)
    sunlight(scene, (.55, .6, .95), 0.99, (60, 0, 30))
    earth = material('earth', (.18, .16, .2), fog)
    h = lambda x, y: hills(x, y, 1.2)
    ground('graveyard', earth, height=h)
    rng = random.Random(8)
    stone_mat = material('grave', (.45, .44, .5), fog)
    for x, y in scatter(rng, 24, (-30, 30), (2, 40), 7):
        g = place(bpy.ops.mesh.primitive_cube_add, stone_mat, (x, y, h(x, y) + .6), (.45, .12, .7), (rng.uniform(-8, 8), 0, rng.uniform(-15, 15)))
    wood = material('dead', (.14, .12, .14), fog)
    for x, y in scatter(rng, 9, (-40, 40), (6, 50), 10):
        z = h(x, y)
        place(bpy.ops.mesh.primitive_cone_add, wood, (x, y, z + 2.5), (.35, .35, 2.6), vertices=5)
        for a in (-40, 35):
            place(bpy.ops.mesh.primitive_cone_add, wood, (x + a / 40, y, z + 3.4), (.12, .12, 1.2), (0, a, 0), vertices=4)
    # A crooked mansion on the far hill, its windows lit.
    hall = material('hall', (.2, .18, .26), fog, near=30, far=120)
    lit = material('window', (1, .8, .4), fog, near=30, far=200, emit=3)
    place(bpy.ops.mesh.primitive_cube_add, hall, (-18, 70, 6), (8, 4, 6))
    place(bpy.ops.mesh.primitive_cone_add, hall, (-18, 70, 15), (9, 5, 4), (0, 0, 45), vertices=4)
    for k in range(4):
        place(bpy.ops.mesh.primitive_cube_add, lit, (-23 + k * 3.3, 65.8, 6 + (k % 2) * 2), (.5, .1, .7))


def cloud(scene):
    fog = (.95, .93, .9)
    sky(scene, (.32, .55, .92), (.9, .94, 1), sun=(-34, 50, 6))
    sunlight(scene, (1, .95, .86), 1.7, (35, 0, 40))
    fluff = material('fluff', (.9, .92, .97), fog, rough=1)
    rng = random.Random(9)
    # A floor of cloud rather than of land.
    for _ in range(160):
        x, y = rng.uniform(-60, 60), rng.uniform(-6, 90)
        r = rng.uniform(2, 6)
        place(bpy.ops.mesh.primitive_uv_sphere_add, fluff, (x, y, -r * .6 + hills(x, y, .8)), (r * 1.4, r, r * .7), segments=12, ring_count=8)
    gold = material('gold', (.95, .76, .3), fog, near=40, far=160, rough=.4)
    place(bpy.ops.mesh.primitive_cube_add, gold, (24, 90, 6), (8, 4, 4))
    place(bpy.ops.mesh.primitive_uv_sphere_add, gold, (24, 90, 12), (5, 5, 5), segments=16, ring_count=8)
    for k in range(-2, 3):
        place(bpy.ops.mesh.primitive_cylinder_add, gold, (24 + k * 3, 86, 4), (.6, .6, 4), vertices=8)
    clouds(rng, fog, 6, 120, (24, 40))


def sea(scene):
    fog = (.78, .86, .94)
    sky(scene, (.24, .5, .86), fog, sun=(-26, 22, 6), sun_colour=(1, .9, .7))
    sunlight(scene, (1, .9, .78), 1.98, (40, 0, 30))
    water = material('water', (.08, .32, .55), fog, near=10, far=120, rough=.25)
    h = lambda x, y: .45 * noise.noise(Vector((x * .18, y * .3, 0))) + .2 * noise.noise(Vector((x * .6, y * .6, 3)))
    ground('ocean', water, size=240, cuts=140, height=h)
    # The deck underfoot: planks, a rail, a mast and its sail at the edge of the picture.
    wood, dark_wood = material('deck', (.55, .38, .22), fog), material('rail', (.36, .24, .14), fog)
    for k in range(-12, 13):
        place(bpy.ops.mesh.primitive_cube_add, wood if k % 2 else dark_wood, (k * 1.1, -6, .55), (.52, 6, .08))
    for k in range(-12, 13, 2):
        place(bpy.ops.mesh.primitive_cube_add, dark_wood, (k * 1.1, 0, 1.1), (.08, .08, .55))
    place(bpy.ops.mesh.primitive_cube_add, dark_wood, (0, 0, 1.65), (14, .1, .08))
    place(bpy.ops.mesh.primitive_cylinder_add, dark_wood, (-12.5, -2, 8), (.35, .35, 8), vertices=10)
    sail = material('sail', (.95, .92, .85), fog)
    place(bpy.ops.mesh.primitive_cube_add, sail, (-11.5, -1.6, 9), (2.6, .05, 4.5), (0, 8, 0))
    # Another ship on the horizon, the one being fought.
    hull = material('hull', (.25, .16, .12), fog, near=20, far=120)
    place(bpy.ops.mesh.primitive_cube_add, hull, (18, 60, 1), (7, 2, 1.4))
    place(bpy.ops.mesh.primitive_cylinder_add, hull, (18, 60, 6), (.25, .25, 5), vertices=8)
    place(bpy.ops.mesh.primitive_cube_add, material('far-sail', (.9, .9, .88), fog, near=20, far=120), (18, 60, 7), (2.6, .05, 3))
    clouds(random.Random(10), fog, 6)


SCENES = {'green': green, 'town': town, 'desert': desert, 'snow': snow, 'jungle': jungle, 'stone': stone, 'dark': dark, 'cloud': cloud, 'sea': sea}


def main():
    wanted = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else list(SCENES)
    os.makedirs(OUT, exist_ok=True)
    for name in wanted:
        scene = reset()
        camera(scene, 3.4 if name == 'sea' else 2.4)
        SCENES[name](scene)
        scene.render.filepath = os.path.join(OUT, name + '.webp')
        bpy.ops.render.render(write_still=True)
        print('saved', scene.render.filepath)


main()
