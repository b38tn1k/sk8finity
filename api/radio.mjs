// @ts-check
import { list } from '@vercel/blob'
import { parseBuffer } from 'music-metadata'

// The distributed album is static. Only explicitly published bonus tracks belong here.
const sites = new Map([
  ['royal chant', { artist: 'Royal Chant', site: 'royalchant.bandcamp.com' }],
  ['drunk on a bike', { artist: 'drunk on a bike', site: 'doab.bandcamp.com' }],
  ['b38tn1k', { artist: 'B38TN1K', site: 'b38tn1k.bandcamp.com' }],
])
const ttl = { 'Cache-Control': 'public, max-age=60, s-maxage=600, stale-while-revalidate=3600' }
/** @param {import('@vercel/blob').ListBlobResultBlob} blob */
async function readTags(blob) {
  const response = await fetch(blob.url, {
    headers: { Range: 'bytes=0-1048575' },
    signal: AbortSignal.timeout(7000),
  })
  if (!response.ok || (response.status !== 206 && blob.size > 1048576))
    throw Error('Cannot read ID3 header')
  const meta = await parseBuffer(new Uint8Array(await response.arrayBuffer()), {
    mimeType: 'audio/mpeg',
    size: blob.size,
  })
  const tag = meta.common
  const project = sites.get(tag.artist?.trim().toLowerCase() ?? '')
  if (!project || !tag.title) return
  const { artist, site } = project
  const source = Object.values(meta.native)
    .flat()
    .find((f) => f.id === 'WOAS')?.value
  const bandcamp =
    typeof source === 'string' && source.startsWith('https://' + site + '/track/')
      ? source
      : 'https://' + site + '/'
  const picture = tag.picture?.[0]
  const cover =
    picture && /^image\/(jpeg|png|webp)$/i.test(picture.format) && picture.data.length <= 300000
      ? 'data:' + picture.format + ';base64,' + Buffer.from(picture.data).toString('base64')
      : ''
  return {
    artist,
    title: tag.title,
    album: tag.album || 'sk8finity FM',
    bandcamp,
    cover,
    audio: blob.url,
    seconds: Math.round(
      meta.format.duration || (meta.format.bitrate ? (blob.size * 8) / meta.format.bitrate : 0),
    ),
  }
}
export async function GET() {
  if (!process.env.BLOB_READ_WRITE_TOKEN) return Response.json([])
  const { blobs } = await list({ prefix: 'rotation/', limit: 100 })
  const extras = blobs.filter((b) => /\.mp3$/i.test(b.pathname))
  const songs = []
  let artSize = 0
  for (let i = 0; i < extras.length; i += 4) {
    const batch = await Promise.allSettled(extras.slice(i, i + 4).map(readTags))
    for (const result of batch) {
      if (result.status !== 'fulfilled' || !result.value) continue
      const song = result.value
      if (artSize + song.cover.length > 3000000) song.cover = ''
      artSize += song.cover.length
      songs.push(song)
    }
  }
  return Response.json(songs, { headers: ttl })
}
