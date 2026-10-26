import './App.css'
import { Routes, Route } from 'react-router-dom'

import Header from './components/Header'
import Home from './pages/Home'
import FindVerses from './pages/FindVerses'
import Bible from './pages/Bible'
import Profile from './pages/Profile'
import Login from './pages/Login'
import SignUp from './pages/SignUp'
import RequireAuth from './auth/RequireAuth'

function App() {
  return (
    <>
      <Header />

      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/find" element={<FindVerses />} />
        <Route path="/bible" element={<Bible />} />
        <Route element={<RequireAuth />}><Route path="/profile" element={<Profile />} /></Route>
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<SignUp />} />
      </Routes>
    </>
  )
}

export default App