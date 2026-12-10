'use strict';

// Показывает пользователей в базе, на которую указывает DATABASE_URL.
// Запуск: npm run list-users
// В Docker: docker compose exec backend node scripts/list-users.js

require('dotenv').config();

const { User, sequelize } = require('../models');

async function main() {
    const users = await User.findAll({
        attributes: ['id', 'email', 'role', 'createdAt'],
        order: [['id', 'ASC']]
    });

    if (users.length === 0) {
        console.log('В базе нет пользователей.');
        return;
    }

    console.table(
        users.map((user) => ({
            id: user.id,
            email: user.email,
            role: user.role,
            createdAt: user.createdAt
        }))
    );

    console.log(
        `Всего пользователей: ${users.length}; администраторов: ${
            users.filter((user) => user.role === 'admin').length
        }`
    );
    console.log(
        'База: ' + String(process.env.DATABASE_URL || '').replace(/:[^:@/]+@/, ':***@')
    );
}

main()
    .catch((error) => {
        console.error('Не удалось прочитать пользователей:', error.message);
        process.exitCode = 1;
    })
    .finally(async () => {
        await sequelize.close();
    });
