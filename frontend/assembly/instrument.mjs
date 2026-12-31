// Teaching model, not a universal conversion from ADC counts to soil water content.
export const probe=(raw,depth=100)=>Math.round(raw*Math.min(1,Math.max(0,depth/65)))
export const shaft=(fraction,travel=80)=>Math.round(Math.min(travel,80*fraction))
