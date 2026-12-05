import { useTrip } from '../context/TripContext'
import { formatDualPrice, getCurrencyForCountry } from '../services/currencyService'

interface DualPriceProps {
  usd: number
  localCountry?: string
  localCurrencyCode?: string
  prefix?: string
  suffix?: string
  stacked?: boolean
  className?: string
  subClassName?: string
}

/**
 * Displays any travel cost simultaneously in the active destination's local
 * currency and the user's permanent home currency (e.g. ¥8,000 ≈ ₹4,480).
 */
export function DualPrice({
  usd,
  localCountry,
  localCurrencyCode,
  prefix = '',
  suffix = '',
  stacked = false,
  className = '',
  subClassName = 'text-[10px] font-sans font-normal text-[#b0b0b0]',
}: DualPriceProps) {
  const { homeCurrencyCode, activeLocalCurrencyCode, localCurrencyOverride, fxRates } = useTrip()

  const resolvedLocalCode =
    localCurrencyCode ??
    localCurrencyOverride ??
    (localCountry ? getCurrencyForCountry(localCountry).code : activeLocalCurrencyCode)

  const result = formatDualPrice({
    usdAmount: usd,
    localCurrencyCode: resolvedLocalCode,
    homeCurrencyCode,
    rates: fxRates.rates,
  })

  if (result.sameCurrency) {
    return (
      <span className={className}>
        {prefix}
        {result.localFormatted}
        {suffix}
      </span>
    )
  }

  if (stacked) {
    return (
      <span className="inline-flex flex-col leading-tight">
        <span className={className}>
          {prefix}
          {result.localFormatted}
          {suffix}
        </span>
        <span className={subClassName}>≈ {result.homeFormatted}</span>
      </span>
    )
  }

  return (
    <span className={className}>
      {prefix}
      {result.localFormatted}
      {suffix}{' '}
      <span className={subClassName}>
        (≈ {result.homeFormatted})
      </span>
    </span>
  )
}
