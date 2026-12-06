export function DemoTag({ label = "Demo data" }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-[5px] border border-[#E9AE55]/30 bg-[#E9AE55]/[0.07] px-2 py-0.5 text-[10px] font-mono tracking-[0.14em] text-[#E9AE55] uppercase">
      <span className="w-1 h-1 rounded-full bg-[#E9AE55]" />
      {label}
    </span>
  );
}
