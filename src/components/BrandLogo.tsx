interface BrandLogoProps {
  compact?: boolean
}

/**
 * Bespoke Noir Cinema Atelier architectural emblem:
 * Precision chamfered 2.35:1 CinemaScope aperture housing a monolithic N prism
 * with warm brushed-champagne metallic gradient and inner optical glint.
 */
export default function BrandLogo({ compact = false }: BrandLogoProps) {
  return (
    <div className={`noir-logo${compact ? ' is-compact' : ''}`}>
      <svg
        className="noir-logo__mark"
        viewBox="0 0 44 44"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="noirGoldStroke" x1="4" y1="4" x2="40" y2="40" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F8E7BF" />
            <stop offset="48%" stopColor="#D4AF6A" />
            <stop offset="100%" stopColor="#8A672B" />
          </linearGradient>
          <linearGradient id="noirPrism" x1="12" y1="11" x2="32" y2="33" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFF2D2" />
            <stop offset="55%" stopColor="#D8B36C" />
            <stop offset="100%" stopColor="#9A7638" />
          </linearGradient>
          <linearGradient id="noirFill" x1="22" y1="2" x2="22" y2="42" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#1B1A20" />
            <stop offset="100%" stopColor="#09090C" />
          </linearGradient>
        </defs>

        {/* Chamfered architectural octagon frame */}
        <path
          d="M11 3.5H33L40.5 11V33L33 40.5H11L3.5 33V11L11 3.5Z"
          fill="url(#noirFill)"
          stroke="url(#noirGoldStroke)"
          strokeWidth="1.25"
        />

        {/* Inner CinemaScope horizontal hairline aperture */}
        <path
          d="M8.5 15.5H35.5M8.5 28.5H35.5"
          stroke="url(#noirGoldStroke)"
          strokeOpacity="0.24"
          strokeWidth="0.75"
        />

        {/* Monolithic architectural 'N' + optical beam diagonal */}
        <path
          d="M14.2 31V13H16.9L27.1 26.8V13H29.8V31H27.1L16.9 17.2V31H14.2Z"
          fill="url(#noirPrism)"
        />

        {/* Subtle acoustic / optical lens diamond pip at top center */}
        <path d="M22 6.8L23.5 8.5L22 10.2L20.5 8.5L22 6.8Z" fill="#F6E2B3" fillOpacity="0.9" />
      </svg>

      <div className="noir-logo__wordmark">
        <span className="noir-logo__title">NOIR</span>
        {!compact && <span className="noir-logo__sub">CINEMA ATELIER</span>}
      </div>
    </div>
  )
}
