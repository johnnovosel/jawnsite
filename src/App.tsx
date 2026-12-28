import { Routes, Route, useLocation } from 'react-router-dom'
import Layout from './components/Layout'
import HomePage from './pages/HomePage'
import BooksPage from './pages/BooksPage'
import NotFoundPage from './pages/NotFoundPage'

// BooksPage reads the URL only on mount, so remount it on every navigation.
function Catalogue() {
  return <BooksPage key={useLocation().key} />
}

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/books" element={<Catalogue />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}
