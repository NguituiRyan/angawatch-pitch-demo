// The scroll story: one entry per chapter of the page. Each chapter says which 3D set it shows, where the
// camera sits and what the world does across the chapter (t = 0 when the chapter arrives, 1 when it leaves).
// Shots reuse the AngaWatch Stage framing, so the site and the pitch look like one film.
import type { SceneId, WorldState } from '../stage/world'
import { MACRO, DATA, TEAM, ASK } from '../stage/world'

export type V3 = [number, number, number]
export interface Shot { pos: V3; look: V3; fov: number }
export type Nums = Partial<Omit<WorldState, 'scene'>>
export interface Key { t: number; shot?: Shot; world?: Nums }
export interface Chapter {
  id: string
  scene: SceneId
  keys: Key[]
  /** camera path from the previous chapter (same scene only) */
  via?: V3[]
  /** show the night clock overlay */
  hud?: boolean
  /** a VHS-style rewind while arriving */
  rewind?: boolean
  /** view offset as fractions of the screen: [x, y] on phones and on wide screens. Positive y lifts the subject. */
  focusM?: [number, number]
  focusD?: [number, number]
  /** phones: how much of the 16:9 horizontal view to keep (1 = all of it, smaller = closer) */
  zoomM?: number
  /** phones: how far the camera may pull back when the view can't widen any more (1 = never) */
  dollyM?: number
  /** the 3D is replaced by the live demo's own state */
  live?: boolean
}

const add = (o: { x: number; y: number; z: number }, x: number, y: number, z: number): V3 => [o.x + x, o.y + y, o.z + z]
const M = (x: number, y: number, z: number) => add(MACRO, x, y, z)
const D = (x: number, y: number, z: number) => add(DATA, x, y, z)
const T = (x: number, y: number, z: number) => add(TEAM, x, y, z)
const A = (x: number, y: number, z: number) => add(ASK, x, y, z)

const NIGHT: Nums = {
  hour: 21.2, rh: 74, temp: 19, blight: 0, leaf: 0, cells: 0, vents: 0, fogOut: 0, fogAmt: 0.5, nodeRise: 0, explode: 0, ring: 0, arc: 0,
  soil: 36, drip: 0, auto: 0, fans: 0, mist: 0, beacons: 0, pulse: 1, flies: 1, map: 0, dots: 0, team: 0, donut: 0, rewind: 0, fade: 0, bloom: 1,
}

export const CHAPTERS: Chapter[] = [
  {
    id: 'hero', scene: 'farm', focusM: [0, 0.2], zoomM: 0.8, dollyM: 1.3,
    keys: [
      { t: 0, shot: { pos: [36, 24, 42], look: [0, 6, -8], fov: 36 }, world: NIGHT },
      { t: 1, shot: { pos: [31, 20, 36], look: [0, 5.5, -8], fov: 36 } },
    ],
  },
  {
    id: 'night', scene: 'farm', hud: true, focusM: [0, 0.16], zoomM: 0.8,
    via: [[18, 10, 26], [5, 2.6, 15.5], [0.3, 1.62, 10.0]],
    keys: [
      { t: 0, shot: { pos: [0.25, 1.52, 5.6], look: [-0.1, 1.25, -3], fov: 40 }, world: { hour: 21.75, rh: 77, temp: 18, pulse: 0, flies: 0.6, fogAmt: 0.75 } },
      { t: 1, shot: { pos: [0.2, 1.48, 4.1], look: [-0.1, 1.2, -3], fov: 40 }, world: { hour: 23.4, rh: 93, temp: 15.5, fogAmt: 1 } },
    ],
  },
  {
    id: 'blight', scene: 'macro', focusM: [0, 0.2], zoomM: 1, dollyM: 1.2,
    keys: [
      { t: 0, shot: { pos: M(0.52, 0.86, 1.32), look: M(0.12, 0, 0), fov: 34 }, world: { leaf: 0 } },
      { t: 0.85, shot: { pos: M(0.36, 0.64, 0.98), look: M(0.12, 0, 0), fov: 34 }, world: { leaf: 1 } },
      { t: 1 },
    ],
  },
  {
    id: 'loss', scene: 'farm', focusM: [0, 0.2], zoomM: 0.8,
    keys: [
      { t: 0, shot: { pos: [0.75, 1.95, 7.25], look: [-0.2, 0.95, -5], fov: 40 }, world: { hour: 35, rh: 64, temp: 25, blight: 1, leaf: 0, fogAmt: 0, pulse: 0, flies: 0, cells: 0 } },
      { t: 1, shot: { pos: [0.5, 1.75, 6.9], look: [-0.2, 0.9, -5], fov: 40 } },
    ],
  },
  {
    id: 'meet', scene: 'farm', rewind: true, focusM: [0, 0.22], focusD: [-0.06, 0], zoomM: 0.95,
    via: [[0.45, 1.72, 4.6], [0.1, 1.68, 2.8]],
    keys: [
      { t: 0, shot: { pos: [-0.6, 1.6, 1.7], look: [0, 1.49, 0.6], fov: 31 }, world: { hour: 21.75, rh: 78, temp: 18, blight: 0, fogAmt: 0.45, nodeRise: 0, explode: 0, flies: 0.5, bloom: 0.45 } },
      { t: 0.3, world: { nodeRise: 1 } },
      { t: 0.42, shot: { pos: [-0.55, 1.58, 1.85], look: [0, 1.49, 0.6], fov: 31 }, world: { explode: 0 } },
      { t: 0.85, shot: { pos: [0, 1.53, 2.15], look: [0, 1.45, 0.6], fov: 30 }, world: { explode: 1 } },
      { t: 1 },
    ],
  },
  {
    id: 'clock', scene: 'farm', hud: true, focusM: [0, 0.3], zoomM: 1,
    via: [[-0.1, 1.85, 3.0]],
    keys: [
      { t: 0, shot: { pos: [-0.25, 2.25, 3.7], look: [-1.05, 0.62, 0.1], fov: 40 }, world: { explode: 0, ring: 1, nodeRise: 1, hour: 19.67, rh: 86, temp: 17, cells: 0, fogAmt: 0.5, bloom: 0.8 } },
      { t: 1, shot: { pos: [-0.35, 2.15, 3.3], look: [-1.05, 0.62, 0.1], fov: 40 }, world: { hour: 29.67, cells: 10, rh: 96, temp: 14, fogAmt: 1 } },
    ],
  },
  {
    id: 'sms', scene: 'farm', focusM: [0, 0.3], zoomM: 0.75, dollyM: 1.2,
    via: [[2.2, 4.0, 3.2]],
    keys: [
      { t: 0, shot: { pos: [10, 9.5, 17], look: [3, 7.5, -6], fov: 40 }, world: { ring: 0, arc: 1, cells: 10, hour: 29.68, bloom: 1 } },
      { t: 1, shot: { pos: [9, 9, 15.4], look: [3, 7.5, -6], fov: 40 } },
    ],
  },
  {
    id: 'morning', scene: 'farm', hud: true, focusM: [0, 0.2], zoomM: 0.8,
    via: [[8.4, 6, 12.4]],
    keys: [
      { t: 0, shot: { pos: [6.1, 1.45, 9.2], look: [3.6, 1.45, 0.5], fov: 42 }, world: { arc: 0, cells: 10, hour: 29.75, rh: 96, temp: 14, fogAmt: 1, vents: 0, fogOut: 0 } },
      { t: 0.12, world: { vents: 0, fogOut: 0 } },
      { t: 0.7, world: { vents: 1, fogOut: 1, fogAmt: 0.2, rh: 74, temp: 16.5, hour: 30.3 } },
      { t: 1, shot: { pos: [5.6, 1.5, 8.4], look: [3.6, 1.45, 0.5], fov: 42 }, world: { hour: 30.6 } },
    ],
  },
  {
    id: 'soil', scene: 'farm', focusM: [0, 0.3], focusD: [0.1, 0], zoomM: 0.9,
    via: [[5.1, 1.45, 5.6]],
    keys: [
      { t: 0, shot: { pos: [2.55, 0.95, 4.9], look: [1.5, 0.25, 1.2], fov: 44 }, world: { hour: 34, rh: 60, temp: 24, cells: 0, fogAmt: 0, fogOut: 1, vents: 0.3, soil: 36, drip: 0 } },
      { t: 0.45, world: { soil: 21, drip: 0 } },
      { t: 0.56, world: { drip: 1 } },
      { t: 1, shot: { pos: [2.4, 0.95, 4.6], look: [1.5, 0.25, 1.2], fov: 44 }, world: { soil: 38 } },
    ],
  },
  {
    id: 'auto', scene: 'farm', focusM: [0, 0.18], zoomM: 0.9,
    keys: [
      { t: 0, shot: { pos: [0.35, 2.2, 3.6], look: [-1.3, 1.75, -7.5], fov: 50 }, world: { auto: 0, fans: 0, mist: 0, drip: 1, soil: 38 } },
      { t: 0.16, world: { auto: 1 } },
      { t: 0.3, world: { fans: 0, vents: 0.3 } },
      { t: 0.42, world: { fans: 1, vents: 1 } },
      { t: 0.55, world: { mist: 0 } },
      { t: 0.67, world: { mist: 1 } },
      { t: 1, shot: { pos: [0.3, 2.15, 3.2], look: [-1.3, 1.75, -7.5], fov: 50 } },
    ],
  },
  {
    id: 'demo', scene: 'farm', live: true, focusM: [0, 0.34], focusD: [0.17, 0], zoomM: 0.9,
    keys: [
      { t: 0, shot: { pos: [-0.2, 2.1, 4.4], look: [-0.7, 0.95, -1.2], fov: 46 }, world: { auto: 0, fans: 0, mist: 0, drip: 0, ring: 1, nodeRise: 1, vents: 0, fogOut: 0, bloom: 0.6 } },
      { t: 1 },
    ],
  },
  {
    id: 'pays', scene: 'farm', focusM: [0, 0.24], focusD: [-0.08, 0], zoomM: 0.8, dollyM: 1.3,
    via: [[2.6, 4.2, 4.2], [12, 15, 22]],
    keys: [
      { t: 0, shot: { pos: [34, 21, 36], look: [-6, 2, -12], fov: 38 }, world: { hour: 33.5, rh: 62, temp: 23, drip: 0, soil: 34, vents: 1, fogOut: 1, fogAmt: 0, beacons: 0, flies: 0, pulse: 0, cells: 0, auto: 0, fans: 0, mist: 0, ring: 0, bloom: 1 } },
      { t: 0.8, world: { beacons: 10 } },
      { t: 1, shot: { pos: [31, 19, 33], look: [-6, 2, -12], fov: 38 } },
    ],
  },
  {
    id: 'market', scene: 'data', focusM: [0.04, 0.27], focusD: [-0.1, 0], zoomM: 1, dollyM: 1.7,
    keys: [
      { t: 0, shot: { pos: D(-14, 200, 175), look: D(-22, 0, -6), fov: 38 }, world: { map: 0, dots: 0, team: 0, donut: 0, beacons: 0, fade: 0 } },
      { t: 0.35, shot: { pos: D(-6, 66, 74), look: D(-23, 0, -6), fov: 38 }, world: { map: 1 } },
      { t: 0.8, world: { dots: 1 } },
      { t: 1, shot: { pos: D(-6, 60, 67), look: D(-23, 0, -6), fov: 38 } },
    ],
  },
  {
    id: 'team', scene: 'data', focusM: [0, 0.27], zoomM: 1.08, dollyM: 1.8,
    via: [D(-60, 34, -30), T(6, 6, 30)],
    keys: [
      { t: 0, shot: { pos: T(0, 1.75, 9.2), look: T(0, 1.1, 0), fov: 34 }, world: { map: 0, dots: 1, team: 0 } },
      { t: 0.5, world: { team: 1 } },
      { t: 1, shot: { pos: T(0, 1.75, 8.7), look: T(0, 1.1, 0), fov: 34 } },
    ],
  },
  {
    id: 'ask', scene: 'data', focusM: [0, 0.27], focusD: [-0.14, 0], zoomM: 1, dollyM: 1.8,
    via: [T(10, 8, 20), A(-20, 10, 40)],
    keys: [
      { t: 0, shot: { pos: A(0.85, 5.8, 21.5), look: A(0.85, 5.8, 0), fov: 36 }, world: { team: 0, donut: 0 } },
      { t: 0.6, world: { donut: 1 } },
      { t: 1, shot: { pos: A(0.85, 5.8, 20.3), look: A(0.85, 5.8, 0), fov: 36 } },
    ],
  },
  {
    id: 'funds', scene: 'data', focusM: [0, 0.3], focusD: [-0.14, 0], zoomM: 1, dollyM: 1.8,
    keys: [
      { t: 0, shot: { pos: A(0.85, 5.8, 20.3), look: A(0.85, 5.8, 0), fov: 36 }, world: { donut: 1 } },
      { t: 1, shot: { pos: A(0.85, 5.8, 19.2), look: A(0.85, 5.8, 0), fov: 36 } },
    ],
  },
  {
    id: 'film', scene: 'data',
    keys: [{ t: 0, world: { fade: 1 } }, { t: 1 }],
  },
  {
    id: 'end', scene: 'farm', focusM: [0, 0.06], zoomM: 0.8, dollyM: 1.3,
    keys: [
      { t: 0, shot: { pos: [32, 22, 40], look: [0, 7.5, -8], fov: 36 }, world: { ...NIGHT, hour: 30.35, rh: 70, temp: 17, vents: 1, fogOut: 1, fogAmt: 0.3, nodeRise: 1, beacons: 10, pulse: 1, flies: 0.3, soil: 34 } },
      { t: 1, shot: { pos: [27, 18, 33], look: [0, 6.5, -8], fov: 36 } },
    ],
  },
]
