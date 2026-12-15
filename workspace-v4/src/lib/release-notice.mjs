// Public release summaries, starting with V4.5.20 (release acknowledgement introduced).
const history=[
  {
    "version": "V4.5.20",
    "date": "2026-12-05",
    "title": "Automatiniai atnaujinimai, asmeniniai versijų pranešimai ir gyvenamoji vieta",
    "details": [
      "Pašalintas programėlės atnaujinimo raginimas, palikta automatinio saugaus atsinaujinimo apsauga. Vykdomos operacijos ir duomenų atnaujinimo funkcijos išsaugotos.",
      "Desktop ir Mobile varpelis rodo paskutinį naują leidimą, kol konkreti paskyra patvirtina peržiūrą. D1 saugoma viena versijos peržiūros būsena paskyrai, nesiunčiamas papildomas Push."
    ]
  },
  {
    "version": "V4.5.21",
    "date": "2026-12-05",
    "title": "Atnaujinimų skydelis ir automatinis duomenų atnaujinimas",
    "details": [
      "Pranešimų skydelis dešinėje kompiuteryje, apačioje telefone; perskaitymo POST naudoja tikslų saugų Origin, serverio paskyrų izoliacija nepakeista.",
      "Pašalinti įprasti apžvalgos, gavėjų ir priminimų būsenos atnaujinimo mygtukai; automatiniai skaitymai, funkcinės operacijos ir klaidų atkūrimas išsaugoti."
    ]
  },
  {
    "version": "V4.5.22",
    "date": "2026-12-05",
    "title": "Atskiras versijos perskaitymo patvirtinimas kiekvienai paskyrai",
    "details": [
      "Aiškus version-only POST, palaikomas ir tuščias HTTP srautas. Išlaikyta tikslaus Origin, aktyvios sesijos ir versijos kontrolė.",
      "D1 rašymas ir patikrinimas viename batch pagal patvirtintus įmonės ir naudotojo ID, būsenos atskirtos ir išlieka tarp įrenginių. Klaidoms rodomas konkretus saugus kodas."
    ]
  },
  {
    "version": "V4.5.23",
    "date": "2026-12-05",
    "title": "Masinis žinučių trynimas ir atskira šiukšliadėžė",
    "details": [
      "Gautos žinutės trinamos vienu grupiniu veiksmu iki 50 įrašų vienoje D1 transakcijoje; didesnis pasirinkimas padalijamas į grupes. Patvirtinami konkretūs ID, o ne triggerių paveiktų eilučių skaičius.",
      "Atskira Šiukšliadėžė su grįžimo veiksmu, gautų ir išsiųstų ištrintų žinučių skiltimis bei aiškiais valdymo mygtukais."
    ]
  },
  {
    "version": "V4.5.24",
    "date": "2026-12-05",
    "title": "Greitieji atsakymai ir maksimaliai didelė nuotraukų peržiūra",
    "details": [
      "Nauji greitųjų atsakymų tipai: Taip / Ne, Atlikta / Neatlikta ir Dalyvausiu / Nedalyvausiu. Individualios būsenos, suvestinė, atsakymo laikas, atskiras deduplikuotas Push įvykis.",
      "Nuotraukos peržiūrimos beveik visame ekrane, valdikliai virš nuotraukos. Išlaikyti 100–500 % didinimas, swipe, pinch ir klaviatūra; pridėtas pelės ratukas."
    ]
  },
  {
    "version": "V4.5.25",
    "date": "2026-12-05",
    "title": "Paprastesnė nuotraukų peržiūra ir personalo nuotraukos",
    "details": [
      "Mobiliajame telefone vienas nuolatinis valdymas: informacija, minusas, atstatymas paspaudus procentus, pliusas. Kompiuteryje papildomai išplėtimas.",
      "Kompaktiškos galerijos kortelės pagal patvirtintą vizualą, išlaikant visus filtrus, metaduomenis ir veiksmus."
    ]
  },
  {
    "version": "V4.5.26",
    "date": "2026-12-05",
    "title": "Darbuotojo nuotraukos peržiūros pataisymas",
    "details": [
      "Profilio redagavimo lange nuotrauka apribota fiksuotu 80 × 80 px apskritimu, nepriklausomai nuo nuotraukos proporcijų. Įkėlimo ženkliukas lieka matomas už apskritimo krašto.",
      "Personalo sąrašas, formos laukai, nuotraukų įkėlimo ir pašalinimo logika, autorizacija, R2 ir D1 0014 schema nekeičiami."
    ]
  },
  {
    "version": "V4.5.27",
    "date": "2026-12-05",
    "title": "Bendros nuotraukų galerijos masinis valdymas",
    "details": [
      "Kompaktiški checkbox nuotraukų viršuje kairėje, pasirinkimo skaitiklis, Visos, Atšaukti ir šiukšliadėžės ikona su kiekiu.",
      "Visos apima visus aktyvaus sąrašo puslapius. Tik patvirtinti ID siunčiami esamam administratoriaus soft-trash mechanizmui; fizinis trynimas nevykdomas."
    ]
  },
  {
    "version": "V4.5.28",
    "date": "2026-12-05",
    "title": "Inventorius ir kompaktiška navigacija",
    "details": [
      "Grupuotas meniu, inventoriaus ir nustatymų submeniu, individualus gautų pranešimų skaitiklis.",
      "Automobiliai, kuras, priemonės, įrankiai, individualios kategorijos, matavimo vienetai, judėjimo ir priskyrimų istorija."
    ]
  },
  {
    "version": "V4.5.29",
    "date": "2026-12-06",
    "title": "Inventoriaus kortelių perbraukimas ir archyvas",
    "details": [
      "Perbraukus kortelę į kairę – redaguoti arba perkelti į archyvą. Įprastas paspaudimas išlaikytas.",
      "Automobilių, priemonių ir įrankių archyvas, atkūrimas su būsenos pasirinkimu."
    ]
  },
  {
    "version": "V4.5.30",
    "date": "2026-12-06",
    "title": "Automobilių priežiūra, ridos data ir archyvo trynimas",
    "details": [
      "Rodomi tik įvesti techninės priežiūros terminai; alyvos keitimo data ir rida bei likę kilometrai.",
      "Automobilio ridos data atnaujinama tik pasikeitus ridai; istorinės datos neišgalvojamos."
    ]
  },
  {
    "version": "V4.5.31",
    "date": "2026-12-06",
    "title": "Bendras užkrovimas, kuro filtrai ir vizualus ikonėlių katalogas",
    "details": [
      "Vienodas centruotas užkrovimo indikatorius ir tekstas visuose puslapių užkrovimuose; vietinės operacijos išlaikytos.",
      "Kuro mėnesio ir automobilio filtrai atskirti, vienodo aukščio; mėnesio laukas apribotas Safari naršyklėje."
    ]
  },
  {
    "version": "V4.5.32",
    "date": "2026-12-06",
    "title": "Stabilus mobilus išdėstymas, ikonėlės ir dialogai",
    "details": [
      "Išskleistos inventoriaus kortelės telpa puslapyje; lentelės slenka savo viduje, antraštė ir navigacija išlaiko plotį.",
      "Fiksuoto aukščio ikonėlių langas ir 130 vietinių ikonėlių, išsaugant visus ankstesnius ID."
    ]
  },
  {
    "version": "V4.5.33",
    "date": "2026-12-06",
    "title": "Automatinis žinučių perskaitymas",
    "details": [
      "Gautos žinutės ir atskiri atsakymai pažymimi perskaitytais tik matomame aktyviame lange; fone ir šiukšliadėžėje nepažymimi.",
      "Neperskaitytų žinučių skaitikliai apima pokalbių atsakymus, išlaikant paskyrų izoliaciją."
    ]
  },
  {
    "version": "V4.5.34",
    "date": "2026-12-06",
    "title": "Pranešimų būsenos, versijų istorija ir pokalbių atkūrimas",
    "details": [
      "Sinchronizuoti neperskaitytų žinučių skaitikliai ir atskirti gautų bei išsiųstų pokalbių atsakymai.",
      "Visi nepatvirtinti versijų pranešimai nuo seniausio iki naujausio; kiekviena versija patvirtinama atskirai.",
      "Naujas kito dalyvio atsakymas grąžina jo paslėptą pokalbį į aktyvų sąrašą; Push ir individualios būsenos išlaikomos."
    ]
  },
  {
    "version": "V4.5.35",
    "date": "2026-12-06",
    "title": "Individualūs laiptinių kodai, objekto planas ir datos",
    "details": [
      "Laiptinių numeriai ir individualūs kodai visiems valymo tipams, ankstesni bendri kodai išsaugomi.",
      "Sulyginti laiptinių ir aptarnavimo datų laukai, objekto planai rodomi iš esamų nuotraukų."
    ]
  },
  {
    "version": "V4.5.36",
    "date": "2026-12-06",
    "title": "Atskiras objekto planas ir patogesnės nuotraukos",
    "details": [
      "Objekto planai įkeliami tiesiai į atskirą kortelę, nepriskiriant darbo nuotraukų.",
      "Pašalintas dubliuotas nuotraukų istorijos blokas. Adreso nuotraukoms – kompaktiški žymų ir datų filtrai, pažymėtų nuotraukų perkėlimas į šiukšliadėžę."
    ]
  },
  {"version":"V4.5.37","date":"2026-12-06","title":"Vienoda pasirinkimo išvaizda ir bendra šiukšliadėžė","details":["Vienodi pasirinkimo langeliai kairėje, ryškesni datų laukų rėmeliai ir atkūrimo mygtukai.","Objektų planai, darbo ir inventoriaus failai bei profilio nuotraukos turi atkuriamą trynimą. Atskirti archyvai ir šiukšliadėžė; galutinį įrašų šalinimą riboja susietų duomenų apsauga."]}
,
  {"version":"V4.5.38","date":"2026-12-07","title":"Darbuotojų importas ir neprivaloma darbo pradžia","details":["Darbuotojo kortelę galima sukurti be darbo pradžios datos, vėliau ją papildyti. Esami darbo laikotarpiai išsaugomi.","Administratoriaus darbuotojų importas iš dviejų stulpelių, peržiūra ir dublikatų patikra. Prisijungimo paskyros automatiškai nekuriamos."]}
,
  {"version":"V4.5.39","date":"2026-12-07","title":"Atskira DC personalo prieigos kontrolė","details":["Administratorius gali aiškiai suteikti ir atšaukti tik darbuotojų kortelių valdymo prieigą konkrečiai DC paskyrai.","Prieigos kontrolė atskirta nuo prisijungimo paskyrų, kitų modulių bei kitų projektų. Aktyvacija tik po atskiros duomenų bazės migracijos."]},
  {"version":"V4.5.40","date":"2026-12-08","title":"Darbų išsaugojimo būsena ir universalus dalijimasis","details":["Esamo darbo laukai automatiškai saugomi; kuriant naują darbą ir keičiant būseną išlieka aiškus patvirtinimas. Rodomos saugojimo, sėkmės ir klaidos būsenos.","Nuotraukų ir kortelių dalijimasis per telefono programėles, PDF / tekstas / paveikslėlis bei ZIP atsisiuntimas. Darbuotojų išorinis dalijimasis įjungiamas atskirai administratoriaus."]},
  {"version":"V4.5.41","date":"2026-12-08","title":"Bendri darbai ir paprastesni archyvai","details":["Skelbimo istorija išvaloma nekeičiant priminimo.","Bendras laiptinės ir teritorijos darbas, nuotraukų zonų pasirinkimas. Archyvuotų įrašų galutinis trynimas su apsaugomis; centrinė šiukšliadėžė skirta nuotraukoms ir inventoriaus failams."]},
  {"version":"V4.5.42","date":"2026-12-08","title":"Objektai, darbuotojų priskyrimai ir lankstesni darbo grafikai","details":["Individualūs laiptinių duomenys, teritorijos informacija, darbuotojų objektų ir savaitės grafikų peržiūra bei atnaujintas pasirinkimo režimas.","Savaitiniai, kas dvi savaites ir mėnesiniai grafikai; 0019 schema patikrinta TEST ir LIVE.","Adresų archyvavimo ir nuotraukų valdymo patobulinimai. Importo peržiūra ir planavimas; masinis LIVE importas dar neaktyvus, realūs adresai ir priskyrimai dar neimportuoti."]},
  {"version":"V4.5.43","date":"2026-12-08","title":"Darbuotojų savaitės grafikai ir priskyrimų valdymas","details":["Objektų statistika remiasi esamais priskyrimais ir grafikais. Pasirinktos, užimtos ir laisvos dienos atskiriamos spalva; rodoma pasirinkta diena.","Grafiko redagavimas, perkėlimas, pašalinimas ir pridėjimas tiesiog darbuotojo kortelėje. Pakeitimai tik po administratoriaus veiksmo, išsaugant istoriją.","Individualių laiptinių prieigos informacija redaguojama esamoje administratoriaus sąsajoje; kodai pagal nutylėjimą paslėpti. Importas nekartojamas."]}
,
  {"version":"V4.5.44","date":"2026-12-08","title":"Mobilūs redagavimo langai ir programėlės atnaujinimai","details":["Adresų, darbų, darbuotojų ir grafikų formų uždarymas nepriklauso nuo nesusijusio automatinio papildymo. Išsaugojimo saugikliai ir pradinė redaguojamo įrašo revizija išlieka.","Automatinis grafikų papildymas paleidžiamas ramybės metu, sustoja tarp patvirtintų užklausų, pratęsia patvirtintą progresą ir be naujų darbų nekartoja visos duomenų peržiūros.","Programėlės versijos patikrinimas Nustatymuose ir pranešimas apie naują leidimą. Neišsaugoti duomenys, įrašymai, nuotraukos bei atidaryti dialogai saugomi."]}
,
  {"version":"V4.5.45","date":"2026-12-08","title":"Adresų rikiavimas ir filtrai","details":["Adresų paieška papildyta kompaktišku rikiavimo ir filtrų valdymu. Numatyta lietuviška A–Ž tvarka su natūraliais namų numeriais.","Filtrai pagal miestą, valymo tipą, darbuotoją, esamų laiptinių kodų buvimą, priskyrimą, būseną ir prioritetą. Paskutinis pasirinkimas išlaikomas naršant programėlėje.","Tik sąrašo pateikimo pakeitimas. Adresai, kodai, priskyrimai ir kiti įrašai nekeičiami."]}
,
  {"version":"V4.5.46","date":"2026-12-08","title":"Valymo tipų spalvos ir paprastesnės kortelės","details":["Laiptinių valymas žalias, teritorijos melsvas, mišrus tipas violetinis. Vienodas žymų stilius darbų, adresų, kalendoriaus ir personalo grafikų peržiūrose.","Darbo valdymas vienoje kortelėje be priklijuotos apatinės juostos. Išsaugoti, Redaguoti, Pašalinti, Užbaigti ir Atšaukti; išlaikytos išsaugojimo, GPS ir archyvavimo apsaugos.","Adreso kortelėje nerodomas darbų istorijos sąrašas ir sena vieno darbo forma. Esamas darbo kūrimas perkeltas į antraštę. Darbų istorija ir visi įrašai išsaugomi."]}
,
  {"version":"V4.5.47","date":"2026-12-09","title":"Profesionalus dienos, savaitės ir mėnesio kalendorius","details":["Kompaktiškas dienos, savaitės ir mėnesio pasirinkimas, navigacija ir faktinės suvestinės. Žalios, melsvos, violetinės ir neutralios darbų tipų žymos.","Savaitės planas pagal dienas, mėnesio spalviniai indikatoriai ir pasirinktos dienos darbai po kalendoriumi. Darbai grupuojami pagal tipus; rodomas tik faktiškai priskirtas pradžios laikas.","Išlaikytas darbuotojų filtras, spausdinimas, darbo kortelės ir ankstesnių neatliktų darbų rodymas šiandien. Darbai, grafikai, adresai ir kodai nekeičiami."]}
,{"version":"V4.5.48","date":"2026-12-09","title":"Patikrų planavimas, privatūs automobiliai ir pranešimų atidarymas","details":["Kalendoriaus darbų kortelėse: vieta, Planuoti patikrą ir Važiuoti.","Atskiras privačių automobilių leidimas ir savininko valdomas privatumas; reikalinga 0020 schema.","Pranešimai nukreipia į atitinkamą programėlės įrašą."]}, {"version":"V4.5.49","date":"2026-12-09","title":"Administratoriaus teisės ir paprastesnis darbų planavimas","details":["Administratoriui prieinamas Private Mode, kitų paskyrų privatumas išsaugotas.","Kalendoriaus patikros mygtukas nenublunka dėl foninio papildymo; darbo formoje pasirinkimai atliekami rankiniu būdu.","GPT Control Center trys leidimų lygiai; ankstesni riboti leidimai neplečiami automatiškai."]},{"version":"V4.5.50","date":"2026-12-09","title":"Asmeninė paskyra, kompaktiškas meniu ir prieigos šablonai","details":["Savo slaptažodžio keitimas su dabartinio slaptažodžio patikra ir kitų sesijų atšaukimu.","Skelbimai ir paskyrų valdymas atskiruose administratoriaus puslapiuose, GPT Control Center po nustatymais.","Mano paskyra visiems, mobilus meniu pagal esamas teises, direktorės pareigų pasirinkimas ir numatytieji leidimai naujoms paskyroms.","Išsaugotos esamos funkcijos, duomenų izoliacija ir senos PUSH nuorodos. Naujos migracijos nereikia."]},{"version":"V4.5.51","date":"2026-12-09","title":"Personalo langai ir vairuotojų dokumentai","details":["Vienodi modalų tarpai ir ribos, personalo formų slenkamas turinys ir pasiekiami veiksmai.","Administratoriaus valdomas pažymėjimas: galiojimas, kategorijos, patikros žyma ir neprivalomos privačios dokumento pusės.","Automobilio vairuotojo priskyrimas ir istorija esamoje automobilio struktūroje. Automatiniai PUSH ir delegavimas dar neįjungti."]},{"version":"V4.5.52","date":"2026-12-09","title":"Paskyrų aktyvavimo ir D1 parengties pataisymas","details":["Parengties patikra palaiko pilną 0014 ir 0019 grafikų schemą, neleidžia nežinomų ar nepilnų migracijų.","Kvietimų ir slaptažodžio atkūrimo laukeliai atrakinami tik patvirtinus nuorodą; techninės klaidos atskirtos nuo negaliojančios nuorodos. Naujos migracijos nereikia."]},{"version":"V4.5.53","date":"2026-12-09","title":"Įmonės duomenų matomumas pagal prieigas","details":["Leisti darbo moduliai rodo visos įmonės aktyvius įrašus. Nuotraukų peržiūra nepriklauso nuo įkėlusio naudotojo ar darbų modulio leidimo.","Esami riboti redagavimo veiksmai taikomi įmonės įrašams; GPS, užbaigimo, privačių dokumentų ir administravimo apsaugos išlaikytos. Pilnas delegavimas dar nebaigtas."]},{"version":"V4.5.54","date":"2026-12-09","title":"Skelbimų Smart Accordion UX","details":["Kompaktiškos suskleistos skelbimų kortelės, vienu metu išskleidžiama viena; matomas priminimo laikas ir būsena.","Rikiavimas pagal artimiausią aktyvų priminimą, visi esami veiksmai ir PUSH nuorodos išsaugoti. Tik UX, be migracijų."]},{"version":"V4.5.55","date":"2026-12-09","title":"Smart Accordion UX V2.0","details":["Darbo skelbimų nuorodos ir pranešimai telefone – kompaktiškos išskleidžiamos kortelės; prenumeratos būsena matoma suskleidus.","Visos esamos formos ir PUSH valdymo funkcijos išsaugotos. Tik UX, be migracijų."]},{"version":"V4.5.56","date":"2026-12-09","title":"Smart skelbimų valdymas","details":["Visi, aktyvūs ir neaktyvūs skelbimai: skaitikliai ir filtrai; paslėpta tuščia šiukšliadėžė, pašalintas D1 tekstas.","Deaktyvavimas išsaugo nuorodą ir istoriją; aktyvuojant atkuriami tik individualiai anksčiau įjungti priminimai. Be migracijų."]},{"version":"V4.5.57","date":"2026-12-09","title":"Smart Calendar & Work Management","details":["Kompaktiškas darbuotojo grafikas, be dubliuojamo savaitės plano; keturios ikonos, dienos darbų skaitikliai.","Atlikta / Neatlikta ir vienkartinis darbo perleidimas su istorija, išsaugant pirmines datas bei grafikus. Tabelis ir prieigų pakeitimai atidėti."]},{"version":"V4.5.58","date":"2026-12-09","title":"Vėluojantys darbai ir planavimas","details":["Iš darbo kortelės iš anksto parenkamas jos adresas.","Oranžinis Vėluojantys filtras, kortelės, kalendoriaus žymėjimas. Atšaukimas išsaugo istoriją ir nuolatinį grafiką. Be migracijų."]},{"version":"V4.5.59","date":"2026-12-09","title":"Smart UX & Vehicle Management","details":["Momentinis darbų būsenų atnaujinimas, grąžinimo ikona, aktyvūs vėluojančių darbų veiksmai.","Kuro įrašų redagavimas ir pašalinimas, ridos atnaujinimo data alyvos kortelėje. Be migracijų."]},{"version":"V4.5.60","date":"2026-12-09","title":"SMART TABELIS V1.0 ir vieninga UX","details":["Adresai → Tabelis: laiptinės ir teritorijos, datos, pavadavimai, dienų/savaičių/mėnesio sumos ir eksportai. Istorinių nežinomų kiekių neimituojame.","Patvirtinti mėnesiai saugomi atskirai, apskaitos istorija saugoma archyvuojant; adresų mygtukai sulyginti. Be migracijų."]},{"version":"V4.5.61","date":"2026-12-09","title":"SMART TABELIS duomenų ir krovimo pataisa","details":["Tabelio duomenys nuskaitomi atskiromis eilutėmis, aiškios klaidos ir besisukanti atnaujinimo ikona. Laikina peržiūra be nepatvirtinto eksporto."]},{"version":"V4.5.62","date":"2026-12-09","title":"SMART TABELIS – paprastas nuskaitymas","details":["Atskirai nuskaitomi darbai, darbuotojai, adresai ir grafikai, be sudėtingos bendros užklausos. Išlaikyta istorija ir mėnesių patvirtinimo apsauga."]},{"version":"V4.5.63","date":"2026-12-09","title":"SMART TABELIS ir pavadavimai","details":["Nesusieti darbai, pagrįstas darbuotojo susiejimas, pavadavimai abiejose lentelėse, laikini darbuotojai, išskleidžiama istorija, dienos/savaitės/mėnesio planas ir faktas bei eksportai.","Patobulintas slinkimas ir duomenų atnaujinimas be periodinių tabelio užklausų."]},{"version":"V4.5.64","date":"2026-12-09","title":"Individualios laiptinės ir patogesnis darbų valdymas","details":["Numeruotas laiptinių pasirinkimas, aktualūs durų kodai pagal priskyrimą, individualaus atlikimo apskaita. Konkretūs pasikartojančių grafikų numeriai aktyvuojami tik po atskiros duomenų bazės patikros.","Vieningas modalų fonas, šiandienos tabelio stulpelis, suskleidžiamos sumos ir neblokuojantis archyvavimas.","Kompaktiška darbų pakeitimų istorija, išlaikant patvirtintus tabelius ir be automatinio negrįžtamo trynimo."]},{"version":"V4.5.65","date":"2026-12-09","title":"SMART TABELIS ir istorijos optimizavimas","details":["Pareigų filtrai, kombinuotos pareigos ir aiškūs trūkstamų kiekių įrašai.","Kompaktiška reikšmingų įvykių istorija su individualiu išvalymu ir subtilus datos stulpelio hover. Apskaitos įrodymai ir patvirtintos ataskaitos nekeičiami."]},{"version":"V4.5.66","date":"2026-12-09","title":"Tabelio UX ir objektų informacija","details":["Vieningi tabelio veiksmų mygtukai ir centruotos šešios statistikos kortelės.","Bendra ir individuali vandens bei įrankių vieta, naudojant esamą objektų JSON.","Septynių Excel skirtukų kodų ir informacijos sutikrinimas bei papildymas tik į tuščius laukus; konfliktai pateikiami atskirai. Teritorijos darbui rodomas tik atskiras teritorijos arba pirmosios laiptinės kodas. Adresų kortelės akytė atveria visą objekto informaciją tik peržiūrai."]},{"version":"V4.5.67","date":"2026-12-09","title":"Laiptinių informacijos išdėstymas","details":["Peržiūros lange vanduo, įrankiai ir durų kodas rodomi vienodu lygiu, telefono ekrane – prisitaikančiu išdėstymu.","Importo peržiūra atskirai skaičiuoja kodus, vandens, įrankių vietas ir pastabas; įrašymas patvirtinamas tik pakartotinai nuskaičius nepakeistus objekto duomenis."]},{"version":"V4.5.68","date":"2026-12-09","title":"Kompaktiški veiksmai ir atnaujinimų patvirtinimas","details":["Vienu paspaudimu galima patvirtinti visus rodomus paskyros atnaujinimus; atskiras patvirtinimas išlieka.","Adresų kortelės veiksmai vienoje eilėje, kompaktiškuose navigacijos mygtukuose palikta ikona."]},{"version":"V4.5.69","date":"2026-12-10","title":"Personalo UX ir individualūs paskyrų leidimai","details":["Vairuotojo pažymėjimo datos ir kategorijų pasirinkimas; darbuotojo kortelės peržiūra.","Bendri apžvalgos, darbų, adresų, personalo, kalendoriaus ir nuotraukų komponentai, laikantis individualių duomenų teisių.","Dropdown ir akytės, meniu peržiūra, teisių istorija bei vardiniai šablonai. Vardiniams šablonams ir atskirai tabelio teisei reikalinga 0022 schema. Administravimo ir privačių duomenų apsaugos išsaugotos."]},{"version":"V4.5.70","date":"2026-12-10","title":"Kompaktiškos laiptinės ir adresų forma","details":["Keturios tuščios laiptinės naujam objektui, suskleidžiama papildoma informacija ir greitas pridėjimas. Redaguojant išsaugomi faktiniai duomenys.","Tik teritorijos forma nerodo laiptinių, anksčiau išsaugoti duomenys išlieka. Namo numerio bei prieigos kodų laukai atskirti nuo prisijungimo slaptažodžių.","Esama JSON struktūra, be migracijų."]},{"version":"V4.5.71","date":"2026-12-10","title":"Bendra programėlės sąsaja ir prieigos","details":["Laiptinių pasirinkimas 1–10; ankstesni didesni numeriai išsaugomi. Adresų importo mygtukai paslėpti, eksportas išlieka.","Bendri kalendoriaus, darbų, adresų, personalo ir patikrinimų komponentai visoms paskyroms. Modulių prieigos ir duomenų apsauga tikrinamos serveryje.","Automatinis atnaujinimas tik saugioje būsenoje, paskyros rolės koregavimo valdymas ir modalų išdėstymo apsauga. PUSH veikimo kodas nepakeistas."]},{"version":"V4.5.72","date":"2026-12-10","title":"Viena programėlė visoms paskyroms","details":["Vienas maršrutų ir kortelių dizainas visoms paskyroms; kalendoriaus, darbų ir adresų valdymas priklauso nuo suteiktų teisių, o ne atskiro sąsajos varianto.","Bendras sesijos duomenų teikėjas, foninis skaitymas ir realių įrašymo veiksmų apsauga. Esamo darbuotojo priskyrimui nereikalaujama personalo redagavimo teisės.","PUSH ir duomenų bazės struktūra nepakeisti. Saugomi privatūs duomenys ir atlikimo įrodymų reikalavimai."]},{"version":"V4.5.73","date":"2026-12-10","title":"D1 SMART PERFORMANCE & RESOURCE PROTECTION","details":["Pašalintos pasikartojančios schemos patikros iš teisių skaitymo ir neperskaitytų pranešimų skaitiklio; išlaikytos serverio autorizacijos ir visų kitų žinučių operacijų schemos apsaugos.","Inventoriaus priminimų planuoklis tikrina esamą žymeklį tiesiogiai; prieš realų pristatymą išlaikyta lentelės patikra, tvarkaraštis ir deduplikacija.","Prioritetinis atidarytos skilties skaitymas, ankstyva Apžvalga, analitika ir istorija; nereikalingi ne administratoriaus kolekcijų skaitymai atidėti. Bendras užkrovimo indikatorius ir saugumo kortelės išdėstymas pataisyti.","Nuotraukų skaičiai pagal poreikį, trumpas tos pačios sesijos rezultato panaudojimas, pasikeitimo anuliavimas ir lygiavertis esamo indekso SQL puslapiavimas. Jokio naujo periodinio tikrinimo.","Kompaktiška adresų informacija ir jau leisti kodai; esamos serverio prieigos nepakeistos. Administratoriaus resursų kortelė rodo patvirtintus saugyklos dydžius; paskyros Analytics dar neprijungta.","Kandidatas, ne LIVE; faktinė našumo ir paskyrų regresija dar privaloma. 0 migracijų."]},{"date":"2026-12-11","version":"V4.5.74","title":"SMART CALENDAR RECOVERY","details":["Automatinio grafikų papildymo klaida nebeišvalo kalendoriaus prieš saugų esamų duomenų readback.","Jei dalis darbų galėjo būti sukurta, vieną kartą skaitomi serverio duomenys; nepavykęs planas automatiškai nekartojamas tol, kol jo diena arba priklausomybių versijos nepasikeičia.","Rodomas tik saugus diagnostikos kodas. Jei readback nepavyksta, išlieka esama apsauga nuo nepatvirtintų duomenų naudojimo.","Serverio grafikų generavimo, GPS, dublikatų, DB schemos ir autorizacijos logika nepakeista. Konkretaus LIVE serverio atsakymo priežastis dar nepatvirtinta."]},{"date":"2026-12-11","version":"V4.5.75","title":"SMART STABILITY & DAILY WORK UX","details":["Kompaktiškos adresų kortelės: laiptinės numeris ir leidžiamas kodas, išskleidžiama papildoma informacija.","Tabelio datos pasirinkimas keičia peržiūros laikotarpį, ne faktinius darbus ar oficialią apskaitą.","Atsijungimo patvirtinimas ir sesijos readback; išsaugomas leistinas PUSH nukreipimas po prisijungimo.","Cloud Resource Monitor V1.1 atskiria išjungtą nuotraukų saugyklą nuo klaidos; kai ji išjungta, atskiras tik administratoriaus autorizuotas D1 dydžio skaitymas pateikia šios DB dydį, matavimo laiką, Free orientyro likutį ir procentus. R2 apribojimai išsaugoti, paskyros Analytics nepasiekiama. Jokio papildomo polling.","SMART ACCOUNT SWITCH atsisakyta; originalios paskyros, teisės ir meniu peržiūra išsaugotos. 0 migracijų."]},{"version":"V4.5.76","date":"2026-12-11","title":"Tabelio, žinučių ir grafikų stabilumas","details":["Suvienodintas tabelio laikotarpis, bendros žinučių kortelės ir tos pačios sesijos foninis duomenų atnaujinimas.","Tikslesnis grafikų papildymo klaidų atpažinimas; išlaikoma pakartotinių įrašų ir privačių duomenų apsauga.","Cloudflare resursuose paliekami faktiniai D1 ir R2 saugyklų dydžiai. Paskyros naudojimo statistikos integracijos atsisakyta.","Esami įmonės automobilių ir privačių dokumentų leidimai nekeičiami. 0 migracijų."]},{"version":"V4.5.77","date":"2026-12-12","title":"SMART ADDRESS CARD V3.0","details":["Kompaktiška adresų kortelė: bendras namo aukštų skaičius, priskyrimai, artimiausias darbas, laiptinės ir kodai, teritorijos prieigos laiptinė bei įrankiai.","Išsaugoti ankstesni individualūs aukštai, kodai ir visi redagavimo laukai; nauji neprivalomi laukai esamame adreso JSON. Leidimai, D1 schema, R2 ir resursų monitoringas nekeičiami."]},{"version":"V4.5.78","date":"2026-12-14","title":"SMART EMPLOYEE TABELIS & BACKGROUND LOADING","details":["Darbuotojų tabelis: D/PD/A/L/N/G/AT, mėnesiai, filtrai, lankomumo dienų sumos, darbų faktas ir perleidimai, Excel/CSV/PDF, darbuotojų darbo laikotarpiai ir archyvas.","Excel istorija neimportuojama. D* automatiškai apskaičiuojamas, jei bent vienas darbas visiškai atliktas ir neliko galiojančių neatliktų ar dalinai atliktų darbų; PD = 0,5 dienos. Rankinis statusas visada turi pirmenybę, grąžinus automatinį režimą perskaičiuojama pagal darbus. Būsenos išsaugomos kaip atskiri esamos veiksmų apskaitos įrašai; naudojamos jau suteiktos personalo, darbų ir tabelio teisės. Kalendoriaus datos, adresų ir darbų filtrai, personalo navigacija bei patikrinimų antraštė pasiekiami nelaukiant pilno paketo; nepatvirtinti duomenys nerodomi kaip nuliniai, rašymas apsaugotas."]},{"version":"V4.5.79","date":"2026-12-14","title":"SMART TABELIS ACCESS FIX","details":["Darbuotojų tabelis turi savarankišką Nėra / Peržiūrėti / Redaguoti leidimą. Vienoda navigacija ir serverio autorizacija abiem personalo paskyrų rolėms; reikia esamų Darbuotojų ir Darbų peržiūros teisių, redaguoti reikia Darbuotojų redagavimo.","Esama Adresų tabelio teisė išsaugota. Patvirtintos vienos direktorės paskyros pradinė teisė, kol administratorius aiškiai ją pakeis; kitoms paskyroms papildomos teisės nesuteikiamos. Ankstesnė teisėta vadybininkų prieiga išsaugoma iki individualaus pasirinkimo.","Nauja reikšmė išsaugoma atominiame paskyros teisių istorijos įraše, nekeičiant esamos 0022 D1 lentelės. Rankiniai statusai, automatinis D, PD, darbo istorija ir eksportai nepakeisti."]},{"version":"V4.5.80","date":"2026-12-14","title":"SMART TABELIS ROW HIGHLIGHT","details":["Pridėti M – Mamadienis / tėvadienis ir K – Kita su privalomu iki 160 simbolių paaiškinimu. Leidžiama planuoti ateityje; M ir K sumuojami atskirai, Dirbta = D + PD. K paaiškinimai matomi langelyje, CSV/XLSX ir PDF priede. Esamas įvykių JSON, be migracijų ir papildomų periodinių užklausų.","Darbuotojų tabelyje užvedus pelę švelniai paryškinama visa eilutė nuo fiksuoto vardo iki paskutinės suvestinės reikšmės. Vardo langelis turi stipresnį atspalvį.","Paspaudus arba palietus vardą paryškinimas fiksuojamas; pakartotinis paspaudimas panaikina, pakeitus filtrą ar mėnesį išvalomas. Veikia ir klaviatūra.","Dabartinės dienos, savaitgalių ir statusų spalvos, slinkimas, darbo dienų sumos, eksportas ir redagavimas išsaugoti. Vien tik vietinė UI būsena: 0 papildomų D1 užklausų, migracijų ar teisių pakeitimų."]},{"version":"V4.5.81","date":"2026-12-14","title":"SMART TERRITORY AREA IMPORT – SINGLE ADDRESS PILOT","details":["Adresų kortelės ir redagavimas: Administratorius (Bustas, Santermita, Kita su pavadinimu), teritorijos plotas nepriklausomai nuo valymo tipo, seno ploto žyma ir atskiri pastebėjimai. Esamos instrukcijos, laiptinės, grafikai ir duomenys išlaikyti.","Teritorijų galerija atidaroma tik paspaudus Peržiūrėti plotą. Esamą R2 saugyklą skaito autorizuotos adresų peržiūros paskyros; įkėlimas ir šalinimas lieka administratoriui. Nuotraukų įrašymas naudoja esamą WebP procesą.","Vienam bandomajam V. Krėvės pr. 65, Kaunas adresui parengtas patikrintos kontrolinės sumos importo paketas: Bustas, 6337 m², senas plotas, pastebėjimas ir originalus dokumento vaizdas. Nėra automatinių LIVE įrašų; importas iš patvirtinto administratoriaus seanso, sustoja dėl nesutampančių esamų laukų, kitų adresų neliečia. 0 migracijų, 0 naujų Connections."]},{"version":"V4.5.82","date":"2026-12-14","title":"SMART TERRITORY PLAN – DIRECT VIEW","details":["Kortelėje po teritorijos informacija nedidelė akytė Peržiūrėti planą. Nuotrauka atidaroma tiesiogiai esamoje peržiūros funkcijoje, užkraunama tik paspaudus; laiptinė, kodas ir kitos funkcijos nekeičiamos.","Pašalintas atskiras vieno adreso importavimo laukelis. Patvirtintas paketas priimamas per esamą administratoriaus plano nuotraukos įkėlimą; R2 ir D1 išlieka autorizuoti ir atskirti.","Teritorijos metaduomenų atnaujinimas saugo pilną ankstesnį įrašą, keičia tik aiškiai nurodytus laukus. Vienam patvirtintam V. Krėvės pr. 65 objektui leidžiama pakeisti savininko pavyzdinį 556 m² į 6337 m², kiti konfliktai blokuojami."]},{"version":"V4.5.83","date":"2026-12-14","title":"SMART TERRITORY PLAN & LOADING UX","details":["Teritorijos planų galerija atidaryta tiesiai esamo adreso redagavimo lange. Nuotraukos išsaugomos atskirai, WebP ir miniatiūros; adresų redagavimo leidimas suteikia įkėlimą ir perkėlimą į šiukšliadėžę, negrįžtamas šalinimas lieka administratoriui.","Plano peržiūra atidaroma dialoge, įskaitant laukimą, tuščią būseną ir klaidas; esamas PhotoViewer leidžia padidinti ir perjungti nuotraukas.","Adresai rodomi iš patvirtintos dalinės kolekcijos nelaukiant viso paketo. Rašymas ir priklausomi filtrai lieka apsaugoti. Vienas besisukantis indikatorius vietoje foninio atnaujinimo teksto. Adreso redagavimo langas uždaromas po patvirtinto serverio įrašymo ir D1 readback; viso paketo patikra tęsiama su esama rašymo apsauga. Klaidos rodomos, patvirtinti duomenys išlaikomi tik to paties autorizuoto seanso ribose. Automatinis grafikų papildymas atskiria patvirtintus valymo tipo neatitikimus ir tęsia kitus grafikus; nesuderinti įrašai nekeičiami, kalendoriuje rodomas aiškus perspėjimas. Neaiškus įrašymas vis dar stabdomas be pakartojimo."]},{"version":"V4.5.84","date":"2026-12-15","title":"SMART UNIVERSAL PERMISSIONS","details":["Automobiliams, kuro apskaitai, valymo priemonėms ir įrankiams suteikiamos atskiros Nėra prieigos, Peržiūrėti ir Redaguoti teisės. Naujos teisės pagal nutylėjimą nesuteikiamos; privačių automobilių prieiga lieka atskira.","Bendras inventoriaus dizainas, meniu, šablonai, paskyrų teisių istorija ir peržiūra. Naujas navigacijos įrašas atsispindi teisių medyje, nepatvirtintas modulis lieka užrakintas.","Serveris tikrina įmonę, aktyvią sesiją, darbuotoją, modulį, konkretų įrašą ir veiksmą. Kuro čekiai atskiriami nuo kitų dokumentų. Nuolatinis trynimas ir vairuotojų jautrių dokumentų valdymas lieka administratoriui; esami privačių automobilių savininkų leidimai išsaugoti.","Esamas PUSH mechanizmas papildytas tik individualiais inventoriaus priminimais pagal leidimą. Teisės saugomos esamame atominiame paskyros įvykyje, be naujos migracijos ar infrastruktūros."]},{"version":"V4.5.85","date":"2026-12-15","title":"SMART SCHEDULE CONVERSION","details":["Esamas grafikas redaguojamas nekeičiant darbuotojo ir adreso priskyrimo. Vienkartiniam darbui keičiant periodiškumą į savaitinį arba kas dvi savaites iš anksto pasiūloma ankstesnė savaitės diena; mėnesinis periodas naudoja esamą datos taisyklę.","Redagavimo lange išvardijami suderinami būsimi vienkartiniai grafikai ir reikalaujama aiškaus sujungimo patvirtinimo. Tiksliai tikrinami ID, revizijos, darbuotojas, paslaugos, laikas, transportas, pastabos ir laiptinių pasirinkimas. Kito darbuotojo, nesuderinami ar pasikartojantys konfliktai automatiškai nekeičiami.","Atominė D1 transakcija archyvuoja tik patvirtintus nepakeistus būsimus darbus, deaktyvuoja patvirtintas taisykles ir kuria vieną naują grafiką be dublikatų; ankstesni ir šiandienos darbai, nuotraukos, GPS, tabelio faktai, individuali istorija bei priskyrimas neliečiami. Pakeisti, pavadavimą ar įrodymus turintys darbai ir nesuderinama planinė apskaita blokuoja sujungimą. Esamas 27 dienų būsimo generavimo horizontas išlaikytas.","Naudojamas bendras Europe/Vilnius datos skaičiavimas su serveriu, esama autorizacija, būsenos patikra ir auditas. Naujos migracijos ar infrastruktūra nereikalingos."]},{"version":"V4.5.86","date":"2026-12-15","title":"UNIVERSAL BACKGROUND ENGINE V1.0","details":["Bendra sesijos operacijų eilė pagrindiniams duomenims ir inventoriui, atskirų įrašų apsauga, patvirtintų veiksmų rodymas ir nepatvirtintų rezultatų stabdymas. Pagrindiniai šalinimo langai uždaromi priėmus operaciją, navigacija neblokuojama.","Kalendorius rodo patvirtintus darbų duomenis nelaukdamas viso rinkinio. Žinomų įrašymų susijusių kolekcijų atnaujinimas; nežinomoms operacijoms pilna patikra. Esama autorizacija išlaikoma; papildoma sesijos tapatybės patikra.","Paskyrų saugos operacijos, medijos įkėlimas ir sudėtingos formos išlaiko atskiras patvirtinimo ribas. Pranešimų šalinimo dialogai uždaromi anksčiau. Visiškas naršyklės uždarymas nėra garantuotas foninis vykdymas.","26 izoliuotos kodo patikros sėkmingos. Pilna regresija, naršyklės, greičio ir D1 apkrovos matavimai laukia TEST."]},{"version":"V4.5.87","date":"2026-12-15","title":"UNIVERSAL SPEED & BACKGROUND LOADING PRO","details":["Patvirtintų inventoriaus sąrašų, kortelių, nuotraukų metaduomenų ir ribotos analitikos skaitymai naudoja esamą izoliuotą sesijos atmintį. 30 sekundžių TTL, ne daugiau kaip 6 saugomi rinkiniai ir 6 vykdomi skaitymai; iki 5 sekundžių šviežias rezultatas nekartoja užklausos. Vienodos vykdomos užklausos sujungiamos, nepatvirtintas rezultatas pašalinamas. Teisių ar sesijos pasikeitimas pakeičia bendrą duomenų tiekėją.","Pagrindinių kolekcijų pirmasis prioritetinis skaitymas atskiras, likusios nepriklausomos kolekcijos skaitomos po dvi. Inventoriaus nepriklausomi SQL skaitymai lygiagretinami mažomis grupėmis; esamos užklausos, autorizacija, rašymas, GPS, PUSH ir R2 nekinta.","Bendra galerija gali atsiverti prieš visą pagrindinių duomenų rinkinį. Darbo pasirinkimas, fotografavimas ir administravimo veiksmai saugomi patvirtintų duomenų sąlygomis. Inventoriaus nuotraukų ir dokumentų metaduomenų užklausa bendra; klaidingos tuščios būsenos nerodomos laukiant pirmo patvirtinimo. Filtrai, istorija ir sesijų izoliacija išlaikomi.","Nustatymuose administratoriui rodomi iki 60 šios sesijos atminties, užklausų, duomenų paruošimo ir kadro intervalo matavimų; jokių naujų tinklo užklausų, CRON, migracijų ar saugyklų. 16 izoliuotų JavaScript patikrų sėkmingos su imituotu laikrodžiu ir atšaukimu. 20 greitų to paties sąrašo nuskaitymų su papildoma vienalaike užklausa sukėlė 1 skaitymą; tai nėra naršyklės ar LIVE D1 matavimas. Pilna regresija ir tikras UI našumas laukia TEST."]}];
export const RELEASE_HISTORY=Object.freeze(history.map(n=>Object.freeze({...n,details:Object.freeze(n.details)})));
export const RELEASE_NOTICE=RELEASE_HISTORY.at(-1);
export function releaseOrdinal(version){
 const m=/^V(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(version);
 if(!m)throw Error("RELEASE_VERSION_INVALID");
 const n=Number(m[1])*1000000+Number(m[2])*1000+Number(m[3]);
 if(n<1||n>999999999)throw Error("RELEASE_VERSION_INVALID");
 return n;
}
export const RELEASE_ORDINAL=releaseOrdinal(RELEASE_NOTICE.version);

export const pendingReleaseNotices=cursor=>RELEASE_HISTORY.filter(n=>releaseOrdinal(n.version)>cursor);
export const knownReleaseVersion=version=>RELEASE_HISTORY.some(n=>n.version===version);
