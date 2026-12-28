import assert from 'node:assert/strict'
import test from 'node:test'
import { fetchFeed, parseFeed, updateArchive } from '../scripts/sync-youtube.js'
import { loadSeries, mergeSeries, series } from '../src/updates.js'
import bundled from '../src/youtube.json' with { type: 'json' }

const xml = [
  '<feed><yt:channelId>q9k55wotX360jYIPsFn0LQ</yt:channelId>',
  '<entry><yt:channelId>UCq9k55wotX360jYIPsFn0LQ</yt:channelId><yt:videoId>yT_01-23456</yt:videoId>',
  '<title>💎 Furto al Museo | L&apos;oro &#38; l&#x2019;argento - D&amp;D</title>',
  '<published>2027-01-03T20:04:59+00:00</published>',
  '<media:group><media:description>Testo &lt;tag&gt;</media:description></media:group></entry></feed>',
].join('')
const recent = { id: 'yT_01-23456', title: "💎 Furto al Museo | L'oro & l’argento - D&D", date: '2027-01-03' }
const old = { id: 'yT_01-23457', title: 'Speciale', date: '2026-01-05' }
const curated = [{
  slug: 'furto', title: 'Furto al Museo', type: 'gdr',
  episodes: [{ ...old, title: 'Capitolo primo', duration: '3:04:05' }],
}]

test('il feed espone solo ID, titolo decodificato e data di pubblicazione', () => {
  assert.deepEqual(parseFeed(xml), [recent])
  assert.deepEqual(parseFeed(xml.replace('>q9k55', '>UCq9k55')), [recent])
})

test('se il feed del canale fallisce controlla la playlist dei caricamenti di B20', async () => {
  const requests = []
  const videos = await fetchFeed(async url => {
    requests.push(url)
    if (requests.length === 1) return new Response('', { status: 503 })
    return new Response(xml.replace('>q9k55', '>UCq9k55'))
  })
  assert.deepEqual(videos, [recent])
  assert.deepEqual(requests, [
    'https://www.youtube.com/feeds/videos.xml?channel_id=UCq9k55wotX360jYIPsFn0LQ',
    'https://www.youtube.com/feeds/videos.xml?playlist_id=UUq9k55wotX360jYIPsFn0LQ',
  ])
})

test('respinge feed vuoti, tronchi, di altri canali e metadati malformati', () => {
  for (const invalid of [
    '<html></html>', xml.replace(/<entry>.*<\/entry>/, ''), xml.slice(0, -8),
    xml.replace('UCq9k55', 'UCother'), xml.replace('>q9k55', '>other'),
    xml.replace(recent.id, '../../badID'), xml.replace('2027-01-03', '2027-02-31'),
    xml.replace('&amp;', '&unknown;'), xml.replace('</title>', ''), '<!DOCTYPE feed>' + xml,
  ]) assert.throws(() => parseFeed(invalid))
})

test('conserva il passato e aggiorna per ID solo i video automatici', () => {
  assert.deepEqual(updateArchive([], [old], curated), [])
  const archive = updateArchive([old], [recent, recent, { ...old, title: 'Live' }], curated)
  assert.deepEqual(archive, [old, recent])
  assert.deepEqual(updateArchive(archive, [recent], curated), archive)
  const renamed = { ...recent, title: 'Titolo corretto' }
  assert.deepEqual(updateArchive(archive, [renamed], curated), [old, renamed])
  assert.throws(() => updateArchive([{ ...old, id: '' }], [recent], curated))
})

test('aggiunge episodi alle serie note senza alterare le schede curate', () => {
  const original = structuredClone(curated)
  assert.equal(mergeSeries(curated, [old]), curated)
  const merged = mergeSeries(curated, [recent, old, recent])
  assert.deepEqual(curated, original)
  assert.equal(merged.length, 1)
  assert.equal(merged[0].slug, 'furto')
  assert.deepEqual(merged[0].episodes, [curated[0].episodes[0], { ...recent, auto: true, duration: '' }])
})

test('esclude il retrogaming sia dal file sia dalla galleria e conserva gli altri gameplay', () => {
  const gameplay = { ...recent, title: 'Vampire Bloodlines 2 | Gameplay' }
  const retro = [
    { ...old, id: '5ObOwvuTau4', title: 'Nuovo titolo' },
    ...['Retrogaming', 'retro   gaming', 'RETRO-GAMING', 'Retro – Gaming',
      'Rotta verso l’Assurdo! - PARTE 2', 'The Curse of Moneky Island', 'Monkey Island'].map((title, i) =>
      ({ ...old, id: 'retro00000' + i, title })),
  ]
  assert.deepEqual(updateArchive([], [...retro, gameplay], []), [gameplay])
  assert.deepEqual(updateArchive(retro, [gameplay], []), [gameplay])
  const merged = mergeSeries([], [...retro, gameplay])
  assert.equal(merged.length, 1)
  assert.equal(merged[0].type, 'gameplay')
  assert.equal(merged[0].episodes[0].id, gameplay.id)
})

test('riconosce una campagna nuova, ordina le sessioni e mantiene visibili anche i video sconosciuti', () => {
  const stories = mergeSeries([], [
    { ...recent, title: '🌲 Il bosco | Sessione DUE - Vampire V5' },
    { ...old, title: '🌲 Il bosco | Sessione UNO - Vampire V5' },
    { ...old, id: 'yT_01-23458', title: 'Annuncio <script>', type: 'film', slug: 'film' },
  ])
  assert.equal(stories.length, 2)
  const [campaign, other] = stories
  assert.equal(campaign.type, 'gdr')
  assert.equal(campaign.world, 'vampire')
  assert.equal(campaign.slug, 'yt-' + old.id)
  assert.deepEqual(campaign.episodes.map(video => video.id), [old.id, recent.id])
  assert.equal(other.type, 'other')
  assert.equal(other.world, undefined)
  assert.equal(other.title, 'Annuncio ‹script›')
})

test('mantiene la stessa raccolta offline, su errori o con archivio già aggiornato', async () => {
  const unchanged = [
    async () => { throw Error('Offline') },
    async () => new Response('', { status: 503 }),
    async () => new Response('non JSON'),
    async () => Response.json([{ ...recent, id: '!' }]),
    async () => Response.json([]),
    async () => Response.json(bundled),
  ]
  for (const request of unchanged) assert.equal(await loadSeries(request), series)
})

test('un sito già compilato importa il nuovo video una sola volta e conserva quelli locali', async () => {
  const ids = stories => stories.flatMap(story => story.episodes.map(video => video.id))
  const before = ids(series)
  let suffix = 0
  let id
  do { id = 'test' + String(suffix++).padStart(7, '0') } while (before.includes(id))
  const fresh = { ...recent, id }
  const loaded = await loadSeries(async (url, options) => {
    assert.equal(url, 'https://raw.githubusercontent.com/Xiradorn/b20-gdr-site/main/src/youtube.json')
    assert.equal(options.credentials, 'omit')
    return Response.json([fresh, fresh])
  })
  assert.notEqual(loaded, series)
  assert.deepEqual(ids(loaded).sort(), [...before, id].sort())
  assert.deepEqual(ids(series), before)
})
