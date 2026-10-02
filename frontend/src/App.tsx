import './App.css'
import { Routes, Route } from 'react-router-dom'

import Header from './components/Header'
import Home from './pages/Home'
import FindVerses from './pages/FindVerses'

function App() {
  return (
    <>
      <Header />

      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/find" element={<FindVerses />} />
      </Routes>
    </>
  )
}

export default App