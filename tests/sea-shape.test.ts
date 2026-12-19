import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import type { IslandId } from '../packages/shared/protocol.ts'
import { chartIslands } from '../packages/world/seachart.ts'
import { canals, cliff, footprint, islandAt, laneLines, reach, sample } from '../apps/web/sea-shape.ts'

const ids = Object.keys(chartIslands) as IslandId[]

test('海圖 3D：每座島都在海上、彼此不重疊，紅土大陸和顛倒山不會壓到島', () => {
  for (const id of ids) {
    const [x, z] = islandAt(id)
    for (const [dx, dz] of [[0, 0], [.8, 0], [-.8, 0], [0, .8], [0, -.8]])
      assert.ok(cliff(x + dx * footprint.x, z + dz * footprint.z) < 0, id + ' 被岩壁蓋住')
    for (const other of ids) if (other !== id) assert.ok(reach(id, ...islandAt(other)) > 1.9, id + ' 和 ' + other + ' 太近')
  }
  // The wall stands tall between the seas, and Reverse Mountain taller still.
  assert.ok(cliff(36.5, 30) > 4 && cliff(153, 30) > 4)
  assert.ok(cliff(36.5, 66.5) > 13)
})

test('海圖 3D：航線從島的海岸外出發、在另一座島的海岸外結束，只有進偉大航路那條爬過顛倒山', () => {
  for (const lane of laneLines()) {
    assert.ok(lane.line.length > 4, lane.id + ' 太短')
    const [first, last] = [lane.line[0], lane.line.at(-1)!]
    assert.ok(reach(lane.ends[0], ...first) < 1.6, lane.id + ' 的起點離島太遠')
    assert.ok(reach(lane.ends[1], ...last) < 1.6, lane.id + ' 的終點離島太遠')
    const highest = Math.max(...lane.line.map(([x, z]) => cliff(x, z)))
    if (lane.id === 'loguetown-twinCape') assert.ok(highest > 8, '進偉大航路的航線沒有爬上顛倒山')
    else assert.ok(highest < 0, lane.id + ' 撞上岩壁')
  }
})

test('海圖 3D：路徑取樣經過起點和終點，運河從四片海爬上顛倒山', () => {
  const points = sample('M0 0Q50 100 100 0', 5)
  assert.deepEqual(points[0], [0, 0])
  assert.deepEqual(points.at(-1), [100, 0])
  assert.ok(points.length > 20)
  for (const canal of canals.up) {
    const line = sample(canal).map(([x, y]) => cliff(x / 10, y / 10))
    assert.ok(line.at(-1)! > 7, '運河沒有爬到山頂附近')
  }
})

test('海圖 3D：Blender 道具裡有船和海王類', () => {
  const glb = readFileSync(new URL('../apps/web/assets/map-props.glb', import.meta.url))
  const json = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)).toString('utf8'))
  const names = json.meshes.map((mesh: { name: string }) => mesh.name)
  for (const name of ['ship', 'seaKing']) assert.ok(names.includes(name), '少了 ' + name)
})
