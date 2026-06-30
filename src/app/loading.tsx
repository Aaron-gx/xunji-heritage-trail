export default function Loading() {
  return (
    <div className="flex min-h-[calc(100vh-64px)] items-center justify-center bg-[#F9F5EF] px-6 text-[#18120E]">
      <div className="rounded-lg border border-[rgba(24,18,14,0.1)] bg-white px-8 py-6 text-center shadow-[0_8px_24px_rgba(24,18,14,0.04)]">
        <div className="mx-auto mb-4 h-8 w-8 animate-spin rounded-full border-2 border-[#C07B1A]/25 border-t-[#C07B1A]" />
        <p className="font-serif text-xl font-semibold">正在载入页面</p>
        <p className="mt-2 text-sm text-[#7A6E64]">请稍候，新的寻迹内容马上呈现。</p>
      </div>
    </div>
  );
}
