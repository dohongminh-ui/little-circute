// Draw the educational fixture locally. Wires indicate signal roles, not routable nets.
const repeat = (n, draw) => Array.from({length:n},(_,i)=>draw(i)).join('')
function header(x,y,n) {
  return `<g transform="translate(${x} ${y})"><rect width="${n*11}" height="12" rx="2" fill="#101f21"/>
    ${repeat(n,i=>`<rect x="${3+i*11}" y="3" width="5" height="5" fill="#081113" stroke="#817c62"/>`)}</g>`
}

export const drawing = `<svg viewBox="0 0 480 262" role="img" aria-label="Simplified virtual Uno with light sensor and LED">
<defs>
  <linearGradient id="pcb" x2=".7" y2="1"><stop stop-color="#228c86"/><stop offset="1" stop-color="#0b5556"/></linearGradient>
  <linearGradient id="metal" x2="0" y2="1"><stop stop-color="#888e8b"/><stop offset=".15" stop-color="#fffefa"/><stop offset=".7" stop-color="#bbbdb2"/><stop offset="1" stop-color="#888"/></linearGradient>
  <radialGradient id="glass" cx=".35" cy=".22" r=".85"><stop stop-color="#fff5c2"/><stop offset=".35" stop-color="#ffb834"/><stop offset="1" stop-color="#cc541b"/></radialGradient>
  <radialGradient id="glow"><stop stop-color="#ffffc3"/><stop offset=".5" stop-color="#ffc72a" stop-opacity=".65"/><stop offset="1" stop-color="#fba700" stop-opacity="0"/></radialGradient>
  <pattern id="holes" width="10" height="10" patternUnits="userSpaceOnUse"><rect x="3" y="3" width="4" height="4" fill="#999585" rx="1"/><path d="M3 7V3h4" fill="none" stroke="#635d52"/></pattern>
  <filter id="shadow" x="-30%" width="170%" height="160%"><feDropShadow dx="1" dy="5" stdDeviation="4" flood-color="#3f321c" flood-opacity=".26"/></filter>
</defs>
<g filter="url(#shadow)">
<path d="M42 48H246L261 63V201L248 214H42Z" fill="#073e3c" stroke="#073e3c" stroke-width="6"/>
<path d="M42 45H246L261 60V198L248 211H42Z" fill="url(#pcb)" stroke="#47a89c" stroke-width="2"/>
<g stroke="#79c0a4" fill="none" opacity=".45">${repeat(8,i=>`<path d="M${100+i*8} 62v${10+i*3}l30 25v60M${230-i*9} 196v-28l-12-12v-30"/>`)}</g>
${[[52,55],[52,201],[248,67],[249,189]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="5" fill="#273b36" stroke="#dad6b6" stroke-width="2"/>`).join('')}
${header(65,49,8)}${header(159,49,7)}${header(86,195,7)}${header(174,195,6)}
<g font-family="monospace" fill="#f6f8db" font-size="7"><text x="76" y="71">G 13 12 11 10 9 8</text><text x="166" y="71">7 6 5 4 3 2 1 0</text>
<text x="183" y="191">ANALOG IN</text><text x="104" y="191">POWER</text></g>
<rect x="24" y="78" width="54" height="43" fill="url(#metal)" stroke="#7d8177" rx="3"/>
<path d="M31 79v41M63 79v41" stroke="#888d84"/><path d="M45 84h10v5H45zM45 110h10v5H45z" fill="#636967"/>
<rect x="31" y="157" width="49" height="32" rx="4" fill="#142426"/><path d="M36 158v30M42 160v25M53 162h20" stroke="#445050" stroke-width="3"/>
<rect x="80" y="89" width="21" height="21" rx="2" fill="#172728" transform="rotate(45 90 99)"/>
<rect x="48" y="129" width="18" height="17" fill="url(#metal)" rx="3"/><circle cx="57" cy="137" r="6" fill="#bd503c"/>
${repeat(14,i=>`<rect x="${122+i*8}" y="134" width="4" height="40" fill="url(#metal)"/>`)}
<rect x="117" y="139" width="118" height="30" rx="3" fill="#172322" stroke="#0b1718" stroke-width="2"/>
<circle cx="126" cy="146" r="2" fill="#616967"/><text x="141" y="157" font-size="9" fill="#a2ada5" font-family="monospace">ATMEGA328P</text>
<g fill="#e4f3e4" font-family="monospace"><text x="126" y="105" font-size="25" font-weight="bold" letter-spacing="2">UNO</text><text x="183" y="104" font-size="10">R3</text><text x="128" y="119" font-size="7" letter-spacing="1">LITTLE CIRCUIT</text></g>
${repeat(2,i=>`<circle cx="97" cy="${148+i*22}" r="9" fill="url(#metal)" stroke="#253233" stroke-width="3"/>`)}
<rect x="216" y="91" width="10" height="5" fill="#c4fd86"/><rect x="216" y="103" width="10" height="5" fill="#fbc267"/>
<rect x="314" y="41" width="139" height="180" rx="10" fill="#b7af9d"/>
<rect x="314" y="36" width="139" height="180" rx="10" fill="#fffdf3" stroke="#c9c5b3"/>
<path d="M328 46v160M440 46v160" stroke="#de7d68" stroke-width="2"/><path d="M333 46v160M435 46v160" stroke="#79a4be" stroke-width="2"/>
<path fill="url(#holes)" d="M340 50h40v150h-40zM390 50h40v150h-40z"/><rect x="381" y="40" width="8" height="172" fill="#e8e5d9"/>
</g>
<g fill="none" stroke-width="5" stroke-linecap="round">
<path d="M132 55V37Q132 15 154 15H323Q345 15 345 37V85H375" stroke="#cb7920"/>
<path d="M113 201V223Q113 244 137 244H410Q425 244 425 225V85H395" stroke="#30463f"/>
<path d="M180 201V218Q180 230 194 230H325Q345 230 345 210V165H370" stroke="#258571"/>
<path d="M395 165H425" stroke="#30463f"/>
</g>
<g fill="#262a23">${[[132,55],[113,201],[180,201],[345,85],[345,165],[425,85]].map(([x,y])=>`<rect x="${x-4}" y="${y-6}" width="8" height="12" rx="2"/>`).join('')}</g>
<path d="M375 85V67h20V85" stroke="#8d8a81" stroke-width="4" fill="none"/>
<path d="M370 75V59a15 15 0 0 1 30 0v16Z" fill="url(#glass)" stroke="#a45d2f"/><rect x="367" y="70" width="36" height="7" rx="3" fill="#de7626"/>
<circle id="halo" cx="385" cy="60" r="54" fill="url(#glow)" opacity="0"/>
<path d="M375 62q0-12 8-12" stroke="#fff9d1" stroke-width="4" fill="none" stroke-linecap="round"/>
<circle cx="385" cy="165" r="19" fill="#b77047" stroke="#7d522e" stroke-width="2"/>
<path d="M366 165h7v-8q0-6 5-6t4 6v15q0 6 4 6t4-6v-15q0-5 4-5t4 5v8h6" stroke="#ffdf9f" fill="none" stroke-width="3"/>
<g font-family="monospace" font-size="12" font-weight="bold" fill="#fff" text-anchor="middle">
<rect x="272" y="67" width="33" height="22" rx="5" fill="#865320"/><text id="ledLabel" x="288" y="82">D9</text>
<rect x="272" y="152" width="33" height="22" rx="5" fill="#205c4c"/><text id="sensorLabel" x="288" y="167">A0</text></g>
</svg>`
