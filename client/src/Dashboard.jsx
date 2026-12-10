import { useCallback, useEffect, useMemo, useState } from 'react';
import Icon from './components/Icon';
import { getAdapter } from './lib/apiAdapter';
import {
    ORDER_STATUSES,
    STATUS_META,
    errorMessage,
    formatDateTime,
    formatMoney,
    orderItems,
    orderNumber,
    plural,
    statusKey
} from './lib/format';
import './Dashboard.css';

function Dashboard({ database, onOpenOrders }) {
    const adapter = getAdapter(database);

    const [stats, setStats] = useState(null);
    const [orders, setOrders] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState('');

    const load = useCallback(
        async ({ silent = false, signal } = {}) => {
            await Promise.resolve();

            if (silent) {
                setRefreshing(true);
            } else {
                setLoading(true);
            }

            setError('');

            const config = signal ? { signal } : {};
            const results = await Promise.allSettled([
                adapter.stats(config),
                adapter.list({}, config)
            ]);

            const [statsResult, ordersResult] = results;

            if (statsResult.status === 'fulfilled') {
                setStats(statsResult.value);
            } else {
                setStats(null);
            }

            if (ordersResult.status === 'fulfilled') {
                const data = ordersResult.value;
                setOrders(
                    Array.isArray(data) ? data : data?.orders || []
                );
            } else {
                setOrders([]);
            }

            if (
                statsResult.status === 'rejected' &&
                ordersResult.status === 'rejected'
            ) {
                const reason =
                    statsResult.reason?.code === 'ERR_CANCELED'
                        ? null
                        : statsResult.reason;

                if (reason) {
                    setError(
                        errorMessage(
                            reason,
                            'Не удалось загрузить аналитику'
                        )
                    );
                }
            }

            setLoading(false);
            setRefreshing(false);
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
        function onOrdersChanged(event) {
            if (!event.detail?.database || event.detail.database === database) {
                load({ silent: true });
            }
        }

        window.addEventListener('orders:changed', onOrdersChanged);

        return () =>
            window.removeEventListener('orders:changed', onOrdersChanged);
    }, [database, load]);

    const totals = useMemo(() => {
        const fallbackRevenue = orders.reduce(
            (sum, order) => sum + (Number(order.totalPrice) || 0),
            0
        );
        const total = stats?.total ?? orders.length;
        const revenue = stats?.revenue ?? fallbackRevenue;
        const average =
            stats?.averageCheck ?? (total ? revenue / total : 0);

        return { total, revenue, average };
    }, [stats, orders]);

    const byStatus = useMemo(() => {
        if (stats?.byStatus) {
            return stats.byStatus;
        }

        return orders.reduce((acc, order) => {
            acc[order.status] = (acc[order.status] || 0) + 1;
            return acc;
        }, {});
    }, [stats, orders]);

    const delivered = byStatus['Доставлен'] || 0;
    const inProgress = ['В обработке', 'Готовится', 'Доставляется'].reduce(
        (sum, status) => sum + (byStatus[status] || 0),
        0
    );
    const cancelled = byStatus['Отменён'] || 0;
    const deliveredRate = totals.total
        ? Math.round((delivered / totals.total) * 100)
        : 0;

    const topRestaurants = useMemo(() => {
        if (Array.isArray(stats?.topRestaurants)) {
            return stats.topRestaurants;
        }

        const map = new Map();

        orders.forEach((order) => {
            const name = order.restaurant || 'Без ресторана';
            const current = map.get(name) || {
                restaurant: name,
                orders: 0,
                revenue: 0
            };

            current.orders += 1;
            current.revenue += Number(order.totalPrice) || 0;
            map.set(name, current);
        });

        return [...map.values()]
            .sort((a, b) => b.revenue - a.revenue)
            .slice(0, 5);
    }, [stats, orders]);

    const maxRestaurantRevenue = topRestaurants.reduce(
        (max, item) => Math.max(max, Number(item.revenue) || 0),
        0
    );

    const recentOrders = useMemo(
        () =>
            [...orders]
                .sort(
                    (a, b) =>
                        new Date(b.createdAt).getTime() -
                        new Date(a.createdAt).getTime()
                )
                .slice(0, 5),
        [orders]
    );

    if (loading) {
        return (
            <main className="workspace dashboard">
                <div className="dashboard-skeleton">
                    <div className="skeleton skeleton-line skeleton-line--title" />
                    <div className="kpi-grid">
                        {[0, 1, 2, 3].map((item) => (
                            <div className="kpi-card" key={item}>
                                <div className="skeleton skeleton-line skeleton-line--title" />
                                <div className="skeleton skeleton-line" />
                            </div>
                        ))}
                    </div>
                </div>
            </main>
        );
    }

    return (
        <main className="workspace dashboard">
            <section className="workspace-head">
                <div>
                    <span className="eyebrow">Аналитика</span>
                    <h1>Показатели доставки</h1>
                    <p className="page-subtitle">
                        Выручка, средний чек и распределение заказов по
                        статусам.
                    </p>
                </div>

                <div className="workspace-head-actions">
                    <span className="connection-pill">
                        <span className="connection-pill-dot" />
                        Онлайн
                    </span>

                    <button
                        type="button"
                        className="btn btn-outline"
                        onClick={() => load({ silent: true })}
                        disabled={refreshing}
                    >
                        <Icon
                            name="refresh"
                            size={17}
                            className={refreshing ? 'spin' : ''}
                        />
                        Обновить
                    </button>

                    {onOpenOrders && (
                        <button
                            type="button"
                            className="btn btn-primary"
                            onClick={onOpenOrders}
                        >
                            <Icon name="orders" size={17} />
                            К заказам
                        </button>
                    )}
                </div>
            </section>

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

            <section className="kpi-grid" aria-label="Ключевые показатели">
                <article className="kpi-card">
                    <span className="kpi-icon kpi-icon--accent">
                        <Icon name="orders" size={20} />
                    </span>
                    <div>
                        <span className="kpi-label">Заказы</span>
                        <strong className="kpi-value">{totals.total}</strong>
                        <span className="kpi-hint">
                            {plural(totals.total, [
                                'заказ в системе',
                                'заказа в системе',
                                'заказов в системе'
                            ])}
                        </span>
                    </div>
                </article>

                <article className="kpi-card">
                    <span className="kpi-icon kpi-icon--success">
                        <Icon name="money" size={20} />
                    </span>
                    <div>
                        <span className="kpi-label">Выручка</span>
                        <strong className="kpi-value">
                            {formatMoney(totals.revenue)}
                            <small> BYN</small>
                        </strong>
                        <span className="kpi-hint">сумма всех заказов</span>
                    </div>
                </article>

                <article className="kpi-card">
                    <span className="kpi-icon kpi-icon--info">
                        <Icon name="cart" size={20} />
                    </span>
                    <div>
                        <span className="kpi-label">Средний чек</span>
                        <strong className="kpi-value">
                            {formatMoney(totals.average)}
                            <small> BYN</small>
                        </strong>
                        <span className="kpi-hint">на один заказ</span>
                    </div>
                </article>

                <article className="kpi-card">
                    <span className="kpi-icon kpi-icon--warning">
                        <Icon name="clock" size={20} />
                    </span>
                    <div>
                        <span className="kpi-label">В работе</span>
                        <strong className="kpi-value">{inProgress}</strong>
                        <span className="kpi-hint">
                            {plural(inProgress, [
                                'активный заказ',
                                'активных заказа',
                                'активных заказов'
                            ])}
                        </span>
                    </div>
                </article>
            </section>

            <div className="dashboard-grid">
                <section className="panel dashboard-panel">
                    <header className="panel-head">
                        <div>
                            <span className="eyebrow">Воронка</span>
                            <h2>Статусы заказов</h2>
                        </div>
                        <span className="badge badge-plain">
                            {totals.total}{' '}
                            {plural(totals.total, [
                                'заказ',
                                'заказа',
                                'заказов'
                            ])}
                        </span>
                    </header>

                    <div className="status-bars">
                        {ORDER_STATUSES.map((status) => {
                            const count = byStatus[status] || 0;
                            const share = totals.total
                                ? Math.round((count / totals.total) * 100)
                                : 0;

                            return (
                                <div className="status-bar-row" key={status}>
                                    <div className="status-bar-head">
                                        <span>
                                            <i
                                                className={`legend-dot status-${statusKey(
                                                    status
                                                )}`}
                                            />
                                            {STATUS_META[status]?.short ||
                                                status}
                                        </span>
                                        <span className="status-bar-value">
                                            {count}
                                            <em>{share}%</em>
                                        </span>
                                    </div>
                                    <div className="status-bar-track">
                                        <span
                                            className={`status-bar-fill status-${statusKey(
                                                status
                                            )}`}
                                            style={{ width: `${share}%` }}
                                        />
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </section>

                <section className="panel dashboard-panel conversion-panel">
                    <header className="panel-head">
                        <div>
                            <span className="eyebrow">Результат</span>
                            <h2>Доставлено</h2>
                        </div>
                    </header>

                    <div className="conversion">
                        <div
                            className="donut"
                            style={{ '--progress': `${deliveredRate}%` }}
                            role="img"
                            aria-label={`Доставлено ${deliveredRate}% заказов`}
                        >
                            <div className="donut-center">
                                <strong>{deliveredRate}%</strong>
                                <span>заказов</span>
                            </div>
                        </div>

                        <ul className="conversion-legend">
                            <li>
                                <span className="legend-dot status-delivered" />
                                Доставлено
                                <strong>{delivered}</strong>
                            </li>
                            <li>
                                <span className="legend-dot status-delivering" />
                                В работе
                                <strong>{inProgress}</strong>
                            </li>
                            <li>
                                <span className="legend-dot status-cancelled" />
                                Отменено
                                <strong>{cancelled}</strong>
                            </li>
                        </ul>
                    </div>
                </section>

                <section className="panel dashboard-panel">
                    <header className="panel-head">
                        <div>
                            <span className="eyebrow">Рестораны</span>
                            <h2>Топ по выручке</h2>
                        </div>
                    </header>

                    {topRestaurants.length === 0 ? (
                        <div className="mini-empty">
                            Пока нет данных о ресторанах
                        </div>
                    ) : (
                        <ol className="restaurant-list">
                            {topRestaurants.map((item, index) => {
                                const revenue = Number(item.revenue) || 0;
                                const width = maxRestaurantRevenue
                                    ? Math.max(
                                          6,
                                          (revenue /
                                              maxRestaurantRevenue) *
                                              100
                                      )
                                    : 0;

                                return (
                                    <li
                                        className="restaurant-row"
                                        key={item.restaurant || index}
                                    >
                                        <span className="restaurant-rank">
                                            {index + 1}
                                        </span>
                                        <div className="restaurant-main">
                                            <div className="restaurant-line">
                                                <strong>
                                                    {item.restaurant ||
                                                        'Без ресторана'}
                                                </strong>
                                                <span>
                                                    {formatMoney(revenue)} BYN
                                                </span>
                                            </div>
                                            <div className="restaurant-track">
                                                <span
                                                    style={{
                                                        width: `${width}%`
                                                    }}
                                                />
                                            </div>
                                            <span className="restaurant-orders">
                                                {item.orders}{' '}
                                                {plural(item.orders, [
                                                    'заказ',
                                                    'заказа',
                                                    'заказов'
                                                ])}
                                            </span>
                                        </div>
                                    </li>
                                );
                            })}
                        </ol>
                    )}
                </section>

                <section className="panel dashboard-panel">
                    <header className="panel-head">
                        <div>
                            <span className="eyebrow">Последние события</span>
                            <h2>Новые заказы</h2>
                        </div>
                        {onOpenOrders && (
                            <button
                                type="button"
                                className="btn btn-ghost btn-sm"
                                onClick={onOpenOrders}
                            >
                                Все заказы
                                <Icon name="arrowRight" size={15} />
                            </button>
                        )}
                    </header>

                    {recentOrders.length === 0 ? (
                        <div className="mini-empty">
                            Заказов пока нет — создайте первый заказ
                        </div>
                    ) : (
                        <ul className="recent-list">
                            {recentOrders.map((order) => {
                                const items = orderItems(order);

                                return (
                                    <li
                                        className="recent-row"
                                        key={orderNumber(order)}
                                    >
                                        <span className="recent-icon">
                                            <Icon name="orders" size={17} />
                                        </span>
                                        <div className="recent-main">
                                            <div className="recent-line">
                                                <strong>
                                                    {order.customerName}
                                                </strong>
                                                <span className="recent-amount">
                                                    {formatMoney(
                                                        order.totalPrice
                                                    )}{' '}
                                                    BYN
                                                </span>
                                            </div>
                                            <span className="recent-meta">
                                                №{orderNumber(order)} ·{' '}
                                                {order.restaurant} ·{' '}
                                                {items.length}{' '}
                                                {plural(items.length, [
                                                    'позиция',
                                                    'позиции',
                                                    'позиций'
                                                ])}
                                                {order.createdAt
                                                    ? ` · ${formatDateTime(
                                                          order.createdAt
                                                      )}`
                                                    : ''}
                                            </span>
                                        </div>
                                        <span
                                            className={`badge status-${statusKey(
                                                order.status
                                            )}`}
                                        >
                                            {order.status}
                                        </span>
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </section>
            </div>
        </main>
    );
}

export default Dashboard;
