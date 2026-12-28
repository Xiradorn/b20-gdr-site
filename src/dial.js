// Brass astrolabe engraved with 12 divisions and their subdivisions.
// The same construction repeats around the D20 in the final chapter.
export function makeDial() {
  const ring = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  ring.setAttribute('viewBox', '-320 -320 640 640')
  ring.setAttribute('aria-hidden', 'true')
  ring.classList.add('dial')
  const marks = Array.from({length: 120}, (_, i) => {
    const major = i % 10 === 0
    const mid = i % 5 === 0
    return `<g transform="rotate(${i * 3})">
      <path d="M0 -288v${major ? 24 : mid ? 16 : 7}"/>
      ${major ? '<path d="M0 -316 6 -298 0 -292 -6 -298Z M0 -245 8 -222 0 -179 -8 -222Z"/>' : ''}
    </g>`
  }).join('')
  ring.innerHTML = `<g stroke="currentColor" fill="none" stroke-width="1">
    ${[288,279,259,245,197,158,150,106].map(radius => '<circle r="' + radius + '"/>').join('')}
    <g class="gears">${marks}</g>
    <path d="M0 -197 171 99H-171Z M0 197 171 -99H-171Z"/>
    <path d="M0 -150 130 -75V75L0 150 -130 75V-75Z M0 -150 130 75H-130Z M0 150 130 -75H-130Z"/>
    <circle r="82" stroke-dasharray="2 7"/>
    <path d="m0 -66 12 54 54 12-54 12L0 66-12 12-66 0-12 -12Z"/>
  </g>`
  return ring
}
