import test from "node:test";import assert from "node:assert/strict";
import {addressListContext,addressListView,DEFAULT_ADDRESS_FILTERS} from "../src/lib/address-list-view.mjs";
const rows=Object.freeze([
 Object.freeze({id:"1",street:"Ąžuolų g. 12",city:"Kaunas",type:"abu",entrances:2,createdAt:"2026-12-05",entranceDetails:[{number:1,code:"synthetic"}],assignedPersonIds:["p1"]}),
 Object.freeze({id:"2",street:"Ąžuolų g. 2",city:"Kaunas",type:"laiptine",entrances:1,createdAt:"2026-12-06",isPriority:true}),
 Object.freeze({id:"3",street:"Žemaičių g. 1",city:"Kitas",type:"teritorija",entrances:0,createdAt:"2026-12-07"}),
 Object.freeze({id:"4",street:"A g. 1",city:"Kaunas",archivedAt:"x",type:"abu",entrances:1}),
 Object.freeze({id:"5",street:"A g. 2",city:"Kaunas",deletedAt:"x",type:"abu"}),
]);
const ctx=addressListContext(rows,[{addressId:"1"},{addressId:"1"},{addressId:"2",deletedAt:"x"},{addressId:"2",assignedPersonId:"p2",date:"2026-12-09"}],[{address_id:"3",person_id:"p3",active:true,recurrence:"weekly"}],"2026-12-08");
const ids=(opts={})=>addressListView(rows,{...ctx,...opts}).map(a=>a.id);
const filter=(f)=>({filters:{...DEFAULT_ADDRESS_FILTERS,...f}});
test("Lithuanian natural sorting is nonmutating and excludes deleted and archived rows",()=>{assert.deepEqual(ids(),["2","1","3"]);assert.deepEqual(ids({sort:"za"}),["3","1","2"]);assert.deepEqual(rows.map(a=>a.id),["1","2","3","4","5"]);assert.deepEqual(ids({archived:true}),["4"]);});
test("sort by creation date, jobs, entrances and priority",()=>{assert.deepEqual(ids({sort:"new"}),["3","2","1"]);assert.deepEqual(ids({sort:"old"}),["1","2","3"]);assert.deepEqual(ids({sort:"jobs"}),["1","2","3"]);assert.deepEqual(ids({sort:"entrances"}),["1","2","3"]);assert.deepEqual(ids({sort:"priority"}),["2","1","3"]);});
test("combined filters use existing records and code presence without displaying code",()=>{assert.deepEqual(ids(filter({city:"Kaunas",type:"abu",person:"p1",code:"yes"})),["1"]);assert.deepEqual(ids(filter({code:"no"})),["2"]);assert.deepEqual(ids(filter({person:"p2"})),["2"]);assert.deepEqual(ids(filter({person:"p3"})),["3"]);assert.deepEqual(ids(filter({assigned:"no"})),[]);assert.deepEqual(ids({term:"žemaičių"}),["3"]);assert.deepEqual(ids({priorityOnly:true}),["2"]);});
