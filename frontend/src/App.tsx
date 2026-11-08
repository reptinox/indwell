
import './App.css'
import { Routes, Route } from 'react-router-dom'

import Header from './components/Header'
import Home from './pages/Home'
import FindVerses from './pages/FindVerses'
import Bible from './pages/Bible'
import Profile from './pages/Profile'
import Login from './pages/Login'
import SignUp from './pages/SignUp'
import Memorize from './pages/Memorize'
import MyVerses from './pages/MyVerses'
import Memory from './pages/Memory'
import AllVerses from './pages/AllVerses'
import FolderVerses from './pages/FolderVerses'
import RequireAuth from './auth/RequireAuth'

function App() {
  return (
    <>
      <Header />

      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/find" element={<FindVerses />} />
        <Route path="/bible" element={<Bible />} />

        <Route element={<RequireAuth />}>
          <Route path="/profile" element={<Profile />} />
          <Route path="/memorize" element={<Memorize />} />
          <Route path="/my-verses" element={<MyVerses />} />
          <Route path="/memory" element={<Memory />} />
          <Route path="/my-verses/all" element={<AllVerses />} />
          <Route path="/my-verses/folders/:id" element={<FolderVerses />} />
        </Route>

        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<SignUp />} />
      </Routes>
    </>
  )
}

export default App
