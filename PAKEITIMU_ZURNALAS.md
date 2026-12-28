### 2026-12-28 — V4.5.113 SMART PLANNING / DATA / KEYBOARD / ADDRESS CARDS (TEST kandidatas)
- LIVE bazė V4.5.112 SHA eeeaaa19838a9113fc255ad2f8e2665658c40ee0, Pages 816d45ba-e3dd-4975-85f6-f0e8eaad0745; antras rollback V4.5.111 SHA 64b899e70785b376fa66aff9a105033f31aa3389, Pages 81b3046a-ab37-4a8d-83a0-37b16a0f161c. Rollback tik kodą, ne D1/R2; faktinis grąžinimas nevykdytas.
- Planavimo adresų rodinyje vienas grafikų valdymas; įspėjimai nukreipia į jį. Darbuotojų priskyrimai išsaugoti.
- Saugus vieno grafiko valymo tipo keitimas: esamas apsaugotas schedule change kelias, būsimi darbai, dienos ir darbuotojas; ankstesni bei įrodymus turintys darbai neliečiami. Konfliktai stabdomi, kelių tipų grafikai automatiškai nesujungiami. Neaktyvaus adreso tipo dažniai paliekami.
- Natyvūs įvesties režimai pagal lauko paskirtį; prisijungimo vardas ir slaptažodis išsaugoti.
- Adresų kortelės kompaktiškos telefone, išsamios kompiuteryje, vienas išskleidimas, keturi leidžiami veiksmai; planavimas ir fotografavimas atitinkamose skiltyse. Esamos teisės, informacija ir ribotų rolių priskyrimo veiksmai išsaugoti.
- TEST/LIVE atskiri D1/R2, TEST PUSH/scheduler/purge išjungti; automatiniai build išjungti. ZERO MIGRATIONS, FREE ONLY, jokie realūs duomenys nekeičiami. Naršyklės rolės ir įrenginiai tik po TEST build; STOP po paleidimo.

### 2026-12-28 — V4.5.112 UNIVERSAL RESPONSIVE DROPDOWN, SMART SYSTEM WARNINGS, SMART CAMERA VISIBILITY (TEST kandidatas)
- DATA PROTECTION FIRST / FAST: LIVE V4.5.111 SHA 64b899e70785b376fa66aff9a105033f31aa3389, Pages 81b3046a-ab37-4a8d-83a0-37b16a0f161c; ankstesnis V4.5.110 SHA 6203ff1bdbad27390812dee736598ee94803a6cc, Pages fadcaa1f-7473-4064-84ef-7e1657afdf9e. Abu sėkmingi, palikti kodo-only rollback taikiniais. Cloudflare Pages grįžimas į ankstesnį sėkmingą production diegimą; faktinio rollback nevykdyta, dabartinės paskyros tiesioginė rollback teisė atskirai nepatvirtinta. D1/R2 atgal neatkuriami.
- Atskiri TEST ir LIVE D1/R2, TEST PUSH/Scheduler/purge išjungti, automatiniai build išjungti. Tik UI ir jau įkeltų grafikų įspėjimų projekcija; serveris, duomenų ryšiai, autorizacija, saugyklos, automatizacijos, visi rašymo API nekeičiami. ZERO MIGRATIONS, FREE ONLY.
- Bendras SmartSelect: iškylantis virš kitų laukų, fiksuotas sąrašas šalia lauko; padėties ribojimas pagal matomą ekraną, slinkimas, klaviatūra, pasirinkimo semantika ir natyvus atsarginis valdiklis senesnėse naršyklėse.
- Planavimas: atskiras išskleidžiamas geltonas sistemos įspėjimų blokas, skaičius, adreso ir grafiko informacija, grafiko valdymo nuoroda. Varpelis naudoja tą pačią jau įkeltų duomenų projekciją; papildomų užklausų, push ar automatinio taisymo nėra. Nesuderinamumus mato kaip anksčiau administratorius; išlieka esamas grafiko papildymo atkūrimo pranešimas.
- Greitas „Fotografuoti“ mygtukas slepiamas įprastame desktop rodinyje; telefono mygtukas ir darbo galerija išsaugoti.
- Vietiniai root ir workspace-v4 regresijos testai PASS; fizinė telefono bei kompiuterio TEST naršyklės patikra po autorizuoto build. Vietinė Chromium vykdomoji byla neprieinama. LIVE nekeista; STOP po autorizuoto build paleidimo.

### 2026-12-27 — V4.5.111 SMART DROPDOWN, BACKGROUND & DASHBOARD (TEST kandidatas)
- DATA PROTECTION FIRST: faktinė LIVE V4.5.110 SHA 6203ff1bdbad27390812dee736598ee94803a6cc, Pages fadcaa1f-7473-4064-84ef-7e1657afdf9e. Ankstesnė patvirtinta V4.5.109 SHA 13a1fa9a570a417b6a848c55659f394c2ada0c09, Pages bccf2cc9-d868-4ab3-9b68-6d954b4dbd7f. Rollback tik kodas, ne D1/R2.
- PRE-FLIGHT: main ir feat/sa-v4-photo-ui sutampa, automatiniai build išjungti; atskiros TEST/LIVE D1 ir R2, bendrų bindingų nenustatyta, TEST PUSH/Scheduler/purge išjungti. Tik suderinamo kodo paketas: be DDL, R2 perrišimo, pakartotinių komandų, realių verslo duomenų rašymo ar papildomos infrastruktūros.
- Vienodas išskleidžiamas pasirinkimas po paspaustu lauku, su vidiniu sąrašo slinkimu; datos valdikliai ir formų reikšmės išsaugotos.
- Archyvuojamos, atkuriamos ir galutinai šalinamos kortelės paslepiamos priėmus komandą, rodoma fono būsena; tik serveriui patvirtinus keičiasi duomenys ir apskaita. Sesijos uždarymas nėra garantuotas komandų užbaigimas.
- Adresai pasirenkami iš esamų leidžiamų objektų pagal ID, be rankinio adreso rašymo.
- Instrukcija: žyma darbo kortelėse, atskirai nuo atsakomybės ir patikros punktų; istoriniai įrašai neperrašomi.
- Didesnis viso pločio fotografavimo mygtukas su pasirinkta zona ir tipu; foto limitai, GPS, žymos ir fono įkėlimo apsaugos išsaugotos.
- Apžvalgos darbuotojo filtras, suvestinė, progresas ir darbų sąrašas pagal tą pačią matomų darbų imtį. Esamos teisės nekeičiamos.
- Fono eilė lieka sesijos atmintyje: visiškai uždarius programėlę nepažadamas nebaigtų komandų užbaigimas; neaiškaus rezultato automatiškai nekartoti. Nuotraukų įkėlimo ir šalinimo saugos ribos lieka.
- TEST build, realios iOS/desktop, rolės ir regresijos dar nepatvirtintos. STOP BEFORE BUILD, MASTER TEST ir atskiras MASTER LIVE; neprivalomų migracijų nėra.

- Pirmas TEST build 1a7b820b-c95d-4282-af70-49dec2a3b30d sustojo dėl dviejų identifikuotų ankstesnių statinių regresijos testų: darbų sąrašo konteksto papildymo ir apžvalgos leidimais riboto personalo skaitymo. Testai tikslinami pagal naują sutartą elgseną, nekeičiant vykdomojo kodo ar prieigos apsaugų. Pakartotinis TEST dar nepatvirtintas, LIVE nepakeista.

### 2026-12-27 — V4.5.110 SMART PLANNING, ARCHIVE & COMPLETION PUSH (TEST kandidatas)
- Darbo atsakomybės pasirinkime administratorius; vienas planavimo langas iš adresų ir Planavimo.
- Planavime darbuotojų ir adresų rodiniai, nepriskirtų aktyvių adresų sąrašas ir greitas planavimas.
- Atskiras atšauktų darbų filtras, esamas archyvas ir atkūrimas; leidžiamų galutinių šalinimų nuotraukų riba suvienodinta iki 50, apskaitos ir susijusių duomenų apsaugos išsaugotos.
- Po patvirtinto atlikimo PUSH darbo priskyrėjui pagal veiklos žurnalą, be pranešimo sau; tik esamos aktyvios PUSH paskyros. Vėluojančių darbų pranešimai nekeičiami.
- Apžvalgos būsenų kortelės filtruoja tą patį darbų sąrašą. Be migracijų; TEST patikros dar būtinos.
- LIVE bazė 13a1fa9a570a417b6a848c55659f394c2ada0c09, Pages bccf2cc9-d868-4ab3-9b68-6d954b4dbd7f; grąžinamas tik kodas, ne D1/R2 duomenys. Ankstesnė versija 5f9936f4184743225a1965d2d5731e7153b269e0. Jokio build iki MASTER TEST patvirtinimo.
- PUSH nežinomam istoriniam priskyrėjui nesiunčiamas. Apsaugotas apskaitos darbas ar nuotrauka negali būti negrįžtamai pašalinti. TEST build ir realios patikros dar neatliktos.
- Pirmas TEST build f2eb4006-0b8f-4929-838b-5ec63e03369d sustojo dėl trijų regresijos testų; patikslintas dalinio audito kontekstas, išsaugota leidimų nuoroda ir atskirtas darbuotojo / užduoties atsakingojo pasirinkimas. Pakartotinis TEST dar nepatvirtintas; LIVE nepakeistas.

### 2026-12-23 — V4.5.108 PLANAVIMAS (TEST kandidatas)
- DATA PROTECTION FIRST / FAST: LIVE V4.5.107, SHA 92fbfe18827daa67cce54627110ca801a82f3787, Pages 7c611d77-0d94-4160-a559-e368b31d736c; tas pats suderinamas kodo rollback. TEST atskiri D1 ir R2, PUSH/Scheduler/purge išjungti, bendrų duomenų ryšių nenustatyta. D1 paskyros naudojimas patikros metu 735515 skaitytų ir 1357 rašytų eilučių (Free orientyras: 14,71 % / 1,36 %).
- Viena bendra laikotarpio statistikos struktūra virš dienos, savaitės ir mėnesio; tipų suvestinė visur, be perteklinio savaitės bloko. Pirminių datų statistika atskirta nuo pasirinktos dienos faktinių būsenų ir perkeltų darbų. Esami filtrai, teisės, maršrutai, spausdinimas ir darbų veiksmai nekeisti.
- Naudotojo sąsajoje Kalendorius pervadintas į Planavimas; techninis /kalendorius maršrutas ir calendar teisės išsaugoti. Vienas release-notice šaltinis.
- Kodo parengimas be D1/R2 operacijų, migracijų, naujų paslaugų ar build. TEST build ir faktinės naršyklės patikros laukia MASTER TEST APPROVE; LIVE tik po atskiro MASTER LIVE APPROVE.

### 2026-12-23 — V4.5.107 SMART COMPLETION (TEST kandidatas)
- DATA PROTECTION FIRST / STANDARD: LIVE V4.5.103 b890af46a2b3e07c643c214f831f3c88d0a07d29, d115701c-4983-4696-bd14-d849a995de8a; bazinis TEST V4.5.106 c88934e68f9a63b9c6e8a5a9912eaa75c9636052, 39e554aa-cd34-474f-bc56-cf34e5be072d. Atskiri R2 ir D1, TEST PUSH/Scheduler/purge false, automatiniai build išjungti. Kodo rollback suderinamas su 50 nuotraukų, D1/R2 duomenys negrąžinami į seną kopiją.
- Žalias atlikimo mygtukas ir detalus langas naudoja tą patį WorkerCompletion įrašymo mechanizmą. Pašalintas perteklinis atlikimo patvirtinimas; serverio GPS, nuotraukos, teisių ir revizijų patikros paliktos. Kiti atšaukimo saugos dialogai lieka. Darbo detalės uždarymas aiškiai įvardytas.
- Faktinė serverio revizija, ID, data ir istorijos veiksmas tikrinami prieš publikuojant status, missed, cancelOverdue, undoOutcome; laukiančio įrašo statusas nekeičiamas vien optimistine prognoze. Darbų POST referrer policy strict-origin, serverio origin apsauga nepakeista. Bendras skaitiklių šaltinis ir faktinės apskaitos taisyklės paliktos.
- Pridėtos regresijos; Cloudflare build bei faktinės TEST administratoriaus, vadybininko ir darbuotojo atlikimo, neatlikimo, atšaukimo, kalendoriaus ir abiejų tabelių patikros dar neatliktos. LIVE neleidžiamas iki patvirtinimo.

### 2026-12-22 — V4.5.106 SMART COMPLETION FIX (TEST kandidatas)
- DATA PROTECTION FIRST / STANDARD: LIVE V4.5.103 b890af46a2b3e07c643c214f831f3c88d0a07d29, d115701c-4983-4696-bd14-d849a995de8a, patvirtintas provider TEST V4.5.105 98fcad13da1880aa8dc4b74492eda9a5ab74775e / 58104652-97b6-4122-99db-c76d74505fce. Atskiri D1 ir R2 patikrinti, TEST PUSH/Scheduler/purge false. Kodo rollback V4.5.103 gali perskaityti 50 nuotraukų, neatkuriamos senos duomenų kopijos. Nėra migracijų, teisių pakeitimų ar LIVE duomenų rašymo.
- Konkretus sintetinis TEST patikrinimas turi aktyvią WebP nuotrauką, bet auditas patvirtina tik sukūrimą, neužbaigimą. Tiksli pirminės serverio atmetimo priežastis dar nepatvirtinta. Išsaugomas esamas sameOriginPost, GPS, nuotraukos savininko, revizijų ir serverio SQL patvirtinimas; kliento užbaigimo POST siunčia origin-only referrer policy, klaidos parodomos kortelėje ir pranešime.
- Apsaugotas patvirtinimo dialogo/POST gyvavimo ciklas, pakartotinis paspaudimas; tik patvirtintas serverio ID, būsena ir padidėjusi revizija atnaujina bendro darbo sąrašo būseną. Kortelė uždaroma patvirtinus šį atnaujinimą, pilnas skaitymas išsaugo istoriją bei apskaitą. Jei kitas veiksmas blokuoja skaitymą, skaitymas atidedamas iki saugios būsenos. Neaiškus rašymas nekartojamas automatiškai.
- Privaloma faktinė TEST administratoriaus patikrinimo užbaigimo patikra (nuotrauka, išsaugota būsena, istorija, skaitikliai; vadybininko ir darbuotojo regresija). Kol ji neatlikta, LIVE blokuojamas.

### 2026-12-22 — V4.5.105 FINAL FIX 6 IN 1 (TEST kandidatas)
- DATA PROTECTION FIRST / FAST: prieš pakeitimus LIVE V4.5.103, commit b890af46a2b3e07c643c214f831f3c88d0a07d29, deployment d115701c-4983-4696-bd14-d849a995de8a; patvirtintas TEST V4.5.104, commit e4c0533e182bc240bd6d678c02f110765a90f4ce, deployment 888a9e00-fa48-489f-89d8-bfb44b50c67d (1300 PASS). Atskiri D1 ir R2, TEST PUSH/Scheduler/purge išjungti, automatiniai Git build išjungti. Kodo rollback V4.5.103 palaiko 50 nuotraukų skaitymą; negrąžinama sena DB/R2 kopija. Nėra DB, R2, duomenų, autorizacijos, konfigūracijos ar schemos rašymo.
- TEST naršyklėje atkurta klaida: pasirinkus administratorių atliktų darbų sąrašas tuščias, o žymos rodo visų darbuotojų skaičius 29/4/0/104. Vienas filtruotas rinkinys visoms žymoms ir sąrašams; išlaikytos atšaukimo ir archyvo taisyklės, faktinė užbaigimo data pagal Europe/Vilnius. Administratoriaus atsakomybės žyma išlieka esamame darbo JSON. Senų neaiškių priskyrimų neperrašome.
- TEST R2 faktinis nuotraukos pavyzdys: 380534 B pilna ir 8434 B miniatiūra; abiejų image/webp MIME ir RIFF/WEBP antraštės patikrintos. Originalaus failo dydis nežinomas; encoderio, limito ir senų nuotraukų nelietėme.
- Tuščio teritorijos plano mygtukas paslėptas pagal patvirtintus aktyvius R2 metaduomenis; pagal poreikį skaitomas esamas endpointas, klaidai yra retry, redagavimo ir naujo adreso įkėlimas paliktas. Atlikimo mygtukas vienodo aukščio/pločio kaip Atšaukti, bendras mobilus abiejų tabelių pirmojo stulpelio slinkimas; tik sėkmės pranešimai dingsta po 5 s, leidimų/įrašymo klaidos lieka.
- Vienas release-notice šaltinis. Pridėta tikslinė regresija; šio kandidato build ir runtime dar nepatvirtinti. MASTER TEST prieš vieną izoliuotą build; po sėkmingos regresijos, runtime ir duomenų apsaugos patikros atskiras MASTER LIVE.

### 2026-12-22 — V4.5.104 TEST build regresijos pataisa
- Penkios ankstesnės statinės regresijos patikros sulygintos su naujomis vietos žymomis, patikrinimo užbaigimu ir planavimo lango režimu; apsaugos nuo duomenų praradimo, naršyklėje persistuojančių nuotraukų ir priskyrimų kontrolė išlaikytos.
- Fotografavimo pasirinkimai laikomi ribotoje atminties Map (tik vietos/tipo žymos), o ne sessionStorage. Nuotraukų failai nepersistuojami naršyklėje. TEST build dar nepatvirtintas.

### 2026-12-22 — V4.5.104 SMART SIMPLIFICATION (TEST kandidatas)
- DATA PROTECTION FIRST / STANDARD su CRITICAL GPS užbaigimo patikra: faktinė LIVE V4.5.103, b890af46a2b3e07c643c214f831f3c88d0a07d29, d115701c-4983-4696-bd14-d849a995de8a. TEST ir LIVE atskiri D1/R2, TEST PUSH/Scheduler išjungti, automatiniai Git build išjungti. Kodo rollback V4.5.103 gali skaityti 50 nuotraukų. Jokios DDL ar duomenų mutacijos.
- Vienas Kalendoriaus planavimo langas; Darbas ir patikrinimo užduotis; esamos priskyrimų bei istorijos taisyklės; vienkartinis grafikas su laiku išsaugotas.
- Darbų ir Kalendoriaus asmens filtras; administratorius kaip atsakomybės rolė, ne vardinis paskyros priskyrimas. Patikrinimo užbaigimas naudoja esamą revizijų, savos nuotraukos ir GPS apsaugą.
- 50 nuotraukų vienam darbui, 30 per sesiją, R2 nekintantys vietos metaduomenys. Ankstesnės nuotraukos neperrašomos; virš 15 nuotraukų masinis galutinis darbo pašalinimas išsaugo esamą saugų ribojimą, nuotraukos valdomos atskirai.
- Nėra D1 migracijų. Automatinė grafiko pabaiga ir vardinis administratoriaus priskyrimas nepalaikomi pagal esamą schemą.
- Build ir runtime dar nepatikrinti; reikalingas MASTER TEST; fizinis telefonas, kamera, GPS ir rolės turi būti praktiškai patikrinti prieš LIVE.

### 2026-12-22 — V4.5.103 TEST build pataisa
- Cloudflare TEST fdde8416-b920-43e9-b8c4-ffdbd53baa48 / dab749ebee07b24f398d2159e7bab7b5748d8c92: build FAILED, `ux-contract.test.mjs` tikėjosi seno fiksuoto UI teksto „iš 15“. Pataisyta tik regresija: tikrina 15 aktyvią rašymo ribą, 50 skaitymo ribą, kanoninį limitų modulį ir serverio kvotos rodymą, nepašalinant kitų saugos patikrų. Reikalingas naujas MASTER TEST; LIVE ir duomenys nekeičiami.

### 2026-12-22 — Smart Simplification 10 in 1: V4.5.103 ROLLBACK suderinamumo KODO kandidatas
- DATA PROTECTION FIRST / CRITICAL: prieš pakeitimą kanoninė LIVE c070155e7760f268b97fb5f4e78c98ca1d32dd3e, d0e783a2-8c3c-464b-bf09-7fb5ef8430d6. TEST D1 ir R2 atskiros, PUSH ir Scheduler false, automatiniai Git build išjungti. Kandidato tėvas 71c6d8cbf85a1299308e45c251e0384eb7011d68 (vieno versijų šaltinio pataisa). Jokios DDL, R2, paskyrų, istorijos, duomenų ar infrastruktūros mutacijos.
- Rasta: senas 15 limitas serverio galerijoje, kliento validacijoje ir darbuotojo užbaigimo įrodymuose. Vienas bendras limitų modulis: skaitymas ir užbaigimas iki 50, rezervacijos lieka 15 (įskaitant pending ir šiukšliadėžę). 51 eilutė yra perpildymo sargyba. GPS ir teisių sąlygos nekinta. Klientas priima seną ir būsimą kvotas. Galutinio ištrynimo visam darbui 15 ribos šiame saugos žingsnyje sąmoningai neplečiame; virš 15 po rollback galimas atskirų nuotraukų administravimas, saugus bulk ištrynimo kelias atskirai tikrintinas prieš limito aktyvavimą.
- Pridėta sintetinių 50 nuotraukų SQLite regresija, kliento 50/51 ribos ir užbaigimo teisės testai. Testai dar nepaleisti: Cloudflare build tik po MASTER TEST. V4.5.103 dar nėra patvirtinta rollback versija, kol nėra sėkmingo TEST ir atskirai patvirtinto LIVE. Galutinis 10 in 1 (30 per sesiją, 50 vienam darbui/užduočiai) dar neįgyvendintas.

### 2026-12-22 — SMART SIMPLIFICATION: vieno versijų šaltinio korekcija (V4.5.102, KODO kandidatas)
- Faktinė LIVE: d0e783a2-8c3c-464b-bf09-7fb5ef8430d6, c070155e7760f268b97fb5f4e78c98ca1d32dd3e, sėkmingai įdiegta 13:02 UTC. Versijos žymėjimas V4.5.101 liko todėl, kad vieša release-notice istorija nebuvo papildyta V4.5.102, nors techninis žurnalas ją turėjo.
- Vienintelis naujų versijų numerio ir naudotojo santraukos šaltinis lieka workspace-v4/src/lib/release-notice.mjs. Meniu (mobilus ir desktop), Nustatymai, serveris, version.json bei abu pakeitimų žurnalai naudoja tą patį leidimą; senesni detalūs įrašai saugomi. Pridėta regresijos kontrolė, ankstesnis build ID ir saugus automatinis perkrovimas nepakeisti. Ankstesnėse žemiau esančiose pastabose išsaugoti istoriniai TEST kontroliniai taškai, o ne dabartinė būsena.
- DATA PROTECTION FIRST: FAST / code-only; kanoninis LIVE ir rollback d0e783a2-8c3c-464b-bf09-7fb5ef8430d6 / c070155e7760f268b97fb5f4e78c98ca1d32dd3e. TEST ir LIVE D1/R2 atskirti, TEST PUSH ir Scheduler false, automatiniai build išjungti. D1 paskyros naudojimo stebėjimas 14:48 UTC: 7,27 % skaitymų ir 0,92 % rašymų pagal Free orientyrus. 0 SQL užklausų, migracijų, R2, autorizacijos, naujų Connections ar infrastruktūros pakeitimų. Įprastas pranešimo perskaitymo patvirtinimas lieka esamas.
- Build ir runtime dar nepradėti; reikalingas MASTER TEST ir atskiras MASTER LIVE po patikros. Fizinis GPS, kamera, PUSH pristatymas ir vadybininko GPS apsaugotas patikrinimas lieka atviri.

### 2026-12-22 — SMART SIMPLIFICATION, darbuotojo runtime ir readback KODO pataisa (NE išleidimas)
- 2026-12-22: QA TEST 08 darbuotojas prisijungė. Nuotraukos nebuvimas teisingai atmetė užbaigimą; darbuotojo įkelta sintetinė 640×480 PNG nuotrauka išsaugota WebP (1,3 KB), atidaroma galerijoje ir išliko po perkrovimo. Darbuotojo darbo užbaigimas įrašytas 08:43 LT, istorija ir Atlikta būsena patvirtintos po perkrovimo. Kito QA darbuotojo darbo užbaigimo/įkėlimo valdymas neprieinamas. Vadybininko suplanuotas darbas matomas Kalendoriuje ir atidaromas Darbuose. Aptikta, kad patvirtinto užbaigimo refresh sustabdytas bendros atviro dialogo/hold taisyklės; pridėta speciali tik darbuotojo aiškaus veiksmo readback funkcija, nekeičiant automatinio atnaujinimo apsaugų. Patvirtinus serverio įrašą pakartotinas užbaigimas blokuojamas, kol gaunami nauji duomenys. Naujas build ir runtime patikra dar būtini. Fizinis telefono GPS bei kameros testas ir vadybininko savęs priskyrimas lieka atviri.
- DATA PROTECTION FIRST: naudojamas tik patvirtintas izoliuotas TEST 3beaf5a5-9bdc-46e8-92e8-818f8e03b033; atskiri D1/R2, TEST push/scheduler false. Kanoninis LIVE ir backup ec978a5c9fb3961c8cab20221dffb4e28d720480, deploy 1d96a910-e191-4a96-9385-e3b1ccfb4934. Kodo pataisa tik kliento patvirtintam duomenų perskaitymui ir regresijos testui, jokių teisių, serverio rašymo, DB schemos ar R2 pakeitimų. Ankstesnė TEST sesija ir sintetiniai duomenys išlieka. Rollback tik kodas.

### 2026-12-22 — SMART SIMPLIFICATION, vadybininko QA ir OSM GPS KODO pataisa (NE išleidimas)
- 2026-12-22: TEST 3beaf5a5-9bdc-46e8-92e8-818f8e03b033 (be2765e06587df63abe2319f9ea3efc680fe2965) patvirtino darbuotojo ir adreso kortelių nukreipimą į Kalendorių, Darbai → Planuoti kalendoriuje, vadybininko vienkartinio darbo sukūrimą, datos keitimą, adresų tabelio peržiūrą, atlikto darbo nuotraukos bei istorijos peržiūrą ir kokybės statuso keitimą bei grąžinimą. Atsijungimai patvirtinti. Vadybininko savęs priskyrimas nepalaikomas esamos vaidmenų ir Scheduler sutarties; darbuotojo galutinė vykdymo patikra laukia teisingo TEST prisijungimo. GPS žemėlapio OSM plytelėse stebėtas 403; išsaugojimas be patvirtinto žymeklio teisingai atmestas. Parengta siaura OSM plytelių ir Nominatim strict-origin pataisa, bendroji no-referrer politika nepakeista; pridėtas plytelių klaidos pranešimas. Naujas build, fizinio telefono GPS ir darbuotojo atlikimo testai dar neatlikti.
- DATA PROTECTION FIRST: main ir backup SHA ec978a5c9fb3961c8cab20221dffb4e28d720480, LIVE deploy 1d96a910-e191-4a96-9385-e3b1ccfb4934; naujausias sėkmingas TEST 3beaf5a5-9bdc-46e8-92e8-818f8e03b033; atskiros D1/R2, TEST push/scheduler false, bendrų susietų resursų nerasta. D1 dienos paskyros naudojimas 44565 nuskaitytų ir 78 įrašytų eilučių (06:30 UTC, Free ribos orientacinės). Kodo pataisa nepaliečia duomenų, schemos, R2, paskyrų, automatizacijų ar autorizacijos. Rollback tik kodas. Naujo TEST build dar nevykdyta.

### 2026-12-21 — SMART SIMPLIFICATION, TEST runtime ir tuščio POST srauto pataisa (NE išleidimas)
- TEST diegimas f51e6223-186a-480d-b8d1-72ddb36aa317 (685190745150058eaa76c56f2721e9af0b618e64) patvirtintas. Darbuotojo Kalendorius → Darbai → konkretus darbas veikia; aiškus trūkstamos nuotraukų įkėlimo teisės pranešimas matomas. Atsijungimas vis dar nepatvirtintas.
- Cloudflare D1 stebėtame TEST intervale 21:12–21:16 UTC rašymų neužfiksuota. Esamame release-notice-contract jau dokumentuotas tuščios POST užklausos srauto atvejis. Atsijungimo patikra priima tik faktiškai nulinį baitų srautą; netuščias turinys, netinkamas Origin ir metodas atmetami. Pridėti saugūs HTTP/status kodai klaidos diagnostikai, be slapukų, asmens duomenų ir automatinių pakartojimų. Pataisos runtime rezultatas dar nepatvirtintas.
- Vadybininko savęs priskyrimas ir realaus telefono GPS lieka nepatvirtinti. Vadybininko darbo rolės ir Scheduler suderinamumas su rollback dar neišspręstas. Jokių migracijų, teisių, R2, LIVE ar automatinių diegimų pakeitimų.
- DATA PROTECTION FIRST: faktinis LIVE SHA ec978a5c9fb3961c8cab20221dffb4e28d720480, deployment 1d96a910-e191-4a96-9385-e3b1ccfb4934, apsauginė šaka backup/sa-v4-5-101-smart-simplification atitinka. TEST D1 6ac241cf-6a85-4aaa-9ae8-d309fa67a8cb, atskiras TEST R2, push ir Scheduler išjungti. Kodo pakeitimas autentifikacijos transporto suderinamumui, ne teisių ar persistencijos logikai. 20 tikslinių sintetinių V8 srauto ir atsijungimo patvirtinimo patikrų praėjo; viso Node SQLite/Cloudflare build bei faktinio naršyklės testo dar nėra. Rollback tik kodas.

### 2026-12-21 — SMART SIMPLIFICATION, darbuotojo TEST runtime ir atsijungimo KODO pataisa (NE išleidimas)
- Darbuotojo TEST paskyros aktyvavimas ir prisijungimas patvirtinti. Darbai ir Kalendorius užsikrovė; su Nuotraukos „Tik peržiūra“ savo darbo atlikimas neprieinamas pagal esamas serverio teises. Pridėtas aiškus trūkstamos teisės pranešimas, nekeičiant autorizacijos.
- TEST atsijungimo patvirtinimo klaida atkartota. Kliento POST referrer politika strict-origin, GET lieka no-referrer; tikėtinas naršyklės Origin ir serverio tikslaus Origin reikalavimo konfliktas. Sesijų atšaukimo, saugaus slapuko, readback ir pakartojimo apsaugų nekeista; naujo diegimo patikra dar būtina.
- Vadybininko savęs priskyrimas neužbaigtas: darbo ir pasikartojimo sutartys bei esamas Scheduler priima tik darbuotojo personalo vaidmenį. Vadybininko priežiūros laukas nėra vykdytojas. Nepakeista, kad nebūtų nesuderinamų įrašų ir nebūtų pažeistos teisių bei rollback ribos.
- DATA PROTECTION FIRST: patikrinti main ir apsauginės šakos SHA ec978a5c9fb3961c8cab20221dffb4e28d720480, LIVE diegimas 1d96a910-e191-4a96-9385-e3b1ccfb4934. Naujausia sėkminga TEST versija b685bca4-972c-4962-8e9e-62b4ff42a2df, atskiros D1/R2, TEST push/scheduler false. Kodo pakeitimai tik UI, kliento užklausa, regresijos ir žurnalas. Jokio LIVE rašymo, DB, R2, paskyrų teisių, naujų paslaugų ar automatinio diegimo pakeitimo. Naujas build dar neatliktas; aktyvių provider build nėra.

### 2026-12-21 — SMART SIMPLIFICATION, planavimo ir vykdymo nukreipimų kontrolinis taškas (NE išleidimas)
- Darbo kortelė iš Kalendoriaus nukreipia į Darbai su pasirinkta data; Darbai redagavimą nukreipia į Kalendorių. Kalendoriuje būsena tik peržiūrima, jeigu pasiekiama Darbai skiltis. Nepriklausomų modulių teisės išsaugotos. 60 grynosios logikos patikrų per V8 praėjo; visas build ir naršyklės regresija neatlikti.
- TEST sukurtas sintetinis vadybininko personalo profilis ir darbuotojo kvietimas; prisijungimai dar neaktyvūs. Vadybininko savęs priskyrimas ir realaus įrenginio GPS nepatvirtinti. Jokie LIVE pakeitimai neatlikti.
- Kodo pakeitimai tik saugioje TEST šakoje. Darbų atlikimo, serverio GPS, autorizacijos, būsenų duomenų ir planuoklio sutarčių nekeista; naujo diegimo nėra.

### 2026-12-21 — SMART SIMPLIFICATION, TEST runtime ir navigacijos kodo kontrolinis taškas (NE išleidimas)
- Patikrintame TEST diegime administratoriaus paskyra per kalendorių sėkmingai sukūrė vienkartinį ir savaitinį darbą, pakeitė laiką, perleido vieną darbą, pakeitė nuolatinį darbuotoją ir sustabdė sintetinį grafiką; atskirai perleistas darbas išsaugotas.
- Per Darbai patikrinta: sintetinės nuotraukos įkėlimas, atidarymas, komentaras, neatlikimas, grąžinimas, atlikimas ir kokybės patikra; abu tabeliai užsikrovė, eksportas tapo prieinamas.
- Šiame KODO kontroliniame taške darbuotojo ir adreso priskyrimų valdymas nukreipiamas į Kalendorių tik kai paskyra turi atitinkamas peržiūros teises bei adresas aktyvus; išimtys paliktos dėl nepriklausomų modulių prieigos. Darbai naujo darbo kūrimą nukreipia į Kalendorių. Šis kodas dar nesukompiliuotas ir nepaskelbtas.
- GPS tikro įrenginio, vadybininko savęs priskyrimo, darbuotojo ir vadybininko vaidmenų, likusių darbų vykdymo dubliavimų bei naujų nukreipimų regresija dar nepatikrinta; TEST paskyrų sąraše aktyvus tik administratorius. LIVE nepakeista; negalima laikyti galutiniu leidimu.
- DATA PROTECTION FIRST: main ir backup/sa-v4-5-101-smart-simplification ties ec978a5c9fb3961c8cab20221dffb4e28d720480; LIVE deployment 1d96a910-e191-4a96-9385-e3b1ccfb4934 sėkmingas; patikrintas izoliuotas TEST deployment b685bca4-972c-4962-8e9e-62b4ff42a2df, SHA 3adf11621c4915275b83cba9b2e5417933a1ac16. Atskiros D1 ir R2, TEST push/scheduler false. Sintetiniai TEST rašymai tik per esamą UI. Šie nauji kodo pakeitimai tik UI/navigacija ir testas/žurnalas; jokių DB, serverio autorizacijos, grafiko duomenų migravimo ar LIVE pakeitimų. Prieš galutinį TEST dar būtinas visas paketas ir naujo SHA patvirtinimas; sėkmingo ankstesnio build retry leidimas netaikomas naujai apimčiai. Rollback tik kodas, išsaugant esamus duomenis.

### 2026-12-21 — SMART SIMPLIFICATION, GPS pirmojo bandymo pataisa (kodas, NE išleidimas)
- Darbuotojo užbaigimo valdiklis pagal esamo objekto GPS apsaugą iškart prašo šviežios telefono vietos; jei objektas nerodomas, naudojamas serverio pateiktas darbo GPS reikalavimas. Serverio GPS patikra, 50 m riba, nuotraukos įrodymas ir autorizacija nepakeisti.
- Atskirtos GPS per mažo tikslumo, per didelio atstumo ir nepatvirtintos objekto vietos klaidos. Jei GPS reikalavimas pasikeičia, serverio atsakymas ir toliau įjungia GPS prieš pakartotinį bandymą.
- DATA PROTECTION FIRST: faktinė LIVE V4.5.101 versija ir ankstesnis SHA/deployment nepakitę. TEST ir LIVE atskirti, patikrinta media lentelių bei reikiamų stulpelių buvimo informacija (ne duomenų turinys). Tik kliento sąsaja ir testai; realaus telefono GPS, upload ir serverio rašymo patikra dar nevykdyta. Vadybininko GPS užbaigimo ir savęs priskyrimo funkcijos dar neužbaigtos. Jokio build ar diegimo.

### 2026-12-21 — SMART SIMPLIFICATION, darbų vykdymo kodo kontrolinis taškas (NE išleidimas)
- Darbų sąraše naudojamos esamos kalendoriaus dienos būsenos ir esamas JobRow vykdymo valdiklis; pridėta neatliktų ir atšauktų darbų pasirinkta data. Esamos autorizacijos, GPS ir nuotraukų patikros, istorija ir neatlikto darbo perkėlimas nepakeisti.
- Darbų formos, kalendoriaus senieji veiksmai ir personalo/adresų priskyrimų įėjimai palikti tol, kol nauja vieta bus patikrinta realiame TEST. Nauja prieiga ar vykdytojo rolė nesuteikta. Vadybininko savęs priskyrimas ir TEST media įjungimas lieka atskiri blokatoriai, reikalaujantys suderinamo sprendimo.
- DATA PROTECTION FIRST: ta pati apsaugota Production V4.5.101 kopija, tik atskiros TEST šakos UI ir testų failai; jokių duomenų, serverio autorizacijos, D1/R2 bindingų ar infrastruktūros pakeitimų. Nauji testai ir code-only kandidatas dar NEPATIKRINTI build arba runtime. Jokio LIVE diegimo.

### 2026-12-21 — SMART SIMPLIFICATION, STAGE 3 (kodo kontrolinis taškas, NE išleidimas)
- DATA PROTECTION FIRST: Production V4.5.101, commit ec978a5c9fb3961c8cab20221dffb4e28d720480, deployment 1d96a910-e191-4a96-9385-e3b1ccfb4934; atskira backup/sa-v4-5-101-smart-simplification šaka; TEST D1 ir R2 atskirti, push ir scheduler išjungti. TEST autentifikuotas administratoriaus V4.5.98 ekranas; media Preview ir schema-ready flag išjungti. Jokio LIVE ar duomenų pakeitimo.
- Kalendoriaus kandidate prijungti esami darbuotojo ir adreso priskyrimų valdikliai, pasirinkta data bei darbuotojas perduodami į esamas formas. Esami grafikų redagavimo, perkėlimo, grupinio pašalinimo ir istorijos apsaugų serverio metodai nekeičiami.
- Ankstesni įėjimai palikti iki funkcijų lygiavertiškumo patikros. Darbų vykdymo centralizavimas, vadybininko kaip vykdytojo autorizacijos suderinimas bei TEST media patikra dar neužbaigti. Pridėti regresijos testai, tačiau build ir runtime patikros šiam commit dar NEVYKDYTOS. V4.5.101 versijos numeris nepakeistas. Jokio diegimo.

### 2026-12-18 — V4.5.100 SMART TABELIS & JOB COMPLETION UX (TEST kandidatas)
- Adresų tabelyje ankstesnių datų tušti langeliai be pliuso; rankinis įvedimas, sumos ir eksportas nekeičiami.
- Kalendoriuje valdymo teisę turinčių paskyrų „Atlikta“ tiesiogiai užbaigia visas priskirtas laiptines ir teritoriją; dalinio atlikimo pasirinkimas išlieka darbo kortelėje.
- Darbo kortelėje pašalintas papildomas užbaigimo dialogas; saugojimas per esamą optimistinę eilę, su revizijų ir pakartotinių veiksmų apsaugomis. Kortelė uždaroma priėmus veiksmą į eilę, sėkmė rodoma tik gavus patvirtinimą.
- Valdymo teisę turinčioms paskyroms galima užbaigti ankstesnį, šiandienos ir būsimą suplanuotą darbą. Faktinė data šiandienos; numatyta data, ID, istorija, GPS bei kiti veiksmai išsaugoti.
- DATA PROTECTION FIRST: LIVE SHA 2a5f22bf17a225ec9a385d4a98767775223f00d3, Cloudflare 0296c539-1aa6-416e-a090-8296d43aff31; TEST D1/R2 atskirti nuo LIVE, automatiniai build išjungti. Code-only, esama transakcija, CAS, leidimai ir GPS apsaugos; nėra migracijų, duomenų ar infrastruktūros rašymo. Pakartotinai naudojama jau leidžiama release/sa-v4-5-99-stability šaka nuo tikslaus LIVE SHA.
- Build ir runtime TEST nevykdyti: STOP BEFORE BUILD, reikalingas atskiras MASTER TEST APPROVE. LIVE nepakeista.

### 2026-12-16 — V4.5.99 SMART STABILITY & FUNCTIONALITY PROTECTION (TEST kandidatas)
- Atkurti adresų archyvavimo ir trynimo veiksmai vadovams su adresų ir kalendoriaus redagavimo teisėmis; negrįžtamas pašalinimas lieka administratoriui. Esami istorijos ir nuotraukų saugos veiksmai išsaugoti.
- FUNCTIONALITY PROTECTION LIGHT taisyklė AGENTS.md ir tikslinė regresija; esamas pilnas Cloudflare Build tikrinimas išlieka.
- Bendra laiptinių žyma #FEF3C7 / #92400E; kitos paslaugos nekeičiamos.
- Darbuotojo vardas redaguojamas pagal nekintantį ID; susietų aktyvių darbų rodomas vardas sinchronizuojamas esamoje audituojamoje transakcijoje, istorijos ir priskyrimų ID nekeičiant.
- Darbuotojų tabelyje patikslinti klaidų pranešimai, patikrinti pilno mėnesio rankiniai statusai ir automatinio D prioriteto testai. Tikros įdarbinimo ribos išsaugotos.
- Adresų tabelio rankiniai ankstesnių datų laiptinių ir teritorijos kiekiai saugomi esamame veiklos žurnale; galima koreguoti ir atšaukti, įtraukiama į dienos, savaitės, mėnesio sumas bei eksportus. Automatinis faktas turi pirmenybę. Nesukuriami GPS, nuotraukos ar darbų įrašai. Patvirtintos istorijos momentinės kopijos nekinta.
- Darbuotojų priskyrimų išdėstymas apsaugo adreso stulpelį ir valdymo mygtukus.
- DATA PROTECTION FIRST: LIVE SHA 01844d6e0439943d8b4f56150af5474ef33adafa, rollback 2fd58566-92c2-4a95-8add-e5de0f82ac3b. Atskiros TEST/LIVE D1 ir R2, be schemos pakeitimų; faktinė TEST validacija ir Build dar būtini. D1 paskyros matuota naudojimo dalis 29,94% skaitytų eilučių (stebėjimo metu, Free orientyras).
- 2026-12-17 TEST blokatoriaus pataisa: V4.5.99 TEST šaka tiksliai įtraukta į esamą Build leidimų sąrašą; DC MASTER APPROVAL valdiklis, ankstesnės šakos, lockfile, patvirtinimo ir Build apsaugos nekeičiamos. DATA PROTECTION FIRST: faktinė LIVE SHA 01844d6e0439943d8b4f56150af5474ef33adafa, rollback 2fd58566-92c2-4a95-8add-e5de0f82ac3b, atskiri D1/R2 bindingai, automatiniai build išjungti, D1 skaitymų Free orientyras 0,09 % (4452). Tik Build sąrašo, regresijos ir žurnalo pakeitimas; jokių duomenų ar konfigūracijos mutacijų. Build ir TEST dar laukia.
- TEST dbd15879-042d-42cb-a0db-616a006c1397 sustojo senoje integracinėje vardo keitimo asercijoje (200 vietoje 409). Integracinio paskyrų testo vardo keitimo lūkestis suderintas su patvirtinta V4.5.99 funkcija; tikrinamas nepakeistas asmens ir paskyros ID, pasenusios revizijos atmetimas ir saugus archyvavimas. Kitas Build dar nepatvirtintas.
- Fizinis TEST Build 29c17f45-65b8-4c78-9374-91cae539efc3: visi šakniniai testai praėjo; du ankstesni workspace testai neatitiko patvirtinto naujo veikimo. Suderinti senesni bendros spalvų paletės ir nepriklausomų modulių regresijos testai su patvirtinta geltona laiptinių žyma bei adresų archyvavimo teisėmis; kitos spalvos, Jobs meniu draudimas ir teisių apribojimai išlaikyti. Kitas Build dar nepatvirtintas.

### 2026-12-16 — V4.5.98 SMART D1 READ OPTIMIZATION & TABELIS LIMIT FIX (konsoliduotas TEST kandidatas)
- Darbų ir kalendoriaus ribotose užklausose naudojamas esamas įmonės ir ID indeksas; autorizuoto seanso, įmonės, aktyvaus darbuotojo, atšauktų teisių ir duomenų projekcijos sąlygos nekinta. Apžvalgos, nuotraukų ir analitikos užklausos išlaiko ankstesnes ribas bei rezultatus.
- Periodinė darbuotojo teisių patikra viena HTTP užklausa grąžina aktualią sesiją tik po esamo nepriklausomo darbuotojo tinkamumo patvirtinimo. 30 sekundžių dažnis, serverio apsaugos, PUSH, istorija, GPS, tabelis bei įrašymo funkcijos nekeičiami.
- Vietinė SQLite regresija lygina identiškus rezultatus ir kandidatų tikrinimą. Faktinis Cloudflare TEST D1 sutaupymas ir pilnas Build dar turi būti patvirtinti. Jokių migracijų, saugyklų ar duomenų pakeitimų.
- DATA PROTECTION FIRST: LIVE SHA 53e39dc4a65f322fbe2c2400fec6f2fe76110e18, rollback 7e48353c-97a9-44b1-a086-f1f31d33a28f; providerio D1 ir R2 nesidalijami tarp TEST ir LIVE. Tik suderinamo kodo pakeitimas; jokių duomenų, schemos, konfigūracijos ar planinių užduočių mutacijų.
- Vietinė tikslinė regresija: 89 PASS, 0 FAIL. Sintetiniai SQL kandidato patikrinimai 2000 → 106–196 (pagal modulį). Tai ne Cloudflare D1 matavimas. Faktinis TEST Build, visa regresija ir D1 matavimai dar neįvykdyti.
- TEST atkūrimo kontrolinis taškas: po dviejų ankstyvų Cloudflare Build klaidų pataisytas pasenęs regresijos testas, papildyta serverio sesijų ir teisių validacija. Vietinė pilna automatinė regresija 1252 PASS, 0 FAIL (169 + 1083); statinis Build sėkmingas. Sintetinis darbuotojo / vadybininko teisių atnaujinimas: 7 → 4 SQL užklausos ir 2 → 1 HTTP užklausos. Pilnas Vite Build vietoje blokuotas dėl trūkstamų offline npm paketų. Cloudflare klaidos priežastis nepatvirtinta; faktiniai TEST D1 matavimai ir providerio Build dar laukia. LIVE nepakeista.

- Adresų tabelio pilnas serverio nuskaitymas atskirtas nuo nekintamo mėnesio patvirtinimo įrašo ribos: iki 8 MB skaitymui ir 1,8 MB patvirtinimui, nekeičiant esamo patvirtinto įrašo formato. Jei patvirtinimo įrašas nebetelpa, pilna peržiūra ir eksportas lieka prieinami.
- Palikti keturi esami atskiri autorizuoti SELECT skaitymai ir jų konkreti klaidų diagnostika; surinkimas nebekuria papildomo dubliuoto eilučių masyvo. Įrašų ribos atskirtos pagal kolekciją; klaidų diagnostika grąžina tik saugų ribos tipą ir skaitinius dydžius. Autorizacija, archyvas, priskyrimai ir tikslios patvirtinimo sąlygos išsaugotos.
- Darbuotojų tabeliui: palikti 3 autorizuoti SELECT skaitymai, sumažintas darbo istorijos projekcijos dydis ir pašalinta nenaudojama grafikų jungtis. Skaitymo riba nuo 1,5 MB iki 8 MB, darbų nuo 5 000 iki 10 000, darbuotojų nuo 2 000 iki 4 000; 20 000 lankomumo įvykių saugos riba išlieka. D/PD, rankinių būsenų prioritetas, pavadavimai, daliniai darbai, archyvas, eksportas ir CAS rašymo apsaugos išsaugoti.
- DATA PROTECTION FIRST: izoliuota TEST šaka nuo V4.5.97 LIVE 53e39dc4; atskiri D1/R2 bindingai patikrinti. 0 migracijų, 0 LIVE pakeitimų. Pridėti didelių SQLite suvestinių, darbuotojų lankomumo, tenant ir ribų regresiniai testai. Sintetinė JS patikra: 9 adresų ir 9 darbuotojų tabelio kontrolės; pilnas Build ir faktinis runtime dar nepatvirtinti.
- Build apsauga papildyta tik tiksliu šio kandidato release/sa-v4-5-98-tabelis-limit šakos pavadinimu; ankstesni leidimai, lockfile ir privalomi testai išlieka. Jokio wildcard, automatinio build ar LIVE diegimo.

- Abu V4.5.98 kandidatai sujungti neperrašant funkcinių pakeitimų: D1 optimizavimo ankstesnė izoliuota TEST diegtis cbaa7cb2-1766-4e4c-ae11-f3d902f24b1a sėkminga; tabelio kandidato vietiniai tiksliniai testai 52 PASS, 0 FAIL, dvi Cloudflare diegtys (7dcc9ed8 ir 04006d4a) sustojo ankstyvoje Build stadijoje be detalios priežasties. Konsoliduoto kandidato Build, runtime ir faktiniai D1 matavimai dar nepatvirtinti. LIVE nepakeista.

- Konsoliduota regresija aptiko du nesuderinamus adresų skaitymo kelius: palikti originalūs nepriklausomi SELECT ir kolekcijos klaidos kodas; darbuotojų tabelyje taip pat paliktas originalus skaitymo būdas. Pridėta didesnės autentifikuotos HTTP suvestinės apkrova.
- Konsoliduoto kodo vietinė pilna automatinė regresija: 1258 PASS (169 + 1089), 0 FAIL. Autentifikuota 2000 darbų suvestinė peržengė 850 000 baitų ribą ir sėkmingai grįžo, išlaikytos teisių, istorijos ir klaidų kodo kontrolės. Statinis Build PASS. Cloudflare TEST Build, realaus D1 paskyros matavimai ir naršyklės patikra dar nepatvirtinti. LIVE nepakeista.

### 2026-12-15 — V4.5.97 SMART SCHEDULE SYNC (TEST kandidatas)
- Darbuotojo grafiko kortelės periodiškumas ir savaitės dienos skaitomi iš to paties aktualaus aktyvaus priskyrimo kaip redagavimo lange. Visi keturi periodiškumai; laiptinės ir teritorija atskiriamos.
- Kai aktyvaus priskyrimo nėra, rodoma istorinio grafiko informacija. Atlikto darbo data ir būsena, GPS, nuotraukos, pavadavimai ir tabelis nekeičiami. Esamas patvirtintas duomenų atnaujinimas, be naujų užklausų ar migracijų.

### 2026-12-15 — V4.5.96 SMART FULL MONTH TABELIS (atskiras TEST kandidatas)
- Adresų tabelis pagal nutylėjimą rodo visą pasirinktą mėnesį nuo pirmos dienos. Keičiant mėnesį atkuriama pilno mėnesio peržiūra.
- Išlieka rankinis dalinio laikotarpio pasirinkimas, istorija, skaičiavimai, eksportas ir darbuotojų tabelis. TEST duomenys ir QA infrastruktūra į LIVE neperkeliami.

### 2026-12-15 — V4.5.95 SMART EMPLOYEE & SCHEDULE MANAGEMENT (TEST kandidatas)
- Vienas darbuotojas viename valymo bloke; savaitės dienos sujungtos be pasikartojančių tekstų. Nepriskirta – pliusas; priskirta – tik pakeisti, redaguoti ir pašalinti. Vienodas laiptinių ir teritorijos valdymas.
- Vienu patvirtintu atominiu veiksmu tvarkomas visas konkretaus darbuotojo ir valymo tipo priskyrimas. Suderinami pasikartojantys grafikai konsoliduojami, neprarandant kitų valymo tipų ar darbo istorijos.
- Nuo rytojaus archyvuojami tik nepakeisti būsimi darbai; darbai su istorija, nuotraukomis, pavadavimais, GPS ar atšaukimo įrodymais saugomi. Esami apsaugoti tos pačios dienos darbai nepergeneruojami. Paskyra nešalinama.
- Tikrų konfliktų ir pasikeitusių duomenų pranešimai lietuviški. Priskyrimų kontrolė pagal esamas teises; jokių migracijų, naujų integracijų ar LIVE duomenų korekcijų.
- Bazė: 30a8faa800e134b25623cb3a45b1a4d99cda3e08. Faktinis LIVE auditas: 123 taisyklės, 120 aktyvių, 100 aktualių; Algirdo g. 16 – 19 laukiančių būsimų darbų, 8 potencialiai pertekliniai. Tikrinami individualūs įrodymai prieš korekciją. LIVE įrašai nepakeisti.

### 2026-12-15 — V4.5.94 SMART JOB CANCELLATION, SCHEDULE DUPLICATE PROTECTION & ADDRESS ACTION MENU (TEST kandidatas)
- Laukiančius ir vėluojančius darbus galima atšaukti patvirtinimo lange. Kalendoriuje ir darbų tabelyje atskira būsena; nuolatinis grafikas, istorija ir faktinis atlikimas išsaugomi.
- Adreso kortelėje darbuotojai grupuojami pagal ID. Suderinamų savaitinių grafikų sujungimas tik su aiškiu patvirtinimu, versijų ir būsimų darbų įrodymų patikromis. Nauji sutampantys priskyrimai blokuojami; grafiko papildymas saugo nuo papildomų sutampančių vizitų.
- Trijų taškelių meniu atsidaro kortelės viršuje, jos nestumdamas; galimi veiksmai pagal esamas teises. Aktyvaus adreso pašalinimas pirmiausia perkelia į archyvą.
- Patikrinti 123 LIVE grafikai (120 aktyvių); viena sutampanti Algirdo g. 16 grupė. LIVE duomenys nekeisti. ZERO MIGRATIONS; tik TEST kandidatas.
- Bazė: b876640f08a7b1da6dc16639cd75482cf25fa4b1. Naršyklės regresija ir build laukia MASTER TEST. LIVE nepakeista.

### 2026-12-15 — V4.5.93 SMART COMPACT ADDRESS CARD & DIRECT EMPLOYEE ASSIGNMENT (TEST kandidatas)
- Pašalintas individualus laiptinės aukštų ir apskaitos valdymas. Bendras namo koeficientas taikomas visoms laiptinėms, atliktų darbų faktai išsaugoti.
- Kompaktiška vienodo stiliaus adreso kortelė: atskiri laiptinių ir teritorijos blokai, priskirti darbuotojai, artimiausi darbai, instrukcijos ir plano miniatiūra.
- Tiesiogiai iš adreso kortelės priskiriamas darbuotojas, redaguojamas arba perleidžiamas pasirinkto valymo tipo grafikas. Bendro grafiko padalijimas atominis; kito valymo tipo darbuotojas ir periodiškumas išsaugomi. Esamos teisės, istorija ir konfliktų patikros išlaikytos.
- Vadybininko apžvalga rodo darbų sąrašą ir valymo filtrus, kai suteikta apžvalgos ir kalendoriaus peržiūra. Atskiro Darbai modulio ir paskyrų teisių nekeičia.
- Bazė: ddb7ca2a466ec8e931f4c4f459493514cb8702fe. ZERO MIGRATIONS, STOP BEFORE LIVE. Naršyklės patikra dar neatlikta.

### 2026-12-15 — V4.5.92 SMART PERSONNEL, JOB ACTIONS & STAIRCASE ACCOUNTING (TEST kandidatas)
- Vairuotojo pažymėjimo abi pusės redaguojamos personalo profilyje; administratorius mato mėlyną Teisės žymą, kai abi pusės patvirtintos saugykloje. Esama privati R2 saugykla ir dokumento tikrinimas išsaugoti.
- Istorinių ir neaktyvių grafikų valdymo ikonėlės matomos su paaiškinimu, aktyvus būsimas grafikas redaguojamas atskirai. Naujo priskyrimo pradinis valymo tipas pagal darbuotojo pareigas; rankinis pasirinkimas ir esamų grafikų redagavimas nekinta.
- Aukštų pasirinkimas 1–16, esami didesni skaičiai išsaugomi. Nuo 9 aukštų automatiškai 2 apskaitos vienetai, rankiniu būdu 1/2/3 bendram namui arba konkrečiai laiptinei. Tabelio faktas išsaugo apskaitos svorius, dalinis atlikimas skaičiuoja tik pasirinktas laiptines; istorija neperrašoma.
- Bazė: 4a33868865311b8c2e27a44ae5b815df12b67cc7; STOP BEFORE TEST/LIVE. Reali naršyklės ir įkėlimo validacija laukia TEST.

### 2026-12-15 — V4.5.91 SMART TERRITORY PLAN UPLOAD (TEST kandidatas)
- Teritorijos plano nuotraukų pasirinkimas matomas ir kuriant naują adresą. Galima pasirinkti kelias nuotraukas, pašalinti pasirinkimą ir išsaugoti kartu su adresu.
- Pirma patvirtinamas naujas adresas, tada jo ID naudojamas esamam WebP įkėlimo endpointui. Dalinis įkėlimas aiškiai pranešamas, naujas adresas nekuriamas pakartotinai; neaiškus įkėlimas automatiškai nekartojamas.
- Esama redagavimo galerija, teisių, aplinkos ir saugyklos apsaugos išsaugotos. Jokių migracijų ar naujų integracijų.
- Bazė: 2057333a9420abeb5ad3fd402f91c064c8297884; STOP BEFORE TEST/LIVE. TEST media konfigūracijos parengtis tikrinama atskirai.

### 2026-12-15 — V4.5.90 SMART ADDRESS FORM UX (TEST kandidatas)
- Aptarnavimo datos prie adreso viršuje; valymo dažnumas atskirai Laiptinių ir Teritorijos blokuose. Informacinis dažnumas nekuria grafiko.
- Laiptinių juostoje pliusas iškart po paskutinės laiptinės, pasirinktos laiptinės šalinimo mygtukas šalia numerio. Numerio keitimas, individualūs laukai, ankstesnis pridėjimo ir šalinimo mechanizmas išsaugoti.
- Administratorius, objekto būsena, prioritetas ir GPS bendroje namo informacijoje. Teritorijos plotas, pastebėjimai ir planų nuotraukos teritorijos bloke. Nebelieka trijų atskirų apatinių nustatymų blokų. Jokio serverio, duomenų struktūros, teisių ar integracijų pakeitimo.
- Bazė: 3fe6e93583c9e829868bb9e754f37acccb56293b; STOP BEFORE TEST/LIVE. Pilna regresija ir vizualinė patikra laukia TEST.

### 2026-12-15 — V4.5.89 SMART ADDRESS FORM & STAIRCASE INSTRUCTIONS (TEST kandidatas)
- Pridėjimo ir redagavimo forma: Laiptinės ir Teritorija greta dideliame ekrane, telefone viena po kitos. Laiptinės pasirenkamos atskirais mygtukais, išlaikant numerį, kodą, aukštus, vandens ir įrankių vietas, pastabas, pridėjimą ir pašalinimą.
- Atskiras kiekvienos laiptinės instrukcijų laukas saugomas esamame adreso JSON. Instrukcijos rodomos adreso kortelėje, peržiūroje, darbo formoje ir konkrečios priskirtos laiptinės darbo detalėse. Ankstesnės instrukcijos ir pastabos neperrašomos; kodų prieigos apsauga išlieka.
- Bendra objekto informacija ir GPS atskirai, aptarnavimo datos, dažnumas, prioritetas, administratorius, teritorijos plotas ir planų nuotraukos išsaugoti. Naujos migracijos, CRON ar integracijos nereikalingos.
- Bazė: 1fe9c3087d5b25b7464baf069ecd50e75446a858; STOP BEFORE TEST/LIVE. Pilna regresija ir naršyklės patikra laukia TEST.

### 2026-12-15 — V4.5.88 SMART INDEPENDENT MODULE ACCESS (TEST kandidatas)
- Darbuotojų tabelio aiški peržiūros ir redagavimo teisė nepriklauso nuo Darbų meniu prieigos. Išlaikyta Darbuotojų peržiūros / redagavimo sąlyga, aktyvios paskyros, įmonės ir individualaus įrašo kontrolė.
- Vadybininko Kalendoriaus redagavimo teisė leidžia kurti, priskirti, redaguoti ir valdyti darbų būsenas be Darbų meniu. Kalendoriaus peržiūra nesuteikia rašymo teisės; eilinio darbuotojo užduočių atlikimo ir administratoriaus negrįžtamų veiksmų apsaugos išlaikytos. Esamų paskyrų nustatymai nekeičiami.
- Bendras darbų šaltinis ir patvirtintų įrašų atnaujinimas išsaugoti. Tabelis grįžus į programėlę patikrina naujausius duomenis ne dažniau kaip po 15 sekundžių, be papildomo periodinio nuskaitymo. Migracijų ar naujų integracijų nereikia.
- Bazė: 37d2e6302467679af9ce04b1da22ff29ffe29154; STOP BEFORE TEST/LIVE. Pilna regresija ir realių paskyrų patikra laukia TEST.

### 2026-12-15 — V4.5.87 UNIVERSAL SPEED & BACKGROUND LOADING PRO (TEST kandidatas)
- Patvirtintų inventoriaus sąrašų, kortelių, nuotraukų metaduomenų ir ribotos analitikos skaitymai naudoja esamą izoliuotą sesijos atmintį. 30 sekundžių TTL, ne daugiau kaip 6 saugomi rinkiniai ir 6 vykdomi skaitymai; iki 5 sekundžių šviežias rezultatas nekartoja užklausos. Vienodos vykdomos užklausos sujungiamos, nepatvirtintas rezultatas pašalinamas. Teisių ar sesijos pasikeitimas pakeičia bendrą duomenų tiekėją.
- Pagrindinių kolekcijų pirmasis prioritetinis skaitymas atskiras, likusios nepriklausomos kolekcijos skaitomos po dvi. Inventoriaus nepriklausomi SQL skaitymai lygiagretinami mažomis grupėmis; esamos užklausos, autorizacija, rašymas, GPS, PUSH ir R2 nekinta.
- Bendra galerija gali atsiverti prieš visą pagrindinių duomenų rinkinį. Darbo pasirinkimas, fotografavimas ir administravimo veiksmai saugomi patvirtintų duomenų sąlygomis. Inventoriaus nuotraukų ir dokumentų metaduomenų užklausa bendra; klaidingos tuščios būsenos nerodomos laukiant pirmo patvirtinimo. Filtrai, istorija ir sesijų izoliacija išlaikomi.
- Nustatymuose administratoriui rodomi iki 60 šios sesijos atminties, užklausų, duomenų paruošimo ir kadro intervalo matavimų; jokių naujų tinklo užklausų, CRON, migracijų ar saugyklų. 16 izoliuotų JavaScript patikrų sėkmingos su imituotu laikrodžiu ir atšaukimu. 20 greitų to paties sąrašo nuskaitymų su papildoma vienalaike užklausa sukėlė 1 skaitymą; tai nėra naršyklės ar LIVE D1 matavimas. Pilna regresija ir tikras UI našumas laukia TEST.
- DATA PROTECTION FIRST: pradinis LIVE commit 5419ba1e1d894a1e0a662ceed6d7133de06b1fa4, atkūrimo diegimas 94f956a1-73ef-41fa-bda5-1cd8261f92c9; tik suderinami kodo pakeitimai; duomenų nerašyta; TEST/LIVE D1 identifikavimas patvirtintas. STOP BEFORE TEST/LIVE.

### 2026-12-15 — V4.5.86 UNIVERSAL BACKGROUND ENGINE V1.0 (TEST kandidatas)
- Bendra sesijos operacijų eilė pagrindiniams duomenims ir inventoriui, atskirų įrašų apsauga, patvirtintų veiksmų rodymas ir nepatvirtintų rezultatų stabdymas. Pagrindiniai šalinimo langai uždaromi priėmus operaciją, navigacija neblokuojama.
- Kalendorius rodo patvirtintus darbų duomenis nelaukdamas viso rinkinio. Žinomų įrašymų susijusių kolekcijų atnaujinimas; nežinomoms operacijoms pilna patikra. Esama autorizacija išlaikoma; papildoma sesijos tapatybės patikra.
- Paskyrų saugos operacijos, medijos įkėlimas ir sudėtingos formos išlaiko atskiras patvirtinimo ribas. Pranešimų šalinimo dialogai uždaromi anksčiau. Visiškas naršyklės uždarymas nėra garantuotas foninis vykdymas.
- 26 izoliuotos kodo patikros sėkmingos. Pilna regresija, naršyklės, greičio ir D1 apkrovos matavimai laukia TEST.

### 2026-12-15 — V4.5.85 SMART SCHEDULE CONVERSION (TEST kandidatas)
- Esamas grafikas redaguojamas nekeičiant darbuotojo ir adreso priskyrimo. Vienkartiniam darbui keičiant periodiškumą į savaitinį arba kas dvi savaites iš anksto pasiūloma ankstesnė savaitės diena; mėnesinis periodas naudoja esamą datos taisyklę.
- Redagavimo lange išvardijami suderinami būsimi vienkartiniai grafikai ir reikalaujama aiškaus sujungimo patvirtinimo. Tiksliai tikrinami ID, revizijos, darbuotojas, paslaugos, laikas, transportas, pastabos ir laiptinių pasirinkimas. Kito darbuotojo, nesuderinami ar pasikartojantys konfliktai automatiškai nekeičiami.
- Atominė D1 transakcija archyvuoja tik patvirtintus nepakeistus būsimus darbus, deaktyvuoja patvirtintas taisykles ir kuria vieną naują grafiką be dublikatų; ankstesni ir šiandienos darbai, nuotraukos, GPS, tabelio faktai, individuali istorija bei priskyrimas neliečiami. Pakeisti, pavadavimą ar įrodymus turintys darbai ir nesuderinama planinė apskaita blokuoja sujungimą. Esamas 27 dienų būsimo generavimo horizontas išlaikytas.
- Naudojamas bendras Europe/Vilnius datos skaičiavimas su serveriu, esama autorizacija, būsenos patikra ir auditas. Naujos migracijos ar infrastruktūra nereikalingos.
- DATA PROTECTION FIRST: bazė bcab5ed2202cb4949692a87a1c65ec4bc1b52171, Production deployment c4cf28e5-f0a3-462c-8384-1afa5b2ea308. Kodo pakeitimas be DDL; patikrintos esamos TEST/LIVE aplinkų D1 ir R2 izoliacijos ribos. 102 LIVE taisyklės skaitytos tik diagnostikai, keturių tikslinių konversijų taisyklių klasifikacija rado po vieną suderinamą būsimo pirmadienio taisyklę; konkrečių darbų apsaugos ir realios paskyros vykdymas nepatvirtinti. Jokių LIVE duomenų rašymų, naujų ryšių, cron arba DC pakeitimų.
- 31 izoliuota tikslaus JavaScript kodo ir SQL parametrų konstrukcijos patikra PASS, pridėti SQLite transakcijos scenarijai. Pilna Cloudflare regresija ir realus TEST vykdymas dar neatlikti (STOP BEFORE TEST/LIVE EXECUTION). Esamos TEST aplinkos medijos ir PUSH išjungtos; jokių saugos ribų keitimų.

### 2026-12-15 — V4.5.84 SMART UNIVERSAL PERMISSIONS (TEST kandidatas)
- Automobiliams, kuro apskaitai, valymo priemonėms ir įrankiams suteikiamos atskiros Nėra prieigos, Peržiūrėti ir Redaguoti teisės. Naujos teisės pagal nutylėjimą nesuteikiamos; privačių automobilių prieiga lieka atskira.
- Bendras inventoriaus dizainas, meniu, šablonai, paskyrų teisių istorija ir peržiūra. Naujas navigacijos įrašas atsispindi teisių medyje, nepatvirtintas modulis lieka užrakintas.
- Serveris tikrina įmonę, aktyvią sesiją, darbuotoją, modulį, konkretų įrašą ir veiksmą. Kuro čekiai atskiriami nuo kitų dokumentų. Nuolatinis trynimas ir vairuotojų jautrių dokumentų valdymas lieka administratoriui; esami privačių automobilių savininkų leidimai išsaugoti.
- Esamas PUSH mechanizmas papildytas tik individualiais inventoriaus priminimais pagal leidimą. Teisės saugomos esamame atominiame paskyros įvykyje, be naujos migracijos ar infrastruktūros.
- Bazė: b010cd2d4a557ff5f393e6a1d6920b0ec071ccdf. Patvirtintos atskiros TEST/LIVE D1 ir R2 jungtys; jokių migracijų, naujų jungčių, cron, DC arba LIVE pakeitimų. TEST vykdymas tik po MASTER TEST APPROVE. Reali naršyklės sesijų ir R2 patikra dar būtina; esamos TEST medijos ir paskyrų teisių rašymo konfigūracijos išjungtos.

- V4.5.83 SMART SCHEDULE RECOVERY: 102 LIVE grafikų skaitymo patikra nustatė 4 paslaugos tipo konfliktus 2 adresuose. Konfliktai atskiriami tik automatiniam papildymui, jokių taisyklių ar darbų pakeitimų LIVE. Pirminės FILL_UNCONFIRMED užklausos kodas nepatvirtintas. Automatinis grafikų papildymas atskiria patvirtintus valymo tipo neatitikimus ir tęsia kitus grafikus; nesuderinti įrašai nekeičiami, kalendoriuje rodomas aiškus perspėjimas. Neaiškus įrašymas vis dar stabdomas be pakartojimo.

### 2026-12-14 — V4.5.83 SMART TERRITORY PLAN & LOADING UX (kandidatas)
- Teritorijos planų galerija atidaryta tiesiai esamo adreso redagavimo lange. Nuotraukos išsaugomos atskirai, WebP ir miniatiūros; adresų redagavimo leidimas suteikia įkėlimą ir perkėlimą į šiukšliadėžę, negrįžtamas šalinimas lieka administratoriui.
- Plano peržiūra atidaroma dialoge, įskaitant laukimą, tuščią būseną ir klaidas; esamas PhotoViewer leidžia padidinti ir perjungti nuotraukas.
- Adresai rodomi iš patvirtintos dalinės kolekcijos nelaukiant viso paketo. Rašymas ir priklausomi filtrai lieka apsaugoti. Vienas besisukantis indikatorius vietoje foninio atnaujinimo teksto. Adreso redagavimo langas uždaromas po patvirtinto serverio įrašymo ir D1 readback; viso paketo patikra tęsiama su esama rašymo apsauga. Klaidos rodomos, patvirtinti duomenys išlaikomi tik to paties autorizuoto seanso ribose.
- Bazė: 247efb99506a1a6d514d3653e5c98e57083dfb03. Jokios migracijos, DC pakeitimai, TEST arba LIVE vykdymas. Pilna regresija ir reali paskyrų validacija dar reikalingos. Išsaugojimo trukmės realūs matavimai dar reikalingi. Viso paketo readback nepašalintas. Automatinis grafikų papildymas atskiria patvirtintus valymo tipo neatitikimus ir tęsia kitus grafikus; nesuderinti įrašai nekeičiami, kalendoriuje rodomas aiškus perspėjimas. Neaiškus įrašymas vis dar stabdomas be pakartojimo.

### 2026-12-14 — V4.5.82 SMART TERRITORY PLAN (TEST kandidatas)
- Kortelėje po teritorijos informacija nedidelė akytė Peržiūrėti planą. Nuotrauka atidaroma tiesiogiai esamoje peržiūros funkcijoje, užkraunama tik paspaudus; laiptinė, kodas ir kitos funkcijos nekeičiamos.
- Pašalintas atskiras vieno adreso importavimo laukelis. Patvirtintas paketas priimamas per esamą administratoriaus plano nuotraukos įkėlimą; R2 ir D1 išlieka autorizuoti ir atskirti.
- Teritorijos metaduomenų atnaujinimas saugo pilną ankstesnį įrašą, keičia tik aiškiai nurodytus laukus. Vienam patvirtintam V. Krėvės pr. 65 objektui leidžiama pakeisti savininko pavyzdinį 556 m² į 6337 m², kiti konfliktai blokuojami.
- Faktinis R2 importas dar neatliktas. LIVE nekeista.

### 2026-12-14 — V4.5.81 SMART TERRITORY AREA IMPORT (TEST kandidatas)
- Bazė: V4.5.80 LIVE d69b29b9a4f39eac381f937db8d6d2294c05ae91; rollback deployment 1a0cef4a-4f68-4fcf-85dd-5355db299181.
- Adresų kortelės ir redagavimas: Administratorius (Bustas, Santermita, Kita su pavadinimu), teritorijos plotas nepriklausomai nuo valymo tipo, seno ploto žyma ir atskiri pastebėjimai. Esamos instrukcijos, laiptinės, grafikai ir duomenys išlaikyti.
- Teritorijų galerija atidaroma tik paspaudus Peržiūrėti plotą. Esamą R2 saugyklą skaito autorizuotos adresų peržiūros paskyros; įkėlimas ir šalinimas lieka administratoriui. Nuotraukų įrašymas naudoja esamą WebP procesą.
- Vienam bandomajam V. Krėvės pr. 65, Kaunas adresui parengtas patikrintos kontrolinės sumos importo paketas: Bustas, 6337 m², senas plotas, pastebėjimas ir originalus dokumento vaizdas. Nėra automatinių LIVE įrašų; importas iš patvirtinto administratoriaus seanso, sustoja dėl nesutampančių esamų laukų, kitų adresų neliečia. 0 migracijų, 0 naujų Connections.
- PDF 2 psl., vaizdas 599×501 PNG, SHA-256 1c891a2d17022f3138091987198805c8bab6c028838fb8c470c51286ae925a2c; atskiras failas neįtraukiamas į viešą build. R2 ir D1 nėra viena transakcija; po dalinio rezultato patikrinti būseną, nekartoti aklai. Senas skaitytuvas neišlaiko naujų laukų, todėl rollback tik suderinamas. LIVE ir TEST faktiniai duomenys iki atskiro patvirtinimo nekeisti.

### 2026-12-14 — V4.5.80 papildymas M / K (TEST kandidatas)
- Pridėti M – Mamadienis / tėvadienis ir K – Kita su privalomu iki 160 simbolių paaiškinimu. Leidžiama planuoti ateityje; M ir K sumuojami atskirai, Dirbta = D + PD. K paaiškinimai matomi langelyje, CSV/XLSX ir PDF priede. Esamas įvykių JSON, be migracijų ir papildomų periodinių užklausų.
- Senesnis V4.5.79 skaitytuvas neatpažįsta M/K įvykių; po pirmo M/K įrašo negalima aklai grąžinti seno skaitytuvo. LIVE nekeista.

### 2026-12-14 — V4.5.80 SMART TABELIS ROW HIGHLIGHT (TEST kandidatas)
- Bazė: V4.5.79 LIVE c4483ea105712882fd358690628dd8c922deccfe; rollback deployment f3bab4ce-0f55-49d7-9870-c841c7bfa262.
- Darbuotojų tabelyje užvedus pelę švelniai paryškinama visa eilutė nuo fiksuoto vardo iki paskutinės suvestinės reikšmės. Vardo langelis turi stipresnį atspalvį.
- Paspaudus arba palietus vardą paryškinimas fiksuojamas; pakartotinis paspaudimas panaikina, pakeitus filtrą ar mėnesį išvalomas. Veikia ir klaviatūra.
- Dabartinės dienos, savaitgalių ir statusų spalvos, slinkimas, darbo dienų sumos, eksportas ir redagavimas išsaugoti. Vien tik vietinė UI būsena: 0 papildomų D1 užklausų, migracijų ar teisių pakeitimų.
- Nauji tiksliniai UI sutarties testai; vizualinis desktop/mobile patikrinimas būtinas TEST. LIVE nekeista.

### 2026-12-14 — V4.5.79 SMART TABELIS ACCESS FIX (TEST kandidatas)
- Bazė: V4.5.78 LIVE 11245b4b020f75aa5a9f5d66cec6a81f013da172; rollback deployment 4b57113f-8160-42b2-96bb-c7c566c34dcc. 0022 schema leidžia tik tabelis route_key; darbuotojų grantas atskirame esamo atominiame paskyros lifecycle snapshot, 0 migracijų.
- Darbuotojų tabelis turi savarankišką Nėra / Peržiūrėti / Redaguoti leidimą. Vienoda navigacija ir serverio autorizacija abiem personalo paskyrų rolėms; reikia esamų Darbuotojų ir Darbų peržiūros teisių, redaguoti reikia Darbuotojų redagavimo.
- Esama Adresų tabelio teisė išsaugota. Patvirtintos vienos direktorės paskyros pradinė teisė, kol administratorius aiškiai ją pakeis; kitoms paskyroms papildomos teisės nesuteikiamos. Ankstesnė teisėta vadybininkų prieiga išsaugoma iki individualaus pasirinkimo.
- Nauja reikšmė išsaugoma atominiame paskyros teisių istorijos įraše, nekeičiant esamos 0022 D1 lentelės. Rankiniai statusai, automatinis D, PD, darbo istorija ir eksportai nepakeisti.
- LIVE ir paskyrų įrašai iki patvirtinimo nekeisti. Praktinis sesijų, individualaus leidimo įrašymo, atšaukimo ir eksportų patikrinimas būtinas TEST.

### 2026-12-14 — V4.5.78 SMART AUTOMATIC ATTENDANCE V1.0 (papildomas TEST kandidatas)
- Bazė: patvirtintas TEST commit 49603d0b02d8312f9e0767113290a5b60456687e. LIVE V4.5.77 nekeičiama. D* išvedamas iš patvirtintų darbų ir jų įvykių, be periodinių D1 rašymų, naujų lentelių ar migracijų. Galiojantys vėluojantys darbai ir dalinis atlikimas blokuoja automatinį D; perleidimai vertinami pagal jų datą. Rankiniai įvykiai išlaikomi, null atkuria automatiką.
- 14 tikslinių sintetinių patikrų sėkmingos; pilna regresija ir Build turi būti vykdomi nauju TEST. Automatiniai įrašai perskaičiuojami pakitus darbų faktams, o rankiniai įrašai išlieka. Esami personalo ir adresų moduliai neperrašomi.

### 2026-12-14 — V4.5.78 (TEST kandidatas)
- DATA PROTECTION FIRST: LIVE f627d297ee2b59138257e3a98ee6e64353b5b16e, rollback 486bd557-7682-41ea-9b81-980d8d8b9d10, atskiros TEST/LIVE D1 ir R2 patikrintos. Nauji atskirai identifikuoti lankomumo įvykiai esamoje sa_activity_log, tik naudotojo patvirtinti langeliai, CAS ir aktualios teisės. Senų darbuotojų, darbų, kodų ir grafiko duomenų nepakeista; be migracijų.
- Darbuotojų tabelis: D/PD/A/L/N/G/AT, mėnesiai, filtrai, lankomumo dienų sumos, darbų faktas ir perleidimai, Excel/CSV/PDF, darbuotojų darbo laikotarpiai ir archyvas.
- Excel istorija neimportuojama. D* automatiškai apskaičiuojamas, jei bent vienas darbas visiškai atliktas ir neliko galiojančių neatliktų ar dalinai atliktų darbų; PD = 0,5 dienos. Rankinis statusas visada turi pirmenybę, grąžinus automatinį režimą perskaičiuojama pagal darbus. Būsenos išsaugomos kaip atskiri esamos veiksmų apskaitos įrašai; naudojamos jau suteiktos personalo, darbų ir tabelio teisės. Kalendoriaus datos, adresų ir darbų filtrai, personalo navigacija bei patikrinimų antraštė pasiekiami nelaukiant pilno paketo; nepatvirtinti duomenys nerodomi kaip nuliniai, rašymas apsaugotas.
- Nauja jautri lankomumo peržiūra tik administratoriui arba vadybininkui su esamomis personalo, darbų, adresų ir tabelio teisėmis. LIVE iki realaus TEST patikrinimo nekeisti. Pilnas visų modulių foninis užkrovimas dar nepatvirtintas.

### 2026-12-12 — V4.5.77 SMART ADDRESS CARD V3.0 (TEST kandidatas)
- DATA PROTECTION FIRST: Production bazė 39f9e720d9be25c75a44115957da1dbc5f5b2702, rollback deployment 14385b46-ae45-4590-8c6e-6936ee660165; Cloudflare konfigūracija patvirtino atskirus D1 ir R2, automatiniai build išjungti. Tik esamas adresų JSON ir UI, be DDL, duomenų operacijų ar leidimų pakeitimų. Nėra automatinių esamų reikšmių perrašymų. Jei po naujų laukų įvedimo tektų grįžti į seną kodą, adresų redagavimą pristabdyti iki suderinamo pataisymo: senas rašytojas naujų laukų nežino.
- Kompaktiška adresų kortelė: bendras namo aukštų skaičius, priskyrimai, artimiausias darbas, laiptinės ir kodai, teritorijos prieigos laiptinė bei įrankiai.
- Išsaugoti ankstesni individualūs aukštai, kodai ir visi redagavimo laukai; nauji neprivalomi laukai esamame adreso JSON. Leidimai, D1 schema, R2 ir resursų monitoringas nekeičiami.
- Parengti sintetiniai testai; pilnas npm test ir Build vykdomi tik per patvirtintą izoliuotą Cloudflare TEST. Faktinės paskyrų validacijos ir TEST/LIVE dar neatlikta.

### 2026-12-11 — V4.5.76 apimties patikslinimas (neįdiegta)
- Savininko sprendimu atsisakyta faktinės Cloudflare paskyros statistikos integracijos. Palikti D1 ir R2 dydžiai, matavimo laikas ir esamas atnaujinimas; pašalintas neveikiantis paskyros limitų blokas. Versijos pranešime tik klaidų pataisos. Automobilių leidimai neplečiami. TEST/LIVE dar nepaleista.

### 2026-12-11 — V4.5.76 tabelio mėnesio ir versijos perėjimas (neįdiegta)
- Mėnesio pakeitimas tame pačiame veiksme atstato ankstesnės istorinės versijos filtrą; naudojamas tik tiksliai tam mėnesiui ir versijai priklausantis tos pačios sesijos atminties vaizdas. Iki naujo patvirtinto atsakymo veiksmai blokuojami; jokių papildomų periodinių užklausų. LIVE teisių suvestinė patvirtino, kad įmonės automobilių grafiko leidimo nėra; naujos teisės nesuteiktos. 30 audito įrašų neįrodo konkrečios grafikų klaidos priežasties. Cloudflare faktinių paskyros rodiklių integracija tebėra blokuojama. TEST/LIVE nepaleista.

### 2026-12-11 — V4.5.76 bendro tabelio laikotarpio ir žinučių apsaugos pataisa (neįdiegta)
- Pašalinta senoji administratoriaus ir direktorės asmeninė tabelio datos išimtis: visoms autorizuotoms paskyroms taikomas serverio bendras laikotarpis arba visas mėnuo. Vietinės istorinės nuostatos neperrašytos, faktinė apskaita nekeičiama. Žinučių sąrašas ir dalyvių vardai pašalinami iš matomos atminties, jeigu pakartotinis nuskaitymas nepatvirtintas, įskaitant nesutampančią organizaciją. Jokių papildomų periodinių užklausų.
- 8/8 tikslinės šaltinio patikros; 33/33 atrinkti ankstesni ir nauji regresijų scenarijai įvykdyti izoliuotame JavaScript vykdyme su šaltinių ir assertion adapteriais (ne pilnas Node/Vite Build). Cloudflare paskyros naudojimo saugus duomenų kanalas, įmonės automobilių grafiko individualus leidimas ir realių paskyrų validacija dar nepatvirtinti. TEST/LIVE nepaleista.

### 2026-12-11 — V4.5.76 kūrimo checkpoint (neįdiegta)
- Bendras tabelio ir žinučių pateikimas; riboti tos pačios sesijos atminties duomenys, foninė patikra, senų duomenų veiksmai blokuojami iki patvirtinimo. Grafikų diagnostika atskiria nepatvirtintą atsakymą, tinklo klaidą ir sąmoningą pauzę. Apsaugos, esami darbai, istorija, adresai, GPS, PUSH ir serverio leidimai nekeičiami.
- 39 tikslinės sintetinės šaltinio patikros sėkmingos. Faktinio Cloudflare Analytics gavimo ir saugaus PWA ryšio nepatvirtinta; automobilių grafiko įmonės prieigų neplėsti. Visi 24 punktai dar nepatvirtinti. LIVE V4.5.75, TEST nepaleistas.

### 2026-12-11 — V4.5.75 Cloud Resource Monitor V1.1 (D1 metadata fallback)
- Cloud Resource Monitor V1.1 atskiria išjungtą nuotraukų saugyklą nuo klaidos; kai ji išjungta, atskiras tik administratoriaus autorizuotas D1 dydžio skaitymas pateikia šios DB dydį, matavimo laiką, Free orientyro likutį ir procentus. R2 apribojimai išsaugoti, paskyros Analytics nepasiekiama. Jokio papildomo polling.
- Naujas GET tik administratoriui, esamas auth dispatch ir dabartinės sesijos/organizacijos/rolės SELECT. Vienas papildomas metaduomenų SELECT po autorizacijos tik jei senasis nuotraukų GET grąžina MEDIA_DISABLED arba MEDIA_SCHEMA_NOT_READY. Jokių R2 skaitymų per šį kelią; jokių medijos vėliavų, schemos, autorizacijos, duomenų ar kitos programėlės funkcijos pakeitimų. 32/32 tikslinių sintetinių patikrų sėkmingos; pilnas Build laukia TEST.

### 2026-12-11 — V4.5.75 FINAL OPTIMIZED RELEASE (TEST kandidatas)
- Savininko sprendimu atsisakyta SMART ACCOUNT SWITCH; pašalinta tik šio paketo antraštės peržiūra, API, pagalbiniai komponentai ir testai. Originali meniu peržiūra atkurta iš LIVE, kiti UX pakeitimai išsaugoti.
- Cloudflare Free orientyrai papildyti Workers Builds; faktinė paskyros Analytics, likutis ir dienų palyginimas neprieinami be saugaus esamo serverinio ryšio. Jokios naujos autorizacijos, kredencialų perkėlimo, polling ar papildomos duomenų bazės.
- Versijos žymuo ir abu programėlės pakeitimų žurnalai suderinti. Tik kodo kandidatas, ne LIVE. Pilna regresija ir Cloudflare Build laukia izoliuoto TEST; nepakeistos DB/R2 jungtys, 0 migracijų.
- Patikros: 19/19 tikslių šaltinių ir atsijungimo funkcijos, 5/5 PUSH/tabelio statinių invariantų, 20/20 tikslaus PUSH modulio Node 22.16.0 bandymų (Git blob 70b5d0e72f188be0984f724b6f3c54ef7800a96d). Iš viso 44 tikslinės patikros, ne visa regresija. Aštuoni Switch failai pašalinti, originalaus AccountMenuPreview blob sutampa su LIVE. GitHub pilno checkout DNS blokatorius; visą npm test + Build vykdo izoliuotas Cloudflare TEST tik po savininko patvirtinimo. Faktinė D1 paskyros naudojimo statistika prieš runtime bandymus dar turi būti patvirtinta; paskutinis išsaugotas rodmuo nėra naujas matavimas.

---

## V4.5.75 – ankstesnis, nebegaliojantis septynių paketų kandidatas (2026-12-11)

- Naujausia tęsimo patikra: `930a81d69709f243dc9317d0f7b3c03b5ada90ba` faktinių įrašų preview kandidatas. 6/6 sintetinės SQLite užklausų patikros ir 12/12 izoliuotos JS modulio/duomenų projekcijos patikros PASS; pilna regresija neįvykdyta. Tik realus administratorius, tiksli paskyra ir organizacija, aktyvus darbuotojas, einamosios teisės, append-only auditas prieš skaitymą. Adresai, darbai, kalendoriaus darbų sąrašas ir darbuotojai (iki 100 įrašų vienai peržiūrai) – tik skaitymas, ne visa programėlė. Jokio paskyros sesijos pakeitimo, privačių žinučių, asmeninių automobilių ar dokumentų. Nuotraukų API 401 papildomai išlaiko leistiną PUSH maršrutą.
- D1 2026-12-11 11:35:37 UTC: 308784 / 5000000 skaitymų, 313 / 100000 įrašymų (Free orientyrai, planas nepatvirtintas), 0 SQL statistikos patikrai. LIVE V4.5.74 nepakito. Tiesioginei PWA Analytics nėra esamos prieigos. STOP prieš TEST/LIVE, nebaigtos funkcijos tiksliai dokumentuotos.

- DATA PROTECTION FIRST: faktinė LIVE versija V4.5.74, commit 3dc499eb5116358e731677085fe51af6d769739b, deployment 01fa09f1-32d4-4ef1-b7ab-4850f40267d7; tik feature šakos kodo pakeitimai. Nėra DB migracijų, tiesioginių LIVE verslo įrašų, naujų Connections ar diegimų.
- PUSH login grąžina validuotą vidinį maršrutą; bendras atsijungimo patvirtinimas ir tikras aplikacijos LOGIN_REQUIRED readback, laiptinių suskleidžiama informacija, bendras audituojamas einamo mėnesio tabelio peržiūros laikotarpis su CAS, role guard ir patvirtintų ataskaitų apsauga.
- Administratorius gali atidaryti išsaugotų aktyvios paskyros meniu teisių peržiūrą iš antraštės; tai NE pilna kito asmens autentifikuotų puslapių peržiūra. Cloudflare kortelė turi oficialius Free orientyrus ir nuorodą į faktinius rodiklius tiekėjo portale, bet ne tiesioginius paskyros Analytics skaičius.
- Naujausia tikslinė vietinė regresija: 6/6 PASS (paskyrų sąrašo validacija ir atsijungimo readback; ne pilnas Build). Ankstesnė 6/6 sintetinė patikra aprašyta docs/SA-V4.5.75-MASTER-UPDATE.md. Papildomų regresinių testų failai pridėti, visų testų dar nevykdyta.
- Likę blokatoriai: visų autentifikuotų darbuotojo puslapių peržiūrai reikia saugaus serverio lygmens read-only delegavimo su tikro administratoriaus aktoriaus atsekamumu ir privačių duomenų apsauga. Cloudflare Analytics tiesioginio saugaus PWA šaltinio esamuose bindings nerasta. Neišplėsti kredencialų, nekeisti DC Intelligence, neapsimesti, kad meniu preview arba statiniai limitai užbaigia šiuos modulius.
- STOP BEFORE TEST/LIVE: visas 38 punktų paketas neužbaigtas; pilna regresija, Build ir praktinė validacija dar privalomi. Žr. detalų dokumentuotą checkpointą.

## V4.5.74 – SMART CALENDAR RECOVERY – LIVE incidento kandidatas (2026-12-11)

- Savininko nuotrauka: atidarius kalendorių po kurio laiko matomas `Grafikų papildymas nevisiškai patvirtintas...`, kalendorius dingsta. Tiksli kodo priežastis: `fillSchedules` catch ištrina visą snapshot (`setData(null)`) net nebandant readback. Konkretaus serverio klaidos kodo nepatvirtinome; nekeisti darbų arba grafikų duomenų pagal spėjimą.
- DATA PROTECTION FIRST preflight: LIVE 68031e54-a2ee-4b3c-b5e4-a09c0745cef7 / 220316a888d2efff16381642e255f8ae6be6c7ce; D1/R2 atskirti, automatiniai build išjungti, paskutinis 10:34 UTC account 247927 reads / 52 writes, 0 SQL inspection. Tik kliento klaidos valdymas ir žurnalai. Nėra DDL, serverio write, leidimų ar konfigūracijos pakeitimų. Ankstesnė LIVE versija yra code-only rollback taškas. Ankstesni ir nauji darbo įrašai neliečiami.
- Automatinio grafikų papildymo klaida nebeišvalo kalendoriaus prieš saugų esamų duomenų readback.
- Jei dalis darbų galėjo būti sukurta, vieną kartą skaitomi serverio duomenys; nepavykęs planas automatiškai nekartojamas tol, kol jo diena arba priklausomybių versijos nepasikeičia.
- Rodomas tik saugus diagnostikos kodas. Jei readback nepavyksta, išlieka esama apsauga nuo nepatvirtintų duomenų naudojimo.
- Serverio grafikų generavimo, GPS, dublikatų, DB schemos ir autorizacijos logika nepakeista. Konkretaus LIVE serverio atsakymo priežastis dar nepatvirtinta.
- 4/4 tikslinės vietinės helper funkcijų patikros PASS (Git blob 3260523862432785a45ffafad306f9dd44a571f8 sutikrintas). Sėkmingas vėlesnis readback atnaujina įspėjimą, bet nepanaikina nepavykusio plano automatinio kartojimo apsaugos. Pilnas provider Build ir praktinė validacija dar neatlikti. Šis incidento paketas atskirtas nuo paskyrų perjungimo ir kitų UX darbų dėl LIVE kalendoriaus blokavimo. STOP BEFORE TEST/LIVE execution.

## V4.5.73 – D1 SMART PERFORMANCE & RESOURCE PROTECTION – kandidatas (2026-12-10)

- 2026-12-11 LT, papildomas savininko patvirtintas UX: administratoriaus pasirinktos DC paskyros visų modulių parinkimas vienu mygtuku, bet esamas autentifikuotas išsaugojimas, patvirtinimas, serverio revizijos CAS ir auditas lieka privalomi. Jokio automatinio teisių suteikimo. Tabelio Reset – tik direktorės arba administratoriaus su redagavimo teise asmeninė grįžtama einamojo mėnesio peržiūra nuo šiandien; vietinis datos nustatymas pagal naudotojo ir organizacijos ID, jokio D1 įrašo, pilno mėnesio apskaita ir patvirtintos ataskaitos nekinta. Ataskaitos filtras pažymėtas, dalinis laikotarpis nepatvirtinamas kaip visas mėnuo. Bendras kelių įrenginių organizacijos laikotarpio reset dar neįgyvendintas. Pridėti regresiniai testai; provider build dar neatliktas. DATA PROTECTION FIRST: esama Production 83812ec8 / fbe3febe, atskiros D1/R2 binding tapatybės, 2026-12-11 10:06 UTC 214515 paskyros reads / 31 writes, 4785485 likutis pagal Free orientyrą, faktinis planas nepatvirtintas, SQL requests=0. Jokio LIVE įrašymo, migracijų, konfigūracijos ar DC Intelligence pakeitimo.


- 2026-12-11 LT, DATA PROTECTION FIRST V1.0 preflight: current successful LIVE 83812ec8-66df-48aa-9a59-c36b396d66bd / fbe3febe; previous exact successful Preview 4b6c069f-dd69-4d95-9d82-cbfcfba6ef19 / 287a2379. Main since baseline changed only AGENTS.md. Reconciled mandatory policy with all existing candidate rules; runtime tree unchanged from previously tested candidate. Provider confirms distinct D1/R2 binding identities and disabled Preview media/purge/PUSH/scheduler, automatic builds off. No database or binding mutations, no migrations or rollback execution. Classification: code candidate changes include authorization reads and automatic schedule/inventory reminder paths, so actual cross-role/side-effect acceptance remains required; no destructive DDL/config paths in changed files. Exact new merged SHA must receive TEST evidence. D1 daily headroom not available through running MCP; preview GPT module authorization absent. No live release approved, no claimed new runtime PASS, no measured savings. Rollback target previous successful deployment; code only, never historic DB restore.


- 2026-12-11 LT: Cloudflare TEST a543e832 pasiekė regresiją, bet Build sustabdė bent du pasenę teksto formos assert: saugyklos kortelių sąlyginiai pavadinimai ir analitikos užklausos cleanup su running būsenos atkūrimu. Patikros patikslintos, papildomai tikrinamas admin monitor režimas, tikri dydžių šaltiniai ir atšaukto skaitymo rezultato blokavimas. Programėlės funkcijos, teisių logika ir testų vykdymas nepakeisti. Pilnas žurnalas ribotas, nauja regresija dar būtina.

- 2026-12-11 LT: adresų kortelės papildytos autorizuotų priskirtų darbuotojų vardais ir artimiausiu faktiniu suplanuotu neatliktu darbu iš jau gautų kolekcijų. Bendras originalus dizainas, mygtukai, kodų teisės išlaikyti; nežinomi vardai ar datos nerodomi, jokių papildomų API ar SQL. Galutinis mobilus UX turi būti patvirtintas TEST.

- 2026-12-11 LT: papildoma nuotraukų UX apsauga: ankstyvas dalinių kolekcijų rodymas tik peržiūros paskyroms; admin ir nuotraukų įkėlimo/redagavimo kelias išlaiko pilną CoreDataGate, kad nesusijusios dalinės kolekcijos klaida nenutrauktų įkėlimo. Saugyklos kortelė ir antraštė nepriklausomos. Ankstesnė administratoriaus galerija atkurta identiškai.

- 2026-12-11 LT: nustatymų ir nuotraukų/saugyklos skiltys rodo antraštę bei savarankiškas korteles nelaukiant viso Core snapshot. Eksportas lieka pilnai patvirtintame admin kontekste; nuotraukų pasirinkimas remiasi patvirtintomis darbų ir adresų kolekcijomis, galerijos serverio autorizacija nepakeista. Ne administratoriaus saugykla be bendro snapshot. Automatiniai grafikai nepertraukia aktyvaus skaitymo ir tuščias papildymas neinicijuoja užklausų. Kandidatas; pilnas build ir regresija laukia.

- 2026-12-11 LT: automatinių grafikų nuskaitymo taupymas netaikomas GPS saugomiems objektams; išlaikomas esamas autoritetingas serverio pin patikrinimas ir klaidų rodymas. Papildyta regresija. Kandidatas, ne LIVE.

- 2026-12-11 LT: naviguojant nutraukiami nebereikalingi bendri Core skaitymai; perėjimas į redagavimo modulį visada reikalauja viso patvirtinto rinkinio. Wake naudoja aktualią, ne pirminio renderio būseną. Admin grafikų palaikymas, autorizacija ir įrašymo patikros nepakeistos. Kandidatas; reikia pilnos regresijos.

- 2026-12-11 LT: audituoti ir sujungti ankstesni TEST šakos 55769a3 / d698c89 pakeitimai; išlaikytas mediaCountsQuery dviejų laukų keyset SQL ir ankstesnis lygiavertiškumo testas, naujausių vartotojo poreikio bei analitikos komponentų versijos neperrašytos. Vienas kandidatas, dviejų tėvų Git commit, būsimai saugiai esamos TEST šakos fast-forward operacijai. TEST šaka ir aplinka šiame žingsnyje nepakeistos. Atnaujinti programėlės Change Log ir Release Notice V4.5.73 įrašai.

- 2026-12-11 LT: patvirtintas trečias brangus SQL pirštų atspaudas f4308c74… (inventoriaus priminimų planuoklio sqlite_master schema): 404 vykdymai, 106 252 nuskaitymai per 2026-12-11 00:00–06:45 UTC. Pirminio rakto migracijos žymeklio skaitymas lieka kiekvienam tick, brangi tikros lentelės patikra atliekama tik radus siųstiną priminimą, prieš bet kokį claim/siuntimą. Viena patikra per siunčiantį tick. Nekeisti Worker, cron, PUSH, teisių, deduplikacijos ir pristatymo apsaugų. Kandidatas; faktinis sutaupymas dar nepamatuotas.

- 2026-12-11 LT: nuotraukų skaitiklių sėkmingas bendras nuskaitymas pakartotinai naudojamas tik toje pačioje autorizuotoje sesijoje iki 30 s; žinomas nuotraukos pasikeitimas nedelsiant anuliuoja rezultatą ir neleidžia paskelbti ankstesnės užklausos. Be aktyvių kortelių užklausos nepaleidžiamos. Jokios nuolatinės saugyklos, naujo periodinio tikrinimo ar teisių pakeitimų.

- 2026-12-11 LT: kompaktiškas adresų kortelės informacijos blokas iš esamų duomenų: laiptinės, leisti durų kodai, vanduo, įrankiai, pastabos, teritorijos prieiga ir plotas. Jokių papildomų SQL ar kodų eksportų. Bendrų kodų serverio prieigos neišplėstos; rodomi tik turint esamą adresų redagavimo teisę, ne archyve ar pasirinkimo režime. Galutinis dizainas ir darbuotojų prieigos sprendimas dar tikslinami. Esami mygtukai išlaikyti.

- 2026-12-11 LT: administratoriaus nustatymuose esama saugyklos kortelė papildyta Cloudflare resursų peržiūra. Esamo autorizuoto atsakymo D1/R2 dydžiai rodomi su tiksliu scope ir Free orientyru, paskyros Analytics dar nepasiekiama (ne nulis). Tik atidarant ir rankiniu atnaujinimu; jokių papildomų endpointų, periodinių ar paskyros užklausų. Saugyklos skyriaus ir kitų paskyrų elgesys nepakeistas. Pilna Analytics integracija laukia saugaus read-only serverio kanalo.

- 2026-12-11 LT: ne administratoriaus Apžvalga skaito tik suvestinę, savarankiški pranešimų, paskyros, pakeitimų, tabelio, analitikos ir inventoriaus puslapiai nebeskaito bendro Core snapshot. Į redagavimo puslapį patekus pilnas patvirtintas snapshot išlieka privalomas. Administratoriaus grafikų palaikymas nekeičiamas. Nuotraukų skaitikliai įjungiami tik esant realiam sumontuotam vartotojui, paskutiniam išėjus sustabdomi; išlaikytos serverio teisės ir single-flight. Pridėti regresiniai testai. Kandidatas, ne LIVE.

- 2026-12-11 LT: prioritetinis atidarytos skilties skaitymų eiliškumas, nekeičiamas teisių planas; Apžvalga atvaizduojama iš karto su nežinomomis reikšmėmis, o patvirtinta suvestinė, analitika ir istorija nelaukia nesusijusių kolekcijų. Bendras redagavimo duomenų rinkinys ir rašymo patvirtinimai išlaikyti. Bendrame laukimo komponente rodoma antraštė ir kompaktiškas turinio indikatorius. Visiškas kolekcijų atidėjimas pagal poreikį dar neįgyvendintas. Privaloma naujo SHA regresija ir TEST.

- 2026-12-11 LT: visiems puslapiams bendras užkrovimo indikatorius paliktas normaliame išdėstyme (ne absoliučiame sluoksnyje), kad SSL / Cloudflare informacija nepersikeltų prieš kraunamą turinį. Pridėtas regresinis testas. Tai tik išdėstymo pataisa; prioritetinis atidaryto puslapio duomenų užkrovimas ir progresyvus renderis dar neįgyvendinti. Jokio D1 SQL, diegimo ar naujų resursų.

- Darbuotojų analitikos projekcija užkraunama tik atidarius ataskaitą; bendras dizainas ir serverio teisės išlaikytos. Automatinis grafikų papildymas nepradeda SQL operacijos, jei patvirtintas 28 dienų planas jau pilnas; trūkstami atvejai ir rankinis papildymas lieka serveryje. Sintetiniai testai privalomi.

- Tiksliai sulyginti du Cloudflare SHA-256 pirštų atspaudai: routePermissionsReady ir quickReplyReady. 2026-12-10 17:30 UTC stebėjimas: 1 787 874 + 1 039 889 eilučių (59,21 % paskyros 4 776 047). Tai stebėjimas, ne sutaupymas.
- Tiesioginis paskyros ir organizacijos route grant skaitymas fail-closed; žinučių unread_count nenaudoja quick reply schemos, visos kitos operacijos išlaiko patikrą. Vidinis staff patikrinimas išlaiko nepriklausomą sesijos/personalo SQL.
- Fono užklausų coalescing, nuotraukų skaičiaus single-flight, nepriklausomų recruitment nuorodų dalinis readback. Esama 15/30 s sparta nekeičiama. Jokių migracijų, D1 SQL ar LIVE diegimo šiame etape. Privaloma pilna regresija ir faktinė TEST/LIVE validacija.

## V4.5.68 – COMPACT ACTIONS & READ ALL – TEST kandidatas (2026-12-09)

- Vienas aiškus atnaujinimų patvirtinimas iki rodomos versijos, naudojant esamą paskyros ir organizacijos monotonišką žymeklį bei D1 readback. Individualus patvirtinimas, žinučių būsenos ir kitų paskyrų duomenys nekeičiami.
- Viena veiksmų eilė adresų kortelėje; kompaktiški važiavimo mygtukai tik su ikona, prieinamumo etiketė ir pilno dydžio navigacija išlaikytos. Siaurame ekrane teksto mygtukas gali susitraukti; kiti mygtukai fiksuoto 40 px dydžio.
- DC faktinio importo funkcija valdoma atskiru konsoliduotu DC kandidatu; šiame ŠA diegime tik UX pakeitimai. 0 migracijų. Bazė V4.5.67, 3a0a3416, deployment 22c2d602-9428-478e-b1cb-3ccac4d997ef.

## V4.5.67 – SMART ADDRESS IMPORT COMPLETION & QUICK VIEW ALIGNMENT – TEST kandidatas (2026-12-09)

- Laiptinių peržiūros antraštė atskirta nuo trijų lygiaverčių informacijos laukų: vanduo, įrankiai, durų kodas. Vienodas antraščių ir reikšmių išlygiavimas, siaurame ekrane vienas stulpelis, pastabos atskiroje eilutėje. Kodai ir toliau paslėpti iki atidengimo, peržiūra tik skaitymui.
- Excel originalas perskaitytas iš naujo: 195 eilutės, 64 unikalūs adresai. 58 tiesioginiai atitikmenys iš 92 LIVE objektų; pašalinus tik gatvės tipo santrumpos skirtumą – 63, viena rašybos klaida palikta peržiūrai. Laiptinių struktūra nekeičiama, įskaitant 0 laiptinių objektą. Masinis DC object.patch planas priimtas (54 objektai, 107 laiptinių įrašai), bet neįvykdytas: nepateikia esamų laukų tuštumo įrodymo ir nėra patvirtinto fill-only režimo. PWA importas tik tuščius laukus papildo ir po įrašymo tikrina visą objekto JSON bei reviziją; suvestinėje atskiri laiptinių/teritorijų kodų, vandens, įrankių ir pastabų skaičiai.
- Faktinis duomenų importas dar nepatvirtintas; esamos reikšmės neturi būti perrašomos. LIVE bazė V4.5.66, commit 964d9ea4ec921e23f1170b318789c43b230fbce4, deployment 335d6fbd-fbd7-4720-8e06-53dcf033f34b, 963 PASS, 0 FAIL pagal BUILD žurnalą. 0 migracijų.

## V4.5.66 – PROFESSIONAL UX & SMART ADDRESS DATA IMPORT – TEST kandidatas (2026-12-09)

- Tabelio veiksmų mygtukai ir šešios centruotos statistikos kortelės, be apskaitos skaičiavimo pakeitimų.
- Bendri vandens bei įrankių laukai esamame objekto JSON, individualūs laukai išlaikyti. Senų klientų nepateikti laukai išsaugomi. Prieigos informacija neįtraukiama į bendrą darbuotojų sąrašą.
- Saugus XLSX skaitymas naršyklėje (7 skirtukai, abu kodų blokai), maskuota serverio peržiūra ir vienas atominis D1 papildymas su šviežiu revizijų patikrinimu. Esami laukai ir laiptinių skaičius neperrašomi. Auditas saugo tik skaičius. LIVE importas dar neįvykdytas. Auditas: 195 adreso įrašai, 64 normalizuoti adresai, 58 vienareikšmiai atitikmenys iš 92 LIVE objektų, 6 adresai reikalauja peržiūros. 186 užpildyti kodų ir 57 vandens/pastabų langeliai. Esamų individualių kodų DC nuskaitymas nepateikia; tikras sutapimų patikrinimas atliekamas administratoriaus importo peržiūroje. Šaltinio duomenys neįrašyti į repozitoriją. 6 nauji tiksliniai JS testai PASS; atominio SQL penki sintetiniai SQLite scenarijai PASS (pirminė IN alias klaida ištaisyta). Administratoriaus SQL guard atitinka esamą SA rolės modelį. Pilnas BUILD ir naršyklės importo validacija dar reikalingi.
- Teritorijos prieiga: atskiras esamas teritorijos kodas turi prioritetą; kitu atveju tik 1 laiptinės kodas, be dublikatų kombinuotuose darbuose. Tik teritorijos objektuose aiškiai nurodytas pirmos laiptinės kodas gali papildyti tuščią teritorijos lauką, nekeičiant laiptinių skaičiaus. Darbuotojo scope neperduoda kitų laiptinių kodų teritorijos darbui. TEST dar reikalingas.
- QUICK ADDRESS VIEW: akytė iškart po Sukurti darbą, 40×40 dydžio kaip lokacija ir pieštukas. Saugus admin-only peržiūros langas iš jau užkrautų duomenų, kodai paslėpti iki atskiro atidengimo, jokių įvedimo, redagavimo, trynimo ar mutacijų veiksmų. Objekto informacija, grafikai, darbuotojai, GPS, darbų ir nuotraukų skaičiai. Mobiliajame ekrane kairioji mygtukų grupė išlaikoma kartu. Nuotraukų failai neįkeliami į popupą. Fokusas grąžinamas akytei, ilgi atidengti kodai neperpildo ekrano. Pakartotinė originalaus XLSX OOXML patikra: 7 skirtukai, 195 adreso eilutės, 64 unikalūs adresai, 61 adresas su kodais, 186 kodų langeliai, 57 vandens/pastabų langeliai ir 3 nenustatyti laiptinės numeriai. 8 vietiniai SQLite sintetiniai scenarijai PASS, įskaitant mišrų laiptinių ir teritorijų papildymą bei archyvuoto objekto atmetimą. Tikras importas ir provider BUILD dar neįvykdyti.
- LIVE bazė V4.5.65 / d9845b163dd6ac892c930ff743112fa1078d28ad / 21d5cbc5-68e5-4713-ae94-79199c0485ef. 0 migracijų, LIVE duomenys nekeičiami. Importo analizė ir saugus planas atskirai, be kodų repozitorijoje.

## V4.5.65 – SMART TABELIS & HISTORY OPTIMIZATION – TEST kandidatas (2026-12-09)

- Pareigų filtrai aktyviems darbuotojams bei tuštiems priskyrimams; jau apskaityti ar realiai suplanuoti darbai nepaslepiami. Kombinuota pareiga valytojas_kiemsargis.
- Trūkstamų planinių ir faktinių kiekių diagnostika iš esamų tabelio įrašų; esamas patvirtinimo endpoint; prognozės informacija atskirai.
- Matoma einamoji istorija nuo 2026-12-09 18:03:38 UTC, tik reikšmingi įvykiai; individualus visų mėnesių matomos istorijos išvalymas per esamą audito lentelę. Patvirtintos ataskaitos ir apskaitos įrodymai nepakeisti. Fizinis istorijos trynimas nevykdomas.
- Į patvirtintų ataskaitų source/digest neįtraukiami nauji pateikimo metaduomenys. Naujuose rutininiuose kūrimo/redagavimo įvykiuose nebedubliuojami tabelio audito metaduomenys; minimalus darbo kortelės ir grafiko saugos įrodymas lieka. Pareigų neatitikimai su faktiniais darbais rodomi diagnostikoje.
- Subtilus pilkas dienos stulpelio hover, mėlyna šiandienos žyma išlaikyta. 0 migracijų, naujų paslaugų ir LIVE pakeitimų. Rollback V4.5.64 / 721a16d9ede2da4bed4ef774bccd7691ff79986b / e4ec619d-d2ff-413d-b8a2-301571576a04. 16 tikslinių JS patikrų ir 9 SQLite teiginių PASS; prieš galutinį kandidatą pridėtas atskiras savaitės hover testas. Kanoninis tabelio source/CAS SQL, išskyrus atskirą pareigų metaduomenų stulpelį, identiškas V4.5.64. Pilnas BUILD ir praktinė validacija dar reikalingi.

## V4.5.64 – SMART WORK MANAGEMENT & PROFESSIONAL UX – TEST kandidatas (2026-12-09)

- TEST šakoje: individualūs darbo laiptinių numeriai, validacija pagal adresą, pasirinktas tabelio plano kiekis, saugus priskirto darbo laiptinių informacijos nuskaitymas. Durų kodai imami iš aktualaus adreso; jų nekopijuojame į tabelio faktus ar naujus audito laukus.
- Bendras modalų fonas, desktop slinkimo užraktas, inventoriaus formos perkėlimas į bendrą dialogą, darbų archyvavimo optimistinė peržiūra ir ankstyvas patvirtinimo dialogo uždarymas. Visų modalų ir navigacijos praktinė validacija dar neatlikta.
- Tabelio šiandienos stulpelis (Vilnius), suskleidžiamos sumos (eksportai išlaikyti). Archyvuotų darbų pakeitimai renkami atskirai nuo aktyvių sumų; history-only kortelės; archyvuotų darbuotojų istorija pagal nutylėjimą nerodoma. Naujų patvirtinimų reportVersion 3; senos 1–2 versijos lieka atskiros.
- Esami job JSON ir activity log; jokių automatinių negrįžtamų trynimų. Naujų migracijų, Connections, DNS ar mokamų paslaugų nekurta.
- Individualaus dalinio atlikimo apskaita, įskaitant mišrų laiptinių ir teritorijos valymą, ir grafiko konkrečių laiptinių kodas parengti. 0021 papildomo neprivalomo D1 lauko kandidatas neįvykdytas; schema patikrinta abiejose aplinkose. Senų grafikų elgsena išlaikoma; apskaitos darbų istorijos fizinis šalinimas apsaugotas. Likę: pilnas build, TEST diegimas, atskiras migracijos patvirtinimas ir praktinė regresijų validacija. TEST/LIVE nediegta. LIVE rollback bazė V4.5.63 / 0e6b21b0fc1767398ac9e64e0bacfda3894adcfa / 1b0c2cfc-71ec-4d61-a775-7c903b999568.
- TEST 90e58cdd: BUILD sustojo ties istorinio neatlikto darbo regresija (0 vietoje 4). Pataisyta: vėliau pašalinto darbo ankstesnis neatlikimas lieka apskaitoje; tos pačios dienos neįvykusio darbo pašalinimas išima aktyvų planą, bet palieka auditą. Esamas regresinis testas nekeistas; pridėta papildoma patikra. Pilnas BUILD dar nepatvirtintas.

- 0021 saugus kelias: DC additive preflight patvirtino, kad lauko trūksta abiejose atskirtose aplinkose. Deklaratyvus vieno nullable TEXT stulpelio manifestas `db/migrations/0021_schedule_staircases.json`; senas SQL tik tyrimo istorija, nevykdyti. Aplikacija tikrina realią stulpelio struktūrą ir 0019 bazę (ne fiktyvų 0021 markerį), laiptinių numeriai validuojami serveryje. Jokios schemos operacijos neatliktos. Po sėkmingo to paties SHA Preview būtinas tikslus DC TEST migracijos PLAN, backup ir savininko patvirtinimas. LIVE nepaliesta.


## V4.5.63 – SMART TABELIS PROFESSIONAL UX & SUBSTITUTION MANAGER – TEST kandidatas (2026-12-09)

- Vienkartinis perleidimas esamam arba laikinam darbuotojui; laikino profilio sukūrimas ir darbo priskyrimas vienoje esamoje D1 audit/write transakcijoje. Nėra prisijungimo teisių, naujų nuolatinių grafikų ar adresų priskyrimų. Dublikatų vardų/kontaktų patikra; esamas profilis pasirenkamas aiškiai. Kontaktai tik administratoriui. GPS reikalavimai nepakeisti.
- Dvipusiai pavadavimo žymėjimai, atskiri plano ir fakto rezultatai, neperskaičiuojamos ankstesnės patvirtintos ataskaitos (reportVersion 1), naujos versijos 2. Nesusietų darbų sąrašas ir pagrįstas, revizijomis bei tenant apribotas taisymas; faktinių kiekių ar datų nekeičiame. Istorija saugoma esamame job JSON ir activity log. Nežinomų kiekių neimituojame.
- Tabelio GET atidarius, pakeitus mėnesį/versiją, pagal kanonines kolekcijų revizijas ar rankiniu būdu; pašalinti focus/visibility tabelio listeneriai. Bendras grafikų 30 s mechanizmas nekeistas. Paskutinio sėkmingo skaitymo laikas, kompaktiški pranešimai, vertical scroll chaining, fiksuotas adresų stulpelis ir antraštė. Dienos/savaičių/mėnesio plano, fakto ir neatliktų kiekių suvestinės ekrane ir visuose 4 eksportuose. Naujų migracijų, Connections, Worker, DNS ar mokamų paslaugų nėra. Rollback V4.5.62 6914ebe7-f01b-41c8-bac7-c61432974580 / 8355459f67304c5f51a96705b8691c6174aef704. Po naujų rašymų rollback reikalauja apskaitos įrašų ir laikinų profilių metaduomenų apsaugos peržiūros. STOP BEFORE LIVE.

## V4.5.62 – SMART TABELIS paprastas nuskaitymas – TEST kandidatas

- V4.5.61 LIVE naudotojo ekrane TABELIS_READ_UNCONFIRMED; autorizacija pasiekta, tikslus D1 atmetimo pranešimas nepasiekiamas. Pakeista tik tabelio nuskaitymo dalis, ne darbai, grafikai ar dizainas.
- Paprasti atskiri SELECT, vieno organizacijos ID apribojimas ir aktyvios administratoriaus sesijos patikra kiekvienoje užklausoje, papildoma prieigos patikra prieš ir po skaitymo. Minimalūs darbuotojų/adresų apskaitos laukai įtraukiant archyvą. GET nebenaudoja db.batch ar kompleksinės CTE/UNION. Kiekvienas skaitymo etapas turi atskirą saugų klaidos kodą.
- Skaitymai nėra vienos transakcijos momentinė kopija; patvirtinant mėnesį išlieka atominis viso šaltinio ir ankstesnės versijos palyginimas. Patvirtintos ankstesnės suvestinės nekeistos. Nesusiję darbuotojų/adresų metaduomenų pakeitimai gali pakeisti einamosios ataskaitos digest. Be migracijų, naujų paslaugų ir duomenų rašymų. Rollback V4.5.61 0727b0d4-f686-4e24-acaa-865cd874e829.

## V4.5.61 – SMART TABELIS nuskaitymo pataisa – TEST kandidatas

- V4.5.60 LIVE naudotojas pranešė apie nesėkmingą tabelio GET ir užstrigusią krovimo būseną. LIVE schema bei darbų suvestinė patikrintos read-only: 423 laukiančių valymų gruodį; tikslus seno GET atsakymo kodas nežinomas.
- Vienas autorizuotas D1 šaltinis grąžina atskiras deterministiškai rikiuotas eilutes, ne vieną didelį JSON lauką. CAS uždarant mėnesį išlaikytas; pašalinta dubliuojama patvirtintos versijos užklausa. Skaitymo, šaltinio, ataskaitos ir įrašymo klaidos atskirtos be jautrių duomenų.
- Momentinė, aiškiai nepilna peržiūra tik iš jau autorizuotų CoreData, eksportas/patvirtinimas/kiekių korekcija blokuojami iki patvirtinimo; prieigos klaidos paslepia peržiūrą. Atnaujinimo animacija, 20 s užklausos riba, klaidos ir pakartotinis bandymas vietoje amžino krovimo. Be migracijų ir LIVE pakeitimų. Rollback V4.5.60 c937f51d-57e4-404d-a814-cac1baed7024.

## V4.5.60 – 2026-12-09 – SMART TABELIS V1.0 / TEST kandidatas

- Adresai → Tabelis; pilno pločio mėnesio tinklelis, fiksuotos datos ir adresai, laiptinės/teritorijos, darbuotojų ir adresų filtrai, dienos/savaitės/mėnesio faktai. Kalendoriaus žalia/rožinė būsenų paletė. Pavadavimai, faktinės datos ir vėlavimai pagal pirminę dieną; neatlikimas nepadidina faktų. Būsimi nepagaminti grafiko įrašai aiškiai pažymėti kaip prognozė.
- Darbo JSON fiksuoja planuotą kiekį ir atlikimo faktą; senas nežinomas kiekis nėra automatiškai atstatomas pagal dabartinį adresą. Įgaliotas administratorius gali patvirtinti tik nežinomą kiekį, išsaugant auditą. Istoriniai darbai apsaugoti nuo fizinio trynimo, archyvuoti darbuotojai/adresai įtraukiami iš istorinių ryšių. Senų jau pašalintų duomenų neatkuriame spėjimu.
- Excel (tikras XLSX ZIP), PDF A4 landscape, CSV, spausdinimas vietoje, be papildomų paslaugų. Mėnesio patvirtinimas: append-only sa_activity_log action=tabelis.confirm, patvirtintos versijos peržiūrimos atskirai; jokio automatinio ankstesnės versijos perrašymo. Apskaitos įrašai nepriklauso techninių logų valymui. Vienas patvirtinimas visoms paslaugoms ir darbuotojams; tik užbaigtam mėnesiui be nežinomų kiekių/priskyrimų. Vėlesnis pasikeitimas rodomas, nauja versija tik po patvirtinimo. Jokių darbo valandų ar atlyginimo išvedimų. Admin-only iki atskiro teisių etapo. D1 atsakymas ribojamas iki 850 KB ir 5000 darbų; negrąžinamas dalinis tabelis. Be schemos migracijų.
- Adresų veiksmų mygtukai vienodo aukščio. Rollback: V4.5.59 d83fae45-d674-409b-a66e-d23010705282 / a28489e697e1fd50760f7deba7610e8d4e09e106. Prieš rollback į senesnį kodą būtina peržiūrėti naujų tabelio faktų, patvirtinimų ir šalinimo apsaugų būklę; senesnis kodas naujų laukų nesupranta. Nekartoti masinio duomenų valymo. STOP BEFORE LIVE.

## V4.5.59 – 2026-12-09 – TEST kandidatas

- Optimistic UI: momentinės kortelės/skaitikliai; atskirų darbų eilė, D1 readback po kiekvieno rašymo, bendras perskaitymas tik nepatvirtinus; jokio automatinio write retry. Grąžinimo ikona atšaukia paskutinę tinkamą žymą, istorija lieka. Jau perkeltą rytojaus darbą leidžiama užbaigti šiandien, perplanuoti arba atšaukti, tikras veiksmų laikas nefalsifikuojamas. GPS ir leidimai lieka.
- Kuro eilutės pieštukas ir šiukšliadėžė; CAS pagal ankstesnius laukus, esama automobilio autorizacija ir soft-delete, be R2 trynimo. Ridos data iš odometerUpdatedAt alyvos kortelėje, senų nežinomų datų nekuriame.
- ZERO MIGRATIONS, STOP BEFORE LIVE. Rollback V4.5.58: d20f062b-67c8-4d87-9629-29816aa518d8 / a25488b228f313c0812a74fa2887e027eb94bf8a. Senesnė UI nesupranta undoMissed istorijos, prieš rollback būtina įvertinti jau atliktus grąžinimus. Kuro pataisos duomenų automatiškai neatkuria.

## V4.5.58 – 2026-12-09 – TEST kandidatas

- Tikslus adreso ID rankinio planavimo formoje. Ketvirtas oranžinis vėluojančių darbų filtras, kalendoriaus legenda, dienų žymėjimas ir kortelės. Atšaukiant archyvuojamas tik konkretus darbas, istorija ir grafikas lieka. Priskirto vadybininko atšaukimas tik su darbų ir kalendoriaus edit teisėmis. Be migracijų.
- Rollback V4.5.57: 2ed5796f-646f-4234-b81d-25f8cbd232bf / d8ace373272f5b9c9a70cb2e2fb254320ea01c3e. Senesnė UI atšauktus darbus rodys kaip archyvuotus. STOP BEFORE LIVE.

## V4.5.57 – 2026-12-09 – TEST kandidatas

- Patvirtintas kalendoriaus UX: suskleistas darbuotojo grafikas su A4; savaitės suvestinė be savaitės plano dublikato; keturios ikonos, švelnios būsenų spalvos.
- Vienas darbo įrašas: neatlikta žymima šiandien (Europe/Vilnius), matoma tos dienos istorijoje, kitos dienos laukiančių sąraše. Perleidimas keičia tik konkretų priskyrimą, ne taisyklę; struktūrinė istorija saugo vykdytojus ir veiksmą atlikusią paskyrą. Esama GPS apsauga lieka. Tabelis, prieigos ir bendras PUSH įgyvendinimas atidėti.
- ZERO MIGRATIONS. STOP BEFORE LIVE. Rollback V4.5.56: 175ad7ed-ee3d-4517-a150-182675bcbdc9 / 6af36c51d1e71bd07accd21a558bf6e3b1bd1790. Senesnė UI neskaito naujų struktūrinių istorijos žymų, tačiau duomenys išlieka istorijoje.

## V4.5.56 – 2026-12-09 – TEST kandidatas – Smart skelbimų valdymas

- Visi / aktyvūs / neaktyvūs: trys filtrai ir skaitikliai. Tuščia senoji šiukšliadėžė paslėpta; likę įrašai atkuriami arba šalinami kaip anksčiau. Pašalintas D1 informacinis tekstas.
- Skelbimo deaktyvavimas atominiu D1 batch sustabdo tik jo individualiai įjungtus priminimus, nepakeičia gavėjų ar istorijos; aktyvavimas grąžina tik ankstesnius įjungimus, praėję terminai perskaičiuojami nuo aktyvavimo. Inactive reminder writes denied, history clear remains explicit. Pradėtas PUSH pristatymas gali būti nebeatšaukiamas.
- ZERO MIGRATIONS, esami Workers ir Connections nekeičiami. Rollback V4.5.55: ee1811f7-0ee1-486b-84ff-49ad4e126b84 / cd77e9a41317487b636e9b5a5e01227121cdd7c4. Po deaktyvavimo rollback reikia suderinti būsenas: senesnė UI nežino inactive žymos ir gali vėl įjungti priminimus; be duomenų peržiūros automatiškai neatkurti.
- Patvirtinta bendroji pranešimų politika: docs/SA-NOTIFICATION-RECIPIENT-POLICY-V1.md (kitas atskiras etapas, ne teiginys apie įdiegtas funkcijas). STOP BEFORE LIVE.

## V4.5.55 – 2026-12-09 – TEST kandidatas – Smart Accordion UX V2.0

- Darbo skelbimų nuorodų forma ir pranešimų telefone blokas suskleisti pagal nutylėjimą; atskiri išskleidimai, vienodas V4.5.54 stilius, tikra prenumeratos būsena antraštėje (ne pristatymo garantija).
- Formos, PUSH prenumeratos, bandymo, atkūrimo ir diagnostikos veiksmai išsaugoti; turinys lieka įkeltas suskleidus. Kiti PUSH komponento naudojimo atvejai nekeisti. ZERO MIGRATIONS.
- STOP BEFORE LIVE. Rollback V4.5.54: 835b1ffe-5720-42d8-a515-b21fe3e33f99 / a9f8990e28486a3b5a6953b91c0702600870c954.

## V4.5.54 – 2026-12-09 – TEST kandidatas – Smart Accordion UX

- Tik skelbimų sąsaja: suskleistos kortelės, vienas atidarytas skelbimas, artimiausio aktyvaus priminimo rikiavimas, būsenos spalvos, esami vidiniai nustatymų ir istorijos blokai.
- Visi veiksmai ir formų būsena išlieka; PUSH nuoroda išskleidžia tikslinę kortelę. Backend, scheduler, saugyklos ir autorizacija nekeisti. ZERO MIGRATIONS.
- STOP BEFORE LIVE. Rollback V4.5.53: 4869a394-2df5-4bf2-aedd-7f50ef043fb6 / c52d00593bf89c1994f59d34e23cc78a0c20943c.

## V4.5.53 – TEST kandidatas – įmonės matomumas

- Darbo moduliai: įmonės mastas pagal dabartinius view/edit leidimus; sesija ir organizacija tikrinamos SQL.
- Nuotraukos: nepriklausoma peržiūros teisė, be įkėlėjo filtro; įkėlimas, GPS, užbaigimas ir purge apsaugos nepakeistos.
- Pilnas personalo ir kitų modulių valdymo delegavimas dar nebaigtas. ZERO MIGRATIONS. STOP BEFORE LIVE.

## V4.5.52 – 2026-12-09 – TEST kandidatas

- D1 HEALTH: palaikoma pilna 0014 + 0019 schema, nežinomos žymos ir nepilna schema atmetamos. Tik skaitymo patikra, ZERO MIGRATIONS.
- Kvietimo ir slaptažodžio atkūrimo 503 diagnostika atskirta nuo negaliojančios nuorodos; token, origin, KDF ir sesijų apsaugos nepakeistos. Regresiniai testai abiem srautams.
- STOP BEFORE LIVE. Rollback: V4.5.51 58651b6d-8b55-4898-a726-a3b3f111686a / 40add1383159849d7288786a5f96f6bc565c6495.

## V4.5.51 – 2026-12-09 – TEST kandidatas

- Bendri dialogų dydžio, tarpų, teksto ir slinkimo pataisymai; personalo importo/redagavimo veiksmai atskirti nuo slenkamo turinio.
- Vairuotojo pažymėjimas administratoriui: kategorijos, galiojimo data, rankinė patikra, neprivalomos dvi nuotraukos. Atskiras privatus R2 raktas, jokių viešų URL, atskira autorizacija, sąlyginiai įrašymai, vientisumo patikra ir pašalinimo tvora su personalo purge.
- Automobilio priskyrimo istorija esamame details_json, serverio revizijos kontrolė, tik aktyvus tos organizacijos asmuo; esamas laisvo teksto atsakingas asmuo išlaikomas. Jokių migracijų. Istorija ribota iki 100 įrašų, neperrašoma automatiškai. Dokumentų nuotraukos į automobilį nekopijuojamos. Istorijoje tik personalo ID, ne dokumento duomenys.
- Automatinis PUSH ir atskiras delegavimas dar neįjungti. Rollback į V4.5.50 po tikrų dokumentų įkėlimo negali užtikrinti naujų dokumentų purge ar naujos istorijos išsaugojimo redaguojant automobilį; prieš rollback būtina dokumentų ir istorijos patikra. STOP BEFORE LIVE. V4.5.50: 233c4ef6-36b3-4ed9-9ac1-aeb789fc07db / a05865aa7fd8186df5d2ed7095a9f8c9765521b5.

## V4.5.50 – 2026-12-09 – TEST kandidatas

- Kompaktiškas meniu, atskiri skelbimų, paskyrų valdymo, GPT Control Center ir personalo archyvo puslapiai, senos PUSH nuorodos ir visi esami veiksmai išsaugoti. Administravimo maršrutai tik administratoriui.
- Mano paskyra visiems, asmeniniai nustatymai ir versijos tikrinimas; savarankiško slaptažodžio keitimo kandidatas su dabartinio slaptažodžio patikra, atominės sesijos rotacija ir kitų sesijų atšaukimu. Aplinkos administratoriaus slaptažodis nekeičiamas; esamas atkūrimas išlaikytas.
- Direktorė: esama manager techninė rolė ir personalo pareigų pavadinimas; trys naujų paskyrų leidimų šablonai tik palaikomiems moduliams, individualus koregavimas. Esami išsaugoti manager/worker šablonai ir paskyros lieka, direktorės šablonas numatytas kode. Skelbimų, ataskaitų ir bendro inventoriaus delegavimas dar nepalaikomas esamu staff adapteriu; neplečiama automatiškai.
- Darbuotojo darbo užbaigimui esamoje sistemoje reikia nuotraukų redagavimo teisės. Duomenų izoliacija nepakeista.
- ZERO MIGRATIONS, STOP BEFORE LIVE. Rollback: V4.5.49 a8a261ae-7709-43d6-8970-ed5322c9b4f4 / f761fd986470af5fcd742c8509e333d8238b9e1d.

## V4.5.49 – 2026-12-09 – TEST kandidatas

- Aktyvių administratorių privataus automobilio valdymas be papildomo leidimo; kitų savininkų privatūs įrašai neprieinami. Paskyrų leidimai ir kritinių veiksmų patvirtinimai išsaugoti.
- Private Mode kortelės viršuje dešinėje; naujas administratoriaus automobilis pagal nutylėjimą bendras.
- Kalendoriaus patikros mygtukas nepriklauso nuo foninio papildymo; standartinė forma su rankiniu adreso, tipo ir darbuotojo pasirinkimu. Pasirinkta kalendoriaus diena išlieka.
- GPT Control Center trys pasirenkami lygiai. Naujas pilnas valdymas naudoja esamą critical reikšmę. Seni write leidimai neplečiami be aiškaus pasirinkimo ir patvirtinimo.
- Be migracijų, duomenų rašymo ar infrastruktūros konfigūracijos pakeitimų. V4.5.48 rollback: 8b8e0c34-6a74-4335-adab-c8d183242dfa / f778a9e4ab1e005ef781c42af5931ff8bf457848. STOP BEFORE LIVE.

## V4.5.48 – 2026-12-09 – TEST kandidatas

- Patikros mygtukas kalendoriaus dienos darbų kortelėse; naujas darbas tik patvirtinus formą.
- Privatūs automobiliai: paskyros leidimas, savininko jungiklis, atskirtos lentelės ir prieigos kontrolė, savininko priminimai. 0020 schema tik papildanti; be automatinių leidimų ar esamų automobilių perkėlimo. Senesnė versija nemato izoliuotų įrašų (įskaitant savininko paskelbtus automobilius), todėl po kodo atkūrimo jie laikinai nepasiekiami iki suderinamos versijos.
- PUSH nuorodos nukreipiamos į atitinkamą esamos PWA langą, saugant redaguojamus įrašus.
- LIVE bazė / rollback: V4.5.47, 6087ab8e-7388-4ff2-99c5-282aff3ee4fd, 25fed156c22db484335bac39073afcfc1b651a94.
- TEST migracijos PLAN atmestas `d1_test_database_not_authorized`; DB ir LIVE nepakeisti. Reikalinga autorizuota 0020 TEST migracija ir integracinė validacija.

## V4.5.47 · 2026-12-09 · TEST kandidatas, STOP BEFORE LIVE

- Patvirtintas kalendoriaus UI: Kompaktiškas dienos, savaitės ir mėnesio pasirinkimas, navigacija ir faktinės suvestinės. Žalios, melsvos, violetinės ir neutralios darbų tipų žymos. Savaitės planas pagal dienas, mėnesio spalviniai indikatoriai ir pasirinktos dienos darbai po kalendoriumi. Darbai grupuojami pagal tipus; rodomas tik faktiškai priskirtas pradžios laikas. Išlaikytas darbuotojų filtras, spausdinimas, darbo kortelės ir ankstesnių neatliktų darbų rodymas šiandien. Darbai, grafikai, adresai ir kodai nekeičiami.
- Laisvų valandų ir perkrovos rodikliai neskaičiuojami be realios darbo trukmės; vietoj jų faktiniai atliktų ir vėluojančių darbų rodikliai.
- Ankstesnė LIVE V4.5.46 rollback: 1a99b78d-ebea-4eb0-8f77-8beb42ccb88d / 7d7a53efa536d0a39bf205e73d23ff1ea91c643a. Be migracijų, duomenų ar infrastruktūros konfigūracijos pakeitimų.

## V4.5.46 · 2026-12-08 · TEST kandidatas, STOP BEFORE LIVE

- Trys patvirtinti UI pakeitimai: Laiptinių valymas žalias, teritorijos melsvas, mišrus tipas violetinis. Vienodas žymų stilius darbų, adresų, kalendoriaus ir personalo grafikų peržiūrose. Darbo valdymas vienoje kortelėje be priklijuotos apatinės juostos. Išsaugoti, Redaguoti, Pašalinti, Užbaigti ir Atšaukti; išlaikytos išsaugojimo, GPS ir archyvavimo apsaugos. Adreso kortelėje nerodomas darbų istorijos sąrašas ir sena vieno darbo forma. Esamas darbo kūrimas perkeltas į antraštę. Darbų istorija ir visi įrašai išsaugomi.
- Jokio duomenų importo, kodų keitimo, migracijų, serverio ar infrastruktūros pakeitimų. Ankstesnė LIVE V4.5.45 rollback: e4819879-6489-429a-99e9-cf018c6e3f56 / d087fdfe4b8ea0e0275785a8d78166353fa05857.

## V4.5.45 · 2026-12-08 · TEST kandidatas, STOP BEFORE LIVE

- Tik adresų sąrašo rikiavimo ir filtravimo UI, nenaudojamos naujos API ar duomenų bazės užklausos. Duomenų importas, kodų keitimas, priskyrimai, migracijos ir infrastruktūra neįtraukti.
- V4.5.44 rollback: 1aa37bc6-f7bf-4db9-8ddb-3996b9d58fd4 / 46e40b46ca2d0cc54900785d0c8a9b4dbcaf774f. Mobilų veikimą patikrinti TEST ir įrenginyje.

## V4.5.44 · 2026-12-08 · TEST kandidatas, STOP BEFORE LIVE

- V4.5.43 Production rollback: 9ca47498-7df8-4020-8187-08ca0382b008 / 35cd56f485b0feec9ec942c92fa5055f1c481620 (688 PASS). PWA ir DC versijos skirtingos.
- Adresų, darbų, darbuotojų ir grafikų formų uždarymas nepriklauso nuo nesusijusio automatinio papildymo. Išsaugojimo saugikliai ir pradinė redaguojamo įrašo revizija išlieka.
- Automatinis grafikų papildymas paleidžiamas ramybės metu, sustoja tarp patvirtintų užklausų, pratęsia patvirtintą progresą ir be naujų darbų nekartoja visos duomenų peržiūros.
- Programėlės versijos patikrinimas Nustatymuose ir pranešimas apie naują leidimą. Neišsaugoti duomenys, įrašymai, nuotraukos bei atidaryti dialogai saugomi.
- Serverio grafikų taisyklės ir duomenys nekeičiami. Užbaigus aktyvią užklausą, saugus įrašymo blokas gali trumpai išlikti; X ir Atšaukti nepriklauso nuo foninio papildymo. Jokios migracijos, importo, naujų paslaugų ar Connections pakeitimų. Mobiliojo įrenginio praktinė patikra dar būtina.

## V4.5.43 · 2026-12-08 · TEST kandidatas, STOP BEFORE LIVE

- Darbuotojo kortelė remiasi esamais grafikais, objektų priskyrimais ir realiomis grafikų kalendoriaus datomis. Būsimos datos tik iš esamo grafiko, nėra savarankiško duomenų importo ar naujų darbo taisyklių. Valdymo veiksmai vykdomi tik administratoriui patvirtinus formą.
- Savaitės filtras, darbo dienų spalvos, kompaktiškos redagavimo, perkėlimo, pašalinimo ikonėlės, naujo grafiko pridėjimas. Nuolatinio grafiko keitimas nuo rytojaus, saugomos senos taisyklės ir darbai; atskiras konkrečios datos veiksmas. Apsauga nuo persidengimų ir istorijos pakeitimo; sudėtingus atvejus blokuoja, o ne spėja.
- Prieigos informacija redaguojama esamoje administratoriaus formoje; kodų masinis importas nevykdomas. Jokios schemos, konfigūracijos, OAuth, LIVE duomenų ar infrastruktūros mutacijos.
- Ankstesnis DC V1.1.1 importas: 92 aktyvūs adresai, 120 laiptinių, 94 priskyrimai, 102 grafikai, 461 darbas patvirtinti po importo; šie skaičiai yra importo momentinė suvestinė, ne nekintantis dabartinis darbo skaičius. 23 neatitikimai lieka peržiūrai. LIVE rollback bazė c84935dd7bebf3b56c23e05fc5baf080120c10e3 / 3caa38cd-9bea-4579-b749-6063d4dfdfca. TEST 186f9680-f28c-4437-9960-3442c3cc5dc1: pirmas etapas 152 PASS / 2 FAIL. Esami testai admin-env.test.mjs:309 ir :341 atmetė teisėtus naujus grafikus (409 vietoje 201). Atstatyta nepakeista V4.5.42 create/fill logika, išlaikyta tikslių dublikatų ir occurrence apsauga; papildoma persidengimų apsauga taikoma tik esamo grafiko pakeitimui. Pakartotinis TEST dar nepatvirtintas.

## V4.5.42 · 2026-12-08 · LIVE kodas ir schema; duomenų importas nebaigtas

- LIVE c84935dd7bebf3b56c23e05fc5baf080120c10e3, deployment 3caa38cd-9bea-4579-b749-6063d4dfdfca, 677 PASS. 0019 TEST ir LIVE patikrinta, 17/17 operacijų, 56 lentelės, 146 objektai; backup SHA-256 patikrintas, atkūrimas netestuotas. Versijos etiketei ir pranešimui trūko V4.5.42 įrašo. Šis atskiras kodo pataisymas sinchronizuoja RELEASE_NOTICE ir Change Log, prideda tikslinį regresijos testą. Jokių DB, R2, konfigūracijos ar realių duomenų pakeitimų; masinis LIVE importas lieka išjungtas.

### Ankstesni kūrimo checkpointai

- Supaprastinta tik izoliuoto TEST importo aktyvacija: jau susietas SA_TEST_R2, esamos administratoriaus ir origin apsaugos bei tikslaus plano patvirtinimas. Papildomas env nustatymas nereikalingas; aiškus false vis dar išjungia. LIVE išlieka atskirai aktyvuojamas, be nuotraukų saugyklos fallback. Realūs duomenys TEST neimportuojami. Tikslus 0019 SQL blob da45f6ec3ef1e10f30df973589256818a0e2c00d ir 0005 blob patikrinti Node 22 SQLite, 17 operacijų sandoris su prieš/po schema guard, dviejų tenant duomenys ir FK išsaugoti; replay, papildoma priklausomybė, pasenusi schema ir dingusi eilutė atmetami. Jokių aplinkos nustatymų ar D1 pakeitimų.

- Patikrintas sustiprintas 0019 kandidatas tikroje Node 22 SQLite aplinkoje (0005 blob 3ff6c55523956e23f75207894ee8beacd6a96499, 0019 blob da45f6ec3ef1e10f30df973589256818a0e2c00d sutampa). 5/5 PASS: dviejų tenant senų eilučių išsaugojimas, nauji periodai ir FK, netikėtas indeksas, papildoma priklausoma lentelė, nepilna kopija ir pakartotinis vykdymas. 14/14 PWA schedule-write-sql testų kūnai praėjo V8, DC cadence compatibility 3/3 V8. Ne provider D1 migracija ir ne pilnas build. Visos realios mutacijos liko išjungtos; po naujo periodiškumo duomenų įrašymo senos PWA versijos rollback neleidžiamas be duomenų suderinimo. TEST šakos faktinis origin yra feat/sa-v4-photo-ui, reikalingas tikslaus galutinio SHA pervedimas prieš TEST planą. Jokio naujo TEST/LIVE diegimo ir jokio infrastruktūros pakeitimo.

- Grafikų 0019 kandidatas sustiprintas: atominis naujo periodiškumo žymos patikrinimas tiek kuriant, tiek papildant; migracijos sandoryje prieš senų lentelių pašalinimą tikrinama abipusė visų eilučių lygybė, skaitikliai, FK, išorinės priklausomybės ir netikėti indeksai/trigeriai. Jokia migracija nevykdyta. Atskiroje DC šakoje `feat/sa-v4542-cadence-compat` komitas a9fee3ffa0ff9b3c72c11a9cae3461f8320668c9 suderina esamą DC grafikų kontraktą, 3/3 tikslinės V8 patikros praėjo. DC ir PWA diegimų nėra. Reikalingas 0019 palaikantis tikslus infrastruktūros kelias; importo backup binding/aktyvacija taip pat dar nepatvirtinti. Jokio naujo valdiklio ar saugyklos diegimo.

- Validacijos checkpoint: 37/37 tikslinių testų kūnai praėjo V8 su lokaliu assertion shim; atskirai Node 22 SQLite in-memory patikrintas tikslus (Git blob SHA sutampa) 0019/0005 SQL ir bulk-import-sql kontraktas. Importo transakcija: trūkstama kopija, rollback, sena revizija, neaktyvus darbuotojas, pasikeitęs JSON preimage, netinkamas aktorius, sėkmė, tenant izoliacija, audit ID/digest replay PASS. 0019: ankstesnių dviejų tenant grafikų ir occurrences duomenys identiški, biweekly/monthly, FK ir versijos žyma PASS. Tai ne D1 provider migracija. Sintetinis importo benchmark: 92 nauji/1000 esamų adresų, 5 alternuojantys mėginiai, 593→17 ms medianos, planai identiški; ne reali LIVE trukmė. D1 provider readback: taisyklių ir occurrences TEST/LIVE stulpelių, indeksų, FK struktūros sutampa, atskiri DB ID. Cloudflare TEST/LIVE R2 ir D1 atskiri, Free env headroom OK (provider tier nepatvirtintas). Esamas universalus release_stage nepalaiko 0019, importo įrašymas išjungtas abiejose aplinkose (nėra SA_IMPORT_EXECUTE_ENABLED, LIVE nėra SA_IMPORT_BACKUPS binding). Prieš bendrą TEST būtinas tikslaus 0019 ir esamos privačios backup saugyklos saugus planas, arba aiškus atidėjimas; negalima imituoti schema versijos ar teigti, jog funkcijos aktyvios. Jokio TEST/LIVE diegimo, infrastruktūros pakeitimo ar realaus importo. Esama V4.5.41 Production sėkminga.

- FAST STREAM tęsinys: importo planas vieną kartą indeksuoja esamus adresus; netikėtas vykdymo HTTP atsakymas laikomas nepatvirtintu, sėkmė reikalauja tikslių plano skaitiklių. Atnaujintas pasenęs vietinės peržiūros regresijos testas pagal serverio planavimo ir aiškios vykdymo autorizacijos kontraktą. Schema, aplinkos nustatymai ir realūs duomenys nepakeisti. 0019 kandidatas išlieka izoliuotas; esama 0005 CHECK schema nepalaiko naujų periodų be suderinamos migracijos. TEST/LIVE dar neįvykdyti.

- Importo dialogas prijungtas prie serverio plano: aiškiai pasirenkama grafikų pradžios data, papildomi sustabdyti objektai, rodomi faktinio plano skaitikliai. Vykdymo mygtukas prieinamas tik serveriui patvirtinus aktyvaciją, su atskiru tikslaus plano patvirtinimu; neaiškaus vykdymo rezultato atveju dialogas blokuoja pakartojimą. TEST ir aktyvavimas dar neatlikti.

- Importo vykdymo serverio kandidatas: 15 min. tikslaus manifesto, organizacijos, administratoriaus ir snapshot digest, deterministiniai ID, tik serverio sukurta R2 atsarginė kopija su SHA-256 readback, originalių personalo JSON preimage kontrolė. Vykdymas išjungtas be aiškios aplinkos žymos ir izoliuotos backup saugyklos; Production nuotraukų saugykla nenaudojama. UI vykdymas, backup binding ir TEST dar neaktyvuoti.

- Prijungtas administratoriaus serverio importo planavimo (tik skaitymo) API, tikrinantis visą ribotą organizacijos personalo, adresų (įskaitant pašalintus) ir grafikų snapshot. Nepatvirtinti personalo šaltiniai bei susiję grafikai praleidžiami. API nepriima backup patvirtinimų ir nesuteikia vykdymo leidimo; testai dar nepaleisti.

- Importo sandorio apsauga papildyta išankstiniu aktyvių darbuotojų ir revizijų tikrinimu, manifesto digest pakartojimo blokavimu ir seno audito ID atmetimu. Priskyrimų konfliktai nebeignoruojami. Regresijos testas papildytas; vykdymo rezultatas dar nepatvirtintas. Autorizuotas importo endpoint ir 0019 migracija dar neaktyvuoti.

- STREAM RECOVERY V1.0: po nutrūkimo tikrinamas faktinis HEAD; ankstesni 16 komitų išliko. Pridėtas SQLite masinio importo sandorio regresijos testas (atšaukimas, revizijos, tenant izoliacija, pakartojimo blokavimas). Testas dar nepaleistas; joks naujas diegimas nepradėtas.

- Adresų pasirinkimo režime pridėtas kelių pažymėtų kortelių archyvavimas / šalinimas vienu UI patvirtinimu, naudojant esamus revizijos patikrinimus. Veiksmai nėra vienas atominis sandoris: pirmos nepatvirtintos operacijos metu sustojama, pateikiamas patvirtintų veiksmų skaičius.
- Pradėtas patvirtintas MASTER UPDATE. Pirminė realizacija: universalus įrenginio dalijimasis, el. pašto juodraštis su rankiniu atsisiųsto failo pridėjimu, adresų kortelės viduje integruotas žymėjimas ir pasirinkimo režimas.
- Adreso JSON papildytas individualiais aukštų, vandens, įrankių ir laiptinės pastabų laukais bei teritorijos plotu, atskiru įėjimo kodu, instrukcijomis ir įrankių vieta. Esami kodai ir senų klientų nepateikti laukai saugomi; staff projekcija neplatinama. DDL nereikia.
- Darbuotojo kortelėje parengtas nuolatinių savaitinių priskyrimų rodymas, unikalių objektų ir darbų skaitikliai, savaitės dienų filtras, objekto nuorodos bei atskira vienkartinių ir neaktyvių grafikų skiltis. Faktiniai darbai neperrašomi.
- Adresų skiltyje pridėta administratoriaus importo peržiūra: vietinis iki 2 MB JSON failas, skaitymo režimu papildomi atkuriami pašalinti adresai, rodomi skaitikliai ir konfliktai, failas nesiunčiamas serveriui. Tai nėra importo vykdymas.
- Parengtas tik skaitymui skirtas importo manifesto tikrinimo kontraktas: personalo revizijos, kodo unikalumas, adresų dublikatai, archyvo apsauga, laiptinių validacija, nuorodos ir grafiko išimtys. Juodraštis nėra vykdoma operacija; realus manifestas nelaikomas GitHub.
- Adreso pašalinimo kandidatas: jei tiesioginis fizinis trynimas blokuojamas, atominiu D1 veiksmu paslepiamas archyvuotas adresas ir jo darbai, sustabdomi grafikai, pašalinamos priskyrimų teisės, susietos patvirtintos nuotraukos perkeliamos į šiukšliadėžę. R2 objektai netrinami; FK įrašai išlieka. Senų R2 planų, nebaigtų įkėlimų, nuotraukų ryšių konfliktų ir nepatvirtintos būsenos apsaugos išlieka. Tai dar nėra pilnas fizinis duomenų išvalymas.
- Parengtas atskiras savaitinio, kas dvi savaites ir mėnesinio periodiškumo kalendorinis kontraktas su datos, savaitės, metų ribų ir mėnesio paskutinės dienos testais. Mėnesio 29–31 d. trumpesniame mėnesyje siūloma perkelti į jo paskutinę dieną; politika dar neaktyvuota.
- Atskirų R2 objektų planų kandidatas: pašalinto adreso aktyvūs planai rodomi šiukšliadėžėje (be R2 failų perrašymo); tik atskiras nuotraukos purge perveda metaduomenis į trash ir esamą purge procesą. Nepilni arba nepatvirtinti įkėlimai blokuojami. TEST dar nevykdytas.
- Parengtas serverio masinio importo planavimo ir atominio D1 sandorio kontraktas: tik tušti personalo laukai, nauji adresai, aiškūs savaitiniai grafikai, viso organizacijos snapshot revizijos, auditas ir skaitiklių patvirtinimas. Kontraktas dar neprijungtas prie autorizuoto vykdymo kelio, nes būtina nepriklausomai patvirtinta backup ir tikslaus manifesto autorizacija. Jokie tikri duomenys neįrašyti.
- Parengtas 0019 D1 migracijos kandidatas atskirame research kataloge: tik recurrence enum išplėtimas, išsaugant esamų grafikų ir occurrence ID, FK, indeksus. Serverio datų generatorius, klientų formos, adresų ir personalo grafikų rodymas pritaikyti biweekly/monthly, naujų tipų kūrimas blokuojamas be 0019 žymos. Migracija nevykdyta; būtina DC suderinamumo ir provider backup kontrolė.
- Konsoliduotas tikrų duomenų importas, periodiškumo integracija į saugyklą / generatorių ir testai dar nebaigti. D1 0005 recurrence CHECK leidžia tik once/weekly; būtina patikrinti DC suderinamumą. Tikri kodai, asmens duomenys ir importo failai į GitHub nerašomi. Esamas dc_release_stage nepalaiko ŠA LIVE duomenų masinio importo; prieš MASTER TEST būtina suderinti saugų dviejų etapų kelią. Jokio LIVE veiksmo ar diegimo.

## V4.5.41 · 2026-12-08 · LIVE

- Keturi praktiniai pakeitimai viename pakete. Savininkas patvirtino, kad alyvos Reset veikia esamoje LIVE versijoje; alyvos pakeitimai atšaukti, ankstesnis kodas išsaugotas. Jokios naujos SQL schemos, DC diegimų ar LIVE duomenų trynimo.
- Skelbimo istorijos išvalymas, bendras darbas su R2 nuotraukos zonos metaduomenimis, archyvų galutinis trynimas. Senesni pašalinti įrašai pasiekiami atitinkamuose archyvuose. Esama pranešimų šiukšliadėžė atskira.
- Praeities grafiko įrašai šalinami tik kartu su konkrečiu darbu; šiandienos ir būsimos grafiko užduotys, bendri objektų planai, aktyvūs įkėlimai ir senieji GPS įrodymai apsaugoti. Tik administratoriaus aiškus veiksmas, jokių automatinių istorinių LIVE trynimų. TEST ir LIVE Cloudflare build/deploy SUCCESS; workspace testai 645 PASS, 0 FAIL, 0 SKIP.

- LIVE commit `86b17da1c6823ef9d3f9d9c7e6524c5aa89bf8a8`, deployment `0de214d9-2add-422f-bdef-77b3009b4f28`, 35,46 s. TEST `cd42a273-da47-4ebe-a24c-61d2de5caebc`. Rollback `2cb689c5-508a-4fde-a055-cc14acd680cc`. D1 tapatybė ir scope patvirtinti; autentifikuotas praktinis telefono/naršyklės testas neatliktas. Jokio faktinio naudotojo įrašų trynimo diegimo metu.
- Faktiniai savininko patvirtinimai: 3 MASTER TEST + 1 MASTER LIVE. Dviejų patvirtinimų tikslas viršytas dėl pradžioje neįtrauktų senųjų regresijos testų failų į retryPolicy. LIVE dviejų etapų valdiklis sėkmingai įvykdytas be atskirų APPROVE INFRA / EXECUTE INFRA. Atnaujintas žurnalas po provider VERIFY, papildomas app deploy nereikalingas.

# Švari Aplinka PWA — pakeitimų žurnalas

> Pradžia: 2026-10-14 (idėja), programavimo pradžia: 2026-10-18.  
> **Atnaujinama po kiekvienos patvirtintos funkcijos ar pataisos.**  
> Pilna chronologija pateikta programėlėje **Meniu → Pakeitimai** ir versijuojama faile [src/lib/changelog.ts](./src/lib/changelog.ts). GitHub komitai yra techninės istorijos šaltinis.

## SMART FAST RELEASE V1.1 · 2026-12-08 · darbo taisyklės

- MAX TWO OWNER APPROVALS: įprasto paketo vienas MASTER TEST ir vienas MASTER LIVE, be tarpinių atskirų patvirtinimų, naudojant esamą release-stage autorizavimą. LIVE prepare be baseline ir confirmation; baseline grąžina valdiklis. Atsisakyta nereikalingo fallback į atskirus APPROVE / EXECUTE dėl šios užklausos klaidos.
- Nepalaikomų CRITICAL migracijų atveju sustoti dar prieš pirmą patvirtinimą, nekurti patvirtinimų grandinės. Absoliutus dviejų patvirtinimų limitas nepalaikomoms operacijoms techniškai dar neįdiegtas. Tik dokumentacijos taisyklė, be naujo diegimo ar DB pakeitimo.

## V4.5.40 · 2026-12-08 · LIVE

- Darbo kortelės automatinis išsaugojimas, faktinės išsaugojimo būsenos, klaidos ir apsauga nuo praradimo; nauji darbai ir būsenų keitimas tvirtinami aiškiai.
- Nuotraukų, dokumentų ir pasirinktų darbuotojų, objektų bei inventoriaus kortelių dalijimasis per įrenginio palaikomas programas; nepalaikomais atvejais atsisiuntimas, keliems failams ZIP. Kortelės PDF, PNG arba tekstu; jautrūs laukai pagal nutylėjimą nepasirinkti. Darbuotojo darbo nuotraukų dalijimuisi atskiras administratoriaus leidimas. Ne visos kortelės turi masinį archyvavimą / trynimą; esami individualūs veiksmai išsaugoti.
- 0018 staff sharing migracija: TEST ir LIVE EXECUTE/VERIFY PASS, 55 → 56 lentelės, išsaugota ankstesnė schema ir duomenys, patikrintos privačios R2 kopijos. Faktinis atsarginės kopijos atkūrimas šiuo etapu neatliktas. TEST 639 PASS, 0 FAIL, 0 SKIP; DC valdiklio Preview 3348 PASS, 0 FAIL, 3 SKIP.
- Cloudflare LIVE 9a0ed024340921abb425eb36b452d6e020132060, deployment 2cb689c5-508a-4fde-a055-cc14acd680cc, provider SUCCESS (35.99 s), ankstesnis rollback fbc4cf8f-b17a-4940-87ff-f304127fbb59. D1 ir savininko scope readback PASS; praktinis autentifikuotas naršyklės bei telefono dalijimosi bandymas dar nepatvirtintas.
- SMART FAST RELEASE V1.0: FAST / STANDARD / CRITICAL, MIGRATION LAST, esamos JSON struktūros, vienas konsoliduotas pakeitimų paketas, nereikalingų DC diegimų ir pakartotinių sėkmingų testų vengimas. Įrašyta AGENTS.md ir audite. Tik dokumentacijos commit po LIVE, be naujo programėlės diegimo. MASTER LIVE prepare grąžino read-only klaidą, todėl naudotas esamas atskiras patvirtintas infrastruktūros planas. Jokio saugos mechanizmų apėjimo.

## V4.5.36 · 2026-12-06 · kandidatas

- Atskiras objekto plano įkėlimas į privačią R2 saugyklą; nepriklauso nuo darbo nuotraukų ar darbų. Kelių failų įkėlimas, didinimas ir perbraukimas.
- Pašalintas dubliuotas adreso nuotraukų istorijos blokas ir ankstesnis darbo nuotraukų priskyrimas planui.
- Kompaktiški žymų ir datų filtrai, pažymėtų darbo nuotraukų perkėlimas į esamą šiukšliadėžę.
- Ankstesnės nuotraukos bei jų priskyrimų duomenys neperrašomi. D1 SQL migracijos nereikia.

## V4.5.35 · 2026-12-06 · kandidatas

- Individualios laiptinės ir kodai visiems valymo tipams, automatinis skaičius; ankstesni bendri kodai išsaugomi.
- Vienodo aukščio laiptinių laukai ir į modalą telpančios datos.
- Esamas galerijos nuotraukas galima pažymėti objekto planu; peržiūra objekto informacijoje, be R2 dubliavimo.
- Papildomi adreso JSON laukai; D1 SQL migracijos nereikia. Išlaikyta esama administratoriaus prieiga.

## V4.5.34 · 2026-12-06 · kandidatas

- Sinchronizuoti neperskaitytų žinučių skaitikliai ir atskirti gautų bei išsiųstų pokalbių atsakymai.
- Visi nepatvirtinti versijų pranešimai nuo seniausio iki naujausio; kiekviena versija patvirtinama atskirai.
- Naujas kito dalyvio atsakymas grąžina jo paslėptą pokalbį į aktyvų sąrašą; Push ir individualios būsenos išlaikomos.

## V4.5.33 · 2026-12-06 · kandidatas

- Gautos žinutės ir atskiri atsakymai pažymimi perskaitytais tik matomame aktyviame lange; fone ir šiukšliadėžėje nepažymimi.
- Neperskaitytų žinučių skaitikliai apima pokalbių atsakymus, išlaikant paskyrų izoliaciją.
- Pašalinti rankinio perskaitymo mygtukai, vienas aiškus atsakymo mygtukas, pristatymo diagnostika išskleidžiama. D1 schema ir Push siuntimas nekeičiami.

## V4.5.32 · 2026-12-06 · kandidatas

- Išskleistos inventoriaus kortelės telpa puslapyje; lentelės slenka savo viduje, antraštė ir navigacija išlaiko plotį.
- Fiksuoto aukščio ikonėlių langas ir 130 vietinių ikonėlių, išsaugant visus ankstesnius ID.
- Bendras apvalintas patvirtinimų dizainas, tarpai nuo ekrano kraštų, aiškūs veiksmai.
- Atidarius meniu ar dialogą fonas užrakinamas; vidinis slinkimas ir nuotraukų gestai išsaugomi. D1 ir R2 nekeičiami.

## V4.5.31 · 2026-12-06 · kandidatas

- Vienodas centruotas užkrovimo indikatorius ir tekstas visuose puslapių užkrovimuose; vietinės operacijos išlaikytos.
- Kuro mėnesio ir automobilio filtrai atskirti, vienodo aukščio; mėnesio laukas apribotas Safari naršyklėje.
- 70 vietinių spalvotų ikonėlių ir miniatiūrų, lietuviški pavadinimai, paieška, kategorijos bei patvirtinimas. Esami ikonėlių ID, D1 schema ir R2 nuotraukos išsaugoti.

## V4.5.30 · 2026-12-06 · kandidatas

- Rodomi tik įvesti techninės priežiūros terminai; alyvos keitimo data ir rida bei likę kilometrai.
- Automobilio ridos data atnaujinama tik pasikeitus ridai; istorinės datos neišgalvojamos.
- Galutinis archyvo trynimas patvirtinus: išvalomi susiję inventoriaus įrašai ir privačios nuotraukos. D1 schema nekeičiama.

## V4.5.29 · 2026-12-06 · kandidatas

- Inventoriaus kortelių SWIPE, archyvas, atkūrimas su būsenos pasirinkimu ir saugus galutinis trynimas tik be susijusių duomenų.
- 0015 schema, R2 ir ankstesnė nuotraukų sistema nekeičiamos.

## V4.5.28 · 2026-12-05 · kandidatas

- Grupuotas meniu, inventoriaus ir nustatymų submeniu, individualus gautų pranešimų skaitiklis.
- Automobiliai, kuras, priemonės, įrankiai, individualios kategorijos, matavimo vienetai, judėjimo ir priskyrimų istorija.
- Atskiros privačios WebP galerijos, dokumentų ir kuro čekių nuotraukos, pagrindinė nuotrauka, masinis trynimas ir atkūrimas.
- Push priminimai 30, 14 ir 7 dienos prieš terminą Lietuvos laiku 09:00 arba pasiekus mažo likučio ribą. El. pašto kanalas atidėtas savininko prašymu.
- Kandidatas: būtina atskira inventoriaus D1 schema, TEST ir regresijos validacija. Ankstesnė 0014 schema ir V4.5.27 LIVE nepakeistos.

## V4.5.27 · 2026-12-05 · kandidatas

- Kompaktiški checkbox nuotraukų viršuje kairėje, pasirinkimo skaitiklis, Visos, Atšaukti ir šiukšliadėžės ikona su kiekiu.
- Visos apima visus aktyvaus sąrašo puslapius. Tik patvirtinti ID siunčiami esamam administratoriaus soft-trash mechanizmui; fizinis trynimas nevykdomas.
- Darbų galerijos, objektų istorija, esama šiukšliadėžė, nuotraukų peržiūra, teisės ir V4.5.26 pataisymas išsaugoti.

## V4.5.26 · 2026-12-05 · kandidatas

- Profilio redagavimo lange nuotrauka apribota fiksuotu 80 × 80 px apskritimu, nepriklausomai nuo nuotraukos proporcijų. Įkėlimo ženkliukas lieka matomas už apskritimo krašto.
- Personalo sąrašas, formos laukai, nuotraukų įkėlimo ir pašalinimo logika, autorizacija, R2 ir D1 0014 schema nekeičiami.

## V4.5.25 · 2026-12-05 · kandidatas

- Mobiliajame telefone vienas nuolatinis valdymas: informacija, minusas, atstatymas paspaudus procentus, pliusas. Kompiuteryje papildomai išplėtimas.
- Kompaktiškos galerijos kortelės pagal patvirtintą vizualą, išlaikant visus filtrus, metaduomenis ir veiksmus.
- Pašalinti techniniai saugyklos užrašai. Neprivaloma darbuotojo nuotrauka kortelės viršuje ir personalo sąraše; be nuotraukos paliekama ikona.
- Profilio nuotraukos atskirame privačiame saugyklos kataloge, tik esamam administratoriui. Esami personalo laukai, paskyros, darbo istorija, D1 schema ir darbų nuotraukos nekeičiami.

## V4.5.24 · 2026-12-05 · kandidatas

- Nauji greitųjų atsakymų tipai: Taip / Ne, Atlikta / Neatlikta ir Dalyvausiu / Nedalyvausiu. Individualios būsenos, suvestinė, atsakymo laikas, atskiras deduplikuotas Push įvykis.
- Nuotraukos peržiūrimos beveik visame ekrane, valdikliai virš nuotraukos. Išlaikyti 100–500 % didinimas, swipe, pinch ir klaviatūra; pridėtas pelės ratukas.
- 0014 papildanti schema: senų pranešimų semantika išlieka. Nauji tipai aktyvuojami tik patvirtinus schemą; migracijos ir LIVE leidimas dar nepatvirtinti.

## V4.5.23 · 2026-12-05 · kandidatas

- Gautos žinutės trinamos vienu grupiniu veiksmu iki 50 įrašų vienoje D1 transakcijoje; didesnis pasirinkimas padalijamas į grupes. Patvirtinami konkretūs ID, o ne triggerių paveiktų eilučių skaičius.
- Atskira Šiukšliadėžė su grįžimo veiksmu, gautų ir išsiųstų ištrintų žinučių skiltimis bei aiškiais valdymo mygtukais.
- Paskyrų izoliacija, susirašinėjimo istorija, esamas D1 fence, PUSH, Scheduler ir D1 schema išsaugoti. Faktinė ankstesnė klaida nepatvirtinta be jos kodo; tiksliniai testai parengti.

## V4.5.22 · 2026-12-05 · kandidatas

- Aiškus version-only POST, palaikomas ir tuščias HTTP srautas. Išlaikyta tikslaus Origin, aktyvios sesijos ir versijos kontrolė.
- D1 rašymas ir patikrinimas viename batch pagal patvirtintus įmonės ir naudotojo ID, būsenos atskirtos ir išlieka tarp įrenginių. Klaidoms rodomas konkretus saugus kodas.
- Dizainas, D1 schema, esami pranešimai, PUSH ir Scheduler nekeičiami. Tikslinis HTTP handler testas su sintetinėmis atskiromis paskyromis; LIVE naršyklės patikra reikalinga.

## V4.5.21 · 2026-12-05 · kandidatas

- Varpelio skydelis dešinėje kompiuteryje, apačioje telefone. Perskaitymo POST naudoja strict-origin; serverio saugumo ir paskyrų izoliacijos taisyklės nepakeistos. Tik patvirtintas įrašymas pašalina žymeklį.
- Apžvalgos, įmonės duomenų, nuotraukų saugyklos, gavėjų ir priminimų būsenos skaitymai automatiniai. Paliktos būtinos veiksmų bei klaidų atkūrimo funkcijos.
- FAST RELEASE darbo tvarka įrašyta AGENTS.md: vienas izoliuotas paketas, esami testai, vienas LIVE leidimas, be nereikalingų DC pakeitimų. Privalomi infrastruktūros patvirtinimai išlieka, kol esamas diegimo kanalas juos reikalauja. Automatiniai Cloudflare Git diegimai šiame leidime neįjungiami.
- D1 0013 schema, PUSH, Scheduler, SSL/Cloudflare emblemos ir esamos funkcijos nekeičiamos. Realus prisijungusių įrenginių bandymas reikalingas po LIVE.

## V4.5.20 · 2026-12-05 · TEST kandidatas

- Pašalintas programėlės atnaujinimo raginimas, palikta automatinio saugaus atsinaujinimo apsauga. Vykdomos operacijos ir duomenų atnaujinimo funkcijos išsaugotos.
- Desktop ir Mobile varpelis rodo paskutinį naują leidimą, kol konkreti paskyra patvirtina peržiūrą. D1 saugoma viena versijos peržiūros būsena paskyrai, nesiunčiamas papildomas Push.
- Darbuotojo kortelėje neprivalomas gyvenamosios vietos adresas ir miestas / rajonas, „Kitas“ leidžia įrašyti gyvenvietę. Adresas matomas tik administratoriui; esami personalo laukai ir istorija nekeičiami.
- 0013 papildanti D1 schema; TEST, regresijos, atsarginė kopija ir LIVE patvirtinimas atskirai. Kandidatas dar nėra paskelbtas.

## V4.2-P6 MOBILE PHOTO & UX FIX · 2026-12-02

- Kodo auditas: workspace CSP neleido vietinio `blob:` paveikslėlio atsarginio dekodavimo; Sonner dinamiškai įterpiamus stilius riboja `style-src self`. Leidžiami tik vietiniai vaizdai; išorinis CSS importas, jokių inline script leidimų.
- Native Image / ImageBitmap alternatyvos, patikrintas WebP pirmumas ir JPEG fallback, sumažinta raiška iki 1200/800 tik jei nepavyksta 1600; iki 2000 px, 400 px miniatiūra, neįkeliami originalai. GPS, kvota, schemos ir API nepakeisti. HEIC priklauso nuo įrenginio dekoderio. Realus sintetinio WebP kodavimas atskleidė generuojamą EXIF bloką; iš naujai sugeneruotos canvas išvesties šalinami EXIF/XMP/IPTC komentarai, išlaikant spalvų profilį ir griežtą serverio validaciją.
- Pranešimai susieti su pradiniu komponentu ir maršrutu, trukmė 3 s; vienas Toaster su CSS. Administratoriaus patvirtintas snapshot tik sesijos atmintyje, atnaujinimas po įrašymo ir įėjus į kitą skiltį, kai senesnis nei 15 s. Nepavykus patvirtinti duomenų jie nerodomi.
- Po serverio patvirtintos sesijos tiesioginis `/workspace/` atidarymas; darbuotojų prieiga vis dar tikrinama workspace guard. TEST indikatorius tik tiksliame Preview hoste; Production aktyvavimas atskirai.
- Kandidatas, jokio diegimo ar infrastruktūros pakeitimo; mobilusis fotografavimas ir pilnas build tikrintini naujame Preview.

## V4.2 MEDIA – P4 D1 0008 PARUOŠIMAS · 2026-12-02

- Parengta tikslinė papildanti 0008 nuotraukų schema: 34 lentelės, 29 indeksai, 12 triggerių; išsaugotos 0001–0007 struktūros, sesijos ir esami įrašai.
- 53 vietiniai media testai PASS / 0 FAIL, įskaitant 12 visos originalios schemos SQL ir 5 pradinio administratoriaus guard testus. Priimama tik pilna 0007 arba 0008 schema; Resend siuntimo logika nepakeista.
- DC TEST-only allowlist kandidatas ir TEST R2 EU pasiūlymas; esamas DC PLAN atmestas, aktyvūs Preview auth parametrai reikalauja papildomo saugaus migravimo režimo. D1/R2 infrastruktūra, main ir diegimai nepakeisti.
- Kandidato kodo/testų commit: `f3cb7e20a6b27fe72ca54102087c5366df81dafe`; [TEST migracijos planas](workspace-v4/MEDIA-0008-TEST-PLAN.md).

## V4.2 MEDIA – P3 TEST / PRODUCTION MARŠRUTAI · 2026-12-02

- TEST SA_TEST_R2 / sa-v3-test/ ir Production SA_PHOTOS / sa-v3-prod/ griežtai atskirti; nėra SA_MEDIA ar senųjų raktų fallback.
- Parengti saugūs įkėlimo, privataus skaitymo ir administratoriaus saugyklos valdymo API; šiukšliadėžė ir atkūrimas keičia tik D1 metaduomenis.
- 36 vietiniai Node testai PASS (sintetinė SQLite ir imituota R2). 0008 migracija, atskiros aplinkos įjungimo reikšmės, UI integracija ir tikras Cloudflare testas dar nepatvirtinti. Jokių diegimų ar infrastruktūros pakeitimų.
- Kandidato kodo/testų commit: `7d4a3a005bc22fec192471c9dd9f384fdb95565e`. Ankstesnė V4.2-P2 šaka, main, GPS ir nuotraukų formato kontraktai nepakeisti.

## V4.2 MEDIA & GPS – P2 SIMPLE OBJECT GPS POLICY · 2026-12-02

- Pagal FINAL APPROVE pakeista P1 GPS politika: vienintelis šaltinis yra dabartinis objekto gpsProtectionEnabled=true, numatyta false. 50 m spindulys ir iki 50 m tikslumas; patvirtintas objekto žymeklis. Senos užduoties GPS žymos ir spindulys nevaldo apsaugos, neberašomi kuriant ar redaguojant darbus ir generuojant grafikus. Darbo formoje pašalinti GPS jungiklis ir spindulio pasirinkimas; tik informacinis tekstas. Paskyroms GPS nustatymas nekuriamas. Admin override panaikintas. GPS išjungus geolocation nekviečiama ir koordinatės nevaliduojamos, bet darbuotojo užbaigimui reikia savo patvirtintos nuotraukos. GPS įjungus visoms rolėms reikalinga vieta; darbuotojo nuotraukos įrodymas ir šviežia vieta. Esamas ne-GPS admin užbaigimas lieka, GPS užbaigimo transakcija dar neprijungta.
- `GpsHelpDialog.tsx` su lietuviškais leidimo, vietos, timeout, tikslumo, atstumo ir objekto žymeklio paaiškinimais; Samsung, Android Chrome, iPhone instrukcijos ir oficialios nuorodos. `JobPhotoCaptureCandidate.tsx` naudoja originalią mygtukų/dialogų stilistiką, saugomuose objektuose GPS tikrina prieš kameros pasirinkimą ir dar kartą prieš įkėlimą, išjungtuose neprašo vietos. Du paspaudimai saugomiems objektams, nes naršyklės failo pasirinkimas turi būti inicijuotas naudotojo. WebP apdorojimas nepriklauso nuo GPS. Kandidatas dar neprijungtas prie veikiančio puslapio: reikia media status, R2/D1 integracijos, patvirtinto upload callback, galerijos ir darbuotojų prieigų. Kamera PWA negali patikimai uždrausti galerijos pasirinkimo ar įrodyti nuotraukos darymo vietos; serverio GPS yra įrenginio pateiktų koordinačių patikra, ne neklastojamas įrodymas. Telefonų OS nustatymus naudotojas keičia pats.
- 95 faktinių Git blob JS testų kūnai įvykdyti izoliuotame JS vykdiklyje: 32 GPS, 32 adresų/darbų, 20 grafikų, 4 formų payload, 7 kliento GPS srauto; 0 FAIL. Ne pilnas Node/D1/React/naršyklės testas. 0008 pasiūlymas be admin_override naujoms rezervacijoms; aktyvi schema nepakeista. Jokio Preview/LIVE, R2 konfigūracijos, D1 migracijos, duomenų ar main pakeitimo.

## V4.2 MEDIA & GPS – P1 RECOVERED UPLOAD CANDIDATE · 2026-12-02

- V4.1 P9 Preview b3e4bacb sėkmingai paskelbtas, 131 pagrindinis testas PASS pagal ankstesnį provider log. Darbuotojai puslapis matomas naudotojo ekrano nuotraukoje. Praktinis CRUD ir pilna naršyklės validacija atidėta pagal naudotojo nurodymą iki visų modulių integracijos.
- Atkurti iš anksčiau sukurto Git medžio WebP ir GPS failai. Originalūs photo-quality, photo-sort, location-permission, Photos, photos, r2-photos ir photo-worker šaltiniai išsaugoti. WebP pirmumas įskaitant iOS, JPEG tik nesuderinamumo/biudžeto atveju, 1600/1800/2000 px variantai, 400 px miniatiūra, 3 MiB + 512 KiB kietos ribos, 30 MiB įvestis ir 50 MP dekoduoto vaizdo limitas. Struktūrinis formatų antraščių/dydžių tikrinimas nėra pilnas vaizdo dekoderis. Tikro Safari/HEIC konvertavimo dar nepatvirtinome.
- GPS serverio kontraktas: patvirtintas objekto žymeklis, 30/50/100 m spindulys, tikslumo riba min(50,spindulys), admin įkėlimo išimtis su priežastimi, darbuotojo užbaigimui savo patvirtinta nuotrauka ir nauja GPS vieta. Tik įrenginio pateiktų koordinačių atitikties patikra, ne neklastojamas įrodymas; raw koordinatės nesaugomos. Reikalavimas sutapti adreso ir darbo revizijoms konservatyvus (po bet kurio susijusio redagavimo reikia naujo įrodymo), bus vertinamas UX integracijoje.
- Nauja 0008 schema tik workspace-v4/proposals/DO_NOT_APPLY faile; aktyvios migracijos/manifestas nepakeisti. Atkurtas SQL rezervavimas, 15 nuotraukų kvota įskaitant neišvalytas ir abi pending intent lenteles, dabartinės sesijos/rolės/tenant/priskyrimo/revizijų patikra, idempotency request ID, unikalus failo hash darbo ribose, audituojamas derived proof rezervacijoje. D1 commit tik po abiejų R2 objektų patvirtinimo; neaiškaus rezultato failai automatiškai neperrašomi ir netrinami. Reikalingas suderintas pending rezervacijų reconciler, atskira nuotraukų peržiūra ir šiukšlinės politika. Kol kas tik darbo nuotraukos; atskiros objekto ir profilio nuotraukos dar neprijungtos.
- Kandidatinis upload-media.ts su ribota multipart įvestimi, SHA256, autorizacijos užklausomis ir conditional R2 create/readback. Reikalauja atskiro SA_MEDIA binding ir SA_V4_MEDIA_PREVIEW_ENABLED=true; staff flag papildomai ne-admin. API kelias neregistruotas. R2 conditional PUT pagal oficialią Workers API dokumentaciją; provider runtime nebandytas. Nepakeista esama auth, API navigacija, Preview/Production, main, DNS, D1 ar R2 konfigūracija ir duomenys.
- 17 formatų + 24 GPS + 15 SQL planų testų iš faktinių išsaugotų Git failų įvykdyti JS harness, visi PASS. 11 faktinių R2 testo kūnų įvykdyti su imituota R2, Headers adapteriu ir lokaliai patikrintomis SHA256 testinių baitų reikšmėmis, visi PASS. Iš viso 67 patikros (nepilnas Node/SQLite/browser suite). SQL sakiniai dar nevykdyti visos schemos DB, upload handler/React build ir tikras R2 nepatvirtinti. Jokio deploy/migracijos.

## V4.1 CORE MODULES – P9 ACCOUNT AND STAFF UI INTEGRATION CANDIDATE · 2026-12-02

- Originalios administratoriaus paskyrų valdymo kortelės prijungtos prie /paskyra ir atskiro Preview-only accounts API. Personalas turi atskirą savo paskyros peržiūrą; administratoriaus duomenų komponentas papildomai blokuoja ne-admin prieš vykdydamas užklausas. Paskyrų pasirengimas kvietimui rodomas aiškiai, tačiau nesukuriami žetonai, slaptažodžiai, laiškai ar aktyvavimo nuorodos. Esami issue/redeem/login mechanizmai peržiūrėti, nekeičiami. Kvietimų pristatymas ir slaptažodžių atkūrimas lieka atskiram patvirtinimui; šio etapo pasirengimo indikatorius nėra serverio leidimas išduoti žetoną.
- Darbuotojo/vadybininko atskira ribota peržiūros sąsaja su esamo AppShell ir kortelių stiliumi; route-by-route duomenys, filtravimas pagal leidžiamus modulius, jokio admin snapshot, rašymo ar automatinio grafikų papildymo. Kalendorius šiuo metu rodo priskirtų darbų sąrašą, ne pilną originalų kalendoriaus UI. Nuotraukų, GPS, durų kodų, darbų užbaigimo, vadybininko redagavimo, paskyros slaptažodžių keitimo ir kitų modulių funkcijos dar neprieinamos personalui.
- /api/workspace/staff-access ir /api/workspace/scoped papildomai reikalauja SA_V4_STAFF_PREVIEW_ENABLED='true' ir tikslios ŠA Preview kilmės. Numatyta išjungta; jokie Cloudflare aplinkos kintamieji nepakeisti. StaffEligibility tikrina esamą sesiją, rolę, organizaciją ir aktyvų personalo ryšį; jokio kliento pateikto person ID. Esami admin/auth maršrutai išlaikyti; senas platus sa-v3-access API nėra registruotas. Prieš įjungiant personalą būtina patvirtinti runtime, paskyrų aktyvavimo ir duomenų prieigų testus.
- 11 faktinių išsaugotų P9 JS testų įvykdyti izoliuotame JS testų vykdiklyje: visi PASS. 11 integracijos failų vidinių importų patikra: nėra trūkstamų. Papildyta pilnos schemos integracinė suite (saugiklis, rolė, neaktyvus personalas, origin), dar nepaleista. Pilnas React build ir D1/Node integracinis QA nepaleisti. Jokio deploy, main, D1 migracijų/įrašų, DNS, paskyrų, Resend ar kitų klientų pakeitimų.

## V4.1 CORE MODULES – P8 STAFF ACCESS ISOLATION CANDIDATE · 2026-12-02

- Atskirai parengtas read-only darbuotojų/vadybininkų API kandidatas: tik dabartinė aktyvi sesija ir organizacija, aktyvus susietas personalo ID, atitinkanti rolė, individualus modulio leidimas. Prieigos sąlygos pakartotinai tikrinamos tame pačiame SQL SELECT, kuriuo nuskaitomi duomenys. Darbuotojo darbai pagal kanoninį person_id, vadybininko darbai pagal administratoriaus priskirtą managerId; jei išsaugotas account ID, jis privalo sutapti. Jokio vardų fallback. Adresai pagal tiesioginius leidimus, savo darbus arba darbuotojo personalo priskyrimą. Archyvuoti/pašalinti darbai, sustabdyti/archyvuoti/pašalinti objektai ir buvę darbuotojai nepatenka į atsakymus. Tiesioginio ID atveju neprieinamas ir neegzistuojantis objektas grąžina vienodą 404.
- Griežta atsakymo laukų projekcija: nėra darbuotojų telefonų, įdarbinimo istorijos, vidinių pastabų, darbų komentarų/istorijos, durų kodų ar paskyros duomenų. Apžvalga – tik priskirtų darbų skaitikliai. Darbuotojo grafikai pagal jo ID; vadybininkui bendri grafikai ir skelbimų nuorodos neeksponuojami. Darbuotojo/vadybininko personalo skiltis grąžina tik savo profilį. Durų kodų ir platesnių vadybininko teisių modelis dar reikalingas prieš pilną funkcionalumą. Esamų admin API nekeičiame.
- Kliento maršruto kontraktas parenka tik konkrečiam leidžiamam puslapiui reikalingą užklausą, be bendros admin snapshot; nepatvirtinti moduliai ir redagavimo veiksmai dar neaktyvuojami. Darbuotojo užbaigimas pagal originalią taisyklę laukia V4.2 GPS + nuotraukos. Vadybininko rašymo teisės, paskyrų aktyvavimas, originalių puslapių adaptacija ir faktinis ne-admin WorkspaceGate įjungimas dar nebaigti.
- 22 faktinio išsaugoto serverio JS kontrakto testai pakartotinai įvykdyti, 10 tiesioginių kliento maršruto kontrakto patikrų PASS. Vietinėje sintetinėje SQLite schemoje su tikru CURRENT_ACCESS_SQL ir atkartotu kandidato SQL įvykdyta 13 scenarijų (visi PASS): svetimi/neteisingai susieti/archyvuoti darbai, rolė/tenant, sesija, teisės ir aktyvavimo būsena. Naujas visos schemos Node integracinis scenarijus įrašytas, dar nepaleistas. Jokių D1 duomenų, schemos, realių paskyrų, Preview/Production, main, DNS ar el. pašto pakeitimų; naujas API kelias neregistruotas.

## V4.1 CORE MODULES – P7 ACCOUNT ADMIN CANDIDATE · 2026-12-02

- V4.1 P6 Preview a51ee6f8 provider status SUCCESS; root build log 129 PASS, 0 FAIL, 0 SKIP. Provider log capped at 1000 lines; complete workspace summary not visible. User screenshot confirms overview only, practical four-module CRUD QA still pending.
- Original AccessPortal and AccountManagement copied as exact references. Adapted original account management card, permission selectors, suspend/restore and confirmed removal dialog to candidate D1 API. Profile selection uses person ID; role derived from personnel role. Default module access none, self account stays edit. Pending preparation creates no password/token/email, and no new account can log in before separate activation. Delivery (Resend/manual link) explicitly disabled. No public account route or employee workspace enablement.
- Candidate account service GET list (bounded 500, fail closed) and POST prepare/permissions/suspend/restore/delete. Admin-only, same-origin, tenant and latest lifecycle revision checks, no self/admin target; transactional audit, identity, membership, directory and person link. Permission changes revoke sessions; suspension/removal revoke sessions and unused tokens. Restoration of suspended accounts preserves permissions but does not bypass activation. Removal is a logical tombstone; no physical deletion, no restoration of removed accounts in this phase. Original history and person relationships retained. Account activation and assignment account-ID backfill not implemented, role changes and password reset not exposed.
- Linked personnel edits may update non-identity fields while preserving name, role, status and employment dates. Identity/lifecycle changes on linked records still fail closed, including manager links stored in jobs. Existing auth files untouched.
- Exact stored JavaScript tests executed via isolated JS harness: account contract 16/16, account SQL plan contract 12/12, personnel contract 22/22 (including 4 new linked-edit tests); total 50 PASS. Not actual Node/SQLite D1 execution. Full migration-schema integration scenario added to admin-env test suite, not run; React build and UI QA pending. Candidate account UI not registered, no new API route. No deployment, DB mutation/migration, email, main, DNS or paid service changes.

## V4.1 CORE MODULES – P6 SYSTEM INTEGRATION CANDIDATE · 2026-12-02

- Pakartotinai įvykdyti 148 testai iš 11 faktinių GitHub JavaScript testų failų izoliuotame JS testų vykdiklyje (tik test registravimas ir import/export adaptacija; ne Node runner). Visi PASS; SQLite/Node priklausomas contracts.test.mjs ir pagrindinė integracinė suite nepaleisti. Vietinė aplinka negali išspręsti github.com DNS; pilnas React build ir npm lock dar nepatvirtinti.
- Registruoti 4 originalių modulių maršrutai ir 2 detalių maršrutai, vienas bendras Sonner Toaster. Šeši nauji Pages Function API keliai apsaugoti griežtu tik ŠA stabilios Preview kilmės ir įjungto auth režimo patikrinimu, po kurio vykdomos esamos sesijos/tenant/admin ir revision patikros. Pridėtas testas, tikrinantis LIVE/kitų origin atmetimą (Node testas dar nepaleistas). Aktyvi Cloudflare aplinka nepakeista.
- `site/_headers` kandidatinė taisyklė tik `/workspace/*` pakeičia CSP pagal Cloudflare Pages dokumentuotą detach/set mechanizmą. Originaliems žemėlapio komponentams leidžiami tile.openstreetmap.org, photon.komoot.io ir nominatim.openstreetmap.org, data: paveikslėliams ir inline style atributams; inline script/eval draudimas lieka, login ir API saugikliai nepakeisti. Patikrinti faktinius atsakymų header ir Safari/Leaflet veikimą Preview. Trečiųjų šalių paslaugoms perduodami žemėlapio užklausų adresai tik naudotojo inicijuota paieška; nėra naujų Connection.
- Autentifikuotam administratoriui atidarius kalendorių, kandidatinis grafiko papildymas tikrina iki 20 tinkamų aktyvių grafikų per vieną serijinį ciklą, pertekliui yra tęsinio mygtukas. Esamas serveris patvirtina kiekvieną įrašymą ir deduplikaciją. 8 tiesioginės naujos JS patikros PASS. Tai nėra foninis CRON; ilgiau neatidarius kalendoriaus papildymas nevykdomas. Kelių taisyklių transakcijos atskiros, dalinis rezultatas aiškiai pranešamas. Reikia pilnos integracinės ir naršyklės patikros, ypač didelių sąrašų bei datų.
- Likę: pilnos schemos testų vykdymas, React build ir fiksuotas npm lock, susietų darbuotojų valdymas/paskyros, manager/worker scope, patikrinimai ir GPS/R2. Nekeisti main, esamų duomenų, autentifikacijos, DNS, Production, Preview ar DB migracijų.

## V4.1 CORE MODULES – P5 ORIGINAL ADDRESS/JOB/CALENDAR UI CANDIDATES · 2026-12-02

- Originalios adresų/darbų formos, adresų kortelės su swipe veiksmais, darbų kortelės, darbo detalių modalas, adresų detalės, priskyrimų formos ir kalendoriaus dienos/savaitės/mėnesio vaizdai adaptuoti prie CoreDataGate/mutate. Išsaugojimo rezultatas rodomas tik po serverio patvirtinimo; ID/revizijos perduodamos serveriui. Darbuotojo pasirinkimas pagal ID, formos payload išsaugo tik leistinus laukus (4 tiesioginės JS patikros PASS). Originalūs MapsLink, geocode ir Leaflet 1.9.4 žemėlapio komponentai perkelti. Atkurtas administratoriaus durų kodo rodymas ir kalendoriaus A4 spausdinimo sesijos patikra.
- R2 nuotraukų įkėlimas/skaičiai aiškiai neaktyvūs, GPS apsaugoto darbo užbaigimas neleidžiamas. Patikrinimo/taisymo veiksmai darbo detalių lange kol kas išjungti. Darbo užbaigimui su neišsaugota pastaba pirmiausia reikia išsaugoti pastabą; neapsimetama atominiu komentaras+užbaigimas. Darbo detalės per tiesioginį URL naudos tą patį originalų adaptuotą modalą. 18 UI ir pagalbinių failų statinė importų patikra: nėra trūkstamų vidinių failų ar senų Supabase/store importų. Pilnas React/TypeScript build, CSS/CSP (žemėlapis ir A4), pilnos schemos integraciniai testai dar nepaleisti. Puslapiai neįregistruoti main.tsx, API keliai neaktyvūs. Jokių diegimų ar D1 schemos/duomenų pakeitimų.

## V4.1 CORE MODULES – P4 PAGINATION & PERSONNEL UI CANDIDATE · 2026-12-02

- Naujas administratoriaus kolekcijų skaitymo API kandidatas: 100 įrašų viename puslapyje, ID keyset puslapiavimas, griežtas kolekcijos/cursor validavimas ir serverio tenant. 12 tiesioginių puslapiavimo patikrų PASS (minimalus rowOf stub); realaus rowOf Node testai įrašyti, dar nepaleisti.
- Personalo, adresų/darbų ir grafikų įrašymo adapteriai nebenaudoja 1000 įrašų visų kolekcijų snapshot. Tikslinis esamo įrašo, adreso, darbuotojo/vadybininko ir grafiko nuskaitymas; dublikatų apsauga lieka SQL transakcijoje. 7 tiesioginės tikslinių užklausų patikros PASS. Palikta ankstesnė snapshot API kaip testavimo kandidatas; naujas UI naudos puslapiavimą.
- Skelbimų HTTPS nuorodų kūrimo/pašalinimo D1 kandidatas: tik admin, tenant, origin, sesijos patikra transakcijoje ir auditas. 6 tiesioginės validacijos PASS. Jokio skelbimo svetainės pakeitimo.
- Bendras React duomenų klientas: pilnas puslapių patvirtinimas, 20 s užklausos timeout, vienas įrašymo veiksmas, serverio atsakymo tikrinimas, sesijos pokyčio metu duomenų išvalymas, neaiškaus įrašymo atveju privalomas refresh. 10 tiesioginių kliento kontrakto patikrų PASS. Kietoji 1000 riba įrašymui pašalinta, kliento pilnam peržiūros rinkiniui taikoma aiški 200 puslapių (20000 įrašų) riba; atskirų datos intervalų ir didelės apimties UI optimizavimas dar būtinas. Keli puslapiai nėra viena atominė snapshot transakcija.
- Originalus Darbuotojai puslapis adaptuotas iš išsaugoto šaltinio, išlaikant formą, korteles, filtrus, istoriją, archyvavimą, grįžimą, nuorodas, ID priskyrimus. Asinchroniniai veiksmai laukia serverio patvirtinimo; nuotraukos R2 laikinai neprijungtos. Originalūs Radix dialogai ir Sonner deklaruoti tik kandidatinėje šakoje; 7 naujų/adaptuotų UI failų vidinių importų patikra be trūkstamų failų. Pilnas React build ir browser QA nepaleisti. Puslapis dar neregistruotas main.tsx, API keliai neaktyvuoti.
- Pridėti 2 pilnos schemos integraciniai testai: 1205 darbai su tenant izoliacija ir tiksliniais įrašymais; skelbimų nuorodos. D1 fixture .all papildyta success:true pagal provider kontraktą. Nepaleisti. 35 tiesioginės naujos JS patikros praėjo. Jokių Preview/Production, main, D1 migracijų, duomenų ar DNS pakeitimų.

## V4.1 CORE MODULES – P3 SCHEDULE WRITE CANDIDATE · 2026-12-02

- Kandidatinis grafiko sukūrimo/papildymo serveris: vienas izoliuotas D1 batch iki 7 sakinių (sesijos/versijų/audito apsauga, taisyklė, objekto priskyrimas, darbai, unikalūs occurrence ryšiai, darbuotojų priskyrimai, readback). Iki 56 darbų vienam grafikui per 28 dienas. Pakartotinis generavimas nekuria ištrintų darbų ir nepraranda originalių ID. 12 tiesioginių SQL plano/rezultatų patikrų PASS. Vietinėje sintetinėje SQLite schemoje įvykdyti 16 adresų/darbų ir 11 grafikų SQL scenarijų (SQL sakiniai atkartoti iš kandidatų); visi PASS. Pridėti 2 pilnos migracijų schemos integraciniai testai, dar nepaleisti.
- D1 duomenų adapterio 1000 įrašų kiekvienai kolekcijai riba – prieš aktyvavimą būtinas puslapiavimo/užklausų apimties planas, ypač didėjant darbų skaičiui. Automatinis grafiko papildymas turi būti prijungtas prie originalaus valdymo srauto; nėra CRON ar išorinių paslaugų pakeitimų. Originalių UI modulių, paskyrų susiejimo, GPS įrodymų ir visos prieigos kontrolės integracija dar neužbaigta. Be Preview/Production/D1 migracijų, tik izoliuotas kodas.

## V4.1 CORE MODULES – P2 ADDRESS/JOB/SCHEDULE CANDIDATES · 2026-12-02

- Peržiūrėtas originalus main: šaltinio commit 7eef35409124faae2892e6b1fe06e0ca137f65e4 nepasikeitęs. Išlaikyti adresų laukai, aptarnavimo datos, GPS vietos patvirtinimo nuoroda, darbuotojų ir vadybininkų priskyrimai pagal ID, darbų istorija, komentarai, užbaigimas ir atkūrimas tuo pačiu ID. 30 tiesioginių JavaScript komandų kontrakto patikrų PASS. GPS apsaugoto darbo užbaigimas ir apsaugos išjungimas užblokuoti iki V4.2 serverio įrodymo paslaugos.
- D1 kandidatų transakcijų planas: patikrinta esama administratoriaus sesija pačioje transakcijoje, įrašo ir susijusių objektų versijos, auditas, adresų archyvavimo/atkūrimo kaskada, darbų priskyrimų ryšiai ir patvirtintas readback. 12 tiesioginių SQL plano/rezultatų kontrakto patikrų PASS, faktinis SQL vykdymas dar nepatvirtintas. Jokių aktyvių API kelių.
- Grafiko planavimo kontraktas: 28 kalendorinių dienų langas (įskaitant šiandieną), savaitinis/vienkartinis režimas, atskiros valymo dienos, transportas, bilietai, paslaugos datos, aktyvus darbuotojas ir objektas, esamų occurrence ryšių/tombstone deduplikacija. 20 tiesioginių JavaScript patikrų PASS. Originalus RPC kviečiamas su 28 dienų horizontu; tikslus senos RPC realizacijos SQL nerastas repozitorijoje. 28 dienų ribos pasirinkimas aiškiai dokumentuotas. Grafiko transakcijų ir automatinio papildymo integracija dar neįgyvendinta.
- Personalo datos suderintos su originalia V2.2.4/V2.2.5 taisykle: aktyvaus darbuotojo pabaigos data leidžiama, nežinoma pabaigos data gali būti išvalyta, archyvavimo veiksme data privaloma. Du papildomi testai įrašyti, dar nepaleisti.
- Bendrai 62 tiesioginės naujos kontraktų patikros praėjo. Visi pilnos Node/SQLite schemos, React ir Cloudflare testai dar reikalingi. Nekeisti aktyvūs puslapiai, auth, schema, Production, DNS, main; jokių diegimų ar realių duomenų įrašymo.

## V4.1 CORE MODULES – P1 PERSONNEL WRITE CANDIDATE · 2026-12-01

- Staged personnel command validation: create/update/archive/rehire on same profile, employment history, code and Lithuanian name duplicates, optimistic revision, no injected auth role/password/tenant. 16 direct JavaScript assertions passed. Staged transactional D1 mutation service with server session/role recheck, guarded audit entry, duplicate checks, readback and linked-profile fail-closed safety. Ten synthetic SQLite write scenarios passed against a minimal local fixture (not actual D1). Added full-schema auth integration test to existing Node suite, not yet executed. Original recruitment link HTTPS-only rule retained. No public Pages route, active UI, schema or actual D1 write. Linked-profile updates remain blocked until assignment/account lifecycle coordination is implemented.

## V4.1 CORE MODULES – P0/P1 · 2026-12-01

- V4.0 P4.2 Preview ce042ec4 success: 122+11 tests, React and Worker build. User mobile screenshots confirm shell/navigation and overview; remaining modules inactive.
- Original source baseline 7eef35409124faae2892e6b1fe06e0ca137f65e4. Added 21 exact reference files with SHA manifests and 9 unchanged reusable candidate files (types, scheduling, calendar, GPS, address/job logic, printable schedule and personnel date control). Existing V4 auth and runtime remain unchanged.
- Staged core read contract for personnel, addresses, jobs (including deleted job tombstones), recruitment links and schedule rules, with tenant-filtered queries and authoritative relational assignment IDs, bounded results and fail-closed validation; no public endpoint yet. 16 direct JavaScript contract assertions passed; Node test file added to candidate test suite. No R2 photo count fabricated. Actual D1 batch/runtime tests pending.
- Remaining: confirmed mutation services, assignment generation, account lifecycle, original route/form wiring, per-role authorization and full integration QA. No Preview request until core package is ready. No schema migration, real data copying, auth changes or deployment.

## V4.0.0-P4.2 WORKSPACE SYNTAX FIX · 2026-12-01

- P4.1 Preview c7d9371a: 122 pagrindiniai + 11 kontraktų testų PASS, 99 npm paketai įdiegti, Vite/Tailwind konfliktas pašalintas. React build sustabdytas AppShell.tsx:39, kur po Supabase prenumeratos pašalinimo liko dvi seno callback eilutės. Pašalintos tik šios eilutės. Vietinis TypeScript transpileModule atkūrė seno failo sintaksės klaidą ir patvirtino pataisytą visą failą (Git blob 39793579933138b39af6692c6b8216bbcefc057c); 14 navigacijos punktų išliko, seno subscription kodo nebeliko. Pilnas React build bei naršyklės QA dar nepatvirtinti. Jokio deploy, autentifikacijos, DB ar DNS pakeitimo.

## V4.0.0-P4.1 TAILWIND PEER FIX · 2026-12-01

- Preview efaf3ff3 build sustabdytas npm ERESOLVE: @tailwindcss/vite 4.2.1 deklaruoja Vite 5.2/6/7, o kandidatas naudoja Vite 8.1.5. Visi 11 naujų kontraktų testų praėjo. Oficialaus Tailwind v4.2.2 package.json patvirtina Vite 8 palaikymą; oficialus @vitejs/plugin-react 5.2.0 taip pat palaiko Vite 8. Atnaujinti tik tailwindcss ir @tailwindcss/vite į 4.2.2, nekeisti UI, autentifikacijos, DB ar build saugiklių. Jokio force/legacy-peer-deps. Tikslus npm diegimas ir React build dar nepatvirtinti; reikalingas atskiras Preview leidimas. Ankstesnis sėkmingas Preview nepakeistas.

## V4.0.0-P4 WORKSPACE PREVIEW INTEGRATION · 2026-12-01

- Kandidato build prijungimas tik patvirtintoje Preview šakoje; išsaugotas login puslapis, pridėta atskira nuoroda /workspace/ ir admin-only D1 GET overview. Papildomas SQLite integracinis testas įtrauktas. npm lock generuojamas tik Preview build, tiesioginės versijos fiksuotos; LIVE privalomas patvirtintas lock. Full React build ir browser QA dar nepatvirtinti. Jokių diegimų ar D1 migracijų.

## V4.0.0-P4 WORKSPACE FOUNDATION · 2026-12-01

- V4 TEST administratorius ir D1 sesija patvirtinti naudotojo naršyklėje; 121 PASS / 0 FAIL Cloudflare build. Esamas prisijungimas ir deploy nepakeisti.
- Originalus UI fiksuotas iš main commit 7eef35409124faae2892e6b1fe06e0ca137f65e4. 14 pagrindinių ir 2 detalių maršrutų bei 3 komponentų šaltiniai perkelti kaip neaktyvūs originalūs reference blob. Originalūs stiliai ir 5 pagalbiniai UI failai atkurti; AppShell adaptuotas be Supabase/DEMO priklausomybės. Atskiras D1 sesijos gate ir read-only Apžvalgos kandidatas; 13 modulių dar neaktyvuoti.
- 11 vietinių kontraktų testų PASS (Node/SQLite), išlaikant tenant scope, rolių ribojimą, nulio rezultatų ir duomenų klaidų atskyrimą. React priklausomybių diegimas, build ir naršyklės testai blokuojami npm DNS prieigos; kandidatas neįjungtas į esamą build, API dar neroutinta. Jokio Preview/LIVE, duomenų ar konfigūracijos pakeitimo.

## V4.0.0-P3 ORIGIN QUERY FIX · 2026-12-01

- Gyvas Preview atsakymas patvirtino ORIGIN_QUERY_PRESENT ir tikslų konfigūruoto bei užklausos domeno sutapimą. Normali autentifikacija ignoruoja URL parametrus, bet išlaiko tikslų HTTPS domeną, POST Origin, Fetch Metadata, D1 sesijas, slaptažodį ir ribojimą. Bootstrap ir redeem išlaiko ankstesnį parametrų draudimą. 21 vietinis Node adreso testas PASS; papildomas D1 integracinis testas įtrauktas į build. Preview ir realus login dar nepatvirtinti.

## V4.0.0-P3 ORIGIN CHECK V1 · 2026-12-01

- Griežta HTTPS ir tiksliai sutampančio origin patikra nepakeista. Atmestas tik skaitymo GET status grąžina fiksuotą adreso neatitikimo priežastį, projekto viešą adresą arba OTHER, dvi sutapimo žymes ir diagnostikos versiją. Jokių slaptų reikšmių ar autentifikacijos apėjimo. 13 vietinių Node testų PASS; integracinis build dar nepatvirtintas. Kartu parengta slaptažodžio akytė. Tikroji Cloudflare klaidos priežastis dar nenustatyta.

## V4.0.0-P3 PASSWORD VISIBILITY · 2026-12-01

- Prisijungimo slaptažodžio akytė, 48 px jutiklinis mygtukas, klaviatūros prieiga, pradinis maskavimas, automatinis maskavimas siunčiant formą ir paslepiant puslapį. 6 vietiniai Chromium scenarijai PASS su sintetiniu slaptažodžiu ir imituota forma. Nėra slaptažodžio saugojimo, serverio autentifikacijos pakeitimų ar diegimo. HTTP 503 priežastis dar nepatvirtinta.

## V4.0.0-P3 DIAGNOSTICS TEST FIX · 2026-12-01

- Cloudflare build: 83 PASS, 1 FAIL. Atkartotas statinio testo konfliktas su tiksliais viešais diagnostikos kodais; išimtis tik dviem pilniems kodams, 7 neleistinų pavyzdžių patikros. Autentifikacijos kodas, D1 ir konfigūracija nekeisti. Pilnas naujas build dar nepatvirtintas; tiekėjo žurnalas nerodo konkretaus nepraėjusio testo.

## V4.0.0-P3 LOGIN STAGE DIAGNOSTICS · 2026-12-01

- Atskiri konfigūracijos, bandymų ribojimo, kriptografijos, D1 tapatybės, sesijos ir pirmos paskyros klaidų kodai. Tik fiksuoti kodai, be slaptų reikšmių ar vidinių išimčių. Tuščios schemos skaitymo patikra po teisingų duomenų nepakeičia atominės rašymo apsaugos. 14 vietinių konfigūracijos testų PASS; integraciniai testai įtraukti į build, dar nepaleisti. Tikroji Cloudflare klaidos priežastis dar nepatvirtinta.

## V4.0.0-P3 LOGIN FORM & RUNTIME DIAGNOSTICS · 2026-12-01

- Prisijungimo laukai atrakinami nepriklausomai nuo parengties; tik siuntimo ir pradinės užklausos metu ribojamas mygtukas. Serverio sesijos, adresų patikra, ribojimas ir D1 išlieka. Atvaizduojami tik leistini klaidų kodai, užklausos turi 8 s ribą, automatinio POST pakartojimo nėra.
- 9 Chromium scenarijai su imituotais atsakymais ir 7 izoliuoti Node regresiniai testai PASS; kliento failų atitiktis patikrinta pagal Git objektų SHA. Ankstesnis Preview build: 59 PASS. Naujo kandidato pilnas build ir tikras Cloudflare prisijungimas dar nepatvirtinti. Jokių diegimų ar D1 pakeitimų.

## V4.0.0-P3 ADMIN LOGIN V2 · 2026-12-01

- Cloudflare ADMIN_USERNAME ir ADMIN_PASSWORD, be Resend pirmojo administratoriaus kvietimo. D1 atominis tuščios schemos bootstrap, ribojimas, serverio sesijos ir esamos rolės. 9 vietiniai tiksliniai testai PASS; pilna Preview integracija, tikri duomenys ir LIVE laukia atskirų patvirtinimų.

## V4.0.0-P3 SIMPLIFIED ADMIN V1 · 2026-12-01

- Vienas pirmojo administratoriaus kvietimas, KDF patikra prieš tapatybės įrašymą, vienkartinė aktyvavimo nuoroda, slaptažodžio nustatymas ir prisijungimas. Rankinis PROBE pašalintas. Resend, Preview ir realus aktyvavimas dar laukia patvirtinimo.

## V4.0.0-P3.2.2 · 2026-12-01

- Laikinas HTTPS Preview kriptografijos diagnostikos puslapis. Tik esamas PROBE endpoint, trumpalaikis kodas, jokių cookies, body, saugojimo naršyklėje ar automatinio pakartojimo. 8 izoliuoti kliento kodo scenarijai PASS, 6 Node testai įtraukti į build. Serverio KDF ir autentifikacija nepakeisti, runtime dar nepatvirtintas. Preview, konfigūracija ir leidimai tik po atskiro patvirtinimo.

## V4.0.0-P3 · 2026-12-01

- D1 autentifikacijos, sesijų, savininko vienkartinio provision ir kvietimo kandidatas. 46 vietiniai testai, 0 klaidų; build PASS. Autentifikacija ir kvietimų siuntimas pagal numatymą išjungti. Cloudflare KDF/HTTP ir Resend parengtis dar nepatvirtinta. Jokių realių paskyrų ar laiškų.

## V4.0.0-P1 · 2026-12-01

- Nauja izoliuota Cloudflare-native PWA šaka; minimalus prisijungimo ekranas, ekologinio namo SVG, D1 TEST sveikatos API. Autentifikacija dar neaktyvi. Be npm priklausomybių. Preview ir paskyros tik po atskiro patvirtinimo.

## Chronologija
| Data | Versija | Esmė | GitHub |
|---|---|---|---|
| 2026-10-29 | **Švari Aplinka V2.3.26** – neprivaloma personalo grupė ir pareigų kategorija | „Nepasirinkta“ tiek personalo grupėje, tiek pareigose; pasirinkimai išsaugomi, o nereikalingos bendros etiketės kortelėje paslepiamos. Originalios pareigos, darbo kodai, datos ir istorija išsaugomos. Vidinis darbo organizavimo vaidmuo ir Supabase teisės nekeičiami. | [V2.3.26 PR](https://github.com/deoxesinfo/svari-aplinka-pwa/pulls) |
| 2026-10-29 | **Švari Aplinka V2.3.25** – personalo kodai ir tikslios pareigos | Darbuotojo kodo ir tikslaus pareigų pavadinimo laukai, paieška, redagavimas ir rodomas kodas išsaugant pradinius nulius. Darbo pradžia ir laikotarpių istorija išlaikoma. 11 realių darbuotojų duomenų importuojami tik į privatią Supabase duomenų bazę, niekada neįrašomi į GitHub. Archyvas nekeičiams. | [V2.3.25 PR](https://github.com/deoxesinfo/svari-aplinka-pwa/pulls) |
| 2026-10-20 | **Švari Aplinka V2.3.24** – vienodos puslapių antraštės | Visuose pagrindiniuose ir papildomuose programėlės puslapiuose antraštė su „Pranešimai“ vienoje eilutėje pagal „Apžvalgos“ pavyzdį. Bendras `PageHeader`, veiksmai žemiau antraštės, ilgų pavadinimų pritaikymas iPhone. Jokių Supabase, R2 ar darbų duomenų pakeitimų; vizualinis iPhone patikrinimas likęs. | [V2.3.24 šaka](https://github.com/deoxesinfo/svari-aplinka-pwa/tree/feat/sa-v2324-unified-page-header) |
| 2026-10-19 | **Švari Aplinka V2.3.12** – R2 2000 px klaidos taisymas | PWA siunčia iki 2000 px, Worker dabar palaiko iki 2000 px vietoj 1600. Failo dydžio, GPS, organizacijos ir 15 nuotraukų ribos nesikeičia. Senų nuotraukų metaduomenys išsaugoti. Saugyklos valymo funkcija neatidaroma be naujo patvirtinimo. | GitHub PR V2.3.12 |
| 2026-10-19 | **Švari Aplinka V2.3.11** – nuotraukų kokybė | Adaptyvus 2000 / 1800 / 1600 px WebP/JPEG, failo dydžio kontrolė, iPhone JPEG atsarginis variantas; Worker fotografijos audito įkėlėjo ID. Mokamų Google Places API nepridėta. | PR V2.3.11 |
| 2026-10-19 | **Švari Aplinka V2.3.10** – darbai ir GPS be laiko limitų | Nauji Šiandien / Atlikti / Visi darbai skirtukai, atliktų datos filtrai; GPS patikra fotografuojant ir užbaigiant, **be sesijų ir laikmačio**, 30/50/100 m; iOS/Android leidimų patikra, R2 serverio laikas ir tikslus nuotraukų dubliavimas, ribotos darbuotojų teisės. | GitHub PR #7 |
| 2026-10-19 | V2.2.10 – R2 Worker 500 klaidos taisymas | Pagal gyvą Cloudflare žurnalą nustatyta Supabase užklausų `redirect: error` sukeliama `TypeError`. Gyvas Worker be nuotraukų patvirtino `manual` režimą (HTTP 200). Pakeista į `redirect:manual`, tikri 3xx atmetami, JWT į kitą domeną neperduodamas. Laikina vieša diagnostika pašalinta, Supabase ir R2 duomenys nekeičiami. | GitHub branch `fix/r2-worker-supabase-egress-20261019` |
| 2026-10-19 | V2.2.9 – iPhone/R2 fotografavimo pataisa | Kamera iPhone naudoja patikimesnį JPEG kodavimą, papildomas nuotraukos dekodavimo atsarginis kelias; PWA rodo tikrą nuotraukos įkėlimo API kodą, o nesėkmės atveju automatiškai netęsia kelių failų siuntimo. Worker turi saugų etapinių klaidų registravimą. Realus įkėlimas dar nepatvirtintas. | GitHub branch `fix/r2-mobile-upload-error-20261019` |
| 2026-10-19 | V2.2.8 – R2 darbų nuotraukos | Paruoštas privatus Worker API su vieno administratoriaus / organizacijos / darbo apribojimu, dvigubu išjungimu ir atomarine R2 vienkartine rezervacija; papildyti lygiagrečių užklausų ir klaidų testai. Worker apsaugota versija `9b272de5` jau paskelbta išjungtais įkėlimais; PWA DRAFT paruoštas tik specialiu build flag vienam darbui, pagal nutylėjimą išjungtas; sukurtas atskiras minimalus administratoriaus piloto ekranas ir GitHub Pages workflow šablonas kitai repo. Jokio pagrindinės PWA Deploy ar naujų Supabase pakeitimų. Vėliau Cloudflare Worker atnaujintas per API su abiem įkėlimo saugikliais OFF ir etapine klaidų diagnostika; laikinas ES R2 objekto rašymas/skaitymas/trynimas – PASS. Tikro nuotraukos įkėlimo rezultatas dar nepatvirtintas. | [DRAFT PR #4](https://github.com/deoxesinfo/svari-aplinka-pwa/pull/4) |
| 2026-10-19 | V2.2.7 | Kompaktiškos desktop darbų kortelės: „Važiuoti“ ir rodyklė vienoje horizontalioje juostoje, be papildomo apatinio tarpo; mobilus vaizdas nekeistas; regresinis testas. | [PR #3](https://github.com/deoxesinfo/svari-aplinka-pwa/pull/3) |
| 2026-10-19 | V2.2.6 | Visuose puslapiuose, naudojančiuose JobRow darbo kortelę, desktop (lg) „Važiuoti“ perkeltas į balto konteinerio vidų, dešinį apatinį kampą. Mobilioji versija nepakeista. Pridėtas regresinis testas. | [PR #2](https://github.com/deoxesinfo/svari-aplinka-pwa/pull/2) |
| 2026-10-19 | V2.2.5 | Pabaigos data pasirenkama ir aktyviam darbuotojui, išvaloma X; sutvarkytas datos teksto lygiavimas iPhone; darbo redagavimo modalo horizontalaus slinkimo ribos ir mygtukų tarpai. | [a284463d](https://github.com/deoxesinfo/svari-aplinka-pwa/commit/a284463d) · [eb29a824](https://github.com/deoxesinfo/svari-aplinka-pwa/commit/eb29a824) |
| 2026-10-19 | V2.2.4 | Vienodo pločio/aukščio „Dirba nuo“ ir „Darbo pabaigos data“ laukai, X pabaigos datai išvalyti ir tuščiai reikšmei išsaugoti, 16 px tarpas tarp „Išsaugoti“ / „Atšaukti“ personalo formoje. Standartinis iOS kalendorius paliktas. | [6cc56c49](https://github.com/deoxesinfo/svari-aplinka-pwa/commit/6cc56c49) · [2e935383](https://github.com/deoxesinfo/svari-aplinka-pwa/commit/2e935383) |
| 2026-10-19 | V2.2.3 | Adresų Swipe (archyvas / atkūrimas / redagavimas / minkštasis trynimas); sustabdomas naujų darbų generavimas ir paslepiami būsimi neatlikti darbai, neprarandant istorijos; nebaigtų darbų archyvavimas; nuotraukų valdymas tik Darbuotojo Redaguoti formoje. R2 neliečiama. | [30eb6c41](https://github.com/deoxesinfo/svari-aplinka-pwa/commit/30eb6c41) · [67810586](https://github.com/deoxesinfo/svari-aplinka-pwa/commit/67810586) · [bf991dd7](https://github.com/deoxesinfo/svari-aplinka-pwa/commit/bf991dd7) · [095f2eb3](https://github.com/deoxesinfo/svari-aplinka-pwa/commit/095f2eb3) |
| 2026-10-19 | V2.2.2 | Swipe-left darbų veiksmai, atliktų darbų archyvavimas / grąžinimas, administratoriaus patvirtintas minkštasis ištrynimas, laiko X, administratoriaus A4 su automatiniais durų kodais, personalo kortelių UX | [28882530](https://github.com/deoxesinfo/svari-aplinka-pwa/commit/28882530) · [2d244078](https://github.com/deoxesinfo/svari-aplinka-pwa/commit/2d244078) · [a6e56a68](https://github.com/deoxesinfo/svari-aplinka-pwa/commit/a6e56a68) · [57417756](https://github.com/deoxesinfo/svari-aplinka-pwa/commit/57417756) · [8d7b04ef](https://github.com/deoxesinfo/svari-aplinka-pwa/commit/8d7b04ef) · [89a28316](https://github.com/deoxesinfo/svari-aplinka-pwa/commit/89a28316) |
| 2026-10-18 | V2.2.1 | Darbuotojo dienos/savaitės/mėnesio filtras bendrame kalendoriuje, A4 savaitės/mėnesio spausdinimas (durų kodai tik administratoriui pažymėjus ir patvirtinus), 16 px tarpai tarp priskyrimo formos mygtukų; iPhone datos valdiklis nepakeistas. | [92993a61](https://github.com/deoxesinfo/svari-aplinka-pwa/commit/92993a61) · [5c378205](https://github.com/deoxesinfo/svari-aplinka-pwa/commit/5c378205) · [8afb8740](https://github.com/deoxesinfo/svari-aplinka-pwa/commit/8afb8740) · [6af6724e](https://github.com/deoxesinfo/svari-aplinka-pwa/commit/6af6724e) · [125fc382](https://github.com/deoxesinfo/svari-aplinka-pwa/commit/125fc382) · [8f9db87d](https://github.com/deoxesinfo/svari-aplinka-pwa/commit/8f9db87d) · [69fb4838](https://github.com/deoxesinfo/svari-aplinka-pwa/commit/69fb4838) · [3e351c35](https://github.com/deoxesinfo/svari-aplinka-pwa/commit/3e351c35) |
| 2026-10-18 | V2.1 | Priskyrimai iš adreso, darbuotojas iš Personalo, dvi valymo rūšys ir savaitės dienos, vienkartinis / nuolatinis, transportas, nuolatinis bilietas; Supabase 4 sav. darbų generavimas be dublikatų, susiejimas darbuotojų skiltyje. Be R2 ir papildomų funkcijų. | [e9e914ec](https://github.com/deoxesinfo/svari-aplinka-pwa/commit/e9e914ec) · [320e545d](https://github.com/deoxesinfo/svari-aplinka-pwa/commit/320e545d) · [b19d46ce](https://github.com/deoxesinfo/svari-aplinka-pwa/commit/b19d46ce) · [18d00799](https://github.com/deoxesinfo/svari-aplinka-pwa/commit/18d00799) |
| 2026-10-18 | V2.0.9 | Maps URL testo pataisa ir V2.0.4–V2.0.8 ataskaitų galutinis suvedimas | Šiame etape |
| 2026-10-18 | V2.0.8 | GPS žymeklio rodymas po geokodavimo, vienkartinė automatinė paieška įjungus apsaugą, Google Maps nuorodų testai | [e5c5578c](https://github.com/deoxesinfo/svari-aplinka-pwa/commit/e5c5578c) |
| 2026-10-18 | V2.0.7 | GPS patikra prie fotografavimo, 10 min galiojimas, užraktas; R2 debesijos įkėlimas vis dar išjungtas | [89c2bef3](https://github.com/deoxesinfo/svari-aplinka-pwa/commit/89c2bef3) |
| 2026-10-18 | V2.0.6 | GPS apsauga adreso formoje, vietos patvirtinimas žemėlapyje, paveldėjimas darbams ir Google Maps vietos nuoroda | [a646fd7e](https://github.com/deoxesinfo/svari-aplinka-pwa/commit/a646fd7e) |
| 2026-10-18 | V2.0.5 | Adreso GPS žymeklio parinkiklio modulis, Photon paieška pagal mygtuką, tikslus OSM žemėlapis ir patvirtinimo logika. Komponento integravimas tęsiamas. | [916b5425](https://github.com/deoxesinfo/svari-aplinka-pwa/commit/916b5425) |
| 2026-10-18 | V2.0.4 | Adresų kortelių išdėstymas, Maps vietos ikona, formos padding, slaptažodžio rodymo akis | [f472074e](https://github.com/deoxesinfo/svari-aplinka-pwa/commit/f472074e) |

| 2026-10-18 | V2.0 – etapas / QA | V1.7–V2.0 etapų sąrašas, įgyvendintų funkcijų ribos, tikrintini telefonų bandymai, R2 atidėta kitam kartui | [Ataskaita](./PWA_ETAPU_ATASKAITA_2026-10-18.md) |
| 2026-10-18 | V1.8.2 | Rankinis JSON eksportas iš Supabase duomenų; atkūrimas ir nepriklausomos kopijos dar neįdiegtos | [ca3aca60](https://github.com/deoxesinfo/svari-aplinka-pwa/commit/ca3aca60) |
| 2026-10-18 | V2.0.3 | Vienkartinė GPS patikra darbo kortelėje, leidimo ir tikslumo tikrinimas, išimtis su priežastimi, užbaigimo apsauga; telefonų testai liko | [00bb5d85](https://github.com/deoxesinfo/svari-aplinka-pwa/commit/00bb5d85) |
| 2026-10-18 | V2.0.2 | Objektų GPS koordinatės, darbo GPS jungiklis (OFF), 30/50/100 m, tikslumo skaičiavimas, užbaigimo apsauga, admin išimtis. Įrenginių testai dar laukia. | [0ea0ff5d](https://github.com/deoxesinfo/svari-aplinka-pwa/commit/0ea0ff5d) |
| 2026-10-18 | V2.0.1 | GPS atstumo ir tikslumo algoritmas, pasirinktinio darbo GPS duomenų tipai, automatiniai testai; UI dar ruošiama | [52d954eb](https://github.com/deoxesinfo/svari-aplinka-pwa/commit/52d954eb) |
| 2026-10-18 | V1.9.1 | Pranešimų varpelis, neperžiūrėtų skaičius, Supabase pranešimų istorija ir perskaitymo žyma. Push telefone dar neveikia. | [5b1aaac7](https://github.com/deoxesinfo/svari-aplinka-pwa/commit/5b1aaac7) |
| 2026-10-18 | V1.8.1 | Duomenų pakeitimų istorija, filtrai pagal datas, 100 įrašų puslapiai, CSV eksportas; ilgalaikės kopijos dar neparuoštos | [fa68e41d](https://github.com/deoxesinfo/svari-aplinka-pwa/commit/fa68e41d) |
| 2026-10-18 | V1.7.7 | Bendrų Supabase duomenų atnaujinimas, saugus nuotraukų atidėjimas iki R2, išjungtas DEMO trynimas; Build dublikato taisymas | [e216a75f](https://github.com/deoxesinfo/svari-aplinka-pwa/commit/e216a75f) · [ebec116c](https://github.com/deoxesinfo/svari-aplinka-pwa/commit/ebec116c) |
| 2026-10-18 | V1.7.6 | Privalomas Auth patikrinimas, Supabase įmonės duomenys vietoje DEMO; įrašymo eilė, išsaugojimo klaidų rodymas. R2, GPS ir daugiaįrengininiai testai dar laukia. | [95cf4de1](https://github.com/deoxesinfo/svari-aplinka-pwa/commit/95cf4de1) |
| 2026-10-18 | V1.7.5 | Supabase atskirtų įmonės duomenų skaitymo/rašymo adapteris ir testai; DEMO migracijos nėra, perjungimas dar neaktyvus | [d3804ec4](https://github.com/deoxesinfo/svari-aplinka-pwa/commit/d3804ec4) |
| 2026-10-18 | V1.7.4 | Prisijungimo langas be kairiojo meniu ir DEMO juostos; paskyros grįžimas į apžvalgą. Tik UI, be duomenų migracijos. | [6ec8e700](https://github.com/deoxesinfo/svari-aplinka-pwa/commit/6ec8e700) |
| 2026-10-18 | V1.7 – 3 etapas | Patvirtinta Auth paskyra, susieta su „Švari Aplinka“ ir suteiktos aktyvios administratoriaus teisės; RLS patikra, atviras Auth slaptažodžių saugumo perspėjimas | [488c2fb0](https://github.com/deoxesinfo/svari-aplinka-pwa/commit/488c2fb0) |
| 2026-10-18 | V1.7 – 2 etapas | Paruošta pirma administratoriaus paskyra privačioje Supabase lentelėje (be aktyvių teisių), pakvietimo slaptažodžio nustatymas ir atkūrimo pataisa. Laukiama Supabase Auth kvietimo. | [89e01778](https://github.com/deoxesinfo/svari-aplinka-pwa/commit/89e01778) |
| 2026-10-18 | V1.7 – 1 etapas | Supabase 10 lentelių, RLS, 2 perspėjimų pataisa, papildomas tenant saugumas ir debesijos peržiūra; paruoštas neprivalomas login | [b4757ad5](https://github.com/deoxesinfo/svari-aplinka-pwa/commit/b4757ad5) · [ac77a5c0](https://github.com/deoxesinfo/svari-aplinka-pwa/commit/ac77a5c0) |
| 2026-10-18 | V1.6 | Darbuotojų DEMO foto avatarai, galerijos mastelio atstatymas, diagramų kalendoriai ir Compare, Supabase read-only auditas | [18869926](https://github.com/deoxesinfo/svari-aplinka-pwa/commit/18869926) · [098bf2a2](https://github.com/deoxesinfo/svari-aplinka-pwa/commit/098bf2a2) · [84522661](https://github.com/deoxesinfo/svari-aplinka-pwa/commit/84522661) · [888c934d](https://github.com/deoxesinfo/svari-aplinka-pwa/commit/888c934d) |
| 2026-10-18 | V1.5 | Pareigų pasirinkimas; personalo archyvas, sugrįžimo istorija, kaitos diagrama ir skelbimų nuorodos | [1717d08d](https://github.com/deoxesinfo/svari-aplinka-pwa/commit/1717d08d) · [5ea976cb](https://github.com/deoxesinfo/svari-aplinka-pwa/commit/5ea976cb) · [14e7d8a6](https://github.com/deoxesinfo/svari-aplinka-pwa/commit/14e7d8a6) · [48c58e0c](https://github.com/deoxesinfo/svari-aplinka-pwa/commit/48c58e0c) |
| 2026-10-18 | V1.4 | Prioritetinių namų žymėjimas adresų ir darbų kortelėse, filtravimas | [5b9f2411](https://github.com/deoxesinfo/svari-aplinka-pwa/commit/5b9f2411) |
| 2026-10-18 | V1.3 | Personalo registras, vadybininkų paskyrimai, objektų statusai, analitika | [d2dc0ad2](https://github.com/deoxesinfo/svari-aplinka-pwa/commit/d2dc0ad2) · [d0509731](https://github.com/deoxesinfo/svari-aplinka-pwa/commit/d0509731) |
| 2026-10-18 | V1.2 | Google Maps maršrutas, 15 nuotraukų darbui | [1c816758](https://github.com/deoxesinfo/svari-aplinka-pwa/commit/1c816758) |
| 2026-10-18 | V1.1.2 | Foto galerijos rodyklės, valymo kartai per savaitę | [d6ee4ea0](https://github.com/deoxesinfo/svari-aplinka-pwa/commit/d6ee4ea0) · [1f07fceb](https://github.com/deoxesinfo/svari-aplinka-pwa/commit/1f07fceb) |
| 2026-10-18 | V1.1.1 | Atidaromas universalus darbo langas iOS/Android/naršyklėje, testai | [1799c659](https://github.com/deoxesinfo/svari-aplinka-pwa/commit/1799c659) |
| 2026-10-18 | V1.1 | Darbo detalės, pastabos, foto, užbaigimas ir „Prieš / Po / Problema“ | [d57d6eb0](https://github.com/deoxesinfo/svari-aplinka-pwa/commit/d57d6eb0) |
| 2026-10-18 | V1.0 | Adresai, darbai, kalendorius, nuotraukos, istorija, patikrinimai | [1eecabc1](https://github.com/deoxesinfo/svari-aplinka-pwa/commit/1eecabc1) · [1397681f](https://github.com/deoxesinfo/svari-aplinka-pwa/commit/1397681f) |
| 2026-10-18 | V0.2 | Savarankiška PWA ir GitHub Pages publikavimas | [4159beca](https://github.com/deoxesinfo/svari-aplinka-pwa/commit/4159beca) |
| 2026-10-18 | V0.1 | Atskira repozitorija, Lovable kodo perkėlimas į GitHub | [d034f4d9](https://github.com/deoxesinfo/svari-aplinka-pwa/commit/d034f4d9) |
| 2026-10-14 | Idėja | Vidinė PWA darbų sekimui, adresams, nuotraukoms, pastaboms | Pokalbio planas (ne GitHub komitas) |

## Tolimesni darbai (neįgyvendinta)
- Atskiras Supabase projektas, prisijungimai ir teisių atskyrimas (admin, vadybininkas, darbuotojas).
- Saugūs pranešimai telefone ir užduočių paskyrimas prisijungusiems naudotojams.
- Privati nuotraukų saugykla debesyje su prieigos kontrole.
- Inventoriaus, automobilių, kuro ir draudimų apskaita.
- Analitikos plėtra bei ataskaitų eksportas; pajamos nėra dabartinis prioritetas.

## Pakeitimų žurnalo taisyklė
1. Kiekvieną naują patvirtintą funkciją ar pataisą įrašyti **data → versija → kas pakeista → GitHub įrašas**.
2. Programėlėje rodyti įrašus nuo naujausio iki seniausio; ankstesnių įrašų neištrinti.
3. Nesakyti, kad planuojama funkcija jau veikia. Planuojamus darbus laikyti atskirai.
4. Niekada neįrašyti tikrų darbuotojų asmens duomenų ar durų kodų į žurnalą.
5. Kol nėra Supabase, pats žurnalas yra bendras visiems, o darbų ir nuotraukų įrašai lieka konkrečiame įrenginyje.

## Nuolatinis įrašymo procesas
Visi nauji patvirtinti pakeitimai privalomai įrašomi lietuviškai į `src/lib/changelog.ts` (programėlė) ir šį failą (GitHub) pagal [AGENTS.md](./AGENTS.md) taisyklę. Istoriniai darbuotojų įrašai netrinami, o archyvuojami.

## V1.6 Supabase auditas
Naujas Švari Aplinka PWA projektas patikrintas tik skaitymui. Projektas ACTIVE_HEALTHY, public lentelių nėra. Security Advisor nustatė, kad public.rls_auto_enable() (SECURITY DEFINER) turi vykdymo teises anon ir authenticated. Duomenų bazės taisymai, autentifikacija, sinchronizavimas ir push neatlikti. [Saugumo patikra](./SUPABASE_SAUGUMO_PATIKRA.md).

## V2.1 vykdymo ribos
Darbuotojo priskyrimas veikia pagal esamo Personalo įrašo ID, nepriklausomai nuo to, ar jis turi atskirą prisijungimą. Individualūs pranešimai gaunami tik vėliau susiejus Auth vartotoją. Nuolatinės užduotys generuojamos į kalendorių artimiausioms 4 savaitėms ir papildomos, kai atidaroma / atnaujinama PWA. Jei niekas neprisijungia, serveris be papildomo planavimo automatiškai naujų datų nekuria. Priskyrimų keitimas, automobilio pasirinkimas ir kitos papildomos funkcijos atidėtos – pagal vartotojo prašymą nedarėme sudėtingesnės sistemos. Cloudflare R2 neprijungta.


## V2.2.1 ribos ir sekantys etapai
- A4 spausdinamas tik vieno administratoriaus pasirinkto darbuotojo savaitės ar mėnesio grafikas. Konfidencialūs durų kodai pagal nutylėjimą neįtraukiami.
- V2.1 pasikartojančios užduotys generuojamos artimiausioms 4 savaitėms. Mėnesio peržiūroje ar spausdinime toliau už šio lango dar neparuošti darbai neatsiras, kol nebus sugeneruoti. Jokio naujo foninio generatoriaus V2.2.1 nepridėta.
- Standartiniai iPhone datos/laiko valdikliai nepakeisti.
- Atskiros darbuotojų Auth paskyros ir papildoma kalba perkeltos į „Būsimi darbai“; Cloudflare R2 lieka atskiram etapui.

## V2.2.2 techninės ribos
- Darbų archyvas matomas „Darbai“ skiltyje, o darbus iš jo galima grąžinti. Archyvuoti įrašai lieka istorinei analitikai; aktyviame kalendoriuje nėra rodomi.
- „Ištrinti“ šiame etape reiškia pažymėti `deletedAt` ir neberodyti; įrašas **nešalinamas fiziškai**, kad išsaugotume auditą ir periodinių darbų generatorius nekurtų tos pačios datos iš naujo. Šis veiksmas reikalauja administratoriaus vaidmens. Duomenų apsaugos ištrynimo prašymai yra atskira procedūra.
- Pasikartojančio grafiko pradžios laikas išvalomas mygtuku X; reikšmė tampa `null`. iPhone standartinis laiko pasirinkimo valdiklis nekeičiamas.
- A4 grafikas su durų kodais į DOM įtraukiamas tik po administratoriaus rolės patikros paspaudus „Spausdinti“. Šis lapas konfidencialus; spausdintą kopiją perduoti tik įgaliotam gavėjui.
- Tikri swipe gestai, iPhone spausdinimo valdiklis bei duomenų sinchronizavimas tarp įrenginių dar reikalauja realaus įrenginio E2E bandymo.

## V2.2.3 veikimo ribos
- Atlikti adresų archyvavimo, atkūrimo ir minkšto trynimo veiksmai **nepašalina** susijusių darbų, nuolatinių grafikų, nuotraukų metaduomenų ar jų istorijos. Pastarieji lieka auditui; tai nėra GDPR fizinio ištrynimo procedūra.
- Archyvuojant adresą, `status` tampa `sustabdytas` ir V2.1 darbų generatorius neprideda naujų užduočių. Iki archyvavimo sugeneruoti būsimi neatlikti darbai pažymimi archyvuotais ir atkuriami tik su adresu. Istorinis darbuotojo atlikimas lieka analitikoje.
- Ištrintas adresas nebeatkuriamas per programėlę; susijusių įrašų ryšiai ir nuotraukos išsaugoti. Prieigos teisė prieš naikinimą tikrinama administratoriaus Supabase narystėje.
- Darbuotojų nuotraukas redaguoti galima tik esamame Redaguoti dialoge, nuotraukų R2 vis dar neatverta.
- V2.2.3 patikrinti statiniai Build ir automatiniai testai. Tikras iOS/Android gestų, Supabase kelių įrenginių ir serverio grafiko generavimo E2E bandymas lieka praktinei peržiūrai.

## V2.2.4 pastabos
- Darbo pabaigos data nebėra privaloma net tada, kai profilio būsena „Nebedirba“ – jei tikros datos nėra, istorija ją žymi kaip nežinomą. Ankstesni laikotarpiai išsaugomi; datos neišgalvojamos.
- Mygtuko X paspaudimas pašalina tik formos datą; Supabase įrašas pasikeičia tik paspaudus „Išsaugoti“.
- Reaguojantis datos laukų išdėstymas pritaikytas mobiliajam Safari, naudojami standartiniai `input[type=date]` valdikliai.
- R2, GPS, Auth ir kitos sistemos nekeičiamos. Realiam iPhone vaizdo įvertinimui reikalingas bandymas įrenginyje.

## V2.2.5 testavimas ir ribos
- Darbuotojo pabaigos data redaguojama nepriklausomai nuo būsenos. Aktyvus darbuotojas lieka aktyvus tol, kol atskirai pakeičiama jo būsena; ištrynus datą X ir išsaugojus, pabaigos data lieka nenurodyta.
- Darbo formos dialogas ribojamas `100dvw - 1.5rem` pločiu, turi `overflow-x: hidden` ir `overflow-y: auto`, o vidiniai laukai turi `min-width:0` ir `max-width:100%`. Realų iPhone Safari horizontalaus gestų slinkimo elgesį dar reikia patikrinti įrenginyje.
- Testų rinkinys patikrina datos pasirinkimą, X išvalymą, simetriškus laukų matmenis ir darbo modalo CSS ribas. Standartinis iOS datos pasirinkimo kalendorius nepakeistas.
- Supabase, R2, GPS, darbuotojų paskyros ir kitos funkcijos nekeičiamos.


## 2026-12-02 – V4.2-P5 (izoliuotas kandidatas)
- Prijungti darbo fotografavimo, WebP/JPEG, privataus sąrašo, pilno vaizdo, 15 vietų, administratoriaus šiukšliadėžės/atkūrimo ir saugyklos D1 statistikos komponentai.
- Darbuotojai/vadybininkai: tik priskirtas darbas, atitinkamos jobs/photos teisės; darbuotojui tik jo paties nuotraukos. Serveris pakartotinai tikrina prieigas.
- Iš naujo naudojami tie patys apdoroti baitai ir requestId nepatvirtintam įkėlimui atvertame lange. Automatinio fizinio R2 trynimo nėra.
- TEST šaka feat/sa-v4-photo-ui; tiksli Preview origin https://feat-sa-v4-photo-ui.svari-aplinka-pwa.pages.dev. Reikalingas atskiras Preview konfigūracijos ir diegimo patvirtinimas. Production core/staff aktyvavimas, lockfile ir 0008 atskiri etapai. Be Resend.


### 2026-12-11 — V4.5.75 ongoing candidate: audited account preview pagination
- Existing admin-only preview now supports explicit next/first page, max 100 records, same authorized scope and fresh audit per read; no polling or impersonation.
- 13 exact-source command checks and 6 synthetic SQLite generated-query checks passed; full suite, actual app preview, Analytics bridge and provider Build still pending. No migration, new Connection, grant changes or deployment. LIVE remains untouched.


### 2026-12-11 — V4.5.75 Cloud Resource Monitor V1.1 ONLY (TEST pataisymas)
- Savininko TEST patikra: 13/20 PASS, PUSH ir laiptinių išskleidimo patikra atidėta; adresų kortelių papildomas pakeitimas atšauktas. Tik monitoringo pateikimas.
- Faktinė Preview konfigūracija: SA_V4_MEDIA_PREVIEW_ENABLED=false, SA_V4_MEDIA_SCHEMA_READY=false. Production atitinkami flag true. Esamas MEDIA_DISABLED / schema gate paliktas, be schema/teisių pakeitimų. Aiškios būsenos vietoje bendros klaidos.
- Kompaktiškos dienos/mėnesio/talpos ribos, realių saugyklos matavimų ir Free orientyrų atskyrimas; D1 vienos DB orientyras, R2 dabartinis dydis nėra GB-month. Faktinė paskyros Analytics neprijungta: esama DC autorizacija veikia (HTTP 200), bet PWA neturi saugaus esamo ryšio. Jokios naujos jungties ar slaptų raktų.
- Ankstesnis TEST cc14285f-2baf-4104-9e6f-c73d036300a4: provider verified, 1090 automatinių testų; naujas SHA dar netestuotas Cloudflare. 0 migracijų, duomenų, nustatymų ar kitų funkcijų pakeitimų.


## V4.5.101 — SMART UNIVERSAL SYSTEM UPDATE — development checkpoint (not released)
- Shared table presentation, range attendance command and atomic revision-checked attendance write; early completion candidate records actual date separately.
- Typed assignment row fallback, duplicate-visit conflict details, central address archive navigation and single-address reversible archive Undo.
- Read-only audit identified a genuine service assignment mismatch; no live rows were changed. Restore target was found active, no speculative restoration. Further acceptance checks and existing incorrect assignment correction remain pending; no build, regression execution or deploy was started.

- Continuation: occurrence-aware plan matching; separate employee/time/entrance visit forecasts; atomic range selection with one latest-event query; permission-scoped early-completion access, centralized archive routes and regression fixtures. Build/TEST not started. Existing incorrect production assignment remains unchanged and requires safe operator correction; forecasts without actual job records are not completed by inventing records. Personnel rehire is not a generic Undo because it has employment/account side effects.

- TEST build 154bc1fe: three static regression failures from shared selector migration and notification duration. Preserve normal 3-second toast and bounded 10-second Undo; keep row highlights geometry-neutral; update existing regression assertions to shared classes and guarded single-cell click. No LIVE changes.


## 2026-12-26 — V4.5.109 SMART UX — code-only TEST checkpoint
- Seven changes: drop redundant planning footer link; quick job camera and existing capture panel; short Redaguoti; shared notes history and count; own-person default; bounded in-memory back/forward. Canonical job outcome APIs, proof checks, table calculations, historical records and photo identifiers unchanged.
- DATA PROTECTION FIRST preflight: LIVE V4.5.108 Git 5f9936f4184743225a1965d2d5731e7153b269e0, Pages 7c9b65db-d72e-4b3b-8cae-9a77621c58f3; older success 7c611d77-0d94-4160-a559-e368b31d736c. TEST and Production D1 and R2 identities distinct; TEST PUSH/scheduler/purge disabled; automatic Git builds off. Provider D1 usage read succeeded, 22,111 reads / 10 writes account-wide at observation (not a billing-tier verification). No D1/R2 writes, schema changes, credentials or provider settings. Staff eligibility returns only the self person identifier from existing verified query, no extra query/rights. Rollback code-only to previous verified deployment, retain all latest data.
- Acceptance remains pending: exact SHA build, real admin/manager/worker TEST, mobile/desktop, completion → both tabelis projections, photo selection/upload and pending safety, notes count/history, navigation and permission checks. No build or LIVE release claimed at checkpoint.
 - Code-only preflight: 17 pure JS checks passed (bounded history, own-person identity and release source); no Cloudflare build or runtime acceptance yet.
