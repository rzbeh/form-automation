import Image from "next/image"
import logo from "../../public/nami-toyur-logo.png"

export function BrandMark({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex shrink-0 items-center gap-2.5">
      <Image
        src={logo}
        alt="نامی طیور"
        loading="eager"
        sizes={compact ? "56px" : "80px"}
        className={compact ? "h-auto w-14" : "h-auto w-20"}
      />
      {compact ? null : (
        <span className="hidden whitespace-nowrap leading-tight min-[480px]:block">
          <span className="block text-[19px] font-extrabold text-foreground">نامی طیور</span>
          <span className="block text-[10px] font-medium text-muted-foreground">اتوماسیون اداری</span>
        </span>
      )}
    </div>
  )
}
