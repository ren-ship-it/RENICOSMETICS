import express from 'express';
import {createHmac,timingSafeEqual} from 'node:crypto';
import {z} from 'zod';
import {eq,desc,sql} from 'drizzle-orm';
import {getDb} from '../db';
import {emailDeliveryEvents,emailSuppressions} from '../../drizzle/schema';
import {router,adminProcedure} from '../_core/trpc';

// Svix's documented HMAC envelope. Verify the original bytes, bounded headers,
// multiple v1 signatures, and a five-minute timestamp window before parsing.
export function verifyResendWebhook(raw:Buffer,headers:{id?:string;timestamp?:string;signature?:string},secret:string,now=Date.now()){
 const {id,timestamp,signature}=headers;
 if(!id||id.length>128||!timestamp||!/^\d{1,12}$/.test(timestamp)||!signature||signature.length>2048||!/^whsec_[A-Za-z0-9+/]+={0,2}$/.test(secret))throw Error('Invalid webhook');
 const key=Buffer.from(secret.slice(6),'base64');
 if(key.length<16||Math.abs(now/1000-Number(timestamp))>300)throw Error('Invalid webhook');
 const expected=createHmac('sha256',key).update(`${id}.${timestamp}.`).update(raw).digest();
 const valid=signature.split(' ').some(s=>{if(!s.startsWith('v1,'))return false;const got=Buffer.from(s.slice(3),'base64');return got.length===expected.length&&timingSafeEqual(got,expected);});
 if(!valid)throw Error('Invalid webhook');
 return JSON.parse(raw.toString('utf8')) as unknown;
}
const relevant=new Set(['email.sent','email.delivered','email.delivery_delayed','email.bounced','email.complained','email.failed','email.suppressed']);
const eventSchema=z.object({type:z.string().max(48),created_at:z.string().datetime({offset:true}),data:z.object({email_id:z.string().min(1).max(128),to:z.array(z.string().email().max(254)).min(1).max(50)})});
export async function ingestDeliveryEvent(id:string,payload:unknown){
 if(!payload||typeof payload!=='object'||!relevant.has(String((payload as {type?:unknown}).type)))return {ignored:true};
 const event=eventSchema.parse(payload);const db=await getDb();if(!db)throw Error('Database unavailable');
 return db.transaction(async tx=>{
  // Duplicate deliveries commit no second event and cannot undo suppression.
  const [insert]=await tx.insert(emailDeliveryEvents).values({id,messageId:event.data.email_id,eventType:event.type,recipients:event.data.to.map(e=>e.toLowerCase()),occurredAt:new Date(event.created_at)}).onDuplicateKeyUpdate({set:{id:sql`id`}});
  if(event.type==='email.bounced'||event.type==='email.complained')for(const recipient of event.data.to){
   await tx.insert(emailSuppressions).values({email:recipient.toLowerCase(),reason:event.type==='email.bounced'?'hard_bounce':'complaint'}).onDuplicateKeyUpdate({set:{email:sql`email`}});
  }
  return {accepted:true};
  });
}

/**
 * The launch database may legitimately predate the optional delivery-event
 * migration. Treat only that specific absent-table condition as an empty
 * suppression list. Other datastore failures remain fail-closed.
 */
export function isMissingEmailSuppressionsTableError(error: unknown): boolean {
 const matches=(candidate: {code?:unknown;errno?:unknown;sqlState?:unknown;message?:unknown}|null|undefined)=>{
  const message=typeof candidate?.message==='string'?candidate.message:'';
  return candidate?.code==='ER_NO_SUCH_TABLE'||candidate?.errno===1146||candidate?.sqlState==='42S02'||(/emailSuppressions/i.test(message)&&/(doesn't exist|does not exist|unknown table|not exist)/i.test(message));
 };
 const candidate=error as {code?:unknown;errno?:unknown;sqlState?:unknown;message?:unknown;cause?:unknown}|null;
 return matches(candidate)||matches(candidate?.cause as {code?:unknown;errno?:unknown;sqlState?:unknown;message?:unknown}|undefined);
}
export async function deliverySuppressed(email:string,{allowMissingTable=false}:{allowMissingTable?:boolean}={}){
 const db=await getDb();if(!db)throw Error('Database unavailable');
 try{return !!(await db.select({email:emailSuppressions.email}).from(emailSuppressions).where(eq(emailSuppressions.email,email.trim().toLowerCase())).limit(1))[0];}
 catch(error){
  if(allowMissingTable&&isMissingEmailSuppressionsTableError(error)){
   console.warn('[Email] Optional suppression table is unavailable; proceeding without suppression lookup.');
   return false;
  }
  throw error;
 }
}
export function registerResendWebhook(app:express.Express){
 app.post('/api/email/webhook',express.raw({type:'application/json',limit:'256kb'}),async(req,res)=>{
  if(!process.env.RESEND_WEBHOOK_SECRET)return res.status(503).json({error:'Webhook not configured'});
  let payload:unknown;
  try {if(!Buffer.isBuffer(req.body))throw Error();payload=verifyResendWebhook(req.body,{id:req.get('svix-id'),timestamp:req.get('svix-timestamp'),signature:req.get('svix-signature')},process.env.RESEND_WEBHOOK_SECRET);}catch{return res.status(400).json({error:'Invalid webhook'});}
  try{await ingestDeliveryEvent(req.get('svix-id')!,payload);return res.json({received:true});}catch{return res.status(503).json({error:'Event could not be recorded; retry required'});}
 });
}
export const emailOperationsRouter=router({
 status:adminProcedure.query(async()=>{
  const db=await getDb();if(!db)throw Error('Database unavailable');
  const [counts,recent,suppressed]=await Promise.all([
   db.select({eventType:emailDeliveryEvents.eventType,count:sql<number>`count(*)`}).from(emailDeliveryEvents).where(sql`${emailDeliveryEvents.receivedAt}>=DATE_SUB(NOW(),INTERVAL 7 DAY)`).groupBy(emailDeliveryEvents.eventType),
   db.select({id:emailDeliveryEvents.id,eventType:emailDeliveryEvents.eventType,messageId:emailDeliveryEvents.messageId,receivedAt:emailDeliveryEvents.receivedAt}).from(emailDeliveryEvents).orderBy(desc(emailDeliveryEvents.receivedAt)).limit(20),
   db.select({count:sql<number>`count(*)`}).from(emailSuppressions)]);
  return {configured:!!process.env.RESEND_WEBHOOK_SECRET,counts,recent,suppressed:Number(suppressed[0]?.count??0)};
 })
});
