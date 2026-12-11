export default function DashboardLoading() {
    return (
        <div className="space-y-6 p-2 sm:p-4 animate-pulse">
            <div className="flex items-center justify-between gap-4">
                <div className="space-y-2">
                    <div className="h-7 w-52 bg-gray-200 rounded-lg" />
                    <div className="h-4 w-72 bg-gray-100 rounded" />
                </div>
                <div className="h-10 w-32 bg-gray-200 rounded-xl" />
            </div>
            <div className="flex gap-2">
                <div className="h-9 w-28 bg-gray-200 rounded-xl" />
                <div className="h-9 w-28 bg-gray-100 rounded-xl" />
                <div className="h-9 w-28 bg-gray-100 rounded-xl" />
            </div>
            <div className="space-y-4">
                {[0, 1, 2].map((i) => (
                    <div key={i} className="bg-white rounded-2xl border border-[#E2E8F0] p-5 space-y-3">
                        <div className="flex justify-between items-center">
                            <div className="h-5 w-48 bg-gray-200 rounded" />
                            <div className="h-6 w-24 bg-gray-100 rounded-full" />
                        </div>
                        <div className="h-4 w-64 bg-gray-100 rounded" />
                        <div className="h-10 w-full bg-gray-100 rounded-xl" />
                    </div>
                ))}
            </div>
        </div>
    );
}
