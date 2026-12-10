import OrderWorkspace from './components/OrderWorkspace';

// Экран заказов PostgreSQL и MongoDB использует один и тот же интерфейс,
// отличаются только API-адаптер и источник данных.
function Orders() {
    return <OrderWorkspace database="postgres" />;
}

export default Orders;
