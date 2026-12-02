// Keep the existing combined street/city storage and GPS identity. No bulk migration.
export function splitStreet(value){const s=String(value??"");const m=s.match(/^(.*?)\s+(\d+[\p{L}]?(?:[\/-]\d+[\p{L}]?)?(?:–\d+[\p{L}]?)?)$/u);return m&&m[1].trim()?{street:m[1],number:m[2]}:{street:s,number:""};}
export function joinStreet(street,number){return [street.trim(),number.trim()].filter(Boolean).join(" ");}
export function cityFields(city){if(["Kaunas","Vilnius"].includes(city))return {choice:city,custom:""};if(city==="Kauno rajonas")return {choice:city,custom:""};if(city.endsWith(", Kauno rajonas"))return {choice:"Kauno rajonas",custom:city.slice(0,-", Kauno rajonas".length)};return {choice:"Kitas",custom:city};}
export function joinCity(choice,custom){return choice==="Kitas"?custom.trim():choice==="Kauno rajonas"&&custom.trim()?custom.trim()+", Kauno rajonas":choice;}
