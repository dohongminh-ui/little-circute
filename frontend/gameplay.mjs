// Wired directly to Member 3's shared Arduino runtime module.
import {previewWrite as runtimePreviewWrite,runStep,validateProgram} from '../runtime/index.mjs'
import {FAULTS} from '../shared/contracts.mjs'

export {validateProgram,runStep}

export function previewWrite(sketch,reading,output){
  return runtimePreviewWrite(sketch,reading,output)
}

export function checkExamples(project,sketch,write=previewWrite){
  return project.cases.map(example=>{
    const actual=write(sketch,example.reading,project.output)[project.output]
    return {...example,actual,pass:actual===example.expected}
  })
}

export function evaluate(project,{wire,sketch,environment,tested},write=previewWrite){
  const wired=wire===sketch.pin
  const reading=wired?project.reading(environment):null
  const step=write===previewWrite
    ?runStep({inputPin:sketch.pin,outputPin:project.output,op:sketch.op,threshold:sketch.limit},{reading,fault:wired?null:FAULTS.PIN_MISMATCH})
    :{writes:wired?write(sketch,reading,project.output):{[project.output]:false},fault:wired?null:FAULTS.PIN_MISMATCH}
  const lit=wired&&!!step.writes[project.output]
  const rule=checkExamples(project,sketch,write).every(row=>row.pass)
  const complete=wired&&rule&&(tested||(project.finalTest(environment)&&lit))
  return {wired,reading,lit,rule,complete,fault:step.fault}
}
