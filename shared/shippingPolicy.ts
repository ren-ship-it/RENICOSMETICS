import {z} from 'zod';
export const COUNTRY_CODES=('AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW').split(' ');
const countryNames = new Intl.DisplayNames(['en'], { type: 'region' });
/** Display labels are alphabetical while server-side shipping keeps ISO values authoritative. */
export const COUNTRY_OPTIONS = COUNTRY_CODES
 .map(code => ({ code, label: countryNames.of(code) || code }))
 .sort((left, right) => left.label.localeCompare(right.label, 'en', { sensitivity: 'base' }));
/**
 * Australia Post's published International Standard Parcel coverage table,
 * reviewed 15 October 2026. This is deliberately an allowlist: an ISO code is
 * not quoted unless that service lists it as available. Operational exclusions
 * can still be added through the signed-in delivery configuration.
 */
export const STANDARD_PARCEL_DESTINATION_CODES = new Set([
 'AE','AG','AI','AL','AM','AO','AS','AT','AW','AZ','BA','BB','BD','BE','BF','BG','BH','BI','BJ','BM','BN','BQ','BR','BS','BT','BZ','CA','CG','CH','CI','CK','CL','CM','CN','CO','CR','CV','CW','CY','CZ','DE','DK','DM','DO','DZ','EC','EE','EG','ER','ES','ET','FI','FJ','FK','FM','FO','FR','GA','GB','GE','GF','GH','GI','GL','GM','GN','GP','GQ','GR','GT','GU','GY','HK','HN','HR','HU','ID','IE','IL','IN','IS','IT','JM','JO','JP','KH','KI','KN','KR','KW','KY','LA','LB','LC','LI','LK','LR','LS','LT','LU','LV','MA','ME','MF','MH','MK','ML','MM','MO','MP','MQ','MR','MT','MU','MV','MW','MX','MY','MZ','NA','NC','NE','NG','NI','NL','NO','NP','NR','NU','NZ','OM','PA','PE','PF','PG','PH','PK','PL','PM','PN','PR','PT','PW','QA','RO','RS','SA','SB','SC','SE','SG','SH','SI','SK','SN','ST','SV','SZ','TG','TH','TK','TL','TM','TO','TR','TT','TV','TW','TZ','UA','UG','UM','US','UY','VA','VC','VG','VI','VN','VU','WS','ZA','ZM','ZW',
]);
/**
 * A temporary carrier restriction is data, not code: staff record the carrier,
 * reason, official source and verification date, and switch it on or off
 * without a deployment. Permanent business exclusions stay in excludedCountries.
 */
export const carrierRestrictionSchema=z.object({
 country:z.string().refine(c=>COUNTRY_CODES.includes(c),'Unknown country code'),
 carrier:z.string().trim().min(1).max(80),
 reason:z.string().trim().min(1).max(300),
 sourceUrl:z.string().trim().url().max(300),
 verifiedOn:z.string().regex(/^\d{4}-\d{2}-\d{2}$/,'Use YYYY-MM-DD'),
 active:z.boolean(),
});
export type CarrierRestriction=z.infer<typeof carrierRestrictionSchema>;
/**
 * Prepared but INACTIVE: owner approval is required before it is switched on.
 * Note: SD is already absent from the Australia Post Standard Parcel allowlist
 * above, so checkout already refuses Sudan today; this record documents the
 * carrier suspension with its source so it can be reviewed and re-verified.
 */
export const PROPOSED_CARRIER_RESTRICTIONS:CarrierRestriction[]=[
 {country:'SD',carrier:'Australia Post',reason:'Postal services to and from Sudan are temporarily suspended (Australia Post international service update, as reported by the owner; re-check the source before activating).',sourceUrl:'https://auspost.com.au/disruptions-and-updates/international-service-updates',verifiedOn:'2026-12-16',active:false},
];
export function activeCarrierRestriction(policy:ShippingPolicy,country:string){
 return (policy.carrierRestrictions??[]).find(r=>r.active&&r.country===country)??null;
}
export const shippingPolicySchema=z.object({
 domesticFeeCents:z.number().int().min(0).max(100000).nullable(),
 internationalFeeCents:z.number().int().min(0).max(100000).nullable(),
 freeDomesticThresholdCents:z.number().int().min(0).max(1000000).default(25000),
 thresholdInclusive:z.boolean().default(true),
 excludedCountries:z.array(z.string().refine(c=>COUNTRY_CODES.includes(c))).default([]),
 /** Temporary carrier restrictions with their evidence. Only `active` entries block checkout. */
 carrierRestrictions:z.array(carrierRestrictionSchema).max(50).default([]),
});
export type ShippingPolicy=z.infer<typeof shippingPolicySchema>;
export const DEFAULT_SHIPPING_POLICY:ShippingPolicy={domesticFeeCents:995,internationalFeeCents:1995,freeDomesticThresholdCents:25000,thresholdInclusive:true,excludedCountries:[],carrierRestrictions:[]};
export function shippingQuote(policy:ShippingPolicy,subtotalCents:number,country:string){
 const standardParcelAvailable=country==='AU'||STANDARD_PARCEL_DESTINATION_CODES.has(country);
 const restriction=activeCarrierRestriction(policy,country);
 if(restriction)return {available:false,cents:null,message:`${restriction.carrier} services to this destination are temporarily suspended. Contact Reni before ordering.`} as const;
 if(!Number.isSafeInteger(subtotalCents)||subtotalCents<0||!COUNTRY_CODES.includes(country)||!standardParcelAvailable||policy.excludedCountries.includes(country))return {available:false,cents:null,message:'Shipping is unavailable for this destination. Contact Reni before ordering.'} as const;
 const free=country==='AU'&&(policy.thresholdInclusive?subtotalCents>=policy.freeDomesticThresholdCents:subtotalCents>policy.freeDomesticThresholdCents);
 const cost=free?0:country==='AU'?policy.domesticFeeCents:policy.internationalFeeCents;
 if(cost===null)return {available:false,cents:null,message:'Shipping rates for this order are awaiting confirmation. Please contact us before ordering.'} as const;
 return {available:true,cents:cost,message:cost===0?'Complimentary shipping':`Shipping: A$${(cost/100).toFixed(2)}`} as const;
}
