// The twenty-sided die's shape and numbering, shared by the flat dice (dice.tsx), the 3D dice (dice3d.ts) and the
// Blender script that builds the 3D model (art/d20.py), which lays its corners, faces and numbers out the same way.
export type Vec = [number, number, number]
export type Quat = [number, number, number, number]
/** How much of its canvas a die fills: its radius as a share of the canvas's width. */
export const dieFill = .45

const phi = (1 + Math.sqrt(5)) / 2
export const corners: Vec[] = [[-1, phi, 0], [1, phi, 0], [-1, -phi, 0], [1, -phi, 0], [0, -1, phi], [0, 1, phi], [0, -1, -phi], [0, 1, -phi], [phi, 0, -1], [phi, 0, 1], [-phi, 0, -1], [-phi, 0, 1]]
  .map(v => scaleTo(v as Vec, 1))
export const faces = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
  [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]]

export function scaleTo(v: Vec, length: number): Vec {
  const size = Math.hypot(...v)
  return [v[0] / size * length, v[1] / size * length, v[2] / size * length]
}
export const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
export const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const minus = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export const middle = (face: number[]): Vec => {
  const [a, b, c] = face.map(i => corners[i])
  return [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3]
}
/** Opposite faces add up to 21, as on a real die. */
export const numbers = (() => {
  const out: number[] = Array(20).fill(0)
  let next = 1
  for (let i = 0; i < 20; i++) {
    if (out[i]) continue
    const centre = middle(faces[i])
    const opposite = faces.findIndex(face => dot(scaleTo(middle(face), 1), scaleTo(centre, 1)) < -.99)
    ;[out[i], out[opposite]] = next % 2 ? [next, 21 - next] : [21 - next, next]
    next++
  }
  return out
})()

export const turn = (axis: Vec, angle: number): Quat => [Math.cos(angle / 2), ...scaleTo(axis, Math.sin(angle / 2)).map(n => n || 0) as Vec]
export const times = (a: Quat, b: Quat): Quat => [
  a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3], a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2],
  a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1], a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0]]
export const rotate = (q: Quat, v: Vec): Vec => {
  const [, x, y, z] = times(times(q, [0, ...v]), [q[0], -q[1], -q[2], -q[3]])
  return [x, y, z]
}

/** The orientation that shows `value` to the viewer, the right way up. */
export function showing(value: number): Quat {
  const face = faces[numbers.indexOf(value)]
  const centre = scaleTo(middle(face), 1)
  const axis = cross(centre, [0, 0, 1])
  const facing: Quat = Math.hypot(...axis) < 1e-6 ? centre[2] > 0 ? [1, 0, 0, 0] : [0, 1, 0, 0] : turn(axis, Math.acos(Math.max(-1, Math.min(1, centre[2]))))
  const top = rotate(facing, corners[face[0]])
  return times(turn([0, 0, 1], Math.PI / 2 - Math.atan2(top[1], top[0])), facing)
}
