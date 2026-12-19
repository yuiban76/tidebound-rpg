# Builds the small things that stand on the 3D maps and saves them as apps/web/assets/map-props.glb: for the island
# map (apps/web/map3d.ts) trees, pines, palms, houses, rocks, cacti, dead trees, clouds, barrels, a jetty and the flag
# that marks where the player stands; for the sea chart (apps/web/sea3d.ts) also the party's ship and a sea king.
#
# Run it from the project folder whenever the props should change (Blender 4.2 or newer):
#   "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" --background --factory-startup --python art/map_props.py
#
# Each prop is one low-poly mesh standing on its origin, about one unit tall for a tree, coloured face by face (the
# colours travel as vertex colours, so the game draws hundreds of them with one material). The names are the ones
# apps/web/island-shape.ts asks for; tests/map-props.test.ts checks they are all here.
import math
import os

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(os.path.join(HERE, '..', 'apps', 'web', 'assets', 'map-props.glb'))


def linear(hex_colour):
    """An sRGB '#rrggbb' as the linear RGBA a vertex colour stores."""
    def channel(c):
        c /= 255
        return c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4
    value = hex_colour.lstrip('#')
    return tuple(channel(int(value[i:i + 2], 16)) for i in (0, 2, 4)) + (1.0,)


class Prop:
    """One prop being built: shapes added to a single mesh, each in its own colour."""

    def __init__(self, name):
        self.name = name
        self.bm = bmesh.new()
        self.colour = self.bm.loops.layers.float_color.new('Color')

    def paint(self, verts, colour):
        rgba = linear(colour)
        for face in {face for vert in verts for face in vert.link_faces}:
            for loop in face.loops:
                loop[self.colour] = rgba

    @staticmethod
    def place(at=(0, 0, 0), turn=(0, 0, 0), size=(1, 1, 1)):
        return Matrix.LocRotScale(Vector(at), Euler(turn), Vector(size))

    def cone(self, colour, bottom, top, height, at=(0, 0, 0), turn=(0, 0, 0), size=(1, 1, 1), sides=7):
        """A cone or cylinder standing on `at` (its base), `height` tall before `size`."""
        lift = self.place(at, turn, size) @ Matrix.Translation((0, 0, height / 2))
        made = bmesh.ops.create_cone(self.bm, cap_ends=True, cap_tris=False, segments=sides, radius1=bottom, radius2=top, depth=height, matrix=lift)
        self.paint(made['verts'], colour)

    def ball(self, colour, radius, at=(0, 0, 0), turn=(0, 0, 0), size=(1, 1, 1), detail=1):
        made = bmesh.ops.create_icosphere(self.bm, subdivisions=detail, radius=radius, matrix=self.place(at, turn, size))
        self.paint(made['verts'], colour)

    def sheet(self, colour, corners):
        """A flat shape through `corners`, seen from both sides."""
        front = [self.bm.verts.new(c) for c in corners]
        back = [self.bm.verts.new(c) for c in reversed(corners)]
        self.bm.faces.new(front)
        self.bm.faces.new(back)
        self.paint(front + back, colour)

    def tube(self, colour, points, radius, sides=6):
        """A bent tube through `points`, one short cylinder per stretch, each a little longer so the bends close."""
        for a, b in zip(points, points[1:]):
            a, b = Vector(a), Vector(b)
            along = (b - a).normalized()
            turn = Vector((0, 0, 1)).rotation_difference(along).to_euler()
            self.cone(colour, radius, radius, (b - a).length + radius * .7, at=a - along * radius * .35, turn=turn, sides=sides)

    def box(self, colour, size, at=(0, 0, 0), turn=(0, 0, 0)):
        made = bmesh.ops.create_cube(self.bm, size=1, matrix=self.place(at, turn, size))
        self.paint(made['verts'], colour)

    def finish(self, scene):
        mesh = bpy.data.meshes.new(self.name)
        self.bm.to_mesh(mesh)
        self.bm.free()
        mesh.color_attributes.active_color = mesh.color_attributes['Color']
        thing = bpy.data.objects.new(self.name, mesh)
        scene.collection.objects.link(thing)
        return thing


BARK, DARK_BARK, LEAF, LEAF_LIGHT, NEEDLE, SNOW = '#7a5532', '#5b3f25', '#6f9e4f', '#89b862', '#4f7d52', '#f4f8f8'


def tree(p):
    p.cone(BARK, .07, .05, .36)
    p.ball(LEAF, .3, at=(0, 0, .55))
    p.ball(LEAF_LIGHT, .2, at=(.13, .06, .72))
    p.ball(LEAF, .18, at=(-.14, -.04, .66))


def pine(p, snowy=False):
    p.cone(DARK_BARK, .06, .05, .2)
    for i, (radius, height, base) in enumerate([(.32, .42, .16), (.25, .36, .38), (.17, .3, .58)]):
        p.cone(SNOW if snowy and i == 2 else NEEDLE, radius, 0, height, at=(0, 0, base))
    if snowy:
        p.cone(SNOW, .3, .2, .05, at=(0, 0, .2))
        p.cone(SNOW, .23, .15, .04, at=(0, 0, .42))


def palm(p):
    # A trunk that leans as it climbs, then fronds drooping all round.
    x = 0
    for i in range(5):
        p.cone('#a07a4a', .07 - i * .006, .062 - i * .006, .2, at=(x, 0, i * .18), turn=(0, .12 + i * .05, 0))
        x += .02 + i * .012
    top = (x + .02, 0, .92)
    for i in range(7):
        yaw = i / 7 * math.tau
        p.cone('#5f9350' if i % 2 else '#79ac5c', .09, 0, .55, at=top, turn=(1.95, 0, yaw), size=(1, .35, 1), sides=4)
    for i in range(3):
        p.ball('#6b4a2a', .045, at=(top[0] + .05 * math.cos(i * 2.1), .05 * math.sin(i * 2.1), top[2] - .05), detail=1)


def house(p):
    p.box('#f3ead2', (.56, .44, .34), at=(0, 0, .17))
    p.cone('#b5573f', .46, 0, .3, at=(0, 0, .34), turn=(0, 0, math.pi / 4), size=(1.15, .9, 1), sides=4)
    p.box('#6b4a2a', (.11, .02, .17), at=(.08, -.225, .085))
    p.box('#9fc4d6', (.09, .02, .08), at=(-.15, -.225, .2))
    p.box('#8a5a40', (.07, .07, .16), at=(.16, .08, .52))


def rock(p):
    p.ball('#b9b4a3', .24, at=(0, 0, .09), size=(1.25, 1, .72))
    p.ball('#a29d8c', .13, at=(.22, .1, .05), size=(1, 1.1, .8))


def cactus(p):
    green = '#6f9a52'
    p.cone(green, .075, .07, .58, sides=8)
    p.ball(green, .072, at=(0, 0, .58), detail=1)
    for side, high in ((1, .26), (-1, .34)):
        p.cone(green, .045, .045, .13, at=(side * .06, 0, high), turn=(0, side * math.pi / 2, 0), sides=6)
        p.cone(green, .045, .04, .2, at=(side * .19, 0, high - .02), sides=6)
        p.ball(green, .042, at=(side * .19, 0, high + .18), detail=1)
    p.ball('#e3c98f', .2, at=(0, 0, 0), size=(1.6, 1.3, .25))


def dead_tree(p):
    p.cone('#4d4a58', .08, .03, .7, sides=6)
    for yaw, tilt, high, length in ((0, .9, .32, .3), (2.2, .8, .45, .26), (4.1, 1, .25, .24), (1.2, .5, .55, .2)):
        p.cone('#5c586a', .03, .008, length, at=(0, 0, high), turn=(tilt, 0, yaw), sides=5)


def cloud(p):
    for at, radius in (((0, 0, .2), .3), ((.3, .05, .14), .22), ((-.28, -.04, .13), .2), ((.08, .18, .26), .19)):
        p.ball('#ffffff', radius, at=at, size=(1, 1, .8))


def barrel(p):
    p.cone('#8a5a32', .12, .12, .3, sides=10)
    for high in (.05, .22):
        p.cone('#4a3a2a', .128, .128, .035, at=(0, 0, high), sides=10)


def jetty(p):
    # Planks running out along +y (the game turns it to face the sea), on posts reaching into the water.
    p.box('#9b7650', (.32, .9, .05), at=(0, .45, .12))
    for i in range(6):
        p.box('#87643f', (.33, .02, .055), at=(0, .08 + i * .16, .125))
    for x in (-.14, .14):
        for y in (.2, .8):
            p.cone('#5b4228', .03, .03, .45, at=(x, y, -.3), sides=5)


def flag(p):
    p.cone('#5b4420', .025, .02, 1.0, sides=6)
    p.ball('#e3b341', .045, at=(0, 0, 1.0), detail=1)
    p.sheet('#f2c14e', [(.02, 0, .98), (.42, 0, .87), (.02, 0, .74)])
    p.ball('#8a6a2c', .12, at=(0, 0, 0), size=(1, 1, .3))


def ship(p):
    # A small two-masted sailing ship, bow towards +y; it floats with the waterline at 0.
    hull, trim = '#7a4a2a', '#5b3420'
    p.box(hull, (.34, .78, .2), at=(0, -.06, .06))
    p.cone(hull, .17, 0, .3, at=(0, .33, .06), turn=(-math.pi / 2, 0, 0), size=(1, .7, 1), sides=4)
    p.box('#c4402c', (.35, .8, .035), at=(0, -.06, .14))
    p.box('#d4b27a', (.3, .74, .02), at=(0, -.06, .165))
    p.box(trim, (.32, .2, .14), at=(0, -.38, .24))
    p.box('#f3d98a', (.2, .02, .05), at=(0, -.481, .26))
    for y, high in ((.1, .95), (-.2, .72)):
        p.cone(trim, .022, .016, high, at=(0, y, .17), sides=6)
        p.box('#f6efdc', (.46, .025, high * .38), at=(0, y + .02, .17 + high * .55))
        p.box('#f6efdc', (.32, .025, high * .2), at=(0, y + .02, .17 + high * .86))
    p.sheet('#c4402c', [(0, .1, 1.12), (0, .32, 1.07), (0, .1, 1.01)])
    p.cone(trim, .012, .01, .36, at=(0, .42, .12), turn=(-1.15, 0, 0), sides=5)


def sea_king(p):
    # A sea serpent rising out of the water in three humps, its head reared up at the +y end.
    body, belly = '#5f9389', '#c9dcc0'
    for centre, radius, thick in ((-.62, .2, .085), (-.2, .26, .1)):
        p.tube(body, [(0, centre + radius * math.cos(a), radius * math.sin(a) - .05) for a in [math.pi - i * math.pi / 6 for i in range(7)]], thick)
    neck = [(0, .12, -.05), (0, .2, .25), (0, .24, .5), (0, .3, .68), (0, .4, .76)]
    p.tube(body, neck, .12)
    p.ball(body, .16, at=(0, .5, .8), size=(.9, 1.5, .75))
    p.ball(belly, .1, at=(0, .62, .73), size=(.8, 1.4, .45))
    for side in (-1, 1):
        p.ball('#fbf6e6', .035, at=(side * .1, .55, .88), detail=1)
        p.ball('#1b303a', .018, at=(side * .12, .57, .9), detail=1)
        p.sheet('#3f6b66', [(side * .06, .36, .86), (side * .2, .28, 1.02), (side * .08, .46, .9)])
    for i in range(4):
        p.sheet('#3f6b66', [(0, .08 + i * .07, .32 + i * .12), (0, .02 + i * .07, .47 + i * .12), (0, -.03 + i * .07, .3 + i * .12)])


PROPS = {
    'tree': tree, 'pine': pine, 'snowPine': lambda p: pine(p, snowy=True), 'palm': palm, 'house': house, 'rock': rock,
    'cactus': cactus, 'deadTree': dead_tree, 'cloud': cloud, 'barrel': barrel, 'jetty': jetty, 'flag': flag,
    'ship': ship, 'seaKing': sea_king,
}


def main():
    for collection in (bpy.data.objects, bpy.data.meshes, bpy.data.materials):
        for item in list(collection):
            collection.remove(item)
    scene = bpy.context.scene
    made = []
    for name, build in PROPS.items():
        prop = Prop(name)
        build(prop)
        made.append(prop.finish(scene))
    for thing in scene.objects:
        thing.select_set(thing in made)
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=True, export_yup=True, export_apply=True,
                              export_normals=True, export_texcoords=False, export_materials='NONE', export_vertex_color='ACTIVE')
    print('map props: saved', OUT, os.path.getsize(OUT), 'bytes,', ', '.join(PROPS))


main()
