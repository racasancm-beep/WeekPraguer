export default function MessagesLoading() {
    return (
        <div className="max-w-6xl mx-auto px-4 py-8 animate-pulse">
            <div className="h-8 w-64 bg-gray-200 rounded-lg mb-6" />
            <div className="grid md:grid-cols-12 gap-4 bg-white rounded-3xl border border-[#E2E8F0] p-4 min-h-[500px]">
                <div className="md:col-span-4 space-y-3 border-r border-gray-100 pr-3">
                    {[0, 1, 2, 3].map((i) => (
                        <div key={i} className="p-3 rounded-2xl bg-gray-100/80 space-y-2">
                            <div className="h-4 w-36 bg-gray-200 rounded" />
                            <div className="h-3 w-24 bg-gray-200 rounded" />
                        </div>
                    ))}
                </div>
                <div className="md:col-span-8 flex flex-col justify-between p-2">
                    <div className="space-y-3">
                        <div className="h-12 w-2/3 bg-gray-100 rounded-2xl" />
                        <div className="h-12 w-1/2 bg-gray-200 rounded-2xl ml-auto" />
                    </div>
                    <div className="h-11 w-full bg-gray-100 rounded-xl" />
                </div>
            </div>
        </div>
    );
}
