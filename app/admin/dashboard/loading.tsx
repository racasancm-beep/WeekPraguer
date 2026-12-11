export default function AdminDashboardLoading() {
    return (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 animate-pulse">
            <div className="flex items-center justify-between">
                <div className="space-y-2">
                    <div className="h-8 w-60 bg-gray-200 rounded-lg" />
                    <div className="h-4 w-80 bg-gray-100 rounded" />
                </div>
                <div className="h-10 w-36 bg-gray-200 rounded-xl" />
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[0, 1, 2, 3].map((i) => (
                    <div key={i} className="bg-white rounded-2xl border border-[#E2E8F0] p-5 space-y-2">
                        <div className="h-4 w-24 bg-gray-100 rounded" />
                        <div className="h-8 w-20 bg-gray-200 rounded" />
                    </div>
                ))}
            </div>
            <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6 h-72" />
        </div>
    );
}
