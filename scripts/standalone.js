import { build } from 'vite'
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises'

// Self-contained preview for file://. The hosted version loads the portal
// and die independently and shares Three.js between both scenes.
for (const [input, filename] of [['index.html', 'B20.html'], ['privacy.html', 'privacy.html']]) {
  const { output } = await build({
    configFile: false,
    base: './',
    build: {
      write: false,
      modulePreload: false,
      assetsInlineLimit: 100000,
      rolldownOptions: { input, output: { codeSplitting: false } },
    },
  })

  const entry = output.find(asset => asset.isEntry)
  const sheet = output.find(asset => asset.fileName.endsWith('.css'))
  const page = output.find(asset => asset.fileName === input)
  if (output.filter(asset => asset.type === 'chunk').length !== 1) {
    throw Error('La versione locale richiede un solo modulo.')
  }

  let html = page.source.replaceAll('href="./index.html"', 'href="./B20.html"')
    .replace(/<link rel="preload"[^>]+>/, '')
    .replace(/<link rel="stylesheet"[^>]+>/, () => '<style>' + sheet.source + '</style>')
    .replace(/<script type="module"[^>]+><\/script>/, () =>
      '<script type="module">' + entry.code.replaceAll('</script>', '<\\/script>') + '</script>')

  for (const name of ['sigil.svg', ...(await readdir('public/art')).map(file => 'art/' + file)]) {
    if (!html.includes('../' + name) && !html.includes('./' + name)) continue
    const format = name.endsWith('.svg') ? 'image/svg+xml' : 'image/webp'
    const data = await readFile('public/' + name)
    const url = 'data:' + format + ';base64,' + data.toString('base64')
    html = html.replaceAll('../' + name, url).replaceAll('./' + name, url)
  }

  const notices = await Promise.all((await readdir('public/licenses')).map(name => readFile('public/licenses/' + name, 'utf8')))
  html += '\n<!--\n' + notices.join('\n\n') + '\n-->\n'
  await mkdir('preview', { recursive: true })
  await writeFile('preview/' + filename, html)
  console.log('Anteprima creata in preview/' + filename)
}
