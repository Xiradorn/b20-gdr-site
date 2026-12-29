import './consent.css'

const key = 'b20:consent:v1'
const options = ['youtube', 'updates', 'progress']
const changes = new EventTarget()
let decision = null
let expiryTimer

function expiresAt(time) {
  const end = new Date(time)
  end.setMonth(end.getMonth() + 6)
  return end.getTime()
}

function forget(name) {
  try { localStorage.removeItem(name) } catch { /* Storage is disabled. */ }
}

function read() {
  let raw
  try { raw = localStorage.getItem(key) } catch { return decision && expiresAt(decision.updatedAt) > Date.now() ? decision : null }
  if (!raw) return null
  try {
    const data = JSON.parse(raw)
    const now = Date.now()
    if (Number.isSafeInteger(data?.updatedAt) && data.updatedAt <= now &&
        now < expiresAt(data.updatedAt) && options.every(name => typeof data[name] === 'boolean')) return data
  } catch { /* Discard malformed decisions and ask again. */ }
  forget(key)
  return null
}

export function allowed(name) {
  return decision?.[name] === true
}

export function onConsentChange(callback) {
  changes.addEventListener('change', callback)
}

const host = document.getElementById('privacy-controls')
host.innerHTML = `
  <div id="cookie-banner" role="region" aria-labelledby="cookie-title" hidden>
    <div class="cookie-copy">
      <h2 id="cookie-title"><img src="./sigil.svg" alt="" width="26" height="26"> Privacy e cookie</h2>
      <p>Ricordiamo la tua scelta. Solo con il tuo consenso attiviamo video e cookie di YouTube, aggiornamenti da GitHub e ripresa della visione. Con la X rifiuti tutti e tre. <a href="./privacy.html">Informativa</a></p>
    </div>
    <div class="cookie-actions">
      <button type="button" data-consent="settings" aria-haspopup="dialog">Personalizza</button>
      <button type="button" data-consent="reject">Rifiuta tutti</button>
      <button type="button" data-consent="accept">Accetta tutti</button>
    </div>
    <button type="button" class="cookie-x" data-consent="close" aria-label="Chiudi e rifiuta i servizi facoltativi">×</button>
  </div>
  <dialog id="cookie-settings" aria-labelledby="preferences-title" aria-describedby="preferences-info">
    <form>
      <h2 id="preferences-title">Preferenze cookie</h2>
      <button type="button" class="cookie-x" data-consent="cancel" aria-label="Chiudi senza salvare">×</button>
      <p id="preferences-info">Puoi cambiare idea in ogni momento. Il sito funziona anche con tutte le opzioni disattivate.</p>
      <div class="cookie-essential">
        <strong>Funzioni necessarie · sempre attive</strong>
        <span>Il sito ricorda questa scelta nel browser per sei mesi. L’hosting gestisce l’accesso e la sicurezza.</span>
      </div>
      <label><input type="checkbox" name="youtube"><span><strong>Video e anteprime YouTube</strong>
        Google riceve l’indirizzo IP e dati del browser e può usare cookie o altri identificatori.</span></label>
      <label><input type="checkbox" name="updates"><span><strong>Aggiornamenti del catalogo</strong>
        Il browser chiede a GitHub l’elenco aggiornato delle giocate e comunica il tuo indirizzo IP.</span></label>
      <label><input type="checkbox" name="progress"><span><strong>Riprendi la visione</strong>
        Con YouTube attivo, salviamo il punto di visione solo su questo dispositivo per 180 giorni. Disattivando la ripresa cancelli i punti salvati.</span></label>
      <a href="./privacy.html">Informativa privacy e cookie</a>
      <div class="cookie-actions">
        <button type="button" data-consent="necessary">Rifiuta tutti</button>
        <button type="submit" data-consent="save">Salva scelte</button>
      </div>
    </form>
  </dialog>
  <div class="cookie-status" role="status"></div>
`
const banner = host.querySelector('#cookie-banner')
const settings = host.querySelector('#cookie-settings')
const form = settings.querySelector('form')
const status = host.querySelector('.cookie-status')
let opener

function apply(data) {
  const changed = options.some(name => allowed(name) !== (data?.[name] === true))
  decision = data
  banner.hidden = !!data
  if (!allowed('progress')) forget('b20:visione:v1')
  clearTimeout(expiryTimer)
  if (data) {
    // Browsers limit individual timeouts to a signed 32-bit delay.
    const delay = Math.min(2_000_000_000, expiresAt(data.updatedAt) - Date.now())
    expiryTimer = setTimeout(() => apply(read()), delay)
  }
  if (changed) {
    if (settings.open) syncOptions()
    changes.dispatchEvent(new Event('change'))
  }
}

function choose(mode) {
  const data = { updatedAt: Date.now() }
  for (const name of options) data[name] = mode === 'accept' || (mode === 'save' && form.elements[name].checked)
  try {
    localStorage.setItem(key, JSON.stringify(data))
  } catch {
    // Keep the new decision in memory, never leave an older opt-in behind.
    forget(key)
  }
  if (settings.open) settings.close()
  apply(data)
  status.textContent = 'Preferenze aggiornate.'
}

function syncOptions() {
  for (const name of options) form.elements[name].checked = allowed(name)
}

export function openPreferences(trigger = document.activeElement) {
  if (settings.open) return
  opener = trigger
  syncOptions()
  status.textContent = ''
  settings.showModal()
  settings.scrollTop = 0
}

settings.addEventListener('close', () => {
  if (opener?.isConnected && !opener.closest('[hidden]')) opener.focus({ preventScroll: true })
  opener = null
})
form.addEventListener('submit', event => {
  event.preventDefault()
  choose('save')
})
document.addEventListener('click', event => {
  const trigger = event.target.closest('[data-consent]')
  if (!trigger) return
  const action = trigger.dataset.consent
  if (action === 'settings') openPreferences(trigger)
  else if (action === 'cancel') settings.close()
  else if (['accept', 'reject', 'close', 'necessary'].includes(action)) choose(action)
})

apply(read())
window.addEventListener('storage', event => {
  if (event.key === key || event.key === null) apply(read())
})
window.addEventListener('pageshow', event => {
  if (event.persisted) apply(read())
})

// Reserve space at the end of the document and keep keyboard targets above the fixed notice.
new ResizeObserver(() => {
  document.documentElement.style.setProperty('--consent-height', banner.offsetHeight + 'px')
}).observe(banner)
document.addEventListener('focusin', ({ target }) => {
  if (banner.hidden || host.contains(target) || target.closest('dialog') || !target.matches(':focus-visible')) return
  const box = target.getBoundingClientRect()
  if (box.height < innerHeight - banner.offsetHeight && box.bottom > banner.getBoundingClientRect().top) {
    target.scrollIntoView({ block: 'nearest', behavior: 'instant' })
  }
})
