export default function ExploreLoading() {
    return (
        <div className="min-h-screen bg-[#F8FAFC] dark:bg-gray-900">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-8">
                <div className="mb-6 space-y-2 animate-pulse">
                    <div className="h-8 w-64 bg-gray-200 dark:bg-gray-800 rounded-xl" />
                    <div className="h-4 w-80 bg-gray-100 dark:bg-gray-800 rounded-lg" />
                </div>

                <div className="flex flex-col lg:flex-row gap-4 lg:gap-8">
                    <div className="w-full lg:w-64 xl:w-72 flex-shrink-0">
                        <div className="bg-white dark:bg-gray-800 p-4 sm:p-6 rounded-2xl border border-[#E2E8F0] dark:border-gray-700 space-y-4 animate-pulse">
                            <div className="h-10 bg-gray-100 dark:bg-gray-700 rounded-xl" />
                            <div className="h-10 bg-gray-100 dark:bg-gray-700 rounded-xl" />
                            <div className="h-10 bg-gray-100 dark:bg-gray-700 rounded-xl" />
                            <div className="h-32 bg-gray-100 dark:bg-gray-700 rounded-xl" />
                        </div>
                    </div>

                    <div className="flex-1 flex flex-col gap-5 sm:gap-6">
                        <div className="w-full h-[200px] sm:h-[300px] md:h-[400px] bg-gray-200 dark:bg-gray-800 rounded-2xl animate-pulse" />
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                            {[0, 1, 2, 3, 4, 5].map((i) => (
                                <div
                                    key={i}
                                    className="rounded-2xl border border-[#E2E8F0] bg-white p-4 space-y-3 animate-pulse"
                                >
                                    <div className="aspect-video w-full bg-gray-200 rounded-xl" />
                                    <div className="h-5 w-2/3 bg-gray-200 rounded" />
                                    <div className="h-3.5 w-1/2 bg-gray-100 rounded" />
                                    <div className="h-8 w-full bg-gray-100 rounded" />
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
