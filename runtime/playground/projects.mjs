import { UNO_R3 } from '../../shared/contracts.mjs'
import { distanceKey } from '../hardware/uno.mjs'
import { plantSketch, binSketch } from '../examples/projects.mjs'

export const sketches = {
  'Night Light':`// Turn on the lamp after dark
const int ledPin = 9;
int light = 0;

void setup() {
  pinMode(ledPin, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  light = analogRead(A0);
  digitalWrite(ledPin, light > 600);
  Serial.print("Light = ");
  Serial.println(light);
  delay(500);
}`,
  'Blink':`void setup() {
  pinMode(13, OUTPUT);
}

void loop() {
  digitalWrite(13, HIGH);
  delay(1000);
  digitalWrite(13, LOW);
  delay(1000);
}`,
  'Fade':`void setup() {
  pinMode(9, OUTPUT);
}

void loop() {
  for (int i = 0; i <= 255; i++) {
    analogWrite(9, i);
    delay(10);
  }
}`,
  'Button':`void setup() {
  pinMode(2, INPUT);
  pinMode(9, OUTPUT);
}

void loop() {
  digitalWrite(9, digitalRead(2));
  delay(20);
}`,
  'Plant Alert':plantSketch.trim(),
  'Smart Bin':binSketch.trim(),
  'Serial Pair':`void setup() {
  Serial.begin(9600);
}

void loop() {
  Serial.print("Light:");
  Serial.print(analogRead(A0));
  Serial.print(", Dial:");
  Serial.println(analogRead(A1));
  delay(100);
}`,
  'Smooth Light':`int samples[4] = {0, 0, 0, 0};
int index = 0;
int sum = 0;

void setup() {
  Serial.begin(9600);
}

void loop() {
  int raw = analogRead(A0);
  sum -= samples[index];
  samples[index] = raw;
  sum += raw;
  index = (index + 1) % 4;
  Serial.print("Raw:");
  Serial.print(raw);
  Serial.print(", Mean:");
  Serial.println(sum / 4);
  delay(200);
}`,
  'Time Check':`unsigned long last = 0;

void setup() { Serial.begin(9600); }

void loop() {
  unsigned long now = millis();
  if (now - last >= 250) {
    last = now;
    Serial.println(now);
  }
}`,
  'Lost Signal':`// Repair the sensor connection
void setup() { pinMode(9, OUTPUT); }

void loop() {
  int light = analogRead(A5);
  digitalWrite(9, light > 600);
  delay(200);
}`
}

function lesson(topic,goal,expected,challenge) { return {topic,goal,expected,challenge} }
export const lessons={
  'Night Light':lesson('Thresholds','Switch a lamp using the light reading.','D9 lights above 600 and turns off at 600.','Reverse the comparison and test equality.'),
  Blink:lesson('Timing','Alternate HIGH and LOW on D13.','The lamp changes every second.','Make the on interval half as long.'),
  Fade:lesson('Outputs','Drive D9 with a PWM ramp.','Brightness rises to 100% and starts again.','Add a downward ramp.'),
  Button:lesson('Inputs','Read a digital button on D2.','HIGH lights D9. LOW turns it off.','Remap the button to the switch pin and update your code.'),
  'Plant Alert':lesson('Thresholds','Monitor soil moisture on A2.','D6 lights below 300.','Print the reading and plot it.'),
  'Smart Bin':lesson('Outputs','Command a lid from distance in centimetres.','D5 requests 80° below 20 cm and 0° otherwise.','Try distances of 19, 20 and 21 cm.'),
  'Serial Pair':lesson('Serial','Compare two analog signals in Plotter.','Light and Dial move independently.','Cross the traces by adjusting the potentiometer.'),
  'Smooth Light':lesson('Averaging','Average the last four readings.','Mean catches up with Raw over four samples.','Inspect both curves after a sudden change.'),
  'Time Check':lesson('Timing','Schedule serial output with millis().','A new time prints every 250 ms.','Double the reporting frequency.'),
  'Lost Signal':lesson('Repair','Find why the lamp waits for a reading.','The sketch waits until the sensor and read pin match.','Repair the connection without editing the sketch.')
}
export const pins = UNO_R3.digital
export const channels = {
  A0:['Light',1023,854], A1:['Potentiometer',1023,512], A2:['Moisture',1023,200],
  D2:['Button',1,0], D4:['Switch',1,0], D8:['Distance',400,10]
}
export const sockets = {...Object.fromEntries(Object.entries(channels).map(([key,[label]])=>[key,label])),D7:'Distance trigger'}
sockets.D8='Distance echo'
const defaults=Object.fromEntries(Object.keys(sockets).map(pin=>[pin,pin]))
export const optionsFor=pin=>pin.startsWith('A') ? UNO_R3.analog : pins

/** Return an editable fixture with fresh settings and sensor readings. */
export function preset(name) {
  const [sensor,led] = ({Blink:['A0','D13'],Button:['D2','D9'],
    'Plant Alert':['A2','D6'],'Smart Bin':['D8','D9']})[name] ?? ['A0','D9']
  return {version:2,wiring:{...defaults},engine:'interpreter',board:'uno-r3',name,source:sketches[name],lesson:name,guided:false,
    sensor,led,servo:'D5',values:Object.fromEntries(Object.entries(channels).map(([k,v])=>[k,v[2]]))}
}

/** A disconnected sensor uses no pin. All other components need exclusive pins. */
export function pinConflict({wiring,led,servo}) {
  const taken=new Set()
  for (const pin of [...Object.values(wiring),led,servo]) {
    if (!pin) continue
    if (taken.has(pin)) return 'Pin conflict · '+pin+' is assigned twice. Choose a free pin.'
    taken.add(pin)
  }
  return null
}

/** Reject incompatible or oversized files and keep only portable project data. */
export function validate(project) {
  if (![1,2].includes(project?.version) || project.board !== 'uno-r3' || project.engine !== 'interpreter'
    || typeof project.source !== 'string' || new TextEncoder().encode(project.source).length > 65536
    || typeof project.name !== 'string' || !project.name.trim() || project.name.length > 100
    || !pins.includes(project.led) || !pins.includes(project.servo)
    || typeof project.sensor!=='string' || !Object.hasOwn(channels,project.sensor) || !Object.entries(channels).every(([key,[,max]])=>{
      const n = project.values?.[key]
      return Number.isInteger(n) && n>=0 && n<=max
    })) throw Error('Invalid project or sketch over 64 KiB')
  const {engine,board,name,source,sensor,led,servo,values} = project
  const wiring={}
  for (const key of Object.keys(sockets)) {
    const pin=project.version===1 ? defaults[key] : project.wiring?.[key]
    if (pin!=='' && !optionsFor(key).includes(pin)) throw Error('Invalid sensor wiring')
    wiring[key]=pin
  }
  const conflict=pinConflict({wiring,led,servo})
  if (conflict) throw Error(conflict)
  const lessonName=project.version===1?name:project.lesson
  return {version:2,wiring,engine,board,name,source,sensor,led,servo,
    lesson:typeof lessonName==='string' && Object.hasOwn(lessons,lessonName)?lessonName:null,guided:project.guided===true,
    values:Object.fromEntries(Object.keys(channels).map(k=>[k,values[k]]))}
}

/** Translate the independent bench controls into a complete V2 sample. */
export function inputs({values,wiring}) {
  const sample={analog:{},digital:{},distanceCm:{}}
  for (const [key,value] of Object.entries(values)) {
    const pin=wiring[key]
    if (!pin) continue
    if (key==='D8') {
      if (wiring.D7) sample.distanceCm[distanceKey(wiring.D7,pin)]={value}
    } else if (key.startsWith('A')) sample.analog[pin]={value}
    else sample.digital[pin]={value:Boolean(value)}
  }
  return sample
}
