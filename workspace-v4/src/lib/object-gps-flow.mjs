// One policy, no user or job flag, no continuous location subscription.
export async function locationForObject(address,locate,validate){
 if(address?.gpsProtectionEnabled!==true)return null;
 if(typeof locate!=="function"||typeof validate!=="function")throw Error("GPS_UNAVAILABLE");
 const position=await locate();
 await validate(position);
 return position;
}
export function gpsHelpCode(error){
 const code=typeof error==="string"?error:error?.code??error?.message;
 if(code===1||code==="GPS_PERMISSION_DENIED")return "GPS_PERMISSION_DENIED";
 if(code===2||code==="GPS_POSITION_UNAVAILABLE")return "GPS_POSITION_UNAVAILABLE";
 if(code===3||code==="GPS_TIMEOUT")return "GPS_TIMEOUT";
 if(["GPS_UNAVAILABLE","GPS_OUTSIDE_RADIUS","GPS_ACCURACY_LOW","GPS_OBJECT_PIN_REQUIRED","GPS_POSITION_INVALID"].includes(code))return code;
 return "GPS_POSITION_UNAVAILABLE";
}
export const GPS_HELP=Object.freeze({
 GPS_PERMISSION_DENIED:"Vietos leidimas nesuteiktas. Įjunkite vietos nustatymą ir suteikite leidimą šiai svetainei.",
 GPS_POSITION_UNAVAILABLE:"Telefono vietos nustatyti nepavyko. Patikrinkite GPS, internetą ir bandykite lauke.",
 GPS_TIMEOUT:"Vietos nustatymas užtruko per ilgai. Bandykite dar kartą arčiau objekto.",
 GPS_UNAVAILABLE:"Šiame įrenginyje vietos nustatymas nepasiekiamas. Atidarykite programėlę Safari arba Chrome.",
 GPS_OUTSIDE_RADIUS:"Esate per toli nuo objekto. Prieikite arčiau patvirtintos vietos (iki 50 m).",
 GPS_ACCURACY_LOW:"Telefono vietos tikslumas per mažas. Įjunkite tikslią vietą ir bandykite lauke.",
 GPS_OBJECT_PIN_REQUIRED:"Objekto vieta dar nepatvirtinta. Kreipkitės į administratorių.",
 GPS_POSITION_INVALID:"Telefonas pateikė netinkamus vietos duomenis. Bandykite iš naujo."
});
