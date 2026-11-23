import { useContext, useMemo, useState } from "react";
import { AtlantContext } from "../../core/context.jsx";
import { useLoad } from "../../core/useLoad.js";
import LoadState from "../component/LoadState.jsx";
import { IconBox, IconPlus, IconCheck } from "../icons/Icon.jsx";

const ProductsSection = () => {
    const { post, isOperator, org } = useContext(AtlantContext);
    const { data: products, error, loading, reload } = useLoad("ListProducts");

    const [name, setName] = useState("");
    const [image, setImage] = useState("");
    const [description, setDescription] = useState("");
    const [regions, setRegions] = useState("");
    const [minQty, setMinQty] = useState("1");
    const [maxQty, setMaxQty] = useState("100");
    const [distributorOrgIds, setDistributorOrgIds] = useState("");
    const [formMsg, setFormMsg] = useState("");

    const [search, setSearch] = useState("");
    const [regionFilter, setRegionFilter] = useState("");

    const canAdd = isOperator || org?.kind === "supplier";

    const filtered = useMemo(() => {
        if (!products) return [];
        return products.filter((p) =>
            p.name.toLowerCase().includes(search.toLowerCase()) &&
            (!regionFilter || p.regions.includes(regionFilter)));
    }, [products, search, regionFilter]);

    const allRegions = useMemo(() => {
        const set = new Set();
        (products || []).forEach((p) => p.regions.forEach((r) => set.add(r)));
        return [...set].sort();
    }, [products]);

    const addProduct = async (e) => {
        e.preventDefault();
        setFormMsg("");
        try {
            await post("AddProduct", [name, image, description, regions, minQty, maxQty, distributorOrgIds]);
            setFormMsg(isOperator ? "Товар добавлен и сразу виден в каталоге" : "Товар добавлен, ждёт подтверждения Оператора");
            setName(""); setImage(""); setDescription(""); setRegions(""); setDistributorOrgIds("");
            reload();
        } catch (err) {
            setFormMsg(err.message);
        }
    };

    const approve = async (productId) => {
        await post("ApproveProduct", [productId, ""]);
        reload();
    };

    return (
        <div className="stack">
            <div className="page__header">
                <div>
                    <h1 className="page__title">Каталог продукции</h1>
                    <p className="page__subtitle">
                        {isOperator ? "Все товары, включая ожидающие подтверждения" : "Товары Оператора и поставщиков, доступные вам"}
                    </p>
                </div>
                <div className="page__actions">
                    <input placeholder="Поиск по названию" value={search} onChange={(e) => setSearch(e.target.value)}
                           style={{ height: "var(--control-h)", padding: "0 var(--sp-12)", border: "1px solid var(--border)", borderRadius: "var(--radius)", background: "var(--surface)" }} />
                    <select value={regionFilter} onChange={(e) => setRegionFilter(e.target.value)}
                            style={{ height: "var(--control-h)", border: "1px solid var(--border)", borderRadius: "var(--radius)", background: "var(--surface)" }}>
                        <option value="">Все регионы</option>
                        {allRegions.map((r) => <option key={r} value={r}>{r}</option>)}
                    </select>
                </div>
            </div>

            {canAdd && (
                <div className="card">
                    <div className="card__header"><h2 className="card__title">Добавить товар</h2></div>
                    <form className="form card__body" onSubmit={addProduct}>
                        <div className="form-row">
                            <div className="field"><label>Название</label><input value={name} onChange={(e) => setName(e.target.value)} required /></div>
                            <div className="field"><label>Изображение (ссылка)</label><input value={image} onChange={(e) => setImage(e.target.value)} placeholder="/img/product-1.jpg" /></div>
                        </div>
                        <div className="field"><label>Описание</label><textarea value={description} onChange={(e) => setDescription(e.target.value)} required /></div>
                        <div className="form-row">
                            <div className="field"><label>Регионы продажи</label><input value={regions} onChange={(e) => setRegions(e.target.value)} required placeholder="через ; например Москва;Казань" /></div>
                            {isOperator && (
                                <>
                                    <div className="field"><label>Мин. количество заказа</label><input type="number" min="1" value={minQty} onChange={(e) => setMinQty(e.target.value)} required /></div>
                                    <div className="field"><label>Макс. количество заказа</label><input type="number" min="1" value={maxQty} onChange={(e) => setMaxQty(e.target.value)} required /></div>
                                </>
                            )}
                        </div>
                        {isOperator && (
                            <div className="field">
                                <label>Коды дистрибьюторов с доступом</label>
                                <input value={distributorOrgIds} onChange={(e) => setDistributorOrgIds(e.target.value)} placeholder="через ; можно оставить пустым" />
                                <span className="field__hint">Код организации виден дистрибьютору в шапке кабинета</span>
                            </div>
                        )}
                        <button className="btn btn--primary" type="submit" style={{ alignSelf: "flex-start" }}>
                            <IconPlus width="16" height="16" /> Добавить
                        </button>
                        {formMsg && <span className="muted">{formMsg}</span>}
                    </form>
                </div>
            )}

            <LoadState loading={loading} error={error} empty={filtered.length === 0 && !loading} emptyText="Подходящих товаров нет" />
            {filtered.length > 0 && (
                <div className="card-grid">
                    {filtered.map((p) => (
                        <div className="card" key={p.id}>
                            {p.image ? (
                                <img src={p.image} alt="" style={{ width: "100%", height: 140, objectFit: "cover", borderBottom: "1px solid var(--border)" }}
                                     onError={(e) => { e.target.style.display = "none"; }} />
                            ) : null}
                            <div className="card__body">
                                <div className="cluster" style={{ justifyContent: "space-between" }}>
                                    <IconBox width="20" height="20" className="muted" />
                                    {!p.approved && <span className="badge badge--warning">ждёт подтверждения</span>}
                                </div>
                                <span style={{ fontWeight: 700 }}>{p.name}</span>
                                <span className="muted" style={{ fontSize: "var(--fs-14)" }}>{p.description}</span>
                                <span className="muted" style={{ fontSize: "var(--fs-12)" }}>
                                    {p.ownerKind === "operator" ? "Оператор" : "Поставщик"} · регионы: {p.regions.join(", ") || "—"}
                                </span>
                                {p.ownerKind === "operator" && (
                                    <span className="muted" style={{ fontSize: "var(--fs-12)" }}>заказ: от {p.minQty} до {p.maxQty}</span>
                                )}
                                {isOperator && !p.approved && (
                                    <button className="btn btn--primary btn--sm" style={{ alignSelf: "flex-start" }} onClick={() => approve(p.id)}>
                                        <IconCheck width="14" height="14" /> Подтвердить
                                    </button>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};

export default ProductsSection;
