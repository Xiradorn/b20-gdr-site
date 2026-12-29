import './common-room.css'

// The portraits are symbolic. The lines below come from B20's published
// adventure introductions, not from conversations with the people depicted.
const company = [
  {
    name: 'Xiradorn',
    role: 'Con BohemyCake cura la regia di Furto al Museo. La squadra del Grimaldello d’Opale ha poche ore per rubare la Pietra di Melmoscura.',
    line: 'La convocazione non porta una firma.',
    adventure: 'Furto al Museo',
    slug: 'furto',
  },
  {
    name: 'BohemyCake',
    role: 'Con Xiradorn firma la regia di Una notte a Grimvale. L’ultimo treno della sera si ferma in una stazione avvolta nella nebbia.',
    line: 'Ultima fermata della serata, signori.',
    adventure: 'Una notte a Grimvale',
    slug: 'grimvale',
  },
]

const icon = id => `<svg aria-hidden="true"><use href="#${id}"/></svg>`

function portrait({ name }, index) {
  return `
    <button class="inn-portrait" type="button" aria-pressed="${index === 0}" aria-controls="inn-profile">
      <span class="inn-frame-art" aria-hidden="true">
        <span class="inn-likeness ${name.toLowerCase()}"></span>
        <span class="inn-sparks"></span>
      </span>
      <span class="inn-seal">${icon('star')}</span>
      <span class="inn-name">${name}</span>
    </button>`
}

function profile({ name, role, line, adventure, slug }, index) {
  return `
    <div class="inn-bio" aria-hidden="${index !== 0}"${index === 0 ? '' : ' inert'}>
      <h3>${name} <span>Regia e montaggio</span></h3>
      <p>${role}</p>
      <blockquote>«${line}»<cite>Da ${adventure}</cite></blockquote>
      <div class="inn-stories">
        <button type="button" data-story="${slug}" aria-label="La giocata, ${adventure}" aria-haspopup="dialog">
          ${icon('play')} La giocata
        </button>
        <button type="button" data-story="origini" aria-label="Il film di B20, Le origini del male" aria-haspopup="dialog">
          ${icon('play')} Il film di B20
        </button>
      </div>
    </div>`
}

export function mountTavernRoom(motion, openStory) {
  const room = document.querySelector('#taverna')
  room.innerHTML = `
    <div class="inn-company">
      <div class="inn-intro">
        <div class="eyebrow"><i class="flourish"></i>Scegli un ritratto</div>
        <h2>La taverna <em>di B20.</em></h2>
      </div>
      <div class="inn-gallery" role="group" aria-label="La compagnia di B20">
        ${company.map(portrait).join('')}
      </div>
      <div id="inn-profile" aria-live="polite" aria-atomic="true">
        ${company.map(profile).join('')}
      </div>
    </div>
    <div class="inn-board">
      <h3>Bacheca delle <em>missioni</em></h3>
      <div>
        <a href="https://www.twitch.tv/b20gdr/schedule" target="_blank" rel="noopener noreferrer">
          ${icon('twitch')} Programma Twitch ${icon('arrow')}
        </a>
        <p>Di solito il sabato alle 20:45, ora italiana.</p>
        <a class="inn-calendar" href="https://api.twitch.tv/helix/schedule/icalendar?broadcaster_id=1414847788" target="_blank" rel="noopener noreferrer">Salva il calendario (.ics)</a>
      </div>
      <div>
        <a href="https://telegram.me/+_pBK8nBBIWlhOGRk" target="_blank" rel="noopener noreferrer">
          ${icon('telegram')} Entra su Telegram ${icon('arrow')}
        </a>
        <p>Cerca un posto per la prossima giocata e incontra la compagnia.</p>
      </div>
    </div>`

  const portraits = [...room.querySelectorAll('.inn-portrait')]
  const bios = room.querySelectorAll('.inn-bio')
  function choose(index) {
    portraits.forEach((portrait, i) => {
      portrait.setAttribute('aria-pressed', i === index)
      bios[i].inert = i !== index
      bios[i].setAttribute('aria-hidden', i !== index)
    })
  }
  portraits.forEach((portrait, index) => {
    portrait.addEventListener('click', () => choose(index))
    portrait.addEventListener('focus', () => {
      if (!portrait.matches(':focus-visible')) return
      // On very short screens, keep the name at the foot of the portrait visible.
      const { scrollPaddingTop, scrollPaddingBottom } = getComputedStyle(document.documentElement)
      if (portrait.offsetHeight > innerHeight - parseFloat(scrollPaddingTop) - parseFloat(scrollPaddingBottom)) {
        portrait.scrollIntoView({ block: 'end', behavior: 'instant' })
      }
    })
    portrait.addEventListener('keydown', event => {
      if (event.altKey || event.ctrlKey || event.metaKey) return
      const keys = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: portraits.length - 1 }
      if (!Object.hasOwn(keys, event.key)) return
      event.preventDefault()
      const next = (keys[event.key] + portraits.length) % portraits.length
      portraits[next].focus()
      choose(next)
    })
  })
  for (const button of room.querySelectorAll('[data-story]')) {
    button.addEventListener('click', () => {
      button.focus({preventScroll:true})
      openStory(button.dataset.story)
    })
  }

  // Keep the images out of the opening scene's loading budget.
  const preload = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return
    room.classList.add('inn-ready')
    preload.disconnect()
  }, { rootMargin: '640px 0px' })
  preload.observe(room)

  const observer = new IntersectionObserver(([entry]) => {
    room.classList.toggle('inn-visible', entry.isIntersecting && !motion.matches)
  })
  const gallery = room.querySelector('.inn-gallery')
  function watchGallery() {
    if (motion.matches) {
      observer.disconnect()
      room.classList.remove('inn-visible')
    } else observer.observe(gallery)
  }
  watchGallery()
  motion.addEventListener('change', watchGallery)
}
