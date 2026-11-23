import { useContext, useState } from "react";
import { AtlantContext } from "../../core/context.jsx";
import { IconMark } from "../icons/Icon.jsx";

const KINDS = [
    { value: "supplier", label: "Поставщик" },
    { value: "distributor", label: "Дистрибьютор" },
    { value: "client", label: "Клиент" },
];

// Показывается сотруднику Partners, у которого уже есть вход (логин создан в CA заранее —
// например, вами или при настройке стенда), но он ещё не состоит ни в одной организации
const CompleteRegistration = () => {
    const { post, refreshIdentity, logout, identity } = useContext(AtlantContext);

    const [kind, setKind] = useState("client");
    const [orgId, setOrgId] = useState("");
    const [orgName, setOrgName] = useState("");
    const [regions, setRegions] = useState("");
    const [address, setAddress] = useState("");
    const [description, setDescription] = useState("");
    const [fullName, setFullName] = useState("");
    const [position, setPosition] = useState("");
    const [contact, setContact] = useState("");
    const [msg, setMsg] = useState("");
    const [busy, setBusy] = useState(false);

    const joiningExisting = orgId.trim() !== "";

    const submit = async (e) => {
        e.preventDefault();
        setMsg("");
        setBusy(true);
        try {
            const result = await post("RegisterEmployee",
                [kind, orgId, orgName, regions, address, description, fullName, position, contact]);
            if (result.ok === false) {
                setMsg(result.message);
            } else {
                await refreshIdentity();
            }
        } catch (err) {
            setMsg(err.message);
        }
        setBusy(false);
    };

    return (
        <div className="auth">
            <div className="card" style={{ maxWidth: 560, width: "100%" }}>
                <div className="card__header">
                    <h2 className="card__title"><IconMark width="18" height="18" style={{ verticalAlign: "-3px", marginRight: 8 }} />Завершите регистрацию</h2>
                </div>
                <form className="form card__body" onSubmit={submit}>
                    <p className="muted">
                        Логин «{identity?.login}» создан, но пока не привязан ни к одной организации.
                        Укажите тип и данные вашей организации — или код организации коллеги, чтобы присоединиться к ней.
                    </p>
                    <div className="form-row">
                        <div className="field">
                            <label>Тип организации</label>
                            <select value={kind} onChange={(e) => setKind(e.target.value)}>
                                {KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
                            </select>
                        </div>
                        <div className="field">
                            <label>Код существующей организации</label>
                            <input value={orgId} onChange={(e) => setOrgId(e.target.value)} placeholder="пусто — создать новую" />
                        </div>
                    </div>
                    <div className="form-row">
                        <div className="field"><label>ФИО</label><input value={fullName} onChange={(e) => setFullName(e.target.value)} required /></div>
                        <div className="field"><label>Должность</label><input value={position} onChange={(e) => setPosition(e.target.value)} required /></div>
                        <div className="field"><label>Контакт</label><input value={contact} onChange={(e) => setContact(e.target.value)} required /></div>
                    </div>
                    {!joiningExisting && (
                        <div className="stack--sm" style={{ borderTop: "1px solid var(--border)", paddingTop: "var(--sp-16)" }}>
                            <div className="form-row">
                                <div className="field"><label>Название организации</label><input value={orgName} onChange={(e) => setOrgName(e.target.value)} required /></div>
                                <div className="field"><label>Регионы работы</label><input value={regions} onChange={(e) => setRegions(e.target.value)} required placeholder="через ; например Москва;Казань" /></div>
                            </div>
                            {kind === "supplier" && (
                                <div className="form-row">
                                    <div className="field"><label>Адрес производства</label><input value={address} onChange={(e) => setAddress(e.target.value)} required /></div>
                                    <div className="field"><label>Описание производителя</label><input value={description} onChange={(e) => setDescription(e.target.value)} required /></div>
                                </div>
                            )}
                        </div>
                    )}
                    <div className="cluster" style={{ justifyContent: "space-between" }}>
                        <button className="btn btn--primary" type="submit" disabled={busy}>Сохранить</button>
                        <button className="btn btn--outline btn--sm" type="button" onClick={logout}>Выйти</button>
                    </div>
                    {msg && <span style={{ color: "var(--danger)" }}>{msg}</span>}
                </form>
            </div>
        </div>
    );
};

export default CompleteRegistration;
