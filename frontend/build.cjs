const fs=require('fs')
const read=file=>fs.readFileSync(file,'utf8')
const minCss=css=>css.replace(/\/\*[\s\S]*?\*\//g,'').replace(/\s*\n\s*/g,'').trim()
const bundle=require('esbuild').buildSync({
  entryPoints:['main.js'],bundle:true,minify:true,legalComments:'inline',write:false,target:'es2020'
}).outputFiles[0].text
const html=read('frame.html')
  .replace('</style>',()=>minCss(read('ui/materials.css')+read('ui/assembly.css')+read('ui/completion.css')+read('ui/blueprint.css')+read('ui/tester.css')+read('ui/shop.css').concat(read('ui/studio.css')).replace('FONT_BYTES',fs.readFileSync('ui/nunito.woff2').toString('base64')))+'</style>')
  .replace('</html>',()=>`<!--${read('ui/Nunito-LICENSE.txt').replaceAll('--','—')}--></html>`)
  .replace('<!--completion-->',()=>read('ui/assembly.html')+read('ui/completion.html')+read('ui/blueprint.html'))
  .replace('/*SCRIPT*/',()=>bundle.replaceAll('</script','<\\/script'))
fs.writeFileSync('index.html',html)