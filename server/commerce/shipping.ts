import {z} from 'zod';
import {router,publicProcedure,adminProcedure} from '../_core/trpc';
import {shippingPolicySchema,shippingQuote} from '../../shared/shippingPolicy';
import {getShippingPolicyFromConfiguration,updateShippingPolicy} from './deliveryConfiguration';
export async function getShippingPolicy(){
 return getShippingPolicyFromConfiguration();
}
export const shippingRouter=router({
 policy:publicProcedure.query(()=>getShippingPolicy()),
 quote:publicProcedure.input(z.object({subtotalCents:z.number().int().min(0).max(100000000),country:z.string().length(2)})).query(async({input})=>shippingQuote(await getShippingPolicy(),input.subtotalCents,input.country)),
 configure:adminProcedure.input(shippingPolicySchema).mutation(async({input,ctx})=>{await updateShippingPolicy(input,ctx.user);return {ok:true};}),
});
