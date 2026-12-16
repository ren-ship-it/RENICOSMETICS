// Host/operator tool. No shell interpolation; credentials use a short-lived
// config file rather than command-line arguments. Backup output is encrypted.
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {randomBytes,createCipheriv,createDecipheriv} from 'node:crypto';
import {createReadStream,createWriteStream} from 'node:fs';
import {pipeline} from 'node:stream/promises';
const mode=process.argv[2],file=process.argv[3];
if(!['backup','restore-drill'].includes(mode)||!file)throw Error('Usage: node scripts/databaseBackup.mjs backup|restore-drill <encrypted-file>');
const key=Buffer.from(process.env.BACKUP_ENCRYPTION_KEY||'','base64');if(key.length!==32)throw Error('BACKUP_ENCRYPTION_KEY must encode 32 random bytes');
const url=new URL(process.env.DATABASE_URL||'');const source=url.pathname.slice(1);if(!/^[A-Za-z0-9_]+$/.test(source))throw Error('Invalid source database');
if(!['localhost','127.0.0.1','::1'].includes(url.hostname))throw Error('Use a local database connection or verified secure tunnel; remote host backup configuration must be reviewed separately');
const target=process.env.RESTORE_DRILL_DATABASE;
if(mode==='restore-drill'&&(!target||!/^reni_restore_[a-z0-9_]+$/.test(target)||target===source))throw Error('Restore is restricted to a separately provisioned reni_restore_* database');
const dir=await fs.mkdtemp(path.join(os.tmpdir(),'reni-db-'));
const config=path.join(dir,'client.cnf');const escape=s=>`"${s.replaceAll('\\','\\\\').replaceAll('"','\\"').replaceAll('\n','\\n').replaceAll('\r','\\r')}"`;
await fs.writeFile(config,`[client]\nskip-ssl\nhost=${escape(url.hostname)}\nport=${Number(url.port||3306)}\nuser=${escape(decodeURIComponent(url.username))}\npassword=${escape(decodeURIComponent(url.password))}\n`,{mode:0o600});
const run=(binary,args)=>{if(!binary)throw Error('Set MYSQL_DUMP_BIN or MYSQL_CLIENT_BIN to the installed executable');const child=spawn(binary,[`--defaults-extra-file=${config}`,...args],{shell:false,windowsHide:true,stdio:['pipe','pipe','pipe']});child.stderr.resume();const done=new Promise((resolve,reject)=>{child.on('error',reject);child.on('exit',code=>code===0?resolve():reject(Error('Database utility failed; inspect host logs without exposing credentials')));});done.catch(()=>{});return {child,done};};
try{
 if(mode==='backup'){
  const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key,iv,{authTagLength:16});const temp=file+'.partial';
  await fs.writeFile(temp,Buffer.concat([Buffer.from('RENI1'),iv]),{flag:'wx',mode:0o600});
  const {child,done}=run(process.env.MYSQL_DUMP_BIN,['--single-transaction','--quick','--skip-comments','--hex-blob',source]);child.stdin.end();
  try{await Promise.all([pipeline(child.stdout,cipher,createWriteStream(temp,{flags:'a'})),done]);await fs.appendFile(temp,cipher.getAuthTag());await fs.copyFile(temp,file,1);await fs.unlink(temp);}catch(e){child.kill();await fs.unlink(temp).catch(()=>{});throw e;}
  console.log('Encrypted database backup created. Store the key separately and test restoration.');
 }else{
  // Authenticate the entire encrypted archive before allowing any SQL execution.
  // The read is bounded to 512 MiB for this drill; use managed backups for larger stores.
  const stat=await fs.stat(file);if(stat.size>512*1024*1024||stat.size<33)throw Error('Archive size is unsupported');
  const payload=await fs.readFile(file);if(payload.subarray(0,5).toString()!=='RENI1')throw Error('Invalid archive');
  const decipher=createDecipheriv('aes-256-gcm',key,payload.subarray(5,17),{authTagLength:16});decipher.setAuthTag(payload.subarray(-16));const sql=Buffer.concat([decipher.update(payload.subarray(17,-16)),decipher.final()]);
  if(/\b(?:CREATE|DROP)\s+DATABASE\b|^USE\s+/im.test(sql.toString()))throw Error('Archive contains database-switching statements');
  const {createConnection}=await import('mysql2/promise');const conn=await createConnection({host:url.hostname,port:Number(url.port||3306),user:decodeURIComponent(url.username),password:decodeURIComponent(url.password),database:target});try{const [rows]=await conn.query('SHOW TABLES');if(rows.length)throw Error('Restore target must be empty');}finally{await conn.end();}
  const {child,done}=run(process.env.MYSQL_CLIENT_BIN,[target]);child.stdin.on('error',()=>{});child.stdout.resume();child.stdin.end(sql);await done;sql.fill(0);
  console.log('Restore drill imported into the separate target. Compare tables/counts and run application integrity checks before recording success.');
 }
}finally{await fs.unlink(config).catch(()=>{});await fs.rmdir(dir).catch(()=>{});}
