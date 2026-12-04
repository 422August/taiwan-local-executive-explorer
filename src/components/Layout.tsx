import { Link, useLocation } from 'react-router-dom'
import { ExternalLink } from 'lucide-react'
import type { ReactNode } from 'react'

interface LayoutProps {
  children: ReactNode
}

export function Layout({ children }: LayoutProps) {
  const location = useLocation()

  const navItems = [
    { to: '/', label: '全台總覽' },
    { to: '/compare', label: '跨區比較' },
  ]

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F3EE] text-[#111315]">
      <header className="sticky top-0 z-30 border-b border-[#E0DBD1] bg-white/95 backdrop-blur-md">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex h-16 items-center justify-between gap-4">
            <Link to="/" className="group flex items-center gap-3 no-underline">
              <img
                src="./favicon.svg"
                alt=""
                aria-hidden="true"
                className="h-8 w-8 rounded-md transition-transform group-hover:scale-105"
              />
              <span className="font-editorial text-lg sm:text-xl font-bold tracking-tight text-[#111315]">
                台灣地方首長
              </span>
            </Link>

            <nav className="flex items-center gap-6 h-full">
              {navItems.map((item) => {
                const active =
                  item.to === '/'
                    ? location.pathname === '/' || location.pathname.startsWith('/executive')
                    : location.pathname === item.to
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    className={`inline-flex h-full items-center border-b-2 px-1 text-sm font-semibold transition-colors ${
                      active
                        ? 'border-[#111315] text-[#111315]'
                        : 'border-transparent text-stone-500 hover:text-[#111315]'
                    }`}
                  >
                    {item.label}
                  </Link>
                )
              })}
            </nav>
          </div>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
        {children}
      </main>

      <footer className="border-t-2 border-[#111315] bg-white py-8 text-xs text-stone-600">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <p className="leading-relaxed">
            資料來源：中央選舉委員會、官方選舉公報、政府資料開放平台、Wikidata。
          </p>
          <div className="flex flex-wrap gap-x-5 gap-y-2 shrink-0 font-medium">
            <a
              href="https://vote.cec.gov.tw/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[#1B3B5A] hover:underline"
            >
              115年計票網站 <ExternalLink className="h-3 w-3" />
            </a>
            <a
              href="https://db.cec.gov.tw/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[#1B3B5A] hover:underline"
            >
              中選會資料庫 <ExternalLink className="h-3 w-3" />
            </a>
            <a
              href="https://bulletin.cec.gov.tw/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[#1B3B5A] hover:underline"
            >
              選舉公報 <ExternalLink className="h-3 w-3" />
            </a>
            <a
              href="https://data.gov.tw/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[#1B3B5A] hover:underline"
            >
              政府開放資料 <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>
      </footer>
    </div>
  )
}
