import { useCallback, useEffect, useState } from 'react';

import Notifications from './Notifications';
import Orders from './Orders';
import MongoOrders from './MongoOrders';
import Dashboard from './Dashboard';
import CustomerOrders from './CustomerOrders';
import Icon from './components/Icon';

import { loginUser, registerUser, fetchProfile } from './api';
import { initials } from './lib/format';
import './App.css';

const DATABASES = [
  { id: 'postgres', full: 'PostgreSQL', short: 'PG' },
  { id: 'mongo', full: 'MongoDB', short: 'Mongo' }
];

const SECTIONS = [
  { id: 'orders', label: 'Заказы', icon: 'orders' },
  { id: 'analytics', label: 'Аналитика', icon: 'analytics' }
];

function readDatabase() {
  const requested = new URLSearchParams(window.location.search).get('db');

  if (requested === 'mongo' || requested === 'postgres') {
    return requested;
  }

  return localStorage.getItem('database') === 'mongo'
    ? 'mongo'
    : 'postgres';
}

function readTheme() {
  const saved = localStorage.getItem('theme');

  if (saved === 'light' || saved === 'dark') {
    return saved;
  }

  return window.matchMedia?.('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light';
}

function App() {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);

  const [database, setDatabase] = useState(readDatabase);
  const [section, setSection] = useState('orders');
  const [theme, setTheme] = useState(readTheme);

  const [feedOpen, setFeedOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);

  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  // Тема оформления сохраняется между сессиями
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('theme', theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem('database', database);
  }, [database]);

  // Проверка сохранённого токена при открытии сайта
  useEffect(() => {
    let active = true;

    async function checkAuth() {
      const token = localStorage.getItem('token');

      if (token) {
        try {
          const response = await fetchProfile();

          if (active) {
            setUser(response.data);
          }
        } catch {
          localStorage.removeItem('token');
        }
      }

      if (active) {
        setChecking(false);
      }
    }

    checkAuth();

    return () => {
      active = false;
    };
  }, []);

  const handleLogout = useCallback(() => {
    localStorage.removeItem('token');

    setUser(null);
    setEmail('');
    setPassword('');
    setError('');
    setMessage('');
    setFeedOpen(false);
    setMenuOpen(false);
    setUnread(0);
    setSection('orders');
  }, []);

  // Истёкший JWT: axios-перехватчик присылает событие, сессия закрывается
  useEffect(() => {
    function onExpired() {
      handleLogout();
      setError('Сессия истекла. Войдите заново.');
    }

    window.addEventListener('auth:expired', onExpired);

    return () => window.removeEventListener('auth:expired', onExpired);
  }, [handleLogout]);

  const openFeed = useCallback(() => {
    setUnread(0);
    setFeedOpen(true);
  }, []);

  async function handleSubmit(event) {
    event.preventDefault();

    setError('');
    setMessage('');
    setLoading(true);

    try {
      if (mode === 'login') {
        const response = await loginUser({ email, password });

        localStorage.setItem('token', response.data.token);

        const profile = await fetchProfile();

        setUser(profile.data);
      } else {
        const response = await registerUser({ email, password });

        setMode('login');
        setMessage(
          response.data?.user?.role === 'admin'
            ? 'Аккаунт создан. Войдите в систему.'
            : 'Аккаунт создан. Войдите, чтобы оформить заказ.'
        );
        setPassword('');
      }
    } catch (err) {
      localStorage.removeItem('token');

      setError(
        err.response?.data?.error ||
          'Не удалось выполнить запрос. Проверьте соединение с сервером.'
      );
    } finally {
      setLoading(false);
    }
  }

  if (checking) {
    return (
      <div className="boot-screen">
        <div className="boot-logo">FD</div>
        <div className="spinner" />
        <p className="muted">Проверка авторизации…</p>
      </div>
    );
  }

  // ----------------------------- Экран входа -----------------------------
  if (!user) {
    return (
      <div className="auth-page">
        <div className="auth-glow auth-glow--one" />
        <div className="auth-glow auth-glow--two" />

        <section className="auth-form-wrap">
          <div className="auth-brand auth-brand--card">
            <span className="brand-mark">FD</span>
            <span>
              <strong>Food Delivery</strong>
              <small>Доставка еды к вашей двери</small>
            </span>
          </div>

          <form className="auth-card" onSubmit={handleSubmit}>
            <div className="auth-card-head">
              <h2>{mode === 'login' ? 'Вход в систему' : 'Регистрация'}</h2>
              <p className="page-subtitle">
                {mode === 'login'
                  ? 'Войдите, чтобы оформить заказ и следить за доставкой'
                  : 'Создайте аккаунт, чтобы заказать доставку еды'}
              </p>
            </div>

            <label className="field">
              <span>Email</span>
              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
                autoComplete="email"
                required
              />
            </label>

            <label className="field">
              <span>Пароль</span>
              <input
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Минимум 6 символов"
                autoComplete={
                  mode === 'login' ? 'current-password' : 'new-password'
                }
                minLength={6}
                required
              />
            </label>

            {error && <div className="alert alert-error">{error}</div>}
            {message && <div className="alert alert-success">{message}</div>}

            <button
              className="btn btn-primary btn-block"
              type="submit"
              disabled={loading}
            >
              {loading && <span className="spinner" />}
              {loading
                ? 'Подождите…'
                : mode === 'login'
                  ? 'Войти'
                  : 'Зарегистрироваться'}
            </button>

            <p className="auth-switch">
              {mode === 'login' ? 'Нет аккаунта?' : 'Уже есть аккаунт?'}{' '}
              <button
                type="button"
                className="link-button"
                onClick={() => {
                  setMode(mode === 'login' ? 'register' : 'login');
                  setError('');
                  setMessage('');
                }}
              >
                {mode === 'login' ? 'Регистрация' : 'Войти'}
              </button>
            </p>
          </form>

          <p className="auth-footnote">
            Быстрое оформление · понятный статус · доставка вовремя
          </p>
        </section>
      </div>
    );
  }

  // ------------------------- Личный кабинет клиента -----------------------
  if (user.role !== 'admin') {
    return (
      <CustomerOrders
        user={user}
        database={database}
        theme={theme}
        onToggleTheme={() =>
          setTheme(theme === 'dark' ? 'light' : 'dark')
        }
        onLogout={handleLogout}
      />
    );
  }

  // ----------------------------- Рабочая зона ----------------------------
  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="container app-header-inner">
          <div className="brand">
            <span className="brand-mark">FD</span>
            <span className="brand-text">
              <strong>Food Delivery</strong>
              <small>Панель управления</small>
            </span>
          </div>

          <div
            className="segmented db-switch"
            role="group"
            aria-label="Выбор хранилища"
          >
            {DATABASES.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={database === item.id}
                onClick={() => setDatabase(item.id)}
              >
                <span className="db-full">{item.full}</span>
                <span className="db-short">{item.short}</span>
              </button>
            ))}
          </div>

          <nav className="header-nav">
            {SECTIONS.map((item) => (
              <button
                key={item.id}
                type="button"
                className={section === item.id ? 'is-active' : ''}
                onClick={() => setSection(item.id)}
              >
                <Icon name={item.icon} size={17} />
                {item.label}
              </button>
            ))}
          </nav>

          <div className="header-actions">
            <button
              type="button"
              className="btn btn-ghost btn-icon"
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              title="Сменить тему оформления"
              aria-label="Сменить тему оформления"
            >
              <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={18} />
            </button>

            <button
              type="button"
              className={`btn btn-ghost btn-icon bell${
                unread > 0 ? ' has-unread' : ''
              }`}
              onClick={openFeed}
              title="Центр событий"
              aria-label="Центр событий"
            >
              <Icon name="bell" size={18} />
              {unread > 0 && (
                <span className="bell-badge">{unread > 9 ? '9+' : unread}</span>
              )}
            </button>

            <div className="user-chip">
              <span className="avatar">{initials(user.email)}</span>
              <span className="user-chip-text">
                <strong>{user.email}</strong>
                <small>Администратор</small>
              </span>
            </div>

            <button
              type="button"
              className="btn btn-outline btn-sm logout-desktop"
              onClick={handleLogout}
            >
              Выйти
            </button>

            <button
              type="button"
              className="btn btn-ghost btn-icon burger"
              onClick={() => setMenuOpen((open) => !open)}
              aria-label="Меню"
              aria-expanded={menuOpen}
            >
              <Icon name={menuOpen ? 'close' : 'menu'} size={19} />
            </button>
          </div>
        </div>

        {menuOpen && (
          <div className="mobile-menu container">
            <div className="mobile-menu-user">
              <span className="avatar">{initials(user.email)}</span>
              <span>
                <strong>{user.email}</strong>
                <small>Администратор</small>
              </span>
            </div>

            <button
              type="button"
              className="btn btn-outline btn-block"
              onClick={() => {
                setTheme(theme === 'dark' ? 'light' : 'dark');
                setMenuOpen(false);
              }}
            >
              {theme === 'dark' ? 'Светлая тема' : 'Тёмная тема'}
            </button>

            <button
              type="button"
              className="btn btn-primary btn-block"
              onClick={handleLogout}
            >
              Выйти
            </button>
          </div>
        )}
      </header>

      <main className="app-main container">
        {section === 'orders' &&
          (database === 'postgres' ? <Orders /> : <MongoOrders />)}

        {section === 'analytics' && (
          <Dashboard
            database={database}
            onOpenOrders={() => setSection('orders')}
          />
        )}
      </main>

      <nav className="mobile-nav">
        {SECTIONS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={section === item.id ? 'is-active' : ''}
            onClick={() => setSection(item.id)}
          >
            <Icon name={item.icon} size={20} />
            {item.label}
          </button>
        ))}

        <button
          type="button"
          className={feedOpen ? 'is-active' : ''}
          onClick={openFeed}
        >
          <Icon name="bell" size={19} />
          События
          {unread > 0 && <i className="dot" />}
        </button>
      </nav>

      <Notifications
        database={database}
        open={feedOpen}
        onClose={() => setFeedOpen(false)}
        onUnread={() => setUnread((count) => count + 1)}
      />
    </div>
  );
}

export default App;
