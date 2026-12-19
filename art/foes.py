# Renders a head-and-shoulders portrait for each side a foe can fight for (packages/world/foes.ts Faction) and saves it as
# apps/web/assets/foes/<faction>.webp, on a transparent background. The foe cards and the fight tray show it in a round
# medallion; a boss gets a gold frame around the same picture.
#
# Run it from the project folder whenever a portrait should change (Blender 4.2 or newer):
#   "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" --background --factory-startup --python art/foes.py
#
# They are toy-like figures made of simple shapes (a marine's cap, a pirate's tricorn and bandana, a bandit's hood, an
# agent's bowler and dark glasses, a tyrant's crown and fur collar, a beast's ears and muzzle, a townsman's plain cap):
# generic types, not anyone from the series.
import math
import os

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(os.path.join(HERE, '..', 'apps', 'web', 'assets', 'foes'))
SIZE = 256
SKIN = (.93, .74, .58)


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = 'BLENDER_EEVEE'
    scene.eevee.taa_render_samples = 64
    scene.render.resolution_x = scene.render.resolution_y = SIZE
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = 'WEBP'
    scene.render.image_settings.color_mode = 'RGBA'
    scene.render.image_settings.quality = 88
    scene.view_settings.view_transform = 'Standard'
    world = bpy.data.worlds.new('world')
    scene.world = world
    world.use_nodes = True
    world.node_tree.nodes['Background'].inputs['Color'].default_value = (.5, .55, .62, 1)
    world.node_tree.nodes['Background'].inputs['Strength'].default_value = .32
    cam = bpy.data.objects.new('camera', bpy.data.cameras.new('camera'))
    scene.collection.objects.link(cam)
    cam.location = (0, -6.2, 1.12)
    cam.rotation_euler = (math.radians(89), 0, 0)
    cam.data.lens = 74
    scene.camera = cam
    for name, energy, rotation, colour in [('key', 4.2, (55, 0, -35), (1, .95, .88)), ('rim', 7.0, (115, 0, 160), (.8, .9, 1)), ('fill', .7, (70, 0, 60), (.9, .95, 1))]:
        light = bpy.data.objects.new(name, bpy.data.lights.new(name, 'SUN'))
        scene.collection.objects.link(light)
        light.data.energy, light.data.color = energy, colour
        light.rotation_euler = tuple(math.radians(r) for r in rotation)
    return scene


def material(name, colour, rough=.6, metal=0.0, emit=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*colour, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if emit:
        b.inputs['Emission Color'].default_value = (*colour, 1)
        b.inputs['Emission Strength'].default_value = emit
    return m


def part(op, mat, location, scale=(1, 1, 1), rotation=(0, 0, 0), smooth=True, **options):
    op(location=location, rotation=tuple(math.radians(r) for r in rotation), **options)
    obj = bpy.context.active_object
    obj.scale = scale
    obj.data.materials.append(mat)
    if smooth:
        bpy.ops.object.shade_smooth()
    return obj


sphere = lambda mat, loc, scale, **o: part(bpy.ops.mesh.primitive_uv_sphere_add, mat, loc, scale, segments=32, ring_count=16, **o)
cylinder = lambda mat, loc, scale, rot=(0, 0, 0), **o: part(bpy.ops.mesh.primitive_cylinder_add, mat, loc, scale, rot, vertices=32, **o)
cone = lambda mat, loc, scale, rot=(0, 0, 0), vertices=32, **o: part(bpy.ops.mesh.primitive_cone_add, mat, loc, scale, rot, vertices=vertices, **o)
torus = lambda mat, loc, major, minor, rot=(0, 0, 0): part(bpy.ops.mesh.primitive_torus_add, mat, loc, (1, 1, 1), rot, major_radius=major, minor_radius=minor)


def body(cloth, skin=SKIN, eyes=True):
    """Shoulders, neck and head, facing the camera; returns the head's materials for the gear to sit on."""
    sphere(material('cloth', cloth), (0, 0, -.35), (1.35, .75, .95))
    cylinder(material('neck', skin), (0, 0, .55), (.26, .26, .3))
    head = material('skin', skin, .5)
    sphere(head, (0, 0, 1.25), (.62, .6, .68))
    if eyes:
        black = material('eye', (.05, .05, .07), .3)
        for x in (-.21, .21):
            sphere(black, (x, -.55, 1.3), (.07, .04, .1))
    return head


def marine():
    body((.95, .96, .98))
    navy = material('navy', (.14, .24, .45))
    # The sailor collar, a red scarf and the cap with its band and visor.
    torus(navy, (0, 0, .42), .5, .11)
    cone(material('scarf', (.75, .14, .14)), (0, -.62, .15), (.16, .08, .28), (180, 0, 0), vertices=3)
    white = material('cap', (.97, .97, .98), .4)
    cylinder(white, (0, 0, 1.78), (.66, .62, .2))
    cylinder(navy, (0, 0, 1.62), (.665, .625, .07))
    cylinder(navy, (0, -.5, 1.58), (.42, .32, .03), (12, 0, 0))


def pirate():
    body((.55, .14, .12))
    stripes = material('stripes', (.95, .92, .85))
    for z in (-.15, .15):
        cylinder(stripes, (0, 0, z), (1.12, .7, .05))
    red = material('bandana', (.8, .15, .12))
    sphere(red, (0, 0, 1.45), (.64, .62, .48))
    sphere(red, (.55, .3, 1.35), (.16, .12, .16))
    black = material('hat', (.08, .07, .08), .5)
    sphere(black, (0, 0, 1.86), (.56, .52, .36))
    for k in range(3):
        a = k / 3 * math.tau - math.pi / 2
        cylinder(black, (math.cos(a) * .62, math.sin(a) * .5, 1.86), (.42, .1, .2), (0, 0, math.degrees(a) + 90))
    sphere(material('mark', (.96, .94, .9)), (0, -.56, 1.98), (.13, .05, .11))
    # An eye patch over the left eye, its strap across the head.
    sphere(material('patch', (.04, .04, .05)), (-.21, -.57, 1.3), (.13, .04, .12))
    torus(material('strap', (.04, .04, .05)), (0, 0, 1.36), .62, .018, (90, 0, 20))


def bandit():
    body((.45, .32, .2))
    hood = material('hood', (.36, .25, .15), .9)
    sphere(hood, (0, .08, 1.32), (.74, .72, .8))
    # The face peeks out of the hood; a cloth mask covers the mouth.
    sphere(material('face', SKIN, .5), (0, -.3, 1.25), (.5, .4, .55))
    black = material('eye', (.05, .05, .07), .3)
    for x in (-.19, .19):
        sphere(black, (x, -.69, 1.32), (.07, .04, .09))
    sphere(material('mask', (.22, .2, .2), .9), (0, -.58, 1.03), (.46, .2, .2))


def government():
    body((.08, .08, .1))
    cone(material('shirt', (.96, .96, .96), .4), (0, -.6, .2), (.36, .1, .4), (180, 0, 0), vertices=3)
    cone(material('tie', (.06, .06, .08)), (0, -.66, .15), (.08, .05, .3), (180, 0, 0), vertices=4)
    black = material('hat', (.06, .06, .07), .4)
    sphere(black, (0, 0, 1.7), (.6, .58, .38))
    cylinder(black, (0, 0, 1.6), (.92, .88, .03))
    glass = material('glasses', (.02, .02, .03), .15, .6)
    for x in (-.21, .21):
        sphere(glass, (x, -.57, 1.3), (.17, .05, .11))
    cylinder(glass, (0, -.6, 1.32), (.02, .02, .18), (0, 90, 0))


def tyrant():
    body((.38, .14, .48))
    torus(material('fur', (.96, .94, .9), .95), (0, 0, .45), .72, .2)
    gold = material('gold', (1, .78, .28), .3, .9)
    cylinder(gold, (0, 0, 1.86), (.56, .54, .14))
    for k in range(5):
        a = k / 5 * math.tau - math.pi / 2
        cone(gold, (math.cos(a) * .48, math.sin(a) * .46, 2.08), (.11, .11, .22))
    for k in range(5):
        a = k / 5 * math.tau - math.pi / 2
        sphere(material('gem%d' % k, (.85, .1, .2), .2, .2, .5), (math.cos(a) * .55, math.sin(a) * .53, 1.86), (.06, .06, .06))
    # A cold stare: heavy brows.
    for x, r in ((-.21, -12), (.21, 12)):
        cylinder(material('brow', (.12, .08, .06)), (x, -.58, 1.46), (.14, .03, .03), (0, 90 + r, 0))


def beast():
    fur, light = (.55, .38, .22), (.85, .72, .55)
    body(fur, fur, eyes=False)
    fur_mat, pale = material('fur', fur, .95), material('muzzle', light, .9)
    for x in (-.42, .42):
        cone(fur_mat, (x, 0, 1.85), (.2, .14, .3), (0, -x * 40, 0), vertices=12)
        cone(pale, (x, -.05, 1.83), (.1, .07, .18), (0, -x * 40, 0), vertices=12)
    sphere(pale, (0, -.5, 1.08), (.32, .26, .22))
    sphere(material('nose', (.08, .06, .06), .3), (0, -.74, 1.17), (.1, .06, .07))
    eye = material('eye', (.95, .75, .1), .2, 0, .6)
    for x in (-.22, .22):
        sphere(eye, (x, -.53, 1.36), (.08, .04, .07))


def civilian():
    body((.36, .56, .42))
    hair = material('hair', (.32, .2, .12), .8)
    sphere(hair, (0, .05, 1.48), (.64, .62, .48))
    cylinder(material('cap', (.78, .64, .4), .8), (0, 0, 1.78), (.56, .54, .12))
    cylinder(material('brim', (.7, .56, .34), .8), (0, -.4, 1.72), (.38, .26, .025), (8, 0, 0))


FACTIONS = {'marine': marine, 'government': government, 'pirate': pirate, 'bandit': bandit, 'tyrant': tyrant, 'beast': beast, 'civilian': civilian}


def main():
    os.makedirs(OUT, exist_ok=True)
    for name, build in FACTIONS.items():
        scene = reset()
        build()
        scene.render.filepath = os.path.join(OUT, name + '.webp')
        bpy.ops.render.render(write_still=True)
        print('saved', scene.render.filepath)


main()
