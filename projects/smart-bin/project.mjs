import * as kit from './wires.mjs'
export default {
  projectId:'smart-bin',version:1,title:'Smart Bin',number:'03',kit,
  file:'SmartBin.ino',axis:'Hand',control:'Hand distance in centimetres',
  inputs:['D2','D3','D4','D6','D8','D9','D10','D11','D12'],output:'D5',wire:'D8',
  sensor:'Ultrasonic distance sensor',actuator:'servo',
  description:'The trigger on D7 sends a pulse. The echo input measures its return time. The simulated readCm helper converts that time into the distance to your hand.',
  boardDesc:'The controller triggers the ultrasonic sensor on D7, reads the echo pulse on D8, and drives the lid servo on digital pin 5.',
  sketch:{pin:'D8',op:'>',limit:20},min:2,max:80,
  // HC-SR04: a fresh ping every ~60 ms, about half a centimetre of echo jitter.
  signal:{tau:60,noise:.45,loop:150,min:2,max:400},initial:55,demo:10,
  reading:cm=>cm,finalTest:cm=>cm<=10,
  cases:[{label:'Near',reading:10,expected:true},{label:'Edge',reading:20,expected:false},{label:'Far',reading:50,expected:false}],
  tasks:['Connect the servo','Open at 10 cm or less','Close at 50 cm or more'],
  goal:'Open the lid at 10 cm. Keep it shut at 20 and 50 cm. Then move your hand near and away.',
  hint:'Smaller readings mean a closer hand. Which comparison would open the lid below 20 cm?',
  testHint:'Slide toward Near to 10 cm or less. Let the lid open, then move back to 50 cm or more.',
  success:'Your bin is on the shelf. Bring your hand close again to watch the servo lift the lid.'
}
