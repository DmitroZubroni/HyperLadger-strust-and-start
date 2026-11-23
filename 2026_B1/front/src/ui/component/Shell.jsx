import { useContext } from "react";
import { AtlantContext } from "../../core/context.jsx";
import { IconMark, IconLogout } from "../icons/Icon.jsx";

const KIND_LABEL = { supplier: "Поставщик", distributor: "Дистрибьютор", client: "Клиент" };

const Shell = ({ nav, active, onSelect, children }) => {
    const { identity, org, isOperator, logout } = useContext(AtlantContext);

    return (
        <div className="shell">
            <aside className="sidebar">
                <div className="sidebar__brand">
                    <IconMark className="sidebar__brand-mark" width="22" height="22" />
                    Дистрибуция 2026
                </div>
                <nav className="sidebar__nav">
                    {nav.map((item) => (
                        <button key={item.key} type="button"
                                className={"nav-item" + (active === item.key ? " is-active" : "")}
                                onClick={() => onSelect(item.key)}>
                            <item.icon />
                            {item.label}
                        </button>
                    ))}
                </nav>
            </aside>
            <header className="topbar">
                <div className="topbar__crumb">
                    {isOperator ? "Оператор" : KIND_LABEL[org?.kind] || "Партнёр"} · <b>{nav.find((n) => n.key === active)?.label}</b>
                    {org && <span className="mono muted" style={{ marginLeft: "var(--sp-12)", fontSize: "var(--fs-12)" }}>код организации: {org.id}</span>}
                </div>
                <div className="topbar__user">
                    <span>{identity?.login}</span>
                    {org?.blocked && <span className="badge badge--danger">организация заблокирована</span>}
                    <button className="btn btn--outline btn--sm" onClick={logout}>
                        <IconLogout width="14" height="14" /> Выйти
                    </button>
                </div>
            </header>
            <main className="main"><div className="page">{children}</div></main>
        </div>
    );
};

export default Shell;
