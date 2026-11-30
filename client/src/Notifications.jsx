
import { useEffect, useRef, useState } from 'react';
import { createSocket } from './socket';
import './notification.css';

function formatTime(value) {
  if (!value) return '';
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return '';

  return date.toLocaleTimeString('ru-RU', {
    hour: '2-digit',
    minute: '2-digit'
  });
}

function getNotificationType(action) {
  switch (action) {
    case 'created':
      return {
        title: 'Новый заказ',
        icon: '+',
        className: 'created'
      };
    case 'updated':
      return {
        title: 'Заказ обновлён',
        icon: '↻',
        className: 'updated'
      };
    case 'deleted':
      return {
        title: 'Заказ удалён',
        icon: '×',
        className: 'deleted'
      };
    case 'presence':
      return {
        title: 'Активность',
        icon: '•',
        className: 'presence'
      };
    default:
      return {
        title: 'Уведомление',
        icon: '!',
        className: 'default'
      };
  }
}

function Notifications({ database }) {
  const [notifications, setNotifications] = useState([]);
  const [toasts, setToasts] = useState([]);
  const [connectionStatus, setConnectionStatus] = useState('Подключение');
  const timers = useRef([]);

  useEffect(() => {
    const token = localStorage.getItem('token');

    if (!token) {
      setConnectionStatus('Нет авторизации');
      return;
    }

    const room =
      database === 'postgres' ? 'postgres-orders' : 'mongo-orders';

    const socket = createSocket(database, token);

    function addNotification(data) {
      const notification = {
        id: `${Date.now()}-${Math.random()}`,
        action: data.action || 'default',
        message: data.message || 'Произошло событие',
        orderId: data.orderId,
        timestamp: data.timestamp || new Date()
      };

      setNotifications(previous =>
        [notification, ...previous].slice(0, 10)
      );

      setToasts(previous =>
        [notification, ...previous].slice(0, 4)
      );

      const timer = setTimeout(() => {
        setToasts(previous =>
          previous.filter(item => item.id !== notification.id)
        );
      }, 5000);

      timers.current.push(timer);
    }

    function handleConnect() {
      setConnectionStatus('Подключено');
      socket.emit('join room', room);
    }

    function handleConnectError() {
      setConnectionStatus('Нет соединения');
    }

    function handleDisconnect() {
      setConnectionStatus('Отключено');
    }

    function handleOrderNotification(data) {
      addNotification(data);
    }

    function handlePresence(data) {
      addNotification({
        action: 'presence',
        message: data.message,
        timestamp: new Date()
      });
    }

    socket.on('connect', handleConnect);
    socket.on('connect_error', handleConnectError);
    socket.on('disconnect', handleDisconnect);
    socket.on('order notification', handleOrderNotification);
    socket.on('user presence', handlePresence);

    socket.connect();

    return () => {
      socket.emit('leave room', room);
      socket.removeAllListeners();
      socket.disconnect();

      timers.current.forEach(clearTimeout);
      timers.current = [];
    };
  }, [database]);

  function dismissToast(id) {
    setToasts(previous => previous.filter(item => item.id !== id));
  }

  function clearNotifications() {
    setNotifications([]);
  }

  const statusClass =
    connectionStatus === 'Подключено'
      ? 'is-connected'
      : connectionStatus === 'Подключение'
        ? 'is-connecting'
        : 'is-disconnected';

  return (
    <>
      <div className="toast-container">
        {toasts.map(notification => {
          const type = getNotificationType(notification.action);

          return (
            <div
              className={`toast-notification ${type.className}`}
              key={notification.id}
            >
              <div className="toast-icon">{type.icon}</div>

              <div className="toast-content">
                <div className="toast-heading">
                  <strong>{type.title}</strong>
                  <span>{formatTime(notification.timestamp)}</span>
                </div>

                <p>{notification.message}</p>
              </div>

              <button
                className="toast-close"
                onClick={() => dismissToast(notification.id)}
                aria-label="Закрыть уведомление"
              >
                ×
              </button>
            </div>
          );
        })}
      </div>

      <section className="notification-panel">
        <div className="notification-panel-header">
          <div>
            <div className="notification-eyebrow">ЦЕНТР СОБЫТИЙ</div>
            <div className="notification-heading">
              <h2>Уведомления</h2>
              <span className="notification-counter">
                {notifications.length}
              </span>
            </div>
            <p className="notification-description">
              Последние события и изменения заказов
            </p>
          </div>

          <div className={`connection-indicator ${statusClass}`}>
            <span className="connection-dot"></span>
            {connectionStatus}
          </div>
        </div>

        <div className="notification-feed">
          {notifications.length === 0 ? (
            <div className="notification-empty">
              <div className="notification-empty-icon">⌁</div>
              <strong>Пока нет событий</strong>
              <span>
                Здесь появятся уведомления о новых, изменённых и удалённых заказах
              </span>
            </div>
          ) : (
            notifications.map(notification => {
              const type = getNotificationType(notification.action);

              return (
                <div
                  className="notification-row"
                  key={notification.id}
                >
                  <div className={`feed-icon ${type.className}`}>
                    {type.icon}
                  </div>

                  <div className="feed-content">
                    <strong>{type.title}</strong>
                    <p>{notification.message}</p>
                  </div>

                  <time className="feed-time">
                    {formatTime(notification.timestamp)}
                  </time>
                </div>
              );
            })
          )}
        </div>

        {notifications.length > 0 && (
          <div className="notification-footer">
            <span>Показаны последние {notifications.length} событий</span>
            <button onClick={clearNotifications}>
              Очистить историю
            </button>
          </div>
        )}
      </section>
    </>
  );
}

export default Notifications;
