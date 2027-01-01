import Image from 'next/image'

import { BRAND_ICON, BRAND_LOGO, BRAND_LOGO_WHITE, BRAND_NAME } from '@/config/brand'

export function AdminLoginBrand() {
  return (
    <div className="amous-login-brand">
      <p className="amous-login-brand__title">Administration {BRAND_NAME}</p>
      <p className="amous-login-brand__description">Connectez-vous pour gerer la boutique.</p>
    </div>
  )
}

/** Payload renders this on the (light) login page; the dark sidebar passes `onDark`. */
export function AdminLogo({ onDark = false }: { onDark?: boolean }) {
  return (
    <div className="amous-admin-nav__logo">
      <Image
        alt={BRAND_NAME}
        className="amous-admin-nav__logo-image"
        height={47}
        priority
        src={onDark ? BRAND_LOGO_WHITE : BRAND_LOGO}
        style={{ height: 'auto' }}
        unoptimized
        width={186}
      />
    </div>
  )
}

export function AdminIcon() {
  // eslint-disable-next-line @next/next/no-img-element -- tiny static SVG, no optimisation needed
  return <img alt={BRAND_NAME} className="amous-admin-icon" height={22} src={BRAND_ICON} width={22} />
}
