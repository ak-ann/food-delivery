import { useCallback, useEffect, useMemo, useState } from 'react';
import Icon from './Icon';
import OrderModal from './OrderModal';
import { getAdapter } from '../lib/apiAdapter';
import {
    EMPTY_ORDER_FORM,
    ORDER_STATUSES,
    SORT_OPTIONS,
    buildOrderPayload,
    errorMessage,
    formatDateTime,
    formatMoney,
    orderItems,
    orderKey,
    orderNumber,
    orderToForm,
    plural,
    statusKey
} from '../lib/format';
import '../Orders.css';

function createEmptyForm() {
    return {
        ...EMPTY_ORDER_FORM,
        items: EMPTY_ORDER_FORM.items.map((item) => ({ ...item }))
    };
}

function ConfirmDialog({ order, busy, onCancel, onConfirm }) {
    useEffect(() => {
        const previousOverflow = document.body.style.overflow;

        document.body.style.overflow = 'hidden';

        function onKeyDown(event) {
            if (event.key === 'Escape' && !busy) {
                onCancel();
            }
        }

        window.addEventListener('keydown', onKeyDown);

        return () => {
            document.body.style.overflow = previousOverflow;
            window.removeEventListener('keydown', onKeyDown);
        };
    }, [busy, onCancel]);

    return (
        <div
            className="modal-backdrop"
            role="presentation"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget && !busy) {
                    onCancel();
                }
            }}
        >
            <div
                className="modal modal-sm"
                role="alertdialog"
                aria-modal="true"
                aria-labelledby="delete-title"
            >
                <div className="modal-head">
                    <div className="confirm-head">
                        <span className="confirm-icon">
                            <Icon name="trash" size={20} />
                        </span>
                        <div>
                            <h2 id="delete-title">Удалить заказ?</h2>
                            <p className="page-subtitle">
                                Действие нельзя отменить
                            </p>
                        </div>
                    </div>
                </div>

                <div className="modal-body">
                    <p className="text-soft">
                        Заказ №{orderNumber(order)} для{' '}
                        <strong>{order.customerName}</strong> будет удалён из
                        базы данных без возможности восстановления.
                    </p>
                </div>

                <div className="modal-foot">
                    <button
                        type="button"
                        className="btn btn-outline"
                        onClick={onCancel}
                        disabled={busy}
                    >
                        Отмена
                    </button>
                    <button
                        type="button"
                        className="btn btn-danger"
                        onClick={onConfirm}
                        disabled={busy}
                    >
                        {busy && <span className="spinner" />}
                        {busy ? 'Удаление…' : 'Удалить заказ'}
                    </button>
                </div>
            </div>
        </div>
    );
}

function OrderWorkspace({ database }) {
    const adapter = getAdapter(database);

    const [orders, setOrders] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');

    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');
    const [sort, setSort] = useState('newest');

    const [modal, setModal] = useState(null);
    const [formError, setFormError] = useState('');
    const [saving, setSaving] = useState(false);
    const [confirmOrder, setConfirmOrder] = useState(null);
    const [busyKey, setBusyKey] = useState(null);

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
                    errorMessage(err, 'Не удалось загрузить заказы')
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

    // Другие администраторы изменили заказ — обновляем список без перезагрузки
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

        return {
            total: orders.length,
            revenue,
            average: orders.length ? revenue / orders.length : 0,
            active
        };
    }, [orders]);

    const statusCounts = useMemo(
        () =>
            orders.reduce((acc, order) => {
                acc[order.status] = (acc[order.status] || 0) + 1;
                return acc;
            }, {}),
        [orders]
    );

    const visibleOrders = useMemo(() => {
        const query = search.trim().toLowerCase();
        let list = orders.filter(
            (order) =>
                statusFilter === 'all' || order.status === statusFilter
        );

        if (query) {
            list = list.filter((order) => {
                const haystack = [
                    order.customerName,
                    order.phone,
                    order.address,
                    order.restaurant,
                    order.deliveryComment,
                    ...orderItems(order).map((item) => item.name)
                ]
                    .filter(Boolean)
                    .join(' ')
                    .toLowerCase();

                return haystack.includes(query);
            });
        }

        const sorted = [...list];
        const timestamp = (order) => {
            const value = new Date(order.createdAt).getTime();
            return Number.isFinite(value) ? value : 0;
        };

        switch (sort) {
            case 'oldest':
                sorted.sort((a, b) => timestamp(a) - timestamp(b));
                break;
            case 'priceDesc':
                sorted.sort(
                    (a, b) =>
                        (Number(b.totalPrice) || 0) -
                        (Number(a.totalPrice) || 0)
                );
                break;
            case 'priceAsc':
                sorted.sort(
                    (a, b) =>
                        (Number(a.totalPrice) || 0) -
                        (Number(b.totalPrice) || 0)
                );
                break;
            case 'customer':
                sorted.sort((a, b) =>
                    String(a.customerName || '').localeCompare(
                        String(b.customerName || ''),
                        'ru'
                    )
                );
                break;
            default:
                sorted.sort((a, b) => timestamp(b) - timestamp(a));
        }

        return sorted;
    }, [orders, search, statusFilter, sort]);

    function openCreate() {
        setFormError('');
        setModal({ mode: 'create', key: null, form: createEmptyForm() });
    }

    function openEdit(order) {
        setFormError('');
        setModal({
            mode: 'edit',
            key: orderKey(order),
            form: orderToForm(order),
            order
        });
    }

    async function handleSave(form) {
        setSaving(true);
        setFormError('');

        const payload = buildOrderPayload(form);

        try {
            if (modal.mode === 'edit') {
                await adapter.update(modal.key, payload);
                setNotice('Заказ успешно обновлён');
            } else {
                await adapter.create(payload);
                setNotice('Новый заказ успешно создан');
            }

            setModal(null);
            await load({ silent: true });
        } catch (err) {
            setFormError(
                errorMessage(err, 'Не удалось сохранить заказ')
            );
        } finally {
            setSaving(false);
        }
    }

    async function handleStatusChange(order, status) {
        if (order.status === status) {
            return;
        }

        const key = orderKey(order);

        setBusyKey(key);
        setOrders((previous) =>
            previous.map((item) =>
                orderKey(item) === key ? { ...item, status } : item
            )
        );

        try {
            await adapter.setStatus(key, status);
            setNotice(
                `Статус заказа №${orderNumber(order)} изменён на «${status}»`
            );
            load({ silent: true });
        } catch (err) {
            setOrders((previous) =>
                previous.map((item) =>
                    orderKey(item) === key
                        ? { ...item, status: order.status }
                        : item
                )
            );
            setError(
                errorMessage(err, 'Не удалось изменить статус заказа')
            );
        } finally {
            setBusyKey(null);
        }
    }

    async function handleDelete() {
        const order = confirmOrder;
        const key = orderKey(order);

        setBusyKey(key);

        try {
            await adapter.remove(key);
            setOrders((previous) =>
                previous.filter((item) => orderKey(item) !== key)
            );
            setConfirmOrder(null);
            setNotice(`Заказ №${orderNumber(order)} удалён`);
            load({ silent: true });
        } catch (err) {
            setConfirmOrder(null);
            setError(errorMessage(err, 'Не удалось удалить заказ'));
        } finally {
            setBusyKey(null);
        }
    }

    function resetFilters() {
        setSearch('');
        setStatusFilter('all');
        setSort('newest');
    }

    return (
        <main className="workspace">
            <section className="workspace-head">
                <div>
                    <span className="eyebrow">Панель администратора</span>
                    <h1>Заказы доставки</h1>
                    <p className="page-subtitle">
                        Управляйте заказами, статусами и составом доставки.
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
                        <strong className="kpi-value">{summary.total}</strong>
                        <span className="kpi-hint">
                            {plural(summary.total, [
                                'запись в базе',
                                'записи в базе',
                                'записей в базе'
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
                            {formatMoney(summary.revenue)}
                            <small> BYN</small>
                        </strong>
                        <span className="kpi-hint">по всем заказам</span>
                    </div>
                </article>

                <article className="kpi-card">
                    <span className="kpi-icon kpi-icon--info">
                        <Icon name="cart" size={20} />
                    </span>
                    <div>
                        <span className="kpi-label">Средний чек</span>
                        <strong className="kpi-value">
                            {formatMoney(summary.average)}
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
                        <strong className="kpi-value">{summary.active}</strong>
                        <span className="kpi-hint">
                            ждут, готовятся или в пути
                        </span>
                    </div>
                </article>
            </section>

            <section className="toolbar panel">
                <div className="toolbar-row">
                    <label className="search-box">
                        <Icon name="search" size={18} />
                        <input
                            value={search}
                            onChange={(event) =>
                                setSearch(event.target.value)
                            }
                            placeholder="Поиск по клиенту, телефону, адресу, ресторану…"
                            aria-label="Поиск заказов"
                        />
                        {search && (
                            <button
                                type="button"
                                className="search-clear"
                                onClick={() => setSearch('')}
                                aria-label="Очистить поиск"
                            >
                                <Icon name="close" size={14} />
                            </button>
                        )}
                    </label>

                    <div className="toolbar-actions">
                        <label className="sort-select">
                            <Icon name="filter" size={16} />
                            <select
                                value={sort}
                                onChange={(event) =>
                                    setSort(event.target.value)
                                }
                                aria-label="Сортировка заказов"
                            >
                                {SORT_OPTIONS.map((option) => (
                                    <option
                                        key={option.value}
                                        value={option.value}
                                    >
                                        {option.label}
                                    </option>
                                ))}
                            </select>
                        </label>
                    </div>
                </div>

                <div
                    className="status-filters"
                    role="group"
                    aria-label="Фильтр по статусу"
                >
                    <button
                        type="button"
                        className={
                            statusFilter === 'all' ? 'is-active' : ''
                        }
                        onClick={() => setStatusFilter('all')}
                    >
                        Все
                        <span className="chip-count">{orders.length}</span>
                    </button>

                    {ORDER_STATUSES.map((status) => (
                        <button
                            key={status}
                            type="button"
                            className={
                                statusFilter === status ? 'is-active' : ''
                            }
                            onClick={() => setStatusFilter(status)}
                        >
                            <span
                                className={`chip-dot status-${statusKey(
                                    status
                                )}`}
                            />
                            {status}
                            <span className="chip-count">
                                {statusCounts[status] || 0}
                            </span>
                        </button>
                    ))}
                </div>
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
                        <h2>
                            {statusFilter === 'all'
                                ? 'Все заказы'
                                : statusFilter}
                        </h2>
                        <p className="muted">
                            {visibleOrders.length}{' '}
                            {plural(visibleOrders.length, [
                                'заказ',
                                'заказа',
                                'заказов'
                            ])}{' '}
                            {search ? 'по вашему запросу' : 'в списке'}
                        </p>
                    </div>

                    {(search || statusFilter !== 'all') && (
                        <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={resetFilters}
                        >
                            Сбросить фильтры
                        </button>
                    )}
                </div>

                {loading ? (
                    <div className="orders-grid">
                        {[0, 1, 2, 3].map((item) => (
                            <div
                                className="order-card skeleton-card"
                                key={item}
                            >
                                <div className="skeleton skeleton-line skeleton-line--short" />
                                <div className="skeleton skeleton-line skeleton-line--title" />
                                <div className="skeleton skeleton-line" />
                                <div className="skeleton skeleton-line" />
                                <div className="skeleton skeleton-line skeleton-line--half" />
                            </div>
                        ))}
                    </div>
                ) : visibleOrders.length === 0 ? (
                    <div className="empty-state">
                        <span className="empty-state-icon">
                            <Icon name="box" size={24} />
                        </span>
                        <h3>
                            {orders.length === 0
                                ? 'Заказов пока нет'
                                : 'Ничего не найдено'}
                        </h3>
                        <p>
                            {orders.length === 0
                                ? 'Создайте первый заказ, чтобы он появился в списке и в аналитике.'
                                : 'Измените поисковый запрос или сбросьте фильтры по статусу.'}
                        </p>

                        {orders.length === 0 ? (
                            <button
                                type="button"
                                className="btn btn-primary"
                                onClick={openCreate}
                            >
                                <Icon name="plus" size={16} />
                                Создать заказ
                            </button>
                        ) : (
                            <button
                                type="button"
                                className="btn btn-outline"
                                onClick={resetFilters}
                            >
                                Сбросить фильтры
                            </button>
                        )}
                    </div>
                ) : (
                    <div className="orders-grid">
                        {visibleOrders.map((order) => {
                            const key = orderKey(order);
                            const items = orderItems(order);
                            const isBusy = busyKey === key;

                            return (
                                <article
                                    className={`order-card status-${statusKey(
                                        order.status
                                    )}`}
                                    key={key}
                                >
                                    <div className="order-card-top">
                                        <span className="order-id">
                                            #{orderNumber(order)}
                                        </span>
                                        <span className="order-amount">
                                            <strong>
                                                {formatMoney(order.totalPrice)}
                                            </strong>{' '}
                                            BYN
                                        </span>
                                    </div>

                                    <h3 className="order-customer">
                                        {order.customerName}
                                    </h3>

                                    <div className="order-meta">
                                        <span>
                                            <Icon name="phone" size={15} />
                                            {order.phone}
                                        </span>
                                        <span>
                                            <Icon name="store" size={15} />
                                            {order.restaurant}
                                        </span>
                                        <span className="order-address">
                                            <Icon name="pin" size={15} />
                                            {order.address}
                                        </span>
                                        {order.createdAt && (
                                            <span>
                                                <Icon name="clock" size={15} />
                                                {formatDateTime(
                                                    order.createdAt
                                                )}
                                            </span>
                                        )}
                                    </div>

                                    <ul className="order-items">
                                        {items.length === 0 ? (
                                            <li className="order-item-empty">
                                                Состав не указан
                                            </li>
                                        ) : (
                                            items.map((item) => (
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
                                            ))
                                        )}
                                    </ul>

                                    {order.deliveryComment && (
                                        <p className="order-comment">
                                            <Icon name="alert" size={14} />
                                            {order.deliveryComment}
                                        </p>
                                    )}

                                    <footer className="order-card-foot">
                                        <label
                                            className={`status-select status-${statusKey(
                                                order.status
                                            )}`}
                                            title="Изменить статус заказа"
                                        >
                                            <span className="status-select-dot" />
                                            <span className="status-select-text">
                                                {order.status}
                                            </span>
                                            {isBusy ? (
                                                <span className="spinner spinner-sm" />
                                            ) : (
                                                <Icon
                                                    name="chevronDown"
                                                    size={14}
                                                />
                                            )}
                                            <select
                                                value={order.status}
                                                onChange={(event) =>
                                                    handleStatusChange(
                                                        order,
                                                        event.target.value
                                                    )
                                                }
                                                disabled={isBusy}
                                                aria-label={`Статус заказа №${orderNumber(
                                                    order
                                                )}`}
                                            >
                                                {ORDER_STATUSES.map(
                                                    (status) => (
                                                        <option
                                                            key={status}
                                                            value={status}
                                                        >
                                                            {status}
                                                        </option>
                                                    )
                                                )}
                                            </select>
                                        </label>

                                        <div className="order-card-actions">
                                            <button
                                                type="button"
                                                className="btn btn-outline btn-sm"
                                                onClick={() => openEdit(order)}
                                            >
                                                <Icon name="edit" size={15} />
                                                Изменить
                                            </button>
                                            <button
                                                type="button"
                                                className="btn btn-ghost btn-sm btn-danger-ghost"
                                                onClick={() =>
                                                    setConfirmOrder(order)
                                                }
                                            >
                                                <Icon name="trash" size={15} />
                                                Удалить
                                            </button>
                                        </div>
                                    </footer>
                                </article>
                            );
                        })}
                    </div>
                )}
            </section>

            {modal && (
                <OrderModal
                    mode={modal.mode}
                    initialForm={modal.form}
                    saving={saving}
                    error={formError}
                    onClose={() => {
                        if (!saving) {
                            setModal(null);
                        }
                    }}
                    onSubmit={handleSave}
                />
            )}

            {confirmOrder && (
                <ConfirmDialog
                    order={confirmOrder}
                    busy={busyKey === orderKey(confirmOrder)}
                    onCancel={() => setConfirmOrder(null)}
                    onConfirm={handleDelete}
                />
            )}
        </main>
    );
}

export default OrderWorkspace;
