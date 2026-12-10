// Общие помощники форматирования и единый словарь статусов для обеих БД

export const ORDER_STATUSES = [
    'В обработке',
    'Готовится',
    'Доставляется',
    'Доставлен',
    'Отменён'
];

export const STATUS_META = {
    'В обработке': { key: 'pending', short: 'В обработке' },
    'Готовится': { key: 'cooking', short: 'Готовится' },
    'Доставляется': { key: 'delivering', short: 'В пути' },
    'Доставлен': { key: 'delivered', short: 'Доставлен' },
    'Отменён': { key: 'cancelled', short: 'Отменён' }
};

export const SORT_OPTIONS = [
    { value: 'newest', label: 'Сначала новые' },
    { value: 'oldest', label: 'Сначала старые' },
    { value: 'priceDesc', label: 'Сумма: по убыванию' },
    { value: 'priceAsc', label: 'Сумма: по возрастанию' },
    { value: 'customer', label: 'По имени клиента' }
];

export function statusKey(status) {
    return STATUS_META[status]?.key || 'pending';
}

const currencyFormatter = new Intl.NumberFormat('ru-RU', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
});

export function formatMoney(value) {
    const amount = Number(value);

    if (!Number.isFinite(amount)) {
        return '0,00';
    }

    return currencyFormatter.format(amount);
}

export function formatMoneyShort(value) {
    const amount = Number(value) || 0;

    if (Math.abs(amount) >= 1000) {
        return `${(amount / 1000).toFixed(1).replace('.', ',')} тыс.`;
    }

    return currencyFormatter.format(amount);
}

export function formatDateTime(value) {
    if (!value) return '';

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return '';

    return date.toLocaleString('ru-RU', {
        day: '2-digit',
        month: '2-digit',
        year: '2-digit',
        hour: '2-digit',
        minute: '2-digit'
    });
}

export function formatTime(value) {
    if (!value) return '';

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return '';

    return date.toLocaleTimeString('ru-RU', {
        hour: '2-digit',
        minute: '2-digit'
    });
}

// Склонение числительных: 1 заказ / 2 заказа / 5 заказов
export function plural(count, forms) {
    const n = Math.abs(count) % 100;
    const n1 = n % 10;

    if (n > 10 && n < 20) return forms[2];
    if (n1 > 1 && n1 < 5) return forms[1];
    if (n1 === 1) return forms[0];

    return forms[2];
}

export function orderNumber(order) {
    if (order?.id !== undefined && order?.id !== null) {
        return String(order.id);
    }

    return String(order?._id || '').slice(-6).toUpperCase();
}

export function orderKey(order) {
    return String(order?.id ?? order?._id ?? '');
}

export function initials(value = '') {
    const parts = String(value).trim().split(/[\s@.]+/).filter(Boolean);

    if (parts.length === 0) return '?';

    return parts
        .slice(0, 2)
        .map((part) => part[0].toUpperCase())
        .join('');
}

export function roundMoney(value) {
    return Math.round((Number(value) || 0) * 100) / 100;
}

// Нормализованный список товаров для карточки заказа.
// Поддерживает новый формат (объекты) и старые записи (массив строк).
export function orderItems(order) {
    const items = order?.items;

    if (!Array.isArray(items)) {
        return [];
    }

    return items.map((item, index) => {
        if (typeof item === 'string') {
            return {
                id: `${index}`,
                name: item,
                quantity: null,
                price: null,
                lineTotal: null,
                hasPrice: false
            };
        }

        const quantity = Number(item?.quantity) || 1;
        const price = Number(item?.price) || 0;

        return {
            id: item?._id || `${index}`,
            name: item?.name || 'Без названия',
            quantity,
            price,
            lineTotal: roundMoney(quantity * price),
            hasPrice: true
        };
    });
}

export const EMPTY_ORDER_FORM = {
    customerName: '',
    phone: '',
    address: '',
    deliveryComment: '',
    restaurant: '',
    status: 'В обработке',
    items: [{ name: '', quantity: '1', price: '' }]
};

// Преобразование заказа из любого хранилища в форму редактирования.
// Для старых заказов с массивом строк сумма распределяется по позициям,
// чтобы при сохранении итог не обнулился.
export function orderToForm(order) {
    const rawItems = Array.isArray(order?.items) ? order.items : [];
    const fallbackTotal = Number(order?.totalPrice) || 0;
    const namesOnly =
        rawItems.length > 0 &&
        rawItems.every((item) => typeof item === 'string');
    const perItem = namesOnly
        ? roundMoney(fallbackTotal / rawItems.length)
        : 0;
    let allocated = 0;

    const items = rawItems.length
        ? rawItems.map((item, index) => {
              if (typeof item === 'string') {
                  const isLast = index === rawItems.length - 1;
                  const price = isLast
                      ? Math.max(0, roundMoney(fallbackTotal - allocated))
                      : perItem;

                  allocated = roundMoney(allocated + price);

                  return {
                      name: item,
                      quantity: '1',
                      price: price ? String(price) : ''
                  };
              }

              return {
                  name: item?.name || '',
                  quantity: String(item?.quantity || 1),
                  price:
                      item?.price !== undefined && item?.price !== null
                          ? String(item.price)
                          : ''
              };
          })
        : [{ name: '', quantity: '1', price: '' }];

    return {
        customerName: order?.customerName || '',
        phone: order?.phone || '',
        address: order?.address || '',
        deliveryComment: order?.deliveryComment || '',
        restaurant: order?.restaurant || '',
        status: order?.status || 'В обработке',
        items
    };
}

export function formTotal(items = []) {
    return roundMoney(
        items.reduce(
            (sum, item) =>
                sum +
                (Number(item.quantity) || 0) * (Number(item.price) || 0),
            0
        )
    );
}

export function buildOrderPayload(form) {
    const items = form.items
        .map((item) => ({
            name: String(item.name || '').trim(),
            quantity: Number(item.quantity),
            price: Number(item.price)
        }))
        .filter((item) => item.name);

    return {
        customerName: String(form.customerName || '').trim(),
        phone: String(form.phone || '').trim(),
        address: String(form.address || '').trim(),
        deliveryComment: String(form.deliveryComment || '').trim(),
        restaurant: String(form.restaurant || '').trim(),
        status: form.status,
        items,
        totalPrice: formTotal(items)
    };
}

export function validateOrderForm(form) {
    if (
        !String(form.customerName || '').trim() ||
        !String(form.phone || '').trim() ||
        !String(form.address || '').trim() ||
        !String(form.restaurant || '').trim()
    ) {
        return 'Заполните имя клиента, телефон, адрес и ресторан.';
    }

    const items = form.items.filter((item) =>
        String(item.name || '').trim()
    );

    if (items.length === 0) {
        return 'Добавьте хотя бы одну позицию в состав заказа.';
    }

    for (const item of items) {
        const quantity = Number(item.quantity);
        const price = Number(item.price);

        if (!Number.isInteger(quantity) || quantity < 1) {
            return `Укажите целое количество для позиции «${item.name}».`;
        }

        if (!Number.isFinite(price) || price < 0) {
            return `Укажите корректную цену для позиции «${item.name}».`;
        }
    }

    return '';
}

export function errorMessage(error, fallback) {
    return (
        error?.response?.data?.error ||
        error?.response?.data?.message ||
        (error?.code === 'ERR_NETWORK' ? 'Сервер недоступен' : null) ||
        fallback
    );
}
