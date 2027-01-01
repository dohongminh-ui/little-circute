import { build } from 'esbuild'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const dir = dirname(fileURLToPath(import.meta.url))
process.chdir(dir)
const read = path => readFileSync(path, 'utf8')
const bundle = async (entry, define = {}) => build({
  absWorkingDir:dir, entryPoints:[entry], bundle:true, write:false, minify:true, target:'es2020',
  define, metafile:true, legalComments:'inline', loader:{'.woff2':'dataurl'},
  format:'iife', logOverride:{'empty-import-meta':'silent'}
})
const worker = await bundle('../execution/worker-entry.mjs')
const firmware = Object.fromEntries(['Blink','NightLight','Fade','Interrupt','ServoPulse'].map(name=>{
  const file='../avr/firmware/'+name
  return [name,{hex:read(file+'.hex'),source:read(file+'.ino')}]
}))
const app = await bundle('app.mjs', { LAB_WORKER:JSON.stringify(worker.outputFiles[0].text),
  LAB_FIRMWARE:JSON.stringify(firmware) })
const css = await bundle('style.css')
const packages = new Set()
for (const file of [...Object.keys(app.metafile.inputs), ...Object.keys(css.metafile.inputs)]) {
  const name = file.match(/node_modules\/((?:@[^/]+\/)?[^/]+)/)?.[1]
  if (name) packages.add(name)
}
const licenses = [...packages].sort().map(name => {
  const root = join('../node_modules',name)
  const {version} = JSON.parse(read(join(root,'package.json')))
  return name+' '+version+'\n'+read(join(root,'LICENSE')).replace(/[ \t]+$/gm,'')
}).join('\n\n')+'\n\nArduino AVR Boards 1.8.8 · Uno firmware built with the Arduino core.\n'+
  'Core source and contributor notices: https://github.com/arduino/ArduinoCore-avr/tree/1.8.8\n'+
  'Sketches and rebuild instructions: runtime/avr and runtime/docs/AVR.md\n'+read('../avr/LGPL-2.1.txt')
const html = read('shell.html')
  .replace('/* styles */', () => css.outputFiles[0].text)
  .replace('/* app */', () => app.outputFiles[0].text.replace(/<\/script/gi,'<\\/script'))
  .replace('<!-- licenses -->', () => licenses.replaceAll('&','&amp;').replaceAll('<','&lt;'))
mkdirSync('dist',{recursive:true})
writeFileSync('dist/index.html',html)
console.log('Offline Code Lab built with',packages.size,'local licenses')
