import { createContext, useState } from "react";

const AtlantContext = createContext({});

// Адрес API: тот же компьютер, с которого открыт сайт
const API = "http://" + window.location.hostname + ":8091";

async function request(token, method, path, body) {
    let res;
    try {
        res = await fetch(API + path, {
            method: method,
            headers: { "Content-Type": "application/json", Authorization: token || "" },
            body: body !== undefined ? JSON.stringify(body) : undefined,
        });
    } catch {
        throw new Error("Нет связи с API");
    }
    const result = await res.json();
    if (!res.ok) {
        throw new Error(result.error);
    }
    return result;
}

function AppProvider({ children }) {
    const [user, setUser] = useState("");
    const [token, setToken] = useState("");
    // Личность из контракта (GetMyIdentity): isOperator, org {id, kind, name, blocked} | null
    const [identity, setIdentity] = useState(null);
    const [error, setError] = useState("");

    const enter = async (name, newToken) => {
        setIdentity(await request(newToken, "GET", "/contract/GetMyIdentity"));
        setToken(newToken);
        setUser(name);
    };

    const login = async (name, password) => {
        setError("");
        try {
            const result = await request("", "POST", "/login", { name, password });
            await enter(name, result.token);
        } catch (e) {
            setError(e.message);
        }
    };

    // Регистрация сотрудника Поставщика/Дистрибьютора/Клиента: создаёт организацию
    // (orgId пуст) или присоединяется к существующей (orgId указан)
    const register = async (fields) => {
        setError("");
        try {
            const result = await request("", "POST", "/register", fields);
            if (result.ok === false) {
                setError(result.message);
                return;
            }
            await enter(fields.name, result.token);
        } catch (e) {
            setError(e.message);
        }
    };

    const logout = () => {
        setUser("");
        setToken("");
        setIdentity(null);
    };

    // Чтение из контракта: GET /contract/<метод>?args=...
    const get = async (method, args = []) => {
        const query = new URLSearchParams(args.map((arg) => ["args", arg]));
        return request(token, "GET", `/contract/${method}?${query}`);
    };

    // Запись в контракт: POST /contract/<метод> — транзакция попадает в блок
    const post = async (method, args = []) => {
        return request(token, "POST", `/contract/${method}`, { args });
    };

    // Повторный запрос GetMyIdentity: нужен после RegisterEmployee для уже вошедшего
    // сотрудника (предзаведённый в CA логин, который ещё не состоит ни в одной организации)
    const refreshIdentity = async () => {
        setIdentity(await request(token, "GET", "/contract/GetMyIdentity"));
    };

    // Приглашение нового сотрудника Оператора: только CA-аккаунт, без записи в контракте —
    // у всех сотрудников Оператора одинаковые права в этой реализации
    const addOperatorEmployee = async (name, password) => {
        return request(token, "POST", "/register-operator-employee", { name, password });
    };

    const clearError = () => setError("");

    const values = {
        user,
        token,
        isAuthorized: user !== "",
        identity,
        isOperator: !!identity?.isOperator,
        org: identity?.org || null,
        error,
        clearError,
        login,
        register,
        addOperatorEmployee,
        refreshIdentity,
        logout,
        get,
        post,
    };

    return <AtlantContext.Provider value={values}>{children}</AtlantContext.Provider>;
}

export { AppProvider, AtlantContext };
