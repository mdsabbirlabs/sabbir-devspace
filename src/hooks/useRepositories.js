import {useCallback,useEffect,useRef,useState} from 'react'
import {db} from '../lib/supabase'
import {DEFAULTS} from '../utils/helpers'
export function useRepositories(){
  const [s,set]=useState({repos:[],settings:DEFAULTS,loading:true,error:''})
  const seq=useRef(0)
  const reload=useCallback(async()=>{
    if(!db)return set(p=>({...p,loading:false,error:'Supabase is not configured. Add the variables from .env.example.'}))
    const n=++seq.current
    const all=[];let error
    for(let from=0;;){
      const r=await db.from('repositories').select('*,project_settings(pinned,pin_order)').order('pushed_at',{ascending:false}).order('id').range(from,from+999)
      if(r.error){error=r.error;break}
      all.push(...r.data);if(!r.data.length)break
      from+=r.data.length
    }
    const st=await db.from('site_settings').select('value').eq('key','profile').maybeSingle()
    error=error||st.error
    if(n!==seq.current)return
    if(error)return set(p=>({...p,loading:false,error:error.message}))
    set({repos:all.map(r=>{const p=[].concat(r.project_settings||[])[0];return{...r,pinned:!!p?.pinned,order:p?.pin_order??0}}),settings:{...DEFAULTS,...st.data?.value},loading:false,error:''})
  },[])
  useEffect(()=>{reload()},[reload])
  return{...s,reload}
}
