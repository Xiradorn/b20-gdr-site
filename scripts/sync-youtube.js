import { readFile, rename, writeFile } from 'node:fs/promises'
import { setTimeout as wait } from 'node:timers/promises'
import { pathToFileURL } from 'node:url'
import { series as curated } from '../src/catalog.js'
import { includeVideo, validateVideos } from '../src/updates.js'

const channel = 'UCq9k55wotX360jYIPsFn0LQ'
const feed = 'https://www.youtube.com/feeds/videos.xml?channel_id=' + channel
const uploads = 'https://www.youtube.com/feeds/videos.xml?playlist_id=UU' + channel.slice(2)
const archive = new URL('../src/youtube.json', import.meta.url)
const entities = { amp: '&', lt: '<', gt: '>', apos: "'", quot: '"' }

// Only consume the plain text fields in YouTube's Atom format. Never resolve
// external entities, follow links or include the HTML in media:description.
function field(xml, name) {
  const parts = xml.split('<' + name + '>')
  const text = parts[1]?.split('</' + name + '>')
  if (parts.length !== 2 || text.length !== 2 || /<|&(?!(?:amp|lt|gt|apos|quot|#\d+|#x[\da-fA-F]+);)/.test(text[0])) {
    throw Error('Campo Atom non valido ' + name)
  }
  return text[0].trim().replace(/&([^;]+);/g, (_, entity) =>
    entities[entity] ?? String.fromCodePoint(Number(entity.slice(1).replace(/^x/, '0x'))))
}

export function parseFeed(xml) {
  if (!/<feed\b/.test(xml) || !/<\/feed>\s*$/.test(xml) || /<!DOCTYPE|<!ENTITY/.test(xml)) {
    throw Error('Feed YouTube incompleto o non valido')
  }
  const [header, ...entries] = xml.split('<entry>')
  // The feed header may omit UC. Every entry must carry the full channel ID.
  if (![channel, channel.slice(2)].includes(field(header, 'yt:channelId')) || !entries.length) {
    throw Error('Canale YouTube inatteso o vuoto')
  }
  const videos = entries.map(entry => {
    const parts = entry.split('</entry>')
    if (parts.length !== 2 || field(parts[0], 'yt:channelId') !== channel) throw Error('Voce YouTube non valida')
    const id = field(parts[0], 'yt:videoId')
    const title = field(parts[0], 'title')
    const published = field(parts[0], 'published')
    if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/.test(published) ||
        !Number.isFinite(Date.parse(published))) throw Error('Data Atom non valida')
    return { id, title, date: published.slice(0, 10) }
  })
  return validateVideos(videos)
}

export function updateArchive(previous, incoming, catalog = curated) {
  const known = new Set(catalog.flatMap(story => story.episodes.map(ep => ep.id)))
  const stored = new Map(validateVideos(previous).map(video => [video.id, video]))
  for (const video of validateVideos(incoming)) {
    if (!known.has(video.id)) stored.set(video.id, video)
  }
  // Retain videos even after they leave the feed or enter the curated catalog.
  return [...stored.values()].filter(includeVideo).sort((a, b) => a.date.localeCompare(b.date))
}

export async function fetchFeed(request = fetch) {
  // The uploads playlist has a separate Atom endpoint on YouTube. Both
  // sources must pass the same per-entry channel and metadata checks.
  const attempts = [feed, uploads, feed]
  for (const [attempt, url] of attempts.entries()) {
    try {
      const response = await request(url, { redirect: 'error', signal: AbortSignal.timeout(15000) })
      if (!response.ok) throw Error('YouTube HTTP ' + response.status)
      const xml = await response.text()
      if (xml.length > 2_000_000) throw Error('Feed YouTube troppo grande')
      return parseFeed(xml)
    } catch (error) {
      if (attempt === attempts.length - 1) throw error
      if (attempt > 0) await wait(5000)
    }
  }
}

async function sync() {
  const previous = JSON.parse(await readFile(archive, 'utf8'))
  const videos = await fetchFeed()
  const next = updateArchive(previous, videos)
  console.log(videos.length, 'video nel feed e', next.length, 'video nell’archivio automatico.')
  if (JSON.stringify(previous) === JSON.stringify(next)) {
    console.log('Archivio già aggiornato.')
    return
  }
  const temp = new URL('youtube.json.tmp', archive)
  await writeFile(temp, JSON.stringify(next, null, 2) + '\n')
  await rename(temp, archive)
  console.log('Archivio aggiornato.')
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await sync()
