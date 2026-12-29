export const spares=[
  ['Blue',0x419aff],['Orange',0xff7827],['Violet',0xb284ff],
  ['White',0xfff6dd],['Pink',0xff729a],['Teal',0x34dad6]
]

export function inventory(kit){
  const used=new Set(kit.leads.map(([name])=>name))
  return [...kit.leads,...spares.filter(([name])=>!used.has(name))]
}
