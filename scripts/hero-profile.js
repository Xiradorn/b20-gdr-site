// Compare local standalone builds using the same browser and cast window.
// This measures requestAnimationFrame cadence, not the physical display.
import { pathToFileURL } from 'node:url'
import { chromium, webkit } from 'playwright'

const files = process.argv.slice(2)
if (!files.length) files.push('preview/B20.html')
const profiles = [[390,844,2], [393,852,3], [1440,900,1]]
const useChromium = process.env.ENGINE === 'chromium'
const browser = useChromium
  ? await chromium.launch({executablePath:process.env.CHROMIUM_PATH, args:['--enable-unsafe-swiftshader']})
  : await webkit.launch()

async function measure(page,path) {
  await page.route(/^https?:/, route => route.fulfill({ json: [] }))
  await page.goto(pathToFileURL(path).href)
  await page.keyboard.press('Escape')
  await page.waitForSelector('.hero-stage.casting', {timeout: 10000})
  const samples = await page.evaluate(() => new Promise(resolve => {
    const intervals = []
    let start, previous
    function tick(now) {
      start ??= now
      if (now-start > 100) intervals.push(now-previous)
      previous = now
      if (now-start < 3850) requestAnimationFrame(tick)
      else resolve(intervals)
    }
    requestAnimationFrame(tick)
  }))
  const gpu = await page.locator('#embers').evaluate(canvas => {
    const gl = canvas.getContext('webgl2')
    const program = gl?.getParameter(gl.CURRENT_PROGRAM)
    return Boolean(program && gl.getUniformLocation(program,'pulse'))
  })
  if (!gpu) throw Error('WebGL 2 non attivo durante la misura in '+path)
  samples.sort((a,b) => a-b)
  const percentile = p => samples[Math.floor(samples.length*p)].toFixed(1)
  return [samples.length,percentile(.5),percentile(.95)]
}

try {
  console.log(browser.browserType().name(), browser.version())
  console.log('Finestra | file | intervalli | mediana (ms) | p95 (ms)')
  for (const [width,height,deviceScaleFactor] of profiles) {
    for (const path of files) {
      const mobile = width < 760
      const page = await browser.newPage({
        viewport:{width,height}, deviceScaleFactor, hasTouch:mobile, isMobile:mobile,
        reducedMotion:'no-preference',
      })
      const stats = await measure(page,path)
      console.log([width+'×'+height+' @'+deviceScaleFactor+'x',path,...stats].join(' | '))
      await page.close()
    }
  }
} finally {
  await browser.close()
}
