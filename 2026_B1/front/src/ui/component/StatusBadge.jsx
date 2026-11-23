const ORDER_STATUS = {
    pending: { label: "Новый", tone: "neutral" },
    awaiting_confirmation: { label: "Ждёт ответа покупателя", tone: "warning" },
    awaiting_prepayment: { label: "Ждёт предоплаты", tone: "warning" },
    in_progress: { label: "Выполняется", tone: "primary" },
    awaiting_payment: { label: "Ждёт приёмки/оплаты", tone: "warning" },
    completed: { label: "Завершён", tone: "success" },
    cancelled: { label: "Отменён", tone: "danger" },
};

const StatusBadge = ({ status }) => {
    const s = ORDER_STATUS[status] || { label: status, tone: "neutral" };
    return <span className={`badge badge--${s.tone}`}>{s.label}</span>;
};

export { StatusBadge, ORDER_STATUS };
