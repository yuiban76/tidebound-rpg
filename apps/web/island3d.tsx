// The 3D island under the place names (map3d.ts), and the player's choice to have it. The flat map stays underneath
// until the 3D one is ready, and takes over again if WebGL is missing or gives out.
import { useEffect, useRef, useSyncExternalStore } from 'react'
import type { RefObject } from 'react'
import type { IslandId } from '../../packages/shared/protocol.ts'
import { islandScene } from './map3d.ts'
import type { IslandScene, IslandView, Spots } from './map3d.ts'

const key = 'tide-map-3d'
const listeners = new Set<() => void>()
const wanted = () => { try { return localStorage.getItem(key) !== 'off' } catch { return true } }
export function setMap3d(on: boolean) {
  try { localStorage.setItem(key, on ? 'on' : 'off') } catch { /* The choice just lasts for this visit. */ }
  for (const listener of listeners) listener()
}
export const useMap3d = () => useSyncExternalStore(listener => { listeners.add(listener); return () => listeners.delete(listener) }, wanted)

export function Island3d({ island, view, grip, onSpots, onFail }: {
  island: IslandId, view: IslandView, grip: RefObject<HTMLElement | null>, onSpots: (spots: Spots) => void, onFail: () => void,
}) {
  const host = useRef<HTMLDivElement>(null)
  const scene = useRef<IslandScene | undefined>(undefined)
  const latest = useRef({ view, onSpots, onFail })
  latest.current = { view, onSpots, onFail }
  useEffect(() => {
    let alive = true
    const fail = () => { if (alive) latest.current.onFail() }
    islandScene(host.current!, grip.current!, island, spots => { if (alive) latest.current.onSpots(spots) }, fail).then(made => {
      if (!alive) return made?.dispose()
      if (!made) return fail()
      scene.current = made
      made.show(latest.current.view)
    }, fail)
    return () => {
      alive = false
      scene.current?.dispose()
      scene.current = undefined
    }
  }, [island])
  useEffect(() => { scene.current?.show(view) }, [view.current, view.moving, view.hillClosed])
  return <div ref={host} className="map-3d" aria-hidden="true"/>
}
