export function BrandMark({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <span aria-hidden="true" className="brand-stamp">
        ن
      </span>
      {compact ? null : (
        <span className="leading-tight">
          <span className="block text-[19px] font-extrabold text-foreground">نامی طیور</span>
          <span className="block text-[10px] font-medium text-muted-foreground">اتوماسیون اداری</span>
        </span>
      )}
    </div>
  )
}
