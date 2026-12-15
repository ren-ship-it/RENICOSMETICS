import {describe,it,expect} from 'vitest';
import {createHmac} from 'node:crypto';
import {verifyResendWebhook} from './email/webhook';
import {DEFAULT_SHIPPING_POLICY,shippingQuote} from '../shared/shippingPolicy';
import {staffActionAllowed,requireRecentStaffAuth} from './staffPolicy';
describe('signed email delivery events',()=>{
 const secret='whsec_'+Buffer.alloc(24,7).toString('base64'),raw=Buffer.from('{"type":"email.bounced"}'),id='msg_test',timestamp='1800000000';
 const signature='v1,'+createHmac('sha256',Buffer.alloc(24,7)).update(`${id}.${timestamp}.`).update(raw).digest('base64');
 it('verifies exact raw bytes and accepts a valid rotated signature',()=>{expect(verifyResendWebhook(raw,{id,timestamp,signature:'v1,invalid '+signature},secret,1800000000000)).toEqual({type:'email.bounced'});});
 it('rejects tampering, stale delivery attempts and missing signing configuration',()=>{expect(()=>verifyResendWebhook(Buffer.from('{}'),{id,timestamp,signature},secret,1800000000000)).toThrow();expect(()=>verifyResendWebhook(raw,{id,timestamp,signature},secret,1800000400000)).toThrow();expect(()=>verifyResendWebhook(raw,{id,timestamp,signature},'',1800000000000)).toThrow();});
});
describe('destination shipping',()=>{
 it('uses the approved Australian boundary and flat international fee at every subtotal',()=>{expect(shippingQuote(DEFAULT_SHIPPING_POLICY,24999,'AU').cents).toBe(995);expect(shippingQuote(DEFAULT_SHIPPING_POLICY,25000,'AU').cents).toBe(0);expect(shippingQuote(DEFAULT_SHIPPING_POLICY,25001,'AU').cents).toBe(0);for(const subtotal of [1,24999,25000,100000])expect(shippingQuote(DEFAULT_SHIPPING_POLICY,subtotal,'US').cents).toBe(1995);});
	 const policy={...DEFAULT_SHIPPING_POLICY,domesticFeeCents:1200,internationalFeeCents:3500,thresholdInclusive:false};
	 it('applies the Australian boundary and keeps international orders chargeable',()=>{expect(shippingQuote(policy,25000,'AU').cents).toBe(1200);expect(shippingQuote(policy,25001,'AU').cents).toBe(0);expect(shippingQuote(policy,40000,'US').cents).toBe(3500);expect(shippingQuote({...policy,thresholdInclusive:true},25000,'AU').cents).toBe(0);});
	 it('does not invent unset rates or allow unavailable countries',()=>{expect(shippingQuote({...DEFAULT_SHIPPING_POLICY,domesticFeeCents:null},20000,'AU').available).toBe(false);expect(shippingQuote({...DEFAULT_SHIPPING_POLICY,internationalFeeCents:null},40000,'US').available).toBe(false);expect(shippingQuote({...policy,excludedCountries:['US']},40000,'US').available).toBe(false);expect(shippingQuote(policy,40000,'ZZ').available).toBe(false);});
	 it('allows Australia Post Standard Parcel destinations and blocks suspended or unverified destinations',()=>{expect(shippingQuote(DEFAULT_SHIPPING_POLICY,10000,'NZ')).toMatchObject({available:true,cents:1995});for(const country of ['AF','SD','AQ','ZZ'])expect(shippingQuote(DEFAULT_SHIPPING_POLICY,10000,country)).toMatchObject({available:false,cents:null,message:expect.stringMatching(/Contact Reni/i)});});
});
describe('staff boundaries',()=>{
 const user=(role:string)=>({role:'admin',staffRole:role,email:'staff@example.test'} as any);
 it('denies new actions and prevents fulfilment or content staff from modifying prices or exporting customers',()=>{for(const role of ['fulfilment','content_editor','customer_care','invalid'])for(const action of ['products.update','customers.exportCsv','unlisted.action'])expect(staffActionAllowed(user(role),action)).toBe(false);expect(staffActionAllowed(user('content_editor'),'content.journalSave')).toBe(true);expect(staffActionAllowed(user('owner'),'unlisted.action')).toBe(true);});
 it('requires recent session-specific authentication for high-impact operations',()=>{const now=1800000000000;expect(()=>requireRecentStaffAuth('orders.refund',undefined,now)).toThrow();expect(()=>requireRecentStaffAuth('orders.refund',now-16*60000,now)).toThrow();expect(()=>requireRecentStaffAuth('orders.refund',now-60000,now)).not.toThrow();expect(()=>requireRecentStaffAuth('orders.list',undefined,now)).not.toThrow();});
});
