import { useEffect, useState } from 'react';
import Icon from './Icon';
import {
    ORDER_STATUSES,
    formatMoney,
    formTotal,
    validateOrderForm
} from '../lib/format';

function OrderModal({
    mode,
    initialForm,
    saving,
    error,
    showStatus = true,
    onClose,
    onSubmit
}) {
    const [form, setForm] = useState(initialForm);
    const [localError, setLocalError] = useState('');

    const isEdit = mode === 'edit';
    const total = formTotal(form.items);
    const visibleError = localError || error;

    useEffect(() => {
        const previousOverflow = document.body.style.overflow;

        document.body.style.overflow = 'hidden';

        function onKeyDown(event) {
            if (event.key === 'Escape' && !saving) {
                onClose();
            }
        }

        window.addEventListener('keydown', onKeyDown);

        return () => {
            document.body.style.overflow = previousOverflow;
            window.removeEventListener('keydown', onKeyDown);
        };
    }, [onClose, saving]);

    function updateField(name, value) {
        setForm((previous) => ({ ...previous, [name]: value }));
    }

    function updateItem(index, field, value) {
        setForm((previous) => ({
            ...previous,
            items: previous.items.map((item, itemIndex) =>
                itemIndex === index ? { ...item, [field]: value } : item
            )
        }));
    }

    function addItem() {
        setForm((previous) => ({
            ...previous,
            items: [
                ...previous.items,
                { name: '', quantity: '1', price: '' }
            ]
        }));
    }

    function removeItem(index) {
        setForm((previous) => ({
            ...previous,
            items: previous.items.filter(
                (_, itemIndex) => itemIndex !== index
            )
        }));
    }

    function handleSubmit(event) {
        event.preventDefault();

        const message = validateOrderForm(form);

        if (message) {
            setLocalError(message);
            return;
        }

        setLocalError('');
        onSubmit(form);
    }

    return (
        <div
            className="modal-backdrop"
            role="presentation"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget && !saving) {
                    onClose();
                }
            }}
        >
            <form
                className="modal order-modal"
                onSubmit={handleSubmit}
                role="dialog"
                aria-modal="true"
                aria-labelledby="order-modal-title"
            >
                <header className="modal-head">
                    <div>
                        <span className="eyebrow">
                            {isEdit
                                ? 'Изменение заказа'
                                : 'Оформление доставки'}
                        </span>
                        <h2 id="order-modal-title">
                            {isEdit
                                ? 'Редактирование заказа'
                                : 'Новый заказ'}
                        </h2>
                        <p className="page-subtitle">
                            Заполните контактные данные и состав заказа
                        </p>
                    </div>

                    <button
                        type="button"
                        className="btn btn-ghost btn-icon"
                        onClick={onClose}
                        disabled={saving}
                        aria-label="Закрыть окно"
                    >
                        <Icon name="close" />
                    </button>
                </header>

                <div className="modal-body">
                    <div className="fields-grid">
                        <label className="field">
                            <span>Имя клиента *</span>
                            <input
                                name="customerName"
                                value={form.customerName}
                                onChange={(event) =>
                                    updateField(
                                        'customerName',
                                        event.target.value
                                    )
                                }
                                placeholder="Иван Иванов"
                                autoFocus
                                required
                            />
                        </label>

                        <label className="field">
                            <span>Телефон *</span>
                            <input
                                name="phone"
                                value={form.phone}
                                onChange={(event) =>
                                    updateField('phone', event.target.value)
                                }
                                placeholder="+375 29 123-45-67"
                                inputMode="tel"
                                required
                            />
                        </label>

                        <label className="field">
                            <span>Ресторан *</span>
                            <input
                                name="restaurant"
                                value={form.restaurant}
                                onChange={(event) =>
                                    updateField(
                                        'restaurant',
                                        event.target.value
                                    )
                                }
                                placeholder="Название ресторана"
                                required
                            />
                        </label>

                        {showStatus && (
                            <label className="field">
                                <span>Статус заказа</span>
                                <select
                                    name="status"
                                    value={form.status}
                                    onChange={(event) =>
                                        updateField(
                                            'status',
                                            event.target.value
                                        )
                                    }
                                >
                                    {ORDER_STATUSES.map((status) => (
                                        <option key={status}>{status}</option>
                                    ))}
                                </select>
                            </label>
                        )}

                        <label className="field field-wide">
                            <span>Адрес доставки *</span>
                            <input
                                name="address"
                                value={form.address}
                                onChange={(event) =>
                                    updateField('address', event.target.value)
                                }
                                placeholder="Город, улица, дом, квартира"
                                required
                            />
                        </label>

                        <label className="field field-wide">
                            <span>Комментарий курьеру</span>
                            <textarea
                                name="deliveryComment"
                                value={form.deliveryComment}
                                onChange={(event) =>
                                    updateField(
                                        'deliveryComment',
                                        event.target.value
                                    )
                                }
                                placeholder="Подъезд, этаж, пожелания по доставке"
                                rows="2"
                            />
                        </label>
                    </div>

                    <section className="items-editor">
                        <div className="items-editor-head">
                            <div>
                                <h3>Состав заказа</h3>
                                <p className="muted">
                                    Цена и количество считаются автоматически
                                </p>
                            </div>

                            <button
                                type="button"
                                className="btn btn-outline btn-sm"
                                onClick={addItem}
                            >
                                <Icon name="plus" size={16} />
                                Добавить позицию
                            </button>
                        </div>

                        <div className="items-editor-list">
                            {form.items.map((item, index) => {
                                const lineTotal =
                                    (Number(item.quantity) || 0) *
                                    (Number(item.price) || 0);

                                return (
                                    <div
                                        className="item-row"
                                        key={index}
                                    >
                                        <label className="field item-name">
                                            <span>Название</span>
                                            <input
                                                value={item.name}
                                                onChange={(event) =>
                                                    updateItem(
                                                        index,
                                                        'name',
                                                        event.target.value
                                                    )
                                                }
                                                placeholder="Пицца Маргарита"
                                            />
                                        </label>

                                        <label className="field">
                                            <span>Кол-во</span>
                                            <input
                                                type="number"
                                                min="1"
                                                step="1"
                                                inputMode="numeric"
                                                value={item.quantity}
                                                onChange={(event) =>
                                                    updateItem(
                                                        index,
                                                        'quantity',
                                                        event.target.value
                                                    )
                                                }
                                            />
                                        </label>

                                        <label className="field">
                                            <span>Цена, BYN</span>
                                            <input
                                                type="number"
                                                min="0"
                                                step="0.01"
                                                inputMode="decimal"
                                                value={item.price}
                                                onChange={(event) =>
                                                    updateItem(
                                                        index,
                                                        'price',
                                                        event.target.value
                                                    )
                                                }
                                                placeholder="0,00"
                                            />
                                        </label>

                                        <div className="item-line-total">
                                            <span>Сумма</span>
                                            <strong>{formatMoney(lineTotal)}</strong>
                                        </div>

                                        <button
                                            type="button"
                                            className="btn btn-ghost btn-icon item-remove"
                                            onClick={() => removeItem(index)}
                                            disabled={form.items.length === 1}
                                            aria-label="Удалить позицию"
                                            title="Удалить позицию"
                                        >
                                            <Icon name="trash" size={17} />
                                        </button>
                                    </div>
                                );
                            })}
                        </div>
                    </section>

                    {visibleError && (
                        <div className="alert alert-error">
                            <Icon name="alert" size={17} />
                            {visibleError}
                        </div>
                    )}
                </div>

                <footer className="modal-foot">
                    <div className="order-total">
                        <span>Итого к оплате</span>
                        <strong>{formatMoney(total)} BYN</strong>
                    </div>

                    <div className="modal-foot-actions">
                        <button
                            type="button"
                            className="btn btn-outline"
                            onClick={onClose}
                            disabled={saving}
                        >
                            Отмена
                        </button>

                        <button
                            type="submit"
                            className="btn btn-primary"
                            disabled={saving}
                        >
                            {saving && <span className="spinner" />}
                            {saving
                                ? 'Сохранение…'
                                : isEdit
                                  ? 'Сохранить изменения'
                                  : 'Создать заказ'}
                        </button>
                    </div>
                </footer>
            </form>
        </div>
    );
}

export default OrderModal;
