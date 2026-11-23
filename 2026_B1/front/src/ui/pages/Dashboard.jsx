import { useContext, useState } from "react";
import { AtlantContext } from "../../core/context.jsx";
import Auth from "../component/Auth.jsx";
import CompleteRegistration from "../component/CompleteRegistration.jsx";
import Shell from "../component/Shell.jsx";
import OrganizationsSection from "../sections/OrganizationsSection.jsx";
import ProductsSection from "../sections/ProductsSection.jsx";
import OrdersSection from "../sections/OrdersSection.jsx";
import { IconUsers, IconBox, IconTruck } from "../icons/Icon.jsx";

const Dashboard = () => {
    const { isAuthorized, isOperator, org } = useContext(AtlantContext);
    const [active, setActive] = useState("products");

    if (!isAuthorized) {
        return <Auth />;
    }
    if (!isOperator && !org) {
        return <CompleteRegistration />;
    }

    const nav = [
        ...(isOperator ? [{ key: "orgs", label: "Организации", icon: IconUsers }] : []),
        { key: "products", label: "Каталог", icon: IconBox },
        { key: "orders", label: "Заказы", icon: IconTruck },
    ];

    return (
        <Shell nav={nav} active={active} onSelect={setActive}>
            {active === "orgs" && isOperator && <OrganizationsSection />}
            {active === "products" && <ProductsSection />}
            {active === "orders" && <OrdersSection />}
        </Shell>
    );
};

export default Dashboard;
