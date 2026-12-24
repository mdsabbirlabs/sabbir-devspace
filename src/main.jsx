import {Component} from 'react'
import {createRoot} from 'react-dom/client'
import App from './App'
import './index.css'
class Boundary extends Component{state={bad:false};static getDerivedStateFromError(){return{bad:true}}render(){return this.state.bad?<p className="p-8">Something went wrong. Reload the page.</p>:this.props.children}}
createRoot(document.getElementById('root')).render(<Boundary><App/></Boundary>)
