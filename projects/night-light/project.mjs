export default {
  projectId: 'night-light', version: 1, title: 'Night Light',
  inputs: ['A0','A1','A2','A3','A4','A5'], output: 'D9', wire: 'A1',
  sketch: {pin:'A0', op:'<', limit:600},
  initial: 85, demo: 11,
  // Photoresistor module: ~150 ms response, a few counts of ADC jitter, loop() prints every 250 ms.
  signal: {tau:150, noise:2.5, loop:250},
  reading: brightness => Math.round(939 - 774 * brightness / 100),
  finalTest: brightness => brightness < 20,
  cases: [
    {label:'Bright', reading:281, expected:false},
    {label:'Dusk', reading:511, expected:false},
    {label:'Dark', reading:853, expected:true}
  ]
}
