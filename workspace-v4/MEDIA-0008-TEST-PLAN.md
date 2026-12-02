# ŠA V4.2-P4 – D1 0008 TEST migracijos parengimas (2026-12-02)

**Būsena:** parengtas izoliuotas kandidatas, NE vykdomas infrastruktūros PLAN. Nei D1, nei R2 konfigūracija nekeista. Produkcinė 0008 migracija šiame etape neleidžiama.

## Tikslinė migracija

- Klientas: svari-aplinka; Pages: svari-aplinka-pwa; aplinka: Preview.
- SA_DB TEST: svari-aplinka-v3-test, ba0999bc-d1b3-4617-85a4-1fc09c4b08f4.
- Production SA_DB 5af4bf5a-4b0c-43ea-bbaf-3f3509291153 lieka nepakeista.
- Failas: db/migrations/0008_sa_v4_media_uploads.sql.
- Git blob: 55db5a80dfe53b854f2ef6b9734335a3621c948c.
- SQL SHA-256: dd64291ae9b54f86e94e614cf2fd1fe17abf8db56dc8b252443028b4a906fc8d.
- Pradinė 0007 schema SHA-256: 2d237b0e3fb00b19e4af7b6f20bd9b7119c72e9ddfd2184bba92078343a3569e.
- Galutinė 0008 schema SHA-256: 4dca43756b65cec0bb112fa3b5d8ddd1c0fa21016bee873d47dd9f5f6481771f.
- 33 → 34 lentelės, 27 → 29 indeksai, 7 → 12 triggeriai; 0001–0007 objektai nepakeisti. Naujas 0008 markeris įrašomas paskutinis.

## Vykdymo vartai

1. DC izoliuota TEST allowlist šaka feat/sa-v4-media-d1-test-0008-20261202, commit 25444c0ca82bcc40b45c340e2a36923cf2f5c3a9. Production allowlist ir validavimas lieka 0001–0007. Pilna DC Preview ir Production validacija reikalauja atskirų patvirtinimų.
2. Dabartinis Production DC PLAN bandymas atmestas d1_test_migration_payload_invalid; vykdomas PLAN ID nesukurtas. Dabartiniame ŠA Preview yra SA_V4_AUTH_ENABLED parametras; senasis SA migracijų valdiklis bet kokius ENABLED/READY parametrus blokuoja ir reikalauja tuščios D1. Faktinis TEST duomenų kiekis nenustatytas. Nepašalinti parametrų ar duomenų. Prieš vykdymą atskirai patvirtinti siaurą V4 papildančių migracijų režimą, išsaugant esamą 0001–0007 politiką, patikrinti TEST naudojimą ir užtikrinti saugų rašymų sustabdymą bei atstatymo sąlygas.
3. Po valdiklio validacijos: tikslus PLAN su account resource 5e5f2c48-b0f6-4a95-b884-9f953d78f4cd, esama privačia svari-aplinka-pwa-backups saugykla (resource 26e8c18c-1173-4529-8ca1-3224c658c001), patvirtintu 0007 fingerprint, priklausomybėmis ir atskiru savininko sutikimu dėl eksporto pauzės. Atsarginė kopija turi būti patikrinta prieš DDL, su Cloudflare bookmark ir nepriklausomu perskaitymu. Jokių istorinių duomenų importo.
4. Tik atskiri APPROVE ir EXECUTE. Po vienos migracijos tikslus 0008 schemos readback, ankstesnių duomenų išsaugojimo įrodymas, FK patikra ir atskiras VERIFY. Nesėkmės ar neaiškaus rezultato atveju sustabdyti, nepakartoti automatiškai; atstatyti tik pagal saugų, patvirtintą atkūrimo planą.

## TEST R2 pasiūlymas (nesukurta)

- Nauja privati EU saugykla svari-aplinka-foto-test, tame pačiame ŠA Cloudflare account, tik sintetinėms nuotraukoms.
- Preview binding SA_TEST_R2; prefiksas sa-v3-test/. Production SA_PHOTOS / svari-aplinka-foto (EU) / sa-v3-prod/ neliečiami. Nenaudoti default senos to paties pavadinimo saugyklos ar atsarginių kopijų bucket.
- Patikrinti, kad nėra esamo tokio bucket, tikslią EU tapatybę, R2.dev ir custom domain išjungimą, atskirą DC resource ID, tuštumą ir Preview/Production izoliaciją. Dabartinis bendras DC bucket create neperduoda jurisdikcijos, o ŠA EU binding režimas skirtas tik Production. Jei pasirinkta EU, reikalingas atskiras tikslinis valdiklio palaikymas. Jokių mokamų paslaugų ar naujų Connection; Free plano sąlygos prieš realų sukūrimą patvirtinamos.
- Atskirai patvirtinti CREATE, LINK jei būtina, BIND, VERIFY; jokio automatinio diegimo. API įjungimo parametrai tik po schemos ir saugyklos patikros.

## Vietinė validacija

Node.js 22.16.0, originalių 0001–0007 Git blob SHA ir 0007 schema patikrinti. 53 media testai PASS / 0 FAIL: 36 P3 regresiniai, 12 visos schemos 0008 testų ir 5 0007/0008 pradinio administratoriaus guard testai. SQLite sintetiniai duomenys, imituota R2. Įkelto SQL bei naujų testų failų SHA sutampa. Nėra tikro Cloudflare rašymo, pilno programėlės build ar DC regresinės serijos patvirtinimo. Resend siuntimo logika nepakeista.
