
import { useEffect, useState } from "react";
import {
    fetchMongoOrders,
    addMongoOrder,
    updateMongoOrder,
    deleteMongoOrder
} from "./mongoApi";
import "./MongoOrders.css";

const emptyForm = {
    customerName: "",
    phone: "",
    address: "",
    deliveryComment: "",
    restaurant: "",
    status: "В обработке",
    items: [
        {
            name: "",
            quantity: 1,
            price: 0
        }
    ]
};

function MongoOrders() {
    const [orders, setOrders] = useState([]);
    const [form, setForm] = useState(emptyForm);
    const [editingId, setEditingId] = useState(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");

    const totalPrice = form.items.reduce(
        (sum, item) =>
            sum + Number(item.quantity || 0) * Number(item.price || 0),
        0
    );

    const loadOrders = async () => {
        try {
            setLoading(true);
            setError("");

            const data = await fetchMongoOrders();
            setOrders(Array.isArray(data) ? data : data.orders || []);
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Не удалось загрузить заказы. Проверьте подключение к MongoDB."
            );
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadOrders();
    }, []);

    const handleFieldChange = (event) => {
        const { name, value } = event.target;

        setForm((prev) => ({
            ...prev,
            [name]: value
        }));
    };

    const handleItemChange = (index, field, value) => {
        setForm((prev) => ({
            ...prev,
            items: prev.items.map((item, i) =>
                i === index
                    ? { ...item, [field]: value }
                    : item
            )
        }));
    };

    const addItemField = () => {
        setForm((prev) => ({
            ...prev,
            items: [
                ...prev.items,
                { name: "", quantity: 1, price: 0 }
            ]
        }));
    };

    const removeItemField = (index) => {
        setForm((prev) => ({
            ...prev,
            items: prev.items.filter((_, i) => i !== index)
        }));
    };

    const resetForm = () => {
        setForm(emptyForm);
        setEditingId(null);
        setError("");
        setMessage("");
    };

    const handleEdit = (order) => {
        setEditingId(order._id);

        setForm({
            customerName: order.customerName || "",
            phone: order.phone || "",
            address: order.address || "",
            deliveryComment: order.deliveryComment || "",
            restaurant: order.restaurant || "",
            status: order.status || "В обработке",
            items: order.items?.length
                ? order.items.map((item) => ({
                    name: item.name || "",
                    quantity: item.quantity || 1,
                    price: item.price || 0,
                    _id: item._id
                }))
                : [{ name: "", quantity: 1, price: 0 }]
        });

        setError("");
        setMessage("");

        document
            .querySelector(".mongo-form-card")
            ?.scrollIntoView({ behavior: "smooth", block: "start" });
    };

    const handleSubmit = async (event) => {
        event.preventDefault();

        setError("");
        setMessage("");

        const preparedItems = form.items.map((item) => ({
            ...(item._id ? { _id: item._id } : {}),
            name: item.name.trim(),
            quantity: Number(item.quantity),
            price: Number(item.price)
        }));

        if (
            !form.customerName.trim() ||
            !form.phone.trim() ||
            !form.address.trim() ||
            !form.restaurant.trim()
        ) {
            setError("Заполните все обязательные поля заказа.");
            return;
        }

        if (
            preparedItems.length === 0 ||
            preparedItems.some(
                (item) =>
                    !item.name ||
                    !Number.isFinite(item.quantity) ||
                    item.quantity < 1 ||
                    !Number.isFinite(item.price) ||
                    item.price < 0
            )
        ) {
            setError("Проверьте товары: укажите название, количество и цену.");
            return;
        }

        const orderData = {
            customerName: form.customerName.trim(),
            phone: form.phone.trim(),
            address: form.address.trim(),
            deliveryComment: form.deliveryComment.trim(),
            restaurant: form.restaurant.trim(),
            status: form.status,
            items: preparedItems,
            totalPrice
        };

        try {
            setSaving(true);

            if (editingId) {
                await updateMongoOrder(editingId, orderData);
                setMessage("Заказ успешно обновлён.");
            } else {
                await addMongoOrder(orderData);
                setMessage("Новый заказ успешно добавлен.");
            }

            setForm(emptyForm);
            setEditingId(null);
            await loadOrders();
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Не удалось сохранить заказ. Попробуйте ещё раз."
            );
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (id) => {
        const confirmed = window.confirm(
            "Вы действительно хотите удалить этот заказ?"
        );

        if (!confirmed) return;

        try {
            setError("");
            setMessage("");

            await deleteMongoOrder(id);

            if (editingId === id) {
                setForm(emptyForm);
                setEditingId(null);
            }

            setMessage("Заказ удалён.");
            await loadOrders();
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Не удалось удалить заказ."
            );
        }
    };

    return (
        <main className="mongo-page">
            <div className="mongo-heading">
                <div>
                    <span className="mongo-eyebrow">УПРАВЛЕНИЕ ДАННЫМИ</span>
                    <h1>Заказы MongoDB</h1>
                    <p>Создание, просмотр и редактирование заказов доставки</p>
                </div>

                <div className="mongo-counter">
                    <span className="mongo-counter-number">{orders.length}</span>
                    <span className="mongo-counter-label">Всего заказов</span>
                </div>
            </div>

            {error && <div className="mongo-alert mongo-alert-error">{error}</div>}
            {message && <div className="mongo-alert mongo-alert-success">{message}</div>}

            <section className="mongo-form-card">
                <div className="mongo-section-heading">
                    <div>
                        <span className="mongo-section-caption">
                            {editingId ? "ИЗМЕНЕНИЕ ДАННЫХ" : "НОВАЯ ЗАПИСЬ"}
                        </span>
                        <h2>{editingId ? "Редактирование заказа" : "Добавить заказ"}</h2>
                    </div>

                    {editingId && (
                        <button
                            type="button"
                            className="mongo-button mongo-button-light"
                            onClick={resetForm}
                        >
                            Отменить
                        </button>
                    )}
                </div>

                <form onSubmit={handleSubmit}>
                    <div className="mongo-fields-grid">
                        <label className="mongo-field">
                            <span>Имя клиента *</span>
                            <input
                                name="customerName"
                                value={form.customerName}
                                onChange={handleFieldChange}
                                placeholder="Например, Иван Иванов"
                                required
                            />
                        </label>

                        <label className="mongo-field">
                            <span>Телефон *</span>
                            <input
                                name="phone"
                                value={form.phone}
                                onChange={handleFieldChange}
                                placeholder="+375 29 123-45-67"
                                required
                            />
                        </label>

                        <label className="mongo-field">
                            <span>Ресторан *</span>
                            <input
                                name="restaurant"
                                value={form.restaurant}
                                onChange={handleFieldChange}
                                placeholder="Название ресторана"
                                required
                            />
                        </label>

                        <label className="mongo-field">
                            <span>Статус заказа</span>
                            <select
                                name="status"
                                value={form.status}
                                onChange={handleFieldChange}
                            >
                                <option>В обработке</option>
                                <option>Доставляется</option>
                                <option>Доставлен</option>
                                <option>Отменён</option>
                            </select>
                        </label>

                        <label className="mongo-field mongo-field-wide">
                            <span>Адрес доставки *</span>
                            <input
                                name="address"
                                value={form.address}
                                onChange={handleFieldChange}
                                placeholder="Город, улица, дом, квартира"
                                required
                            />
                        </label>

                        <label className="mongo-field mongo-field-wide">
                            <span>Комментарий к доставке</span>
                            <textarea
                                name="deliveryComment"
                                value={form.deliveryComment}
                                onChange={handleFieldChange}
                                placeholder="Дополнительная информация для курьера"
                                rows="2"
                            />
                        </label>
                    </div>

                    <div className="mongo-items-heading">
                        <div>
                            <h3>Состав заказа</h3>
                            <p>Добавьте один или несколько товаров</p>
                        </div>

                        <button
                            type="button"
                            className="mongo-button mongo-button-outline"
                            onClick={addItemField}
                        >
                            + Добавить товар
                        </button>
                    </div>

                    <div className="mongo-items-list">
                        {form.items.map((item, index) => (
                            <div className="mongo-item-row" key={item._id || index}>
                                <label className="mongo-field mongo-item-name">
                                    <span>Название товара</span>
                                    <input
                                        value={item.name}
                                        onChange={(e) =>
                                            handleItemChange(index, "name", e.target.value)
                                        }
                                        placeholder="Например, Пицца Маргарита"
                                        required
                                    />
                                </label>

                                <label className="mongo-field mongo-item-quantity">
                                    <span>Количество</span>
                                    <input
                                        type="number"
                                        min="1"
                                        step="1"
                                        value={item.quantity}
                                        onChange={(e) =>
                                            handleItemChange(index, "quantity", e.target.value)
                                        }
                                        required
                                    />
                                </label>

                                <label className="mongo-field mongo-item-price">
                                    <span>Цена за шт.</span>
                                    <input
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        value={item.price}
                                        onChange={(e) =>
                                            handleItemChange(index, "price", e.target.value)
                                        }
                                        required
                                    />
                                </label>

                                <button
                                    type="button"
                                    className="mongo-remove-item"
                                    onClick={() => removeItemField(index)}
                                    disabled={form.items.length === 1}
                                    title="Удалить товар"
                                >
                                    ×
                                </button>
                            </div>
                        ))}
                    </div>

                    <div className="mongo-form-footer">
                        <div className="mongo-total">
                            <span>Итого к оплате</span>
                            <strong>{totalPrice.toFixed(2)}</strong>
                        </div>

                        <button
                            type="submit"
                            className="mongo-button mongo-button-primary"
                            disabled={saving}
                        >
                            {saving
                                ? "Сохранение..."
                                : editingId
                                    ? "Сохранить изменения"
                                    : "Создать заказ"}
                        </button>
                    </div>
                </form>
            </section>

            <section className="mongo-orders-section">
                <div className="mongo-section-heading">
                    <div>
                        <span className="mongo-section-caption">БАЗА ДАННЫХ</span>
                        <h2>Список заказов</h2>
                    </div>

                    <button
                        type="button"
                        className="mongo-button mongo-button-light"
                        onClick={loadOrders}
                    >
                        Обновить
                    </button>
                </div>

                {loading ? (
                    <div className="mongo-empty-state">Загрузка заказов...</div>
                ) : orders.length === 0 ? (
                    <div className="mongo-empty-state">
                        <div className="mongo-empty-icon">□</div>
                        <h3>Пока нет заказов</h3>
                        <p>Создайте первый заказ с помощью формы выше.</p>
                    </div>
                ) : (
                    <div className="mongo-orders-grid">
                        {orders.map((order) => (
                            <article className="mongo-order-card" key={order._id}>
                                <div className="mongo-order-top">
                                    <div>
                                        <span className="mongo-order-number">
                                            ЗАКАЗ #{String(order._id).slice(-6).toUpperCase()}
                                        </span>
                                        <h3>{order.customerName}</h3>
                                    </div>

                                    <span
                                        className={`mongo-status ${
                                            order.status === "Доставлен"
                                                ? "status-delivered"
                                                : order.status === "Отменён"
                                                    ? "status-cancelled"
                                                    : order.status === "Доставляется"
                                                        ? "status-delivering"
                                                        : "status-pending"
                                        }`}
                                    >
                                        {order.status}
                                    </span>
                                </div>

                                <div className="mongo-order-info">
                                    <div>
                                        <span>Телефон</span>
                                        <strong>{order.phone}</strong>
                                    </div>
                                    <div>
                                        <span>Ресторан</span>
                                        <strong>{order.restaurant}</strong>
                                    </div>
                                    <div className="mongo-order-address">
                                        <span>Адрес доставки</span>
                                        <strong>{order.address}</strong>
                                    </div>
                                </div>

                                <div className="mongo-order-products">
                                    <span className="mongo-products-title">Состав заказа</span>

                                    {order.items?.map((item, index) => (
                                        <div className="mongo-product-line" key={item._id || index}>
                                            <span>
                                                {item.name} × {item.quantity}
                                            </span>
                                            <strong>
                                                {(Number(item.price) * Number(item.quantity)).toFixed(2)}
                                            </strong>
                                        </div>
                                    ))}
                                </div>

                                {order.deliveryComment && (
                                    <p className="mongo-order-comment">
                                        Комментарий: {order.deliveryComment}
                                    </p>
                                )}

                                <div className="mongo-order-bottom">
                                    <div>
                                        <span>Общая стоимость</span>
                                        <strong>{Number(order.totalPrice).toFixed(2)}</strong>
                                    </div>

                                    <div className="mongo-order-actions">
                                        <button
                                            type="button"
                                            className="mongo-button mongo-button-edit"
                                            onClick={() => handleEdit(order)}
                                        >
                                            Изменить
                                        </button>

                                        <button
                                            type="button"
                                            className="mongo-button mongo-button-delete"
                                            onClick={() => handleDelete(order._id)}
                                        >
                                            Удалить
                                        </button>
                                    </div>
                                </div>
                            </article>
                        ))}
                    </div>
                )}
            </section>
        </main>
    );
}

export default MongoOrders;
