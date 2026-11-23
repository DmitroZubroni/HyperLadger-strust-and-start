import { useContext, useState } from "react";
import { AtlantContext } from "../../core/context.jsx";
import { useLoad } from "../../core/useLoad.js";
import LoadState from "../component/LoadState.jsx";
import { IconUsers, IconFactory, IconTruck, IconBox, IconPlus } from "../icons/Icon.jsx";

const KIND = {
    supplier: { label: "Поставщик", icon: IconFactory },
    distributor: { label: "Дистрибьютор", icon: IconTruck },
    client: { label: "Клиент", icon: IconBox },
};

const OrganizationsSection = () => {
    const { post, addOperatorEmployee } = useContext(AtlantContext);
    const { data: orgs, error, loading, reload } = useLoad("ListOrganizations");

    const [login, setLogin] = useState("");
    const [employeeMsg, setEmployeeMsg] = useState("");

    const [newName, setNewName] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [inviteMsg, setInviteMsg] = useState("");

    const toggleOrg = async (org) => {
        await post("BlockOrganization", [org.id, String(!org.blocked)]);
        reload();
    };

    const toggleEmployee = async (e, blocked) => {
        e.preventDefault();
        try {
            const result = await post("BlockEmployee", [login, String(blocked)]);
            setEmployeeMsg(result.message);
        } catch (err) {
            setEmployeeMsg(err.message);
        }
    };

    const invite = async (e) => {
        e.preventDefault();
        try {
            await addOperatorEmployee(newName, newPassword);
            setInviteMsg("Сотрудник " + newName + " добавлен, пароль передайте лично");
            setNewName(""); setNewPassword("");
        } catch (err) {
            setInviteMsg(err.message);
        }
    };

    return (
        <div className="stack">
            <div className="page__header">
                <div>
                    <h1 className="page__title">Организации-партнёры</h1>
                    <p className="page__subtitle">Поставщики, дистрибьюторы и клиенты, зарегистрированные в системе</p>
                </div>
            </div>

            <LoadState loading={loading} error={error} empty={orgs && orgs.length === 0} emptyText="Партнёры пока не зарегистрировались" />
            {orgs && orgs.length > 0 && (
                <div className="card-grid">
                    {orgs.map((org) => {
                        const k = KIND[org.kind] || {};
                        const Icon = k.icon || IconUsers;
                        return (
                            <div className="corner-card" key={org.id}>
                                <Icon className="corner-card__icon" />
                                <div className="cluster" style={{ justifyContent: "space-between" }}>
                                    <span className="corner-card__title">{org.name}</span>
                                    <span className={"badge " + (org.blocked ? "badge--danger" : "badge--success")}>
                                        {org.blocked ? "заблокирована" : "активна"}
                                    </span>
                                </div>
                                <span className="corner-card__text">{k.label} · регионы: {org.regions.join(", ") || "—"}</span>
                                {org.description && <span className="corner-card__text">{org.description}</span>}
                                <span className="mono muted" style={{ fontSize: "var(--fs-12)" }}>код: {org.id}</span>
                                <button className="btn btn--outline btn--sm" style={{ alignSelf: "flex-start" }}
                                        onClick={() => toggleOrg(org)}>
                                    {org.blocked ? "Разблокировать" : "Заблокировать"}
                                </button>
                            </div>
                        );
                    })}
                </div>
            )}

            <div className="form-row">
                <div className="card">
                    <div className="card__header"><h2 className="card__title">Блокировка сотрудника</h2></div>
                    <form className="form card__body" onSubmit={(e) => toggleEmployee(e, true)}>
                        <div className="field">
                            <label>Логин сотрудника</label>
                            <input value={login} onChange={(e) => setLogin(e.target.value)} required />
                        </div>
                        <div className="cluster">
                            <button className="btn btn--danger" type="submit">Заблокировать</button>
                            <button className="btn btn--outline" type="button" onClick={(e) => toggleEmployee(e, false)}>Разблокировать</button>
                        </div>
                        {employeeMsg && <span className="muted">{employeeMsg}</span>}
                    </form>
                </div>

                <div className="card">
                    <div className="card__header"><h2 className="card__title">Сотрудник Оператора</h2></div>
                    <form className="form card__body" onSubmit={invite}>
                        <div className="field">
                            <label>Логин</label>
                            <input value={newName} onChange={(e) => setNewName(e.target.value)} required />
                        </div>
                        <div className="field">
                            <label>Пароль</label>
                            <input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required />
                        </div>
                        <button className="btn btn--primary" type="submit"><IconPlus width="16" height="16" /> Добавить</button>
                        {inviteMsg && <span className="muted">{inviteMsg}</span>}
                    </form>
                </div>
            </div>
        </div>
    );
};

export default OrganizationsSection;
