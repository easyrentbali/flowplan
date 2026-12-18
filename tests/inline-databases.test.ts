import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Identity, Page } from "../lib/types";
process.env.FLOWPLAN_DATA_DIR = mkdtempSync(join(tmpdir(), "flowplan-inline-"));
const { id, run, one, all } = await import("../lib/db");
const { command, database, bootstrap } = await import("../lib/api");
const { createWorkspace } = await import("../lib/seed");
const { linkedDatabaseData } = await import("../lib/linked-databases");
const { htmlState } = await import("../lib/document-server");
const { stateHtml } = await import("../lib/document-server");
const act = async (user: Identity, body: Record<string, unknown>): Promise<any> => command(user, body);
async function fixture() {
  const uid = id();
  await run("INSERT INTO users(id,subject,name,email) VALUES(?,?,?,?)", uid, uid, "Owner", `${uid}@example.test`);
  const user: Identity = { id: uid, name: "Owner", email: `${uid}@example.test`, groups: [], isAdmin: false, disabled: 0, created_at: "" };
  const wid = await createWorkspace(uid, "Inline test");
  const sid = (await one<{id:string}>("SELECT id FROM spaces WHERE workspace_id=?",wid))!.id;
  const host = (await act(user,{action:"page.create",workspaceId:wid,spaceId:sid,title:"Host",kind:"document"})).id;
  const body = {action:"page.create",workspaceId:wid,spaceId:sid,parentPageId:host,isInline:true,kind:"database",title:"Inline",pageId:id()};
  return {user,wid,sid,host,body};
}
test("inline mode creates one empty nested Title/Status/Table database and replays safely", async () => {
  const f = await fixture(); const created = await act(f.user,f.body);
  assert.equal(created.databaseId,created.id); assert.equal(created.viewId,"table");
  const p = await one<Page>("SELECT * FROM pages WHERE id=?",created.id);
  assert.equal(p!.parent_id,f.host); assert.equal(p!.space_id,f.sid);
  const db = await database(created.id);
  assert.deepEqual(db.fields.map(x=>x.id),["title","status"]);
  assert.deepEqual(db.views.map(x=>[x.id,x.type]),[["table","table"]]);
  assert.equal((await all("SELECT id FROM rows WHERE page_id=?",created.id)).length,0);
  assert.deepEqual(await act(f.user,f.body),created);
  assert.equal((await all("SELECT id FROM pages WHERE parent_id=?",f.host)).length,1);
  const boot = await bootstrap(f.user,f.wid);
  assert.equal(boot.pages.find(x=>x.id===created.id)?.parent_id,f.host);
});
test("inline creation refuses unauthorized, cross-space, locked, invalid and changed retry parents atomically", async () => {
  const f = await fixture();
  const stranger = {...f.user,id:id()};
  await run("INSERT INTO users(id,subject,name,email) VALUES(?,?,?,?)",stranger.id,stranger.id,"Stranger",`${stranger.id}@example.test`);
  await assert.rejects(()=>act(stranger,f.body));
  await assert.rejects(()=>act(f.user,{...f.body,parentPageId:undefined}));
  await assert.rejects(()=>act(f.user,{...f.body,kind:"document"}));
  await assert.rejects(()=>act(f.user,{...f.body,isInline:"true"}));
  await assert.rejects(()=>act(f.user,{...f.body,starterTemplate:"roadmap"}));
  const sid2=id(); await run("INSERT INTO spaces(id,workspace_id,name) VALUES(?,?,?)",sid2,f.wid,"Other");
  await assert.rejects(()=>act(f.user,{...f.body,spaceId:sid2}));
  await run("UPDATE pages SET locked=1 WHERE id=?",f.host);
  await assert.rejects(()=>act(f.user,f.body));
  assert.equal((await all("SELECT id FROM pages WHERE parent_id=?",f.host)).length,0);
  await run("UPDATE pages SET locked=0 WHERE id=?",f.host);
  const made=await act(f.user,f.body);
  const other=(await act(f.user,{action:"page.create",workspaceId:f.wid,spaceId:f.sid,title:"Other"})).id;
  await assert.rejects(()=>act(f.user,{...f.body,parentPageId:other}));
  assert.equal((await one<Page>("SELECT * FROM pages WHERE id=?",made.id))!.parent_id,f.host);
});
test("block removal leaves source/rows; native parent move/trash/restore keeps inline data renderable", async () => {
  const f=await fixture();const made=await act(f.user,f.body);
  const row=await act(f.user,{action:"row.create",pageId:made.id,cells:{title:"Keep me",status:"In progress"}});
  const block=id(), db=await database(made.id);
  const html=`<p>Before</p><div data-linked-database="${block}" data-linked-source="${made.id}" data-linked-version="1" data-linked-views="${JSON.stringify(db.views).replaceAll('"','&quot;')}"></div><p>After</p>`;
  await run("UPDATE documents SET html=?,state=? WHERE page_id=?",html,htmlState(html),f.host);
  assert.equal((await linkedDatabaseData(f.user,f.host,block)).page.id,made.id);
  // Removing the reference cannot remove the source. Undo restores the same ID.
  const removed="<p>Before</p><p>After</p>";
  await run("UPDATE documents SET html=?,state=? WHERE page_id=?",removed,htmlState(removed),f.host);
  assert.ok(await one("SELECT id FROM rows WHERE id=?",row.id));
  assert.ok(await one("SELECT page_id FROM databases WHERE page_id=?",made.id));
  await run("UPDATE documents SET html=?,state=? WHERE page_id=?",html,htmlState(html),f.host);
  const sid2=id();await run("INSERT INTO spaces(id,workspace_id,name) VALUES(?,?,?)",sid2,f.wid,"Destination");
  await act(f.user,{action:"page.move",pageId:f.host,spaceId:sid2});
  assert.equal((await one<Page>("SELECT * FROM pages WHERE id=?",made.id))!.space_id,sid2);
  assert.equal((await linkedDatabaseData(f.user,f.host,block)).page.id,made.id);
  await act(f.user,{action:"page.delete",pageId:f.host});
  assert.ok((await one<Page>("SELECT * FROM pages WHERE id=?",made.id))!.deleted_at);
  assert.ok(await one("SELECT id FROM rows WHERE id=?",row.id));
  await act(f.user,{action:"page.restore",pageId:f.host});
  assert.equal((await one<Page>("SELECT * FROM pages WHERE id=?",made.id))!.deleted_at,null);
  assert.equal((await linkedDatabaseData(f.user,f.host,block)).page.id,made.id);
});

test("inline creation in a database record owns the record parent and follows record trash/restore", async () => {
  const f=await fixture();
  const source=(await act(f.user,{action:'page.create',workspaceId:f.wid,spaceId:f.sid,title:'Record source',kind:'database'})).id;
  const row=(await act(f.user,{action:'row.create',pageId:source,cells:{title:'Parent record'}})).id;
  const body={...f.body,parentPageId:source,parentRowId:row,pageId:id()};
  const made=await act(f.user,body);
  const page=(await one<Page>('SELECT * FROM pages WHERE id=?',made.id))!;
  assert.equal(page.parent_id,source);assert.equal(page.parent_row_id,row);
  assert.deepEqual(await act(f.user,body),made);
  const other=(await act(f.user,{action:'row.create',pageId:source,cells:{title:'Other record'}})).id;
  await assert.rejects(()=>act(f.user,{...body,parentRowId:other}));
  await assert.rejects(()=>act(f.user,{...body,pageId:id(),parentRowId:id()}));
  const childRow=(await act(f.user,{action:'row.create',pageId:made.id,cells:{title:'Preserved inline record'}})).id;
  const block=id(),db=await database(made.id);
  const html=`<div data-linked-database="${block}" data-linked-source="${made.id}" data-linked-version="1" data-linked-views="${JSON.stringify(db.views).replaceAll('"','&quot;')}">Linked</div>`;
  await run('INSERT INTO row_documents(row_id,state,html,generation) VALUES(?,?,?,?) ON CONFLICT(row_id) DO UPDATE SET state=excluded.state,html=excluded.html',row,htmlState(html),html,id());
  await run('UPDATE rows SET content=? WHERE id=?',html,row);
  assert.equal((await linkedDatabaseData(f.user,source,block,row)).page.id,made.id);
  await act(f.user,{action:'row.delete',pageId:source,rowId:row});
  assert.ok((await one<Page>('SELECT * FROM pages WHERE id=?',made.id))!.deleted_at);
  assert.ok(await one('SELECT id FROM rows WHERE id=?',childRow));
  await act(f.user,{action:'row.trash.restore',trashId:row});
  assert.equal((await one<Page>('SELECT * FROM pages WHERE id=?',made.id))!.deleted_at,null);
  assert.equal((await linkedDatabaseData(f.user,source,block,row)).page.id,made.id);
});

test("inline creation validates and preserves chosen display and names, including useful starter fields", async () => {
 const f=await fixture();
 for(const type of ['table','board','calendar','gallery','list','timeline','form','chart','feed']) {
  const body={...f.body,pageId:id(),title:'Named inline '+type,inlineView:{type,name:'Chosen '+type}};
  const created=await act(f.user,body),data=await database(created.id);
  assert.equal(data.views[0].type,type);assert.equal(data.views[0].name,'Chosen '+type);
  assert.equal(created.view.type,type);assert.equal(created.viewId,type);
  if(type==='board')assert.equal(data.views[0].groupBy,'status');
  if(type==='calendar'||type==='timeline')assert.equal(data.fields.find(f=>f.id==='date')?.type,'date');
  assert.deepEqual(await act(f.user,body),created);
 }
 const before=(await all('SELECT id FROM pages WHERE parent_id=?',f.host)).length;
 for(const inlineView of [{type:'unknown'},{type:'table',name:' '},{type:'board',name:'x'.repeat(201)},{type:'table',injected:true}])await assert.rejects(()=>act(f.user,{...f.body,pageId:id(),inlineView}));
 assert.equal((await all('SELECT id FROM pages WHERE parent_id=?',f.host)).length,before);
});
