import { useContext, useState } from "react";
import { AtlantContext } from "../../core/context.jsx";
import { IconMark } from "../icons/Icon.jsx";

const KINDS = [
    { value: "supplier", label: "Поставщик" },
    { value: "distributor", label: "Дистрибьютор" },
    { value: "client", label: "Клиент" },
];

const Auth = () => {
    const { login, register, error, clearError } = useContext(AtlantContext);

    const [name, setName] = useState("");
    const [password, setPassword] = useState("");

    const [rName, setRName] = useState("");
    const [rPassword, setRPassword] = useState("");
    const [fullName, setFullName] = useState("");
    const [position, setPosition] = useState("");
    const [contact, setContact] = useState("");
    const [kind, setKind] = useState("client");
    const [orgId, setOrgId] = useState("");
    const [orgName, setOrgName] = useState("");
    const [regions, setRegions] = useState("");
    const [address, setAddress] = useState("");
    const [description, setDescription] = useState("");
    const [busy, setBusy] = useState(false);

    const handleLogin = async (e) => {
        e.preventDefault();
        clearError();
        setBusy(true);
        await login(name, password);
        setBusy(false);
    };

    const handleRegister = async (e) => {
        e.preventDefault();
        clearError();
        setBusy(true);
        await register({
            name: rName, password: rPassword, kind, orgId,
            orgName, regions, address, description,
            fullName, position, contact,
        });
        setBusy(false);
    };

    const joiningExisting = orgId.trim() !== "";

    return (
        <div className="auth">
            <div className="auth__grid">
                <div>
                    <div className="auth__brand">
                        <IconMark width="28" height="28" />
                        Дистрибуция 2026
                    </div>
                    <p className="muted" style={{ marginBottom: "var(--sp-24)" }}>
                        Цифровизация контрактных производств и дистрибуции на распределённом реестре.
                        Войдите под выданным логином или зарегистрируйте организацию-партнёра.
                    </p>
                    <div className="card">
                        <div className="card__header"><h2 className="card__title">Вход</h2></div>
                        <form className="form card__body" onSubmit={handleLogin}>
                            <div className="field">
                                <label>Логин</label>
                                <input value={name} onChange={(e) => setName(e.target.value)} required
                                       placeholder="например, client1" />
                            </div>
                            <div className="field">
                                <label>Пароль</label>
                                <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
                            </div>
                            <button className="btn btn--primary" type="submit" disabled={busy}>Войти</button>
                        </form>
                    </div>
                </div>

                <div className="card">
                    <div className="card__header"><h2 className="card__title">Регистрация партнёра</h2></div>
                    <form className="form card__body" onSubmit={handleRegister}>
                        <div className="form-row">
                            <div className="field">
                                <label>Логин (латиницей)</label>
                                <input value={rName} onChange={(e) => setRName(e.target.value)} required />
                            </div>
                            <div className="field">
                                <label>Пароль</label>
                                <input type="password" value={rPassword} onChange={(e) => setRPassword(e.target.value)} required />
                            </div>
                        </div>
                        <div className="form-row">
                            <div className="field">
                                <label>ФИО</label>
                                <input value={fullName} onChange={(e) => setFullName(e.target.value)} required />
                            </div>
                            <div className="field">
                                <label>Должность</label>
                                <input value={position} onChange={(e) => setPosition(e.target.value)} required />
                            </div>
                            <div className="field">
                                <label>Контакт</label>
                                <input value={contact} onChange={(e) => setContact(e.target.value)} required placeholder="телефон или почта" />
                            </div>
                        </div>
                        <div className="form-row">
                            <div className="field">
                                <label>Тип организации</label>
                                <select value={kind} onChange={(e) => setKind(e.target.value)}>
                                    {KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
                                </select>
                            </div>
                            <div className="field">
                                <label>Код существующей организации</label>
                                <input value={orgId} onChange={(e) => setOrgId(e.target.value)}
                                       placeholder="пусто — создать новую" />
                                <span className="field__hint">Код организации показан в кабинете вашего коллеги — скопируйте оттуда, чтобы присоединиться к ней</span>
                            </div>
                        </div>
                        {!joiningExisting && (
                            <div className="stack--sm" style={{ borderTop: "1px solid var(--border)", paddingTop: "var(--sp-16)" }}>
                                <span className="muted" style={{ fontSize: "var(--fs-14)", fontWeight: 600 }}>Новая организация</span>
                                <div className="form-row">
                                    <div className="field">
                                        <label>Название организации</label>
                                        <input value={orgName} onChange={(e) => setOrgName(e.target.value)} required />
                                    </div>
                                    <div className="field">
                                        <label>Регионы работы</label>
                                        <input value={regions} onChange={(e) => setRegions(e.target.value)} required
                                               placeholder="через ; например Москва;Казань" />
                                    </div>
                                </div>
                                {kind === "supplier" && (
                                    <div className="form-row">
                                        <div className="field">
                                            <label>Адрес производства</label>
                                            <input value={address} onChange={(e) => setAddress(e.target.value)} required />
                                        </div>
                                        <div className="field">
                                            <label>Описание производителя</label>
                                            <input value={description} onChange={(e) => setDescription(e.target.value)} required />
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}
                        <button className="btn btn--primary" type="submit" disabled={busy}>Зарегистрироваться</button>
                    </form>
                </div>
            </div>

            {error && (
                <div className="card" style={{ position: "fixed", bottom: "var(--sp-24)", right: "var(--sp-24)", maxWidth: 360, borderColor: "var(--danger)" }}>
                    <div className="card__body">
                        <div className="cluster" style={{ justifyContent: "space-between" }}>
                            <span style={{ color: "var(--danger)" }}>{error}</span>
                            <button className="btn btn--outline btn--sm" onClick={clearError}>Закрыть</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Auth;
