import { useCallback, useEffect, useMemo, useState } from 'react';
import Icon from './components/Icon';
import { getAdapter } from './lib/apiAdapter';
import {
    errorMessage,
    formatDateTime,
    formatMoney,
    formatMoneyShort,
    formatTime,
    orderItems,
    orderNumber,
    plural,
    statusKey
} from './lib/format';
import './Dashboard.css';

const PERIOD_OPTIONS = [
    { value: '7d', label: '7 дней' },
    { value: '30d', label: '30 дней' },
    { value: '90d', label: '90 дней' },
    { value: 'all', label: 'Всё время' }
];

const METRIC_OPTIONS = [
    { value: 'orders', label: 'Заказы' },
    { value: 'revenue', label: 'Выручка' }
];

const ACTIVE_STATUSES = ['В обработке', 'Готовится', 'Доставляется'];
const STUCK_MINUTES = 45;
const MONTHS_SHORT = [
    'янв',
    'фев',
    'мар',
    'апр',
    'май',
    'июн',
    'июл',
    'авг',
    'сен',
    'окт',
    'ноя',
    'дек'
];
const MONTHS_FULL = [
    'января',
    'февраля',
    'марта',
    'апреля',
    'мая',
    'июня',
    'июля',
    'августа',
    'сентября',
    'октября',
    'ноября',
    'декабря'
];

function percentDelta(current, previous) {
    if (previous === null || previous === undefined) return null;

    const previousValue = Number(previous);
    const currentValue = Number(current);

    if (!Number.isFinite(previousValue) || !Number.isFinite(currentValue)) {
        return null;
    }

    if (previousValue === 0) {
        return currentValue === 0 ? 0 : null;
    }

    return Math.round(((currentValue - previousValue) / previousValue) * 1000) / 10;
}

function pointDelta(current, previous) {
    if (previous === null || previous === undefined) return null;

    const diff = Number(current) - Number(previous);

    return Number.isFinite(diff) ? Math.round(diff * 10) / 10 : null;
}

function formatDelta(value, suffix = '%') {
    if (value === null || value === undefined) return '—';

    const numeric = Number(value);

    if (!Number.isFinite(numeric)) return '—';

    const sign = numeric > 0 ? '+' : '';

    return `${sign}${numeric.toLocaleString('ru-RU', {
        maximumFractionDigits: 1
    })}${suffix}`;
}

function deltaTone(value, lowerIsBetter = false) {
    if (!value) return 'flat';

    const good = lowerIsBetter ? value < 0 : value > 0;

    return good ? 'good' : 'bad';
}

function formatSeriesLabel(value, bucket) {
    if (!value) return '';

    const [year, month, day] = value.split('-').map(Number);

    if (bucket === 'month') {
        return `${MONTHS_SHORT[(month || 1) - 1]} ${String(year).slice(-2)}`;
    }

    return `${String(day || 1).padStart(2, '0')}.${String(month || 1).padStart(
        2,
        '0'
    )}`;
}

function formatSeriesFullLabel(value, bucket) {
    if (!value) return '';

    const [year, month, day] = value.split('-').map(Number);

    if (bucket === 'month') {
        return `${MONTHS_SHORT[(month || 1) - 1]} ${year}`;
    }

    return `${day} ${MONTHS_FULL[(month || 1) - 1]} ${year}`;
}

function formatAge(minutes) {
    if (minutes < 60) return `${minutes} мин`;

    const hours = Math.floor(minutes / 60);
    const restMinutes = minutes % 60;

    if (hours < 24) {
        return restMinutes ? `${hours} ч ${restMinutes} мин` : `${hours} ч`;
    }

    const days = Math.floor(hours / 24);
    const restHours = hours % 24;

    return restHours ? `${days} д ${restHours} ч` : `${days} д`;
}

function csvCell(value) {
    return `"${String(value ?? '').replace(/"/g, '""')}"`;
}

function KpiCard({
    icon,
    tone,
    label,
    value,
    suffix,
    hint,
    delta,
    deltaSuffix = '%',
    lowerIsBetter = false
}) {
    const toneClass = deltaTone(delta, lowerIsBetter);

    return (
        <article className="kpi-card">
            <span className={`kpi-icon kpi-icon--${tone}`}>
                <Icon name={icon} size={20} />
            </span>
            <div>
                <span className="kpi-label">{label}</span>
                <strong className="kpi-value">
                    {value}
                    {suffix && <small> {suffix}</small>}
                </strong>
                <span className="kpi-hint">{hint}</span>

                {delta !== undefined && (
                    <span className={`kpi-delta is-${toneClass}`}>
                        <b>
                            {delta === null
                                ? '—'
                                : `${delta > 0 ? '↑' : delta < 0 ? '↓' : '→'} ${formatDelta(
                                      delta,
                                      deltaSuffix
                                  )}`}
                        </b>
                        <em>
                            {delta === null
                                ? 'нет базы сравнения'
                                : 'к прошлому периоду'}
                        </em>
                    </span>
                )}
            </div>
        </article>
    );
}

function TrendChart({ series, bucket, metric }) {
    const [hover, setHover] = useState(null);
    const points = Array.isArray(series) ? series : [];

    const width = 920;
    const height = 300;
    const padding = { top: 20, right: 24, bottom: 38, left: 64 };
    const innerWidth = width - padding.left - padding.right;
    const innerHeight = height - padding.top - padding.bottom;

    if (points.length === 0) {
        return (
            <div className="chart-empty">
                <Icon name="analytics" size={22} />
                <span>За выбранный период данных пока нет</span>
            </div>
        );
    }

    const values = points.map((point) => Number(point[metric]) || 0);
    const maxValue = Math.max(...values, 1);
    const step = points.length > 1 ? innerWidth / (points.length - 1) : 0;
    const x = (index) =>
        points.length > 1
            ? padding.left + index * step
            : padding.left + innerWidth / 2;
    const y = (value) =>
        padding.top + innerHeight - (value / maxValue) * innerHeight;
    const linePath = points
        .map((point, index) => `${index === 0 ? 'M' : 'L'} ${x(index)} ${y(values[index])}`)
        .join(' ');
    const areaPath = `${linePath} L ${x(points.length - 1)} ${
        padding.top + innerHeight
    } L ${x(0)} ${padding.top + innerHeight} Z`;
    const labelStep = Math.max(1, Math.ceil(points.length / 6));
    const gridRatios = [0, 0.25, 0.5, 0.75, 1];
    const hoverPoint = hover !== null ? points[hover] : null;
    const hoverValue = hover !== null ? values[hover] : 0;
    const tooltipWidth = 158;
    const tooltipX =
        hover !== null
            ? Math.min(
                  Math.max(x(hover) - tooltipWidth / 2, padding.left),
                  width - padding.right - tooltipWidth
              )
            : 0;

    return (
        <div className="trend-chart">
            <svg
                viewBox={`0 0 ${width} ${height}`}
                className="trend-svg"
                role="img"
                aria-label={
                    metric === 'revenue'
                        ? 'График выручки по дням'
                        : 'График заказов по дням'
                }
                onMouseLeave={() => setHover(null)}
            >
                <defs>
                    <linearGradient
                        id="trendArea"
                        x1="0"
                        x2="0"
                        y1="0"
                        y2="1"
                    >
                        <stop
                            offset="0%"
                            stopColor="var(--accent)"
                            stopOpacity="0.28"
                        />
                        <stop
                            offset="100%"
                            stopColor="var(--accent)"
                            stopOpacity="0.02"
                        />
                    </linearGradient>
                </defs>

                {gridRatios.map((ratio, index) => {
                    const value = maxValue * ratio;
                    const position = y(value);

                    return (
                        <g key={index}>
                            <line
                                x1={padding.left}
                                x2={width - padding.right}
                                y1={position}
                                y2={position}
                                stroke="var(--border)"
                                strokeDasharray="4 6"
                            />
                            <text
                                x={padding.left - 10}
                                y={position + 4}
                                textAnchor="end"
                                className="chart-axis-label"
                            >
                                {metric === 'revenue'
                                    ? formatMoneyShort(value)
                                    : Math.round(value)}
                            </text>
                        </g>
                    );
                })}

                <path d={areaPath} fill="url(#trendArea)" />
                <path
                    d={linePath}
                    fill="none"
                    stroke="var(--accent)"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                />

                {points.map((point, index) => {
                    const showLabel =
                        index % labelStep === 0 || index === points.length - 1;

                    return (
                        <g key={point.date}>
                            {showLabel && (
                                <text
                                    x={x(index)}
                                    y={height - 12}
                                    textAnchor="middle"
                                    className="chart-axis-label"
                                >
                                    {formatSeriesLabel(point.date, bucket)}
                                </text>
                            )}
                            <rect
                                x={
                                    points.length > 1
                                        ? x(index) - step / 2
                                        : padding.left
                                }
                                y={padding.top}
                                width={
                                    points.length > 1 ? step : innerWidth
                                }
                                height={innerHeight}
                                fill="transparent"
                                pointerEvents="all"
                                onMouseEnter={() => setHover(index)}
                            />
                        </g>
                    );
                })}

                {hoverPoint && (
                    <g pointerEvents="none">
                        <line
                            x1={x(hover)}
                            x2={x(hover)}
                            y1={padding.top}
                            y2={padding.top + innerHeight}
                            stroke="var(--border-strong)"
                            strokeDasharray="4 4"
                        />
                        <circle
                            cx={x(hover)}
                            cy={y(hoverValue)}
                            r="4.5"
                            fill="var(--surface)"
                            stroke="var(--accent)"
                            strokeWidth="2.5"
                        />
                        <g
                            transform={`translate(${tooltipX}, ${
                                padding.top + 8
                            })`}
                        >
                            <rect
                                width={tooltipWidth}
                                height="50"
                                rx="10"
                                fill="var(--surface)"
                                stroke="var(--border)"
                            />
                            <text
                                x="12"
                                y="19"
                                className="chart-tooltip-title"
                            >
                                {formatSeriesFullLabel(hoverPoint.date, bucket)}
                            </text>
                            <text
                                x="12"
                                y="38"
                                className="chart-tooltip-value"
                            >
                                {metric === 'revenue'
                                    ? `${formatMoney(hoverValue)} BYN`
                                    : `${hoverValue} ${plural(hoverValue, [
                                          'заказ',
                                          'заказа',
                                          'заказов'
                                      ])}`}
                            </text>
                        </g>
                    </g>
                )}
            </svg>
        </div>
    );
}

function buildHourly(orders) {
    const hours = Array.from({ length: 24 }, () => 0);

    orders.forEach((order) => {
        const date = new Date(order.createdAt);

        if (!Number.isNaN(date.getTime())) {
            hours[date.getHours()] += 1;
        }
    });

    return hours;
}

function buildFunnel(byStatus, total) {
    const cooking = byStatus['Готовится'] || 0;
    const delivering = byStatus['Доставляется'] || 0;
    const delivered = byStatus['Доставлен'] || 0;
    const cancelled = byStatus['Отменён'] || 0;

    return [
        {
            key: 'created',
            label: 'Создано',
            value: total,
            tone: 'pending'
        },
        {
            key: 'accepted',
            label: 'Принято в работу',
            value: Math.max(total - cancelled, 0),
            tone: 'cooking'
        },
        {
            key: 'kitchen',
            label: 'Передано на кухню',
            value: cooking + delivering + delivered,
            tone: 'cooking'
        },
        {
            key: 'courier',
            label: 'Передано курьеру',
            value: delivering + delivered,
            tone: 'delivering'
        },
        {
            key: 'delivered',
            label: 'Доставлено',
            value: delivered,
            tone: 'delivered'
        }
    ].map((stage, index, stages) => {
        const previous = index > 0 ? stages[index - 1].value : null;

        return {
            ...stage,
            share: total ? Math.round((stage.value / total) * 100) : 0,
            conversion:
                previous === null
                    ? null
                    : previous
                    ? Math.round((stage.value / previous) * 100)
                    : 0
        };
    });
}

function buildInsights({ stats, totals, byHour, topRestaurants, stuckCount }) {
    const insights = [];
    const previous = stats?.previous;

    if (previous) {
        const revenueDelta = percentDelta(
            totals.netRevenue,
            previous.netRevenue
        );

        if (revenueDelta !== null) {
            insights.push({
                tone: revenueDelta >= 0 ? 'positive' : 'warning',
                icon: 'money',
                title: 'Выручка',
                text: `${revenueDelta >= 0 ? 'Рост' : 'Снижение'} на ${Math.abs(
                    revenueDelta
                )}% к прошлому периоду`
            });
        }
    }

    if (Array.isArray(byHour) && byHour.length > 0) {
        const peakValue = Math.max(...byHour);

        if (peakValue > 0) {
            const peakHour = byHour.indexOf(peakValue);

            insights.push({
                tone: 'info',
                icon: 'clock',
                title: 'Пиковый час',
                text: `${String(peakHour).padStart(2, '0')}:00 — ${peakValue} ${plural(
                    peakValue,
                    ['заказ', 'заказа', 'заказов']
                )} за период`
            });
        }
    }

    const leader = topRestaurants?.[0];

    if (leader) {
        insights.push({
            tone: 'positive',
            icon: 'store',
            title: 'Лидер по выручке',
            text: `${leader.restaurant} — ${formatMoney(leader.revenue)} BYN`
        });
    }

    if (totals.cancellationRate > 15) {
        insights.push({
            tone: 'danger',
            icon: 'alert',
            title: 'Много отмен',
            text: `${totals.cancellationRate}% заказов отменено за период`
        });
    } else {
        insights.push({
            tone: 'positive',
            icon: 'check',
            title: 'Отмены под контролем',
            text: `${totals.cancellationRate}% заказов отменено за период`
        });
    }

    if (stuckCount > 0) {
        insights.push({
            tone: 'warning',
            icon: 'alert',
            title: 'Требуют внимания',
            text: `${stuckCount} ${plural(stuckCount, [
                'заказ',
                'заказа',
                'заказов'
            ])} в работе дольше ${STUCK_MINUTES} минут`
        });
    }

    return insights.slice(0, 4);
}

function Dashboard({ database, onOpenOrders }) {
    const adapter = getAdapter(database);

    const [period, setPeriod] = useState('30d');
    const [trendMetric, setTrendMetric] = useState('orders');
    const [stats, setStats] = useState(null);
    const [orders, setOrders] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState('');
    const [lastUpdated, setLastUpdated] = useState(null);

    const load = useCallback(
        async ({ silent = false, signal } = {}) => {
            await Promise.resolve();

            if (signal?.aborted) {
                return;
            }

            if (silent) {
                setRefreshing(true);
            } else {
                setLoading(true);
            }

            setError('');

            const config = signal ? { signal } : {};
            const results = await Promise.allSettled([
                adapter.stats({ period }, config),
                adapter.list({}, config)
            ]);

            const [statsResult, ordersResult] = results;

            if (signal?.aborted) {
                return;
            }

            if (statsResult.status === 'fulfilled') {
                setStats(statsResult.value);
            } else {
                setStats(null);
            }

            if (ordersResult.status === 'fulfilled') {
                const data = ordersResult.value;

                setOrders(Array.isArray(data) ? data : data?.orders || []);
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

            setLastUpdated(new Date());
            setLoading(false);
            setRefreshing(false);
        },
        [adapter, period]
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

    useEffect(() => {
        const timer = setInterval(() => load({ silent: true }), 60000);

        return () => clearInterval(timer);
    }, [load]);

    const fallback = useMemo(() => {
        const total = orders.length;
        const cancelledCount = orders.filter(
            (order) => order.status === 'Отменён'
        ).length;
        const deliveredCount = orders.filter(
            (order) => order.status === 'Доставлен'
        ).length;
        const activeCount = orders.filter((order) =>
            ACTIVE_STATUSES.includes(order.status)
        ).length;
        const grossRevenue = orders.reduce(
            (sum, order) => sum + (Number(order.totalPrice) || 0),
            0
        );
        const netRevenue = orders.reduce(
            (sum, order) =>
                order.status === 'Отменён'
                    ? sum
                    : sum + (Number(order.totalPrice) || 0),
            0
        );
        const paidOrders = total - cancelledCount;

        return {
            total,
            grossRevenue,
            netRevenue,
            averageCheck: paidOrders ? netRevenue / paidOrders : 0,
            deliveredCount,
            cancelledCount,
            activeCount,
            cancellationRate: total
                ? Math.round((cancelledCount / total) * 100)
                : 0,
            deliveredRate: total
                ? Math.round((deliveredCount / total) * 100)
                : 0
        };
    }, [orders]);

    const totals = {
        total: stats?.total ?? fallback.total,
        grossRevenue: stats?.grossRevenue ?? fallback.grossRevenue,
        netRevenue: stats?.netRevenue ?? fallback.netRevenue,
        averageCheck: stats?.averageCheck ?? fallback.averageCheck,
        deliveredCount: stats?.deliveredCount ?? fallback.deliveredCount,
        cancelledCount: stats?.cancelledCount ?? fallback.cancelledCount,
        activeCount: stats?.activeCount ?? fallback.activeCount,
        cancellationRate:
            stats?.cancellationRate ?? fallback.cancellationRate,
        deliveredRate: stats?.deliveredRate ?? fallback.deliveredRate
    };

    const byStatus = useMemo(() => {
        if (stats?.byStatus) return stats.byStatus;

        return orders.reduce((acc, order) => {
            acc[order.status] = (acc[order.status] || 0) + 1;
            return acc;
        }, {});
    }, [stats, orders]);

    const series = Array.isArray(stats?.series) ? stats.series : [];
    const bucket = stats?.bucket || 'day';
    const byHour = useMemo(
        () =>
            Array.isArray(stats?.byHour)
                ? stats.byHour
                : buildHourly(orders),
        [stats, orders]
    );
    const previous = stats?.previous || null;

    const topRestaurants = useMemo(() => {
        if (Array.isArray(stats?.topRestaurants)) {
            return stats.topRestaurants;
        }

        const map = new Map();

        orders.forEach((order) => {
            if (order.status === 'Отменён') return;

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
            .map((item) => ({
                ...item,
                averageCheck: item.orders
                    ? item.revenue / item.orders
                    : 0
            }))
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

    const stuckOrders = useMemo(() => {
        const now = lastUpdated ? lastUpdated.getTime() : 0;

        if (!now) return [];

        return orders
            .filter((order) => ACTIVE_STATUSES.includes(order.status))
            .map((order) => {
                const stamp = new Date(
                    order.updatedAt || order.createdAt
                ).getTime();
                const ageMinutes = Number.isFinite(stamp)
                    ? Math.max(0, Math.floor((now - stamp) / 60000))
                    : 0;

                return { ...order, ageMinutes };
            })
            .filter((order) => order.ageMinutes >= STUCK_MINUTES)
            .sort((a, b) => b.ageMinutes - a.ageMinutes)
            .slice(0, 5);
    }, [orders, lastUpdated]);

    const funnelStages = buildFunnel(byStatus, totals.total);
    const insights = buildInsights({
        stats,
        totals,
        byHour,
        topRestaurants,
        stuckCount: stuckOrders.length
    });

    const totalDelta = previous
        ? percentDelta(totals.total, previous.total)
        : undefined;
    const revenueDelta = previous
        ? percentDelta(totals.netRevenue, previous.netRevenue)
        : undefined;
    const averageDelta = previous
        ? percentDelta(totals.averageCheck, previous.averageCheck)
        : undefined;
    const cancellationDelta = previous
        ? pointDelta(totals.cancellationRate, previous.cancellationRate)
        : undefined;
    const deliveredDelta = previous
        ? pointDelta(totals.deliveredRate, previous.deliveredRate)
        : undefined;

    function handleExport() {
        if (orders.length === 0) return;

        let exportOrders = orders;

        if (stats?.range?.from || stats?.range?.to) {
            const from = stats.range.from
                ? new Date(stats.range.from).getTime()
                : -Infinity;
            const to = stats.range.to
                ? new Date(stats.range.to).getTime()
                : Infinity;

            exportOrders = orders.filter((order) => {
                const time = new Date(order.createdAt).getTime();

                return Number.isFinite(time) && time >= from && time <= to;
            });
        }

        const header = [
            'Номер',
            'Дата',
            'Клиент',
            'Телефон',
            'Ресторан',
            'Статус',
            'Сумма',
            'Адрес'
        ];
        const rows = exportOrders.map((order) => [
            orderNumber(order),
            formatDateTime(order.createdAt),
            order.customerName,
            order.phone,
            order.restaurant,
            order.status,
            Number(order.totalPrice) || 0,
            order.address
        ]);
        const csv = [header, ...rows]
            .map((row) => row.map(csvCell).join(';'))
            .join('\r\n');
        const blob = new Blob([`\uFEFF${csv}`], {
            type: 'text/csv;charset=utf-8;'
        });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');

        link.href = url;
        link.download = `analytics-orders-${new Date()
            .toISOString()
            .slice(0, 10)}.csv`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
    }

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
                    <span className="eyebrow">Аналитика 2.0</span>
                    <h1>Показатели доставки</h1>
                    <p className="page-subtitle">
                        Период, сравнение с прошлым, динамика, воронка и
                        оперативные сигналы.
                    </p>
                </div>

                <div className="workspace-head-actions">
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

                    <button
                        type="button"
                        className="btn btn-outline"
                        onClick={handleExport}
                        disabled={orders.length === 0}
                    >
                        <Icon name="download" size={17} />
                        CSV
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

            <div className="dashboard-toolbar">
                <div
                    className="segmented"
                    role="group"
                    aria-label="Период аналитики"
                >
                    {PERIOD_OPTIONS.map((option) => (
                        <button
                            key={option.value}
                            type="button"
                            aria-pressed={period === option.value}
                            onClick={() => setPeriod(option.value)}
                        >
                            {option.label}
                        </button>
                    ))}
                </div>

                <span className="connection-pill">
                    <span className="connection-pill-dot" />
                    Онлайн
                    {lastUpdated
                        ? ` · обновлено ${formatTime(lastUpdated)}`
                        : ''}
                </span>
            </div>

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
                <KpiCard
                    icon="money"
                    tone="success"
                    label="Чистая выручка"
                    value={formatMoney(totals.netRevenue)}
                    suffix="BYN"
                    hint={`без отмен · валовая ${formatMoney(
                        totals.grossRevenue
                    )} BYN`}
                    delta={revenueDelta}
                />
                <KpiCard
                    icon="orders"
                    tone="accent"
                    label="Заказы"
                    value={totals.total}
                    hint={`${plural(totals.total, [
                        'заказ',
                        'заказа',
                        'заказов'
                    ])} за период`}
                    delta={totalDelta}
                />
                <KpiCard
                    icon="cart"
                    tone="info"
                    label="Средний чек"
                    value={formatMoney(totals.averageCheck)}
                    suffix="BYN"
                    hint="на один оплаченный заказ"
                    delta={averageDelta}
                />
                <KpiCard
                    icon="alert"
                    tone="danger"
                    label="Процент отмен"
                    value={totals.cancellationRate}
                    suffix="%"
                    hint={`${totals.cancelledCount} ${plural(
                        totals.cancelledCount,
                        ['отмена', 'отмены', 'отмен']
                    )} за период`}
                    delta={cancellationDelta}
                    deltaSuffix=" п.п."
                    lowerIsBetter
                />
                <KpiCard
                    icon="check"
                    tone="success"
                    label="Доставлено"
                    value={totals.deliveredRate}
                    suffix="%"
                    hint={`${totals.deliveredCount} ${plural(
                        totals.deliveredCount,
                        ['заказ', 'заказа', 'заказов']
                    )} завершено`}
                    delta={deliveredDelta}
                    deltaSuffix=" п.п."
                />
                <KpiCard
                    icon="clock"
                    tone="warning"
                    label="В работе"
                    value={totals.activeCount}
                    hint="из заказов периода"
                />
            </section>

            <section className="panel dashboard-panel trend-panel">
                <header className="panel-head">
                    <div>
                        <span className="eyebrow">Динамика</span>
                        <h2>
                            {trendMetric === 'revenue'
                                ? 'Выручка по дням'
                                : 'Заказы по дням'}
                        </h2>
                    </div>

                    <div
                        className="segmented segmented-sm"
                        role="group"
                        aria-label="Показатель графика"
                    >
                        {METRIC_OPTIONS.map((option) => (
                            <button
                                key={option.value}
                                type="button"
                                aria-pressed={trendMetric === option.value}
                                onClick={() => setTrendMetric(option.value)}
                            >
                                {option.label}
                            </button>
                        ))}
                    </div>
                </header>

                <TrendChart
                    key={`${period}-${stats?.generatedAt || 'local'}`}
                    series={series}
                    bucket={bucket}
                    metric={trendMetric}
                />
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

                    {totals.total === 0 ? (
                        <div className="mini-empty">
                            Заказов за выбранный период нет
                        </div>
                    ) : (
                        <>
                            <div className="funnel-list">
                                {funnelStages.map((stage) => (
                                    <div
                                        className="funnel-row"
                                        key={stage.key}
                                    >
                                        <div className="funnel-meta">
                                            <span>
                                                <i
                                                    className={`legend-dot status-${stage.tone}`}
                                                />
                                                {stage.label}
                                            </span>
                                            <strong>{stage.value}</strong>
                                        </div>
                                        <div className="funnel-track">
                                            <span
                                                className={`funnel-fill status-${stage.tone}`}
                                                style={{
                                                    width: `${Math.max(
                                                        stage.value > 0 ? 3 : 0,
                                                        stage.share
                                                    )}%`
                                                }}
                                            />
                                        </div>
                                        <div className="funnel-foot">
                                            <span>
                                                {stage.share}% от всех
                                            </span>
                                            {stage.conversion !== null && (
                                                <span>
                                                    конверсия{' '}
                                                    {stage.conversion}%
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>

                            <div className="funnel-cancel">
                                <Icon name="alert" size={15} />
                                <span>
                                    Отменено: <strong>{totals.cancelledCount}</strong>{' '}
                                    · {totals.cancellationRate}% за период
                                </span>
                            </div>
                        </>
                    )}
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
                            style={{ '--progress': `${totals.deliveredRate}%` }}
                            role="img"
                            aria-label={`Доставлено ${totals.deliveredRate}% заказов`}
                        >
                            <div className="donut-center">
                                <strong>{totals.deliveredRate}%</strong>
                                <span>заказов</span>
                            </div>
                        </div>

                        <ul className="conversion-legend">
                            <li>
                                <span className="legend-dot status-delivered" />
                                Доставлено
                                <strong>{totals.deliveredCount}</strong>
                            </li>
                            <li>
                                <span className="legend-dot status-delivering" />
                                В работе
                                <strong>{totals.activeCount}</strong>
                            </li>
                            <li>
                                <span className="legend-dot status-cancelled" />
                                Отменено
                                <strong>{totals.cancelledCount}</strong>
                            </li>
                        </ul>
                    </div>
                </section>

                <section className="panel dashboard-panel">
                    <header className="panel-head">
                        <div>
                            <span className="eyebrow">Нагрузка</span>
                            <h2>Пиковые часы</h2>
                        </div>
                    </header>

                    {byHour.some((value) => value > 0) ? (
                        <div className="hourly">
                            <div className="hourly-bars">
                                {byHour.map((value, hour) => {
                                    const max = Math.max(...byHour, 1);

                                    return (
                                        <div
                                            className="hour-slot"
                                            key={hour}
                                            title={`${String(
                                                hour
                                            ).padStart(2, '0')}:00 — ${value} ${plural(
                                                value,
                                                [
                                                    'заказ',
                                                    'заказа',
                                                    'заказов'
                                                ]
                                            )}`}
                                        >
                                            <span
                                                className="hour-bar"
                                                data-peak={
                                                    value > 0 &&
                                                    value ===
                                                        Math.max(...byHour)
                                                        ? 'true'
                                                        : undefined
                                                }
                                                style={{
                                                    height: `${Math.max(
                                                        4,
                                                        (value / max) * 100
                                                    )}%`
                                                }}
                                            />
                                        </div>
                                    );
                                })}
                            </div>
                            <div className="hourly-axis">
                                {[0, 3, 6, 9, 12, 15, 18, 21].map((hour) => (
                                    <span key={hour}>
                                        {String(hour).padStart(2, '0')}
                                    </span>
                                ))}
                            </div>
                            <p className="hourly-caption">
                                Пик:{' '}
                                <strong>
                                    {String(
                                        byHour.indexOf(Math.max(...byHour))
                                    ).padStart(2, '0')}
                                    :00
                                </strong>{' '}
                                · {Math.max(...byHour)}{' '}
                                {plural(Math.max(...byHour), [
                                    'заказ',
                                    'заказа',
                                    'заказов'
                                ])}{' '}
                                за период
                            </p>
                        </div>
                    ) : (
                        <div className="mini-empty">
                            Нет данных о времени заказов
                        </div>
                    )}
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
                                const average =
                                    Number(item.averageCheck) ||
                                    (item.orders
                                        ? revenue / item.orders
                                        : 0);
                                const width = maxRestaurantRevenue
                                    ? Math.max(
                                          6,
                                          (revenue /
                                              maxRestaurantRevenue) *
                                              100
                                      )
                                    : 0;
                                const share = totals.netRevenue
                                    ? Math.round(
                                          (revenue / totals.netRevenue) * 100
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
                                                ])}{' '}
                                                · {share}% выручки · средний чек{' '}
                                                {formatMoney(average)} BYN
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
                            <span className="eyebrow">Наблюдения</span>
                            <h2>Инсайты</h2>
                        </div>
                    </header>

                    {insights.length === 0 ? (
                        <div className="mini-empty">
                            Недостаточно данных для инсайтов
                        </div>
                    ) : (
                        <div className="insight-grid">
                            {insights.map((insight, index) => (
                                <article
                                    className={`insight-card is-${insight.tone}`}
                                    key={`${insight.title}-${index}`}
                                >
                                    <span className="insight-icon">
                                        <Icon
                                            name={insight.icon}
                                            size={17}
                                        />
                                    </span>
                                    <div>
                                        <strong>{insight.title}</strong>
                                        <p>{insight.text}</p>
                                    </div>
                                </article>
                            ))}
                        </div>
                    )}
                </section>

                <section className="panel dashboard-panel">
                    <header className="panel-head">
                        <div>
                            <span className="eyebrow">Контроль</span>
                            <h2>Требуют внимания</h2>
                        </div>
                        <span className="badge badge-plain">
                            {stuckOrders.length}
                        </span>
                    </header>

                    {stuckOrders.length === 0 ? (
                        <div className="mini-empty">
                            Все заказы двигаются по статусам — зависших нет
                        </div>
                    ) : (
                        <ul className="attention-list">
                            {stuckOrders.map((order) => (
                                <li
                                    className="attention-row"
                                    key={orderNumber(order)}
                                >
                                    <span className="attention-icon">
                                        <Icon name="clock" size={16} />
                                    </span>
                                    <div className="attention-main">
                                        <div className="attention-line">
                                            <strong>
                                                №{orderNumber(order)} ·{' '}
                                                {order.customerName}
                                            </strong>
                                            <span
                                                className={`badge status-${statusKey(
                                                    order.status
                                                )}`}
                                            >
                                                {order.status}
                                            </span>
                                        </div>
                                        <span className="attention-meta">
                                            {order.restaurant} ·{' '}
                                            {formatMoney(order.totalPrice)} BYN
                                            · висит{' '}
                                            {formatAge(order.ageMinutes)}
                                        </span>
                                    </div>
                                </li>
                            ))}
                        </ul>
                    )}
                </section>
            </div>

            <section className="panel dashboard-panel dashboard-panel--wide">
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
        </main>
    );
}

export default Dashboard;
