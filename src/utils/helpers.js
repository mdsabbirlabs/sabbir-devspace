export const DEFAULTS={name:'MD. Sabbir Ahmed',title:'Aspiring Full-Stack Developer',description:'I am a Computer Science and Engineering student who enjoys building modern web applications and turning ideas into functional digital products. I learn by building, experimenting, and solving real-world problems.',portfolio:'',email:'',github:'https://github.com/mdsabbirlabs',linkedin:'',facebook:'',instagram:'',x:''}
export const safeUrl=u=>/^https?:\/\//i.test(u||'')?u:null
export const pinnedOf=r=>r.filter(x=>x.pinned).sort((a,b)=>a.order-b.order||a.id-b.id)
export const matches=(r,q,lang)=>(!lang||r.language===lang)&&[r.name,r.description,r.language].join(' ').toLowerCase().includes(q.trim().toLowerCase())

export function paginate(list,page,size=5){
  const pages=Math.max(1,Math.ceil(list.length/size)),current=Math.min(Math.max(1,page),pages)
  return{pages,current,items:list.slice((current-1)*size,current*size)}
}
