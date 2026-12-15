import {useState} from 'react';
import {trpc} from '@/lib/trpc';
export default function AdminReauthentication(){
 const me=trpc.auth.me.useQuery();const login=trpc.adminAuth.login.useMutation({onSuccess:()=>{setPassword('');setCode('');}});
 const [password,setPassword]=useState(''),[code,setCode]=useState('');
 return <form className="border bg-white p-5 mb-6 space-y-3" onSubmit={e=>{e.preventDefault();if(me.data?.email)login.mutate({email:me.data.email,password,code:code||undefined});}}>
 <h2 className="font-medium">Verify identity for sensitive actions</h2><p className="text-sm">Exports, financial approvals and important settings require verification within the last 15 minutes. Your password stays unchanged.</p>
 <label className="block text-sm">Current password<input className="border p-2 w-full" type="password" autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)}/></label>
 {me.data?.mfaEnabled&&<label className="block text-sm">Authentication code<input className="border p-2 w-full" autoComplete="one-time-code" inputMode="numeric" maxLength={6} required value={code} onChange={e=>setCode(e.target.value)}/></label>}
 <button className="border px-4 py-2" disabled={login.isPending}>Verify identity</button>{login.isSuccess&&<p role="status">Identity verified. You can return to your action.</p>}{login.error&&<p role="alert">{login.error.message}</p>}</form>;
}
