import test from 'node:test'
import assert from 'node:assert/strict'
import { artists, asset, formatTime, includeExtras, record, step, tune } from '../src/radio'

test('each album track has a distinct stream, a cover, and a direct Bandcamp link for that artist', () => {
  assert.deepEqual([...artists].sort(), ['B38TN1K', 'Royal Chant', 'drunk on a bike'])
  assert.equal(new Set(record.map((t) => t.audio)).size, record.length)
  for (const t of record) {
    const host = { B38TN1K: 'b38tn1k', 'Royal Chant': 'royalchant', 'drunk on a bike': 'doab' }[t.artist]
    const page = new URL(t.bandcamp)
    assert.equal(page.origin, 'https://' + host + '.bandcamp.com')
    assert.match(page.pathname, /^\/track\/.+/)
    assert.match(asset(t.audio), /^https:\/\/.+\.public\.blob\.vercel-storage\.com\/vol-1\/.+\.mp3$/)
    assert.match(t.cover, /\.jpg$/)
    assert.ok(t.album && t.title && t.seconds > 0)
  }
  assert.equal(formatTime(3.14), '0:03')
  assert.equal(formatTime(119.99), '1:59')
})
test('a shuffled cycle visits each song once, including across an artist filter', () => {
  for (const artist of ['', ...artists]) {
    const tracks = record.filter((t) => !artist || t.artist === artist)
    let station = tune(artist, true, undefined, () => 0.1)
    for (let pass = 0; pass < 3; pass++) {
      const heard = new Set()
      for (let i = 0; i < tracks.length; i++) {
        const current = station.songs[station.index]
        heard.add(current)
        station = step(station, 1, () => 0.99)
        assert.notEqual(station.songs[station.index], current)
      }
      assert.deepEqual(heard, new Set(tracks))
    }
  }
})
test('switching shuffle preserves the playing song and previous wraps in album order', () => {
  const first = tune('', false)
  const last = step(first, -1)
  assert.equal(last.songs[last.index], record.at(-1))
  assert.deepEqual(step(last, 1), first)
  const random = tune('', true, record[3])
  assert.equal(random.songs[0], record[3])
  assert.equal(tune('', false, random.songs[0]).index, 3)
})
test('rotation adds only valid songs, does not duplicate the album or accept unrelated external links', () => {
  const extra = {
    ...record[0],
    audio: asset('bonus.mp3').replace('/vol-1/', '/rotation/'),
    title: 'Bonus',
  }
  assert.deepEqual(
    includeExtras([
      {},
      null,
      extra,
      extra,
      { ...extra, title: 'Injected', bandcamp: 'https://example.com' },
      { ...extra, title: record[0].title },
    ]),
    [...record, extra],
  )
  assert.equal(includeExtras(undefined), record)
  assert.equal(asset(extra.audio), extra.audio)
})
