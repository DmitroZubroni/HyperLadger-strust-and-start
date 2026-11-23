import { useContext, useState } from "react";
import { AtlantContext } from "../../core/context.jsx";
import { useLoad } from "../../core/useLoad.js";
import LoadState from "../component/LoadState.jsx";
import { StatusBadge } from "../component/StatusBadge.jsx";
import { IconPlus, IconTruck, IconCheck, IconX, IconWarn } from "../icons/Icon.jsx";

const BATCH_STAGE_LABEL = {
    production: "Произведена",
    borderArrival: "На границе",
    customs: "Таможня пройдена",
    deliveryToCustomer: "Доставлена заказчику",
    deliveryToBuyer: "Передана покупателю",
};
const STAGES = Object.keys(BATCH_STAGE_LABEL);

const NewOrderForm = ({ orgs, products, onCreate }) => {
    const [sellerKind, setSellerKind] = useState("operator");
    const [sellerOrgId, setSellerOrgId] = useState("");
    const [productId, setProductId] = useState("");
    const [customProductName, setCustomProductName] = useState("");
    const [qty, setQty] = useState("1");
    const [desiredDate, setDesiredDate] = useState("");
    const [techRequirements, setTechRequirements] = useState("");
    const [deliveryTerms, setDeliveryTerms] = useState("");
    const [country, setCountry] = useState("");
    const [region, setRegion] = useState("");
    const [address, setAddress] = useState("");
    const [paymentTerms, setPaymentTerms] = useState("");
    const [msg, setMsg] = useState("");

    const sellerOrgs = (orgs || []).filter((o) => o.kind === sellerKind && !o.blocked);
    const catalogOptions = (products || []).filter((p) => p.approved &&
        (sellerKind === "operator" ? p.ownerKind === "operator" : p.ownerOrgId === sellerOrgId));

    const submit = async (e) => {
        e.preventDefault();
        setMsg("");
        try {
            const result = await onCreate([
                sellerKind, sellerKind === "operator" ? "" : sellerOrgId,
                productId, productId ? "" : customProductName,
                qty, desiredDate, techRequirements, deliveryTerms, country, region, address, paymentTerms,
            ]);
            setMsg(result.message);
        } catch (err) {
            setMsg(err.message);
        }
    };

    return (
        <div className="card">
            <div className="card__header"><h2 className="card__title">Новый заказ</h2></div>
            <form className="form card__body" onSubmit={submit}>
                <div className="form-row">
                    <div className="field">
                        <label>Продавец</label>
                        <select value={sellerKind} onChange={(e) => { setSellerKind(e.target.value); setSellerOrgId(""); setProductId(""); }}>
                            <option value="operator">Оператор</option>
                            <option value="supplier">Поставщик</option>
                            <option value="distributor">Дистрибьютор</option>
                        </select>
                    </div>
                    {sellerKind !== "operator" && (
                        <div className="field">
                            <label>Организация</label>
                            <select value={sellerOrgId} onChange={(e) => { setSellerOrgId(e.target.value); setProductId(""); }} required>
                                <option value="" disabled>Выберите</option>
                                {sellerOrgs.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
                            </select>
                        </div>
                    )}
                    <div className="field">
                        <label>Товар из каталога</label>
                        <select value={productId} onChange={(e) => setProductId(e.target.value)}>
                            <option value="">— произвольный товар —</option>
                            {catalogOptions.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                        </select>
                    </div>
                </div>
                {!productId && (
                    <div className="field"><label>Название произвольного товара</label>
                        <input value={customProductName} onChange={(e) => setCustomProductName(e.target.value)} required /></div>
                )}
                <div className="form-row">
                    <div className="field"><label>Количество</label><input type="number" min="1" value={qty} onChange={(e) => setQty(e.target.value)} required /></div>
                    <div className="field"><label>Желаемая дата поставки</label><input type="date" value={desiredDate} onChange={(e) => setDesiredDate(e.target.value)} required /></div>
                </div>
                <div className="field"><label>Технические требования</label><textarea value={techRequirements} onChange={(e) => setTechRequirements(e.target.value)} /></div>
                <div className="form-row">
                    <div className="field"><label>Условия доставки</label><input value={deliveryTerms} onChange={(e) => setDeliveryTerms(e.target.value)} required /></div>
                    <div className="field"><label>Условия оплаты</label><input value={paymentTerms} onChange={(e) => setPaymentTerms(e.target.value)} required /></div>
                </div>
                <div className="form-row">
                    <div className="field"><label>Страна</label><input value={country} onChange={(e) => setCountry(e.target.value)} required /></div>
                    <div className="field"><label>Регион</label><input value={region} onChange={(e) => setRegion(e.target.value)} required /></div>
                    <div className="field"><label>Адрес</label><input value={address} onChange={(e) => setAddress(e.target.value)} required /></div>
                </div>
                <button className="btn btn--primary" type="submit" style={{ alignSelf: "flex-start" }}>
                    <IconPlus width="16" height="16" /> Создать заказ
                </button>
                {msg && <span className="muted">{msg}</span>}
            </form>
        </div>
    );
};

const ProposeForm = ({ onPropose }) => {
    const [price, setPrice] = useState("");
    const [deliveryDate, setDeliveryDate] = useState("");
    const [deliveryTerms, setDeliveryTerms] = useState("");
    const [paymentTerms, setPaymentTerms] = useState("");
    const [prepay, setPrepay] = useState(false);
    return (
        <form className="form-row" style={{ alignItems: "flex-end" }}
              onSubmit={(e) => { e.preventDefault(); onPropose([price, deliveryDate, deliveryTerms, paymentTerms, String(prepay)]); }}>
            <div className="field"><label>Цена</label><input type="number" min="1" value={price} onChange={(e) => setPrice(e.target.value)} required /></div>
            <div className="field"><label>Дата поставки</label><input type="date" value={deliveryDate} onChange={(e) => setDeliveryDate(e.target.value)} required /></div>
            <div className="field"><label>Условия доставки</label><input value={deliveryTerms} onChange={(e) => setDeliveryTerms(e.target.value)} required /></div>
            <div className="field"><label>Условия оплаты</label><input value={paymentTerms} onChange={(e) => setPaymentTerms(e.target.value)} required /></div>
            <label className="cluster" style={{ height: "var(--control-h)" }}>
                <input type="checkbox" checked={prepay} onChange={(e) => setPrepay(e.target.checked)} /> предоплата
            </label>
            <button className="btn btn--primary btn--sm" type="submit">Предложить</button>
        </form>
    );
};

const OrderRow = ({ order, isBuyer, isSeller, isOperator, onAction, onPropose }) => {
    const [claimComment, setClaimComment] = useState("");
    const [resultComment, setResultComment] = useState("");

    return (
        <div className="card">
            <div className="card__body">
                <div className="cluster" style={{ justifyContent: "space-between" }}>
                    <span style={{ fontWeight: 700 }}>{order.productId ? "Товар из каталога" : order.customProductName}, {order.qty} шт.</span>
                    <StatusBadge status={order.status} />
                </div>
                <span className="muted" style={{ fontSize: "var(--fs-14)" }}>
                    {order.buyerLogin} → {order.sellerKind === "operator" ? "Оператор" : order.sellerOrgId} · поставка в {order.region}, {order.country}
                    {order.price ? ` · цена ${order.price}` : ""}
                </span>

                {isSeller && order.status === "pending" && <ProposeForm onPropose={(args) => onPropose(order.id, args)} />}

                {isBuyer && order.status === "awaiting_confirmation" && (
                    <div className="cluster">
                        <span className="muted">Предложено: {order.price}, доставка {order.desiredDate}, {order.deliveryTerms}, оплата {order.paymentTerms}{order.prepay ? " (с предоплатой)" : ""}</span>
                        <button className="btn btn--primary btn--sm" onClick={() => onAction("RespondToProposal", [order.id, "true"])}><IconCheck width="14" height="14" /> Принять</button>
                        <button className="btn btn--danger btn--sm" onClick={() => onAction("RespondToProposal", [order.id, "false"])}><IconX width="14" height="14" /> Отклонить</button>
                    </div>
                )}

                {isBuyer && order.status === "awaiting_prepayment" && (
                    <button className="btn btn--primary btn--sm" style={{ alignSelf: "flex-start" }}
                            onClick={() => onAction("PayPrepayment", [order.id])}>Оплатить предоплату</button>
                )}

                {isSeller && order.status === "in_progress" && (
                    <div className="stack--sm">
                        {order.batches.map((batch) => (
                            <div className="cluster" key={batch.id}>
                                <IconTruck width="16" height="16" className="muted" />
                                <span className="mono muted" style={{ fontSize: "var(--fs-12)" }}>{batch.id.slice(0, 8)}</span>
                                {STAGES.map((stage) => (
                                    <button key={stage} className={"btn btn--sm " + (batch.stages[stage] ? "btn--outline" : "btn--primary")}
                                            disabled={!!batch.stages[stage]}
                                            onClick={() => onAction("SetBatchStage", [order.id, batch.id, stage])}>
                                        {BATCH_STAGE_LABEL[stage]}
                                    </button>
                                ))}
                            </div>
                        ))}
                        <button className="btn btn--outline btn--sm" style={{ alignSelf: "flex-start" }}
                                onClick={() => onAction("AddBatch", [order.id])}>
                            <IconPlus width="14" height="14" /> Новая партия
                        </button>
                    </div>
                )}

                {isBuyer && order.status === "awaiting_payment" && !order.claim && (
                    <div className="cluster">
                        <button className="btn btn--primary btn--sm" onClick={() => onAction("InspectDelivery", [order.id, "true", ""])}>
                            <IconCheck width="14" height="14" /> Приёмка пройдена
                        </button>
                        <input placeholder="комментарий к рекламации" value={claimComment} onChange={(e) => setClaimComment(e.target.value)} />
                        <button className="btn btn--danger btn--sm" onClick={() => onAction("InspectDelivery", [order.id, "false", claimComment])}>
                            <IconWarn width="14" height="14" /> Открыть рекламацию
                        </button>
                    </div>
                )}

                {order.claim && (
                    <div className="corner-card">
                        <IconWarn className="corner-card__icon" />
                        <span className="corner-card__title">Рекламация от {order.claim.openedAt.slice(0, 10)}</span>
                        <span className="corner-card__text">{order.claim.comment}</span>
                        {order.claim.closedAt ? (
                            <span className="corner-card__text muted">Закрыта: {order.claim.resultComment}</span>
                        ) : (isSeller || isOperator) && (
                            <div className="cluster">
                                <input placeholder="результат рекламационной работы" value={resultComment} onChange={(e) => setResultComment(e.target.value)} />
                                <button className="btn btn--outline btn--sm" onClick={() => onAction("CloseClaim", [order.id, resultComment])}>Закрыть рекламацию</button>
                            </div>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
};

const OrdersSection = () => {
    const { post, isOperator, org } = useContext(AtlantContext);
    const { data: orders, error, loading, reload } = useLoad("ListOrders");
    const { data: orgs } = useLoad("ListOrganizations");
    const { data: products } = useLoad("ListProducts");

    const canBuy = isOperator || org?.kind === "distributor" || org?.kind === "client";

    const createOrder = async (args) => {
        const result = await post("CreateOrder", args);
        reload();
        return result;
    };

    const act = async (method, args) => {
        await post(method, args);
        reload();
    };
    const propose = async (orderId, args) => act("ProposeOrderTerms", [orderId, ...args]);

    const myOrgId = org?.id;
    const isBuyerOf = (o) => (o.buyerKind === "operator" ? isOperator : o.buyerOrgId === myOrgId);
    const isSellerOf = (o) => (o.sellerKind === "operator" ? isOperator : o.sellerOrgId === myOrgId);

    return (
        <div className="stack">
            <div className="page__header">
                <div>
                    <h1 className="page__title">Заказы</h1>
                    <p className="page__subtitle">{isOperator ? "Все заказы системы" : "Заказы вашей организации — как покупателя и как продавца"}</p>
                </div>
            </div>

            {canBuy && <NewOrderForm orgs={orgs} products={products} onCreate={createOrder} />}

            <LoadState loading={loading} error={error} empty={orders && orders.length === 0} emptyText="Заказов пока нет" />
            {orders && orders.length > 0 && (
                <div className="stack--sm">
                    {orders.map((o) => (
                        <OrderRow key={o.id} order={o} isBuyer={isBuyerOf(o)} isSeller={isSellerOf(o)} isOperator={isOperator}
                                  onAction={act} onPropose={propose} />
                    ))}
                </div>
            )}
        </div>
    );
};

export default OrdersSection;
