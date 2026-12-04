import type { ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'

interface LayoutProps {
  children: ReactNode
}

export function Layout({ children }: LayoutProps) {
  const location = useLocation()
  const isCompare = location.pathname === '/compare'

  return (
    <>
      <header className="nav">
        <div className="wrap nav__bar">
          <a className="skip-link" href="#top">
            跳至主要內容
          </a>
          <Link className="nav__logo" to="/">
            <span className="mark" data-mark="arc" aria-hidden="true" />
            台灣地方首長
          </Link>

          <nav className="nav__links" aria-label="主導覽">
            <div className="nav__item">
              <a
                className="nav__link"
                href="#overview"
                aria-current={!isCompare && location.pathname === '/' ? 'page' : undefined}
              >
                總覽{' '}
                <svg className="chev" viewBox="0 0 12 12" aria-hidden="true">
                  <path
                    d="M3 4.5l3 3 3-3"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </a>
              <div className="nav__menu">
                <div className="wrap grid">
                  <a className="menu-card span-4" href="#overview">
                    <span className="t-card">22 縣市總覽</span>
                    <span className="t-small" style={{ color: 'var(--muted)' }}>
                      依屆別、政黨與得票率篩選歷任首長
                    </span>
                  </a>
                  <a className="menu-card span-4" href="#chapters">
                    <span className="t-card">三層資料核對</span>
                    <span className="t-small" style={{ color: 'var(--muted)' }}>
                      中選會計票、選舉公報與開放資料關聯
                    </span>
                  </a>
                  <Link className="menu-card span-4" to="/compare">
                    <span className="t-card">跨區首長比較</span>
                    <span className="t-small" style={{ color: 'var(--muted)' }}>
                      並列檢視各縣市得票率、投票率與政見
                    </span>
                  </Link>
                </div>
              </div>
            </div>
            <div className="nav__item">
              <a className="nav__link" href="#chapters">
                核對流程
              </a>
            </div>
            <div className="nav__item">
              <a className="nav__link" href="#sources">
                資料來源
              </a>
            </div>
            <div className="nav__item">
              <a className="nav__link" href="#faq">
                常見問題
              </a>
            </div>
          </nav>

          <div className="nav__actions">
            <Link
              className="btn btn--primary"
              to="/compare"
              aria-current={isCompare ? 'page' : undefined}
            >
              比較跨區首長
            </Link>
          </div>

          <button
            className="nav__toggle"
            type="button"
            aria-expanded="false"
            aria-label="開啟選單"
          >
            <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
              <path
                d="M2 5h14M2 13h14"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>
      </header>

      <main id="top">{children}</main>

      <footer className="footer closing footer--statement" id="contact" aria-labelledby="close-h">
        <div className="wrap">
          <div className="closing__cta close--word">
            <div className="section-head">
              <h2 id="close-h">開始跨縣市比較首長資料</h2>
              <Link className="btn btn--primary btn--xl" to="/compare">
                比較跨區首長
                <svg className="m-arrow" viewBox="0 0 12 12" aria-hidden="true">
                  <path className="m-arrow__stem" d="M1 6h8" />
                  <path className="m-arrow__head" d="M4.5 2.5 8 6l-3.5 3.5" />
                </svg>
              </Link>
            </div>
            <div className="close__wordmark" aria-hidden="true">
              TAIWAN MAYOR
            </div>
          </div>

          <div className="closing__links">
            <div className="grid">
              <div className="span-4 stack-5">
                <Link className="nav__logo" to="/">
                  <span className="mark" data-mark="arc" aria-hidden="true" />
                  台灣地方首長
                </Link>
                <p className="footer__lede">
                  彙整 2014 至 2026 年台灣 22 縣市長選舉與政見公開資料。
                </p>
              </div>

              <div className="span-2 footer__col">
                <h3>平台功能</h3>
                <ul>
                  <li>
                    <a href="#overview">全台總覽</a>
                  </li>
                  <li>
                    <a href="#chapters">核對流程</a>
                  </li>
                  <li>
                    <a href="#sources">資料來源</a>
                  </li>
                  <li>
                    <a href="#faq">常見問題</a>
                  </li>
                </ul>
              </div>

              <div className="span-2 footer__col">
                <h3>跨區比較</h3>
                <ul>
                  <li>
                    <Link to="/compare">比較跨區首長</Link>
                  </li>
                  <li>
                    <a href="#overview">六都首長</a>
                  </li>
                  <li>
                    <a href="#overview">十六縣市</a>
                  </li>
                </ul>
              </div>

              <div className="span-2 footer__col">
                <h3>官方來源</h3>
                <ul>
                  <li>
                    <a href="https://db.cec.gov.tw/" target="_blank" rel="noopener noreferrer">
                      中選會資料庫
                    </a>
                  </li>
                  <li>
                    <a href="https://bulletin.cec.gov.tw/" target="_blank" rel="noopener noreferrer">
                      官方選舉公報
                    </a>
                  </li>
                  <li>
                    <a href="https://data.gov.tw/" target="_blank" rel="noopener noreferrer">
                      政府開放資料
                    </a>
                  </li>
                </ul>
              </div>

              <div className="span-2 footer__col">
                <h3>計票與授權</h3>
                <ul>
                  <li>
                    <a href="https://vote.cec.gov.tw/" target="_blank" rel="noopener noreferrer">
                      115年計票網站
                    </a>
                  </li>
                  <li>
                    <a
                      href="https://www.gnu.org/licenses/gpl-3.0.html"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      GPL-3.0 授權
                    </a>
                  </li>
                </ul>
              </div>
            </div>

            <div className="footer__legal">
              <span>&copy; 2026 台灣地方首長資料探索平台</span>
              <details className="credits">
                <summary>公開肖像來源：Wikimedia Commons 與 Wikidata</summary>
                <p>
                  各縣市長公開肖像取自 Wikimedia Commons 與 Wikidata 公開授權檔案，並於首長個人頁面標註個別檔案來源。
                </p>
              </details>
            </div>
          </div>
        </div>
      </footer>
    </>
  )
}
