import { strToU8, zipSync } from 'fflate'
import type { Placement } from './print-beds'

// Recover indexed triangles from the same binary STL used for the kit.
function mesh(bytes: Uint8Array) {
  const data = new DataView(bytes.buffer, bytes.byteOffset, bytes.length)
  const ids = new Map<string, number>(),
    vertices: string[] = [],
    triangles: string[] = []
  function vertex(offset: number) {
    const [x, y, z] = [0, 4, 8].map((i) => data.getFloat32(offset + i, true))
    const key = [x, y, z].join(',')
    if (!ids.has(key)) {
      ids.set(key, ids.size)
      vertices.push(`<vertex x="${x}" y="${y}" z="${z}"/>`)
    }
    return ids.get(key)!
  }
  for (let pos = 96; pos < bytes.length; pos += 50) {
    triangles.push(`<triangle v1="${vertex(pos)}" v2="${vertex(pos + 12)}" v3="${vertex(pos + 24)}"/>`)
  }
  return (
    '<mesh><vertices>' +
    vertices.join('') +
    '</vertices><triangles>' +
    triangles.join('') +
    '</triangles></mesh>'
  )
}
export function threeMF(items: Placement[], models: Uint8Array[], margin: number, names: string[] = []) {
  const objects = [...new Set(items.map((p) => p.index))].map((i) => {
    const name = names[i] ? ` name="${names[i].replace(/[^\w .-]/g, '')}"` : ''
    return `<object id="${i + 1}" type="model"${name}>${mesh(models[i])}</object>`
  })
  const build = items.map(({ index, x, y, w, rotate }) => {
    const basis = rotate ? '0 1 0 -1 0 0' : '1 0 0 0 1 0'
    return `<item objectid="${index + 1}" transform="${basis} 0 0 1 ${margin + x + (rotate ? w : 0)} ${margin + y} 0"/>`
  })
  return zipSync({
    '[Content_Types].xml': strToU8(
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>',
    ),
    '_rels/.rels': strToU8(
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rel1" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel" Target="/3D/3dmodel.model"/></Relationships>',
    ),
    '3D/3dmodel.model': strToU8(
      `<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><resources>${objects.join('')}</resources><build>${build.join('')}</build></model>`,
    ),
  })
}
