import { series as curated } from './catalog.js'
import bundled from './youtube.json' with { type: 'json' }

const source = 'https://raw.githubusercontent.com/Xiradorn/b20-gdr-site/main/src/youtube.json'
const worlds = [
  ['dnd', 'D&D', /\b(?:d d|dnd|dungeons (?:and )?dragons)\b/],
  ['vampire', 'Vampire', /\b(?:vampire|vampiri (?:la masquerade|v5))\b/],
  ['dishonored', 'Dishonored', /\bdishonored\b/],
  ['cyberpunk', 'Cyberpunk', /\bcyberpunk(?: red| 2020| 2077)?\b/],
  ['werewolf', 'Werewolf', /\bwerewolf\b/],
  ['hunter', 'Hunter', /\bhunter (?:the reckoning|h5)\b/],
]

function words(title) {
  return title.normalize('NFD').toLowerCase().replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, ' ').trim()
}

// A renamed upload and a new episode of the same excluded show should both
// stay out of the gallery. The original YouTube title spells Monkey 'Moneky'.
export function includeVideo({ id, title }) {
  return id !== '5ObOwvuTau4' &&
    !/\b(?:retro ?gam(?:ing|es?)|rotta verso l assurdo|(?:monkey|moneky) island)\b/.test(words(title))
}

// Only these three fields travel from YouTube to the site. Reject a broken
// snapshot as a whole so it can never replace a good local archive.
export function validateVideos(items) {
  if (!Array.isArray(items)) throw Error('Archivio YouTube non valido')
  return items.map(({ id, title, date }) => {
    if (typeof id !== 'string' || !/^[\w-]{11}$/.test(id)) throw Error('ID YouTube non valido')
    if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
        !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date) {
      throw Error('Data YouTube non valida')
    }
    if (typeof title !== 'string' || !title.trim() || title.length > 300) throw Error('Titolo YouTube non valido')
    title = title.replace(/[\p{Cc}\p{Bidi_Control}]/gu, '').trim().replaceAll('<', '‹').replaceAll('>', '›')
    if (!title) throw Error('Titolo YouTube vuoto')
    return { id, title, date }
  })
}

function describeVideo({ id, title }, text) {
  const [world, game] = worlds.find(([, , pattern]) => pattern.test(text)) ?? []
  const gameplay = /\b(?:gameplay|(?:game|wwz|vtm) chill|bloodlines|cyberpunk 2077)\b/.test(text)
  const tabletop = world === 'dnd' || /\b(?:gdr|one shot|gioco di ruolo|sessione|cyberpunk red|vampire (?:the masquerade|v5)|werewolf (?:the apocalypse|w5)|hunter (?:the reckoning|h5))\b/.test(text)
  const type = /\b(?:film|cortometraggio)\b/.test(text) ? 'film' : gameplay ? 'gameplay' : tabletop ? 'gdr' : 'other'
  const tag = game || { film: 'Film', gameplay: 'Game & Chill', gdr: 'GDR', other: 'YouTube' }[type]
  // Only group new campaigns with an explicit episode marker.
  const prefix = title.match(/^(.+?)\s*[|·:–—-]\s*(?:sessione|episodio|parte|ep\.?)\s*#?\s*(?:\d+|[ivxl]+|zero|uno|due|tre|quattro|cinque|sei|sette|otto|nove|dieci)\b/i)?.[1].trim()
  const key = prefix && words(prefix) ? [type, world, words(prefix)].join('/') : id
  const story = {
    slug: 'yt-' + id, title: prefix || title, type, tag: tag + ' · B20', world, auto: true,
    intro: 'Dal canale YouTube di B20.', episodes: [],
  }
  return { key, story }
}

export function mergeSeries(catalog, updates) {
  const known = new Set(catalog.flatMap(story => story.episodes.map(ep => ep.id)))
  const videos = new Map()
  for (const video of validateVideos(updates)) {
    if (known.has(video.id)) continue
    if (includeVideo(video)) videos.set(video.id, video)
    else videos.delete(video.id)
  }
  if (!videos.size) return catalog

  const byDate = (a, b) => a.date.localeCompare(b.date)
  const titles = catalog.map(story => [' ' + words(story.title) + ' ', story])
  const wwz = catalog.find(story => story.slug === 'wwz')
  if (wwz) titles.push([' wwz ', wwz])
  const touched = new Map()
  const additional = new Map()
  for (const video of [...videos.values()].sort(byDate)) {
    const text = ' ' + words(video.title) + ' '
    const match = titles.find(([name]) => text.includes(name))?.[1]
    let target
    if (match) {
      if (!touched.has(match)) touched.set(match, { ...match, episodes: [...match.episodes] })
      target = touched.get(match)
    } else {
      const { key, story } = describeVideo(video, text)
      if (!additional.has(key)) additional.set(key, story)
      target = additional.get(key)
    }
    target.episodes.push({ ...video, duration: '', auto: true })
  }

  const latest = [...touched.values(), ...additional.values()]
  for (const story of latest) story.episodes.sort(byDate)
  latest.sort((a, b) => byDate(b.episodes.at(-1), a.episodes.at(-1)))
  return [...latest, ...catalog.filter(story => !touched.has(story))]
}

export const series = mergeSeries(curated, bundled)

// A previously built site (including file://) can discover new uploads. The
// bundle remains usable if GitHub is unreachable or returns an older snapshot.
export async function loadSeries(request = fetch, signal) {
  if (signal?.aborted) return series
  const controller = new AbortController()
  const cancel = () => controller.abort()
  signal?.addEventListener('abort',cancel,{once:true})
  const timeout = setTimeout(cancel,3500)
  try {
    const response = await request(source, {
      credentials: 'omit', referrerPolicy: 'no-referrer', signal: controller.signal,
    })
    if (!response.ok || Number(response.headers.get('content-length')) > 1_000_000) return series
    const text = await response.text()
    if (text.length > 1_000_000) return series
    const data = JSON.parse(text)
    if (!Array.isArray(data) || !data.length) return series
    const next = mergeSeries(curated, [...bundled, ...data])
    return JSON.stringify(next) === JSON.stringify(series) ? series : next
  } catch {
    return series
  } finally {
    clearTimeout(timeout)
    signal?.removeEventListener('abort',cancel)
  }
}
