// The two bridge jumpers share power and ground between the modules.
export const leads=[
  ['Yellow',0xffb614,'D8','j9',-.16,2.84],
  ['Red',0xf34222,'5V','j7',.93,2.65],
  ['Black',0x262731,'GND2','j8',.53,2.4],
  ['Green',0x1cb790,'D4','a26',-1.3,2.88],
  ['Grey',0x41414a,'h8','a18',.58,2.45],
  ['Blue',0x419aff,'D7','j10',-.52,2.93],
  ['Orange',0xff7827,'h7','a19',.83,2.65]
]
export const contacts={
  supply:'f7',ground:'f8',signal:'f9',trigger:'f10',triggerPin:'D7',
  output:'e26',return:'e18',driveSupply:'e19',device:'Servo'
}
