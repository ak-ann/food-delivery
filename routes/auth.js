const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

const { User } = require('../models');
const authMiddleware = require('../middleware/auth');

const router = express.Router();


router.post('/register', async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                error: 'Email и пароль обязательны'
            });
        }

        const normalizedEmail = String(email).trim().toLowerCase();

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
            return res.status(400).json({
                error: 'Укажите корректный email'
            });
        }

        if (String(password).length < 6) {
            return res.status(400).json({
                error: 'Пароль должен содержать минимум 6 символов'
            });
        }

        const existingUser = await User.findOne({
            where: { email: normalizedEmail }
        });

        if (existingUser) {
            return res.status(409).json({
                error: 'Пользователь с таким email уже существует'
            });
        }

        const passwordHash = await bcrypt.hash(password, 10);

        // Первый зарегистрированный пользователь становится администратором,
        // чтобы панель заказов была доступна сразу после развёртывания
        const usersCount = await User.count();

        const user = await User.create({
            email: normalizedEmail,
            passwordHash,
            role: usersCount === 0 ? 'admin' : 'user'
        });

        res.status(201).json({
            message: 'Пользователь зарегистрирован',
            user: {
                id: user.id,
                email: user.email,
                role: user.role
            }
        });

    } catch (error) {
        res.status(500).json({
            error: error.message
        });
    }
});


router.post('/login', async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                error: 'Email и пароль обязательны'
            });
        }

        const user = await User.findOne({
            where: { email: String(email).trim().toLowerCase() }
        });

        if (!user) {
            return res.status(401).json({
                error: 'Неверный email или пароль'
            });
        }

        const passwordValid = await bcrypt.compare(
            password,
            user.passwordHash
        );

        if (!passwordValid) {
            return res.status(401).json({
                error: 'Неверный email или пароль'
            });
        }

        const token = jwt.sign(
            {
                id: user.id,
                email: user.email,
                role: user.role
            },
            process.env.JWT_SECRET,
            {
                expiresIn: process.env.JWT_EXPIRES_IN || '8h'
            }
        );

        res.json({
            message: 'Вход выполнен успешно',
            token,
            user: {
                id: user.id,
                email: user.email,
                role: user.role
            }
        });

    } catch (error) {
        res.status(500).json({
            error: error.message
        });
    }
});


router.get('/profile', authMiddleware, async (req, res) => {
    try {
        const user = await User.findByPk(req.user.id, {
            attributes: ['id', 'email', 'role']
        });

        if (!user) {
            return res.status(404).json({
                error: 'Пользователь не найден'
            });
        }

        res.json(user);

    } catch (error) {
        res.status(500).json({
            error: error.message
        });
    }
});


module.exports = router;