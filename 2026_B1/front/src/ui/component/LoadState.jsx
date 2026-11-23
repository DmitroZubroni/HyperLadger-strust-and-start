import { IconEmpty, IconClock, IconWarn } from "../icons/Icon.jsx";

// Единообразные состояния пусто/загрузка/ошибка для списков
const LoadState = ({ loading, error, empty, emptyText = "Пока ничего нет" }) => {
    if (loading) {
        return <div className="state"><IconClock /><span>Загрузка…</span></div>;
    }
    if (error) {
        return <div className="state state--error"><IconWarn /><span>{error}</span></div>;
    }
    if (empty) {
        return <div className="state"><IconEmpty /><span>{emptyText}</span></div>;
    }
    return null;
};

export default LoadState;
