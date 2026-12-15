import {TRPCError} from '@trpc/server';
import type {User} from '../drizzle/schema';
import {getEffectiveStaffRole,type StaffRole} from './staffPermissions';

// An unlisted action is owner-only, including future routes. Never infer access
// from a prefix: e.g. permission to read products must not allow price changes.
const operations:StaffRole[]=['operations_manager'];
const fulfilment:StaffRole[]=['operations_manager','fulfilment'];
const care:StaffRole[]=['operations_manager','customer_care'];
const content:StaffRole[]=['operations_manager','content_editor'];
export const STAFF_ACTIONS:Record<string,StaffRole[]>={};
function grant(paths:string[],roles:StaffRole[]){for(const p of paths)STAFF_ACTIONS[p]=roles;}
grant(['adminAuth.mfaStatus','adminAuth.mfaBeginEnroll','adminAuth.mfaConfirm','adminAuth.mfaDisable'],['operations_manager','fulfilment','customer_care','content_editor']);
grant(['operations.cockpit','operations.summary','operations.refresh','operations.acknowledge','products.list','products.byId','products.lowStock','products.stockHistory','products.adjustStock','orders.list','orders.byId','orders.updateStatus','orders.bulkMarkShipped'],fulfilment);
grant(['orders.list','orders.byId','orders.updateNotes'],[...fulfilment,'customer_care']);
grant(['customers.list','customers.byId','customers.update','customers.notes','customers.addNote','orders.refund','returns.adminList','returns.adminUpdate','returns.adminApprove','returns.adminReject','returns.adminRefund','messages.list','messages.markRead','messages.markAllRead','productQA.adminList','productQA.adminAnswer','productQA.adminReject'],care);
grant(['products.list','products.byId'],[...content,'fulfilment']);
grant(['admin.stats','admin.revenueByDay','admin.topProducts','admin.recentOrders','emailOperations.status','products.create','products.update','products.delete','products.bulkImport','customers.exportCsv','orders.exportCsv','campaigns.list','campaigns.send','subscribers.list','waitlist.byProduct','waitlist.listAll','waitlist.notifyProduct','cart.adminList','cart.sendReminders','subscriptions.adminList','membership.adminList','referral.list','priceHistory.list','merchandising.stats'],operations);
grant(['deliveryConfiguration.adminGet'],operations);
grant(['content.journalAdminList','content.journalSave','content.journalDelete','content.stockistAdminList','content.stockistSave','content.stockistDelete','content.faqAdminList','content.faqSave','content.faqDelete','faq.adminList','faq.create','faq.update','faq.remove','media.list','media.upload','media.remove','contentWorkspace.list','contentWorkspace.get','contentWorkspace.saveDraft','contentWorkspace.requestReview','contentWorkspace.revisions','contentWorkspace.uploadAsset'],content);
 grant(['analytics.businessReport','analytics.snapshot','analytics.alerts','analytics.insights.funnel','analytics.insights.cart','analytics.insights.searches','analytics.insights.devices','analytics.insights.sessions','analytics.insights.productEngagement','analytics.insights.waitlistDemand','analytics.insights.supportTrends','analytics.insights.consentSummary','analytics.insights.quizFunnel','analytics.insights.geoRevenue','copilot.orderReview','copilot.journeys','copilot.journey','copilot.explainJourney','copilot.briefing','copilot.generateBrief','copilot.ask','copilot.fillField','contextualSidekick.request'],operations);

export function staffActionAllowed(user:User,path:string){
 if(user.role!=='admin')return false;
 const role=getEffectiveStaffRole(user);
 return role==='owner'||!!STAFF_ACTIONS[path]?.includes(role);
}
export function requireStaffAction(user:User,path:string){
 if(!staffActionAllowed(user,path))throw new TRPCError({code:'FORBIDDEN',message:'Your staff role does not have permission for this action.'});
}

const HIGH_IMPACT=new Set(['adminAuth.mfaBeginEnroll','adminAuth.mfaConfirm','adminAuth.mfaDisable','products.create','products.update','products.bulkImport','products.delete','shipping.configure','deliveryConfiguration.update','staff.updateRole','staff.decideRefundApproval','orders.refund','returns.adminRefund','discounts.create','discounts.setActive','giftCards.create','storeCredit.issue','customers.exportCsv','orders.exportCsv','aiEdits.approve','siteSettings.set','siteSettings.setBulk','contentWorkspace.publish','contentWorkspace.rollback','contentWorkspace.privateAssetUrl','launchReadiness.recordEvidence']);
export function requireRecentStaffAuth(path:string,authenticatedAt?:number,now=Date.now()){
 if(HIGH_IMPACT.has(path)&&(!authenticatedAt||authenticatedAt>now+30000||now-authenticatedAt>15*60000))throw new TRPCError({code:'FORBIDDEN',message:'Verify your password and authentication code in Admin Security, then retry this action. Verification lasts 15 minutes.'});
}
export async function auditStaffAccess(user:User,path:string){
 const {getDb}=await import('./db');const {adminActionLog}=await import('../drizzle/schema');const db=await getDb();if(!db)throw new TRPCError({code:'INTERNAL_SERVER_ERROR',message:'Access could not be recorded.'});
 await db.insert(adminActionLog).values({adminId:user.id,adminEmail:user.email,action:'staff.access',entity:path,detail:JSON.stringify({phase:'authorised_request',note:'Read/export authorised; this does not attest successful download.'})});
}

export const STAFF_PAGES:Record<string,string>={
 '/admin':'admin.stats','/admin/orders':'orders.list','/admin/products':'products.list','/admin/operations':'operations.cockpit','/admin/customers':'customers.list','/admin/subscriptions':'subscriptions.adminList','/admin/gift-cards':'giftCards.adminList','/admin/discounts':'discounts.list','/admin/returns':'returns.adminList','/admin/memberships':'membership.adminList','/admin/waitlist':'waitlist.listAll','/admin/batches':'batch.adminList','/admin/content':'content.journalAdminList','/admin/faq':'faq.adminList','/admin/reviews':'reviews.adminList','/admin/media':'media.list','/admin/qa':'productQA.adminList','/admin/messages':'messages.list','/admin/subscribers':'subscribers.list','/admin/campaigns':'campaigns.list','/admin/chat-logs':'chat.logs','/admin/analytics':'analytics.businessReport','/admin/merchandising':'merchandising.stats','/admin/price-history':'priceHistory.list','/admin/experiments':'experiments.list','/admin/copilot':'copilot.briefing','/admin/intelligence':'analytics.snapshot','/admin/ai-proposals':'aiEdits.list','/admin/brand-context':'brandContext.get','/admin/ai-settings':'aiSettings.get','/admin/settings':'siteSettings.adminList','/admin/team':'staff.list','/admin/security':'adminAuth.mfaStatus','/admin/launch':'launchReadiness.status','/admin/heartbeat':'heartbeat.list','/admin/stress-test':'owner.only'};
export function allowedStaffPages(user:User){return Object.entries(STAFF_PAGES).filter(([page,action])=>staffActionAllowed(user,action)).map(([page])=>page);}
