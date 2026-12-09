// The 3D die (apps/web/assets/d20.glb, built by art/d20.py in Blender) must show the number the rules rolled: each
// number lies on the face apps/web/d20.ts says it does, reading upright toward that face's first corner, so turning the
// model by showing(n) puts n in front of the viewer the right way up.
import assert from 'node:assert/strict'
import { readFileSync, statSync } from 'node:fs'
import { test } from 'node:test'
import { corners, cross, dot, faces, middle, minus, numbers, rotate, scaleTo, showing } from '../apps/web/d20.ts'
import type { Vec } from '../apps/web/d20.ts'

const file = new URL('../apps/web/assets/d20.glb', import.meta.url)

type Gltf = {
  nodes: { mesh?: number, rotation?: number[], scale?: number[], translation?: number[], matrix?: number[] }[]
  meshes: { primitives: { attributes: Record<string, number>, indices: number }[] }[]
  accessors: { bufferView: number, byteOffset?: number, componentType: number, count: number, type: string }[]
  bufferViews: { byteOffset?: number, byteLength: number }[]
}

function load() {
  const bytes = readFileSync(file)
  assert.equal(bytes.toString('ascii', 0, 4), 'glTF')
  const jsonLength = bytes.readUInt32LE(12)
  const json = JSON.parse(bytes.toString('utf8', 20, 20 + jsonLength)) as Gltf
  const bin = bytes.subarray(20 + jsonLength + 8)
  const read = (index: number) => {
    const accessor = json.accessors[index]
    const view = json.bufferViews[accessor.bufferView]
    const start = (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0)
    const width = { SCALAR: 1, VEC2: 2, VEC3: 3 }[accessor.type]!
    const size = { 5126: 4, 5125: 4, 5123: 2, 5121: 1 }[accessor.componentType]!
    const get = (i: number) => accessor.componentType === 5126 ? bin.readFloatLE(start + i * size)
      : accessor.componentType === 5125 ? bin.readUInt32LE(start + i * size) : accessor.componentType === 5123 ? bin.readUInt16LE(start + i * size) : bin[start + i]
    return Array.from({ length: accessor.count }, (_, i) => Array.from({ length: width }, (_, k) => get(i * width + k)))
  }
  return { json, read }
}

// The texture's layout in art/d20.py: number n sits in cell n-1 of 4 columns and 5 rows, from the top left, v upwards.
function cellCentre(n: number): [number, number] {
  const [width, height] = [1 / 4, 1 / 5]
  const [col, row] = [(n - 1) % 4, Math.floor((n - 1) / 4)]
  const tall = height * .88
  return [(col + .5) * width, 1 - (row + 1) * height + (height - tall) / 2 + tall / 3]
}

test('模型是一個沒有額外位移旋轉的網格，檔案不大', () => {
  const { json } = load()
  const node = json.nodes.find(node => node.mesh !== undefined)!
  assert.deepEqual([node.rotation, node.scale, node.translation, node.matrix], [undefined, undefined, undefined, undefined])
  assert.equal(json.meshes.length, 1)
  assert.ok(statSync(file).size < 300_000)
})

test('二十個數字各在 d20.ts 說的那一面，朝那一面的第一個角正著讀', () => {
  const { json, read } = load()
  const primitive = json.meshes[0].primitives[0]
  const points = read(primitive.attributes.POSITION) as Vec[]
  // glTF counts v from the top; the script lays the texture out with v upwards.
  const uvs = read(primitive.attributes.TEXCOORD_0).map(([u, v]) => [u, 1 - v])
  const indices = read(primitive.indices).map(([i]) => i)
  const found = new Set<number>()
  for (let t = 0; t < indices.length; t += 3) {
    const [a, b, c] = [indices[t], indices[t + 1], indices[t + 2]]
    const [ta, tb, tc] = [uvs[a], uvs[b], uvs[c]]
    const centre = [(ta[0] + tb[0] + tc[0]) / 3, (ta[1] + tb[1] + tc[1]) / 3]
    const n = Array.from({ length: 20 }, (_, i) => i + 1).find(n => Math.hypot(centre[0] - cellCentre(n)[0], centre[1] - cellCentre(n)[1]) < .03)
    if (!n) continue
    const face = faces[numbers.indexOf(n)]
    const normal = scaleTo(middle(face), 1)
    const [pa, pb, pc] = [points[a], points[b], points[c]]
    const [e1, e2] = [minus(pb, pa), minus(pc, pa)]
    assert.ok(dot(scaleTo(cross(e1, e2), 1), normal) > .999, n + ' 在錯的面上')
    // Which way the texture's "up" runs over this triangle, in 3D.
    const [d1, d2] = [[tb[0] - ta[0], tb[1] - ta[1]], [tc[0] - ta[0], tc[1] - ta[1]]]
    const det = d1[0] * d2[1] - d2[0] * d1[1]
    const along = (x: Vec, y: Vec, p: number, q: number): Vec => scaleTo([(x[0] * p - y[0] * q) / det, (x[1] * p - y[1] * q) / det, (x[2] * p - y[2] * q) / det], 1)
    const up = along(e2, e1, d1[0], d2[0])
    const right = along(e1, e2, d2[1], d1[1])
    const corner = scaleTo(minus(corners[face[0]], middle(face)), 1)
    assert.ok(dot(up, corner) > .99, n + ' 的方向不對')
    assert.ok(dot(right, cross(corner, normal)) > .99, n + ' 左右顛倒')
    found.add(n)
  }
  assert.equal(found.size, 20)
})

test('showing(n) 把 n 那一面轉到正前方，第一個角朝上', () => {
  for (let n = 1; n <= 20; n++) {
    const face = faces[numbers.indexOf(n)]
    const q = showing(n)
    assert.ok(rotate(q, scaleTo(middle(face), 1))[2] > .999)
    const top = rotate(q, minus(corners[face[0]], middle(face)))
    assert.ok(top[1] > 0 && Math.abs(top[0]) < 1e-6)
  }
  const opposite = (i: number) => faces.findIndex(face => dot(scaleTo(middle(face), 1), scaleTo(middle(faces[i]), 1)) < -.99)
  for (let i = 0; i < 20; i++) assert.equal(numbers[i] + numbers[opposite(i)], 21)
})
