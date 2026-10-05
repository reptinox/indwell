import './App.css'
import { Routes, Route } from 'react-router-dom'

import Header from './components/Header'
import Home from './pages/Home'
import FindVerses from './pages/FindVerses'
import Bible from './pages/Bible'
import Profile from './pages/Profile'

function App() {
  return (
    <>
      <Header />

      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/find" element={<FindVerses />} />
        <Route path="/bible" element={<Bible />} />
        <Route path="/profile" element={<Profile />} />
      </Routes>
    </>
  )
}

export default App