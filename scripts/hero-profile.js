// Compare local standalone builds using the same browser and cast window.
// This measures requestAnimationFrame cadence, not the physical display.
import { pathToFileURL } from 'node:url'
import { chromium, webkit } from 'playwright'

const worlds = process.argv.includes('--worlds')
const files = process.argv.slice(2).filter(arg => arg!=='--worlds')
if (!files.length) files.push('preview/B20.html')
const profiles = [[390,844,2], [393,852,3], [1440,900,1]]
const useChromium = process.env.ENGINE === 'chromium'
const browser = useChromium
  ? await chromium.launch({executablePath:process.env.CHROMIUM_PATH, args:['--enable-unsafe-swiftshader']})
  : await webkit.launch()

async function measure(page,duration) {
  const samples = await page.evaluate(ms => new Promise(resolve => {
    const intervals = []
    let start, previous
    function tick(now) {
      start ??= now
      if (now-start > 100) intervals.push(now-previous)
      previous = now
      if (now-start < ms) requestAnimationFrame(tick)
      else resolve(intervals)
    }
    requestAnimationFrame(tick)
  }),duration)
  const fps = 1000*samples.length/samples.reduce((total,t) => total+t,0)
  samples.sort((a,b) => a-b)
  const percentile = p => samples[Math.floor(samples.length*p)].toFixed(1)
  return [samples.length,fps.toFixed(1),percentile(.5),percentile(.95)]
}

async function profile(page,path,label) {
  await page.route(/^https?:/, route => route.fulfill({ json: [] }))
  await page.goto(pathToFileURL(path).href)
  await page.keyboard.press('Escape')
  await page.waitForSelector('.hero-stage.casting', {timeout: 10000})
  const stats = await measure(page,3850)
  const gpu = await page.locator('#embers').evaluate(canvas => {
    const gl = canvas.getContext('webgl2')
    const program = gl?.getParameter(gl.CURRENT_PROGRAM)
    return Boolean(program && gl.getUniformLocation(program,'pulse'))
  })
  if (!gpu) throw Error('WebGL 2 non attivo durante la misura in '+path)
  console.log([label,path,'hero',...stats].join(' | '))
  if (!worlds) return
  await page.locator('#strumenti').evaluate(el => el.scrollIntoView({behavior:'instant'}))
  const ids = await page.locator('.worlds button').evaluateAll(nodes => nodes.map(n => n.id.slice(5)))
  if (ids.length!==6) throw Error('Selettore dei mondi incompleto')
  for (const id of ids) {
    await page.locator('#game-'+id).evaluate(node => node.click())
    await page.locator('.scene-'+id+'[aria-hidden=false] .weather').waitFor({timeout:5000})
    // Sample the settled shot, keeping the entrance out of the average.
    await page.waitForTimeout(1000)
    const world = await measure(page,2100)
    console.log([label,path,id,...world].join(' | '))
  }
}

try {
  console.log(browser.browserType().name(), browser.version())
  console.log('Finestra | file | scena | intervalli | FPS medi | mediana (ms) | p95 (ms)')
  for (const [width,height,deviceScaleFactor] of profiles) {
    for (const path of files) {
      const mobile = width < 760
      const page = await browser.newPage({
        viewport:{width,height}, deviceScaleFactor, hasTouch:mobile, isMobile:mobile,
        reducedMotion:'no-preference',
      })
      await profile(page,path,width+'×'+height+' @'+deviceScaleFactor+'x')
      await page.close()
    }
  }
} finally {
  await browser.close()
}
