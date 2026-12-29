import smartBin from './smart-bin/project.mjs'
import light from './night-light/project.mjs'
import plant from './plant-alert/project.mjs'
import * as lampKit from './night-light/wires.mjs'
import * as plantKit from './plant-alert/wires.mjs'
export const lessons=[
  {...light,kit:lampKit,number:'01',file:'NightLight.ino',axis:'Room',control:'Room brightness',max:100,
   sensor:'Light sensor',description:'A photoresistor changes resistance with light. This module produces a higher reading in the dark. AO is its analog output.',
   tasks:['Connect the sensor','Fix the light rule','Test in the dark'],
   boardDesc:'The controller reads the light sensor on an analog pin and switches the LED with digital pin 9.',
   goal:'Make the lamp turn on in the dark and stay off in daylight.',
   hint:'The sensor reading rises as the room gets darker.',testHint:'Try the moon end of the slider.',
   success:'Your lamp is on the shelf. Try changing the room light to watch it respond.'},
  {...plant,kit:plantKit,number:'02',file:'PlantAlert.ino',axis:'Soil',control:'Soil moisture',max:1000,
   sensor:'Soil moisture probe',description:'The probe samples moisture in the pot. In this model dry soil gives a lower reading. AO sends that value to the board. This scale is simulated and real probes need calibration.',
   tasks:['Trace the LED output','Set the dry alert','Test dry soil'],
   boardDesc:'The controller reads the soil moisture probe on analog pin A2 and drives the warning LED on digital pin 6.',
   goal:'Light the warning at 200. Keep it off at 300 and 500. Test the soil at 200 or lower.',
   hint:'Dry soil gives a smaller reading. Try a less-than comparison with a limit of 300.',
   testHint:'Move Soil toward Dry until the reading reaches 200 or lower.',
   success:'Your plant is on the shelf. Move toward Wet to water it and toward Dry to trigger the warning.'},
  smartBin
]
