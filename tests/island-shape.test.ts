// The 3D island map (apps/web/island-shape.ts, drawn by map3d.ts) must keep every island walkable: places on dry land,
// paths that stay out of the sea, props out of the way, and every prop it asks for built by art/map_props.py.
import assert from 'node:assert/strict'
import { readFileSync, statSync } from 'node:fs'
import { test } from 'node:test'
import type { IslandId } from '../packages/shared/protocol.ts'
import { islands } from '../packages/world/sea.ts'
import { beach, islandShape, props } from '../apps/web/island-shape.ts'

const all = Object.keys(islands) as IslandId[]

test('每座島的每個地點都在陸地上，道路不下海', () => {
  for (const island of all) {
    const shape = islandShape(island)
    assert.equal(shape.places.length, islands[island].places.length, island)
    for (const place of shape.places) assert.ok(shape.height(place.x, place.z) >= beach, island + ' ' + place.id + ' 在水裡')
    for (const link of shape.links) assert.ok(link.line.every(([, y]) => y > 0), island + ' ' + link.from + '→' + link.to + ' 經過海裡')
  }
})

test('小物件長在陸地上，不擋地點；港口有棧橋', () => {
  for (const island of all) {
    const shape = islandShape(island)
    assert.ok(shape.scenery.length >= 8, island + ' 太空了')
    for (const thing of shape.scenery) {
      assert.ok(shape.height(thing.x, thing.z) > beach, island + ' 的' + thing.prop + '長在海裡')
      assert.ok(shape.places.every(place => Math.abs(place.x - thing.x) >= 1.25 || Math.abs(place.z - thing.z) >= .8), island + ' 的' + thing.prop + '擋住地點')
    }
    if (islands[island].port) assert.ok(shape.jetty, island + ' 沒有棧橋')
  }
})

test('同一座島每次長得一樣', () => {
  const [a, b] = [islandShape('wind'), islandShape('wind')]
  assert.deepEqual(a.scenery, b.scenery)
  assert.equal(a.height(1.3, -.7), b.height(1.3, -.7))
})

test('Blender 做的小物件都在模型檔裡，而且帶顏色', () => {
  const file = new URL('../apps/web/assets/map-props.glb', import.meta.url)
  const bytes = readFileSync(file)
  assert.equal(bytes.toString('ascii', 0, 4), 'glTF')
  const json = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12))) as {
    nodes: { name: string, mesh?: number }[], meshes: { primitives: { attributes: Record<string, number> }[] }[]
  }
  for (const prop of props) {
    const node = json.nodes.find(node => node.name === prop)
    assert.ok(node?.mesh !== undefined, prop + ' 不在模型檔裡')
    assert.ok(json.meshes[node.mesh!].primitives.every(primitive => primitive.attributes.COLOR_0 !== undefined), prop + ' 沒有顏色')
  }
  assert.ok(statSync(file).size < 200_000)
})
