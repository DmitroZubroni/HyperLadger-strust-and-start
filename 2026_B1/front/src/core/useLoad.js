import { useCallback, useContext, useEffect, useState } from "react";
import { AtlantContext } from "./context.jsx";

// Загрузка списка из контракта с состояниями загрузки/ошибки и ручным reload()
function useLoad(method, args = []) {
    const { get } = useContext(AtlantContext);
    const [data, setData] = useState(null);
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(true);

    const reload = useCallback(() => {
        setLoading(true);
        setError("");
        get(method, args)
            .then(setData)
            .catch((e) => setError(e.message))
            .finally(() => setLoading(false));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [method, JSON.stringify(args)]);

    useEffect(() => { reload(); }, [reload]);

    return { data, error, loading, reload };
}

export { useLoad };
