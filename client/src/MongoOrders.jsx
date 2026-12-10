import OrderWorkspace from './components/OrderWorkspace';

// Полностью единый с PostgreSQL экран: отличаются только API и хранилище.
function MongoOrders() {
    return <OrderWorkspace database="mongo" />;
}

export default MongoOrders;
