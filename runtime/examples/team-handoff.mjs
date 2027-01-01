// Local rehearsal. No endpoint, score mutation or second output writer.
import { lessons } from '../../projects/lessons.mjs'
import { createProgressSync } from '../../frontend/controllers/sync.mjs'
import { createChannel, signalSpec } from '../../frontend/controllers/live-signal.mjs'
import { preset } from '../playground/projects.mjs'
import { nextProgress, mergeProgress, hintRequest } from '../adapters/progress.mjs'
import { createWorkbench } from '../adapters/workbench.mjs'
import { resolveComponents } from '../adapters/components.mjs'

const [project]=lessons
const {projectId,version}=project
const base=createProgressSync({storage:null}).load(projectId,version)
const portable=nextProgress(base,preset('Night Light'))
const saved=mergeProgress(base,JSON.parse(JSON.stringify(portable)))
const draft=saved.state.attempt.codeLab
const links=project.kit.leads.map(([, ,a,b])=>[a,b])
const circuit={board:draft.board,links,contacts:project.kit.contacts,
  inputPin:draft.wiring.A0,outputPin:project.output,outputId:projectId}
const bench=createWorkbench({project})
const channel=createChannel(signalSpec(project),{seed:7})
try {
  channel.reset(bench.target({links,environment:project.initial}))
  const upload=await bench.upload(draft.source,{links,reading:channel.value})
  if (!upload.success) throw Error(upload.diagnostics[0].message)
  const hint=hintRequest({projectId,version,fault:upload.frame.fault,
    wirePin:links[0][0],inputPin:circuit.inputPin})
  links[0][0]=circuit.inputPin
  const readings=[]
  function observe(frame) {
    const device=resolveComponents([circuit],frame).devices[projectId]
    readings.push({timestamp:frame.timestamp,reading:frame.input.analog[circuit.inputPin].value,
      command:frame.outputs[project.output].value,on:device.on})
  }
  observe(await bench.advance(0,{links,reading:channel.value}))
  channel.setTarget(bench.target({links,environment:project.demo}))
  for (let i=0;i<5;i++) observe(await bench.advance(100,{links,reading:channel.sample(100)}))
  console.log(JSON.stringify({revision:saved.revision,earned:saved.state.collection.earned,hint,readings},null,2))
} finally {
  bench.close()
}
