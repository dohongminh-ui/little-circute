// Keep sketch text and the sample table in sync with the active output device.
export function configureSketch(project){
  const $=id=>document.getElementById(id)
  const servo=project.actuator==='servo'
  $('reader').textContent=servo?'readCm(7, ':'analogRead('
  $('pin').setAttribute('aria-label',servo?'Echo pin':'Input pin')
  $('pin').replaceChildren(...project.inputs.map(pin=>new Option(servo?pin.slice(1):pin,pin)))
  $('driveHigh').textContent=servo?'lid.write(80);':'digitalWrite('+project.output.slice(1)+', HIGH);'
  $('driveLow').textContent=servo?'lid.write(0);':'digitalWrite('+project.output.slice(1)+', LOW);'
  $('servoSetup').textContent=servo?'lid.attach('+project.output.slice(1)+');\n':''
  $('deviceName').textContent=servo?'Lid':'LED'
  $('roomMin').textContent=servo?'Near':project.axis==='Room'?'Dark':'Dry'
  $('roomMax').textContent=servo?'Far':project.axis==='Room'?'Bright':'Wet'
  document.querySelector('.room').classList.toggle('soil',servo||project.axis==='Soil')
  $('light').min=project.min??0
  $('light').max=project.max
  $('light').step=project.axis==='Soil'?10:1
  $('light').setAttribute('aria-label',project.control)
  $('light').title=project.control
  $('partHelp').textContent=servo?'The range sensor sends a trigger on D7 and listens for an echo. The simulated readCm helper returns centimetres. The servo moves the lid from 0° to 80°.':'Lift the LED, sensor or resistor off the breadboard to open the circuit.'
  const h2=document.querySelector('#edit h2')
  if(h2.firstChild&&h2.firstChild.nodeType===3)h2.firstChild.textContent=project.file+' '
  else h2.prepend(document.createTextNode(project.file+' '))
  document.querySelector('.columns span').textContent=project.axis
}
export function exampleText(project,on){
  return project.actuator==='servo'?(on?'Open':'Shut'):(on?'On':'Off')
}