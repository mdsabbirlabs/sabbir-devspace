import {useState} from 'react'
export function useTheme(){
  const [dark,set]=useState(()=>document.documentElement.classList.contains('dark'))
  const toggle=()=>{document.documentElement.classList.toggle('dark',!dark);try{localStorage.theme=dark?'light':'dark'}catch{}set(!dark)}
  return[dark,toggle]
}
