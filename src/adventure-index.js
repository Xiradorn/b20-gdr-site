import './adventure-index.css'
import { coverArt } from './gallery.js'

const numerals = ['I','II','III','IV','V','VI','VII','VIII','IX']

// Keep DOM focus on the combobox. Browsing the index shouldn't load a new
// portrait or change the party until the visitor confirms an adventure.
export function mountAdventureIndex(trigger,adventures,onChange) {
  const list = document.getElementById(trigger.getAttribute('aria-controls'))
  const panel = list.parentElement
  const current = trigger.querySelector('.cast-adventure')
  const masthead = document.querySelector('.masthead')
  let selected, active, typed = '', lastKey = 0

  const options = adventures.map(({story,part,title},i) => {
    const row = document.createElement('div')
    row.setAttribute('role','option')
    row.id = 'adventure-'+i
    if (part) row.dataset.part = part
    row.innerHTML = coverArt(story) + '<span class="adventure-number" aria-hidden="true">'+numerals[i]+'</span>'
    const name = document.createElement('span')
    name.textContent = title
    row.append(name)
    row.addEventListener('pointermove',event => {
      if (event.pointerType==='mouse' && active!==i) highlight(i,false)
    })
    row.addEventListener('click',() => {
      choose(i)
      trigger.focus({preventScroll:true})
    })
    list.append(row)
    return row
  })

  function choose(i) {
    close()
    if (selected===i) return
    selected = i
    const {title} = adventures[i]
    trigger.dataset.index = i
    current.textContent = title
    options.forEach((row,n) => row.setAttribute('aria-selected',String(n===i)))
    onChange(i,title)
  }

  function highlight(i,reveal = true) {
    options[active]?.classList.remove('pointed')
    active = (i+options.length)%options.length
    const row = options[active]
    row.classList.add('pointed')
    trigger.setAttribute('aria-activedescendant',row.id)
    if (!reveal) return
    // Scroll the list alone. scrollIntoView would also move the hero.
    const top = row.offsetTop, end = top+row.offsetHeight-list.clientHeight
    list.scrollTop = Math.max(end,Math.min(list.scrollTop,top))
  }

  // The hero clips its animated artwork. Its list lives outside that clipping
  // region, aligned to the trigger even when the phone is rotated.
  function place() {
    const box = trigger.getBoundingClientRect()
    const edge = 10
    const header = masthead.getBoundingClientRect().bottom
    const above = box.top-header-2*edge
    const below = innerHeight-box.bottom-2*edge
    if (box.bottom<=header || box.top>=innerHeight) return close()
    const up = below<list.scrollHeight+24 && above>below
    const space = innerWidth-panel.offsetWidth
    panel.style.left = (space<64 ? space/2 : Math.max(edge,Math.min(box.right-panel.offsetWidth,space-edge)))+'px'
    panel.style.top = up ? 'auto' : box.bottom+edge+'px'
    panel.style.bottom = up ? innerHeight-box.top+edge+'px' : 'auto'
    panel.style.maxHeight = Math.max(0,up ? above : below)+'px'
    panel.classList.toggle('above',up)
  }

  function outside(event) {
    if (!panel.contains(event.target) && !trigger.contains(event.target)) close()
  }

  function open() {
    trigger.focus({preventScroll:true})
    trigger.setAttribute('aria-expanded','true')
    panel.hidden = false
    place()
    if (panel.hidden) return
    highlight(selected)
    document.addEventListener('pointerdown',outside,true)
    document.addEventListener('focusin',outside)
    window.addEventListener('resize',place)
    window.addEventListener('scroll',place,{passive:true})
  }

  function close() {
    if (panel.hidden) return
    panel.hidden = true
    typed = ''
    trigger.setAttribute('aria-expanded','false')
    trigger.removeAttribute('aria-activedescendant')
    document.removeEventListener('pointerdown',outside,true)
    document.removeEventListener('focusin',outside)
    window.removeEventListener('resize',place)
    window.removeEventListener('scroll',place)
  }

  list.addEventListener('mousedown',event => event.preventDefault())
  trigger.addEventListener('click',() => panel.hidden ? open() : close())
  trigger.addEventListener('keydown',event => {
    const key = event.key
    if (event.ctrlKey || event.metaKey || event.isComposing) return
    if (key==='Tab') return close()
    if (key==='Escape') {
      if (!panel.hidden) event.preventDefault()
      return close()
    }
    if (key==='Enter' || key===' ') {
      event.preventDefault()
      if (!event.repeat) panel.hidden ? open() : choose(active)
      return
    }
    const arrow = key==='ArrowDown' || key==='ArrowUp'
    const letter = key.length===1 && /\p{L}/u.test(key)
    if (!arrow && !letter && key!=='Home' && key!=='End') return
    event.preventDefault()
    if (panel.hidden) {
      open()
      if (arrow || panel.hidden) return
    }
    if (letter) {
      typed = (event.timeStamp-lastKey<700 ? typed : '')+key.toLowerCase()
      lastKey = event.timeStamp
      const index = adventures.findIndex(item => item.title.toLowerCase().startsWith(typed))
      if (index!==-1) highlight(index)
    } else if (arrow) highlight(active+(key==='ArrowDown' ? 1 : -1))
    else highlight(key==='Home' ? 0 : options.length-1)
  })
  choose(0)
}
