export default function SpaceDetailsLoading() {
    return (
        <div className="min-h-screen bg-[#F8FAFC] pb-20">
            <div className="bg-white border-b border-[#E2E8F0]">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between animate-pulse">
                    <div className="h-4 w-32 bg-gray-200 rounded" />
                    <div className="h-6 w-24 bg-gray-200 rounded-full" />
                </div>
            </div>

            <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6 animate-pulse">
                <div className="space-y-3">
                    <div className="h-6 w-40 bg-gray-200 rounded-full" />
                    <div className="h-9 w-80 max-w-full bg-gray-200 rounded-xl" />
                    <div className="h-4 w-64 bg-gray-100 rounded" />
                </div>

                <div className="aspect-[16/9] md:aspect-[21/9] max-h-[500px] w-full bg-gray-200 rounded-3xl" />

                <div className="grid lg:grid-cols-12 gap-8 lg:gap-10">
                    <div className="lg:col-span-8 space-y-6">
                        <div className="h-24 bg-white rounded-3xl border border-[#E2E8F0]" />
                        <div className="h-44 bg-white rounded-3xl border border-[#E2E8F0]" />
                        <div className="h-36 bg-white rounded-3xl border border-[#E2E8F0]" />
                    </div>
                    <div className="lg:col-span-4">
                        <div className="h-[460px] bg-white rounded-3xl border border-[#E2E8F0]" />
                    </div>
                </div>
            </div>
        </div>
    );
}
