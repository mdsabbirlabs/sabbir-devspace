import {useEffect,useState} from 'react'
import {db} from '../lib/supabase'
export function useAuth(){
  const [a,set]=useState({loading:true,session:null,admin:false,error:''})
  useEffect(()=>{
    if(!db)return set({loading:false,error:'Supabase is not configured.'})
    let seq=0
    const check=async session=>{const n=++seq
      const r=session?await db.rpc('is_admin'):{data:false}
      if(n===seq)set(p=>({loading:false,session,admin:r.error?p.admin&&p.session?.user.id===session?.user.id:r.data===true,error:r.error?.message||''}))}
    const {data}=db.auth.onAuthStateChange((_,s)=>setTimeout(()=>check(s),0))
    return()=>data.subscription.unsubscribe()
  },[])
  return a
}
