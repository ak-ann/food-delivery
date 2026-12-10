'use strict';

const mongoose = require('mongoose');

function escapeRegex(value) {
    return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Фабрика CRUD-контроллеров для справочников MongoDB.
function createMongoDirectory({
    Model,
    searchFields = [],
    prepare,
    validate,
    sort = { createdAt: -1 },
    notFoundMessage = 'Запись не найдена'
}) {
    function buildFilter(query) {
        const filter = {};
        const search = String(query.search || '').trim();

        if (search && searchFields.length > 0) {
            const regex = new RegExp(escapeRegex(search), 'i');

            filter.$or = searchFields.map((field) => ({
                [field]: regex
            }));
        }

        return filter;
    }

    return {
        async getAll(req, res) {
            try {
                const rows = await Model.find(buildFilter(req.query)).sort(
                    sort
                );

                res.status(200).json(rows);
            } catch (error) {
                res.status(500).json({
                    message: 'Ошибка при получении списка',
                    error: error.message
                });
            }
        },

        async getById(req, res) {
            try {
                if (!mongoose.isValidObjectId(req.params.id)) {
                    return res.status(400).json({
                        message: 'Некорректный ID'
                    });
                }

                const row = await Model.findById(req.params.id);

                if (!row) {
                    return res.status(404).json({
                        message: notFoundMessage
                    });
                }

                res.status(200).json(row);
            } catch (error) {
                res.status(500).json({
                    message: 'Ошибка при получении записи',
                    error: error.message
                });
            }
        },

        async create(req, res) {
            try {
                const data = prepare(req.body);
                const message = validate(data);

                if (message) {
                    return res.status(400).json({ message });
                }

                const row = await Model.create(data);

                res.status(201).json({
                    message: 'Запись создана',
                    item: row
                });
            } catch (error) {
                res.status(400).json({
                    message: 'Не удалось создать запись',
                    error: error.message
                });
            }
        },

        async update(req, res) {
            try {
                if (!mongoose.isValidObjectId(req.params.id)) {
                    return res.status(400).json({
                        message: 'Некорректный ID'
                    });
                }

                const data = prepare(req.body);
                const message = validate(data);

                if (message) {
                    return res.status(400).json({ message });
                }

                const row = await Model.findByIdAndUpdate(
                    req.params.id,
                    data,
                    {
                        new: true,
                        runValidators: true
                    }
                );

                if (!row) {
                    return res.status(404).json({
                        message: notFoundMessage
                    });
                }

                res.status(200).json({
                    message: 'Запись обновлена',
                    item: row
                });
            } catch (error) {
                res.status(400).json({
                    message: 'Не удалось обновить запись',
                    error: error.message
                });
            }
        },

        async remove(req, res) {
            try {
                if (!mongoose.isValidObjectId(req.params.id)) {
                    return res.status(400).json({
                        message: 'Некорректный ID'
                    });
                }

                const row = await Model.findByIdAndDelete(
                    req.params.id
                );

                if (!row) {
                    return res.status(404).json({
                        message: notFoundMessage
                    });
                }

                res.status(200).json({
                    message: 'Запись удалена',
                    item: row
                });
            } catch (error) {
                res.status(500).json({
                    message: 'Не удалось удалить запись',
                    error: error.message
                });
            }
        }
    };
}

module.exports = {
    createMongoDirectory
};
