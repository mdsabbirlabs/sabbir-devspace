import {BrowserRouter,Routes,Route,Navigate,useParams} from 'react-router-dom'
import {useAuth} from './hooks/useAuth'
import {db} from './lib/supabase'
import Home from './pages/Home'
import AdminLogin from './pages/AdminLogin'
import AdminDashboard from './pages/AdminDashboard'
function AdminRoute(){
  const {page}=useParams(), a=useAuth()
  if(a.loading)return <p className="p-8">Checking access…</p>
  if(page==='login')return a.admin?<Navigate to="/admin/dashboard" replace/>:a.session?<div className="p-8 space-y-3"><p>This account is not an administrator. {a.error}</p><button className="btn" onClick={()=>db.auth.signOut()}>Log out</button></div>:<AdminLogin error={a.error}/>
  if(!['dashboard','projects','settings','sync-history'].includes(page))return <Navigate to="/admin/dashboard" replace/>
  if(!a.admin)return <Navigate to="/admin/login" replace/>
  return <AdminDashboard page={page}/>
}
export default function App(){
  return <BrowserRouter><Routes>
    <Route path="/" element={<Home/>}/><Route path="/admin" element={<Navigate to="/admin/dashboard" replace/>}/>
    <Route path="/admin/:page" element={<AdminRoute/>}/><Route path="*" element={<Navigate to="/" replace/>}/>
  </Routes></BrowserRouter>
}
