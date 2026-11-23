'use strict';

const childProcess = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const express = require('express');
const cors = require('cors');
const grpc = require('@grpc/grpc-js');
const fabric = require('@hyperledger/fabric-gateway');

// Сеть Fabric с организациями Operator и Partners
const SAMPLES = path.resolve(__dirname, '../../fabric-samples');
const NETWORK = SAMPLES + '/test-network-2026/organizations';

// Организации: MSP, адрес пира и порт центра сертификации (CA)
const ORGS = {
    operator: { mspId: 'OperatorMSP', peer: 'localhost:7051', caPort: 7054 },
    partners: { mspId: 'PartnersMSP', peer: 'localhost:9051', caPort: 8054 },
};

// Токен сессии -> { org, certificate, privateKey }: сертификат выдаётся при входе и живёт в памяти
const sessions = new Map();


// ===== 1. Fabric CA: регистрация и выдача сертификатов =====

// Запуск утилиты fabric-ca-client от имени администратора CA организации
function runCaClient(org, args, errorMessage) {
    const env = Object.assign({}, process.env, {
        FABRIC_CA_CLIENT_HOME: NETWORK + '/peerOrganizations/' + org + '.example.com',
    });
    const caArgs = ['--caname', 'ca-' + org, '--tls.certfiles', NETWORK + '/fabric-ca/' + org + '/ca-cert.pem'];
    try {
        childProcess.execFileSync(SAMPLES + '/bin/fabric-ca-client', args.concat(caArgs), { env: env, stdio: 'pipe' });
    } catch (error) {
        // Текст ошибки утилиты содержит пароль, поэтому наружу отдаём свой
        throw new Error(errorMessage);
    }
}

// Регистрация: учётная запись сотрудника компании-партнёра в CA организации Partners.
// Роль/вид организации в системе полностью определяется записью employee:<login>
// на леджере (RegisterEmployee), а не атрибутом CA — поэтому атрибут role не выдаётся
function registerPartnerEmployee(name, password) {
    runCaClient('partners', ['register', '--id.name', name, '--id.secret', password, '--id.type', 'client',
        '--id.affiliation', 'partners.department1'], 'Имя ' + name + ' уже занято');
}

// Регистрация: учётная запись сотрудника Оператора в CA организации Operator.
// Вызывается только администратором Оператора — проверка на уровне REST-хендлера
function registerOperatorEmployee(name, password) {
    runCaClient('operator', ['register', '--id.name', name, '--id.secret', password, '--id.type', 'client',
        '--id.affiliation', 'operator.department1'], 'Имя ' + name + ' уже занято');
}

// Вход: CA выдаёт сертификат и ключ, если пароль верный. Возвращает токен сессии
function login(org, name, password) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'enroll-'));
    try {
        const url = 'https://' + encodeURIComponent(name) + ':' + encodeURIComponent(password) + '@localhost:' + ORGS[org].caPort;
        runCaClient(org, ['enroll', '-u', url, '-M', dir], 'Неверное имя или пароль');
        const keyFile = fs.readdirSync(dir + '/keystore')[0];
        const token = crypto.randomUUID();
        sessions.set(token, {
            org: org,
            certificate: fs.readFileSync(dir + '/signcerts/cert.pem'),
            privateKey: crypto.createPrivateKey(fs.readFileSync(dir + '/keystore/' + keyFile)),
        });
        return token;
    } finally {
        fs.rmSync(dir, { recursive: true, force: true });
    }
}


// ===== 2. Смарт-контракт: вызов через Fabric Gateway =====

// Одно gRPC-соединение на организацию. После перезапуска сети сертификат пира
// другой, тогда соединение создаётся заново
const clients = {};
function grpcClient(org) {
    const tlsCert = fs.readFileSync(NETWORK + '/peerOrganizations/' + org + '.example.com/tlsca/tlsca.' + org + '.example.com-cert.pem');
    if (!clients[org] || !clients[org].tlsCert.equals(tlsCert)) {
        if (clients[org]) {
            clients[org].client.close();
        }
        clients[org] = {
            tlsCert: tlsCert,
            client: new grpc.Client(ORGS[org].peer, grpc.credentials.createSsl(tlsCert), {
                'grpc.ssl_target_name_override': 'peer0.' + org + '.example.com',
            }),
        };
    }
    return clients[org].client;
}

// Вызов функции контракта от имени пользователя сессии.
// type: 'evaluate' — чтение, блок не создаётся; 'submit' — запись в блок
async function callContract(type, token, method, args) {
    const user = sessions.get(token);
    if (!user) {
        throw new Error('Требуется вход');
    }
    const gateway = fabric.connect({
        client: grpcClient(user.org),
        identity: { mspId: ORGS[user.org].mspId, credentials: user.certificate },
        signer: fabric.signers.newPrivateKeySigner(user.privateKey),
        hash: fabric.hash.SHA256,
    });
    try {
        const contract = gateway.getNetwork('blockchain2026').getContract('distribution');
        let result;
        if (type === 'submit') {
            result = await contract.submit(method, { arguments: args });
        } else {
            result = await contract.evaluate(method, { arguments: args });
        }
        return JSON.parse(Buffer.from(result).toString());
    } catch (error) {
        // Текст ошибки контракта лежит в details
        if (error.details && error.details.length > 0) {
            throw new Error(error.details[0].message.replace(/^.*chaincode response \d+, /, ''));
        }
        throw error;
    } finally {
        gateway.close();
    }
}


// ===== 3. REST API =====

const app = express();
app.use(cors());
app.use(express.json());

// Регистрация сотрудника компании-партнёра: учётная запись в CA, вход,
// запись организации/сотрудника в контракте (RegisterEmployee)
app.post('/register', async function (req, res) {
    try {
        registerPartnerEmployee(req.body.name, req.body.password);
        const token = login('partners', req.body.name, req.body.password);
        const result = await callContract('submit', token, 'RegisterEmployee', [
            req.body.kind || '', req.body.orgId || '', req.body.orgName || '', req.body.regions || '',
            req.body.address || '', req.body.description || '', req.body.fullName, req.body.position, req.body.contact,
        ]);
        // Аккаунт в CA уже создан независимо от исхода вызова контракта,
        // поэтому отдаём результат контракта как есть, без HTTP-кода ошибки
        res.json({ token: token, ok: result.ok, message: result.message, orgId: result.orgId });
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
});

// Вход: сначала ищем пользователя в Operator, потом в Partners
app.post('/login', function (req, res) {
    for (const org of Object.keys(ORGS)) {
        try {
            res.json({ token: login(org, req.body.name, req.body.password) });
            return;
        } catch (error) {
            // В этой организации такого пользователя нет, пробуем следующую
        }
    }
    res.status(400).json({ error: 'Неверное имя или пароль' });
});

// Регистрация сотрудника Оператора в CA. Вызывающий должен быть уже вошедшим
// как сотрудник Оператора — права на регистрацию новых CA-идентичностей
// проверяет сам Fabric CA (есть они только у default Admin)
app.post('/register-operator-employee', function (req, res) {
    try {
        const session = sessions.get(req.headers.authorization);
        if (!session || session.org !== 'operator') {
            throw new Error('Требуется вход как сотрудник Оператора');
        }
        registerOperatorEmployee(req.body.name, req.body.password);
        res.json({ ok: true });
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
});

// Чтение: GET /contract/<функция>?args=a&args=b, токен в заголовке Authorization
app.get('/contract/:method', async function (req, res) {
    try {
        const args = [].concat(req.query.args || []);
        res.json(await callContract('evaluate', req.headers.authorization, req.params.method, args));
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
});

// Запись: POST /contract/<функция> с телом { args: [...] }
app.post('/contract/:method', async function (req, res) {
    try {
        const args = req.body.args || [];
        res.json(await callContract('submit', req.headers.authorization, req.params.method, args));
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
});

app.listen(8091, function () {
    console.log('API: http://localhost:8091');
});
