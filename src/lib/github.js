export const USERNAME='mdsabbirlabs'
export async function fetchProfile(){
  try{
    const c=JSON.parse(localStorage.ghProfile||'null')
    if(c&&Date.now()-c.at<3600000)return c.data
  }catch{}
  const r=await fetch(`https://api.github.com/users/${USERNAME}`)
  if(!r.ok)throw new Error(`GitHub ${r.status}`)
  const data=await r.json()
  try{localStorage.ghProfile=JSON.stringify({at:Date.now(),data})}catch{}
  return data
}
