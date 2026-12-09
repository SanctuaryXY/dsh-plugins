/**
 * Port the original Claude Code mod's data into this DSH bundle.
 *
 * Input:  the original checkout (hooks/looks.ts, hooks/scenes/*.ts).
 * Output: scenes/<id>.svg and lib/looks.generated.js (metadata + DSH theme tokens).
 *
 * The original relied on Claude's design-system token graph (hooks/make-colors.js).
 * DSH exposes a smaller alias-token surface, so the anchors and role colors are
 * mapped onto the tokens DSH actually renders. The mapping is intentionally
 * explicit: each line below is a design decision, not a mechanical conversion.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const pkgRoot = path.dirname(here)
const sourceRoot = process.argv[2] ?? 'xiaoke-look-main'
const hooks = path.join(sourceRoot, 'hooks')
const sceneDir = path.join(hooks, 'scenes')
const outScenes = path.join(pkgRoot, 'scenes')
const outLib = path.join(pkgRoot, 'lib')

/* ------------------------------------------------------------------ SVG parse */

function readField(text, name, file) {
  const match = new RegExp(`^export const ${name} = (.*)$`, 'm').exec(text)
  if (match === null) throw new Error(`${name} missing in ${file}`)
  return match[1].trim()
}

function parseSceneFile(id) {
  const file = path.join(sceneDir, `${id}.ts`)
  const text = fs.readFileSync(file, 'utf8')
  const svg = JSON.parse(readField(text, 'SCENE', file))
  const paper = JSON.parse(readField(text, 'PAPER', file))
  const side = JSON.parse(readField(text, 'SIDE', file))
  const faceText = readField(text, 'FACE', file)
  const faceMatch = /\{\s*x:\s*([-\d.]+)\s*,\s*y:\s*([-\d.]+)\s*\}/.exec(faceText)
  if (faceMatch === null) throw new Error(`${id}: bad FACE ${faceText}`)
  const face = { x: Number(faceMatch[1]), y: Number(faceMatch[2]) }
  const aspect = Number(readField(text, 'ASPECT', file))

  if (!svg.startsWith('<svg')) throw new Error(`${id}: SCENE is not an <svg> document`)
  if (typeof paper !== 'string' || !/^#[0-9a-f]{6}$/i.test(paper)) throw new Error(`${id}: bad PAPER ${paper}`)
  if (side !== 'left' && side !== 'right') throw new Error(`${id}: bad SIDE ${side}`)
  if (typeof face?.x !== 'number' || typeof face?.y !== 'number') throw new Error(`${id}: bad FACE`)
  if (!Number.isFinite(aspect) || aspect <= 0) throw new Error(`${id}: bad ASPECT`)

  return { id, svg, paper, side, face, aspect }
}

/* ------------------------------------------------------------- looks.ts parse */

function parseSpecs() {
  const file = path.join(hooks, 'looks.ts')
  const text = fs.readFileSync(file, 'utf8')
  const marker = text.indexOf('const SPECS: Spec[] = [')
  const orderMarker = text.indexOf('// The order /xiaoke lists them in')
  if (marker < 0 || orderMarker < 0) throw new Error('looks.ts shape changed; cannot locate SPECS/ORDER')

  let block = text.slice(text.indexOf('[', marker), orderMarker)
  block = block.slice(0, block.lastIndexOf(']') + 1)
  // `scene: afternoon` names the imported module; the id is the scene file name.
  block = block.replace(/scene: ([A-Za-z_$][\w$]*),/g, "scene: '$1',")
  const specs = new Function(`return ${block}`)()

  const orderMatch = /const ORDER = \[([\s\S]*?)\]/.exec(text)
  if (orderMatch === null) throw new Error('looks.ts ORDER missing')
  const order = orderMatch[1].split(',').map(part => part.trim().replace(/^['"]|['"]$/g, '')).filter(Boolean)

  return { specs, order }
}

/* ------------------------------------------------------------- color helpers */

function parseHex(value, label) {
  const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(value)
  if (match === null) throw new Error(`expected a 6-digit hex for ${label}, got ${value}`)
  return [parseInt(match[1], 16), parseInt(match[2], 16), parseInt(match[3], 16)]
}

const hex = (rgb) => `#${rgb.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')}`

/** Mix `b` into `a` by `t` (0..1), used for borders, hover washes and muted labels. */
function mix(a, b, t) {
  const [ar, ag, ab] = parseHex(a, 'mix base')
  const [br, bg, bb] = parseHex(b, 'mix ink')
  return hex([ar + (br - ar) * t, ag + (bg - ag) * t, ab + (bb - ab) * t])
}

function alpha(color, a) {
  const [r, g, b] = parseHex(color, 'alpha')
  return `rgba(${r}, ${g}, ${b}, ${a})`
}

/**
 * Map one look's Claude anchors/roles onto the tokens DSH paints with.
 *
 * The documented alias tokens are the 14 that `Theme.listTokens` reports; a few
 * additional `--dsw-alias-*` variables verified in the shipped stylesheets are
 * included so borders and captions follow the paper instead of the built-in
 * palette. Unknown names are inert, so this degrades safely.
 */
function tokensFor(spec, paper) {
  const a = spec.anchors
  const ink = a['text-primary']
  const secondary = a['text-secondary']
  const muted = a['text-muted']
  const surface1 = a['surface-1']
  const surface2 = a['surface-2']
  const surface3 = a['surface-3'] ?? surface2
  const light = spec.mode === 'light'

  const tokens = {
    '--dsw-alias-bg-base': paper,
    '--dsw-alias-bg-layer-1': surface1,
    '--dsw-alias-bg-layer-2': surface2,
    '--dsw-alias-bg-overlay': surface3,
    '--dsw-alias-border-l1': mix(paper, ink, 0.1),
    '--dsw-alias-border-l2': mix(paper, ink, 0.18),
    '--dsw-alias-border-l3': mix(paper, ink, 0.07),
    '--dsw-alias-brand-primary': spec.roles.accent,
    '--dsw-alias-label-primary': ink,
    '--dsw-alias-label-secondary': secondary,
    '--dsw-alias-label-tertiary': mix(secondary, paper, 0.32),
    '--dsw-alias-label-caption': mix(muted, paper, 0.35),
    '--dsw-alias-state-error-primary': spec.roles.danger,
    '--dsw-alias-state-idle-primary': muted,
    '--dsw-alias-state-success-primary': spec.roles.success,
    '--dsw-alias-state-warn-primary': spec.roles.warning,
    '--dsw-alias-state-business-primary': spec.roles.accent,
    '--dsw-alias-interactive-bg-hover': mix(paper, ink, 0.06),
    '--dsw-alias-scrollbar-bg-l1': mix(paper, ink, 0.22),
    '--dsw-alias-bg-mask-1': alpha(ink, light ? 0.28 : 0.45),
    '--dsw-specific-sidebar-fill': surface1,
  }
  return tokens
}

/* --------------------------------------------------------------------- build */

const { specs, order } = parseSpecs()
const byId = new Map(specs.map(spec => [spec.id, spec]))
if (byId.size !== 13) throw new Error(`expected 13 looks, found ${byId.size}`)
for (const id of order) if (!byId.has(id)) throw new Error(`ORDER names an unknown look: ${id}`)

fs.mkdirSync(outScenes, { recursive: true })
fs.mkdirSync(outLib, { recursive: true })

const looks = {}
for (const id of order) {
  const spec = byId.get(id)
  const scene = parseSceneFile(id)
  fs.writeFileSync(path.join(outScenes, `${id}.svg`), scene.svg, 'utf8')
  looks[id] = {
    id,
    title: spec.title,
    aliases: spec.aliases,
    mode: spec.mode,
    alt: spec.alt,
    paper: scene.paper,
    side: scene.side,
    face: scene.face,
    aspect: scene.aspect,
    tokens: tokensFor(spec, scene.paper),
  }
  console.log(`${id.padEnd(10)} ${String(scene.svg.length).padStart(7)} chars  ${scene.side.padEnd(5)} face ${scene.face.x},${scene.face.y}  paper ${scene.paper}`)
}

const header = `// Generated by tools/port.mjs from the xiaoke-look original. Do not edit by hand.
// Source: the xiaoke-look original repository (hooks/looks.ts, hooks/scenes).
`
const body = `export const ORDER = ${JSON.stringify(order)}

export const LOOKS = ${JSON.stringify(looks, null, 2)}

export const DEFAULT_LOOK = 'afternoon'
export const AUTO = 'auto'
export const OFF = 'off'
export const DEFAULT_VEIL = 0.42
`
fs.writeFileSync(path.join(outLib, 'looks.generated.js'), `${header}\n${body}`, 'utf8')
console.log(`\nwrote ${Object.keys(looks).length} scenes and lib/looks.generated.js`)
