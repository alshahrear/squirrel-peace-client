import React from 'react';

const StockLoadError = () => (
    <div className="min-h-screen p-3 sm:p-5 md:p-8">
        <div className="max-w-md mx-auto bg-white rounded-2xl border border-rose-200 p-6 text-center">
            <p className="font-semibold text-rose-600">Stock-এর data load হয়নি।</p>
            <button
                type="button"
                onClick={() => window.location.reload()}
                className="mt-4 h-10 px-5 rounded-xl bg-brand-600 text-white text-sm font-semibold cursor-pointer"
            >
                আবার চেষ্টা করুন
            </button>
        </div>
    </div>
);

export default StockLoadError;