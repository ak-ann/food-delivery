'use strict';

// Создание или сброс администратора в той базе, на которую указывает
// текущий DATABASE_URL. Запуск:
//   npm run create-admin
//   npm run create-admin -- admin@food.local admin12345
//
// В Docker:
//   docker compose exec backend node scripts/create-admin.js

require('dotenv').config();

const bcrypt = require('bcrypt');

const { User, sequelize } = require('../models');

async function main() {
    const email = String(
        process.env.ADMIN_EMAIL || process.argv[2] || 'admin@food.local'
    )
        .trim()
        .toLowerCase();
    const password = String(
        process.env.ADMIN_PASSWORD || process.argv[3] || 'admin12345'
    );

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        throw new Error('Укажите корректный email администратора');
    }

    if (password.length < 6) {
        throw new Error('Пароль администратора должен быть не короче 6 символов');
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const existing = await User.findOne({ where: { email } });

    if (existing) {
        await existing.update({ passwordHash, role: 'admin' });
        console.log(`Администратор обновлён: ${email}`);
    } else {
        await User.create({ email, passwordHash, role: 'admin' });
        console.log(`Администратор создан: ${email}`);
    }

    console.log(`Пароль: ${password}`);
    console.log('Роль: admin');
    console.log(
        'База: ' + String(process.env.DATABASE_URL || '').replace(/:[^:@/]+@/, ':***@')
    );
}

main()
    .catch((error) => {
        console.error('Не удалось создать администратора:', error.message);
        console.error(
            'Проверьте, что таблица Users существует (npm run migrate) и DATABASE_URL указывает на нужную базу.'
        );
        process.exitCode = 1;
    })
    .finally(async () => {
        await sequelize.close();
    });
