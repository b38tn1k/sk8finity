import test from 'node:test'
import assert from 'node:assert/strict'
import { artists, asset, formatTime, fromAlbum, includeExtras, record, startVisit, step, tune } from '../src/radio'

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
test('a poster selects its artist and album without rearranging the queue or repeating unnecessarily', () => {
  for (const shuffle of [true, false]) {
    for (const song of record) {
      const station = tune(song.artist, shuffle, song)
      const next = fromAlbum(station, song)!
      const track = next.songs[next.index]
      assert.equal(track.artist, song.artist)
      assert.equal(track.album, song.album)
      assert.equal(next.songs, station.songs)
      assert.equal(next.artist, song.artist)
      assert.equal(next.shuffle, shuffle)
      const alternatives = station.songs.some((s) => s.album === song.album && s !== song)
      assert.equal(track === song, !alternatives)
    }
  }
})

test('a poster outside the artist filter can play a matching bonus track, even with a namesake album', () => {
  const song = record[0]
  const other = record.find((s) => s.artist !== song.artist)!
  const extra = { ...song, audio: 'bonus.mp3', title: 'Bonus' }
  const library = [...record, extra, { ...other, album: song.album, audio: 'other.mp3' }]
  const station = tune(other.artist, false, other, Math.random, library)
  const next = fromAlbum(station, song, library, () => 0.999)!
  assert.equal(next.songs[next.index], extra)
  assert.equal(next.artist, '')
  assert.equal(next.shuffle, false)
  assert.equal(station.artist, other.artist)
  assert.equal(fromAlbum(station, { ...song, album: 'Unknown' }, library), undefined)
})

test('each visit opens on a different track until the entire active catalogue has had a turn', () => {
  for (const artist of ['', ...artists]) {
    const eligible = record.filter((song) => !artist || song.artist === artist)
    let history: string[] = []
    for (let cycle = 0; cycle < 3; cycle++) {
      const openers = new Set()
      for (const _ of eligible) {
        const visit = startVisit(artist, history, () => 0)
        const { songs, index, shuffle } = visit.station
        assert.equal(index, 0)
        assert.equal(shuffle, true)
        assert.deepEqual(new Set(songs), new Set(eligible))
        assert.notEqual(songs[0].bandcamp, history.at(-1))
        openers.add(songs[0])
        history = visit.history
      }
      assert.deepEqual(openers, new Set(eligible))
    }
  }
})
test('new visits randomize the rest of the queue and tolerate obsolete preferences', () => {
  const first = startVisit('missing artist', ['old link'], () => 0).station
  const second = startVisit('', [], () => 0.99).station
  assert.equal(first.artist, '')
  assert.notEqual(first.songs[0], second.songs[0])
  assert.notDeepEqual(first.songs.slice(1), second.songs.slice(1))
  assert.deepEqual(tune('', false).songs, record)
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
