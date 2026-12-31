export default {
  projectId:'plant-alert', version:1, title:'Plant Alert',
  inputs:['A0','A1','A2','A3','A4','A5'], output:'D6', wire:'A2',
  sketch:{pin:'A2', op:'<', limit:600},
  initial:500, demo:200,
  // Resistive soil probe: water soaks in slowly and the reading wanders more than a light sensor.
  signal:{tau:450, noise:4, loop:500}, reading:value=>value, finalTest:value=>value<=200,
  cases:[
    {label:'Dry', reading:200, expected:true},
    {label:'Damp', reading:300, expected:false},
    {label:'Wet', reading:500, expected:false}
  ]
}
