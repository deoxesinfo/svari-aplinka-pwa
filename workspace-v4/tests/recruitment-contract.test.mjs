import test from 'node:test';
import assert from 'node:assert/strict';
import {validateLinkCommand} from '../server/recruitment-contract.mjs';
test("valid https link",()=>assert.ok((()=>validateLinkCommand({action:"create",data:{title:" Test ",url:"https://example.invalid/job",notes:" "}}).data.title==="Test")()));
test("delete is id only",()=>assert.ok((()=>validateLinkCommand({action:"delete",id:"a-1"}).id==="a-1")()));
test("tenant injection rejected",()=>assert.ok((()=>{try{validateLinkCommand({action:"delete",id:"a",organization:"foreign"});return false}catch{return true}})()));
test("http rejected",()=>assert.ok((()=>{try{validateLinkCommand({action:"create",data:{title:"x",url:"http://example.invalid"}});return false}catch{return true}})()));
test("credentials rejected",()=>assert.ok((()=>{try{validateLinkCommand({action:"create",data:{title:"x",url:"https://u:p@example.invalid"}});return false}catch{return true}})()));
test("blank title rejected",()=>assert.ok((()=>{try{validateLinkCommand({action:"create",data:{title:" ",url:"https://example.invalid"}});return false}catch{return true}})()));
