let fs=require('fs'),b=require('esbuild').buildSync({entryPoints:['main.js'],bundle:true,minify:true,legalComments:'inline',write:false}).outputFiles[0].text
fs.writeFileSync('index.html',fs.readFileSync('frame.html','utf8').replace('/*SCRIPT*/',()=>b.replaceAll('</script','<\\/script')))
