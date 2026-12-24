import {createClient} from 'npm:@supabase/supabase-js@2'
const env=(k:string)=>Deno.env.get(k)??''
const USER='mdsabbirlabs'
const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info, x-cron-secret','Access-Control-Allow-Methods':'POST, OPTIONS'}
const reply=(b:unknown,status=200)=>new Response(JSON.stringify(b),{status,headers:{...cors,'Content-Type':'application/json'}})

async function gh(url:string):Promise<Response>{
  const headers:Record<string,string>={Accept:'application/vnd.github+json','User-Agent':'devspace'}
  if(env('GITHUB_TOKEN'))headers.Authorization=`Bearer ${env('GITHUB_TOKEN')}`
  for(let i=0;;i++){
    const r=await fetch(url,{headers,signal:AbortSignal.timeout(15000)}).catch(e=>{if(i>=2)throw e;return null})
    if(r&&(r.status<500||i>=2)){
      if(r.status===429||(r.status===403&&r.headers.get('x-ratelimit-remaining')==='0'))throw new Error('GitHub rate limit reached; data preserved')
      return r
    }
    await new Promise(ok=>setTimeout(ok,1000*(i+1)))
  }
}
const isPublic=(r:any)=>r.private===false&&r.owner?.login?.toLowerCase()===USER
const row=(r:any)=>{
  if(!Number.isInteger(r?.id)||!r.name||!r.html_url)throw new Error('Malformed GitHub response')
  return{id:r.id,name:r.name,full_name:r.full_name,description:r.description,html_url:r.html_url,homepage:r.homepage||null,language:r.language,stargazers_count:r.stargazers_count,forks_count:r.forks_count,is_fork:r.fork,visibility:'public',pushed_at:r.pushed_at,updated_at:r.updated_at}
}
Deno.serve(async req=>{
  if(req.method==='OPTIONS')return new Response('ok',{headers:cors})
  if(req.method!=='POST')return reply({error:'Use POST'},405)
  const secret=env('CRON_SECRET')
  if(!(secret&&req.headers.get('x-cron-secret')===secret)){
    const user=createClient(env('SUPABASE_URL'),env('SUPABASE_ANON_KEY'),{global:{headers:{Authorization:req.headers.get('Authorization')??''}}})
    const {data,error}=await user.rpc('is_admin')
    if(error||data!==true)return reply({error:'Admin access required'},403)
  }
  const db=createClient(env('SUPABASE_URL'),env('SUPABASE_SERVICE_ROLE_KEY'))
  const started=new Date().toISOString()
  const token=crypto.randomUUID()
  const lock=await db.rpc('lock_sync',{token})
  if(lock.error)return reply({error:lock.error.message},500)
  if(!lock.data)return reply({error:'A sync is already running'},409)
  const renew=async()=>{
    const {data,error}=await db.rpc('lock_sync',{token})
    if(error||!data)throw new Error('Sync lock lost; nothing changed')
  }
  try{
    const found=new Map<number,ReturnType<typeof row>>()
    for(let page=1;;page++){
      await renew()
      const r=await gh(`https://api.github.com/users/${USER}/repos?type=owner&sort=created&per_page=100&page=${page}`)
      if(!r.ok)throw new Error(`GitHub returned ${r.status}`)
      const list=await r.json()
      if(!Array.isArray(list))throw new Error('Malformed GitHub response')
      for(const x of list){
        if(typeof x?.private!=='boolean'||!x.owner?.login)throw new Error('Malformed GitHub response')
        if(isPublic(x))found.set(x.id,row(x))
      }
      if(!r.headers.get('link')?.includes('rel="next"'))break
    }
    // Confirm each missing repository individually before it can be deleted.
    const known:number[]=[]
    for(let from=0;;){
      const {data,error}=await db.from('repositories').select('id').order('id').range(from,from+999)
      if(error)throw error
      known.push(...data.map(x=>x.id))
      if(!data.length)break
      from+=data.length
    }
    for(const id of known.filter(id=>!found.has(id))){
      await renew()
      const r=await gh(`https://api.github.com/repositories/${id}`)
      if(r.status===404||r.status===451)continue
      if(!r.ok)throw new Error(`Could not confirm repository ${id}: ${r.status}`)
      const x=await r.json()
      if(x?.id!==id||typeof x.private!=='boolean'||!x.owner?.login)throw new Error('Malformed GitHub response')
      if(isPublic(x))found.set(id,row(x))
    }
    const {data,error}=await db.rpc('apply_sync',{repos:[...found.values()],started,token})
    if(error)throw error
    return reply(data)
  }catch(e){
    const message=(e as Error).message??String(e)
    await db.from('sync_logs').insert({status:'failed',error_message:message,started_at:started})
    return reply({error:message},502)
  }finally{
    await db.rpc('lock_sync',{token,release:true})
  }
})
