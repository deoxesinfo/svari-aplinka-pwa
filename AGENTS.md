# Švari Aplinka PWA – kūrimo taisyklės

## MAX TWO OWNER APPROVALS V1.1 – 2026-12-08 (savininko privaloma taisyklė)

Tikslas: vienam įprastam ŠA atnaujinimų paketui NE DAUGIAU KAIP DU savininko patvirtinimai: `MASTER TEST APPROVE` ir `MASTER LIVE APPROVE`. Tai yra vartotojo sąveikų, o ne build trukmės optimizavimas. Ši taisyklė patikslina SMART FAST RELEASE V1.0; saugumo ribos nekeičiamos.

- Visi FAST / STANDARD pakeitimai viename pakete. Jokio papildomo bendro FINAL APPROVE, jokio atskiro APPROVE INFRA ar EXECUTE INFRA, jei žingsnį galima atlikti esamu dc_release_stage. PLAN, VERIFY, status, audit, patvirtinto manifesto tęsimas ir leidžiami retry nėra nauji savininko patvirtinimai. Neišgalvoti savininko frazės; nesuteikti sau leidimų.
- Pradžioje tikrinti `dc_infrastructure_change` status mode=universal_release, aktualų kanoninį Production, Git SHA, TEST izoliaciją, planuojamų operacijų suderinamumą su dc_release_stage ir rollback. Jei paprastas kodo pakeitimas įmanomas be DDL / DC kodo, rinktis tą kelią. Nevykdyti atskiro DC release dėl ŠA UI. Prieš TEST patvirtinimą iš anksto sudaryti visą numatomą paketą ir įvertinti abu etapus.
- TEST: vienas universal_release preview PLAN tiksliai šakai ir SHA; `dc_release_stage` action=prepare, stage=TEST, plans=[{id,hash}]; jei tinka, įtraukti į leidžiamų kelių sąrašą ribotą retryPolicy (1–3, pagal esamą kontraktą). Savininkas pateikia tik grąžintą MASTER TEST APPROVE digest. Tęsti action=advance su ta pačia fraze, tuo pačiu manifestu ir politika iki verified; laukti provider readback per dabartinį darbą, nesiųsti naujų patvirtinimų dėl pending. Tik patvirtintas build failure leidžia naudoti action=retry pagal pradinį manifestą. Nauja apimtis ar neaiškus rašymas – STOP, jokio aklo retry.
- LIVE: parengti universal_release production PLAN su tiksliai verified Preview SHA ir ID; `dc_release_stage` action=prepare, stage=LIVE, plans=[{id,hash}], testPlan={id,hash}. **NEPERDUOTI baseline ar confirmation į prepare.** Valdiklis pats nuskaitys kanoninį rollback baseline ir grąžins jį su digest. Jei įmanoma, įtraukti esamo kontrakto code-only rollbackPolicy tik kai schema ir duomenys suderinami. Pateikti tik grąžintą MASTER LIVE APPROVE frazę. Po jos perkelti tik validuotą SHA į main, patikrinti HEAD, tada action=advance su tuo pačiu plans, testPlan, grąžintu baseline, confirmation ir ta pačia rollbackPolicy (jei naudota). Tęsti be naujų patvirtinimų iki verified, laikytis visų fail-closed sąlygų.
- Į klaidą `release_stage_prepare_read_only` reaguoti pašalinant nepalaikomus prepare parametrus (baseline, confirmation), o ne pereinant prie atskirų APPROVE / EXECUTE. Patikrinti tikslų įrankio kontraktą. Neprašyti trečio patvirtinimo dėl asistento neteisingos užklausos.
- CRITICAL: prieš teikiant savininkui patvirtinimą tikrinti, ar visos migracijos / operacijos jau palaikomos immutable release-stage manifeste ir ar nėra neparengiamų priklausomybių. Nepalaikomos migracijos (pvz. 0018 valdiklis, jau išleistas) negali būti automatiškai įtrauktos į grant. Jei dviejų patvirtinimų neįmanoma įgyvendinti esamu saugiu mechanizmu, sustoti prieš pirmą patvirtinimą, aiškiai įvardyti vieną blokatorių ir pasiūlyti paprastesnį suderinamą paketą arba vienkartinį valdiklio išplėtimą. Nepradėti 8–9 patvirtinimų grandinės, neapeiti privalomų atskirų autorizacijų. Dviejų patvirtinimų limitas nėra leidimas vykdyti nesuderintas operacijas.
- Baigiamajame įraše nurodyti faktinį savininko patvirtinimų skaičių ir priežastį, jei procesas sustabdytas. Dokumentaciją atnaujinti kartu su kitais darbais, be papildomo diegimo vien dokumentacijai. Neliesti Connections, DNS, kitų klientų, automatinio build konfigūracijos, duomenų ir privalomų saugumo testų.


## SMART FAST RELEASE V1.0 – privaloma mažos rizikos pakeitimų tvarka (2026-12-08)

Ši taisyklė patikslina žemiau esančią FAST RELEASE V4.5.21 ir turi pirmenybę prieš ankstesnius organizacinius nurodymus. Saugumo ir teisių ribos nekeičiamos.

- Prieš programuojant klasifikuoti užduotį: FAST (UI, tekstai, kortelių laukai, filtrai, esamos struktūros pasirinkimai), STANDARD (funkcinė logika, esami API, eksportas), CRITICAL (tikrai būtina schema, autentifikacija, autorizacija, infrastruktūra, destruktyvūs veiksmai).
- MIGRATION LAST. Patikrinti esamą D1 schemą, `data_json` ir kitus jau esančius duomenų modelius, API leidžiamų laukų sąrašus, normalizavimą ir rašymo logiką. Naujas neprivalomas informacinis darbuotojo, objekto ar darbo kortelės laukas paprastai turi būti saugomas esamame JSON, su tipo, ilgio, prieigos ir atgalinio suderinamumo validacija. Nepagrįstas naujos lentelės, stulpelio, migracijos arba DC valdiklio kūrimas draudžiamas. Nenaudoti JSON kaip būdo apeiti autorizaciją, DB vientisumą, tenant izoliaciją ar audito reikalavimus.
- Esamus UI laukus perkelti / pervadinti be DB schemos pakeitimų. Papildomą reikšmę įrašyti per esamą serverio API; nežinomi laukai turi likti nepriimami, jei jie nepatvirtinti. Jokio esamų laukų ar istorijos praradimo. Jautrių laukų neskelbti staff API ar eksportuose pagal nutylėjimą.
- FAST / STANDARD neliesti DC Intelligence repozitorijos, jei esamas API ir Release Manager jau leidžia išleisti pakeitimą. Nereikalauti GPT MCP funkcijos išplėtimo vien dėl PWA ekrano pakeitimo.
- Savininko vienu metu pateikiami pakeitimai sudaro vieną konsoliduotą paketą. Nekurti atskiros versijos / build / patvirtinimo kiekvienam mygtukui ar laukui. Atskirti nebūtiną naują infrastruktūros funkciją nuo paprastų pakeitimų, jeigu ji blokuoja visą paketą; apie apimties pakeitimą pranešti ir gauti savininko sutikimą.
- Naudoti esamą MASTER TEST / MASTER LIVE release stage, kai palaikoma; vienas TEST ir vienas LIVE tam pačiam tiksliam SHA. Bounded TEST retry tik pagal patvirtintą manifestą ir esamus leidžiamus kelius. Nekartoti PASS diegimų, nekurti papildomų infrastruktūros planų iš anksto. Išlaikyti privalomą atskirą LIVE patvirtinimą, kai nurodyta STOP BEFORE LIVE. Nekeisti planų ir neapeiti saugos mechanizmų.
- Vykdyti tik susijusias išankstines patikras, o visus esamus automatinius testus palikti Cloudflare build etape. Fiksuoti faktinį build laiką ir atskirti nuo programavimo / tvirtinimo / provider laukimo. Nenaudoti pažadėtų fiksuotų laiko garantijų.
- Prieš bet kurią CRITICAL migraciją įvardyti konkretų DB invariantą, kurio esama schema negali užtikrinti, ir kodėl paprastesnė realizacija netinka. Jei DDL būtina, išlaikyti atskiras TEST/LIVE DB, patvirtintus planus, backup, readback ir rollback. Jeigu reikia naujo DC valdiklio, tai yra atskiras išimties darbas, ne įprasta kiekvienos kortelės atnaujinimo dalis.
- Naujus laukus per administratoriaus konfigūruojamą kortelės šabloną svarstyti tik kaip atskirai sutartą vienkartinį funkcionalumą. Kol jo nėra, nevadinti laukų konfigūruojamais be kodo. Jei reikės, projektuoti per esamą saugų JSON modelį, su griežtu laukų registru, validacija ir prieigos kontrole.
- NO MICRO BATCH, jokių GitHub Actions, naujų Connections, DNS, mokamų paslaugų ar papildomo deployment vien taisyklei paskelbti. Change Log ir faktinis runtime patikrinimas lieka privalomi.


## FAST RELEASE (V4.5.21) – naujausia darbo tvarka

- Viena savininko užduotis = vienas tikslinis mažos rizikos pakeitimų paketas. Dizainas, tekstai, stilius ir nedideli UI taisymai be schemos, autorizacijos, teisių, PUSH, Scheduler, mokėjimų ar konfigūracijos pakeitimų priskiriami FAST RELEASE. Esant aiškiam leidimui išleisti į LIVE nereikia papildomo bendro FINAL APPROVE; jei buvo sutarta sustoti prieš LIVE, laikomasi to sustojimo.
- Visada pradėti nuo faktinio Production SHA, išsaugoti rollback ID, peržiūrėti diff ir testus, naudoti vieną esamą TEST diegimą, jei jo reikalauja dabartinis DC kanalas, ir vieną tikslų LIVE diegimą. Nekartoti sėkmingų diegimų ar kurti naujų DC valdiklių dėl UI. Privalomų PLAN / APPROVE / EXECUTE / VERIFY reikalavimų neapeiti ir nesujungti be palaikomo autorizavimo mechanizmo.
- Jokio terminalo, GitHub Actions, naujų Connections, DNS, mokamų paslaugų ar automatinio Git diegimo konfigūracijos pakeitimo šiame pakete. Cloudflare automatinio main build įjungimas galimas tik atskirai sutarta, patvirtinta projekto konfigūracija, jei atsiras palaikomas kanalas.
- Rizikingi pakeitimai (D1 schema, duomenų trynimas, autorizacija, slapti raktai, mokėjimai, išoriniai siuntimai) nėra FAST RELEASE. Išlaikyti visų klientų izoliaciją. Jei klaida, sustoti ir nenaudoti aklo retry.
- Ši naujausia taisyklė pakeičia senesnį 7 punktą dėl GitHub Actions naudojimo. Esami Cloudflare build automatiniai testai privalomi; LIVE statusas tik po faktinio provider readback.

## PRIVALOMA: Pakeitimų žurnalas po KIEKVIENO patvirtinto pakeitimo

1. Prieš pradedant patikrinti naujausią GitHub \`main\`, esamą \`src/lib/changelog.ts\` ir \`PAKEITIMU_ZURNALAS.md\`.
2. **Vienu kūrimo etapu** atlikti pakeitimus ir **kartu**, prieš galutinį Deploy, įrašyti juos lietuviškai į abu žurnalus. Naujausią įrašą pateikti viršuje.
3. Nurodyti datą, unikalią versiją, pakeitimo pavadinimą, konkrečias funkcijas, jų ribojimus ir, kai įmanoma, GitHub SHA. Po projekto publikavimo atnaujinti nuorodą, jei komito ID dar nebuvo žinomas.
4. **Neskubėti paskelbti etapų užbaigtais.** Supabase Auth ir pagrindinis įmonės duomenų skaitymas/rašymas jau įvesti; paskyrų rolės (išskyrus pirmą admin), realus kelių telefonų bandymas, iOS/Android GPS, Push ir Cloudflare R2 dar reikalauja patikros ar integracijos.
5. Neįrašinėti asmens duomenų, tikrų durų kodų ar prisijungimo informacijos nei į kodą, nei į žurnalą.
6. Neprarasti darbo įrašų, nuotraukų, darbuotojų istorijos; migruojant schemą išlaikyti ankstesnius laukus. Naujų darbo pradžios datų senuose profiliuose **neišgalvoti**.
7. Vykdyti GitHub Actions Build ir testus, patikrinti Deploy rezultatą. Viešos „Švari Aplinka“ svetainės repozitorijos \`deoxesinfo/svari-aplinka\` nekeisti.
8. V1.7–V2.0 darbų planas patvirtintas 2026-10-18; V2.1 supaprastinti darbuotojų priskyrimai patvirtinti atskirai. DEMO duomenų į Supabase neperkelti. R2 integracija ir mokamos paslaugos atidėtos iki naujo patvirtinimo. Bet kokius papildomus prisijungimus ir migracijas derinti atskirai.

Tikslas: po metų aiškiai atkurti, kas, kada ir kodėl buvo pakeista.

9. Versijų numeravimas po V2.2.5: kitas smulkus papildymas V2.2.6, vėliau V2.2.7 (kelti paskutinį skaičių). V2.2.1 patvirtintas kalendoriaus filtras, A4 spausdinimas ir mygtukų tarpai; naujų funkcijų be patvirtinimo nepridėti.

10. V2.2.2: darbų archyvavimas ir trynimas yra **minkštieji**, kad nebūtų sunaikintos darbo istorijos ar perkurti pasikartojantys darbai; administratoriaus A4 išraše pagal patvirtinimą automatiškai spausdinami konfidencialūs objektų kodai. Kitų funkcijų šioje versijoje nepridėti.

11. V2.2.3: adresų archyvavimas ir trynimas saugo susijusius darbus, grafikus ir nuotraukas, sustabdo būsimo darbo generavimą; darbuotojo nuotraukos redagavimas tik profilio formoje. R2 ir kitos naujos funkcijos neliečiamos.

12. V2.2.4: personalo redagavimo formos vienodi datos laukai, aiškus X darbo pabaigos datai išvalyti, 16 px mygtukų tarpas. Pabaigos data gali būti nežinoma, jos neišgalvoti. Standartinius iPhone datos valdiklius palikti.

13. V2.2.5: aktyvaus personalo pabaigos datos neblokuoti; X išvalo datą, statusas automatiškai nesikeičia. Darbo modalas slenkamas tik vertikaliai, mobilūs laukai neplečia viewport. Standartinis iOS datos kalendorius lieka.

## STREAM RECOVERY V1.0 – 2026-12-08
- Nutrūkus ChatGPT atsakymo srautui, prieš tęsiant patikrinti faktinį GitHub šakos HEAD ir paskutinį pakeitimų žurnalą. Nekartoti jau sėkmingai įrašytų komitų, diegimų ar duomenų operacijų. Nepatvirtintą rašymo rezultatą pirmiausia suderinti su tiekėjo būsena.
- Naudoti tik reikiamų failų ir eilučių skaitymą, trumpas įrankių išvestis ir logiškus išsaugomus kodo komitus. Tai techniniai atkūrimo taškai, ne MICRO BATCH, ne papildomi diegimai ar savininko patvirtinimai.
- Ilgo darbo metu pateikti trumpą faktinę pažangą; neišgalvoti PASS, nevykdyti automatinio LIVE, išlaikyti STOP BEFORE LIVE. Ši taisyklė mažina nutrūkimo pasekmes, tačiau nekeičia ChatGPT platformos ryšio infrastruktūros.

## UNIVERSAL APPLICATION & UPDATE POLICY V1.0 (V4.5.71 work in progress)
- One application and one visual component system for EVERY account including owner/admin, director, managers AND workers. Role must not select a different visual design. Only data scope, explicit module/action permissions and required safety proofs determine available data/actions. Never grant admin endpoints/data to staff as a visual shortcut; role, personnel classification and assigned permissions must not silently conflict.
- Every release must test authorized view/edit and denied access across roles. Every shared presentation change must propagate to all applicable audiences; no role-specific stale copies. Verify actual scoped write and readback before declaring parity.
- Preserve sidebar, background, layout, scroll, route and focus when opening/closing all modal surfaces. No background interaction while modal is active; verify desktop, tablet and phone, nested dialogs, release bell and settings.
- Automatic updates must never interrupt unsaved changes, active writes, uploads or dialogs. Resume when safe; normal navigation is not a permanent update hold.
- PUSH errors must distinguish browser permission, unsupported device, subscription and server failure; no claims of delivery without actual evidence.
- Keep one consolidated TEST and LIVE approval for supported exact package; report status separately for all seven items, no partial candidate release.

## V4.5.72 UNIVERSAL APPLICATION ARCHITECTURE — mandatory, every future release
- Update the application, never individual accounts. One route component tree, one persistent session-scoped data provider, one card/dialog/style/navigation implementation for each module. Account role is not a visual selector. All granted accounts must use the original canonical UI. Never claim parity merely because headers or styling are shared.
- View and edit grants must resolve the same module presentation. Gate actual write actions and data scope server-side; never emulate parity by granting admin endpoints or exposing protected data. Preserve explicit identity, tenant isolation, assigned-worker completion proof, privileged irreversible actions, and existing credentials/connection protections.
- Background reads are not foreground writes: retain last verified snapshot across route changes, abort stale reads before writes, invalidate on session/grant change. No full-screen navigation reload or arbitrary action disable from background refresh. Actual writes/uncertain results retain their guards.
- Release acceptance requires direct cross-account comparison of real authenticated TEST screens, exact enabled/denied actions, navigation and background behavior; static assertions and provider build alone do not prove parity. No partial release under this package.

## D1 SMART PERFORMANCE & RESOURCE PROTECTION V1.0 (2026-12-10)
- Prieš TEST ir LIVE patikrinti D1 faktinę paskyros naudojimo statistiką per esamą DC Cloudflare Analytics; TEST ir LIVE dalijasi dienos limitu. Nevykdyti papildomų Cloudflare D1 SQL programavimo/sintetinio testavimo metu. Esant kritiniam likučiui atidėti faktinius DB testus. Statistika gali vėluoti, nežinomas likutis nėra nulis ar leidimas.
- SQL pirštų atspaudus sulyginti su tiksliu šaltinio tekstu; atskirti schemos skenavimą nuo verslo duomenų. Naudoti vietinius sintetinius SQLite ir užklausų skaičiaus testus. Nekaupti tikrų paskyrų, žinučių ar durų kodų duomenų.
- REUSE FIRST, ZERO MIGRATIONS DEFAULT. Nepratęsti autorizacijos galiojimo, nešalinti serverio sesijų/teisių/tenant/rašymo apsaugos dėl resursų. Nenaudoti bendro tarp paskyrų cache. Neatšaukti patvirtinto PUSH ar grafiko funkcionalumo. Tik patvirtintoms nepriklausomoms operacijoms naudoti dalinį readback, kitur išlaikyti pilną. Vienas kanoninis UI, mažinti dubliuojamus fono užklausų paleidimus, nekurti CRON ar Connections.
- Priėmimas: visos regresijos, skirtingos paskyros, faktinė D1 prieš/po statistika palyginamais laikotarpiais, rollback. Neklaidingai žymėti sutaupymų įverčius, nevadinti testavimo baigtu iki realios validacijos.
