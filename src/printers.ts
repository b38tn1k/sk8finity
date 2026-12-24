export const printers: Record<string, number[]> = {
  'Generic 220': [220, 220],
  'Bambu A1 mini': [180, 180],
  'Bambu A1 / P1S / X1C': [256, 256],
  'Bambu H series': [330, 320],
  'Prusa MK4S': [250, 210],
  'Prusa CORE One': [250, 220],
  'Prusa MINI+': [180, 180],
  'Prusa XL': [360, 360],
}
export const fits = { Snug: 0.15, Standard: 0.25, Loose: 0.4 }
export const clearances = [0.15, 0.2, 0.25, 0.3, 0.35, 0.4, 0.45]
export const defaults = {
  clearance: fits.Standard,
  optimizeSeams: true,
  printer: 'Generic 220',
  width: 220,
  height: 220,
  margin: 2,
  limit: 10,
  combineFloor: true,
  combineBase: true,
  threeMF: false,
}
export const storageKey = 'sk8finity.print.v1'
export function valid(p: typeof defaults) {
  return (
    clearances.includes(p.clearance) &&
    [p.width, p.height, p.margin, p.limit].every(Number.isInteger) &&
    p.width <= 2000 &&
    p.height <= 2000 &&
    p.margin >= 0 &&
    Math.min(p.width, p.height) - 2 * p.margin >= 42 &&
    p.limit >= 1 &&
    p.limit <= 10
  )
}
export function preferences() {
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey) ?? 'null')
    const p = { ...defaults }
    for (const key of Object.keys(defaults)) {
      if (stored && Object.hasOwn(stored, key)) Object.assign(p, { [key]: stored[key] })
    }
    if (p.printer === 'Bambu H2C (single nozzle)') p.printer = 'Bambu H series'
    if (
      typeof p.printer === 'string' &&
      valid(p) &&
      (p.printer === 'Custom' || Object.hasOwn(printers, p.printer)) &&
      [p.combineFloor, p.combineBase, p.threeMF, p.optimizeSeams].every((v) => typeof v === 'boolean')
    )
      return p
  } catch {
    /* Storage may be disabled. */
  }
  return defaults
}
