import {isSocket} from '../wiring.mjs'

function strip(pin){
  if(/^GND[123]$/.test(pin))return 'GND'
  if(/^[a-j]\d+$/.test(pin))return (pin[0]<='e'?'upper':'lower')+pin.slice(1)
  if(/^(Top|Bottom) [+-] /.test(pin))return pin.split(' ').slice(0,2).join(' ')
  return pin
}

function buildNetLookup(links){
  const nets=new Map()
  function root(pin){
    let key=strip(pin)
    while(nets.has(key))key=nets.get(key)
    return key
  }
  for(const pair of links){
    if(!pair||!pair.every(isSocket))continue
    const l=root(pair[0]),r=root(pair[1])
    if(l!==r)nets.set(l,r)
  }
  return (a,b)=>root(a)===root(b)
}

export function buildSchematic(project,sketchPin){
  const id=project.projectId
  if(id==='night-light'){
    const sigPin=project.inputs.includes(sketchPin)?sketchPin:'A0'
    return {
      title:'Night Light · Wiring Schematic',
      subtitle:'Photoresistor divider on analog input + current-limited LED output',
      irlNote:'In real IoT builds, wire 5V and GND rails first before signal pins. The 220Ω series resistor limits current so the LED will not burn out when D9 switches HIGH.',
      parts:[
        {key:'sensor',name:project.sensor,pins:'VCC (f7), GND (f8), AO [Analog Out] (f9)'},
        {key:'series',name:'220Ω resistor',pins:'Spans c20 → c26 (in series with LED anode)'},
        {key:'led',name:'Amber LED',pins:'Cathode (−) e18, Anode (+) e20'}
      ],
      wires:[
        {id:'pwr',color:'Red',hex:'#f34222',from:'5V',to:'j7',netFrom:'5V',netTo:'f7',purpose:'5V power to light sensor VCC'},
        {id:'gnd',color:'Black',hex:'#262731',from:'GND2',to:'j8',netFrom:'GND',netTo:'f8',purpose:'Common ground to light sensor GND'},
        {id:'sig',color:'Yellow',hex:'#ffb614',from:sigPin,to:'j9',netFrom:sigPin,netTo:'f9',purpose:`Analog light reading (sensor AO → Uno ${sigPin})`},
        {id:'ret',color:'Grey',hex:'#6f737d',from:'GND1',to:'a18',netFrom:'GND',netTo:'e18',purpose:'LED cathode return path to GND'},
        {id:'out',color:'Green',hex:'#1cb790',from:project.output,to:'a26',netFrom:project.output,netTo:'e26',purpose:`LED digital drive (${project.output} → 220Ω → LED)`}
      ]
    }
  }
  if(id==='plant-alert'){
    const sigPin=project.inputs.includes(sketchPin)?sketchPin:'A2'
    return {
      title:'Plant Alert · Wiring Schematic',
      subtitle:'Soil moisture probe on A2 + dry-soil warning LED on D6',
      irlNote:'Analog probes share the Uno 5V and GND reference so voltage readings stay consistent. Always wire the output pin (D6) to match digitalWrite(6, ...) in your sketch.',
      parts:[
        {key:'sensor',name:project.sensor,pins:'VCC (f7), GND (f8), AO [Analog Out] (f9)'},
        {key:'series',name:'220Ω resistor',pins:'Spans c20 → c26 (in series with warning LED)'},
        {key:'led',name:'Warning LED',pins:'Cathode (−) e18, Anode (+) e20'}
      ],
      wires:[
        {id:'pwr',color:'Red',hex:'#f34222',from:'5V',to:'j7',netFrom:'5V',netTo:'f7',purpose:'5V power to moisture probe VCC'},
        {id:'gnd',color:'Black',hex:'#262731',from:'GND2',to:'j8',netFrom:'GND',netTo:'f8',purpose:'Common ground to moisture probe GND'},
        {id:'sig',color:'Yellow',hex:'#ffb614',from:sigPin,to:'j9',netFrom:sigPin,netTo:'f9',purpose:`Moisture voltage reading (probe AO → Uno ${sigPin})`},
        {id:'ret',color:'Grey',hex:'#6f737d',from:'GND1',to:'a18',netFrom:'GND',netTo:'e18',purpose:'Warning LED return path to GND'},
        {id:'out',color:'Green',hex:'#1cb790',from:project.output,to:'a26',netFrom:project.output,netTo:'e26',purpose:`Warning LED drive (${project.output} → 220Ω → LED)`}
      ]
    }
  }
  const echoPin=project.inputs.includes(sketchPin)?sketchPin:'D8'
  return {
    title:'Smart Bin · Wiring Schematic',
    subtitle:'HC-SR04 ultrasonic sensor (D7/D8) + shared power bus + D5 lid servo',
    irlNote:'Actuators like servos draw power from 5V and must share GND with the Uno so PWM control pulses on D5 have a stable reference. Trigger (D7) sends the ultrasonic ping and Echo (D8) times its return.',
    parts:[
      {key:'sensor',name:project.sensor,pins:'VCC (f7), GND (f8), ECHO (f9), TRIG (f10)'},
      {key:'led',name:'Smart Bin servo rig',pins:'SIG (e26), VCC (e19), GND (e18)'}
    ],
    wires:[
      {id:'pwr',color:'Red',hex:'#f34222',from:'5V',to:'j7',netFrom:'5V',netTo:'f7',purpose:'5V power to HC-SR04 VCC'},
      {id:'gnd',color:'Black',hex:'#262731',from:'GND2',to:'j8',netFrom:'GND',netTo:'f8',purpose:'Common ground to HC-SR04 GND'},
      {id:'trig',color:'Blue',hex:'#419aff',from:'D7',to:'j10',netFrom:'D7',netTo:'f10',purpose:'Ultrasonic trigger pulse (D7 → TRIG)'},
      {id:'echo',color:'Yellow',hex:'#ffb614',from:echoPin,to:'j9',netFrom:echoPin,netTo:'f9',purpose:`Ultrasonic echo return (ECHO → ${echoPin})`},
      {id:'spwr',color:'Orange',hex:'#ff7827',from:'h7',to:'a19',netFrom:'5V',netTo:'e19',purpose:'Bridge 5V supply to servo VCC'},
      {id:'sgnd',color:'Grey',hex:'#6f737d',from:'h8',to:'a18',netFrom:'GND',netTo:'e18',purpose:'Bridge common GND to servo GND'},
      {id:'sig',color:'Green',hex:'#1cb790',from:project.output,to:'a26',netFrom:project.output,netTo:'e26',purpose:`PWM servo control (${project.output} → Servo SIG)`}
    ]
  }
}

function shortedRails(joins){
  return [['5V','GND'],['3V3','GND'],['5V','3V3']].find(([a,b])=>joins(a,b))
}

export function detectPowerShort(links){
  const joins=buildNetLookup(links)
  const rails=shortedRails(joins)
  if(!rails)return {shorted:false,rails:null,offendingIndices:[]}

  // Prefer jumpers that break the connection on their own.
  const net=[]
  const cuts=[]
  links.forEach((pair,i)=>{
    if(!pair?.every(isSocket)||!joins(pair[0],rails[0]))return
    net.push(i)
    const remaining=buildNetLookup(links.filter((_,j)=>j!==i))
    if(!remaining(...rails))cuts.push(i)
  })
  return {shorted:true,rails,offendingIndices:cuts.length?cuts:net}
}

export function checkConnections(links,wires){
  const joins=buildNetLookup(links)
  const short=shortedRails(joins)
  return wires.map(w=>({
    ...w,
    connected:!short&&joins(w.netFrom,w.netTo)
  }))
}

export function nextBuildStep({project,unseated=[],links,sketch,rulePass,tested,built,stage=0}){
  const schematic=buildSchematic(project,sketch.pin)
  const wires=checkConnections(links,schematic.wires)
  const seatedCount=schematic.parts.length-unseated.length
  const connectedCount=wires.filter(w=>w.connected).length

  const shortFault=detectPowerShort(links)
  if(shortFault.shorted){
    const [a,b]=shortFault.rails
    return {
      type:'short',
      badge:'⚠ Short',
      title:`Power short: ${a} connected to ${b}`,
      detail:`Simulated power is paused to protect the Uno. Remove the shorted jumper between ${a} and ${b} before continuing.`,
      shortFault,schematic,wires,seatedCount,connectedCount
    }
  }

  if(unseated.length){
    const part=unseated[0]
    return {
      type:'seat',
      partKey:part.key,
      partName:part.name,
      badge:`Mount ${seatedCount+1}/${schematic.parts.length}`,
      title:`Seat ${part.name} on the breadboard`,
      detail:`Drag ${part.name} onto its glowing gold breadboard ring (${part.pins}), or select it and choose Seat part.`,
      schematic,wires,seatedCount,connectedCount
    }
  }
  const missingWire=wires.find(w=>!w.connected)
  if(missingWire){
    return {
      type:'wire',
      wire:missingWire,
      badge:`Wire ${connectedCount+1}/${wires.length}`,
      title:`Connect ${missingWire.color}: ${missingWire.from} → ${missingWire.to}`,
      detail:`${missingWire.purpose}. Grab a ${missingWire.color} jumper and plug it between ${missingWire.from} and ${missingWire.to}.`,
      schematic,wires,seatedCount,connectedCount
    }
  }
  if(!rulePass){
    return {
      type:'sketch',
      badge:'Code',
      title:`Program ${project.file}`,
      detail:`All hardware is wired! Open Sketch and adjust the comparison and threshold so the sample readings pass.`,
      schematic,wires,seatedCount,connectedCount
    }
  }
  if(!tested){
    return {
      type:'test',
      badge:'Test',
      title:`Test your live ${project.title} circuit`,
      detail:project.actuator==='servo'&&stage>=1?'Lid opened! Now move the Hand slider to 50 cm or farther so it closes.':project.testHint,
      schematic,wires,seatedCount,connectedCount
    }
  }
  if(!built){
    return {
      type:'assemble',
      badge:'Build',
      title:`Assemble the real ${project.title}`,
      detail:`Circuit verified! Open the Assembly Bench to build the 8-part physical ${project.title}.`,
      schematic,wires,seatedCount,connectedCount
    }
  }
  return {
    type:'done',
    badge:'Done',
    title:`${project.title} complete`,
    detail:project.success,
    schematic,wires,seatedCount,connectedCount
  }
}

export function renderSchematicSvg(schematic,wires){
  const isBin=schematic.title.startsWith('Smart Bin')
  const isPlant=schematic.title.startsWith('Plant Alert')
  const nextWireId=wires.find(w=>!w.connected)?.id??null
  const rowH=isBin?26:32,top=44,h=Math.max(226,top+wires.length*rowH+20)
  const hasBus=wires.some(w=>/^[a-j]\d+$/.test(w.from))
  const leftLabel=hasBus?'UNO R3 / BUS':'UNO R3'

  const byId=Object.fromEntries(wires.map(w=>[w.id,w]))
  const stripColor=w=>w?.connected?w.hex:'#56899a'

  const rows=wires.map((w,i)=>{
    const y=top+i*rowH+rowH/2
    const isNext=w.id===nextWireId
    const stroke=w.connected?w.hex:isNext?'#ffd070':'#8db9c4'
    const dash=w.connected?'':'stroke-dasharray="5 4"'
    const mark=w.connected?'✓':'○'
    const badgeFill=w.connected?'#1a5440':isNext?'#5c4318':'#143342'
    const badgeStroke=w.connected?'#63d9a8':isNext?'#ffd070':w.hex
    const fromText=/^[a-j]\d+$/.test(w.from)?'Bus '+w.from:w.from
    return `<g>
      <circle cx="154" cy="${y}" r="4.5" fill="${w.hex}" stroke="#091f2b" stroke-width="1.6"/>
      <text x="142" y="${y+4}" text-anchor="end" fill="#e9f6f7" font-size="11" font-family="monospace" font-weight="bold">${fromText}</text>
      <line x1="160" y1="${y}" x2="416" y2="${y}" stroke="${stroke}" stroke-width="${w.connected?3.4:isNext?2.6:2}" ${dash} stroke-linecap="round"/>
      <rect x="242" y="${y-9.5}" width="92" height="19" rx="9.5" fill="${badgeFill}" stroke="${badgeStroke}" stroke-width="${isNext?1.6:1.1}"/>
      <circle cx="255" cy="${y}" r="3.6" fill="${w.hex}" stroke="#fff" stroke-width=".8"/>
      <text x="294" y="${y+3.5}" text-anchor="middle" fill="#fff8e6" font-size="10.5" font-family="monospace" font-weight="bold">${mark} ${w.color}</text>
      <circle cx="422" cy="${y}" r="4.5" fill="${w.hex}" stroke="#091f2b" stroke-width="1.6"/>
      <text x="434" y="${y+4}" text-anchor="start" fill="#ffdf95" font-size="11" font-family="monospace" font-weight="bold">${w.to}</text>
    </g>`
  }).join('')

  // Right-side visual circuit diagram inside the breadboard showing actual components & column strips
  let rightCircuit=''
  if(!isBin){
    const sigW=byId.sig,pwrW=byId.pwr,gndW=byId.gnd,retW=byId.ret,outW=byId.out
    const y0=top+rowH*.5,y1=top+rowH*1.5,y2=top+rowH*2.5,y3=top+rowH*3.5,y4=top+rowH*4.5
    const sensorTitle=isPlant?'SOIL PROBE':'LDR SENSOR'
    const sensorIcon=isPlant
      ?`<path d="M622 ${y1-10}v22m14-22v22" stroke="#f0c46c" stroke-width="3" stroke-linecap="round"/><rect x="615" y="${y1-16}" width="28" height="10" rx="3" fill="#17786d" stroke="#7de3d2" stroke-width="1.2"/>`
      :`<circle cx="629" cy="${y1}" r="14" fill="#d9a56f" stroke="#7d4a28" stroke-width="1.5"/><path d="M620 ${y1-6}h18m-18 4h18m-18 4h18m-18 4h18" stroke="#8f381c" stroke-width="1.8" stroke-linecap="round"/>`
    const outActive=outW?.connected&&retW?.connected
    const ledColor=outActive?'#ffb944':'#c9692c'
    rightCircuit=`
      <!-- Sensor module on columns 7, 8, 9 -->
      <line x1="464" y1="${y0}" x2="554" y2="${y0}" stroke="${stripColor(pwrW)}" stroke-width="2" opacity=".85"/>
      <line x1="464" y1="${y1}" x2="554" y2="${y1}" stroke="${stripColor(gndW)}" stroke-width="2" opacity=".85"/>
      <line x1="464" y1="${y2}" x2="554" y2="${y2}" stroke="${stripColor(sigW)}" stroke-width="2" opacity=".85"/>
      <rect x="554" y="${y0-12}" width="166" height="${y2-y0+24}" rx="8" fill="#0d4a5d" stroke="#6ccad8" stroke-width="1.4"/>
      <text x="564" y="${y0+4}" fill="#ffb39a" font-size="9.5" font-family="monospace" font-weight="bold">f7 VCC</text>
      <text x="564" y="${y1+4}" fill="#b9d6dc" font-size="9.5" font-family="monospace" font-weight="bold">f8 GND</text>
      <text x="564" y="${y2+4}" fill="#ffe08a" font-size="9.5" font-family="monospace" font-weight="bold">f9 AO</text>
      ${sensorIcon}
      <text x="676" y="${y1-2}" text-anchor="middle" fill="#e9f8fa" font-size="9.5" font-family="monospace" font-weight="bold">${sensorTitle}</text>
      <text x="676" y="${y1+11}" text-anchor="middle" fill="#9bd5de" font-size="8.5" font-family="monospace">cols 7–9</text>

      <!-- Series LED + 220Ω resistor path: a26 -> c26 [220Ω] c20 -> e20 [LED] e18 -> a18 -->
      <rect x="466" y="${y3-13}" width="254" height="${y4-y3+26}" rx="8" fill="#172c2a" stroke="#c8b48a88" stroke-width="1.2"/>
      <line x1="464" y1="${y3}" x2="510" y2="${y3}" stroke="${stripColor(retW)}" stroke-width="2"/>
      <line x1="464" y1="${y4}" x2="652" y2="${y4}" stroke="${stripColor(outW)}" stroke-width="2"/>
      <!-- LED at e18(-) .. e20(+) -->
      <circle cx="536" cy="${y3}" r="11" fill="${ledColor}" stroke="#ffe29a" stroke-width="1.4"/>
      <text x="536" y="${y3+3.5}" text-anchor="middle" fill="#23170d" font-size="9" font-family="monospace" font-weight="bold">LED</text>
      <text x="514" y="${y3-6}" text-anchor="end" fill="#a8c9cf" font-size="8.5" font-family="monospace">e18−</text>
      <text x="553" y="${y3-6}" text-anchor="start" fill="#ffe08a" font-size="8.5" font-family="monospace">+e20</text>
      <!-- Column 20 bus joining LED(+) e20 to Resistor c20 -->
      <path d="M547 ${y3} H586 V${y4} H612" fill="none" stroke="#ffcf70" stroke-width="1.8" stroke-dasharray="3 2"/>
      <text x="580" y="${(y3+y4)/2+4}" text-anchor="end" fill="#ffdf95" font-size="8.5" font-family="monospace">col 20</text>
      <!-- 220Ω resistor spanning c20 -> c26 -->
      <rect x="612" y="${y4-8}" width="48" height="16" rx="5" fill="#d9af77" stroke="#6b4b28" stroke-width="1.2"/>
      <rect x="621" y="${y4-8}" width="4" height="16" fill="#b42b19"/>
      <rect x="629" y="${y4-8}" width="4" height="16" fill="#b42b19"/>
      <rect x="637" y="${y4-8}" width="4" height="16" fill="#694326"/>
      <rect x="648" y="${y4-8}" width="4" height="16" fill="#eab94e"/>
      <text x="648" y="${y4-12}" text-anchor="middle" fill="#ffdf95" font-size="9" font-family="monospace" font-weight="bold">220Ω (c20–c26)</text>
      <text x="692" y="${y4+3}" text-anchor="middle" fill="#9de5c7" font-size="9" font-family="monospace">col 26</text>
    `
  }else{
    const y0=top+rowH*.5,y1=top+rowH*1.5,y2=top+rowH*2.5,y3=top+rowH*3.5
    const y4=top+rowH*4.5,y5=top+rowH*5.5,y6=top+rowH*6.5
    rightCircuit=`
      <!-- HC-SR04 on columns 7..10 -->
      <line x1="464" y1="${y0}" x2="548" y2="${y0}" stroke="${stripColor(byId.pwr)}" stroke-width="1.8"/>
      <line x1="464" y1="${y1}" x2="548" y2="${y1}" stroke="${stripColor(byId.gnd)}" stroke-width="1.8"/>
      <line x1="464" y1="${y2}" x2="548" y2="${y2}" stroke="${stripColor(byId.trig)}" stroke-width="1.8"/>
      <line x1="464" y1="${y3}" x2="548" y2="${y3}" stroke="${stripColor(byId.echo)}" stroke-width="1.8"/>
      <rect x="548" y="${y0-10}" width="172" height="${y3-y0+20}" rx="8" fill="#0d4a5d" stroke="#6ccad8" stroke-width="1.4"/>
      <text x="556" y="${y0+3.5}" fill="#ffb39a" font-size="9" font-family="monospace" font-weight="bold">f7 VCC</text>
      <text x="556" y="${y1+3.5}" fill="#b9d6dc" font-size="9" font-family="monospace" font-weight="bold">f8 GND</text>
      <text x="556" y="${y2+3.5}" fill="#8ecbff" font-size="9" font-family="monospace" font-weight="bold">f10 TRIG</text>
      <text x="556" y="${y3+3.5}" fill="#ffe08a" font-size="9" font-family="monospace" font-weight="bold">f9 ECHO</text>
      <circle cx="645" cy="${(y1+y2)/2-10}" r="12" fill="#233742" stroke="#b9d6dc" stroke-width="2"/>
      <circle cx="679" cy="${(y1+y2)/2-10}" r="12" fill="#233742" stroke="#b9d6dc" stroke-width="2"/>
      <text x="662" y="${y3-4}" text-anchor="middle" fill="#e9f8fa" font-size="9.5" font-family="monospace" font-weight="bold">HC-SR04</text>

      <!-- SG90 Lid Servo on e18 (GND), e19 (5V), e26 (SIG) -->
      <line x1="464" y1="${y4}" x2="548" y2="${y4}" stroke="${stripColor(byId.spwr)}" stroke-width="1.8"/>
      <line x1="464" y1="${y5}" x2="548" y2="${y5}" stroke="${stripColor(byId.sgnd)}" stroke-width="1.8"/>
      <line x1="464" y1="${y6}" x2="548" y2="${y6}" stroke="${stripColor(byId.sig)}" stroke-width="1.8"/>
      <rect x="548" y="${y4-10}" width="172" height="${y6-y4+20}" rx="8" fill="#4f2d15" stroke="#f0a054" stroke-width="1.4"/>
      <text x="556" y="${y4+3.5}" fill="#ffb39a" font-size="9" font-family="monospace" font-weight="bold">e19 5V</text>
      <text x="556" y="${y5+3.5}" fill="#c9d9dc" font-size="9" font-family="monospace" font-weight="bold">e18 GND</text>
      <text x="556" y="${y6+3.5}" fill="#8bf0c3" font-size="9" font-family="monospace" font-weight="bold">e26 SIG</text>
      <rect x="626" y="${y4+2}" width="78" height="${y6-y4-4}" rx="5" fill="#e67c27" stroke="#ffdf95" stroke-width="1.2"/>
      <text x="665" y="${y5+1}" text-anchor="middle" fill="#231408" font-size="9.5" font-family="monospace" font-weight="bold">LID SERVO</text>
      <text x="665" y="${y5+13}" text-anchor="middle" fill="#3a200c" font-size="8.5" font-family="monospace">0° ↔ 80°</text>
    `
  }

  return `<svg viewBox="0 0 744 ${h}" role="img" aria-label="${schematic.title}">
    <!-- Left: Arduino Uno R3 silhouette -->
    <rect x="18" y="10" width="142" height="${h-20}" rx="10" fill="#0b556a" stroke="#68cbd7" stroke-width="1.6"/>
    <rect x="8" y="42" width="16" height="34" rx="3" fill="#adb8bd" stroke="#2c3e47" stroke-width="1.2"/>
    <rect x="34" y="${h-52}" width="54" height="22" rx="3" fill="#18272e" stroke="#62909c" stroke-width="1"/>
    <text x="61" y="${h-38}" text-anchor="middle" fill="#9bc2cc" font-size="7.5" font-family="monospace">328P</text>
    <text x="89" y="30" text-anchor="middle" fill="#eaf8fa" font-size="11.5" font-family="monospace" font-weight="bold">${leftLabel}</text>

    <!-- Right: Breadboard with real strips & component schematic -->
    <rect x="416" y="10" width="318" height="${h-20}" rx="10" fill="#152b35" stroke="#dfcaa0" stroke-width="1.6"/>
    <text x="575" y="30" text-anchor="middle" fill="#ffdf95" font-size="11.5" font-family="monospace" font-weight="bold">BREADBOARD · CIRCUIT MAP</text>
    ${rightCircuit}
    ${rows}
  </svg>`
}
