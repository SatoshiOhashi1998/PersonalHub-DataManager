import { useEffect, useState } from 'react'
import './App.css'

const BASE_PATH = import.meta.env.BASE_URL.replace(/\/$/, '')

function getCurrentPage() {
  const pathname = window.location.pathname
  const relativePath = pathname.startsWith(BASE_PATH)
    ? pathname.slice(BASE_PATH.length)
    : pathname

  if (relativePath === '' || relativePath === '/') return 'home'
  if (relativePath === '/videos' || relativePath === 'videos') return 'videos'
  return 'not-found'
}

function AppLink({ to, children, ...props }) {
  const href = to === '/' ? `${BASE_PATH}/` : `${BASE_PATH}${to}`

  function handleClick(event) {
    if (
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) return

    event.preventDefault()
    window.history.pushState({}, '', href)
    window.dispatchEvent(new PopStateEvent('popstate'))
  }

  return <a href={href} onClick={handleClick} {...props}>{children}</a>
}

function HomePage() {
  return (
    <section className="page-content">
      <p className="eyebrow">PERSONAL HUB</p>
      <h1>DataManager</h1>
      <p className="page-description">
        PersonalHub のデータを管理するためのページです。
      </p>
      <div className="page-card-grid">
        <AppLink to="/videos" className="page-card">
          <span className="page-card-icon" aria-hidden="true">▶</span>
          <span className="page-card-title">動画</span>
          <span className="page-card-description">動画データを確認する</span>
          <span className="page-card-arrow" aria-hidden="true">→</span>
        </AppLink>
      </div>
    </section>
  )
}

function VideosPage() {
  return (
    <section className="page-content">
      <p className="eyebrow">DATA MANAGER / VIDEOS</p>
      <h1>動画</h1>
      <p className="page-description">
        動画データ管理ページです。ここに動画一覧・検索・編集機能を実装していきます。
      </p>
      <div className="empty-state">
        <span className="empty-state-icon" aria-hidden="true">▶</span>
        <h2>動画データ</h2>
        <p>動画管理機能はこのページに追加します。</p>
      </div>
    </section>
  )
}

function NotFoundPage() {
  return (
    <section className="page-content">
      <p className="eyebrow">404</p>
      <h1>ページが見つかりません</h1>
      <p className="page-description">指定されたページは存在しないか、移動した可能性があります。</p>
      <AppLink to="/" className="back-link">トップページへ戻る</AppLink>
    </section>
  )
}

function App() {
  const [page, setPage] = useState(getCurrentPage)

  useEffect(() => {
    const handlePopState = () => setPage(getCurrentPage())
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [])

  return (
    <div className="app-shell">
      <header className="app-header">
        <AppLink to="/" className="brand">
          <span className="brand-mark">P</span>
          <span>PersonalHub <strong>DataManager</strong></span>
        </AppLink>
        <nav className="main-nav" aria-label="メインナビゲーション">
          <AppLink to="/" className={page === 'home' ? 'nav-link active' : 'nav-link'}>トップ</AppLink>
          <AppLink to="/videos" className={page === 'videos' ? 'nav-link active' : 'nav-link'}>動画</AppLink>
        </nav>
      </header>

      <main className="main-content">
        {page === 'home' && <HomePage />}
        {page === 'videos' && <VideosPage />}
        {page === 'not-found' && <NotFoundPage />}
      </main>

      <footer className="app-footer">
        <span>PersonalHub</span>
        <span>DataManager</span>
      </footer>
    </div>
  )
}

export default App
