'use strict';

const { Op } = require('sequelize');

// Фабрика CRUD-контроллеров для справочников PostgreSQL.
// Обеспечивает одинаковый контракт ответов для ресторанов и курьеров.
function createSequelizeDirectory({
    Model,
    searchable = [],
    order = [['createdAt', 'DESC']],
    prepare,
    validate,
    notFoundMessage = 'Запись не найдена'
}) {
    function buildWhere(query) {
        const where = {};
        const search = String(query.search || '').trim();

        if (search && searchable.length > 0) {
            where[Op.or] = searchable.map((field) => ({
                [field]: { [Op.iLike]: `%${search}%` }
            }));
        }

        return where;
    }

    function validateData(data) {
        const message = validate ? validate(data) : null;

        return message || null;
    }

    return {
        async getAll(req, res) {
            try {
                const rows = await Model.findAll({
                    where: buildWhere(req.query),
                    order
                });

                res.status(200).json(rows);
            } catch (error) {
                console.error(error);
                res.status(500).json({
                    error: 'Ошибка при получении списка'
                });
            }
        },

        async getById(req, res) {
            try {
                const row = await Model.findByPk(Number(req.params.id));

                if (!row) {
                    return res.status(404).json({
                        error: notFoundMessage
                    });
                }

                res.status(200).json(row);
            } catch (error) {
                console.error(error);
                res.status(500).json({
                    error: 'Ошибка при получении записи'
                });
            }
        },

        async create(req, res) {
            try {
                const data = prepare(req.body);
                const message = validateData(data);

                if (message) {
                    return res.status(400).json({ error: message });
                }

                const row = await Model.create(data);

                res.status(201).json(row);
            } catch (error) {
                console.error(error);
                res.status(400).json({
                    error: 'Не удалось создать запись'
                });
            }
        },

        async update(req, res) {
            try {
                const row = await Model.findByPk(Number(req.params.id));

                if (!row) {
                    return res.status(404).json({
                        error: notFoundMessage
                    });
                }

                const data = prepare(req.body);
                const message = validateData(data);

                if (message) {
                    return res.status(400).json({ error: message });
                }

                await row.update(data);

                res.status(200).json(row);
            } catch (error) {
                console.error(error);
                res.status(400).json({
                    error: 'Не удалось обновить запись'
                });
            }
        },

        async remove(req, res) {
            try {
                const row = await Model.findByPk(Number(req.params.id));

                if (!row) {
                    return res.status(404).json({
                        error: notFoundMessage
                    });
                }

                await row.destroy();

                res.status(200).json({
                    message: 'Запись удалена',
                    item: row
                });
            } catch (error) {
                console.error(error);
                res.status(500).json({
                    error: 'Не удалось удалить запись'
                });
            }
        }
    };
}

module.exports = {
    createSequelizeDirectory
};
