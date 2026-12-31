export function missing(parts,placed,i){
  return parts[i].needs.find(n=>!placed.includes(n))
}
export function fits(parts,placed,i,distance,radius){
  return !placed.includes(i)&&missing(parts,placed,i)===undefined&&distance<=radius
}
