import {DatabaseSync} from 'node:sqlite';
import type {AiStore} from './types.js';
/** Product owns path, filesystem permissions, encryption, backups and lifecycle. No default shared database. */
export function createSqliteAiStore(path:string):AiStore & {close():void} {
 if(!path||path===':memory:')throw Error('A durable product-owned database path is required');
 const db=new DatabaseSync(path);db.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS ai_scope (key TEXT PRIMARY KEY, version INTEGER NOT NULL, value TEXT NOT NULL)');
 const load=db.prepare('SELECT version,value FROM ai_scope WHERE key=?');
 const insert=db.prepare('INSERT INTO ai_scope(key,version,value) VALUES(?,1,?) ON CONFLICT(key) DO NOTHING');
 const update=db.prepare('UPDATE ai_scope SET version=version+1,value=? WHERE key=? AND version=?');
 let closed=false;
 return {async load(key){const row=load.get(key);return row?{version:Number(row.version),value:String(row.value)}:null;},async compareExchange(key,expected,value){return Number((expected===0?insert.run(key,value):update.run(value,key,expected)).changes)===1;},close(){if(!closed){db.close();closed=true;}}};
}
