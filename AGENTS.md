# Švari Aplinka PWA – kūrimo taisyklės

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
