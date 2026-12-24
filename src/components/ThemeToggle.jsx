import {Moon,Sun} from 'lucide-react'
import {useTheme} from '../hooks/useTheme'
export default function ThemeToggle(){const [dark,toggle]=useTheme();return <button className="btn !w-10 !h-10 !min-h-0 !p-0" onClick={toggle} aria-label={dark?'Use light theme':'Use dark theme'} title={dark?'Light mode':'Dark mode'}>{dark?<Sun size={16}/>:<Moon size={16}/>}</button>}
