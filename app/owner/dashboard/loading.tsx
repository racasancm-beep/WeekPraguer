export default function OwnerDashboardLoading() {
    return (
        <div className="space-y-6 p-2 sm:p-4 animate-pulse">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-2">
                    <div className="h-8 w-56 bg-gray-200 rounded-lg" />
                    <div className="h-4 w-80 bg-gray-100 rounded" />
                </div>
                <div className="h-10 w-36 bg-gray-200 rounded-xl" />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {[0, 1, 2].map((i) => (
                    <div key={i} className="bg-white rounded-2xl border border-[#E2E8F0] p-4 space-y-3">
                        <div className="aspect-video w-full bg-gray-200 rounded-xl" />
                        <div className="h-5 w-40 bg-gray-200 rounded" />
                        <div className="h-4 w-28 bg-gray-100 rounded" />
                        <div className="h-9 w-full bg-gray-100 rounded-xl" />
                    </div>
                ))}
            </div>
        </div>
    );
}
