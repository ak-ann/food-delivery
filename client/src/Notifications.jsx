import { useEffect, useRef, useState } from 'react';
import Icon from './components/Icon';
import { createSocket } from './socket';
import { formatTime } from './lib/format';
import './notification.css';

const TYPE_META = {
    created: { title: 'Новый заказ', icon: 'plus', tone: 'created' },
    updated: { title: 'Заказ обновлён', icon: 'edit', tone: 'updated' },
    deleted: { title: 'Заказ удалён', icon: 'trash', tone: 'deleted' },
    presence: { title: 'Активность', icon: 'users', tone: 'presence' },
    default: { title: 'Уведомление', icon: 'bell', tone: 'default' }
};

function Notifications({ database, open, onClose, onUnread }) {
    const [notifications, setNotifications] = useState([]);
    const [toasts, setToasts] = useState([]);

    const openRef = useRef(open);
    const onUnreadRef = useRef(onUnread);
    const timers = useRef([]);

    useEffect(() => {
        openRef.current = open;
    }, [open]);

    useEffect(() => {
        onUnreadRef.current = onUnread;
    }, [onUnread]);

    useEffect(() => {
        if (!open) {
            return undefined;
        }

        const previousOverflow = document.body.style.overflow;

        document.body.style.overflow = 'hidden';

        function onKeyDown(event) {
            if (event.key === 'Escape') {
                onClose();
            }
        }

        window.addEventListener('keydown', onKeyDown);

        return () => {
            document.body.style.overflow = previousOverflow;
            window.removeEventListener('keydown', onKeyDown);
        };
    }, [open, onClose]);

    useEffect(() => {
        const token = localStorage.getItem('token');

        if (!token) {
            return undefined;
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

            setNotifications((previous) =>
                [notification, ...previous].slice(0, 30)
            );

            setToasts((previous) =>
                [notification, ...previous].slice(0, 4)
            );

            if (!openRef.current && onUnreadRef.current) {
                onUnreadRef.current();
            }

            if (data.action !== 'presence') {
                window.dispatchEvent(
                    new CustomEvent('orders:changed', {
                        detail: { database }
                    })
                );
            }

            const timer = setTimeout(() => {
                setToasts((previous) =>
                    previous.filter((item) => item.id !== notification.id)
                );
            }, 5200);

            timers.current.push(timer);
        }

        function handleConnect() {
            socket.emit('join room', room);
        }

        socket.on('connect', handleConnect);
        socket.on('order notification', addNotification);
        socket.on('user presence', (data) =>
            addNotification({
                action: 'presence',
                message: data.message,
                timestamp: new Date()
            })
        );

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
        setToasts((previous) =>
            previous.filter((item) => item.id !== id)
        );
    }

    function clearNotifications() {
        setNotifications([]);
    }

    return (
        <>
            <div className="toast-container" aria-live="polite">
                {toasts.map((notification) => {
                    const meta =
                        TYPE_META[notification.action] || TYPE_META.default;

                    return (
                        <div
                            className={`toast-notification ${meta.tone}`}
                            key={notification.id}
                        >
                            <span className="toast-icon">
                                <Icon name={meta.icon} size={18} />
                            </span>

                            <div className="toast-content">
                                <div className="toast-heading">
                                    <strong>{meta.title}</strong>
                                    <span>
                                        {formatTime(notification.timestamp)}
                                    </span>
                                </div>
                                <p>{notification.message}</p>
                            </div>

                            <button
                                type="button"
                                className="toast-close"
                                onClick={() => dismissToast(notification.id)}
                                aria-label="Закрыть уведомление"
                            >
                                <Icon name="close" size={15} />
                            </button>
                        </div>
                    );
                })}
            </div>

            {open && (
                <div
                    className="notification-backdrop"
                    role="presentation"
                    onMouseDown={(event) => {
                        if (event.target === event.currentTarget) {
                            onClose();
                        }
                    }}
                >
                    <aside
                        className="notification-drawer"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="notifications-title"
                    >
                        <header className="notification-drawer-head">
                            <div>
                                <span className="eyebrow">Центр событий</span>
                                <div className="notification-heading">
                                    <h2 id="notifications-title">
                                        Уведомления
                                    </h2>
                                    <span className="notification-counter">
                                        {notifications.length}
                                    </span>
                                </div>
                                <p className="page-subtitle">
                                    События по заказам
                                </p>
                            </div>

                            <button
                                type="button"
                                className="btn btn-ghost btn-icon"
                                onClick={onClose}
                                aria-label="Закрыть центр событий"
                            >
                                <Icon name="close" />
                            </button>
                        </header>

                        <div className="notification-feed">
                            {notifications.length === 0 ? (
                                <div className="notification-empty">
                                    <span className="notification-empty-icon">
                                        <Icon name="bell" size={24} />
                                    </span>
                                    <strong>Пока нет событий</strong>
                                    <span>
                                        Здесь появятся уведомления о новых,
                                        изменённых и удалённых заказах
                                    </span>
                                </div>
                            ) : (
                                notifications.map((notification) => {
                                    const meta =
                                        TYPE_META[notification.action] ||
                                        TYPE_META.default;

                                    return (
                                        <div
                                            className="notification-row"
                                            key={notification.id}
                                        >
                                            <span
                                                className={`feed-icon ${meta.tone}`}
                                            >
                                                <Icon
                                                    name={meta.icon}
                                                    size={17}
                                                />
                                            </span>

                                            <div className="feed-content">
                                                <strong>{meta.title}</strong>
                                                <p>{notification.message}</p>
                                            </div>

                                            <time className="feed-time">
                                                {formatTime(
                                                    notification.timestamp
                                                )}
                                            </time>
                                        </div>
                                    );
                                })
                            )}
                        </div>

                        <footer className="notification-footer">
                            <span>
                                {notifications.length > 0
                                    ? `Последние ${notifications.length} событий`
                                    : 'Событий пока нет'}
                            </span>
                            {notifications.length > 0 && (
                                <button
                                    type="button"
                                    onClick={clearNotifications}
                                >
                                    Очистить историю
                                </button>
                            )}
                        </footer>
                    </aside>
                </div>
            )}
        </>
    );
}

export default Notifications;
