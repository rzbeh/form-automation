import { useId } from "react"
import { Building2, Factory, Landmark, Warehouse, Wheat, Egg, Snowflake, Recycle, Truck, Hotel, Sprout, Ship, Network } from "lucide-react"

const symbols: Record<string, typeof Building2> = {
  holding: Landmark, farm: Warehouse, feed: Wheat, slaughter: Factory, hatchery: Egg,
  sarma: Snowflake, recycling: Recycle, rose: Hotel, breeder: Egg, setareh: Network,
  peygard: Truck, rahnavard: Ship, doostan: Ship, ahoora: Ship, khazar: Sprout, afra: Sprout,
  daneh: Wheat, touska: Wheat, silo: Wheat, mina: Warehouse, persian: Warehouse,
  arad: Warehouse, chagh: Warehouse,
}

export function CompanyFolder({ company }: { company: string }) {
  const id = useId()
  const Icon = symbols[company] ?? Building2
  return <svg className="company-folder" viewBox="0 0 96 80" aria-hidden="true">
    <defs>
      <linearGradient id={id} x1="0" y1="0" x2=".25" y2="1">
        <stop stopColor="var(--folder-light)"/><stop offset="1" stopColor="var(--folder)"/>
      </linearGradient>
    </defs>
    <path fill="var(--folder)" d="M6 22a7 7 0 0 1 7-7h32l7-7q2-2 5-2h23a7 7 0 0 1 7 7v52H6Z"/>
    <rect x="12" y="15" width="70" height="46" rx="5" fill="#fff" transform="rotate(6 47 38)"/>
    <rect x="12" y="19" width="70" height="46" rx="4" fill="#fff" stroke="#d8e1ed"/>
    <path d="M6 35c0-4 2-6 6-6h32c5 0 7-7 13-7h26c5 0 8 3 7 9l-4 35c-.4 4-3 7-8 7H15c-6 0-9-3-9-9Z" fill={`url(#${id})`}/>
    <path d="M10 30h34c5 0 7-7 13-7h26" fill="none" stroke="white" strokeOpacity=".4"/>
    <Icon x={35} y={36} width={25} height={25} stroke="white" strokeWidth={1.6}/>
  </svg>
}

export function MailArt() {
  const id = useId()
  return <svg className="mail-art" aria-hidden="true" viewBox="0 0 320 200" fill="none">
    <defs>
      <linearGradient id={id} x1="0" y1="0" x2="1" y2=".6">
        <stop stopColor="#fff"/><stop offset="1" stopColor="#d9f1f3"/>
      </linearGradient>
      <linearGradient id={id + "edge"} x1="0" y1=".2" x2=".3" y2="1">
        <stop stopColor="#deedf3"/><stop offset="1" stopColor="#a8d2da"/>
      </linearGradient>
    </defs>
    <g transform="rotate(-9 160 100)">
      <path d="M72 83 150 21q10-7 20 0l78 62v86q0 9-10 9H82q-10 0-10-9Z" fill="#8bd1cc"/>
      <path d="m72 83 87 64 89-64Z" fill="#518d9b"/>
      <rect x="89" y="35" width="141" height="121" rx="7" fill={`url(#${id})`}/>
      <circle cx="204" cy="57" r="11" fill="#10a29c"/>
      <path d="M111 55h32m-32 7h20m-19 18h96m-96 10h96m-96 10h96" stroke="#adc8d3" strokeWidth="4" strokeLinecap="round"/>
      <path d="M72 82v87q0 9 10 9h156q10 0 10-9V82l-88 55Z" fill={`url(#${id+"edge"})`}/>
      <path d="M74 175 150 119q10-7 20 0l76 56q-2 4-8 4H82q-6 0-8-4Z" fill={`url(#${id})`}/>
      <path d="m76 173 74-54q10-7 20 0l74 54" stroke="white" strokeWidth="2"/>
    </g>
    <circle cx="228" cy="146" r="25" fill="#ffb526" stroke="#fff4d6" strokeWidth="3"/>
    <path d="m217 146 7 7 14-15" stroke="#fff" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>
}
