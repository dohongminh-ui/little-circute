import {previewWrite} from '../gameplay.mjs'

// Reference points are labeled as sample tests, never presented as a history of player input.
export function repairNotes(project,sketch,observed){
  const bin=project.actuator==='servo'
  const action=bin?'lid opens':'light turns on'
  const compare=sketch.op==='<'?'below':'above'
  const unit=bin?' cm':''
  const values=observed??[project.cases[0].reading,project.cases.at(-1).reading]
  const rows=values.map((n,i)=>{
    const active=previewWrite(sketch,n,project.output)[project.output]
    const label=bin?['Near','Far']:project.axis==='Soil'?['Dry','Wet']:['Bright','Dark']
    const effect=bin?(active?'Open · 80°':'Closed · 0°'):(active?'Light on':'Light off')
    return [label[i],n+unit,effect]
  })
  const description=bin?'The servo lifts the lid as your hand approaches and lowers it when you move away.':
    project.axis==='Soil'?'Water raises the probe reading, so the warning switches off when the soil is moist.':
    'This sensor gives a higher reading in the dark. Your lamp can now switch itself on at dusk.'
  return {
    rows,
    description,
    evidenceLabel:observed?'Measured on bench':'Sample predictions',
    rule:'The '+action+' when '+sketch.pin+' reads '+compare+' '+sketch.limit+unit+'.'
  }
}

export function repairHint({project,missing,circuit,rule,level,stage}){
  const servo=project.actuator==='servo'
  if(missing)return [missing.userData.name+' removed. Circuit open.','Which spot on the breadboard is empty?','Drop the part onto its gold ring or undo the move.'][level]
  if(circuit.fault){
    const issue=circuit.fault
    if(!level)return issue+'.'
    if(issue==='Supply short')return level===1?'Are two supply rails joined together?':'Trace the power leads. Separate the supply pins from ground.'
    if(issue==='Sensor power missing')return level===1?'Does the sensor have both power and ground?':'Trace the red supply and black ground leads to their sockets.'
    if(issue==='Trigger disconnected')return level===1?'Can the range sensor send a pulse?':'Check the trigger connection from the blue lead to D7.'
    if(!circuit.sensor)return level===1?'No signal means there is no reading. Zero would be a valid number.':'Compare the yellow lead with the input selected in Sketch.'
    return level===1?'Which output does the sketch control?':'Trace the green lead to '+project.output+' and check '+(servo?'servo power and ground.':'the ground connection.')
  }
  if(servo&&stage===1)return 'The lid opened. Move back to at least 50 cm and let it close.'
  if(!level)return project.goal
  if(level===1)return rule?'Try both ends of the slider. What changes?':'Compare the first and last rows of the Sketch preview. Which one should activate the output?'
  return rule?project.testHint:project.hint
}
