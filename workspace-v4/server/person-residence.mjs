export const RESIDENCE_FIELDS=Object.freeze(["homeAddress","homeCity","homeCityOther"]);
export const RESIDENCE_CITIES=Object.freeze(["","Kaunas","Vilnius","Kauno rajonas","Kitas"]);
function field(v,max){
 if(v===undefined||v===null)return "";
 if(typeof v!=="string"||v.trim().length>max||/[\u0000-\u001f\u007f]/.test(v))throw Error("PERSON_RESIDENCE_INVALID");
 return v.trim();
}
// Missing fields from an older client preserve the existing residence; explicit empty strings clear it.
export function validateResidence(input,previous=null){
 const read=k=>Object.hasOwn(input,k)?input[k]:previous?.[k];
 const homeAddress=field(read("homeAddress"),240),homeCity=field(read("homeCity"),32);
 if(!RESIDENCE_CITIES.includes(homeCity))throw Error("PERSON_RESIDENCE_INVALID");
 const other=field(read("homeCityOther"),100),homeCityOther=homeCity==="Kitas"?other:"";
 if(homeCity==="Kitas"&&!homeCityOther)throw Error("PERSON_RESIDENCE_INVALID");
 return {...(homeAddress?{homeAddress}:{}),...(homeCity?{homeCity}:{}),...(homeCityOther?{homeCityOther}:{})};
}
export function withoutResidence(data){return Object.fromEntries(Object.entries(data).filter(([k])=>!RESIDENCE_FIELDS.includes(k)));}
