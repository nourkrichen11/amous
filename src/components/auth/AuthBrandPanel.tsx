import { ShieldCheck, Truck, Wrench } from 'lucide-react'
import Image from 'next/image'

import { BRAND_LOGO_WHITE, BRAND_NAME } from '@/config/brand'

const benefits = [
  {
    description: 'Des équipements et consommables choisis pour durer sur vos chantiers et dans vos ateliers.',
    icon: ShieldCheck,
    title: 'Produits de qualité'
  },
  {
    description: 'Une équipe qui vous aide à choisir les bons outils et les bonnes références.',
    icon: Wrench,
    title: 'Conseils d’experts'
  },
  {
    description: 'Une expérience simple pour commander rapidement et suivre vos demandes sans friction.',
    icon: Truck,
    title: 'Service rapide et fiable'
  }
] as const

export function AuthBrandPanel() {
  return (
    <aside className="relative hidden overflow-hidden bg-[var(--color-navy)] text-white lg:flex lg:flex-col">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,_rgba(237,20,40,0.16),_transparent_34%),linear-gradient(135deg,_rgba(14,70,112,0.45),_transparent_45%)]" />
      <div className="absolute inset-y-0 right-0 w-px bg-white/10" />
      <div className="absolute inset-x-0 bottom-0 h-72 overflow-hidden opacity-25">
        <Image
          alt=""
          className="h-full w-full object-cover object-right"
          fill
          sizes="42vw"
          src="/hero-amous-bricostar.png"
          unoptimized
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[var(--color-navy)] via-[var(--color-navy)]/88 to-transparent" />
      </div>

      <div className="relative z-10 flex h-full flex-col justify-center gap-5 p-8 2xl:gap-6 2xl:p-10">
        <div>
          <Image
            alt={`Logo ${BRAND_NAME}`}
            className="h-auto w-[220px] 2xl:w-[260px]"
            height={66}
            priority
            src={BRAND_LOGO_WHITE}
            unoptimized
            width={260}
          />

          <div className="mt-4 space-y-2 2xl:mt-5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-white/70">Votre espace client</p>
            <h2 className="max-w-sm text-[26px] font-semibold leading-tight 2xl:text-[28px]">{BRAND_NAME}</h2>
            <p className="text-base font-medium text-[var(--color-footer-muted)]">Quincaillerie générale</p>
            <p className="line-clamp-3 max-w-md text-sm leading-5 text-white/78">
              Accédez à votre compte pour suivre vos commandes, gérer vos informations de livraison et retrouver
              rapidement les produits adaptés à vos besoins.
            </p>
          </div>
        </div>

        <div className="grid gap-2">
          {benefits.map(({ description, icon: Icon, title }) => (
            <div
              className="rounded-xl border border-white/10 bg-white/6 p-2.5 backdrop-blur-[2px]"
              key={title}
            >
              <div className="flex items-center gap-3">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--color-primary)] text-white shadow-[0_10px_24px_rgba(227,30,36,0.28)]">
                  <Icon size={18} />
                </span>
                <p className="text-sm font-semibold">{title}</p>
              </div>
              <p className="sr-only">{description}</p>
            </div>
          ))}
        </div>
      </div>
    </aside>
  )
}
