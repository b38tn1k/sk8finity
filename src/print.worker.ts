import Module from 'manifold-3d'
import wasm from 'manifold-3d/manifold.wasm?url'
import { makeKit, type PrintJob } from './kit'

self.onmessage = async ({ data }: { data: PrintJob }) => {
  try {
    const api = await Module({ locateFile: () => wasm })
    api.setup()
    const result = makeKit(api, data, (progress) => self.postMessage({ progress }))
    self.postMessage(result, { transfer: [result.data.buffer] })
  } catch (e) {
    self.postMessage({ error: e instanceof Error ? e.message : String(e) })
  }
}
