export type MigrationChange={date:string;version:string;title:string;details:string[]};
// V4-only journal. Original V2 changelog remains untouched on main.
export const V4_CHANGELOG:MigrationChange[]=[
 {date:"2026-12-02",version:"V4.1-P3",title:"Grafikų D1 transakcijos kandidatas",details:["Grafiko taisyklė, darbo įrašai ir occurrence ryšiai planuojami vienoje transakcijoje.","12 naujų kontrakto patikrų ir 27 sintetinės SQLite scenarijai praėjo.","API bei automatinio papildymo ir originalių puslapių integracija dar neaktyvi."]},
 {date:"2026-12-02",version:"V4.1-P2",title:"Adresų, darbų ir grafikų serverio kandidatai",details:["30 adresų ir darbų kontrakto, 12 SQL paketo ir 20 grafikų planavimo patikrų praėjo.","Adresų archyvavimas saugo darbo istoriją, atkūrimas tik pagal archyvavimo žymą.","GPS apsaugotų darbų užbaigimas laukia serverio GPS paslaugos. D1 grafiko įrašymas ir originalūs puslapiai dar neaktyvūs."]},
 {date:"2026-12-01",version:"V4.1-P1",title:"Personalo ir bendro D1 adapterio parengimas",details:["Originalių failų ir tipų išsaugojimas, duomenų skaitymo bei personalo komandų kandidatai.","Susietų profilių redagavimas laukia paskyrų ir priskyrimų koordinavimo."]},
 {date:"2026-12-01",version:"V4.0-P4.2",title:"Originalus valdymo karkasas Preview",details:["Cloudflare Preview build patvirtintas, 133 testai praėjo. Apžvalga prijungta prie D1.","Mobilus vaizdas patvirtintas naudotojo ekrano nuotraukomis; kiti 13 modulių neaktyvūs."]}
];
