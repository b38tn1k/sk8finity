import tracks from './soundtrack.json'

export type Song = (typeof tracks)[number]
export const record = tracks
export const albumPage = 'https://github.com/b38tn1k/sk8finity/releases/tag/sk8finity-fm-vol-1-expanded'
export const albumDownload = albumPage.replace('/tag/', '/download/') + '/sk8finity-FM-Vol-1.zip'
const storage = 'https://wxfcf0h1vtvych0t.public.blob.vercel-storage.com/'
export const asset = (file: string) =>
  file.startsWith(storage + 'rotation/') || file.startsWith('data:image/')
    ? file
    : storage + 'vol-1/' + encodeURIComponent(file)
export const artists = [...new Set(record.map((t) => t.artist))]
export const formatTime = (seconds: number) =>
  Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0')

export type Station = { artist: string; shuffle: boolean; songs: Song[]; index: number }

function mix(songs: Song[], random: () => number) {
  for (let i = songs.length - 1; i > 0; --i) {
    const j = Math.floor(random() * (i + 1))
    ;[songs[i], songs[j]] = [songs[j], songs[i]]
  }
  return songs
}
export function tune(
  artist = '',
  shuffle = true,
  keep?: Song,
  random = Math.random,
  library = record,
): Station {
  const list = library.filter((t) => !artist || t.artist === artist)
  const current = keep && list.includes(keep) ? keep : undefined
  if (shuffle) {
    if (current) list.splice(list.indexOf(current), 1)
    mix(list, random)
    if (current) list.unshift(current)
  }
  return { artist, shuffle, songs: list, index: current ? list.indexOf(current) : 0 }
}

// Use the release links as stable IDs even when a new edition changes the MP3 filenames.
export function startVisit(artist: string, history: string[], random = Math.random) {
  const filter = artists.includes(artist) ? artist : ''
  const pool = record.filter((t) => !filter || t.artist === filter)
  const unused = pool.filter((t) => !history.includes(t.bandcamp))
  const choices = unused.length ? unused : pool.filter((t) => t.bandcamp !== history.at(-1))
  const first = choices[Math.floor(random() * choices.length)] ?? pool[0]
  return {
    station: tune(filter, true, first, random),
    history: [...(unused.length ? history : []), first.bandcamp],
  }
}

export function step(s: Station, delta: -1 | 1, random = Math.random) {
  const n = s.songs.length
  const index = (s.index + n + delta) % n
  if (delta === 1 && index === 0 && s.shuffle && n > 1) {
    const songs = mix(s.songs.slice(), random)
    if (songs[0] === s.songs[s.index]) [songs[0], songs[1]] = [songs[1], songs[0]]
    return { ...s, songs, index }
  }
  return { ...s, index }
}

export function includeExtras(input: unknown) {
  if (!Array.isArray(input)) return record
  const unique = new Set(record.map((s) => s.artist + '|' + s.title))
  const extras: Song[] = []
  for (const t of input) {
    if (
      !t ||
      !artists.includes(t.artist) ||
      !t.title ||
      typeof t.title !== 'string' ||
      typeof t.album !== 'string' ||
      typeof t.audio !== 'string' ||
      !t.audio.startsWith(storage + 'rotation/') ||
      !Number.isFinite(t.seconds) ||
      typeof t.bandcamp !== 'string' ||
      !/^https:\/\/(?:royalchant|b38tn1k|doab)\.bandcamp\.com\//.test(t.bandcamp)
    )
      continue
    const key = t.artist + '|' + t.title
    if (unique.has(key)) continue
    unique.add(key)
    const cover =
      record.find((s) => s.album === t.album && s.artist === t.artist)?.cover ||
      (typeof t.cover === 'string' && /^data:image\/(png|jpeg|webp);base64,/i.test(t.cover)
        ? t.cover
        : '')
    extras.push({ ...t, cover })
  }
  return extras.length ? record.concat(extras) : record
}
