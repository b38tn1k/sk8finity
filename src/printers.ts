export const printers: Record<string, number[]> = {
  'Generic 220': [220, 220],
  'Bambu A1 mini': [180, 180],
  'Bambu A1 / P1S / X1C': [256, 256],
  'Bambu H2C (single nozzle)': [330, 320],
  'Prusa MK4S': [250, 210],
  'Prusa CORE One': [250, 220],
  'Prusa MINI+': [180, 180],
  'Prusa XL': [360, 360],
}
export const defaults = {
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
    const p = JSON.parse(localStorage.getItem(storageKey) ?? 'null')
    if (
      p &&
      valid(p) &&
      (p.printer === 'Custom' || Object.hasOwn(printers, p.printer)) &&
      [p.combineFloor, p.combineBase, p.threeMF].every((v) => typeof v === 'boolean')
    )
      return p as typeof defaults
  } catch {
    /* Storage may be disabled. */
  }
  return defaults
}
