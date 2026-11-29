import { HashRouter, Route, Routes } from 'react-router-dom'
import { Analytics } from '@vercel/analytics/react'
import { SpeedInsights } from '@vercel/speed-insights/react'
import { Layout } from './components/Layout'
import { HomePage } from './pages/HomePage'
import { ExecutiveDetailPage } from './pages/ExecutiveDetailPage'
import { ComparePage } from './pages/ComparePage'

export function App() {
  return (
    <HashRouter>
      <Layout>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/executive/:slug" element={<ExecutiveDetailPage />} />
          <Route path="/compare" element={<ComparePage />} />
        </Routes>
      </Layout>
      <Analytics />
      <SpeedInsights />
    </HashRouter>
  )
}

export default App
