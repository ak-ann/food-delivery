import { useEffect, useState } from 'react';
import {
  fetchOrders,
  addOrder,
  updateOrder,
  deleteOrder,
} from './api';
import './Orders.css';

const emptyForm = {
  customerName: '',
  phone: '',
  address: '',
  deliveryComment: '',
  restaurant: '',
  items: '',
  totalPrice: '',
  status: 'В обработке',
};

const statuses = [
  'В обработке',
  'Доставляется',
  'Доставлен',
  'Отменён',
];

// Проверка данных формы

const validateForm = (form) => {
  const errors = {};

  const customerName = String(form.customerName ?? '').trim();
  const phone = String(form.phone ?? '').trim();
  const address = String(form.address ?? '').trim();
  const restaurant = String(form.restaurant ?? '').trim();
  const itemsValue = String(form.items ?? '');
  const items = itemsValue.split(',').map(item => item.trim());
  const totalPrice = String(form.totalPrice ?? '').trim();
  const deliveryComment = String(form.deliveryComment ?? '').trim();

  // Проверка управляющих символов
  const hasControlChars = value =>
    /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(value);

  // Имя клиента
  if (!customerName) {
    errors.customerName = 'Введите имя клиента';
  } else if (customerName.length < 2 || customerName.length > 60) {
    errors.customerName = 'Имя должно содержать от 2 до 60 символов';
  } else if (
    !/^[\p{L}\p{M}][\p{L}\p{M}\s.'’-]*$/u.test(customerName) ||
    !/\p{L}/u.test(customerName) ||
    hasControlChars(customerName)
  ) {
    errors.customerName = 'Имя содержит недопустимые символы';
  }

  // Телефон
  const digits = phone.replace(/\D/g, '');

  if (!phone) {
    errors.phone = 'Введите номер телефона';
  } else if (
    !/^\+?[0-9\s()-]+$/.test(phone) ||
    digits.length < 7 ||
    digits.length > 15 ||
    phone.length > 20 ||
    (phone.includes('(') !== phone.includes(')')) ||
    (phone.includes('(') &&
      phone.indexOf('(') > phone.indexOf(')')) ||
    (phone.includes('(') &&
      (phone.match(/\(/g) || []).length !== 1) ||
    (phone.includes(')') &&
      (phone.match(/\)/g) || []).length !== 1) ||
    hasControlChars(phone)
  ) {
    errors.phone = 'Введите корректный номер телефона';
  }

  // Адрес
  if (!address) {
    errors.address = 'Введите адрес доставки';
  } else if (address.length < 5 || address.length > 150) {
    errors.address = 'Адрес должен содержать от 5 до 150 символов';
  } else if (
    !/[\p{L}\p{N}]/u.test(address) ||
    hasControlChars(address)
  ) {
    errors.address = 'Адрес должен содержать буквы или цифры';
  }

  // Ресторан
  if (!restaurant) {
    errors.restaurant = 'Введите название ресторана';
  } else if (restaurant.length < 2 || restaurant.length > 100) {
    errors.restaurant = 'Название ресторана должно содержать от 2 до 100 символов';
  } else if (
    !/[\p{L}\p{N}]/u.test(restaurant) ||
    hasControlChars(restaurant)
  ) {
    errors.restaurant = 'Название ресторана должно содержать буквы или цифры';
  }

  // Товары
  if (!itemsValue.trim()) {
    errors.items = 'Добавьте хотя бы один товар';
  } else if (itemsValue.length > 500) {
    errors.items = 'Общая длина списка товаров не должна превышать 500 символов';
  } else if (
    items.some(item =>
      item === '' ||
      item.length > 60 ||
      !/[\p{L}\p{N}]/u.test(item) ||
      hasControlChars(item)
    )
  ) {
    errors.items =
      'Проверьте товары: пустые значения недопустимы, каждый товар должен содержать буквы или цифры и не превышать 60 символов';
  }

  // Стоимость
  if (!totalPrice) {
    errors.totalPrice = 'Введите стоимость заказа';
  } else if (
    !/^\d+(\.\d{1,2})?$/.test(totalPrice) ||
    !Number.isFinite(Number(totalPrice)) ||
    Number(totalPrice) <= 0 ||
    Number(totalPrice) > 99999999.99
  ) {
    errors.totalPrice =
      'Стоимость должна быть больше 0 и содержать не более двух знаков после запятой';
  }

  // Комментарий
  if (deliveryComment.length > 300) {
    errors.deliveryComment = 'Комментарий не должен превышать 300 символов';
  } else if (hasControlChars(deliveryComment)) {
    errors.deliveryComment = 'Комментарий содержит недопустимые символы';
  }

  // Статус
  if (!statuses.includes(form.status)) {
    errors.status = 'Выберите допустимый статус';
  }

  return errors;
};


function Orders() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState({});
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);

  const loadOrders = async (signal) => {
    setLoading(true);
    setError('');

    try {
      const response = await fetchOrders({ signal });
      setOrders(response.data);
    } catch (err) {
      if (err.code !== 'ERR_CANCELED') {
        setError('Не удалось загрузить заказы');
      }
    } finally {
      if (!signal?.aborted) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    const controller = new AbortController();

    loadOrders(controller.signal);

    return () => {
      controller.abort();
    };
  }, []);

  const handleChange = (event) => {
    const { name, value } = event.target;

    setForm(prev => ({
      ...prev,
      [name]: value,
    }));

    // Убираем ошибку поля после изменения значения
    setErrors(prev => ({
      ...prev,
      [name]: '',
    }));
  };

  const resetForm = () => {
    setForm(emptyForm);
    setErrors({});
    setEditingId(null);
  };

  const prepareOrder = () => ({
    ...form,
    customerName: form.customerName.trim(),
    phone: form.phone.trim(),
    address: form.address.trim(),
    deliveryComment: form.deliveryComment.trim(),
    restaurant: form.restaurant.trim(),
    items: form.items.split(',').map(item => item.trim()),
    totalPrice: Number(form.totalPrice),
  });

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (saving) return;

    // Проверяем форму до отправки на сервер
    const validationErrors = validateForm(form);

    setErrors(validationErrors);
    setNotice('');

    if (Object.keys(validationErrors).length > 0) {
      return;
    }

    const order = prepareOrder();

    setSaving(true);

    try {
      if (editingId === null) {
        const response = await addOrder(order);

        setOrders(prev => [...prev, response.data]);
        setNotice('Заказ успешно добавлен');
      } else {
        const response = await updateOrder(editingId, order);

        setOrders(prev =>
          prev.map(item =>
            item.id === editingId ? response.data : item
          )
        );

        setNotice('Заказ успешно изменён');
      }

      // Очищаем форму только после успешного ответа сервера
      resetForm();

    } catch (err) {
      setNotice(
        err.response?.data?.error ||
        (editingId === null
          ? 'Не удалось добавить заказ'
          : 'Не удалось изменить заказ')
      );
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (order) => {
    setEditingId(order.id);

    setForm({
      customerName: order.customerName ?? '',
      phone: order.phone ?? '',
      address: order.address ?? '',
      deliveryComment: order.deliveryComment ?? '',
      restaurant: order.restaurant ?? '',
      items: Array.isArray(order.items)
        ? order.items.join(', ')
        : order.items ?? '',
      totalPrice: String(order.totalPrice ?? ''),
      status: order.status ?? 'В обработке',
    });

    setErrors({});
    setNotice('');
  };

  const handleDelete = async (id) => {
    const oldOrder = orders.find(item => item.id === id);

    if (!oldOrder) return;

    setOrders(prev =>
      prev.filter(item => item.id !== id)
    );

    setNotice('');

    try {
      await deleteOrder(id);
      setNotice('Заказ успешно удалён');
    } catch (err) {
      setOrders(prev => [...prev, oldOrder]);
      setNotice('Не удалось удалить заказ');
    }
  };

  return (
    <main className="orders-page">
      <h1>Заказы доставки еды</h1>

      <form
        className="order-form"
        onSubmit={handleSubmit}
        noValidate
      >
        <h2>
          {editingId === null
            ? 'Добавить заказ'
            : 'Редактировать заказ'}
        </h2>

        <label htmlFor="customerName">Имя клиента</label>
        <input
          id="customerName"
          name="customerName"
          placeholder="Имя клиента"
          value={form.customerName}
          onChange={handleChange}
          maxLength={60}
          required
        />
        {errors.customerName && (
          <p className="field-error">{errors.customerName}</p>
        )}

        <label htmlFor="phone">Телефон</label>
        <input
          id="phone"
          name="phone"
          type="tel"
          placeholder="+375 (29) 123-45-67"
          value={form.phone}
          onChange={handleChange}
          maxLength={20}
          required
        />
        {errors.phone && (
          <p className="field-error">{errors.phone}</p>
        )}

        <label htmlFor="address">Адрес доставки</label>
        <input
          id="address"
          name="address"
          placeholder="Улица, дом, квартира"
          value={form.address}
          onChange={handleChange}
          maxLength={150}
          required
        />
        {errors.address && (
          <p className="field-error">{errors.address}</p>
        )}

        <label htmlFor="restaurant">Ресторан</label>
        <input
          id="restaurant"
          name="restaurant"
          placeholder="Название ресторана"
          value={form.restaurant}
          onChange={handleChange}
          maxLength={100}
          required
        />
        {errors.restaurant && (
          <p className="field-error">{errors.restaurant}</p>
        )}

        <label htmlFor="items">Товары</label>
        <input
          id="items"
          name="items"
          placeholder="Например: Пицца, Сок, Салат"
          value={form.items}
          onChange={handleChange}
          maxLength={500}
          required
        />
        <small>Перечислите товары через запятую. Название каждого товара — до 60 символов.</small>
        {errors.items && (
          <p className="field-error">{errors.items}</p>
        )}

        <label htmlFor="totalPrice">Стоимость заказа (BYN)</label>
        <input
          id="totalPrice"
          name="totalPrice"
          type="number"
          min="0.01"
          max="99999999.99"
          step="0.01"
          placeholder="Например: 45.50"
          value={form.totalPrice}
          onChange={handleChange}
          required
        />
        {errors.totalPrice && (
          <p className="field-error">{errors.totalPrice}</p>
        )}

        <label htmlFor="deliveryComment">Комментарий к доставке</label>
        <textarea
          id="deliveryComment"
          name="deliveryComment"
          placeholder="Дополнительная информация для курьера"
          value={form.deliveryComment}
          onChange={handleChange}
          maxLength={300}
        />
        <small>{form.deliveryComment.length}/300 символов</small>
        {errors.deliveryComment && (
          <p className="field-error">{errors.deliveryComment}</p>
        )}

        <label htmlFor="status">Статус заказа</label>
        <select
          id="status"
          name="status"
          value={form.status}
          onChange={handleChange}
        >
          {statuses.map(status => (
            <option key={status} value={status}>
              {status}
            </option>
          ))}
        </select>
        {errors.status && (
          <p className="field-error">{errors.status}</p>
        )}

        <button type="submit" disabled={saving}>
          {saving
            ? 'Сохранение...'
            : editingId === null
              ? 'Добавить заказ'
              : 'Сохранить изменения'}
        </button>

        {editingId !== null && (
          <button type="button" onClick={resetForm}>
            Отмена
          </button>
        )}
      </form>

      {notice && <p className="notice">{notice}</p>}

      {loading && (
        <div className="loading">
          <div className="spinner" />
          <p>Загрузка заказов...</p>
        </div>
      )}

      {error && (
        <div className="error">
          <p>{error}</p>
          <button onClick={() => loadOrders()}>
            Повторить
          </button>
        </div>
      )}

      {!loading && !error && (
        <section className="orders-list">
          <h2>Список заказов</h2>

          {orders.length === 0 && (
            <p>Заказов пока нет</p>
          )}

          {orders.map(order => (
            <article className="order-card" key={order.id}>
              <h3>Заказ №{order.id}</h3>

              <p>Клиент: {order.customerName}</p>
              <p>Телефон: {order.phone}</p>
              <p>Адрес: {order.address}</p>
              <p>Ресторан: {order.restaurant}</p>
              <p>Комментарий: {order.deliveryComment || 'Не указан'}</p>

              <p>
                Товары: {Array.isArray(order.items)
                  ? order.items.join(', ')
                  : order.items}
              </p>

              <p>Стоимость: {order.totalPrice} BYN</p>
              <p>Статус: {order.status}</p>

              <div className="order-actions">
                <button onClick={() => handleEdit(order)}>
                  Редактировать
                </button>

                <button onClick={() => handleDelete(order.id)}>
                  Удалить
                </button>
              </div>
            </article>
          ))}
        </section>
      )}
    </main>
  );
}

export default Orders;