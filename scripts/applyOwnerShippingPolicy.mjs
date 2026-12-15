// Run deliberately on the intended deployment database after backup/migrations.
// Applies approved Australian and international terms. Preserves exclusions.
import mysql from 'mysql2/promise';
import {pathToFileURL} from 'node:url';
export async function applyOwnerShippingPolicy(db){
try{
 await db.beginTransaction();
 const [rows]=await db.execute("SELECT value FROM siteSettings WHERE `key`='shipping_policy' FOR UPDATE");
 const old=rows.length?JSON.parse(rows[0].value):{excludedCountries:[]};
 if(!old||typeof old!=='object'||Array.isArray(old)||!Array.isArray(old.excludedCountries)||old.excludedCountries.some(c=>typeof c!=='string'||!/^[A-Z]{2}$/.test(c)))throw Error('Existing shipping settings are invalid; review before updating.');
 const policy={...old,domesticFeeCents:995,internationalFeeCents:1995,freeDomesticThresholdCents:25000,thresholdInclusive:true};
 await db.execute("INSERT INTO siteSettings (`key`,value,label,`group`) VALUES ('shipping_policy',?,'Shipping policy','business') ON DUPLICATE KEY UPDATE value=VALUES(value)",[JSON.stringify(policy)]);
 await db.commit();return policy;
}catch(error){await db.rollback();throw error;}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 if(!process.env.DATABASE_URL)throw Error('DATABASE_URL is required');
 const db=await mysql.createConnection(process.env.DATABASE_URL);
 try{await applyOwnerShippingPolicy(db);console.log('Shipping set: Australian A$9.95 below A$250, free from A$250; international A$19.95. Existing destination exclusions preserved.');}finally{await db.end();}
}
