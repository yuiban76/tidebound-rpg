# Builds the twenty-sided die the game rolls in 3D (apps/web/dice3d.ts) and saves it as apps/web/assets/d20.glb.
#
# Run it from the project folder whenever the die should change (Blender 4.2 or newer):
#   "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" --background --factory-startup --python art/d20.py
#
# What it makes:
#   - an icosahedron with rounded edges, its corners and faces in the same order as apps/web/d20.ts, so the face the rules
#     rolled is the one the game turns to the viewer;
#   - a texture of the numbers 1-20 rendered by Blender (white on black). The game uses it as the glow of the numbers and
#     as their engraving, and colours the body itself (blue for us, red for foes, gold for a natural 20), so one model
#     serves every die.
# Opposite faces add up to 21, as on a real die. tests/d20-model.test.ts checks the saved model against apps/web/d20.ts.
import math
import os
import tempfile

import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(os.path.join(HERE, '..', 'apps', 'web', 'assets', 'd20.glb'))
ATLAS = 1024
COLS, ROWS = 4, 5

# --- The die's layout: the same corners, faces and numbering as apps/web/d20.ts --------------------------------------
phi = (1 + 5 ** .5) / 2
corners = [Vector(v).normalized() for v in [(-1, phi, 0), (1, phi, 0), (-1, -phi, 0), (1, -phi, 0), (0, -1, phi), (0, 1, phi),
                                            (0, -1, -phi), (0, 1, -phi), (phi, 0, -1), (phi, 0, 1), (-phi, 0, -1), (-phi, 0, 1)]]
faces = [(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8),
         (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1)]


def middle(face):
    return sum((corners[i] for i in face), Vector()) / 3


def numbering():
    out = [0] * 20
    following = 1
    for i in range(20):
        if out[i]:
            continue
        centre = middle(faces[i]).normalized()
        opposite = next(j for j, face in enumerate(faces) if middle(face).normalized().dot(centre) < -.99)
        out[i], out[opposite] = (following, 21 - following) if following % 2 else (21 - following, following)
        following += 1
    return out


numbers = numbering()


def cell(n):
    """Where number n sits in the texture: an upright triangle in cell n-1, counted from the top left (UV, v upwards)."""
    i = n - 1
    col, row = i % COLS, i // COLS
    width, height = 1 / COLS, 1 / ROWS
    tall = height * .88
    side = tall * 2 / 3 ** .5
    cx = (col + .5) * width
    floor = 1 - (row + 1) * height + (height - tall) / 2
    return {'apex': (cx, floor + tall), 'left': (cx - side / 2, floor), 'right': (cx + side / 2, floor),
            'centre': (cx, floor + tall / 3), 'side': side}


# The game's frame (y up, z toward the viewer) into Blender's (z up); the glTF export turns it back.
def to_blender(v):
    return Vector((v.x, -v.z, v.y))


def clear():
    for collection in (bpy.data.objects, bpy.data.meshes, bpy.data.curves, bpy.data.materials, bpy.data.images, bpy.data.cameras):
        for item in list(collection):
            collection.remove(item)


# --- The numbers' texture -------------------------------------------------------------------------------------------
def font():
    # A bold serif with figures all the same height (Georgia's dip below the line, which looks uneven on a die);
    # Blender's own font stands in where it is missing.
    for path in ('C:/Windows/Fonts/timesbd.ttf','/System/Library/Fonts/Supplemental/Times New Roman Bold.ttf'):
        if os.path.exists(path):
            return bpy.data.fonts.load(path)
    return None


def render_numbers(path):
    scene = bpy.data.scenes.new('numbers')
    typeface = font()
    for n in range(1, 21):
        place = cell(n)
        curve = bpy.data.curves.new('n%d' % n, 'FONT')
        curve.body = str(n) + ('.' if n in (6, 9) else '')
        if typeface:
            curve.font = typeface
        curve.size = place['side'] * .46
        curve.align_x = 'CENTER'
        curve.align_y = 'CENTER'
        text = bpy.data.objects.new('n%d' % n, curve)
        scene.collection.objects.link(text)
    bpy.context.window.scene = scene
    bpy.context.view_layer.update()
    # Centre each number on its triangle by what it looks like, not by the font's line box.
    for n in range(1, 21):
        text = scene.objects['n%d' % n]
        box = [Vector(c) for c in text.bound_box]
        low = Vector((min(c.x for c in box), min(c.y for c in box)))
        high = Vector((max(c.x for c in box), max(c.y for c in box)))
        x, y = cell(n)['centre']
        text.location = (x - (low.x + high.x) / 2, y - (low.y + high.y) / 2, 0)

    camera = bpy.data.objects.new('camera', bpy.data.cameras.new('camera'))
    camera.data.type = 'ORTHO'
    camera.data.ortho_scale = 1
    camera.location = (.5, .5, 5)
    scene.collection.objects.link(camera)
    scene.camera = camera
    scene.world = bpy.data.worlds.new('black')
    scene.world.color = (0, 0, 0)
    scene.render.engine = 'BLENDER_WORKBENCH'
    scene.display.shading.light = 'FLAT'
    scene.display.shading.color_type = 'SINGLE'
    scene.display.shading.single_color = (1, 1, 1)
    scene.display.render_aa = '32'
    scene.view_settings.view_transform = 'Standard'
    scene.render.resolution_x = scene.render.resolution_y = ATLAS
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = False
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'BW'
    scene.render.image_settings.compression = 100
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    return scene


# --- The die --------------------------------------------------------------------------------------------------------
def build_die(texture):
    scene = bpy.data.scenes.new('die')
    bpy.context.window.scene = scene
    mesh = bpy.data.meshes.new('d20')
    verts = [to_blender(c) for c in corners]
    polys = []
    uvs = []
    for i, face in enumerate(faces):
        a, b, c = (corners[k] for k in face)
        normal = middle(face).normalized()
        if (b - a).cross(c - a).dot(normal) < 0:
            b, c = c, b
            face = (face[0], face[2], face[1])
        # The number reads upright toward the face's first corner, as the flat dice draw it.
        centre = middle(face)
        up = (a - centre).normalized()
        right = up.cross(normal)
        place = cell(numbers[i])
        uv = {face[0]: place['apex']}
        for k in face[1:]:
            uv[k] = place['right'] if (corners[k] - centre).dot(right) > 0 else place['left']
        polys.append(face)
        uvs.append([uv[k] for k in face])
    mesh.from_pydata(verts, [], polys)
    layer = mesh.uv_layers.new(name='numbers')
    for poly, corner_uvs in zip(mesh.polygons, uvs):
        for loop, uv in zip(poly.loop_indices, corner_uvs):
            layer.data[loop].uv = uv
    for poly in mesh.polygons:
        poly.use_smooth = True
    die = bpy.data.objects.new('d20', mesh)
    scene.collection.objects.link(die)

    # Rounded edges, the faces kept flat so the numbers read cleanly.
    bevel = die.modifiers.new('rounded', 'BEVEL')
    bevel.width = .07
    bevel.segments = 3
    bevel.limit_method = 'NONE'
    bevel.harden_normals = True

    material = bpy.data.materials.new('d20')
    nodes = material.node_tree.nodes
    shader = nodes['Principled BSDF']
    shader.inputs['Base Color'].default_value = (.03, .2, .45, 1)
    shader.inputs['Roughness'].default_value = .4
    image = nodes.new('ShaderNodeTexImage')
    image.image = texture
    material.node_tree.links.new(image.outputs['Color'], shader.inputs['Emission Color'])
    shader.inputs['Emission Strength'].default_value = 1
    mesh.materials.append(material)

    for other in scene.objects:
        other.select_set(other == die)
    bpy.context.view_layer.objects.active = die
    return die


def main():
    clear()
    folder = tempfile.mkdtemp(prefix='d20-')
    path = os.path.join(folder, 'numbers.png')
    render_numbers(path)
    texture = bpy.data.images.load(path)
    texture.name = 'd20-numbers'
    texture.pack()
    build_die(texture)
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=True, export_yup=True, export_apply=True,
                              export_texcoords=True, export_normals=True, export_materials='EXPORT')
    print('d20: saved', OUT, os.path.getsize(OUT), 'bytes')


main()
