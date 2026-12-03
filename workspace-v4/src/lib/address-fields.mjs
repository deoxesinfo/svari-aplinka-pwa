// Keep the existing combined street/city storage and GPS identity. No bulk migration.
export function splitStreet(value){const s=String(value??"");const m=s.match(/^(.*?)\s+(\d+[\p{L}]?(?:[\/-]\d+[\p{L}]?)?(?:–\d+[\p{L}]?)?)$/u);return m&&m[1].trim()?{street:m[1],number:m[2]}:{street:s,number:""};}
export function joinStreet(street,number){return [street.trim(),number.trim()].filter(Boolean).join(" ");}
export function cityFields(city){if(["Kaunas","Vilnius"].includes(city))return {choice:city,custom:""};if(city==="Kauno rajonas")return {choice:city,custom:""};if(city.endsWith(", Kauno rajonas"))return {choice:"Kauno rajonas",custom:city.slice(0,-", Kauno rajonas".length)};return {choice:"Kitas",custom:city};}
export function joinCity(choice,custom){return choice==="Kitas"?custom.trim():choice==="Kauno rajonas"&&custom.trim()?custom.trim()+", Kauno rajonas":choice;}

// Retain legacy counts outside the new standard options rather than truncating stored data.
export function entranceOptions(existing){const values=Array.from({length:11},(_,i)=>i);if(Number.isSafeInteger(existing)&&existing>10)values.push(existing);return values;}
export function entranceFieldsForSave(type,choice,code,existing){
 // Territory fields are not applicable. Preserve previously stored values on edit, not hidden draft changes.
 if(type==="teritorija")return {entrances:existing?.entrances??0,accessCode:existing?.accessCode??""};
 if(typeof choice!=="string"||!/^\d+$/.test(choice))return null;
 const n=Number(choice);if(!entranceOptions(existing?.entrances).includes(n))return null;
 return {entrances:n,accessCode:code};
}
