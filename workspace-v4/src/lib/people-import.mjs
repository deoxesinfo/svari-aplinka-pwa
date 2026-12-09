// Only two columns; no real employee data in source. Exact job title retained.
export function parsePeopleImport(text){
 if(typeof text!=="string"||text.length>12000)throw Error("Sąrašas per ilgas.");
 const rows=[],seen=new Set();
 for(const raw of text.split(/\r?\n/)){
  const line=raw.trim();if(!line)continue;
  const cells=line.split(line.includes("\t")?"\t":";").map(s=>s.trim().normalize("NFC"));
  if(cells.length!==2||!cells[0]||!cells[1]||cells[0].length>150||cells[1].length>100)throw Error("Kiekvienoje eilutėje reikia vardo, pavardės ir pareigų (du stulpeliai).");
  const [name,positionTitle]=cells,key=name.toLocaleLowerCase("lt"),title=positionTitle.toLocaleLowerCase("lt");
  if(seen.has(key))throw Error("Sąraše pasikartoja: "+name);
  seen.add(key);
  const position=title.includes("valytoj")&&title.includes("kiemsarg")?"valytojas_kiemsargis":title.startsWith("valytoj")?"valytojas":title.startsWith("kiemsarg")?"kiemsargis":title.startsWith("vadybinink")?"vadybininkas":"kita";
  rows.push({name,positionTitle,position,role:position==="vadybininkas"?"vadybininkas":"darbuotojas",showPersonnelGroup:position!=="kita",status:"aktyvus"});
 }
 if(rows.length>100)throw Error("Vienu importu galima įtraukti iki 100 darbuotojų.");
 return rows;
}
