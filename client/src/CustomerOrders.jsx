import { useCallback, useEffect, useMemo, useState } from 'react';
import Icon from './components/Icon';
import OrderModal from './components/OrderModal';
import { getAdapter } from './lib/apiAdapter';
import {
    EMPTY_ORDER_FORM,
    buildOrderPayload,
    errorMessage,
    formatDateTime,
    formatMoney,
    initials,
    orderItems,
    orderKey,
    orderNumber,
    plural,
    statusKey
} from './lib/format';
import './Orders.css';

function createEmptyForm() {
    return {
        ...EMPTY_ORDER_FORM,
        status: 'В обработке',
        items: EMPTY_ORDER_FORM.items.map((item) => ({ ...item }))
    };
}

function CustomerOrders({ user, database, theme, onToggleTheme, onLogout }) {
    const adapter = getAdapter(database);

    const [orders, setOrders] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');

    const [modalOpen, setModalOpen] = useState(false);
    const [saving, setSaving] = useState(false);
    const [formError, setFormError] = useState('');

    const load = useCallback(
        async ({ silent = false, signal } = {}) => {
            await Promise.resolve();

            if (silent) {
                setRefreshing(true);
            } else {
                setLoading(true);
            }

            setError('');

            try {
                const data = await adapter.list(
                    {},
                    signal ? { signal } : {}
                );
                const list = Array.isArray(data)
                    ? data
                    : data?.orders || [];

                setOrders(list);
            } catch (err) {
                if (
                    err.code === 'ERR_CANCELED' ||
                    err.name === 'CanceledError'
                ) {
                    return;
                }

                setError(
                    errorMessage(err, 'Не удалось загрузить ваши заказы')
                );
            } finally {
                setLoading(false);
                setRefreshing(false);
            }
        },
        [adapter]
    );

    useEffect(() => {
        const controller = new AbortController();
        const timer = setTimeout(
            () => load({ signal: controller.signal }),
            0
        );

        return () => {
            clearTimeout(timer);
            controller.abort();
        };
    }, [load]);

    useEffect(() => {
        if (!notice) {
            return undefined;
        }

        const timer = setTimeout(() => setNotice(''), 4200);

        return () => clearTimeout(timer);
    }, [notice]);

    const summary = useMemo(() => {
        const revenue = orders.reduce(
            (sum, order) => sum + (Number(order.totalPrice) || 0),
            0
        );
        const active = orders.filter((order) =>
            ['В обработке', 'Готовится', 'Доставляется'].includes(
                order.status
            )
        ).length;
        const delivered = orders.filter(
            (order) => order.status === 'Доставлен'
        ).length;

        return {
            total: orders.length,
            revenue,
            active,
            delivered
        };
    }, [orders]);

    function openCreate() {
        setFormError('');
        setModalOpen(true);
    }

    async function handleSave(form) {
        setSaving(true);
        setFormError('');

        try {
            await adapter.create(buildOrderPayload(form));
            setModalOpen(false);
            setNotice('Заказ оформлен. Мы свяжемся с вами для подтверждения.');
            await load({ silent: true });
        } catch (err) {
            setFormError(errorMessage(err, 'Не удалось оформить заказ'));
        } finally {
            setSaving(false);
        }
    }

    return (
        <div className="app-shell customer-shell">
            <header className="app-header">
                <div className="container app-header-inner">
                    <div className="brand">
                        <span className="brand-mark">FD</span>
                        <span className="brand-text">
                            <strong>Food Delivery</strong>
                            <small>Личный кабинет</small>
                        </span>
                    </div>

                    <div className="header-actions">
                        <button
                            type="button"
                            className="btn btn-ghost btn-icon"
                            onClick={onToggleTheme}
                            title="Сменить тему оформления"
                            aria-label="Сменить тему оформления"
                        >
                            <Icon
                                name={theme === 'dark' ? 'sun' : 'moon'}
                                size={18}
                            />
                        </button>

                        <div className="user-chip">
                            <span className="avatar">
                                {initials(user.email)}
                            </span>
                            <span className="user-chip-text">
                                <strong>{user.email}</strong>
                                <small>Клиент</small>
                            </span>
                        </div>

                        <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={onLogout}
                        >
                            Выйти
                        </button>
                    </div>
                </div>
            </header>

            <main className="app-main container customer-main workspace">
                <section className="workspace-head">
                    <div>
                        <span className="eyebrow">Личный кабинет</span>
                        <h1>Мои заказы</h1>
                        <p className="page-subtitle">
                            Оформите доставку и следите за статусом заказа.
                        </p>
                    </div>

                    <div className="workspace-head-actions">
                        <button
                            type="button"
                            className="btn btn-outline"
                            onClick={() => load({ silent: true })}
                            disabled={refreshing || loading}
                        >
                            <Icon
                                name="refresh"
                                size={17}
                                className={refreshing ? 'spin' : ''}
                            />
                            Обновить
                        </button>

                        <button
                            type="button"
                            className="btn btn-primary"
                            onClick={openCreate}
                        >
                            <Icon name="plus" size={17} />
                            Новый заказ
                        </button>
                    </div>
                </section>

                <section className="kpi-grid" aria-label="Сводка по заказам">
                    <article className="kpi-card">
                        <span className="kpi-icon kpi-icon--accent">
                            <Icon name="orders" size={20} />
                        </span>
                        <div>
                            <span className="kpi-label">Всего заказов</span>
                            <strong className="kpi-value">
                                {summary.total}
                            </strong>
                            <span className="kpi-hint">
                                {plural(summary.total, [
                                    'заказ',
                                    'заказа',
                                    'заказов'
                                ])}
                            </span>
                        </div>
                    </article>

                    <article className="kpi-card">
                        <span className="kpi-icon kpi-icon--warning">
                            <Icon name="clock" size={20} />
                        </span>
                        <div>
                            <span className="kpi-label">В работе</span>
                            <strong className="kpi-value">
                                {summary.active}
                            </strong>
                            <span className="kpi-hint">
                                готовятся или в пути
                            </span>
                        </div>
                    </article>

                    <article className="kpi-card">
                        <span className="kpi-icon kpi-icon--success">
                            <Icon name="check" size={20} />
                        </span>
                        <div>
                            <span className="kpi-label">Доставлено</span>
                            <strong className="kpi-value">
                                {summary.delivered}
                            </strong>
                            <span className="kpi-hint">
                                успешных доставок
                            </span>
                        </div>
                    </article>

                    <article className="kpi-card">
                        <span className="kpi-icon kpi-icon--info">
                            <Icon name="money" size={20} />
                        </span>
                        <div>
                            <span className="kpi-label">Потрачено</span>
                            <strong className="kpi-value">
                                {formatMoney(summary.revenue)}
                                <small> BYN</small>
                            </strong>
                            <span className="kpi-hint">за всё время</span>
                        </div>
                    </article>
                </section>

                {notice && (
                    <div className="alert alert-success" role="status">
                        <Icon name="check" size={17} />
                        {notice}
                    </div>
                )}

                {error && (
                    <div className="alert alert-error" role="alert">
                        <Icon name="alert" size={17} />
                        <span className="alert-grow">{error}</span>
                        <button
                            type="button"
                            className="alert-action"
                            onClick={() => load()}
                        >
                            Повторить
                        </button>
                    </div>
                )}

                <section className="orders-section">
                    <div className="section-line">
                        <div>
                            <h2>История заказов</h2>
                            <p className="muted">
                                Здесь отображаются только ваши заказы
                            </p>
                        </div>
                    </div>

                    {loading ? (
                        <div className="orders-grid">
                            {[0, 1].map((item) => (
                                <div
                                    className="order-card skeleton-card"
                                    key={item}
                                >
                                    <div className="skeleton skeleton-line skeleton-line--short" />
                                    <div className="skeleton skeleton-line skeleton-line--title" />
                                    <div className="skeleton skeleton-line" />
                                    <div className="skeleton skeleton-line" />
                                </div>
                            ))}
                        </div>
                    ) : orders.length === 0 ? (
                        <div className="empty-state">
                            <span className="empty-state-icon">
                                <Icon name="cart" size={24} />
                            </span>
                            <h3>У вас пока нет заказов</h3>
                            <p>
                                Оформите первый заказ — мы сразу передадим его
                                ресторану.
                            </p>
                            <button
                                type="button"
                                className="btn btn-primary"
                                onClick={openCreate}
                            >
                                <Icon name="plus" size={16} />
                                Оформить заказ
                            </button>
                        </div>
                    ) : (
                        <div className="orders-grid">
                            {orders.map((order) => {
                                const items = orderItems(order);

                                return (
                                    <article
                                        className={`order-card status-${statusKey(
                                            order.status
                                        )}`}
                                        key={orderKey(order)}
                                    >
                                        <div className="order-card-top">
                                            <span className="order-id">
                                                Заказ #{orderNumber(order)}
                                            </span>
                                            <span className="order-amount">
                                                <strong>
                                                    {formatMoney(
                                                        order.totalPrice
                                                    )}
                                                </strong>{' '}
                                                BYN
                                            </span>
                                        </div>

                                        <h3 className="order-customer">
                                            {order.restaurant}
                                        </h3>

                                        <div className="order-meta">
                                            <span>
                                                <Icon
                                                    name="pin"
                                                    size={15}
                                                />
                                                {order.address}
                                            </span>
                                            <span>
                                                <Icon
                                                    name="clock"
                                                    size={15}
                                                />
                                                {formatDateTime(
                                                    order.createdAt
                                                )}
                                            </span>
                                        </div>

                                        <ul className="order-items">
                                            {items.map((item) => (
                                                <li key={item.id}>
                                                    <span className="order-item-name">
                                                        {item.name}
                                                        {item.quantity &&
                                                        item.quantity > 1 ? (
                                                            <em>
                                                                {' '}
                                                                × {item.quantity}
                                                            </em>
                                                        ) : null}
                                                    </span>
                                                    {item.hasPrice ? (
                                                        <span className="order-item-price">
                                                            {formatMoney(
                                                                item.lineTotal
                                                            )}
                                                        </span>
                                                    ) : null}
                                                </li>
                                            ))}
                                        </ul>

                                        {order.deliveryComment && (
                                            <p className="order-comment">
                                                <Icon
                                                    name="alert"
                                                    size={14}
                                                />
                                                {order.deliveryComment}
                                            </p>
                                        )}

                                        <footer className="order-card-foot">
                                            <span
                                                className={`badge status-${statusKey(
                                                    order.status
                                                )}`}
                                            >
                                                {order.status}
                                            </span>
                                            <span className="customer-order-count">
                                                {items.length}{' '}
                                                {plural(items.length, [
                                                    'позиция',
                                                    'позиции',
                                                    'позиций'
                                                ])}
                                            </span>
                                        </footer>
                                    </article>
                                );
                            })}
                        </div>
                    )}
                </section>
            </main>

            {modalOpen && (
                <OrderModal
                    mode="create"
                    initialForm={createEmptyForm()}
                    saving={saving}
                    error={formError}
                    showStatus={false}
                    onClose={() => {
                        if (!saving) {
                            setModalOpen(false);
                        }
                    }}
                    onSubmit={handleSave}
                />
            )}
        </div>
    );
}

export default CustomerOrders;
