export default function Memuat() {
  return (
    <div className="animate-pulse space-y-5" aria-busy="true" aria-label="Memuat halaman">
      <div className="h-32 rounded-3xl bg-[#ece8fc]" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="h-20 rounded-2xl bg-[#f5f3fe]" />
        <div className="h-20 rounded-2xl bg-[#f5f3fe]" />
        <div className="h-20 rounded-2xl bg-[#f5f3fe]" />
        <div className="h-20 rounded-2xl bg-[#f5f3fe]" />
      </div>
      <div className="h-56 rounded-2xl bg-[#f8f7fd]" />
    </div>
  );
}
