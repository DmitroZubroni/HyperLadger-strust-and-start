'use strict';
/**
 * Смарт-контракт «Цифровизация контрактных производств и дистрибуции».
 *
 * Как устроен:
 * 1. Кто вызвал функцию, контракт узнаёт по сертификату: организация (MSP) и логин (CN).
 *    В вопросах прав доступа параметрам запроса контракт не доверяет — решает только
 *    ctx.clientIdentity.getMSPID()/getID().
 * 2. Время берётся из транзакции: ctx.stub.getDateTimestamp(). Date.now() дал бы на разных
 *    пирах разные значения, и транзакция не прошла бы проверку.
 * 3. Сквозные идентификаторы сущностей (организация, товар, заказ, партия) делаются из
 *    ctx.stub.getTxID() — он одинаков на всех пирах для данной транзакции.
 * 4. Два вида отказа: нарушение прав доступа или некорректные входные данные — исключение
 *    (транзакция отменяется, в реестр ничего не пишется); отказ по обычным бизнес-правилам
 *    (неверный статус заказа, заблокированная организация и т.п.) — результат { ok: false },
 *    транзакция проходит.
 */
const { Contract } = require('fabric-contract-api');

const OPERATOR_MSP = 'OperatorMSP';
const PARTNERS_MSP = 'PartnersMSP';

const ORG_KINDS = ['supplier', 'distributor', 'client'];
const SELLER_KINDS = ['operator', 'supplier', 'distributor'];
const BATCH_STAGES = ['production', 'borderArrival', 'customs', 'deliveryToCustomer', 'deliveryToBuyer'];


// ===== Вспомогательные функции: из сети не вызываются =====

async function read(ctx, key) {
    const data = await ctx.stub.getState(key);
    if (data.length === 0) {
        return null;
    }
    return JSON.parse(data.toString());
}

async function write(ctx, key, value) {
    await ctx.stub.putState(key, Buffer.from(JSON.stringify(value)));
}

// Логин вызывающего: поле CN его сертификата
function callerLogin(ctx) {
    return /CN=([^/:,]+)/.exec(ctx.clientIdentity.getID())[1];
}

function isOperator(ctx) {
    return ctx.clientIdentity.getMSPID() === OPERATOR_MSP;
}

// Запись сотрудника Partners, который вызвал функцию (или null, если не зарегистрирован)
async function currentEmployee(ctx) {
    return read(ctx, 'employee:' + callerLogin(ctx));
}

// Продавец этого заказа: сам Оператор, либо сотрудник организации-продавца
async function isSeller(ctx, order) {
    if (order.sellerKind === 'operator') {
        return isOperator(ctx);
    }
    const employee = await currentEmployee(ctx);
    return !!employee && employee.orgId === order.sellerOrgId;
}

// Покупатель этого заказа: сам Оператор, либо сотрудник организации-покупателя
async function isBuyer(ctx, order) {
    if (order.buyerKind === 'operator') {
        return isOperator(ctx);
    }
    const employee = await currentEmployee(ctx);
    return !!employee && employee.orgId === order.buyerOrgId;
}


class DistributionContract extends Contract {
    constructor() {
        super('distribution');
    }

    /**
     * Начальная отметка о готовности реестра. Вызывается один раз при деплое;
     * сами справочники (организации, товары) заводятся отдельным скриптом запуска сети.
     * @returns {string} JSON { ok, message }
     */
    async InitLedger(ctx) {
        if (await read(ctx, 'init')) {
            throw new Error('Реестр уже инициализирован');
        }
        await write(ctx, 'init', { at: ctx.stub.getDateTimestamp().toISOString() });
        return JSON.stringify({ ok: true, message: 'Реестр инициализирован' });
    }

    /**
     * Регистрация сотрудника организации Partners. Логин берётся из сертификата.
     * Если orgId не указан — создаётся новая организация (вызывающий становится её первым
     * сотрудником), иначе сотрудник присоединяется к существующей организации.
     * @param {string} kind тип организации при создании новой: supplier, distributor или client
     * @param {string} orgId ID существующей организации, к которой присоединиться; пустая строка — создать новую
     * @param {string} orgName название организации (при создании новой)
     * @param {string} regions регионы работы организации (при создании новой), строкой через ;
     * @param {string} address адрес (используется только для kind=supplier, при создании новой)
     * @param {string} description описание (используется только для kind=supplier, при создании новой)
     * @param {string} fullName ФИО сотрудника
     * @param {string} position должность сотрудника
     * @param {string} contact контакт сотрудника (телефон/почта)
     * @returns {string} JSON { ok, message, orgId }
     */
    async RegisterEmployee(ctx, kind, orgId, orgName, regions, address, description, fullName, position, contact) {
        if (ctx.clientIdentity.getMSPID() !== PARTNERS_MSP) {
            throw new Error('Регистрация сотрудника доступна только для организации Partners');
        }
        const login = callerLogin(ctx);
        if (await read(ctx, 'employee:' + login)) {
            throw new Error('Сотрудник ' + login + ' уже зарегистрирован');
        }
        let finalOrgId;
        if (!orgId) {
            if (!ORG_KINDS.includes(kind)) {
                throw new Error('Недопустимый тип организации: ' + kind);
            }
            finalOrgId = ctx.stub.getTxID();
            await write(ctx, 'org:' + finalOrgId, {
                id: finalOrgId,
                kind: kind,
                name: orgName,
                regions: regions.split(';').filter(Boolean),
                address: kind === 'supplier' ? address : '',
                description: kind === 'supplier' ? description : '',
                employees: [login],
                blocked: false,
            });
        } else {
            const org = await read(ctx, 'org:' + orgId);
            if (!org) {
                throw new Error('Организация ' + orgId + ' не найдена');
            }
            if (org.kind !== kind || org.blocked) {
                return JSON.stringify({ ok: false, message: 'Отказ: организация не того типа или заблокирована' });
            }
            org.employees.push(login);
            await write(ctx, 'org:' + orgId, org);
            finalOrgId = orgId;
        }
        await write(ctx, 'employee:' + login, {
            login: login,
            orgId: finalOrgId,
            fullName: fullName,
            position: position,
            contact: contact,
            blocked: false,
        });
        return JSON.stringify({ ok: true, message: 'Сотрудник зарегистрирован', orgId: finalOrgId });
    }

    /**
     * Данные о вызывающем: логин, принадлежность к Оператору и его организация (если есть).
     * @returns {string} JSON { login, isOperator, org } — org: null либо { id, kind, name, blocked }
     */
    async GetMyIdentity(ctx) {
        const login = callerLogin(ctx);
        const employee = await read(ctx, 'employee:' + login);
        let org = null;
        if (employee) {
            const fullOrg = await read(ctx, 'org:' + employee.orgId);
            if (fullOrg) {
                org = { id: fullOrg.id, kind: fullOrg.kind, name: fullOrg.name, blocked: fullOrg.blocked };
            }
        }
        return JSON.stringify({ login: login, isOperator: isOperator(ctx), org: org });
    }

    /**
     * Список всех организаций-партнёров. Виден без ограничений.
     * @returns {string} JSON-массив организаций
     */
    async ListOrganizations(ctx) {
        const iterator = ctx.stub.getStateByRange('org:', 'org;');
        const result = [];
        for await (const item of iterator) {
            result.push(JSON.parse(item.value.toString()));
        }
        return JSON.stringify(result);
    }

    /**
     * Одна организация по ID.
     * @param {string} orgId ID организации
     * @returns {string} JSON организации
     */
    async GetOrganization(ctx, orgId) {
        const org = await read(ctx, 'org:' + orgId);
        if (!org) {
            throw new Error('Организация ' + orgId + ' не найдена');
        }
        return JSON.stringify(org);
    }

    /**
     * Блокировка/разблокировка организации. Только для Оператора.
     * @param {string} orgId ID организации
     * @param {string} blocked новое значение блокировки: 'true' или 'false'
     * @returns {string} JSON { ok, message }
     */
    async BlockOrganization(ctx, orgId, blocked) {
        if (!isOperator(ctx)) {
            throw new Error('Доступ только для Оператора');
        }
        const org = await read(ctx, 'org:' + orgId);
        if (!org) {
            throw new Error('Организация ' + orgId + ' не найдена');
        }
        org.blocked = blocked === 'true';
        await write(ctx, 'org:' + orgId, org);
        return JSON.stringify({ ok: true, message: org.blocked ? 'Организация заблокирована' : 'Организация разблокирована' });
    }

    /**
     * Блокировка/разблокировка сотрудника. Только для Оператора.
     * @param {string} login логин сотрудника
     * @param {string} blocked новое значение блокировки: 'true' или 'false'
     * @returns {string} JSON { ok, message }
     */
    async BlockEmployee(ctx, login, blocked) {
        if (!isOperator(ctx)) {
            throw new Error('Доступ только для Оператора');
        }
        const employee = await read(ctx, 'employee:' + login);
        if (!employee) {
            throw new Error('Сотрудник ' + login + ' не найден');
        }
        employee.blocked = blocked === 'true';
        await write(ctx, 'employee:' + login, employee);
        return JSON.stringify({ ok: true, message: employee.blocked ? 'Сотрудник заблокирован' : 'Сотрудник разблокирован' });
    }

    /**
     * Добавление товара. Для сотрудника организации-поставщика товар создаётся
     * неподтверждённым (ownerKind=supplier) и ждёт ApproveProduct. Для Оператора товар
     * создаётся сразу подтверждённым (ownerKind=operator).
     * @param {string} name название товара
     * @param {string} image ссылка/идентификатор изображения товара
     * @param {string} description описание товара
     * @param {string} regions регионы продажи товара, строкой через ;
     * @param {string} minQty минимальное количество в заказе (значимо только для Оператора), целое положительное число
     * @param {string} maxQty максимальное количество в заказе (значимо только для Оператора), целое число не меньше minQty
     * @param {string} distributorOrgIds ID дистрибьюторов, которым доступен товар (значимо только для Оператора), строкой через ;
     * @returns {string} JSON { ok, message, id }
     */
    async AddProduct(ctx, name, image, description, regions, minQty, maxQty, distributorOrgIds) {
        let ownerKind, ownerOrgId, approved, min, max, distIds;
        if (isOperator(ctx)) {
            ownerKind = 'operator';
            ownerOrgId = null;
            approved = true;
            min = Number(minQty);
            max = Number(maxQty);
            if (!Number.isInteger(min) || min <= 0) {
                throw new Error('Минимальное количество должно быть целым положительным числом');
            }
            if (!Number.isInteger(max) || max <= 0 || max < min) {
                throw new Error('Максимальное количество должно быть целым числом не меньше минимального');
            }
            distIds = distributorOrgIds.split(';').filter(Boolean);
            for (const distId of distIds) {
                const distOrg = await read(ctx, 'org:' + distId);
                if (!distOrg || distOrg.kind !== 'distributor') {
                    throw new Error('Организация ' + distId + ' не найдена или не является дистрибьютором');
                }
            }
        } else {
            const employee = await currentEmployee(ctx);
            const org = employee ? await read(ctx, 'org:' + employee.orgId) : null;
            if (!org || org.kind !== 'supplier') {
                throw new Error('Добавлять товары могут только Оператор или сотрудники поставщика');
            }
            ownerKind = 'supplier';
            ownerOrgId = org.id;
            approved = false;
            min = 0;
            max = 0;
            distIds = [];
        }
        const id = ctx.stub.getTxID();
        await write(ctx, 'product:' + id, {
            id: id,
            ownerKind: ownerKind,
            ownerOrgId: ownerOrgId,
            name: name,
            image: image,
            description: description,
            regions: regions.split(';').filter(Boolean),
            minQty: min,
            maxQty: max,
            distributorOrgIds: distIds,
            approved: approved,
            extraInfo: '',
            createdAt: ctx.stub.getDateTimestamp().toISOString(),
        });
        return JSON.stringify({ ok: true, message: 'Товар добавлен', id: id });
    }

    /**
     * Подтверждение товара поставщика. Только для Оператора.
     * @param {string} productId ID товара
     * @param {string} extraInfo дополнительная информация от Оператора, сохраняется в товаре
     * @returns {string} JSON { ok, message }
     */
    async ApproveProduct(ctx, productId, extraInfo) {
        if (!isOperator(ctx)) {
            throw new Error('Доступ только для Оператора');
        }
        const product = await read(ctx, 'product:' + productId);
        if (!product) {
            throw new Error('Товар ' + productId + ' не найден');
        }
        if (product.ownerKind !== 'supplier') {
            return JSON.stringify({ ok: false, message: 'Подтверждение нужно только товарам поставщиков' });
        }
        product.approved = true;
        product.extraInfo = extraInfo;
        await write(ctx, 'product:' + productId, product);
        return JSON.stringify({ ok: true, message: 'Товар подтверждён' });
    }

    /**
     * Список товаров, видимых вызывающему: Оператор видит все; сотрудник поставщика — свои
     * (включая неподтверждённые) и чужие подтверждённые; сотрудник дистрибьютора — подтверждённые
     * операторские товары, где он указан в distributorOrgIds, и все подтверждённые товары
     * поставщиков; сотрудник клиента и незарегистрированный сотрудник Partners — все подтверждённые.
     * @returns {string} JSON-массив товаров
     */
    async ListProducts(ctx) {
        const op = isOperator(ctx);
        const employee = op ? null : await currentEmployee(ctx);
        const org = employee ? await read(ctx, 'org:' + employee.orgId) : null;
        const iterator = ctx.stub.getStateByRange('product:', 'product;');
        const result = [];
        for await (const item of iterator) {
            const product = JSON.parse(item.value.toString());
            if (op) {
                result.push(product);
            } else if (org && org.kind === 'supplier') {
                if (product.ownerOrgId === org.id || product.approved) {
                    result.push(product);
                }
            } else if (org && org.kind === 'distributor') {
                const visibleOperatorProduct = product.ownerKind === 'operator' && product.distributorOrgIds.includes(org.id);
                if (product.approved && (visibleOperatorProduct || product.ownerKind === 'supplier')) {
                    result.push(product);
                }
            } else if (product.approved) {
                result.push(product);
            }
        }
        return JSON.stringify(result);
    }

    /**
     * Создание заказа. Вызывающий становится покупателем: Оператор — buyerKind=operator,
     * сотрудник организации distributor/client — buyerKind по его организации (поставщик
     * заказывать не может).
     * @param {string} sellerKind тип продавца: operator, supplier или distributor
     * @param {string} sellerOrgId ID организации-продавца (не используется, если sellerKind=operator)
     * @param {string} productId ID выбранного каталожного товара; пустая строка, если товар произвольный
     * @param {string} customProductName название произвольного товара (обязательно, если productId не указан)
     * @param {string} qty количество, целое положительное число
     * @param {string} desiredDate желаемая дата поставки
     * @param {string} techRequirements технические требования к товару
     * @param {string} deliveryTerms условия доставки (предложение покупателя)
     * @param {string} country страна поставки
     * @param {string} region регион поставки
     * @param {string} address адрес поставки
     * @param {string} paymentTerms условия оплаты (предложение покупателя)
     * @returns {string} JSON { ok, message, id }
     */
    async CreateOrder(ctx, sellerKind, sellerOrgId, productId, customProductName, qty, desiredDate,
        techRequirements, deliveryTerms, country, region, address, paymentTerms) {
        let buyerKind, buyerOrgId;
        if (isOperator(ctx)) {
            buyerKind = 'operator';
            buyerOrgId = null;
        } else {
            const employee = await currentEmployee(ctx);
            const org = employee ? await read(ctx, 'org:' + employee.orgId) : null;
            if (!org) {
                throw new Error('Вы не зарегистрированы как сотрудник организации');
            }
            if (org.kind === 'supplier') {
                throw new Error('Поставщик не может быть покупателем');
            }
            buyerKind = org.kind;
            buyerOrgId = org.id;
        }
        if (!SELLER_KINDS.includes(sellerKind)) {
            throw new Error('Недопустимый тип продавца: ' + sellerKind);
        }
        let finalSellerOrgId = null;
        if (sellerKind !== 'operator') {
            const sellerOrg = await read(ctx, 'org:' + sellerOrgId);
            if (!sellerOrg || sellerOrg.kind !== sellerKind) {
                throw new Error('Организация-продавец не найдена');
            }
            if (sellerOrg.blocked) {
                return JSON.stringify({ ok: false, message: 'Отказ: организация-продавец заблокирована' });
            }
            finalSellerOrgId = sellerOrgId;
        }
        if (buyerKind === sellerKind && buyerOrgId === finalSellerOrgId) {
            throw new Error('Нельзя заказывать у самого себя');
        }
        const qtyNum = Number(qty);
        if (!Number.isInteger(qtyNum) || qtyNum <= 0) {
            throw new Error('Количество должно быть целым положительным числом');
        }
        let finalProductId = null;
        let finalCustomProductName = null;
        if (productId) {
            const product = await read(ctx, 'product:' + productId);
            if (!product || !product.approved) {
                return JSON.stringify({ ok: false, message: 'Отказ: товар не найден или не подтверждён' });
            }
            finalProductId = productId;
        } else if (customProductName) {
            finalCustomProductName = customProductName;
        } else {
            throw new Error('Укажите товар из каталога или название произвольного товара');
        }
        const id = ctx.stub.getTxID();
        await write(ctx, 'order:' + id, {
            id: id,
            buyerKind: buyerKind,
            buyerOrgId: buyerOrgId,
            buyerLogin: callerLogin(ctx),
            sellerKind: sellerKind,
            sellerOrgId: finalSellerOrgId,
            productId: finalProductId,
            customProductName: finalCustomProductName,
            qty: qtyNum,
            desiredDate: desiredDate,
            techRequirements: techRequirements,
            deliveryTerms: deliveryTerms,
            country: country,
            region: region,
            address: address,
            paymentTerms: paymentTerms,
            price: null,
            prepay: null,
            status: 'pending',
            batches: [],
            prepaidAt: null,
            paidAt: null,
            claim: null,
            createdAt: ctx.stub.getDateTimestamp().toISOString(),
        });
        return JSON.stringify({ ok: true, message: 'Заказ создан', id: id });
    }

    /**
     * Продавец предлагает покупателю итоговые условия заказа. Только продавец заказа.
     * @param {string} orderId ID заказа
     * @param {string} price итоговая цена, целое положительное число
     * @param {string} deliveryDate итоговая дата поставки
     * @param {string} deliveryTerms итоговые условия доставки
     * @param {string} paymentTerms итоговые условия оплаты
     * @param {string} prepay нужна ли предоплата: 'true' или 'false'
     * @returns {string} JSON { ok, message }
     */
    async ProposeOrderTerms(ctx, orderId, price, deliveryDate, deliveryTerms, paymentTerms, prepay) {
        const order = await read(ctx, 'order:' + orderId);
        if (!order) {
            throw new Error('Заказ ' + orderId + ' не найден');
        }
        if (!(await isSeller(ctx, order))) {
            throw new Error('Доступ только для продавца заказа');
        }
        if (order.status !== 'pending') {
            return JSON.stringify({ ok: false, message: 'Отказ: заказ не ожидает предложения условий' });
        }
        const priceNum = Number(price);
        if (!Number.isInteger(priceNum) || priceNum <= 0) {
            throw new Error('Цена должна быть целым положительным числом');
        }
        order.price = priceNum;
        order.desiredDate = deliveryDate;
        order.deliveryTerms = deliveryTerms;
        order.paymentTerms = paymentTerms;
        order.prepay = prepay === 'true';
        order.status = 'awaiting_confirmation';
        await write(ctx, 'order:' + orderId, order);
        return JSON.stringify({ ok: true, message: 'Условия предложены покупателю' });
    }

    /**
     * Ответ покупателя на предложенные условия. Только покупатель заказа.
     * @param {string} orderId ID заказа
     * @param {string} accept принять условия: 'true' или 'false'
     * @returns {string} JSON { ok, message }
     */
    async RespondToProposal(ctx, orderId, accept) {
        const order = await read(ctx, 'order:' + orderId);
        if (!order) {
            throw new Error('Заказ ' + orderId + ' не найден');
        }
        if (!(await isBuyer(ctx, order))) {
            throw new Error('Доступ только для покупателя заказа');
        }
        if (order.status !== 'awaiting_confirmation') {
            return JSON.stringify({ ok: false, message: 'Отказ: заказ не ожидает ответа на предложение' });
        }
        const acceptFlag = accept === 'true';
        order.status = acceptFlag ? (order.prepay ? 'awaiting_prepayment' : 'in_progress') : 'cancelled';
        await write(ctx, 'order:' + orderId, order);
        return JSON.stringify({ ok: true, message: acceptFlag ? 'Предложение принято' : 'Заказ отменён' });
    }

    /**
     * Оплата предоплаты покупателем. Только покупатель заказа.
     * @param {string} orderId ID заказа
     * @returns {string} JSON { ok, message }
     */
    async PayPrepayment(ctx, orderId) {
        const order = await read(ctx, 'order:' + orderId);
        if (!order) {
            throw new Error('Заказ ' + orderId + ' не найден');
        }
        if (!(await isBuyer(ctx, order))) {
            throw new Error('Доступ только для покупателя заказа');
        }
        if (order.status !== 'awaiting_prepayment') {
            return JSON.stringify({ ok: false, message: 'Отказ: заказ не ожидает предоплаты' });
        }
        order.status = 'in_progress';
        order.prepaidAt = ctx.stub.getDateTimestamp().toISOString();
        await write(ctx, 'order:' + orderId, order);
        return JSON.stringify({ ok: true, message: 'Предоплата внесена' });
    }

    /**
     * Добавление новой партии поставки к заказу. Только продавец заказа.
     * @param {string} orderId ID заказа
     * @returns {string} JSON { ok, message, batchId }
     */
    async AddBatch(ctx, orderId) {
        const order = await read(ctx, 'order:' + orderId);
        if (!order) {
            throw new Error('Заказ ' + orderId + ' не найден');
        }
        if (!(await isSeller(ctx, order))) {
            throw new Error('Доступ только для продавца заказа');
        }
        if (order.status !== 'in_progress') {
            return JSON.stringify({ ok: false, message: 'Отказ: заказ не в статусе выполнения' });
        }
        const batchId = ctx.stub.getTxID();
        order.batches.push({ id: batchId, stages: {} });
        await write(ctx, 'order:' + orderId, order);
        return JSON.stringify({ ok: true, message: 'Партия добавлена', batchId: batchId });
    }

    /**
     * Отметка о прохождении партией очередного этапа. Только продавец заказа. Когда этап
     * deliveryToBuyer отмечен у всех партий заказа, заказ переходит в статус awaiting_payment.
     * @param {string} orderId ID заказа
     * @param {string} batchId ID партии
     * @param {string} stage этап: production, borderArrival, customs, deliveryToCustomer или deliveryToBuyer
     * @returns {string} JSON { ok, message }
     */
    async SetBatchStage(ctx, orderId, batchId, stage) {
        const order = await read(ctx, 'order:' + orderId);
        if (!order) {
            throw new Error('Заказ ' + orderId + ' не найден');
        }
        if (!(await isSeller(ctx, order))) {
            throw new Error('Доступ только для продавца заказа');
        }
        if (!BATCH_STAGES.includes(stage)) {
            throw new Error('Недопустимый этап партии: ' + stage);
        }
        const batch = order.batches.find((item) => item.id === batchId);
        if (!batch) {
            throw new Error('Партия ' + batchId + ' не найдена');
        }
        batch.stages[stage] = ctx.stub.getDateTimestamp().toISOString();
        if (stage === 'deliveryToBuyer' && order.batches.every((item) => item.stages.deliveryToBuyer)) {
            order.status = 'awaiting_payment';
        }
        await write(ctx, 'order:' + orderId, order);
        return JSON.stringify({ ok: true, message: 'Этап партии отмечен' });
    }

    /**
     * Приёмка доставленного заказа покупателем. Только покупатель заказа.
     * @param {string} orderId ID заказа
     * @param {string} ok результат приёмки: 'true' (принято) или 'false' (открыть рекламацию)
     * @param {string} comment комментарий покупателя (используется, если приёмка не пройдена)
     * @returns {string} JSON { ok, message }
     */
    async InspectDelivery(ctx, orderId, ok, comment) {
        const order = await read(ctx, 'order:' + orderId);
        if (!order) {
            throw new Error('Заказ ' + orderId + ' не найден');
        }
        if (!(await isBuyer(ctx, order))) {
            throw new Error('Доступ только для покупателя заказа');
        }
        if (order.status !== 'awaiting_payment') {
            return JSON.stringify({ ok: false, message: 'Отказ: заказ не ожидает приёмки' });
        }
        const okFlag = ok === 'true';
        if (okFlag) {
            order.status = 'completed';
            order.paidAt = ctx.stub.getDateTimestamp().toISOString();
        } else {
            order.claim = {
                openedAt: ctx.stub.getDateTimestamp().toISOString(),
                comment: comment,
                closedAt: null,
                resultComment: null,
            };
        }
        await write(ctx, 'order:' + orderId, order);
        return JSON.stringify({ ok: true, message: okFlag ? 'Заказ завершён' : 'Открыта рекламация' });
    }

    /**
     * Закрытие открытой рекламации по заказу. Только продавец заказа или Оператор.
     * @param {string} orderId ID заказа
     * @param {string} resultComment итоговый комментарий по рекламации
     * @returns {string} JSON { ok, message }
     */
    async CloseClaim(ctx, orderId, resultComment) {
        const order = await read(ctx, 'order:' + orderId);
        if (!order) {
            throw new Error('Заказ ' + orderId + ' не найден');
        }
        if (!isOperator(ctx) && !(await isSeller(ctx, order))) {
            throw new Error('Доступ только для продавца заказа или Оператора');
        }
        if (!order.claim || order.claim.closedAt) {
            throw new Error('У заказа нет открытой рекламации');
        }
        order.claim.closedAt = ctx.stub.getDateTimestamp().toISOString();
        order.claim.resultComment = resultComment;
        await write(ctx, 'order:' + orderId, order);
        return JSON.stringify({ ok: true, message: 'Рекламация закрыта' });
    }

    /**
     * Список заказов, видимых вызывающему: Оператор видит все; сотрудник видит заказы своей
     * организации — как покупатель или как продавец. Свежие заказы — первыми.
     * @returns {string} JSON-массив заказов
     */
    async ListOrders(ctx) {
        const op = isOperator(ctx);
        const employee = op ? null : await currentEmployee(ctx);
        const iterator = ctx.stub.getStateByRange('order:', 'order;');
        const result = [];
        for await (const item of iterator) {
            const order = JSON.parse(item.value.toString());
            if (op || (employee && (order.buyerOrgId === employee.orgId || order.sellerOrgId === employee.orgId))) {
                result.push(order);
            }
        }
        result.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
        return JSON.stringify(result);
    }

    /**
     * Один заказ по ID. Доступен Оператору и сотрудникам организации-покупателя/продавца заказа.
     * @param {string} orderId ID заказа
     * @returns {string} JSON заказа
     */
    async GetOrder(ctx, orderId) {
        const order = await read(ctx, 'order:' + orderId);
        if (!order) {
            throw new Error('Заказ ' + orderId + ' не найден');
        }
        if (isOperator(ctx)) {
            return JSON.stringify(order);
        }
        const employee = await currentEmployee(ctx);
        if (!employee || (order.buyerOrgId !== employee.orgId && order.sellerOrgId !== employee.orgId)) {
            throw new Error('Нет доступа к этому заказу');
        }
        return JSON.stringify(order);
    }
}

// Fabric загружает контракты из этого массива
module.exports.contracts = [DistributionContract];
