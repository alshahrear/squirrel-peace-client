import React, { useEffect, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { PrintPage, LoadingState, NotFoundState } from '../../Purchase/PurchasePrintUi';
import { SalesDetails, mergeOrders } from '../../Reports/Print/InvoicePrintButton';

const SaleCustomerSumDetails = () => {
    const location = useLocation();
    const navigate = useNavigate();
    const ids = location.state?.ids || [];

    const [loading, setLoading] = useState(true);
    const [order, setOrder] = useState(null);

    useEffect(() => {
        Promise.all(
            ids.map((id) =>
                fetch(`http://localhost:5000/sales/${id}`)
                    .then((r) => r.json())
                    .catch(() => null)
            )
        ).then((list) => {
            const orders = list.filter((o) => o && o._id);
            setOrder(orders.length ? mergeOrders(orders) : null);
            setLoading(false);
        });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    if (loading) {
        return (
            <PrintPage>
                <LoadingState text="Loading summary..." />
            </PrintPage>
        );
    }

    if (!order) {
        return (
            <PrintPage>
                <NotFoundState
                    title="Summary Not Found"
                    text="Report page theke customer e click kore ashun."
                    backLabel="Back"
                    onBack={() => navigate(-1)}
                />
            </PrintPage>
        );
    }

    return <SalesDetails mergedOrder={order} />;
};

export default SaleCustomerSumDetails;