// Owner-decision evidence (simulation DB only): with a 5-item parcel limit, does the Complete Protocol set sell and reconcile?
const BASE='http://127.0.0.1:3431'; const H={'content-type':'application/json','x-forwarded-for':'10.88.0.20'};
(async()=>{
  const login=await fetch(BASE+'/api/trpc/adminAuth.login',{method:'POST',headers:H,body:JSON.stringify({json:{email:'owner.fixture@example.test',password:'Fixture-Owner-2026!x'}})});
  const cookie=(login.headers.getSetCookie()||[]).map(s=>s.split(';')[0]).join('; ');
  const get=await (await fetch(BASE+'/api/trpc/deliveryConfiguration.adminGet',{headers:{...H,cookie}})).json(); const cfg=get.result.data.json;
  cfg.packaging.capacityMaxItems=Number(process.argv[2]||5);
  const r=await fetch(BASE+'/api/trpc/deliveryConfiguration.'+(process.argv[3]||'update'),{method:'POST',headers:{...H,cookie},body:JSON.stringify({json:cfg})});
  console.log('update', r.status, (await r.text()).slice(0,200));
})();
