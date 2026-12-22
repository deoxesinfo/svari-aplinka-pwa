// Pakeitimų žurnalas. Kiekvieną patvirtintą kūrimo etapą būtina įrašyti čia.
// Kodas GitHub – vienintelis patikimas pakeitimų istorijos šaltinis.
// Naują įrašą dėkite sąrašo pradžioje ir atnaujinkite planuojamų darbų būsenas.
export type ChangeEntry = {
  date: string; version: string; title: string; details: string[];
  commits?: string[]; category: "funkcija" | "taisymas" | "infrastruktūra" | "planas";
};
export type PlannedEntry = { title: string; summary: string; status: "Laukia" | "Vėlesnis etapas"; stage: string };

export const LEGACY_CHANGELOG: ChangeEntry[] = [
  {date:"2026-10-29",version:"V2.3.26",category:"taisymas",
   title:"Nepasirinkta personalo grupė ir pareigos, be nereikalingų etikečių",
   details:[
    "Redaguojant ar kuriant personalo profilį, laukuose „Personalo grupė“ ir „Pareigos“ yra naujas pasirinkimas „Nepasirinkta“.",
    "Pasirinkus „Nepasirinkta“, atitinkama bendrinė etiketė darbuotojo kortelėje nerodoma; tikslus pareigų pavadinimas, jei įrašytas, toliau matomas.",
    "Tuščios reikšmės išsaugomos per programėlės įprastą Supabase sinchronizavimą, todėl redaguojant profilį pasirinkimai neatsistato automatiškai.",
    "Personalo grupės etiketės slėpimas nepakeičia vidinio darbo organizavimo vaidmens ar Supabase prisijungimo teisių.",
    "Esami darbuotojų kodai, darbo pradžios datos, nuotraukos, archyvas, darbai ir darbo laikotarpių istorija nekeičiami."
   ],commits:[]},


  {date:"2026-10-29",version:"V2.3.25",category:"funkcija",
   title:"Personalo kortelėse – darbuotojų kodai ir tikslios pareigos",
   details:[
    "Pridėtas neprivalomas darbuotojo kodo laukas: kodai išsaugomi kaip tekstas, todėl išlieka nuliai pradžioje.",
    "Pridėtas tikslių pareigų pavadinimas, kad personalo kortelėse būtų matomos originalios pareigos, o ne vien bendroji kategorija.",
    "Darbuotojo kodą ir pareigas galima peržiūrėti, redaguoti ir naudoti paieškoje; atliekama kodo unikalumo patikra.",
    "Darbo pradžios datos ir darbo laikotarpių istorija išsaugomos; esamų archyvuotų profilių ir Supabase schemos nekeista.",
    "11 darbuotojų duomenų importavimas iš pateiktos lentelės atliekamas atskirai tiesiogiai Supabase; darbuotojų asmens duomenys nėra įrašomi į GitHub."
   ],commits:[]},


  {date:"2026-10-20",version:"V2.3.24",category:"taisymas",
   title:"Vienodos puslapių antraštės ir pranešimų lygiavimas telefone bei kompiuteryje",
   details:[
    "Apžvalgos, Darbų, Kalendoriaus, Adresų, Nuotraukų ir kitų programėlės puslapių pavadinimai sulygiuoti su „Pranešimai“ mygtuku vienoje viršutinėje eilutėje.",
    "Antraštės suvienodintos naudojant vieną bendrą PageHeader komponentą; pašalinta atskira pranešimų eilutė virš kitų puslapių.",
    "„Naujas darbas“ ir kiti puslapio veiksmai rodomi žemiau pavadinimo, ilgų pavadinimų tekstas telpa mobiliajame ekrane.",
    "Darbų, adresų, pranešimų, prisijungimų, Supabase struktūros, nuotraukų ir Cloudflare R2 funkcijos nekeistos. Vizualinį rezultatą iPhone reikia patvirtinti įrenginyje."
   ],commits:[]},

  {date:"2026-10-20",version:"V2.3.23",category:"taisymas",
   title:"Aiškus darbo redagavimas ir grąžinamas pašalinimas, kompaktiškesnė žinučių šiukšlinė, kelių pranešimų pasirinkimas",
   details:[
    "Darbo patikros ir istorijos skiltyje nebėra dviprasmiškų „Redaguoti“ ir „Ištrinti“ mygtukų. Jie perkelti į atskirą „Darbo valdymas“ bloką: žalias „Redaguoti šį darbą“ ir raudonas „Pašalinti šį darbą“.",
    "Trinimo patvirtinime aiškiai nurodomas konkretus darbas ir adresas. Išsaugomas adresas, kiti darbai, nuotraukos, komentarai ir darbų istorija.",
    "Administratoriui prie „Darbai“ pridėtas „Pašalinti darbai“ peržiūros ir atkūrimo pasirinkimas: atstatomas tas pats įrašas, nekuriamas dublikatas.",
    "Pranešimų šiukšlinėje pašalintas pasikartojantis „Ištrinti visam laikui“ iš kiekvienos kortelės; prie jos liko „Atkurti“. Galutinis trynimas vyksta per viršutinę pažymėtų pranešimų juostą, tik po patvirtinimo.",
    "Gautų pranešimų sąraše pridėti atskiri žymimieji langeliai, „Pažymėti visus“ ir „Į šiukšlinę (X)“. Pažymėti kelis ir perkelti įmanoma tik po papildomo patvirtinimo. Esamas vienos žinutės SWIPE į kairę išsaugotas.",
    "Jokių esamų nuotraukų, darbų, adresų ar žinučių automatiškai netrynėme. Rolių, Cloudflare R2 ir Supabase duomenų struktūros nekeitėme."
   ],commits:[]},

  {date:"2026-10-20",version:"V2.3.22",category:"funkcija",
   title:"Vienoda apžvalgos antraštė, atskirti datų laukai, pranešimų šiukšlinė ir žalios temos užkrovimas",
   details:[
    "Apžvalgos pavadinimas ir „Pranešimai“ išdėstyti vienoje horizontalioje eilutėje; naujo darbo mygtukas paliktas žemiau.",
    "Analitikos datų „Nuo“ / „Iki“ laukai iPhone turi atskirą 12–16 px tarpą ir ribotą išdėstymo plotį, kad susiliesti negalėtų.",
    "Gautuose pranešimuose šiukšlinė atidaroma maža ikona (neužima naujos šoninio meniu vietos). Braukimas į kairę leidžia pranešimą perkelti į šiukšlinę.",
    "Šiukšlinėje galima atkurti vieną pranešimą, pažymėti kelis arba po aiškaus papildomo patvirtinimo galutinai ištrinti tik savo gavėjo kopiją. Automatinio trynimo nėra.",
    "Galutinis trynimas fiziškai pašalina konkretaus gavėjo Supabase žinutės įrašą bei jo atsakymo tekstą; kitų gavėjų kopijos nekeičiamos. Siuntėjo originalas ir minimalus administratoriaus būsenų auditas lieka.",
    "Paskyros tikrinimas, įmonės duomenų įkėlimas ir bendras programėlės kraunama ekranas naudoja vienodą centruotą žalią sukimosi indikatorių. Užtrukus ilgiau nei 20 s pasirodo „Bandyti dar kartą“.",
    "Nuotraukos, R2, darbuotojų rolės, esami darbai ir darbo istorija nekeičiami."
   ],commits:[]},

  {date:"2026-10-20",version:"V2.3.21",category:"funkcija",
   title:"Darbuotojų kontaktai, pranešimų atsakymai, darbų kortelės, analitika ir išsamus auditas",
   details:[
    "Darbuotojo profilyje pridėtas neprivalomas telefono numeris su skambinimo nuoroda; redaguojant, archyvuojant ir grąžinant darbuotoją numeris išsaugomas.",
    "iPhone darbo pradžios ir pabaigos datos vertikaliai centruojamos, darbo pabaigos X išvalymo funkcija išsaugota.",
    "Darbuotojas gali vieną kartą atsakyti trumpu tekstu (iki 300 simbolių) į asmeninę žinutę. Administratorius mato atsakymą ir laiką.",
    "Gautų pranešimų braukimas į kairę atveria pašalinimo veiksmą. Tik po patvirtinimo žinutė paslepiama gavėjui; galima atkurti, o administratoriaus istorija lieka.",
    "Skubaus vėluojančio darbo oranžinė juosta tęsiasi iki kortelės apačios, apimdama navigacijos mygtuką; rėmelis lieka vientisas.",
    "Analitikos diagramų atvaizdavimas pakeistas į iPhone stabilų, pagal tikras datas generuojamą SVG; neturint duomenų rodomas aiškus paaiškinimas. Datų laukai atskirti tarpais.",
    "Supabase darbų įvykių žurnalas nuo šiol fiksuoja saugių laukų ankstesnes ir naujas reikšmes. Administratoriui galima išskleisti įvykį, matyti dabartinį susijusį darbą ir atidaryti jį. Seniems įrašams neišgalvojami duomenys.",
    "Nuotraukų, darbų, pranešimų istorija ir esamos rolės nekeistos; jokio automatinio trynimo."
   ],commits:[]},
  {date:"2026-10-19",version:"V2.3.12",category:"taisymas",
   title:"2000 px nuotraukų R2 API suderinamumas",
   details:[
    "Ištaisyta 400 INVALID_DIMENSIONS: V2.3.11 galėjo sukurti 1800–2000 px vaizdą, o Cloudflare Worker klaidingai atmesdavo viską virš 1600 px.",
    "Serverio leidžiama kraštinė padidinta iki 2000 px, paliekant 3 MiB pilnos nuotraukos ir 512 KiB miniatiūros ribas, 15 nuotraukų darbui bei JWT/RLS/GPS apsaugą.",
    "Automatiniai testai tikrina 2000 px horizontalius ir vertikalius vaizdus ir atmeta 2001 px be DB/R2 įrašymo.",
    "Programėlėje tiksliai nurodyta adaptyvi 1600–2000 px raiška.",
    "Ankstesnės trys nuotraukos Supabase metaduomenų bazėje išlikusios ir priskirtos vienam darbui; fizinis R2 failų egzistavimas atskirai nepatvirtintas.",
    "Saugyklos statistika ir senų nuotraukų trynimas nėra aktyvuoti – prieš tai reikia atskiro galutinio patvirtinimo."
   ],commits:[]},
  {date:"2026-10-19",version:"V2.3.11",category:"funkcija",
   title:"Išmanesnis nuotraukų raiškos ir R2 vietos optimizavimas",
   details:[
    "Testuota 1600, 1800 ir 2000 px WebP/JPEG kokybė su sintetiniu tekstūruoto paviršiaus vaizdu. Tikrų telefonų nuotraukų rezultatai gali skirtis.",
    "Programėlė bando 2000 px WebP (JPEG atsarginis variantas), kai tai neviršija 35% didesnio failo dydžio už 1600 px bazinį ar 1,6 MiB. Kitu atveju – 1800 arba 1600 px.",
    "Įkėlimas laikosi R2 3 MiB ir miniatiūros 512 KiB limitų, iPhone JPEG atsarginis kodavimas išsaugotas.",
    "Cloudflare Worker saugo įkėlusio naudotojo ID; darbuotojo užbaigimo auditui naudojamos tik jo paties įkeltos GPS nuotraukos.",
    "Jokių mokamų Google Places API neintegruota. Adresų tikrinimas lieka rankinis su žemėlapiu.",
    "Po publikavimo reikalingas realus vienos iPhone/Android nuotraukos kokybės patikrinimas."
   ],commits:[]},
  {date:"2026-10-19",version:"V2.3.10",category:"funkcija",
    title:"Šiandien / Atlikti / Visi darbai ir GPS fotografavimas be sesijos limito",
    details:[
      "Darbų skiltyje trys skirtukai: šiandienos neatlikti (įskaitant ankstesnių dienų nebaigtus), atlikti su datų filtrais, visi darbai; archyvas išsaugotas.",
      "Užbaigti darbai automatiškai atsiranda „Atlikti“ skiltyje. Administratorius išlaiko visų darbų istoriją.",
      "iOS/Android vietos leidimai tikrinami automatiškai; jei GPS išjungtas, pateikiami konkretūs nustatymų nurodymai.",
      "GPS sesijų ir laikmačio nėra: kiekvienam GPS apsaugotam fotografavimui ir darbo užbaigimui prašoma naujų telefono koordinačių; serveris tikrina 30/50/100 m spindulį.",
      "Darbuotojams ruošiama priskirtų darbų ir nuotraukų prieiga su Supabase RLS; tik administratoriui GPS išimtys su priežastimi.",
      "R2 registruoja GPS patikros rezultatą ir serverio įkėlimo laiką, nekaupia žalių telefono koordinačių; tikslių dublikatų kontrolė SHA-256.",
      "Naršyklės GPS ar kamera nėra 100% nuo techninio klastojimo apsaugotas įrodymas. Darbuotojų paskyros dar neįvestos, todėl darbuotojo telefono bandymas būtinas jas priskyrus."
    ],commits:[]},
  {date:"2026-10-19",version:"V2.2.10",category:"taisymas",
    title:"R2 fotografavimo serverio klaidos taisymas",
    details:[
      "Cloudflare žurnaluose nustatyta 500 INTERNAL_ERROR priežastis: Supabase subužklausa su redirect:error sukelia TypeError dar prieš išsaugant nuotrauką.",
      "Worker Supabase užklausoms naudoja redirect:manual, kaip patvirtinta gyvu ES Cloudflare Worker testu; tikrus 3xx peradresavimus atmeta ir neperduoda JWT kitam domenui.",
      "Pašalinta laikina vieša egress diagnostikos užklausa. Darbų, naudotojų ir nuotraukų duomenys nekeičiami.",
      "Pirmasis tikras iPhone nuotraukos išsaugojimas turi būti patvirtintas atskirai po diegimo."
    ],commits:[]},
  {date:"2026-10-19",version:"V2.2.9",category:"taisymas",
    title:"iPhone fotografavimo ir R2 įkėlimo klaidų taisymas",
    details:[
      "Mobiliajame telefone R2 nuotraukų įkėlimo klaidos nebeslepiamos po bendru pranešimu: matomas serverio HTTP kodas arba konkreti nuotraukos apdorojimo klaida.",
      "iOS/WebKit pirmiausia koduoja kamerų nuotraukas JPEG, kuris priimamas privačiame R2 API; alternatyviai palaikomas WebP. Bandomas ir atsarginis natyvaus atvaizdo dekoderis.",
      "Nepavykus debesijos įkėlimui vienu pasirinkimu daugiau failų automatiškai nebesiunčiama; išsaugoti originalios nuotraukos be apdorojimo draudžiama.",
      "Cloudflare Worker diagnostikai serveris registruoja tik saugius klaidos etapus, HTTP kodus ir klaidų tipus – be vartotojų duomenų, JWT ir nuotraukų.",
      "Faktinis pirmos nuotraukos išsaugojimas dar turi būti patvirtintas po publikavimo; Supabase ir esamų nuotraukų įrašai šiuo taisymu nekeičiami."
    ],commits:[]},
  {date:"2026-10-19",version:"V2.2.8",category:"infrastruktūra",
    title:"Privati R2 darbų nuotraukų saugykla ir fotografavimas PWA",
    details:[
      "Saugus Worker API su Supabase JWT ir RLS, privačiu ES R2 binding, failų dydžio/parašo patikra, serveriniais failų keliais ir klaidų atkūrimu.",
      "Administratoriaus debesijos režime: fotografavimas ir įkėlimas darbo kortelėje, galerija su privačiu R2 peržiūros API, nuotraukų žymos, 15 nuotraukų / darbui, iki 5 failų vienu pasirinkimu.",
      "GPS apsaugoti darbai, adreso nuotraukos be darbo ir darbuotojo paskyros dar nepalaikomi – iki atskiros serverinės GPS/autorizacijos plėtros. Nuotraukų trynimas R2 išjungtas.",
      "Supabase DB STEP 1 jau įdiegtas – daugiausia 15 nuotraukų vienam darbui; DELETE politika nepakeista.",
      "PWA įkėlimo / peržiūros kodas DRAFT šakoje paruoštas; pagal nutylėjimą CLOUD_R2_PHOTOS_READY=false. Tik specialus VITE_SA_R2_PILOT=admin-one-photo build su konkrečiu VITE_SA_R2_PILOT_JOB_ID atveria vieno darbo UI; PWA Deploy nebuvo.",
      "GPS saugomų objektų, darbuotojų įkėlimo ir nuotraukų trynimo aktyvavimas atidėtas iki serverinių prieigos taisyklių ir realių įrenginių testų.",
      "GitHub CI vykdo PWA Build, Vitest ir Worker API testus. Instrukcija: cloudflare/CLOUDFLARE_SETUP_LT.md.",
      "Vienos administratoriaus nuotraukos PILOT DRAFT: atskirai ribojami organizacijos/admin/darbo UUID, dvigubas ENABLE_UPLOADS ir PILOT_ENABLED užraktas, atomarinė R2 If-None-Match rezervacija neleidžia įkelti dviejų nuotraukų net lygiagrečiai.",
      "Po pilotinės rezervacijos klaidos automatiniai bandymai draudžiami; R2/DB/PWA nuotraukų duomenys nekeisti. Cloudflare Worker saugiai atnaujintas per GitHub Actions; ENABLE_UPLOADS=false ir PILOT_ENABLED=false, R2 EU jurisdikcija patvirtinta.",
      "2026-10-19: po nesėkmingo 500 nuotraukos bandymo įdiegtas etapinis Worker klaidų klasifikavimas (FORM_PARSE, FILE_VALIDATION, DB_SCOPE_CHECK, R2_RESERVATION, R2_BLOBS, DB_METADATA), be asmens duomenų žurnaluose. R2 API laikinas objektas sėkmingai įrašytas, perskaitytas ir ištrintas. Tikras nuotraukos bandymas dar nepatvirtintas.",
      "Atskiram GitHub Pages R2 pilotui DRAFT pridėtas minimalistinis administratoriaus prisijungimo ir vieno failo ekranas (pilot.html, src/pilot.tsx), izoliuoto base path surinkimas ir repo diegimo workflow šablonas; testas nepublikuotas, nes dar nesukurta atskira repo."
    ],commits:[]},

  {date:"2026-10-19",version:"V2.2.7",category:"taisymas",
    title:"Kompaktiškos desktop darbų kortelės be tuščios vietos navigacijai",
    details:[
      "Tik kompiuteriuose (lg ir plačiau): „Važiuoti“ ir darbo atidarymo rodyklė sudėti dešinėje vienoje horizontalioje linijoje, to paties balto darbo konteinerio viduje.",
      "Pašalintas ankstesnis 64 px papildomas apatinis tarpas; dabar aukštį lemia tik adresas, žymos, darbuotojas ir kiti esami duomenys. Dešinioji kortelės dalis palikta mygtukui, kad informacija neužliptų ant navigacijos.",
      "Bendras JobRow komponentas vienodai veikia Apžvalgoje, Darbuose, Kalendoriuje bei darbų istorijoje; palikti Swipe, darbo atidarymo, trijų taškų ir Google Maps veiksmai.",
      "Mobiliosios versijos klasės ir „Važiuoti“ vieta po kortele nekeistos. Tikros naršyklės vizualinį vaizdą patikrinti po publikavimo.",
    ],commits:[]},

  {date:"2026-10-19",version:"V2.2.6",category:"taisymas",
    title:"Google Maps navigacijos mygtukas darbų kortelės viduje kompiuteryje",
    details:[
      "Kompiuterio (nuo lg pločio) darbų kortelėse mygtukas „Važiuoti“ perkeltas į tos pačios kortelės dešinį apatinį kampą. Anksčiau jis buvo atskira eilutė po kortele.",
      "Mažesniame ekrane navigacijos mygtuko vieta nekeičiama; paliekamas atskirai po kortele.",
      "Palikta esama Google Maps navigacijos nuoroda; mygtukas nepakeičia darbo atidarymo ir trijų taškų valdymo.",
      "Pataisa rodoma tik po sėkmingo GitHub Pages publikavimo; realių įrenginių vizualinė patikra dar neatlikta. Pakeitimas taikomas visoms skiltims, kuriose naudojamas bendras JobRow komponentas.",
    ],commits:[]},

  {date:"2026-10-19",version:"V2.2.5",category:"taisymas",
    title:"iPhone darbuotojo pabaigos datos ir darbo redagavimo slinkimo pataisa",
    details:[
      "Darbuotojo Redaguoti formoje pabaigos data atidaroma ir tada, kai būsena Aktyvus; data gali būti įrašyta, pakeista arba išvalyta X. Statusas nepasikeičia automatiškai.",
      "Suvienodintas vietinių iPhone datos laukų išdėstymas ir teksto lygiavimas; standartinis Safari datos kalendorius paliktas.",
      "Darbo Redaguoti / Naujo darbo iššokantis langas apribotas mobiliojo ekrano pločiu. Horizontalus slinkimas užblokuotas, paliktas vertikalus, formos laukai negali išplėsti lango.",
      "Pataisytas išsaugojimo ir atšaukimo mygtukų tarpas darbo redagavimo lange. Supabase, GPS, R2 ir kitos funkcijos nekeičiamos.",
      "Automatiniai išdėstymo testai nepakeičia vizualaus iPhone Safari bandymo.",
    ],commits:["a284463d","eb29a824"]},

  {date:"2026-10-19",version:"V2.2.4",category:"taisymas",
   title:"Vienodi darbuotojo datų laukai ir patogūs išsaugojimo mygtukai",
   details:[
    "Personalo profilio Redaguoti formoje „Dirba nuo“ ir „Darbo pabaigos data“ dabar turi vienodo aukščio ir pločio iPhone Safari pritaikytus vietinius datos laukus.",
    "Darbo pabaigos data turi atskirą X išvalymo mygtuką, kurį paspaudus data pašalinama, o tuščia reikšmė išsaugoma. Jei darbo pabaiga nežinoma, jos neišgalvojame; darbo laikotarpių istorijoje rodoma „Pabaigos data nenurodyta“.",
    "„Išsaugoti“ ir „Atšaukti“ personalo redagavimo lange atskirti 16 px tarpu, padidintas mygtukų patogumas telefonu.",
    "Standartinis iOS datos pasirinkimo langas nepakeistas, Supabase schema ir nuotraukų saugykla nekeičiama. Vizualinis iPhone Safari patikrinimas dar reikalingas.",
   ],commits:["6cc56c49","2e935383"]},

  {date:"2026-10-19",version:"V2.2.3",category:"taisymas",
   title:"Adresų Swipe ir saugus archyvas, nebaigtų darbų archyvavimas, personalo nuotraukos redagavime",
   details:[
    "Adresų kortelės perbraukiamos į kairę arba atveriamos trijų taškų mygtuku: Archyvuoti / Atkurti, Redaguoti ir Ištrinti. Adresų sąraše atskirai rodomi Aktyvūs ir Archyvas.",
    "Archyvuojant adresą jo būsena tampa Sustabdytas, todėl nuolatinis darbų generatorius nustoja kurti naujas užduotis. Būsimi dar neatlikti darbai paslepiami iš aktyvių sąrašų, bet jų istorija lieka; atkūrus adresą jie grąžinami.",
    "Adresų ištrynimas yra minkštasis: žymima deletedAt, įrašas dingsta iš sąrašo ir nebeatkuriamas per UI, tačiau visi susieti darbai, grafikai ir nuotraukų įrašai išsaugomi. Prieš trynimą būtinos administratoriaus teisės ir aiškus patvirtinimas.",
    "Darbuose dabar galima archyvuoti tiek atliktą, tiek neatliktą užduotį ir vėliau ją atkurti, jei adresas vis dar aktyvus. Ištrynimo patvirtinimas lieka atskirame lange, tik administratoriui.",
    "Darbuotojo nuotraukos pridėjimo / keitimo / šalinimo valdymas paliktas tik profilio Redaguoti formoje; pasikartojanti Profilio nuotrauka išskleidžiama skiltis iš darbuotojo kortelės pašalinta.",
    "Cloudflare R2 neprijungta: nuotraukų įkėlimas Supabase debesijos režime vis dar išjungtas. Tikrą Swipe mobiliuose įrenginiuose ir įvairių paskyrų teises reikia patikrinti atskirai.",
   ],commits:["30eb6c41","67810586","bf991dd7","095f2eb3"]},

  {date:"2026-10-19",version:"V2.2.2",category:"taisymas",title:"Darbų kortelių veiksmai, laiko išvalymas, A4 spausdinimas ir personalo UX",details:[
    "Darbų kortelėse Swipe veiksmai: archyvuoti atliktus darbus, redaguoti ir tik administratoriui patvirtinus pažymėti darbą ištrintu.",
    "Archyvavimas ir trynimas yra minkštieji: Supabase įrašai ir istorija išlieka; pasikartojantis generatorius neatkuria pašalintų datų.",
    "Darbo pradžios laukas turi X išvalymą, o tuščias laikas išsaugomas ir nenaudojamas grafike.",
    "A4 durų kodai automatiškai įtraukiami po administratoriaus teisių patvirtinimo; checkbox pašalintas.",
    "Personalo kortelių išdėstymas kompaktiškesnis, Redaguoti ir Į archyvą mygtukai vienodo rėmelio.",
    "Standartinis telefono datos ir laiko pasirinkimo kalendorius nepakeistas; fiziniai iPhone testai dar laukiami.",
  ],commits:["28882530","2d244078","a6e56a68","57417756","8d7b04ef","89a28316"]},

  {
    date:"2026-10-18",version:"V2.2.1",category:"funkcija",
    title:"Individualus darbuotojo kalendorius, A4 grafikas ir formos tarpai",
    details:[
      "Esamoje Kalendorius skiltyje galima pasirinkti darbuotoją iš Personalo sąrašo ir peržiūrėti jo dienos, savaitės ar mėnesio užduotis; kitiems darbuotojams priklausantys darbai filtruojami pagal profilio ID.",
      "Savaitės ir mėnesio režimu pridėtas individualaus A4 grafiko spausdinimas. Lape – darbuotojas, data, laikas, adresas, valymo tipas ir būsena; meniu bei administravimo mygtukai nespausdinami.",
      "Durų kodai spausdinami tik jei administratorius atskirai pažymi konfidencialų pasirinkimą ir patvirtina saugų perdavimą. Pagal nutylėjimą jie neįtraukiami.",
      "Pop-up Priskirti darbą mygtukai Išsaugoti ir Atšaukti atskirti 16 px, pagerintas apatinis tarpas mobiliuose ekranuose.",
      "Standartiniai iPhone datos ir laiko pasirinkimo valdikliai palikti nekeičiami. Papildomos kalbos ir darbuotojų asmeninės paskyros – vėlesni darbai.",
      "Spausdinamos tik jau sugeneruotos užduotys (V2.1 jas generuoja 4 savaitėms); spausdinimas iPhone ir skirtinguose įrenginiuose dar turi būti praktiškai patikrintas.",
    ],
    commits:["92993a61","5c378205","8afb8740","6af6724e","125fc382","8f9db87d","69fb4838","3e351c35"],
  },

  {
    date:"2026-10-18",version:"V2.1",category:"funkcija",
    title:"Paprasti vienkartiniai ir pasikartojantys darbų priskyrimai",
    details:[
      "Prie adreso kortelės įdėtas „Sukurti darbą“ mygtukas. Forma leidžia pasirinkti vieną arba abu valymo tipus, darbuotoją iš esamo personalo sąrašo, vienkartinį ar nuolatinį darbą.",
      "Nuolatiniam darbui laiptinių ir teritorijos dienos parenkamos nepriklausomai (galima kelias per savaitę). Darbo pradžios laikas neprivalomas.",
      "Transportas: savarankiškai, viešasis transportas ir įmonės automobilis. Viešajam transportui pažymimas įmonės nuolatinis bilietas, jo galiojimas neprivalomas. Automobilių registras kol kas nekuriamas.",
      "Priskyrimai saugomi Supabase su RLS ir susieti su objekto bei personalo įrašais. Juos galima matyti prie adreso ir darbuotojo profilyje.",
      "Serverio funkcija sugeneruoja būsimas kalendoriaus užduotis artimiausioms 4 savaitėms; atidarius programėlę langas papildomas, o unikalus tvarkaraščio/datos/tipo indeksas neleidžia dublikatų.",
      "Supabase generatorius išbandytas ROLLBACK transakcijoje su fiktyviais testiniais įrašais: 8 būsimi darbai dviejų savaičių intervale; testiniai įrašai neišsaugoti.",
      "Kol nesukurtos darbuotojų Auth paskyros, individualūs pranešimai jiems nesiunčiami. R2, transporto priemonių registras ir papildomos 10 funkcijų neįtraukti.",
      "Automatinis foninis grafiko generavimas nesukonfigūruotas: būsimos užduotys papildomos prisijungus arba atnaujinus PWA. Praktinio kelių įrenginių bandymo dar nėra.",
    ],
    commits:["e9e914ec","320e545d","b19d46ce","18d00799"],
  },

  {date:"2026-10-18",version:"V2.0.9",category:"taisymas",
   title:"Maps nuorodų testų ir pakeitimų žurnalo patikslinimas",
   details:[
     "Pataisytas Google Maps adreso nuorodos testas, kad URL paieškos parametrų plus tarpai būtų interpretuojami teisingai.",
     "Abu pakeitimų žurnalai papildyti konkrečiais V2.0.4–V2.0.8 komitais ir detalia saugumo bei GPS integracijos ribų ataskaita.",
     "Įrenginių GPS bandymai, realus adresų geokoderio patikimumas ir serverinė foto autorizacija dar laukia; Cloudflare R2 nejungta.",
   ],commits:[]},

  {date:"2026-10-18",version:"V2.0.8",category:"taisymas",
   title:"GPS žymeklio paieškos ir Google Maps nuorodų stabilizavimas",
   details:[
     "Įjungus GPS apsaugą žemėlapio adreso paieška paleidžiama vieną kartą pagal įvestą gatvę ir miestą.",
     "Pasirinkus paieškos rezultatą, žymeklis sukuriamas arba perkeliamas į naują vietą; administratoriui leidžiama patikslinti jį paspaudimu arba tempimu.",
     "Google Maps vietos ir navigacijos nuorodoms pridėti testai: patvirtintos koordinatės ir nepatvirtinto adreso paieškos režimas.",
     "Automatinio geokodavimo paslauga yra bandomoji, neteikia veikimo garantijos. R2 nuotraukų įkėlimas vis dar atidėtas.",
   ],commits:["e5c5578c"]},

  {date:"2026-10-18",version:"V2.0.7",category:"funkcija",
   title:"GPS apsauga fotografavimo ir įkėlimo mygtukams",
   details:[
    "Adresams su GPS apsauga nuotraukų mygtukai užrakinti, kol vienkartinė vietos patikra nepatvirtins atstumo ir GPS tikslumo.",
    "Patikra galioja 10 minučių; darbų patikra susieta su darbu, o bendram objekto fotografavimui naudojama trumpalaikė naršyklės patikra.",
    "Kol Cloudflare R2 neprijungta, debesijos nuotraukų mygtukai lieka išjungti net esant sėkmingam GPS rezultatui.",
    "Serverio autorizacija ir realūs iOS/Android testai būtini prieš produkcinį nuotraukų įkėlimą.",
   ],commits:["89c2bef3"]},

  {date:"2026-10-18",version:"V2.0.6",category:"funkcija",
   title:"GPS apsauga susieta su patvirtintu objekto adresu",
   details:[
     "GPS platumos ir ilgumos laukus adreso formoje pakeitė pažymimas GPS apsaugos jungiklis ir žemėlapio vietos patvirtinimas.",
     "Žymeklį galima parinkti pagal adresą, pataisyti žemėlapyje ir patvirtinti. Pakeitus gatvę ar miestą patvirtinimas nebegalioja.",
     "Kai adresui įjungta GPS apsauga, naujas darbas ją automatiškai paveldi; nuotraukų ir užbaigimo tikrinimas ruošiamas atskirame etape.",
     "Adreso kortelės Google Maps vietos nuoroda naudoja tik patvirtintas koordinates. R2 kol kas išjungta.",
   ],commits:["a646fd7e"]},

  {date:"2026-10-18",version:"V2.0.5",category:"funkcija",
   title:"Automatinė adreso vietos paieška ir patvirtinamas žymeklis – pagrindas",
   details:[
     "Paruoštas adreso GPS apsaugos jungiklis ir žemėlapio komponentas su pasirenkamu, perstumiamu namo žymekliu.",
     "Adreso paieška vykdoma tik paspaudus mygtuką; bandomajai paieškai naudojama Photon paslauga. Masinių ir automatinio rašymo užklausų nėra.",
     "GPS žymeklis galioja tik tiksliam patvirtintam gatvės ir miesto įrašui – pakeitus adresą, patvirtinimas prarandamas.",
     "Google Maps nuorodoms planuojama naudoti patvirtintą žymeklį, o ne vien teksto paiešką. Komponentas dar jungiamas prie adreso formos.",
     "Cloudflare R2 ir saugių serverio nuotraukų nėra; bandomasis geokoderis nėra garantuotas komercinis SLA.",
   ],commits:["916b5425"]},

  {
    date:"2026-10-18",version:"V2.0.4",category:"taisymas",
    title:"Adresų kortelės, mobili forma ir slaptažodžio peržiūra",
    details:[
      "Adresų sąrašo kortelės perrikiuotos: veiksmai atskiroje eilutėje, prioritetinė žyma nebesikerta su Važiuoti mygtuku.",
      "Pridėta atskira Google Maps žymeklio ikona; patvirtintai vietai naudoja koordinates, kitur – aiškiai pažymėtą adreso paiešką.",
      "Mobiliojo adreso ir darbo redagavimo lango mygtukų tarpai padidinti, atsižvelgta į Safari apatinę juostą.",
      "Prisijungimo, slaptažodžio nustatymo ir keitimo laukuose pridėta prieinama slaptažodžio parodymo/paslėpimo akis.",
      "GPS vietos parinkimo ir fotografavimo taisyklės ruošiamos sekančiuose etapuose. R2 neprijungta.",
    ],commits:["f472074e"],
  },

  {date:"2026-10-18",version:"V2.0 – etapų peržiūra",category:"planas",
   title:"Įgyvendintų funkcijų ir likusių bandymų auditas",
   details:[
    "Sukurtas atskiras techninės būklės dokumentas PWA_ETAPU_ATASKAITA_2026-10-18.md, atskiriantis veikiančias funkcijas nuo realiai nepatikrintų.",
    "V1.7–V2.0 kodas turi privalomą Auth, bendrą duomenų šaltinį, auditą, pranešimus ir GPS patikros pagrindą.",
    "Dar neišbandytas dviejų skirtingų telefonų sinchronizavimas, darbuotojų rolės, GPS tikslumas ir tikri Push pranešimai.",
    "Cloudflare R2 ir nuotraukų sinchronizacija atidėta rytojui, demonstraciniai duomenys į Supabase neperkelti.",
   ],commits:["9c1192dd"]},

  {date:"2026-10-18",version:"V1.8.2",category:"funkcija",
   title:"Rankinis Supabase duomenų kopijos eksportas",
   details:[
    "Nustatymuose administratorius gali atsisiųsti JSON su bendrais adresais, darbais, darbuotojais ir skelbimais.",
    "Eksportas vykdomas tik paspaudus mygtuką. Nešifruoto failo negalima palikti viešai, nes gali būti durų kodų ar asmens duomenų.",
    "Nuotraukų nėra ir atkūrimas iš JSON neįdiegtas. 5–10 metų saugojimui būtinas nepriklausomas backup planas.",
   ],commits:["ca3aca60"]},

  {date:"2026-10-18",version:"V2.0.3",category:"funkcija",
   title:"Vienkartinė GPS patikra ir dokumentuota administratoriaus išimtis",
   details:[
    "Darbo kortelėje galima vienu paspaudimu patikrinti telefono vietą, vertinant pasirinktą 30/50/100 m atstumą bei GPS tikslumą.",
    "GPS reikalaujami darbai nebus užbaigti be naujo patvirtinimo arba administratoriaus įrašytos išimties su priežastimi.",
    "Patikra neįrašo darbuotojo telefono koordinačių ir neveikia fone.",
    "Nuotraukų integracija su R2, darbuotojų paskyros, GPS veikimo realiuose telefonuose ir privatumo informavimas dar nepatikrinti.",
   ],commits:["00bb5d85"]},

  {date:"2026-10-18",version:"V2.0.2",category:"funkcija",
   title:"GPS pasirinkimas kiekvienam darbui ir patikros apsauga",
   details:[
    "Kuriant ar redaguojant objektą galima įvesti patikros vietos koordinates; kuriant darbą GPS jungiklis pagal nutylėjimą išjungtas.",
    "Įjungtam GPS darbui parenkamas 30, 50 arba 100 m leistinas spindulys. Tikrinimas naudoja telefono leidžiamą vienkartinę vietą ir vertina tikslumą.",
    "GPS reikalaujamą darbą užbaigti galima tik po naujos patikros arba aiškios administratoriaus išimties.",
    "Realaus iOS/Android bandymo, geolokacijos klastojimo atsparumo ir darbuotojų rolės patikrinimo dar nėra.",
   ],commits:["0ea0ff5d"]},

  {date:"2026-10-18",version:"V2.0.1",category:"infrastruktūra",
   title:"GPS atstumo matematikos ir duomenų struktūros pagrindas",
   details:[
    "Pridėti neįjungtos GPS darbo patikros duomenų tipai: 30/50/100 m, atstumas, tikslumas, laikas, vietos koordinatės, galimas administratoriaus paaiškinimas.",
    "Sukurti ir testuojami Haversine atstumo skaičiavimai, GPS tikslumo vertinimas, 10 minučių patikros galiojimas.",
    "Saugomas tik matavimo rezultatas, o ne darbuotojo telefono koordinatės. Nuolatinio vietos sekimo nėra.",
    "Darbo formos ir praktinis GPS įrenginių testas vykdomi kitu V2.0 etapu.",
   ],commits:["52d954eb"]},

  {date:"2026-10-18",version:"V1.9.1",category:"funkcija",
   title:"Paskyros pranešimų varpelis ir įvykių istorija",
   details:[
     "Supabase pranešimai rodomi prisijungusio naudotojo varpelyje; matomas neperskaitytų pranešimų skaičius, istorija ir nuoroda į darbą.",
     "Perskaitymo žyma saugiai įrašoma į konkretaus gavėjo pranešimą; duomenys atnaujinami periodiškai ir grįžus į naršyklę.",
     "Supabase bazėje paruošti trigeriai naujiems priskyrimams, skubiems darbams, komentarams ir patikrinimams.",
     "Telefono Push pranešimai, darbuotojų paskyrų paskirstymas ir tikri iOS/Android testai dar neatlikti.",
   ],commits:["5b1aaac7"]},

  {date:"2026-10-18",version:"V1.8.1",category:"funkcija",
   title:"Datuotas Supabase pakeitimų žurnalas ir CSV eksportas",
   details:[
     "Adreso, darbo, personalo bei skelbimo pakeitimus automatiškai fiksuoja Supabase duomenų bazės trigeriai.",
     "Administratoriui pridėta nauja „Istorija“ skiltis su datų nuo/iki pasirinkimu ir saugiu puslapiavimu po 100 įrašų.",
     "Galima eksportuoti matomą istorijos puslapį į CSV; jautrūs duomenų laukai į auditą neįrašomi.",
     "Daugiametės istorijos kaupimo mechanizmas paruoštas, tačiau 5–10 metų išsaugojimui dar reikės atsarginių kopijų ir atkūrimo testų.",
   ],commits:["fa68e41d"]},

  {
    date:"2026-10-18",version:"V1.7.7",category:"taisymas",
    title:"Debesijos atnaujinimas ir saugus nuotraukų atidėjimas",
    details:[
      "Įmonės duomenys atnaujinami iš Supabase kas 60 sekundžių ir grįžus prie naršyklės, jei nėra išsaugojimo klaidos.",
      "Nustatymuose pridėtas atnaujinimas rankiniu būdu, o DEMO duomenų ištrynimo mygtukas debesijos režime paslėptas.",
      "Darbuotojų ir darbų nuotraukų įkėlimas užblokuotas iki privačios Cloudflare R2 integracijos.",
      "Adresų forma nebeprideda išgalvoto DEMO patekimo kodo.",
      "Visos funkcijos priklauso nuo realios Auth paskyros; reikia praktinio kelių įrenginių bandymo.",
      "Pašalintas dubliuotas refreshCloudWorkspace eksportas, dėl kurio ankstesnis Build nepraėjo.",
    ],commits:["e216a75f","ebec116c"],
  },
  {
    date:"2026-10-18",version:"V1.7.6",category:"funkcija",
    title:"Privalomas prisijungimas ir saugi tuščia įmonės bazė",
    details:[
      "Valdymo puslapiai prieinami tik patvirtintam Supabase administratoriui: prieš rodant duomenis tikrinamas Auth ir narystė.",
      "Prisijungus adresų, darbų, personalo ir skelbimų duomenų šaltinis yra Supabase, ne vietinis DEMO; 12 DEMO darbų neperkeliami.",
      "Duomenų pakeitimai eilėje siunčiami į Supabase, o nesėkmingą įrašymą aiškiai signalizuoja klaida. Pilnas kelių įrenginių veikimo ir konfliktų testas dar laukia.",
      "Nuotraukų failų įkėlimas bus aktyvuotas tik po Cloudflare R2 integracijos; pranešimai ir GPS diegiami atskirais etapais.",
    ],commits:["95cf4de1"],
  },
  {
    date:"2026-10-18",version:"V1.7.5",category:"infrastruktūra",
    title:"Supabase duomenų sinchronizavimo sluoksnio paruošimas",
    details:[
      "Sukurtas tik administratoriui skirtas saugaus debesijos duomenų skaitymo ir išsaugojimo modulis.",
      "Duomenys filtruojami pagal įmonės ID ir Supabase RLS, saugojimo tvarka gerbia adresų bei darbų ryšius.",
      "12 DEMO darbų ir demonstraciniai adresai neperkeliami: tuščia Supabase bazė laikoma šaltiniu.",
      "Pridėti automatiniai UUID, mutacijų eiliškumo ir DEMO neperkėlimo testai.",
      "Automatinis programėlės perjungimas į naują saugyklą, darbuotojų prisijungimai ir R2 dar tikrinami atskirai.",
    ],
    commits:["d3804ec4"],
  },
  {
    date:"2026-10-18",version:"V1.7.4",category:"taisymas",
    title:"Atskiras prisijungimo ir paskyros langas",
    details:[
      "Prisijungimo maršrutas /paskyra atskirtas nuo bendro AppShell: nerodomas kairysis meniu, mobilusis meniu ar DEMO juosta.",
      "Prisijungus paskyros kortelėje galima grįžti į apžvalgą atskiru mygtuku.",
      "Kol kas tik išdėstymo pataisa. Kiti PWA puslapiai tebėra vietinis DEMO; privalomas prisijungimas ir duomenų sinchronizavimas dar neįjungti.",
      "DEMO duomenys naršyklėje ir Supabase paskyrų teisės nekeičiami.",
    ],
    commits:["6ec8e700"],
  },

  {
    date:"2026-10-18",version:"V1.7 – 3 etapas",category:"infrastruktūra",
    title:"Patvirtinta pirmojo administratoriaus paskyra ir suteiktos teisės",
    details:[
      "Supabase Auth el. paštas patvirtintas ir prisijungimas atliktas. Patikrinta, kad paskyra atitinka privačiame įmonės paruošimo įraše numatytą administratorių.",
      "Šiai patvirtintai paskyrai sukurtas aktyvus Švari Aplinka narystės įrašas su role=admin; onboarding būsena tapo active. Antro administratoriaus ir kitų paskyrų nėra.",
      "Patikrinta, kad visoms 10 programėlės lentelių įjungta RLS ir anon neturi skaitymo teisių.",
      "Supabase Security Advisor likęs vienas Auth perspėjimas: išjungta nutekėjusių slaptažodžių tikrinimo funkcija. Įjungimą reikės patikrinti Dashboard; šiame etape Auth nustatymai nekeisti.",
      "Privalomas prisijungimas prie PWA, DEMO duomenų perkėlimas ir Cloudflare R2 dar neįjungti, todėl kelių įrenginių sinchronizacija dar neveikia.",
    ],
    commits:["488c2fb0"],
  },

  {
    date:"2026-10-18",version:"V1.7 – 2 etapas",category:"infrastruktūra",
    title:"Pirmosios administratoriaus paskyros paruošimas",
    details:[
      "Supabase privačioje schemoje sukurtas pirmos administratoriaus paskyros paruošimo įrašas ir atskiras „Švari Aplinka“ įmonės įrašas. Viešai nėra pateikiamas būsimo administratoriaus el. paštas.",
      "Administratoriaus teisės dar nepriskirtos: Supabase Auth naudotojas turi būti sukurtas saugiu pakvietimu, o jo el. paštas patvirtintas.",
      "Paskyros ekrane pridėtas slaptažodžio nustatymas priėmus kvietimą ir pataisytas slaptažodžio atkūrimo ekranas.",
      "Privatus administratoriaus paruošimo įrašas neprieinamas viešiems ar paprastiems prisijungusiems naudotojams. Supabase Security Advisor – 0 perspėjimų.",
      "Privalomas prisijungimas ir debesijos sinchronizacija neįjungti, esami DEMO duomenys nepakeisti. Cloudflare R2 lieka vėlesniam etapui.",
    ],
    commits:["89e01778"],
  },
  {
    date:"2026-10-18",version:"V1.7 – 1 etapas",category:"infrastruktūra",
    title:"Supabase saugumo pagrindas ir prisijungimo sąsaja",
    details:[
      "Sukurtos 10 izoliuotų įmonės duomenų lentelių ir RLS politikos: paskyroms, adresams, darbams, darbuotojams, priskyrimams, nuotraukų metaduomenims, skelbimams, istorijai ir pranešimams.",
      "Apribotos viešos public.rls_auto_enable() vykdymo teisės nepanaikinant automatinio RLS įvykio trigerio; po pakeitimo Supabase Security Advisor pranešimų nėra.",
      "Papildomai uždraustos kitai įmonei priklausančių darbuotojų, užduočių ir nuotraukų sąsajos. Pranešimo gavėjas gali keisti tik perskaitymo datą, o ne turinį.",
      "Paruoštas el. pašto ir slaptažodžio prisijungimas, atsijungimas bei slaptažodžio atkūrimas; paskyrai būtina patvirtinta narystė įmonėje.",
      "Prisijungimas dar neįjungtas kaip privalomas DEMO, nes administratoriaus paskyros ir bendro duomenų saugojimo migracijos dar nėra. Vietiniai duomenys išsaugoti.",
      "Paruošta tik skaitymo Supabase įmonės duomenų peržiūra ir ilgesnių sąrašų puslapiavimas, kad visi duomenys nebūtų nukertami ties 1000 įrašų.",
      "Cloudflare R2 nuotraukų saugykla ir tikri push pranešimai dar neprijungti.",
    ],
    commits:["b4757ad5","ac77a5c0"],
  },
  {
    date:"2026-10-18", version:"V1.6", category:"funkcija",
    title:"Darbuotojų profilio nuotraukos ir kalendorinė analitika",
    details:[
      "Darbuotojų profilių nuotraukas galima įkelti, pakeisti ar pašalinti. Jos rodomos apskritame avatare ir saugomos tik vietinėje DEMO IndexedDB.",
      "Perjungus nuotrauką galerijoje priartinimo būsena atstatoma.",
      "Kiekviena analitikos diagrama turi atskirus datų nuo/iki filtrus ir dviejų laikotarpių palyginimą, perskaičiuojamą pagal datuotus įvykius.",
      "Pridėti automatizuoti datos intervalo ir palyginimo skaičiavimo testai.",
      "Supabase projektas aktyvus ir sveikas, viešų duomenų lentelių dar nėra. Read-only auditas aptiko 2 perspėjimus dėl public.rls_auto_enable() vykdymo teisių.",
      "Supabase Auth, RLS prieigos politika, ilgalaikis duomenų saugojimas, GPS ir tikri push dar neįdiegti: jiems reikės atskiro konfigūracijos patvirtinimo.",
    ],
    commits:["18869926","098bf2a2","84522661","888c934d"],
  },

  {
    date:"2026-10-18", version:"V1.5", category:"funkcija",
    title:"Darbuotojų pareigos, darbo laikotarpių istorija ir skelbimų nuorodos",
    details:[
      "Išsaugotos esamos personalo grupės ir pridėtas atskiras pareigų pasirinkimas: „Valytojas (-a)“, „Kiemsargis (-ė)“, „Vadybininkas (-ė)“, „Kitos pareigos“.",
      "Pridedant naują darbuotoją darbo pradžia siūloma automatiškai pagal šiandienos datą, bet ją galima pakeisti; profilio sukūrimo data saugoma atskirai.",
      "Vietoje profilį naikinančio trynimo veikia „Archyvas“; išėjusiam fiksuojama pabaigos data, sugrįžus – naujas darbo laikotarpis tame pačiame profilyje.",
      "Rodoma darbo laikotarpių istorija ir personalo kaitai skirti skaitikliai; analitikoje pridėta mėnesinė darbuotojų atėjimo/išėjimo diagrama. Seniems profiliams datos neišgalvojamos.",
      "Pridėtas „Skelbimai“ skirtukas su redaguojamomis HTTPS nuorodomis, kurias galima atidaryti vienu paspaudimu. Automatinio paskelbimo nėra.",
      "Nuolatinė taisyklė: kiekvienas atliktas pakeitimas aprašomas lietuviškai programėlės žurnale ir GitHub dokumente, planai išskiriami.",
    ],
    commits:["1717d08d","5ea976cb","54ab654f","14e7d8a6","48c58e0c"],
  },

  {
    date:"2026-10-18", version:"V1.4", category:"funkcija",
    title:"Prioritetiniai objektai",
    details:[
      "Adresų kūrime ir redagavime pridėta „Prioritetinis objektas“ varnelė.",
      "Adresų sąraše svarbūs namai rodomi pirmiausia, galimas filtras „Tik prioritetiniai objektai“.",
      "Adreso profilyje ir užduočių kortelėse rodomas svarbaus objekto žymeklis.",
      "Pastovus namo prioritetas nesusijęs su individualaus darbo „Skubu“ statusu; ankstesni įrašai išlieka.",
    ],
    commits:["5b9f2411"],
  },
  {
    date:"2026-10-18", version:"V1.3", category:"funkcija",
    title:"Darbuotojai, vadybininkai ir objektų analitika",
    details:[
      "Pridėtas darbuotojų, vadybininkų ir kandidatų DEMO registras su būsenomis ir redagavimu.",
      "Patikrinimo ir darbo formose galima nurodyti atsakingą vadybininką.",
      "Objektams pridėtos aktyvumo, paslaugų pradžios ir pabaigos datos.",
      "Analitikoje skaičiuojami aptarnaujami namai, laiptinės, teritorijos, nauji ir atkrito objektai, atlikti darbai.",
      "Pridėtos stulpelinės, linijinės diagramos ir darbuotojų bei vadybininkų suvestinės.",
      "Dėl naujų meniu punktų išsaugoti įprasti penki mobiliosios navigacijos mygtukai.",
    ],
    commits:["d2dc0ad2","2558f11e","9c74b147","d0509731","8fbd1461","d629c086"],
  },
  {
    date:"2026-10-18", version:"V1.2", category:"funkcija",
    title:"Google Maps ir 15 nuotraukų",
    details:[
      "Prie adresų ir darbo kortelių pridėta navigacija į Google Maps nuo naudotojo dabartinės vietos (su leidimu).",
      "Nuotraukų riba vienam darbui padidinta nuo 12 iki 15.",
      "Nuotraukos ir toliau apdorojamos naršyklėje bei saugomos vietoje; debesijos saugykla nejungiama.",
    ],
    commits:["1c816758"],
  },
  {
    date:"2026-10-18", version:"V1.1.2", category:"funkcija",
    title:"Nuotraukų galerija ir savaitinis dažnumas",
    details:[
      "Nuotraukų peržiūroje pridėtos „Ankstesnė“ / „Kita“ rodyklės ir pozicijos skaitiklis.",
      "Adreso formoje atskirai pasirenkamas laiptinių ir teritorijų valymo dažnumas 1–7 kartai per savaitę.",
      "Dažnumas rodomas adreso informacijoje, tačiau automatinis pasikartojančių darbų kūrimas dar neįdiegtas.",
    ],
    commits:["d6ee4ea0","1f07fceb"],
  },
  {
    date:"2026-10-18", version:"V1.1.1", category:"taisymas",
    title:"Universalus darbo lango atidarymas ir testai",
    details:[
      "Vietoje perėjimo į bendrą „Darbai“ sąrašą darbo kortelė atidaro pilno ekrano langą telefone.",
      "Įdiegta iškylančio lango versija kompiuteriui; navigacija nepriklauso nuo PWA įdiegimo.",
      "Pridėtas automatinis UI testas ir GitHub Actions testo vykdymas prieš publikavimą.",
    ],
    commits:["2617ef31","1799c659","1e9c0e05","ad50dce9","c1e9182e"],
  },
  {
    date:"2026-10-18", version:"V1.1", category:"funkcija",
    title:"Detali darbo kortelė ir fotografavimas",
    details:[
      "Pilnas darbo puslapis su instrukcijomis, patekimo kodo DEMO laukeliu, fotografavimu ir pastabomis.",
      "Atskirtas „Išsaugoti“ ir „Užbaigti darbą“ veiksmas; užbaigimui reikalingas patvirtinimas.",
      "Nuotraukų žymos: „Prieš“, „Po“, „Problema“, konvertavimas į WebP ir saugojimas naršyklėje.",
      "Pradinis 12 nuotraukų limitas (vėliau padidintas iki 15).",
    ],
    commits:["d57d6eb0"],
  },
  {
    date:"2026-10-18", version:"V1.0", category:"funkcija",
    title:"Pradinis administratoriaus DEMO",
    details:[
      "Įdiegtos adresų ir darbų kūrimo, keitimo, trynimo formos; pilni adreso ir darbo puslapiai.",
      "Įdiegtas kalendorius su dienos, savaitės ir mėnesio režimais, neatliktų darbų perkėlimas į šiandieną.",
      "Nuotraukų galerija, kokybės patikrinimai, darbo istorija, administracinis valdymo skydelis.",
      "Visa DEMO informacija saugoma įrenginio naršyklėje; prisijungimai dar neįgyvendinti.",
    ],
    commits:["1eecabc1","1397681f"],
  },
  {
    date:"2026-10-18", version:"V0.2", category:"infrastruktūra",
    title:"GitHub Pages ir nepriklausoma PWA",
    details:[
      "Projektas pritaikytas Vite/React statinei PWA ir atskirai GitHub Pages DEMO nuorodai.",
      "Automatinis GitHub Actions Build ir Deploy; ankstesni GitHub Pages įjungimo nesklandumai išspręsti.",
      "Viešoji „Švari Aplinka“ svetainė nuo DEMO atskirta.",
    ],
    commits:["4159beca","fe355588"],
  },
  {
    date:"2026-10-18", version:"V0.1", category:"infrastruktūra",
    title:"Atskira GitHub repozitorija ir prototipo perkėlimas",
    details:[
      "Sukurta „deoxesinfo/svari-aplinka-pwa“ repozitorija.",
      "Perkeltas ankstyvas Lovable prototipo kodas; tolimesniam darbui nebenaudojami Lovable kreditai.",
      "Pirminis kodas papildytas, kad veiktų nepriklausomai nuo Lovable.",
    ],
    commits:["d034f4d9","f0843fa7","c9bdd3d1","021eb4ff","3a297f0a","c02d3cd2","a0774cc1","0e3fe724"],
  },
  {
    date:"2026-10-14", version:"Koncepcija", category:"planas",
    title:"Pradinė vidinio darbų valdymo idėja",
    details:[
      "Aptarta adresų bazė, laiptinių ir teritorijų valymo grafikas, nepadarytų darbų perkėlimas, pastabos ir nuotraukų istorija.",
      "Numatyta PWA vadybininkams ir administracijai; atskiros darbuotojų paskyros – vėlesnis etapas.",
      "Tai koncepcijos istorija, ne 2026-10-14 GitHub publikacija.",
    ],
  },
];
export const LEGACY_ROADMAP: PlannedEntry[] = [
  {title:"Darbuotojo asmeninė paskyra",summary:"Pakvietimas ir saugus darbuotojo Auth paskyros susiejimas su Personalo profiliu; matomi tik jam paskirti darbai, be prieigos prie kitų darbuotojų ar durų kodų be leidimo.",status:"Vėlesnis etapas",stage:"Po V2.2.1"},
  {title:"Papildoma kalba",summary:"Antroji programėlės kalba – pridėti tik užbaigus pagrindines funkcijas. Standartinį iPhone datos pasirinkimo kalendorių palikti.",status:"Vėlesnis etapas",stage:"Vėliau"},
  {title:"Privati nuotraukų saugykla – Cloudflare R2",summary:"Saugus nuotraukų įkėlimas, peržiūra, GPS tikrinimas serveryje ir saugojimo politika. R2 dar neprijungta.",status:"Laukia",stage:"Atskiras patvirtintas etapas"},
  {title:"Darbuotojų ir vadybininkų rolės",summary:"Patikrinti skirtingų paskyrų RLS, įmonės duomenų ribas ir priskirtų objektų matomumą; dabar aktyvi tik administratoriaus paskyra.",status:"Laukia",stage:"Po darbuotojų pakvietimų"},
  {title:"Telefonų Push pranešimai",summary:"Vidinis varpelis jau veikia, bet iOS ir Android Push siuntimas bei leidimai dar neįjungti.",status:"Vėlesnis etapas",stage:"Po paskyrų integracijos"},
  {title:"GPS bandymai realiuose telefonuose",summary:"Tikslumo, vienkartinio vietos leidimo, administratoriaus išimties ir serverinio nuotraukų užrakto patikra. GPS pagrindas jau įdiegtas.",status:"Vėlesnis etapas",stage:"Po R2"},
  {title:"Ilgalaikių duomenų atsarginės kopijos",summary:"Veikia įvykių istorija ir rankinis CSV/JSON eksportas, bet patikimo automatinio 5–10 metų archyvo ir atkūrimo dar nėra.",status:"Vėlesnis etapas",stage:"Duomenų saugumas"},
  {title:"Inventoriaus apskaita",summary:"Priemonių likučiai, išdavimas, perspėjimai ir sunaudojimo statistika.",status:"Vėlesnis etapas",stage:"Planuojama"},
  {title:"Automobiliai, kuras ir draudimai",summary:"Atskiras automobilių registras, rida, TA/draudimas ir priskyrimų detalizavimas. V2.1 kol kas saugo tik transporto būdą.",status:"Vėlesnis etapas",stage:"Planuojama"},
  {title:"Analitikos gilinimas",summary:"Kokybės rodikliai ir papildomi laikotarpiai bei eksporto galimybės. Esami analitikos duomenys veikia.",status:"Vėlesnis etapas",stage:"Planuojama"},
];

export const CHANGELOG:ChangeEntry[]=[
 {"version":"V4.5.102","date":"2026-12-21","title":"SMART SIMPLIFICATION – TEST kontrolinis taškas (nepaskelbta)","details":["Patikrintame TEST diegime administratoriaus paskyra per kalendorių sėkmingai sukūrė vienkartinį ir savaitinį darbą, pakeitė laiką, perleido vieną darbą, pakeitė nuolatinį darbuotoją ir sustabdė sintetinį grafiką; atskirai perleistas darbas išsaugotas.","Per Darbai patikrinta: sintetinės nuotraukos įkėlimas, atidarymas, komentaras, neatlikimas, grąžinimas, atlikimas ir kokybės patikra; abu tabeliai užsikrovė, eksportas tapo prieinamas.","Šiame KODO kontroliniame taške darbuotojo ir adreso priskyrimų valdymas nukreipiamas į Kalendorių tik kai paskyra turi atitinkamas peržiūros teises bei adresas aktyvus; išimtys paliktos dėl nepriklausomų modulių prieigos. Darbai naujo darbo kūrimą nukreipia į Kalendorių. Šis kodas dar nesukompiliuotas ir nepaskelbtas.","GPS tikro įrenginio, vadybininko savęs priskyrimo, darbuotojo ir vadybininko vaidmenų, likusių darbų vykdymo dubliavimų bei naujų nukreipimų regresija dar nepatikrinta; TEST paskyrų sąraše aktyvus tik administratorius. LIVE nepakeista; negalima laikyti galutiniu leidimu.","Darbo kortelė iš Kalendoriaus nukreipia į Darbai su pasirinkta data; Darbai redagavimą nukreipia į Kalendorių. Kalendoriuje būsena tik peržiūrima, jeigu pasiekiama Darbai skiltis. Nepriklausomų modulių teisės išsaugotos. 60 grynosios logikos patikrų per V8 praėjo; visas build ir naršyklės regresija neatlikti.","TEST sukurtas sintetinis vadybininko personalo profilis ir darbuotojo kvietimas; prisijungimai dar neaktyvūs. Vadybininko savęs priskyrimas ir realaus įrenginio GPS nepatvirtinti. Jokie LIVE pakeitimai neatlikti.","Darbuotojo TEST paskyros aktyvavimas ir prisijungimas patvirtinti. Darbai ir Kalendorius užsikrovė; su Nuotraukos „Tik peržiūra“ savo darbo atlikimas neprieinamas pagal esamas serverio teises. Pridėtas aiškus trūkstamos teisės pranešimas, nekeičiant autorizacijos.","TEST atsijungimo patvirtinimo klaida atkartota. Kliento POST referrer politika strict-origin, GET lieka no-referrer; tikėtinas naršyklės Origin ir serverio tikslaus Origin reikalavimo konfliktas. Sesijų atšaukimo, saugaus slapuko, readback ir pakartojimo apsaugų nekeista; naujo diegimo patikra dar būtina.","Vadybininko savęs priskyrimas neužbaigtas: darbo ir pasikartojimo sutartys bei esamas Scheduler priima tik darbuotojo personalo vaidmenį. Vadybininko priežiūros laukas nėra vykdytojas. Nepakeista, kad nebūtų nesuderinamų įrašų ir nebūtų pažeistos teisių bei rollback ribos.","TEST diegimas f51e6223-186a-480d-b8d1-72ddb36aa317 (685190745150058eaa76c56f2721e9af0b618e64) patvirtintas. Darbuotojo Kalendorius → Darbai → konkretus darbas veikia; aiškus trūkstamos nuotraukų įkėlimo teisės pranešimas matomas. Atsijungimas vis dar nepatvirtintas.","Cloudflare D1 stebėtame TEST intervale 21:12–21:16 UTC rašymų neužfiksuota. Esamame release-notice-contract jau dokumentuotas tuščios POST užklausos srauto atvejis. Atsijungimo patikra priima tik faktiškai nulinį baitų srautą; netuščias turinys, netinkamas Origin ir metodas atmetami. Pridėti saugūs HTTP/status kodai klaidos diagnostikai, be slapukų, asmens duomenų ir automatinių pakartojimų. Pataisos runtime rezultatas dar nepatvirtintas.","Vadybininko savęs priskyrimas ir realaus telefono GPS lieka nepatvirtinti. Vadybininko darbo rolės ir Scheduler suderinamumas su rollback dar neišspręstas. Jokių migracijų, teisių, R2, LIVE ar automatinių diegimų pakeitimų.","20 tikslinių sintetinių V8 srauto ir atsijungimo patvirtinimo patikrų praėjo; viso Node SQLite/Cloudflare build bei faktinio naršyklės testo dar nėra.","2026-12-22: TEST 3beaf5a5-9bdc-46e8-92e8-818f8e03b033 (be2765e06587df63abe2319f9ea3efc680fe2965) patvirtino darbuotojo ir adreso kortelių nukreipimą į Kalendorių, Darbai → Planuoti kalendoriuje, vadybininko vienkartinio darbo sukūrimą, datos keitimą, adresų tabelio peržiūrą, atlikto darbo nuotraukos bei istorijos peržiūrą ir kokybės statuso keitimą bei grąžinimą. Atsijungimai patvirtinti. Vadybininko savęs priskyrimas nepalaikomas esamos vaidmenų ir Scheduler sutarties; darbuotojo galutinė vykdymo patikra laukia teisingo TEST prisijungimo. GPS žemėlapio OSM plytelėse stebėtas 403; išsaugojimas be patvirtinto žymeklio teisingai atmestas. Parengta siaura OSM plytelių ir Nominatim strict-origin pataisa, bendroji no-referrer politika nepakeista; pridėtas plytelių klaidos pranešimas. Naujas build, fizinio telefono GPS ir darbuotojo atlikimo testai dar neatlikti.","2026-12-22: QA TEST 08 darbuotojas prisijungė. Nuotraukos nebuvimas teisingai atmetė užbaigimą; darbuotojo įkelta sintetinė 640×480 PNG nuotrauka išsaugota WebP (1,3 KB), atidaroma galerijoje ir išliko po perkrovimo. Darbuotojo darbo užbaigimas įrašytas 08:43 LT, istorija ir Atlikta būsena patvirtintos po perkrovimo. Kito QA darbuotojo darbo užbaigimo/įkėlimo valdymas neprieinamas. Vadybininko suplanuotas darbas matomas Kalendoriuje ir atidaromas Darbuose. Aptikta, kad patvirtinto užbaigimo refresh sustabdytas bendros atviro dialogo/hold taisyklės; pridėta speciali tik darbuotojo aiškaus veiksmo readback funkcija, nekeičiant automatinio atnaujinimo apsaugų. Patvirtinus serverio įrašą pakartotinas užbaigimas blokuojamas, kol gaunami nauji duomenys. Naujas build ir runtime patikra dar būtini. Fizinis telefono GPS bei kameros testas ir vadybininko savęs priskyrimas lieka atviri."],"category":"planas"},
 {"version":"V4.5.100","date":"2026-12-18","title":"SMART TABELIS & JOB COMPLETION UX","details":["Adresų tabelyje ankstesnių datų tušti langeliai be pliuso; rankinis įvedimas, sumos ir eksportas nekeičiami.","Kalendoriuje valdymo teisę turinčių paskyrų „Atlikta“ tiesiogiai užbaigia visas priskirtas laiptines ir teritoriją; dalinio atlikimo pasirinkimas išlieka darbo kortelėje.","Darbo kortelėje pašalintas papildomas užbaigimo dialogas; saugojimas per esamą optimistinę eilę, su revizijų ir pakartotinių veiksmų apsaugomis. Kortelė uždaroma priėmus veiksmą į eilę, sėkmė rodoma tik gavus patvirtinimą.","Valdymo teisę turinčioms paskyroms galima užbaigti ankstesnį, šiandienos ir būsimą suplanuotą darbą. Faktinė data šiandienos; numatyta data, ID, istorija, GPS bei kiti veiksmai išsaugoti."]},
 {"version":"V4.5.99","date":"2026-12-16","title":"SMART STABILITY & FUNCTIONALITY PROTECTION","details":["Atkurti adresų archyvavimo ir trynimo veiksmai vadovams su adresų ir kalendoriaus redagavimo teisėmis; negrįžtamas pašalinimas lieka administratoriui. Esami istorijos ir nuotraukų saugos veiksmai išsaugoti.","FUNCTIONALITY PROTECTION LIGHT taisyklė AGENTS.md ir tikslinė regresija; esamas pilnas Cloudflare Build tikrinimas išlieka.","Bendra laiptinių žyma #FEF3C7 / #92400E; kitos paslaugos nekeičiamos.","Darbuotojo vardas redaguojamas pagal nekintantį ID; susietų aktyvių darbų rodomas vardas sinchronizuojamas esamoje audituojamoje transakcijoje, istorijos ir priskyrimų ID nekeičiant.","Darbuotojų tabelyje patikslinti klaidų pranešimai, patikrinti pilno mėnesio rankiniai statusai ir automatinio D prioriteto testai. Tikros įdarbinimo ribos išsaugotos.","Adresų tabelio rankiniai ankstesnių datų laiptinių ir teritorijos kiekiai saugomi esamame veiklos žurnale; galima koreguoti ir atšaukti, įtraukiama į dienos, savaitės, mėnesio sumas bei eksportus. Automatinis faktas turi pirmenybę. Nesukuriami GPS, nuotraukos ar darbų įrašai. Patvirtintos istorijos momentinės kopijos nekinta.","Darbuotojų priskyrimų išdėstymas apsaugo adreso stulpelį ir valdymo mygtukus.","V4.5.99 TEST šaka tiksliai įtraukta į esamą Build leidimų sąrašą; DC MASTER APPROVAL valdiklis, ankstesnės šakos, lockfile, patvirtinimo ir Build apsaugos nekeičiamos.","Integracinio paskyrų testo vardo keitimo lūkestis suderintas su patvirtinta V4.5.99 funkcija; tikrinamas nepakeistas asmens ir paskyros ID, pasenusios revizijos atmetimas ir saugus archyvavimas.","Suderinti senesni bendros spalvų paletės ir nepriklausomų modulių regresijos testai su patvirtinta geltona laiptinių žyma bei adresų archyvavimo teisėmis; kitos spalvos, Jobs meniu draudimas ir teisių apribojimai išlaikyti."],"category":"taisymas"},
 {"version":"V4.5.98","date":"2026-12-16","title":"SMART D1 READ OPTIMIZATION & TABELIS LIMIT FIX","details":["Darbų ir kalendoriaus ribotose užklausose naudojamas esamas įmonės ir ID indeksas; autorizuoto seanso, įmonės, aktyvaus darbuotojo, atšauktų teisių ir duomenų projekcijos sąlygos nekinta. Apžvalgos, nuotraukų ir analitikos užklausos išlaiko ankstesnes ribas bei rezultatus.","Periodinė darbuotojo teisių patikra viena HTTP užklausa grąžina aktualią sesiją tik po esamo nepriklausomo darbuotojo tinkamumo patvirtinimo. 30 sekundžių dažnis, serverio apsaugos, PUSH, istorija, GPS, tabelis bei įrašymo funkcijos nekeičiami.","Vietinė SQLite regresija lygina identiškus rezultatus ir kandidatų tikrinimą. Faktinis Cloudflare TEST D1 sutaupymas ir pilnas Build dar turi būti patvirtinti. Jokių migracijų, saugyklų ar duomenų pakeitimų.","Adresų tabelio pilnas serverio nuskaitymas atskirtas nuo nekintamo mėnesio patvirtinimo įrašo ribos: iki 8 MB skaitymui ir 1,8 MB patvirtinimui, nekeičiant esamo patvirtinto įrašo formato. Jei patvirtinimo įrašas nebetelpa, pilna peržiūra ir eksportas lieka prieinami.","Palikti keturi esami atskiri autorizuoti SELECT skaitymai ir jų konkreti klaidų diagnostika; surinkimas nebekuria papildomo dubliuoto eilučių masyvo. Įrašų ribos atskirtos pagal kolekciją; klaidų diagnostika grąžina tik saugų ribos tipą ir skaitinius dydžius. Autorizacija, archyvas, priskyrimai ir tikslios patvirtinimo sąlygos išsaugotos.","Darbuotojų tabeliui: palikti 3 autorizuoti SELECT skaitymai, sumažintas darbo istorijos projekcijos dydis ir pašalinta nenaudojama grafikų jungtis. Skaitymo riba nuo 1,5 MB iki 8 MB, darbų nuo 5 000 iki 10 000, darbuotojų nuo 2 000 iki 4 000; 20 000 lankomumo įvykių saugos riba išlieka. D/PD, rankinių būsenų prioritetas, pavadavimai, daliniai darbai, archyvas, eksportas ir CAS rašymo apsaugos išsaugoti.","DATA PROTECTION FIRST: izoliuota TEST šaka nuo V4.5.97 LIVE 53e39dc4; atskiri D1/R2 bindingai patikrinti. 0 migracijų, 0 LIVE pakeitimų. Pridėti didelės SQLite suvestinės ir ribų regresiniai testai; Build ir faktinis runtime dar nepatvirtinti."],"category":"taisymas"},
 {"version":"V4.5.97","date":"2026-12-15","title":"SMART SCHEDULE SYNC","details":["Darbuotojo grafiko kortelės periodiškumas ir savaitės dienos skaitomi iš to paties aktualaus aktyvaus priskyrimo kaip redagavimo lange. Visi keturi periodiškumai; laiptinės ir teritorija atskiriamos.","Kai aktyvaus priskyrimo nėra, rodoma istorinio grafiko informacija. Atlikto darbo data ir būsena, GPS, nuotraukos, pavadavimai ir tabelis nekeičiami. Esamas patvirtintas duomenų atnaujinimas, be naujų užklausų ar migracijų."],"category":"taisymas"},
 {"version":"V4.5.96","date":"2026-12-15","title":"SMART FULL MONTH TABELIS","details":["Adresų tabelis pagal nutylėjimą rodo visą pasirinktą mėnesį nuo pirmos dienos. Keičiant mėnesį atkuriama pilno mėnesio peržiūra.","Išlieka rankinis dalinio laikotarpio pasirinkimas, istorija, skaičiavimai, eksportas ir darbuotojų tabelis. TEST duomenys ir QA infrastruktūra į LIVE neperkeliami."],"category":"taisymas"},
 {"version":"V4.5.95","date":"2026-12-15","title":"SMART EMPLOYEE & SCHEDULE MANAGEMENT","details":["Vienas darbuotojas viename valymo bloke; savaitės dienos sujungtos be pasikartojančių tekstų. Nepriskirta – pliusas; priskirta – tik pakeisti, redaguoti ir pašalinti. Vienodas laiptinių ir teritorijos valdymas.","Vienu patvirtintu atominiu veiksmu tvarkomas visas konkretaus darbuotojo ir valymo tipo priskyrimas. Suderinami pasikartojantys grafikai konsoliduojami, neprarandant kitų valymo tipų ar darbo istorijos.","Nuo rytojaus archyvuojami tik nepakeisti būsimi darbai; darbai su istorija, nuotraukomis, pavadavimais, GPS ar atšaukimo įrodymais saugomi. Esami apsaugoti tos pačios dienos darbai nepergeneruojami. Paskyra nešalinama.","Tikrų konfliktų ir pasikeitusių duomenų pranešimai lietuviški. Priskyrimų kontrolė pagal esamas teises; jokių migracijų, naujų integracijų ar LIVE duomenų korekcijų."],"category":"taisymas"},
 {"version":"V4.5.94","date":"2026-12-15","title":"SMART JOB CANCELLATION, SCHEDULE DUPLICATE PROTECTION & ADDRESS ACTION MENU","details":["Laukiančius ir vėluojančius darbus galima atšaukti patvirtinimo lange. Kalendoriuje ir darbų tabelyje atskira būsena; nuolatinis grafikas, istorija ir faktinis atlikimas išsaugomi.","Adreso kortelėje darbuotojai grupuojami pagal ID. Suderinamų savaitinių grafikų sujungimas tik su aiškiu patvirtinimu, versijų ir būsimų darbų įrodymų patikromis. Nauji sutampantys priskyrimai blokuojami; grafiko papildymas saugo nuo papildomų sutampančių vizitų.","Trijų taškelių meniu atsidaro kortelės viršuje, jos nestumdamas; galimi veiksmai pagal esamas teises. Aktyvaus adreso pašalinimas pirmiausia perkelia į archyvą.","Patikrinti 123 LIVE grafikai (120 aktyvių); viena sutampanti Algirdo g. 16 grupė. LIVE duomenys nekeisti. ZERO MIGRATIONS; tik TEST kandidatas."],"category":"funkcija"},
 {"version":"V4.5.93","date":"2026-12-15","title":"SMART COMPACT ADDRESS CARD & DIRECT EMPLOYEE ASSIGNMENT","details":["Pašalintas individualus laiptinės aukštų ir apskaitos valdymas. Bendras namo koeficientas taikomas visoms laiptinėms, atliktų darbų faktai išsaugoti.","Kompaktiška vienodo stiliaus adreso kortelė: atskiri laiptinių ir teritorijos blokai, priskirti darbuotojai, artimiausi darbai, instrukcijos ir plano miniatiūra.","Tiesiogiai iš adreso kortelės priskiriamas darbuotojas, redaguojamas arba perleidžiamas pasirinkto valymo tipo grafikas. Bendro grafiko padalijimas atominis; kito valymo tipo darbuotojas ir periodiškumas išsaugomi. Esamos teisės, istorija ir konfliktų patikros išlaikytos.","Vadybininko apžvalga rodo darbų sąrašą ir valymo filtrus, kai suteikta apžvalgos ir kalendoriaus peržiūra. Atskiro Darbai modulio ir paskyrų teisių nekeičia."],"category":"funkcija"},
 {"version":"V4.5.92","date":"2026-12-15","title":"SMART PERSONNEL, JOB ACTIONS & STAIRCASE ACCOUNTING","details":["Vairuotojo pažymėjimo abi pusės redaguojamos personalo profilyje; administratorius mato mėlyną Teisės žymą, kai abi pusės patvirtintos saugykloje. Esama privati R2 saugykla ir dokumento tikrinimas išsaugoti.","Istorinių ir neaktyvių grafikų valdymo ikonėlės matomos su paaiškinimu, aktyvus būsimas grafikas redaguojamas atskirai. Naujo priskyrimo pradinis valymo tipas pagal darbuotojo pareigas; rankinis pasirinkimas ir esamų grafikų redagavimas nekinta.","Aukštų pasirinkimas 1–16, esami didesni skaičiai išsaugomi. Nuo 9 aukštų automatiškai 2 apskaitos vienetai, rankiniu būdu 1/2/3 bendram namui arba konkrečiai laiptinei. Tabelio faktas išsaugo apskaitos svorius, dalinis atlikimas skaičiuoja tik pasirinktas laiptines; istorija neperrašoma."],"category":"funkcija"},
 {"version":"V4.5.91","date":"2026-12-15","title":"SMART TERRITORY PLAN UPLOAD","details":["Teritorijos plano nuotraukų pasirinkimas matomas ir kuriant naują adresą. Galima pasirinkti kelias nuotraukas, pašalinti pasirinkimą ir išsaugoti kartu su adresu.","Pirma patvirtinamas naujas adresas, tada jo ID naudojamas esamam WebP įkėlimo endpointui. Dalinis įkėlimas aiškiai pranešamas, naujas adresas nekuriamas pakartotinai; neaiškus įkėlimas automatiškai nekartojamas.","Esama redagavimo galerija, teisių, aplinkos ir saugyklos apsaugos išsaugotos. Jokių migracijų ar naujų integracijų."],"category":"taisymas"},
 {"version":"V4.5.90","date":"2026-12-15","title":"SMART ADDRESS FORM UX","details":["Aptarnavimo datos prie adreso viršuje; valymo dažnumas atskirai Laiptinių ir Teritorijos blokuose. Informacinis dažnumas nekuria grafiko.","Laiptinių juostoje pliusas iškart po paskutinės laiptinės, pasirinktos laiptinės šalinimo mygtukas šalia numerio. Numerio keitimas, individualūs laukai, ankstesnis pridėjimo ir šalinimo mechanizmas išsaugoti.","Administratorius, objekto būsena, prioritetas ir GPS bendroje namo informacijoje. Teritorijos plotas, pastebėjimai ir planų nuotraukos teritorijos bloke. Nebelieka trijų atskirų apatinių nustatymų blokų. Jokio serverio, duomenų struktūros, teisių ar integracijų pakeitimo."],"category":"taisymas"},
 {"version":"V4.5.89","date":"2026-12-15","title":"SMART ADDRESS FORM & STAIRCASE INSTRUCTIONS","details":["Pridėjimo ir redagavimo forma: Laiptinės ir Teritorija greta dideliame ekrane, telefone viena po kitos. Laiptinės pasirenkamos atskirais mygtukais, išlaikant numerį, kodą, aukštus, vandens ir įrankių vietas, pastabas, pridėjimą ir pašalinimą.","Atskiras kiekvienos laiptinės instrukcijų laukas saugomas esamame adreso JSON. Instrukcijos rodomos adreso kortelėje, peržiūroje, darbo formoje ir konkrečios priskirtos laiptinės darbo detalėse. Ankstesnės instrukcijos ir pastabos neperrašomos; kodų prieigos apsauga išlieka.","Bendra objekto informacija ir GPS atskirai, aptarnavimo datos, dažnumas, prioritetas, administratorius, teritorijos plotas ir planų nuotraukos išsaugoti. Naujos migracijos, CRON ar integracijos nereikalingos."],"category":"funkcija"},
 {"version":"V4.5.88","date":"2026-12-15","title":"SMART INDEPENDENT MODULE ACCESS","details":["Darbuotojų tabelio aiški peržiūros ir redagavimo teisė nepriklauso nuo Darbų meniu prieigos. Išlaikyta Darbuotojų peržiūros / redagavimo sąlyga, aktyvios paskyros, įmonės ir individualaus įrašo kontrolė.","Vadybininko Kalendoriaus redagavimo teisė leidžia kurti, priskirti, redaguoti ir valdyti darbų būsenas be Darbų meniu. Kalendoriaus peržiūra nesuteikia rašymo teisės; eilinio darbuotojo užduočių atlikimo ir administratoriaus negrįžtamų veiksmų apsaugos išlaikytos. Esamų paskyrų nustatymai nekeičiami.","Bendras darbų šaltinis ir patvirtintų įrašų atnaujinimas išsaugoti. Tabelis grįžus į programėlę patikrina naujausius duomenis ne dažniau kaip po 15 sekundžių, be papildomo periodinio nuskaitymo. Migracijų ar naujų integracijų nereikia."],"category":"taisymas"},
 {"version":"V4.5.87","date":"2026-12-15","title":"UNIVERSAL SPEED & BACKGROUND LOADING PRO","details":["Patvirtintų inventoriaus sąrašų, kortelių, nuotraukų metaduomenų ir ribotos analitikos skaitymai naudoja esamą izoliuotą sesijos atmintį. 30 sekundžių TTL, ne daugiau kaip 6 saugomi rinkiniai ir 6 vykdomi skaitymai; iki 5 sekundžių šviežias rezultatas nekartoja užklausos. Vienodos vykdomos užklausos sujungiamos, nepatvirtintas rezultatas pašalinamas. Teisių ar sesijos pasikeitimas pakeičia bendrą duomenų tiekėją.","Pagrindinių kolekcijų pirmasis prioritetinis skaitymas atskiras, likusios nepriklausomos kolekcijos skaitomos po dvi. Inventoriaus nepriklausomi SQL skaitymai lygiagretinami mažomis grupėmis; esamos užklausos, autorizacija, rašymas, GPS, PUSH ir R2 nekinta.","Bendra galerija gali atsiverti prieš visą pagrindinių duomenų rinkinį. Darbo pasirinkimas, fotografavimas ir administravimo veiksmai saugomi patvirtintų duomenų sąlygomis. Inventoriaus nuotraukų ir dokumentų metaduomenų užklausa bendra; klaidingos tuščios būsenos nerodomos laukiant pirmo patvirtinimo. Filtrai, istorija ir sesijų izoliacija išlaikomi.","Nustatymuose administratoriui rodomi iki 60 šios sesijos atminties, užklausų, duomenų paruošimo ir kadro intervalo matavimų; jokių naujų tinklo užklausų, CRON, migracijų ar saugyklų. 16 izoliuotų JavaScript patikrų sėkmingos su imituotu laikrodžiu ir atšaukimu. 20 greitų to paties sąrašo nuskaitymų su papildoma vienalaike užklausa sukėlė 1 skaitymą; tai nėra naršyklės ar LIVE D1 matavimas. Pilna regresija ir tikras UI našumas laukia TEST."],"category":"funkcija"},
 {"version":"V4.5.86","date":"2026-12-15","title":"UNIVERSAL BACKGROUND ENGINE V1.0","details":["Bendra sesijos operacijų eilė pagrindiniams duomenims ir inventoriui, atskirų įrašų apsauga, patvirtintų veiksmų rodymas ir nepatvirtintų rezultatų stabdymas. Pagrindiniai šalinimo langai uždaromi priėmus operaciją, navigacija neblokuojama.","Kalendorius rodo patvirtintus darbų duomenis nelaukdamas viso rinkinio. Žinomų įrašymų susijusių kolekcijų atnaujinimas; nežinomoms operacijoms pilna patikra. Esama autorizacija išlaikoma; papildoma sesijos tapatybės patikra.","Paskyrų saugos operacijos, medijos įkėlimas ir sudėtingos formos išlaiko atskiras patvirtinimo ribas. Pranešimų šalinimo dialogai uždaromi anksčiau. Visiškas naršyklės uždarymas nėra garantuotas foninis vykdymas.","26 izoliuotos kodo patikros sėkmingos. Pilna regresija, naršyklės, greičio ir D1 apkrovos matavimai laukia TEST."],"category":"funkcija"},
 {"version":"V4.5.85","date":"2026-12-15","title":"SMART SCHEDULE CONVERSION","details":["Esamas grafikas redaguojamas nekeičiant darbuotojo ir adreso priskyrimo. Vienkartiniam darbui keičiant periodiškumą į savaitinį arba kas dvi savaites iš anksto pasiūloma ankstesnė savaitės diena; mėnesinis periodas naudoja esamą datos taisyklę.","Redagavimo lange išvardijami suderinami būsimi vienkartiniai grafikai ir reikalaujama aiškaus sujungimo patvirtinimo. Tiksliai tikrinami ID, revizijos, darbuotojas, paslaugos, laikas, transportas, pastabos ir laiptinių pasirinkimas. Kito darbuotojo, nesuderinami ar pasikartojantys konfliktai automatiškai nekeičiami.","Atominė D1 transakcija archyvuoja tik patvirtintus nepakeistus būsimus darbus, deaktyvuoja patvirtintas taisykles ir kuria vieną naują grafiką be dublikatų; ankstesni ir šiandienos darbai, nuotraukos, GPS, tabelio faktai, individuali istorija bei priskyrimas neliečiami. Pakeisti, pavadavimą ar įrodymus turintys darbai ir nesuderinama planinė apskaita blokuoja sujungimą. Esamas 27 dienų būsimo generavimo horizontas išlaikytas.","Naudojamas bendras Europe/Vilnius datos skaičiavimas su serveriu, esama autorizacija, būsenos patikra ir auditas. Naujos migracijos ar infrastruktūra nereikalingos."],"category":"funkcija"},
 {"version":"V4.5.84","date":"2026-12-15","title":"SMART UNIVERSAL PERMISSIONS","details":["Automobiliams, kuro apskaitai, valymo priemonėms ir įrankiams suteikiamos atskiros Nėra prieigos, Peržiūrėti ir Redaguoti teisės. Naujos teisės pagal nutylėjimą nesuteikiamos; privačių automobilių prieiga lieka atskira.","Bendras inventoriaus dizainas, meniu, šablonai, paskyrų teisių istorija ir peržiūra. Naujas navigacijos įrašas atsispindi teisių medyje, nepatvirtintas modulis lieka užrakintas.","Serveris tikrina įmonę, aktyvią sesiją, darbuotoją, modulį, konkretų įrašą ir veiksmą. Kuro čekiai atskiriami nuo kitų dokumentų. Nuolatinis trynimas ir vairuotojų jautrių dokumentų valdymas lieka administratoriui; esami privačių automobilių savininkų leidimai išsaugoti.","Esamas PUSH mechanizmas papildytas tik individualiais inventoriaus priminimais pagal leidimą. Teisės saugomos esamame atominiame paskyros įvykyje, be naujos migracijos ar infrastruktūros."],"category":"funkcija"},
 {"version":"V4.5.83","date":"2026-12-14","title":"SMART TERRITORY PLAN & LOADING UX","details":["Teritorijos planų galerija atidaryta tiesiai esamo adreso redagavimo lange. Nuotraukos išsaugomos atskirai, WebP ir miniatiūros; adresų redagavimo leidimas suteikia įkėlimą ir perkėlimą į šiukšliadėžę, negrįžtamas šalinimas lieka administratoriui.","Plano peržiūra atidaroma dialoge, įskaitant laukimą, tuščią būseną ir klaidas; esamas PhotoViewer leidžia padidinti ir perjungti nuotraukas.","Adresai rodomi iš patvirtintos dalinės kolekcijos nelaukiant viso paketo. Rašymas ir priklausomi filtrai lieka apsaugoti. Vienas besisukantis indikatorius vietoje foninio atnaujinimo teksto. Adreso redagavimo langas uždaromas po patvirtinto serverio įrašymo ir D1 readback; viso paketo patikra tęsiama su esama rašymo apsauga. Klaidos rodomos, patvirtinti duomenys išlaikomi tik to paties autorizuoto seanso ribose. Automatinis grafikų papildymas atskiria patvirtintus valymo tipo neatitikimus ir tęsia kitus grafikus; nesuderinti įrašai nekeičiami, kalendoriuje rodomas aiškus perspėjimas. Neaiškus įrašymas vis dar stabdomas be pakartojimo."],"category":"funkcija"},
 {"version":"V4.5.82","date":"2026-12-14","title":"SMART TERRITORY PLAN – DIRECT VIEW","details":["Kortelėje po teritorijos informacija nedidelė akytė Peržiūrėti planą. Nuotrauka atidaroma tiesiogiai esamoje peržiūros funkcijoje, užkraunama tik paspaudus; laiptinė, kodas ir kitos funkcijos nekeičiamos.","Pašalintas atskiras vieno adreso importavimo laukelis. Patvirtintas paketas priimamas per esamą administratoriaus plano nuotraukos įkėlimą; R2 ir D1 išlieka autorizuoti ir atskirti.","Teritorijos metaduomenų atnaujinimas saugo pilną ankstesnį įrašą, keičia tik aiškiai nurodytus laukus. Vienam patvirtintam V. Krėvės pr. 65 objektui leidžiama pakeisti savininko pavyzdinį 556 m² į 6337 m², kiti konfliktai blokuojami.","Rankiniu būdu galima pasirinkti vieną ar kelias nuotraukas. Kiekviena konvertuojama į pilną WebP ir WebP miniatiūrą; rodomas patvirtintas įkėlimo kiekis. Paprastas nuotraukų įkėlimas nekeičia adreso duomenų. Atskirame patvirtinto JSON paketo kelyje tikrinamas abiejų WebP variantų turinys."],"category":"funkcija"},
 {"version":"V4.5.81","date":"2026-12-14","title":"SMART TERRITORY AREA IMPORT – SINGLE ADDRESS PILOT","details":["Adresų kortelės ir redagavimas: Administratorius (Bustas, Santermita, Kita su pavadinimu), teritorijos plotas nepriklausomai nuo valymo tipo, seno ploto žyma ir atskiri pastebėjimai. Esamos instrukcijos, laiptinės, grafikai ir duomenys išlaikyti.","Teritorijų galerija atidaroma tik paspaudus Peržiūrėti plotą. Esamą R2 saugyklą skaito autorizuotos adresų peržiūros paskyros; įkėlimas ir šalinimas lieka administratoriui. Nuotraukų įrašymas naudoja esamą WebP procesą.","Vienam bandomajam V. Krėvės pr. 65, Kaunas adresui parengtas patikrintos kontrolinės sumos importo paketas: Bustas, 6337 m², senas plotas, pastebėjimas ir originalus dokumento vaizdas. Nėra automatinių LIVE įrašų; importas iš patvirtinto administratoriaus seanso, sustoja dėl nesutampančių esamų laukų, kitų adresų neliečia. 0 migracijų, 0 naujų Connections."],"category":"funkcija"},
 {"version":"V4.5.80","date":"2026-12-14","title":"SMART TABELIS ROW HIGHLIGHT","details":["Pridėti M – Mamadienis / tėvadienis ir K – Kita su privalomu iki 160 simbolių paaiškinimu. Leidžiama planuoti ateityje; M ir K sumuojami atskirai, Dirbta = D + PD. K paaiškinimai matomi langelyje, CSV/XLSX ir PDF priede. Esamas įvykių JSON, be migracijų ir papildomų periodinių užklausų.","Darbuotojų tabelyje užvedus pelę švelniai paryškinama visa eilutė nuo fiksuoto vardo iki paskutinės suvestinės reikšmės. Vardo langelis turi stipresnį atspalvį.","Paspaudus arba palietus vardą paryškinimas fiksuojamas; pakartotinis paspaudimas panaikina, pakeitus filtrą ar mėnesį išvalomas. Veikia ir klaviatūra.","Dabartinės dienos, savaitgalių ir statusų spalvos, slinkimas, darbo dienų sumos, eksportas ir redagavimas išsaugoti. Vien tik vietinė UI būsena: 0 papildomų D1 užklausų, migracijų ar teisių pakeitimų."],"category":"funkcija"},
 {"version":"V4.5.79","date":"2026-12-14","title":"SMART TABELIS ACCESS FIX","details":["Darbuotojų tabelis turi savarankišką Nėra / Peržiūrėti / Redaguoti leidimą. Vienoda navigacija ir serverio autorizacija abiem personalo paskyrų rolėms; reikia esamų Darbuotojų ir Darbų peržiūros teisių, redaguoti reikia Darbuotojų redagavimo.","Esama Adresų tabelio teisė išsaugota. Patvirtintos vienos direktorės paskyros pradinė teisė, kol administratorius aiškiai ją pakeis; kitoms paskyroms papildomos teisės nesuteikiamos. Ankstesnė teisėta vadybininkų prieiga išsaugoma iki individualaus pasirinkimo.","Nauja reikšmė išsaugoma atominiame paskyros teisių istorijos įraše, nekeičiant esamos 0022 D1 lentelės. Rankiniai statusai, automatinis D, PD, darbo istorija ir eksportai nepakeisti."],"category":"funkcija"},
 {"version":"V4.5.78","date":"2026-12-14","title":"SMART EMPLOYEE TABELIS & BACKGROUND LOADING","details":["Darbuotojų tabelis: D/PD/A/L/N/G/AT, mėnesiai, filtrai, lankomumo dienų sumos, darbų faktas ir perleidimai, Excel/CSV/PDF, darbuotojų darbo laikotarpiai ir archyvas.","Excel istorija neimportuojama. D* automatiškai apskaičiuojamas, jei bent vienas darbas visiškai atliktas ir neliko galiojančių neatliktų ar dalinai atliktų darbų; PD = 0,5 dienos. Rankinis statusas visada turi pirmenybę, grąžinus automatinį režimą perskaičiuojama pagal darbus. Būsenos išsaugomos kaip atskiri esamos veiksmų apskaitos įrašai; naudojamos jau suteiktos personalo, darbų ir tabelio teisės. Kalendoriaus datos, adresų ir darbų filtrai, personalo navigacija bei patikrinimų antraštė pasiekiami nelaukiant pilno paketo; nepatvirtinti duomenys nerodomi kaip nuliniai, rašymas apsaugotas."],"category":"funkcija"},
 {"version":"V4.5.77","date":"2026-12-12","title":"SMART ADDRESS CARD V3.0","details":["Kompaktiška adresų kortelė: bendras namo aukštų skaičius, priskyrimai, artimiausias darbas, laiptinės ir kodai, teritorijos prieigos laiptinė bei įrankiai.","Išsaugoti ankstesni individualūs aukštai, kodai ir visi redagavimo laukai; nauji neprivalomi laukai esamame adreso JSON. Leidimai, D1 schema, R2 ir resursų monitoringas nekeičiami."],"category":"funkcija"},
 {"version":"V4.5.76","date":"2026-12-11","title":"Tabelio, žinučių ir grafikų stabilumas","details":["Suvienodintas tabelio laikotarpis, bendros žinučių kortelės ir tos pačios sesijos foninis duomenų atnaujinimas.","Tikslesnis grafikų papildymo klaidų atpažinimas; išlaikoma pakartotinių įrašų ir privačių duomenų apsauga.","Cloudflare resursuose paliekami faktiniai D1 ir R2 saugyklų dydžiai. Paskyros naudojimo statistikos integracijos atsisakyta.","Esami įmonės automobilių ir privačių dokumentų leidimai nekeičiami. 0 migracijų."],"category":"taisymas"},
 {"date":"2026-12-11","version":"V4.5.75","title":"SMART STABILITY & DAILY WORK UX","details":["Kompaktiškos adresų kortelės: laiptinės numeris ir leidžiamas kodas, išskleidžiama papildoma informacija.","Tabelio datos pasirinkimas keičia peržiūros laikotarpį, ne faktinius darbus ar oficialią apskaitą.","Atsijungimo patvirtinimas ir sesijos readback; išsaugomas leistinas PUSH nukreipimas po prisijungimo.","Cloud Resource Monitor V1.1 atskiria išjungtą nuotraukų saugyklą nuo klaidos; kai ji išjungta, atskiras tik administratoriaus autorizuotas D1 dydžio skaitymas pateikia šios DB dydį, matavimo laiką, Free orientyro likutį ir procentus. R2 apribojimai išsaugoti, paskyros Analytics nepasiekiama. Jokio papildomo polling.","SMART ACCOUNT SWITCH atsisakyta; originalios paskyros, teisės ir meniu peržiūra išsaugotos. 0 migracijų."],"category":"taisymas"},
 {"date":"2026-12-11","version":"V4.5.74","category":"taisymas","title":"SMART CALENDAR RECOVERY","details":["Automatinio grafikų papildymo klaida nebeišvalo kalendoriaus prieš saugų esamų duomenų readback.","Jei dalis darbų galėjo būti sukurta, vieną kartą skaitomi serverio duomenys; nepavykęs planas automatiškai nekartojamas tol, kol jo diena arba priklausomybių versijos nepasikeičia.","Rodomas tik saugus diagnostikos kodas. Jei readback nepavyksta, išlieka esama apsauga nuo nepatvirtintų duomenų naudojimo.","Serverio grafikų generavimo, GPS, dublikatų, DB schemos ir autorizacijos logika nepakeista. Konkretaus LIVE serverio atsakymo priežastis dar nepatvirtinta."]},
 {"date":"2026-12-10","version":"V4.5.73","category":"taisymas","title":"D1 SMART PERFORMANCE & RESOURCE PROTECTION","details":["Pašalintos pasikartojančios schemos patikros iš teisių skaitymo ir neperskaitytų pranešimų skaitiklio; išlaikytos serverio autorizacijos ir visų kitų žinučių operacijų schemos apsaugos.","Inventoriaus priminimų planuoklis tikrina esamą žymeklį tiesiogiai; prieš realų pristatymą išlaikyta lentelės patikra, tvarkaraštis ir deduplikacija.","Prioritetinis atidarytos skilties skaitymas, ankstyva Apžvalga, analitika ir istorija; nereikalingi ne administratoriaus kolekcijų skaitymai atidėti. Bendras užkrovimo indikatorius ir saugumo kortelės išdėstymas pataisyti.","Nuotraukų skaičiai pagal poreikį, trumpas tos pačios sesijos rezultato panaudojimas, pasikeitimo anuliavimas ir lygiavertis esamo indekso SQL puslapiavimas. Jokio naujo periodinio tikrinimo.","Kompaktiška adresų informacija ir jau leisti kodai; esamos serverio prieigos nepakeistos. Administratoriaus resursų kortelė rodo patvirtintus saugyklos dydžius; paskyros Analytics dar neprijungta.","TEST atkūrimas: patikslintos saugyklos ir analitikos regresinės patikros, išlaikant visus apsaugos reikalavimus.", "Kandidatas, ne LIVE; faktinė našumo ir paskyrų regresija dar privaloma. 0 migracijų."]},
 {version:"V4.5.72",date:"2026-12-10",title:"UNIVERSAL APPLICATION ARCHITECTURE",category:"taisymas",details:["Viena maršrutų sistema ir originalios kortelės, dialogai, navigacija bei bendras duomenų teikėjas visoms paskyroms.","Veiksmai ir duomenys ribojami pagal suteiktas teises, serverio patikrą ir būtinas atlikimo įrodymų apsaugas. Fono skaitymai atskirti nuo realaus įrašymo.","Kandidatas TEST validacijai; faktinė skirtingų paskyrų naršyklės patikra dar būtina. PUSH ir DB struktūra nepakeisti."]},
 {version:"V4.5.71",date:"2026-12-10",title:"UNIVERSAL APPLICATION & UPDATE",category:"funkcija",details:["Laiptinių pasirinkimas 1–10, paslėpti adresų importo mygtukai; eksporto funkcijos nepakeistos.","Bendri kalendoriaus, darbų, adresų, personalo, patikrinimų komponentai; visi 13 modulių turi teisių valdomą peržiūros kelią.","Automatinio atnaujinimo sauga, aiški rolės korekcija, modalų ir sidebar apsauga. PUSH veikimo kodas išsaugotas.","Kandidatas: TEST ir LIVE aktyvavimas tik po atskirų patvirtinimų; administratoriaus kritinės operacijos ir darbuotojo atlikimo įrodymai apsaugoti."]},
 {version:"V4.5.70",date:"2026-12-10",title:"Kompaktiškos laiptinės ir adresų forma",category:"funkcija",details:["Keturios tuščios laiptinės naujiems adresams ir išskleidžiama papildoma informacija.","Teritorijos forma ir prieigos kodų autofill apsauga."]},
 {"version":"V4.5.69","date":"2026-12-10","title":"Personalo UX ir individualūs paskyrų leidimai","details":["Vairuotojo pažymėjimo datos ir kategorijų pasirinkimas; darbuotojo kortelės peržiūra.","Bendri apžvalgos, darbų, adresų, personalo, kalendoriaus ir nuotraukų komponentai, laikantis individualių duomenų teisių.","Dropdown ir akytės, meniu peržiūra, teisių istorija bei vardiniai šablonai. Vardiniams šablonams ir atskirai tabelio teisei reikalinga 0022 schema. Administravimo ir privačių duomenų apsaugos išsaugotos.","Kandidatas; TEST ir LIVE aktyvavimas tik po atskirų patvirtintų patikrų."],"category":"funkcija"},
 {version:"V4.5.64",date:"2026-12-09",title:"SMART WORK MANAGEMENT & PROFESSIONAL UX",category:"funkcija",details:["TEST kandidatas: darbo laiptinių pasirinkimas, dalinio atlikimo apskaita, pasikartojančių grafikų schema, šiandienos indikatorius, suskleidžiamos sumos, modalų fonas, darbų archyvavimas ir kompaktiška istorija.","Nedestruktyvus 0021 schemos kandidatas tik konkrečių grafikų laiptinėms; neaktyvuojamas automatiškai. LIVE V4.5.63 nepakeista."]},
 {version:"V4.5.63",date:"2026-12-09",title:"SMART TABELIS ir pavadavimų valdymas",category:"funkcija",details:["Nesusietų darbų peržiūra ir pagrįstas susiejimas, dvipusis pavadavimas, išskleidžiama darbų istorija, atskiri plano ir fakto skaičiavimai bei eksportai.","Vienkartinis darbo perleidimas esamam arba laikinam darbuotojui, naudojant esamus profilius ir apsaugą nuo dublikatų; be naujos paskyros ar grafiko. Atnaujinimas tik pagal poreikį ir slinkimo pataisa."]},
 {version:"V4.5.62",date:"2026-12-09",title:"SMART TABELIS – paprastas duomenų nuskaitymas",category:"taisymas",details:["Atskiri darbuotojų, adresų, darbų ir grafikų SELECT, kaip esamame CoreData. Jokių papildomų duomenų lentelių. Istoriniai darbai ir patvirtintos mėnesio versijos išlieka.","Kiekvieno nuskaitymo etapo klaidos atskirtos, prieiga tikrinama prieš ir po nuskaitymo, mėnesio patvirtinimas išlaiko atominę duomenų patikrą."]},
 {version:"V4.5.61",date:"2026-12-09",title:"SMART TABELIS – duomenų nuskaitymo ir krovimo pataisa",category:"funkcija",details:["Mėnesio šaltinis nuskaitomas atskiromis apskaitos eilutėmis, su vienos užklausos duomenų vientisumu. Klaidos kodas rodomas aiškiai, atnaujinimas animuojamas.","Laikina jau įkeltų darbų peržiūra nepakeičia patvirtintų ataskaitų. Nepatvirtintas eksportas ir mėnesių patvirtinimas blokuojami."]},
 {version:"V4.5.60",date:"2026-12-09",title:"SMART TABELIS V1.0 ir vieninga UX",category:"funkcija",details:["Adresų meniu su tabeliu, mėnesinės laiptinių ir teritorijų ataskaitos, faktinis atlikimas, pavadavimai, savaitinės sumos, filtrai ir eksportas.","Naujų darbų apskaitos kiekiai fiksuojami istorijoje. Ankstesni nežinomi kiekiai neimituojami. Mėnesio patvirtinimo įrašai saugomi atskirai. Adresų veiksmai vienodo aukščio."]},
 {version:"V4.5.59",date:"2026-12-09",title:"Smart UX & Vehicle Management",category:"funkcija",details:["Momentinis kalendoriaus būsenų atnaujinimas ir tikslinis patvirtinimas. Grąžinimo ikona atliktiems ir neatliktiems darbams; vėluojančių veiksmų datos sutvarkytos.","Kuro įrašų redagavimas ir saugus pašalinimas iš aktyvios istorijos, čekius išsaugant. Alyvos kortelėje faktinė ridos atnaujinimo data. Be migracijų."]},
 {version:"V4.5.58",date:"2026-12-09",title:"Vėluojantys darbai ir planavimas",category:"funkcija",details:["Darbo kortelėje iškart parenkamas jos adresas.","Ketvirtas oranžinis Vėluojantys filtras, kortelės ir kalendoriaus žymėjimas; atšaukimas saugo istoriją ir nekeičia nuolatinio grafiko.","Priskirtam vadybininkui su darbų ir kalendoriaus redagavimo teisėmis – vėluojančio darbo atšaukimas. Be migracijų."]},
 {version:"V4.5.57",date:"2026-12-09",title:"Smart Calendar & Work Management",category:"funkcija",details:["Suskleistas darbuotojo grafikas, pašalintas dubliuojamas savaitės planas. Vienodos kalendoriaus darbo kortelės ir keturios kompaktiškos ikonos.","Dienos darbų kategorijos, atlikimo ir neatlikimo fiksavimas, vienkartinis perleidimas su istorija. Pirminės datos ir nuolatiniai grafikai išlieka. Tabelis ir prieigų pertvarkymas atidėti."]},
 {version:"V4.5.56",date:"2026-12-09",title:"Aktyvūs ir neaktyvūs darbo skelbimai",category:"funkcija",details:["Viršuje trys skaitikliai ir filtrai; tuščia senoji šiukšliadėžė paslėpta, techninis D1 tekstas pašalintas.","Aktyvavimo būsena išsaugoma kartu su skelbimu. Deaktyvavimas išlaiko nuorodą, istoriją ir individualius priminimus; aktyvuojant grąžinamos tik anksčiau įjungtos paskyros. Jokių migracijų.","Suderinta bendra pranešimų gavėjų politika įrašyta kaip atskiras būsimas etapas."]},
 {version:"V4.5.55",date:"2026-12-09",title:"Skelbimų nustatymų kompaktiškos kortelės",category:"taisymas",details:["Darbo skelbimų nuorodų forma ir telefono PUSH nustatymai pagal nutylėjimą suskleisti, vienodo stiliaus su skelbimų kortelėmis.","Antraštėje matoma prenumeratos būsena; išsaugoti formos duomenys, nustatymai, atkūrimo ir bandymo veiksmai. Tik UX, be migracijų."]},
 {version:"V4.5.54",date:"2026-12-09",title:"Kompaktiškos skelbimų kortelės",category:"taisymas",details:["Pagal nutylėjimą suskleistos kortelės; vienu metu atverta viena. Matomas pavadinimas, būsena ir artimiausias priminimas.","Rikiavimas pagal aktyvaus priminimo laiką; išsaugoti visi esami veiksmai, priminimų nustatymai, istorija ir PUSH nuorodų atvėrimas. Tik UX, be migracijų."]},
 {version:"V4.5.53",date:"2026-12-09",title:"Įmonės duomenų matomumas",category:"taisymas",details:["Darbuotojai, adresai, darbai, kalendorius ir išsaugotos darbų nuotraukos pagal suteiktus modulių leidimus visos įmonės mastu.","Privatūs dokumentai ir sistemos administravimas atskirai; pilnas delegavimas dar nebaigtas."]},
 {version:"V4.5.52",date:"2026-12-09",title:"Paskyrų aktyvavimo ir D1 parengties pataisymas",category:"taisymas",details:["Palaikoma pilna 0019 grafikų schema, išlaikytos ankstesnės saugumo patikros.","Kvietimų ir slaptažodžio atkūrimo techninių klaidų diagnostika; jokios migracijos."]},
 {version:"V4.5.51",date:"2026-12-09",title:"Personalo langai ir vairuotojų dokumentai",category:"funkcija",details:["Slenkami personalo langai ir patogūs veiksmai.","Privatūs administratoriaus vairuotojo dokumentai, galiojimo būsena.","Automobilio priskyrimas ir istorija. Be migracijų; PUSH ir delegavimas atskirai."]},
 {version:"V4.5.50",date:"2026-12-09",title:"Asmeninė paskyra, kompaktiškas meniu ir prieigos šablonai",category:"funkcija",details:["Savo slaptažodžio keitimas su dabartinio slaptažodžio patikra ir kitų sesijų atšaukimu.","Atskiri administratoriaus skelbimų, paskyrų valdymo ir GPT puslapiai; išlaikytos senos nuorodos.","Direktorės pareigos per esamą vadybininko rolę; naujų paskyrų numatytieji leidimai, esamos teisės nekeičiamos.","Asmeninė paskyra visiems ir prisitaikanti apatinė navigacija. Be migracijų."]},
 {version:"V4.5.49",date:"2026-12-09",title:"Administratoriaus teisės ir paprastesnis darbų planavimas",category:"taisymas",details:["Administratoriaus Private Mode, savininko izoliacija.","Aiškus kalendoriaus mygtukas ir rankinis darbo planavimas.","Trys GPT leidimų pasirinkimai, išsaugoti ankstesni leidimai."]},
 {version:"V4.5.48",date:"2026-12-09",title:"Patikrų planavimas, privatūs automobiliai ir pranešimai",category:"funkcija",details:["Kalendoriaus patikros planavimas iš pasirinkto darbo.","Privačių automobilių leidimai, savininko jungiklis ir izoliuota 0020 schema.","Pranešimo nuoroda į esamą programėlės langą."]},
 {"version":"V4.5.47","date":"2026-12-09","title":"Profesionalus dienos, savaitės ir mėnesio kalendorius","details":["Kompaktiškas dienos, savaitės ir mėnesio pasirinkimas, navigacija ir faktinės suvestinės. Žalios, melsvos, violetinės ir neutralios darbų tipų žymos.","Savaitės planas pagal dienas, mėnesio spalviniai indikatoriai ir pasirinktos dienos darbai po kalendoriumi. Darbai grupuojami pagal tipus; rodomas tik faktiškai priskirtas pradžios laikas.","Išlaikytas darbuotojų filtras, spausdinimas, darbo kortelės ir ankstesnių neatliktų darbų rodymas šiandien. Darbai, grafikai, adresai ir kodai nekeičiami."],"category":"funkcija"},
 {"version":"V4.5.46","date":"2026-12-08","title":"Valymo tipų spalvos ir paprastesnės kortelės","details":["Laiptinių valymas žalias, teritorijos melsvas, mišrus tipas violetinis. Vienodas žymų stilius darbų, adresų, kalendoriaus ir personalo grafikų peržiūrose.","Darbo valdymas vienoje kortelėje be priklijuotos apatinės juostos. Išsaugoti, Redaguoti, Pašalinti, Užbaigti ir Atšaukti; išlaikytos išsaugojimo, GPS ir archyvavimo apsaugos.","Adreso kortelėje nerodomas darbų istorijos sąrašas ir sena vieno darbo forma. Esamas darbo kūrimas perkeltas į antraštę. Darbų istorija ir visi įrašai išsaugomi."],"category":"funkcija"},
 {"version":"V4.5.45","date":"2026-12-08","title":"Adresų rikiavimas ir filtrai","details":["Adresų paieška papildyta kompaktišku rikiavimo ir filtrų valdymu. Numatyta lietuviška A–Ž tvarka su natūraliais namų numeriais.","Filtrai pagal miestą, valymo tipą, darbuotoją, esamų laiptinių kodų buvimą, priskyrimą, būseną ir prioritetą. Paskutinis pasirinkimas išlaikomas naršant programėlėje.","Tik sąrašo pateikimo pakeitimas. Adresai, kodai, priskyrimai ir kiti įrašai nekeičiami."],"category":"funkcija"},
 {"version":"V4.5.44","date":"2026-12-08","title":"Mobilūs redagavimo langai ir programėlės atnaujinimai","details":["Adresų, darbų, darbuotojų ir grafikų formų uždarymas nepriklauso nuo nesusijusio automatinio papildymo. Išsaugojimo saugikliai ir pradinė redaguojamo įrašo revizija išlieka.","Automatinis grafikų papildymas paleidžiamas ramybės metu, sustoja tarp patvirtintų užklausų, pratęsia patvirtintą progresą ir be naujų darbų nekartoja visos duomenų peržiūros.","Programėlės versijos patikrinimas Nustatymuose ir pranešimas apie naują leidimą. Neišsaugoti duomenys, įrašymai, nuotraukos bei atidaryti dialogai saugomi."],"category":"taisymas"},
 {"version":"V4.5.43","date":"2026-12-08","title":"Darbuotojų savaitės grafikai ir priskyrimų valdymas","details":["Objektų statistika remiasi esamais priskyrimais ir grafikais. Pasirinktos, užimtos ir laisvos dienos atskiriamos spalva; rodoma pasirinkta diena.","Grafiko redagavimas, perkėlimas, pašalinimas ir pridėjimas tiesiog darbuotojo kortelėje. Pakeitimai tik po administratoriaus veiksmo, išsaugant istoriją.","Individualių laiptinių prieigos informacija redaguojama esamoje administratoriaus sąsajoje; kodai pagal nutylėjimą paslėpti. Importas nekartojamas."],"category":"funkcija"},
 {"version":"V4.5.42","date":"2026-12-08","title":"Objektai, darbuotojų priskyrimai ir lankstesni darbo grafikai","details":["Individualūs laiptinių duomenys, teritorijos informacija, darbuotojų objektų ir savaitės grafikų peržiūra bei atnaujintas pasirinkimo režimas.","Savaitiniai, kas dvi savaites ir mėnesiniai grafikai; 0019 schema patikrinta TEST ir LIVE.","Adresų archyvavimo ir nuotraukų valdymo patobulinimai. Importo peržiūra ir planavimas; masinis LIVE importas dar neaktyvus, realūs adresai ir priskyrimai dar neimportuoti."],"category":"funkcija"},
 {"version":"V4.5.41","date":"2026-12-08","title":"Keturi praktiniai atnaujinimai","details":["Skelbimo istorijos išvalymas.","Vienas darbas laiptinei ir teritorijai, nuotraukų zonų filtras.","Archyvo galutinis trynimas ir supaprastinta nuotraukų šiukšliadėžė. Saugomi bendri grafikai, susietų įrašų kontrolė ir R2 patikros."],"category":"funkcija"},
 {"version":"V4.5.40","date":"2026-12-08","title":"Smart AutoSave UX ir Universal Sharing Manager","details":["Darbų kortelės išsaugojimo būsenos, esamo darbo automatinis saugojimas, naujo darbo ir būsenos patvirtinimas.","Vieningas nuotraukų ir kortelių dalijimasis, originalūs failai, PDF / tekstas / paveikslėlis, ZIP atsisiuntimo alternatyva. Atskiras darbuotojo dalijimosi leidimas, jokio automatinio el. laiško siuntimo."],"category":"funkcija"},
 {"version":"V4.5.39","date":"2026-12-07","title":"Atskira DC personalo prieigos kontrolė","details":["Administratorius gali aiškiai suteikti ir atšaukti tik darbuotojų kortelių valdymo prieigą konkrečiai DC paskyrai.","Prieigos kontrolė atskirta nuo prisijungimo paskyrų, kitų modulių bei kitų projektų. Aktyvacija tik po atskiros duomenų bazės migracijos."],"category":"funkcija"},
 {"version":"V4.5.38","date":"2026-12-07","title":"Darbuotojų importas ir neprivaloma darbo pradžia","details":["Darbuotojo kortelę galima sukurti be darbo pradžios datos, vėliau ją papildyti. Esami darbo laikotarpiai išsaugomi.","Administratoriaus darbuotojų importas iš dviejų stulpelių, peržiūra ir dublikatų patikra. Prisijungimo paskyros automatiškai nekuriamos."],"category":"funkcija"},
 {"date":"2026-12-06","version":"V4.5.37","category":"funkcija","title":"Vienoda pasirinkimo išvaizda ir bendra šiukšliadėžė","details":["Vienoda varnelė ir datų filtrų rėmeliai.","Atkūrimas į originalią vietą, atskirti archyvai, galutinis failų šalinimas bei saugios susietų įrašų patikros."]},
 {"date":"2026-12-06","version":"V4.5.36","category":"funkcija","title":"Atskiras objekto planas ir patogesnės nuotraukos","details":["Atskiras kelių plano nuotraukų įkėlimas, peržiūra ir pašalinimas; darbo nuotraukos nekeičiamos.","Vienas nuotraukų blokas su žymų, datų filtrais ir pažymėtų nuotraukų perkėlimu į šiukšliadėžę."]},
 {"date":"2026-12-06","version":"V4.5.35","category":"funkcija","title":"Individualūs laiptinių kodai, objekto planas ir datos","details":["Individualios laiptinės ir kodai visiems valymo tipams; ankstesni bendri kodai išsaugomi.","Vienodo aukščio laiptinių laukai ir į modalą telpančios aptarnavimo datos.","Objekto informacijoje rodomos pažymėtos plano nuotraukos, naudojant esamą galeriją ir prieigos kontrolę."]},
 {"date":"2026-12-06","version":"V4.5.34","category":"taisymas","title":"Pranešimų būsenos, versijų istorija ir pokalbių atkūrimas","details":["Sinchronizuoti neperskaitytų žinučių skaitikliai ir atskirti gautų bei išsiųstų pokalbių atsakymai.","Visi nepatvirtinti versijų pranešimai nuo seniausio iki naujausio; kiekviena versija patvirtinama atskirai.","Naujas kito dalyvio atsakymas grąžina jo paslėptą pokalbį į aktyvų sąrašą; Push ir individualios būsenos išlaikomos."]},
 {"date":"2026-12-06","version":"V4.5.33","category":"funkcija","title":"Automatinis žinučių perskaitymas","details":["Gautos žinutės ir atskiri atsakymai pažymimi perskaitytais tik matomame aktyviame lange; fone ir šiukšliadėžėje nepažymimi.","Neperskaitytų žinučių skaitikliai apima pokalbių atsakymus, išlaikant paskyrų izoliaciją.","Pašalinti rankinio perskaitymo mygtukai, vienas aiškus atsakymo mygtukas, pristatymo diagnostika išskleidžiama. D1 schema ir Push siuntimas nekeičiami."]},
 {"date":"2026-12-06","version":"V4.5.32","category":"taisymas","title":"Stabilus mobilus išdėstymas, ikonėlės ir dialogai","details":["Išskleistos inventoriaus kortelės telpa puslapyje; lentelės slenka savo viduje, antraštė ir navigacija išlaiko plotį.","Fiksuoto aukščio ikonėlių langas ir 130 vietinių ikonėlių, išsaugant visus ankstesnius ID.","Bendras apvalintas patvirtinimų dizainas, tarpai nuo ekrano kraštų, aiškūs veiksmai.","Atidarius meniu ar dialogą fonas užrakinamas; vidinis slinkimas ir nuotraukų gestai išsaugomi. D1 ir R2 nekeičiami."]},
 {"date":"2026-12-06","version":"V4.5.31","category":"funkcija","title":"Bendras užkrovimas, kuro filtrai ir vizualus ikonėlių katalogas","details":["Vienodas centruotas užkrovimo indikatorius ir tekstas visuose puslapių užkrovimuose; vietinės operacijos išlaikytos.","Kuro mėnesio ir automobilio filtrai atskirti, vienodo aukščio; mėnesio laukas apribotas Safari naršyklėje.","70 vietinių spalvotų ikonėlių ir miniatiūrų, lietuviški pavadinimai, paieška, kategorijos bei patvirtinimas. Esami ikonėlių ID, D1 schema ir R2 nuotraukos išsaugoti."]},
 {"date":"2026-12-06","version":"V4.5.30","category":"taisymas","title":"Automobilių priežiūra, ridos data ir archyvo trynimas","details":["Rodomi tik įvesti techninės priežiūros terminai; alyvos keitimo data ir rida bei likę kilometrai.","Automobilio ridos data atnaujinama tik pasikeitus ridai; istorinės datos neišgalvojamos.","Galutinis archyvo trynimas patvirtinus: išvalomi susiję inventoriaus įrašai ir privačios nuotraukos. D1 schema nekeičiama."]},
 {"date":"2026-12-06","version":"V4.5.29","category":"taisymas","title":"Inventoriaus kortelių perbraukimas ir archyvas","details":["Perbraukus kortelę į kairę – redaguoti arba perkelti į archyvą. Įprastas paspaudimas išlaikytas.","Automobilių, priemonių ir įrankių archyvas, atkūrimas su būsenos pasirinkimu.","Galutinis trynimas tik patvirtinus ir tik be susijusių dokumentų, istorijos ar priminimų. D1 schema ir esama nuotraukų sistema nekeičiamos."]},
 {"date":"2026-12-05","version":"V4.5.28","category":"funkcija","title":"Inventorius ir kompaktiška navigacija","details":["Grupuotas meniu, inventoriaus ir nustatymų submeniu, individualus gautų pranešimų skaitiklis.","Automobiliai, kuras, priemonės, įrankiai, individualios kategorijos, matavimo vienetai, judėjimo ir priskyrimų istorija.","Atskiros privačios WebP galerijos, dokumentų ir kuro čekių nuotraukos, pagrindinė nuotrauka, masinis trynimas ir atkūrimas.","Push priminimai 30, 14 ir 7 dienos prieš terminą Lietuvos laiku 09:00 arba pasiekus mažo likučio ribą. El. pašto kanalas atidėtas savininko prašymu.","Kandidatas: būtina atskira inventoriaus D1 schema, TEST ir regresijos validacija. Ankstesnė 0014 schema ir V4.5.27 LIVE nepakeistos."]},
 {"date":"2026-12-05","version":"V4.5.27","category":"funkcija","title":"Bendros nuotraukų galerijos masinis valdymas","details":["Kompaktiški checkbox nuotraukų viršuje kairėje, pasirinkimo skaitiklis, Visos, Atšaukti ir šiukšliadėžės ikona su kiekiu.","Visos apima visus aktyvaus sąrašo puslapius. Tik patvirtinti ID siunčiami esamam administratoriaus soft-trash mechanizmui; fizinis trynimas nevykdomas.","Darbų galerijos, objektų istorija, esama šiukšliadėžė, nuotraukų peržiūra, teisės ir V4.5.26 pataisymas išsaugoti."]},
 {"date":"2026-12-05","version":"V4.5.26","category":"taisymas","title":"Darbuotojo nuotraukos peržiūros pataisymas","details":["Profilio redagavimo lange nuotrauka apribota fiksuotu 80 × 80 px apskritimu, nepriklausomai nuo nuotraukos proporcijų. Įkėlimo ženkliukas lieka matomas už apskritimo krašto.","Personalo sąrašas, formos laukai, nuotraukų įkėlimo ir pašalinimo logika, autorizacija, R2 ir D1 0014 schema nekeičiami."]},
 {"date":"2026-12-05","version":"V4.5.25","category":"funkcija","title":"Paprastesnė nuotraukų peržiūra ir personalo nuotraukos","details":["Mobiliajame telefone vienas nuolatinis valdymas: informacija, minusas, atstatymas paspaudus procentus, pliusas. Kompiuteryje papildomai išplėtimas.","Kompaktiškos galerijos kortelės pagal patvirtintą vizualą, išlaikant visus filtrus, metaduomenis ir veiksmus.","Pašalinti techniniai saugyklos užrašai. Neprivaloma darbuotojo nuotrauka kortelės viršuje ir personalo sąraše; be nuotraukos paliekama ikona.","Profilio nuotraukos atskirame privačiame saugyklos kataloge, tik esamam administratoriui. Esami personalo laukai, paskyros, darbo istorija, D1 schema ir darbų nuotraukos nekeičiami."]},
 {"date":"2026-12-05","version":"V4.5.24","category":"funkcija","title":"Greitieji atsakymai ir maksimaliai didelė nuotraukų peržiūra","details":["Nauji greitųjų atsakymų tipai: Taip / Ne, Atlikta / Neatlikta ir Dalyvausiu / Nedalyvausiu. Individualios būsenos, suvestinė, atsakymo laikas, atskiras deduplikuotas Push įvykis.","Nuotraukos peržiūrimos beveik visame ekrane, valdikliai virš nuotraukos. Išlaikyti 100–500 % didinimas, swipe, pinch ir klaviatūra; pridėtas pelės ratukas.","0014 papildanti schema: senų pranešimų semantika išlieka. Nauji tipai aktyvuojami tik patvirtinus schemą; migracijos ir LIVE leidimas dar nepatvirtinti."]},
 {"date":"2026-12-05","version":"V4.5.23","category":"taisymas","title":"Masinis žinučių trynimas ir atskira šiukšliadėžė","details":["Gautos žinutės trinamos vienu grupiniu veiksmu iki 50 įrašų vienoje D1 transakcijoje; didesnis pasirinkimas padalijamas į grupes. Patvirtinami konkretūs ID, o ne triggerių paveiktų eilučių skaičius.","Atskira Šiukšliadėžė su grįžimo veiksmu, gautų ir išsiųstų ištrintų žinučių skiltimis bei aiškiais valdymo mygtukais.","Paskyrų izoliacija, susirašinėjimo istorija, esamas D1 fence, PUSH, Scheduler ir D1 schema išsaugoti. Faktinė ankstesnė klaida nepatvirtinta be jos kodo; tiksliniai testai parengti."]},
 {"date":"2026-12-05","version":"V4.5.22","category":"taisymas","title":"Atskiras versijos perskaitymo patvirtinimas kiekvienai paskyrai","details":["Aiškus version-only POST, palaikomas ir tuščias HTTP srautas. Išlaikyta tikslaus Origin, aktyvios sesijos ir versijos kontrolė.","D1 rašymas ir patikrinimas viename batch pagal patvirtintus įmonės ir naudotojo ID, būsenos atskirtos ir išlieka tarp įrenginių. Klaidoms rodomas konkretus saugus kodas.","Dizainas, D1 schema, esami pranešimai, PUSH ir Scheduler nekeičiami. Tikslinis HTTP handler testas su sintetinėmis atskiromis paskyromis; LIVE naršyklės patikra reikalinga."]},
 {"date":"2026-12-05","version":"V4.5.21","category":"taisymas","title":"Atnaujinimų skydelis ir automatinis duomenų atnaujinimas","details":["Pranešimų skydelis dešinėje kompiuteryje, apačioje telefone; perskaitymo POST naudoja tikslų saugų Origin, serverio paskyrų izoliacija nepakeista.","Pašalinti įprasti apžvalgos, gavėjų ir priminimų būsenos atnaujinimo mygtukai; automatiniai skaitymai, funkcinės operacijos ir klaidų atkūrimas išsaugoti.","FAST RELEASE: vienas izoliuotas pakeitimų paketas, esami automatiniai build testai ir vienas LIVE išleidimas; infrastruktūros privalomi patvirtinimai išlieka. SSL ir Cloudflare dizainas, D1 schema, PUSH ir Scheduler nepakeisti."]},
 {"date":"2026-12-05","version":"V4.5.20","category":"funkcija","title":"Automatiniai atnaujinimai, asmeniniai versijų pranešimai ir gyvenamoji vieta","details":["Pašalintas programėlės atnaujinimo raginimas, palikta automatinio saugaus atsinaujinimo apsauga. Vykdomos operacijos ir duomenų atnaujinimo funkcijos išsaugotos.","Desktop ir Mobile varpelis rodo paskutinį naują leidimą, kol konkreti paskyra patvirtina peržiūrą. D1 saugoma viena versijos peržiūros būsena paskyrai, nesiunčiamas papildomas Push.","Darbuotojo kortelėje neprivalomas gyvenamosios vietos adresas ir miestas / rajonas, „Kitas“ leidžia įrašyti gyvenvietę. Adresas matomas tik administratoriui; esami personalo laukai ir istorija nekeičiami.","0013 papildanti D1 schema; TEST, regresijos, atsarginė kopija ir LIVE patvirtinimas atskirai. Kandidatas dar nėra paskelbtas."]},
 {date:"2026-12-04",version:"V4.5.19",category:"taisymas",title:"Asmeninės žinučių šiukšlinės ir D1 saugyklos valymas",details:["Gautų ir išsiųstų žinučių kopijas kiekviena paskyra valdo atskirai.","Gavėjui galutinai pašalinus kopiją, siuntėjo istorija išsaugoma iki jo galutinio pašalinimo. Nauji atsakymai į negrįžtamai pašalintą pokalbį nebesiunčiami.","Bendri žinutės įrašai ir nebenaudojami Push įrašai fiziškai pašalinami tik nebelikus jų savininkų. Migracija 0012 nedestruktyvi esamiems įrašams; TEST ir LIVE atskiri patvirtinimai."],commits:[]},
 {date:"2026-12-05",version:"V4.5.18.1",category:"taisymas",title:"Atsakymų Push nepriklauso nuo perskaitymo būsenos",details:["Kiekvienas naujas pokalbio atsakymas turi atskirą Push įvykį abiem kryptimis, net jei atsakymas perskaitytas prieš siuntimą.","Esami gavėjų, paslėptų žinučių, prenumeratų ir pakartotinio siuntimo saugikliai išsaugoti.","D1 0011 schema ir ankstesnis žinučių valdymas nepakeisti. Pilnas žinučių izoliacijos paketas V4.5.19 išlieka atskiroje šakoje."],commits:[]},
 {date:"2026-12-04",version:"V4.5.18",category:"taisymas",title:"Push prenumeratos atkūrimas ir tikslesnės siuntimo būsenos",details:["404/410 bandomojo siuntimo atveju atšaukiama tik tiksli nebegaliojanti prenumerata.","Šio įrenginio registracijos būsena atnaujinama sugrįžus į programėlę; prenumerata atkuriama naudotojo veiksmu, išlaikant autorizacijos ir sutikimo saugiklius.","Dalinis siuntimas nebevaizduojamas kaip visų įrenginių sėkmė. D1 schemos, planavimo ir kitų projektų nustatymai nekeičiami."],commits:[]},
 {date:"2026-12-03",version:"V4.4.35",category:"taisymas",title:"Tikslus priminimų laikas ir Push siuntimo būsenos",details:["Rankinis priminimas išsaugo pasirinktą Lietuvos laiką be intervalo ir rezervo; patvirtinamas serverio perskaitymu.","Žinučių Push eilė išsaugoma prieš grąžinant atsakymą; administratoriui rodomos ribotos gavėjų ir atsakymų siuntimo būsenos.","Skelbimų priminimuose rodomi esami siuntimo rezultatai ir kopijuojama saugi diagnostika. Faktinis Scheduler Worker atnaujinimas ir įrenginių testai tikrinami atskirai.","V4.4.34 sendPush, raktai, rankinis testas, sesijos ir DB schema nepakeisti."],commits:[]},
 {date:"2026-12-03",version:"V4.4.34",category:"taisymas",title:"Cloudflare Push užklausų suderinamumas",details:["Push ir Scheduler siunčia su manual peradresavimo režimu; peradresavimai griežtai atmetami.","Ribota tinklo diagnostika, paaiškinimai ir kopijavimo mygtukas be slaptų duomenų.","Esamų raktų, schemos ir autorizacijų nekeista; Scheduler Worker šaltinis parengtas, faktinis diegimas ir telefono pristatymas tikrinami atskirai."],commits:[]},
 {date:"2026-12-03",version:"V4.4.33",category:"taisymas",title:"Web Push diagnostika ir siuntimo patikimumas",details:["Ribota saugi Push paslaugos klaidų diagnostika, be prenumeratų ar raktų atskleidimo.","VAPID parašo patikra, laikinas JWT pakartotinis naudojimas vykdymo aplinkoje ir prenumeratos rakto patikra.","Darbuotojų žinučių TTL 60 minučių, svarbių Push pranešimų skubumas high.","Esamos autorizacijos, D1/R2, vidinės žinutės ir Scheduler konfigūracija nekeisti; faktinis pristatymas tikrinamas įrenginyje."],commits:[]},
 {date:"2026-12-03",version:"V4.4.32",category:"funkcija",title:"Paskyrų kvietimai, individualios teisės ir darbo užbaigimas",details:["Rankiniu būdu kopijuojamos vienkartinės aktyvavimo bei atkūrimo nuorodos be el. pašto integracijos; aktyvavimas tik po atskiros konfigūracijos.","Pradinės teisės nustatomos prieš kvietimą, o atnaujinimas prisijungus priklauso nuo patvirtinto saugumo režimo.","Darbuotojo darbo užbaigimas su nuosava išsaugota nuotrauka, priskyrimu ir GPS patikra, kai objektui ji taikoma.","Teksto dydis 90–150 %, analitikos datos laukeliai, veiksmų istorija administratoriaus nustatymuose.","Bandomasis Push ir skelbimų priminimų sąsajos pataisos; suplanuotų užduočių infrastruktūra ir saugojimo politika įjungiama atskirai."],commits:["0ea93e0d490f0988ff0dd0ff3ff7c78a644485ce"]},
 {date:"2026-12-03",version:"V4.4.31",category:"funkcija",title:"Nuotraukų valdymas, grafiko PDF ir skelbimų priminimai",details:["Atskira administratoriaus šiukšliadėžė, pasirinkimas, masinis trynimas ir amžiaus filtrai.","50/100 nuotraukų bei adresų puslapiavimas ir tik peržiūrai skirta objekto nuotraukų istorija.","A4 grafiko peržiūra, diena/savaitė/mėnuo, PDF ir bendrinimas.","Slenkantys skelbimų priminimai ir bendra ŠA Web Push sistema žinutėms bei atsakymams; siuntimas tik po atskiros konfigūracijos ir patikros.","Atnaujinta pakeitimų istorija ir aktualus darbų planas."],commits:["1505a5337693aa8c63b3287d4f83ed635aadb7af"]},
 {date:"2026-12-03",version:"V4.4.2",category:"taisymas",title:"Nuotraukų, grafikų ir programėlės optimizavimas",details:["11 patvirtintų pataisymų; Preview ir LIVE 440/440 testų PASS.","Nepertraukiamas fotografavimas, laikina R2 įkėlimo eilė ir faktinis versijos numeris.","Automatinis grafikų papildymas, kompaktiška adreso forma, gatvė/numeris, miesto pasirinkimas ir laiptinių/kodo laukeliai.","Navigacijos žymeklis, faktinis nuotraukų skaičius, kompaktiška analitika, aukštos raiškos nuotraukų išankstinis užkrovimas."],commits:["003e0ca55ccbb29ca1c4907a4bf002643c702f82"]},
 {date:"2026-12-03",version:"V4.4.1",category:"taisymas",title:"Nuotraukų ir PWA naudojimo patobulinimai",details:["Bendra nuotraukų galerija, laikinos peržiūros ir saugus įkėlimo pakartojimas.","PWA versijos patikra nepertraukiant aktyvių veiksmų."],commits:["c6494f21906a7ac55fd37b83d360c1bf2560ff86"]},
 {date:"2026-12-02",version:"V4.4",category:"funkcija",title:"Saugykla, analitika ir pranešimai",details:["R2/D1 užimtumo rodikliai, WebP fotografavimo ir viso ekrano peržiūros pataisymai.","Analitika, patikrinimai, įvykių istorija ir vidiniai pranešimai. Fizinis nuotraukų šalinimas audituojamas."],commits:["e6a87205ceafac8bfe36213d58cf57cf95b58b22"]},
 {date:"2026-12-02",version:"V4.3",category:"infrastruktūra",title:"Izoliuota Cloudflare darbo aplinka",details:["Privati D1/R2 saugykla, WebP įkėlimas, autorizuotos nuotraukų peržiūros ir saugus trynimas.","TEST ir Production atskyrimas; ankstesni duomenys neperkelti automatiškai."],commits:["b2a6538184a0df28c3ece78b0a0210a065f20b8c"]}
];
export const ROADMAP:PlannedEntry[]=[
 {title:"Telefonų Push pranešimai",summary:"V4.4.31 bendra žinučių, atsakymų ir skelbimų Push sistema; aktyvaciją bei pristatymą patvirtinti realiuose įrenginiuose.",status:"Laukia",stage:"V4.4.31"},
 {title:"GPS bandymai realiuose telefonuose",summary:"iPhone ir Android GPS, leidimai bei serverio apsaugos.",status:"Laukia",stage:"Patikra"},
 {title:"Ilgalaikių duomenų atsarginės kopijos",summary:"Patikrinti esamą atkūrimo ir atsarginių kopijų būseną.",status:"Laukia",stage:"Patikra"},
 ...LEGACY_ROADMAP.filter(x=>["Papildoma kalba","Inventoriaus apskaita","Automobiliai, kuras ir draudimai","Analitikos gilinimas"].includes(x.title))
];
