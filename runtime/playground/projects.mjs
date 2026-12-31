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
  'Smart Bin':binSketch.trim()
}
export const pins = Array.from({length:14},(_,i)=>'D'+i)
export const channels = {
  A0:['Light',1023,854], A1:['Potentiometer',1023,512], A2:['Moisture',1023,200],
  D2:['Button',1,0], D4:['Switch',1,0], D8:['Distance',400,10]
}
/** Return an editable fixture with fresh settings and sensor readings. */
export function preset(name) {
  const [sensor,led] = ({Blink:['A0','D13'],Button:['D2','D9'],
    'Plant Alert':['A2','D6'],'Smart Bin':['D8','D9']})[name] ?? ['A0','D9']
  return {version:1,engine:'interpreter',board:'uno-r3',name,source:sketches[name],
    sensor,led,servo:'D5',values:Object.fromEntries(Object.entries(channels).map(([k,v])=>[k,v[2]]))}
}

/** Reject incompatible or oversized files and keep only portable project data. */
export function validate(project) {
  if (project?.version !== 1 || project.board !== 'uno-r3' || project.engine !== 'interpreter'
    || typeof project.source !== 'string' || new TextEncoder().encode(project.source).length > 65536
    || typeof project.name !== 'string' || !project.name.trim() || project.name.length > 100
    || !pins.includes(project.led) || !pins.includes(project.servo)
    || !Object.hasOwn(channels,project.sensor) || !Object.entries(channels).every(([key,[,max]])=>{
      const n = project.values?.[key]
      return Number.isInteger(n) && n>=0 && n<=max
    })) throw Error('Invalid project or sketch over 64 KiB')
  const {version,engine,board,name,source,sensor,led,servo,values} = project
  return {version,engine,board,name,source,sensor,led,servo,
    values:Object.fromEntries(Object.keys(channels).map(k=>[k,values[k]]))}
}

/** Translate the independent bench controls into a complete V2 sample. */
export function inputs({values:v}) {
  return {analog:{A0:{value:v.A0},A1:{value:v.A1},A2:{value:v.A2}},
    digital:{D2:{value:!!v.D2},D4:{value:!!v.D4}},distanceCm:{'D7:D8':{value:v.D8}}}
}
