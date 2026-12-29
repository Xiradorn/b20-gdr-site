import './cast.css'
import { series } from './catalog.js'
import { cast, parties, portraits, specials } from './season.js'
import { portraitStage } from './portrait-stage.js'
import { mountAdventureIndex } from './adventure-index.js'

const number = n => String(n).padStart(2,'0')
const specialGroup = { members: Object.keys(specials) }
const profiles = { ...cast, ...specials }

export function mountCast(openStory,motion) {
  mountSlider(document.querySelector('#personaggi'),openStory,motion)
  mountSlider(document.querySelector('#special'),openStory,motion)
}

function mountSlider(section,openStory,motion) {
  const special = section.id==='special'
  const find = name => section.querySelector('.cast-'+name)
  section.append(document.querySelector('#cast-scene').content.cloneNode(true))
  const action = find(special ? 'film' : 'watch')
  find('copy').append(action)
  const select = find('select')
  const roster = find('roster')
  const stage = portraitStage(section,move,motion)
  const positions = new Map()
  let party, current

  function move(direction) {
    selectHero(current+direction, false, direction)
  }

  function selectHero(index, focus = false, direction = 1) {
    const group = party.members
    current = (index+group.length)%group.length
    const id = group[current]
    positions.set(party,current)
    const [name,ancestry,role,line] = profiles[id]
    for (const [i,button] of Array.from(roster.children).entries()) {
      button.setAttribute('aria-pressed',String(i===current))
      button.tabIndex = i===current ? 0 : -1
    }
    if (focus) roster.children[current].focus({preventScroll:true})

    const title = find('name')
    const split = name.indexOf(' ')
    title.textContent = split<0 || id==='gatto' ? name : name.slice(0,split)
    if (title.textContent!==name) {
      const surname = document.createElement('em')
      surname.textContent = name.slice(split+1)
      title.append(' ',surname)
    }
    title.classList.toggle('long',name.split(' ').some(word => word.length>10))
    find('role').textContent = [ancestry,role].filter(Boolean).join(' · ')
    find('line').textContent = line
    find('index').innerHTML = '<b>'+number(current+1)+'</b> / '+number(group.length)
    stage.show(id,portraits[id].hero,direction)
  }

  function selectParty(next,adventure) {
    if (party===next) return
    party = next
    roster.replaceChildren(...party.members.map((id,i) => {
      const button = document.createElement('button')
      button.type = 'button'
      button.className = 'cast-choice'
      button.dataset.id = id
      button.setAttribute('aria-label',profiles[id][0])
      button.title = profiles[id][0]
      const img = new Image()
      img.loading = 'lazy'
      img.alt = ''
      img.src = portraits[id].thumb
      img.draggable = false
      button.append(img)
      if (special) {
        const label = document.createElement('span')
        label.textContent = profiles[id][0]
        button.append(label)
      }
      button.addEventListener('click',() => {
        if (current!==i) selectHero(i,false,i>current ? 1 : -1)
      })
      return button
    }))
    if (select) action.setAttribute('aria-label','Guarda gli episodi di '+adventure)
    selectHero(positions.get(party) ?? 0)
  }

  if (select) {
    const adventures = parties.map(({slug,part}) => {
      const story = series.find(item => item.slug===slug)
      return { story, part, title:story.title+(part ? ' · '+(part===1?'I':'II') : '') }
    })
    mountAdventureIndex(select,adventures,(index,title) => selectParty(parties[index],title))
    action.addEventListener('click',() => openStory(party.slug,party.part))
  } else {
    selectParty(specialGroup)
    action.addEventListener('click',() => openStory('origini'))
  }
  find('prev').addEventListener('click',() => move(-1))
  find('next').addEventListener('click',() => move(1))
  roster.addEventListener('keydown',event => {
    const keys = { ArrowLeft: current-1, ArrowRight: current+1, Home: 0, End: party.members.length-1 }
    if (!Object.hasOwn(keys,event.key) || event.altKey || event.ctrlKey || event.metaKey) return
    event.preventDefault()
    selectHero(keys[event.key],true,keys[event.key]<current ? -1 : 1)
  })
}
