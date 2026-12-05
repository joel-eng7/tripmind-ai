import type { CurrencyInfo } from '../types/trip'

export const CURRENCY_CATALOG: Record<string, CurrencyInfo> = {
  USD: { code: 'USD', symbol: '$', name: 'US Dollar' },
  INR: { code: 'INR', symbol: '₹', name: 'Indian Rupee' },
  JPY: { code: 'JPY', symbol: '¥', name: 'Japanese Yen' },
  EUR: { code: 'EUR', symbol: '€', name: 'Euro' },
  GBP: { code: 'GBP', symbol: '£', name: 'British Pound' },
  AED: { code: 'AED', symbol: 'AED ', name: 'UAE Dirham' },
  SGD: { code: 'SGD', symbol: 'S$', name: 'Singapore Dollar' },
  THB: { code: 'THB', symbol: '฿', name: 'Thai Baht' },
  CHF: { code: 'CHF', symbol: 'CHF ', name: 'Swiss Franc' },
  AUD: { code: 'AUD', symbol: 'A$', name: 'Australian Dollar' },
  CAD: { code: 'CAD', symbol: 'C$', name: 'Canadian Dollar' },
  KRW: { code: 'KRW', symbol: '₩', name: 'South Korean Won' },
  CNY: { code: 'CNY', symbol: '¥', name: 'Chinese Yuan' },
  MYR: { code: 'MYR', symbol: 'RM ', name: 'Malaysian Ringgit' },
  IDR: { code: 'IDR', symbol: 'Rp ', name: 'Indonesian Rupiah' },
  VND: { code: 'VND', symbol: '₫', name: 'Vietnamese Dong' },
  SAR: { code: 'SAR', symbol: 'SAR ', name: 'Saudi Riyal' },
  NZD: { code: 'NZD', symbol: 'NZ$', name: 'New Zealand Dollar' },
  TRY: { code: 'TRY', symbol: '₺', name: 'Turkish Lira' },
  BRL: { code: 'BRL', symbol: 'R$', name: 'Brazilian Real' },
  MXN: { code: 'MXN', symbol: 'MX$', name: 'Mexican Peso' },
  ZAR: { code: 'ZAR', symbol: 'R ', name: 'South African Rand' },
}

const COUNTRY_TO_CURRENCY_CODE: Record<string, string> = {
  IN: 'INR',
  INDIA: 'INR',
  JP: 'JPY',
  JAPAN: 'JPY',
  US: 'USD',
  USA: 'USD',
  'UNITED STATES': 'USD',
  'UNITED STATES OF AMERICA': 'USD',
  GB: 'GBP',
  UK: 'GBP',
  'UNITED KINGDOM': 'GBP',
  IT: 'EUR',
  ITALY: 'EUR',
  FR: 'EUR',
  FRANCE: 'EUR',
  ES: 'EUR',
  SPAIN: 'EUR',
  DE: 'EUR',
  GERMANY: 'EUR',
  NL: 'EUR',
  NETHERLANDS: 'EUR',
  PT: 'EUR',
  PORTUGAL: 'EUR',
  GR: 'EUR',
  GREECE: 'EUR',
  AT: 'EUR',
  AUSTRIA: 'EUR',
  BE: 'EUR',
  BELGIUM: 'EUR',
  IE: 'EUR',
  IRELAND: 'EUR',
  AE: 'AED',
  UAE: 'AED',
  'UNITED ARAB EMIRATES': 'AED',
  SG: 'SGD',
  SINGAPORE: 'SGD',
  TH: 'THB',
  THAILAND: 'THB',
  CH: 'CHF',
  SWITZERLAND: 'CHF',
  AU: 'AUD',
  AUSTRALIA: 'AUD',
  CA: 'CAD',
  CANADA: 'CAD',
  KR: 'KRW',
  'SOUTH KOREA': 'KRW',
  CN: 'CNY',
  CHINA: 'CNY',
  MY: 'MYR',
  MALAYSIA: 'MYR',
  ID: 'IDR',
  INDONESIA: 'IDR',
  VN: 'VND',
  VIETNAM: 'VND',
  SA: 'SAR',
  'SAUDI ARABIA': 'SAR',
  NZ: 'NZD',
  'NEW ZEALAND': 'NZD',
  TR: 'TRY',
  TURKEY: 'TRY',
  BR: 'BRL',
  BRAZIL: 'BRL',
  MX: 'MXN',
  MEXICO: 'MXN',
  ZA: 'ZAR',
  'SOUTH AFRICA': 'ZAR',
}

export const BASELINE_USD_RATES: Record<string, number> = {
  USD: 1,
  INR: 85.2,
  JPY: 152.0,
  EUR: 0.93,
  GBP: 0.79,
  AED: 3.67,
  SGD: 1.34,
  THB: 34.4,
  CHF: 0.88,
  AUD: 1.54,
  CAD: 1.4,
  KRW: 1390,
  CNY: 7.25,
  MYR: 4.45,
  IDR: 15900,
  VND: 25400,
  SAR: 3.75,
  NZD: 1.69,
  TRY: 34.6,
  BRL: 5.95,
  MXN: 20.3,
  ZAR: 18.1,
}

const FX_STORAGE_KEY = 'tripmind_fx_rates_v1'
const FX_TTL_MS = 12 * 60 * 60 * 1000

export interface FxRatesState {
  rates: Record<string, number>
  source: 'Live ExchangeRate API' | 'Estimated FX baseline'
  updatedAt: string
}

export function getCurrencyForCountry(countryNameOrCode?: string): CurrencyInfo {
  if (!countryNameOrCode) return CURRENCY_CATALOG.USD
  const key = countryNameOrCode.trim().toUpperCase().replace(/-/g, ' ')
  const mappedCode = COUNTRY_TO_CURRENCY_CODE[key]
  if (mappedCode && CURRENCY_CATALOG[mappedCode]) {
    return CURRENCY_CATALOG[mappedCode]
  }
  if (CURRENCY_CATALOG[key]) {
    return CURRENCY_CATALOG[key]
  }
  return CURRENCY_CATALOG.USD
}

export function getCurrencyByCode(code?: string): CurrencyInfo {
  if (!code) return CURRENCY_CATALOG.USD
  return CURRENCY_CATALOG[code.toUpperCase()] ?? CURRENCY_CATALOG.USD
}

export async function fetchLiveExchangeRates(): Promise<FxRatesState> {
  try {
    const cachedRaw = localStorage.getItem(FX_STORAGE_KEY)
    if (cachedRaw) {
      const cached = JSON.parse(cachedRaw) as FxRatesState & { ts?: number }
      if (cached?.ts && Date.now() - cached.ts < FX_TTL_MS && cached.rates?.INR) {
        return {
          rates: { ...BASELINE_USD_RATES, ...cached.rates },
          source: cached.source,
          updatedAt: cached.updatedAt,
        }
      }
    }
  } catch {
    // ignore storage errors
  }

  try {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 4000)
    const res = await fetch('https://open.er-api.com/v6/latest/USD', {
      signal: controller.signal,
    })
    clearTimeout(timer)

    if (res.ok) {
      const json = (await res.json()) as {
        result?: string
        rates?: Record<string, number>
      }
      if (json.result === 'success' && json.rates && typeof json.rates.INR === 'number') {
        const nextState: FxRatesState & { ts: number } = {
          rates: { ...BASELINE_USD_RATES, ...json.rates },
          source: 'Live ExchangeRate API',
          updatedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          ts: Date.now(),
        }
        try {
          localStorage.setItem(FX_STORAGE_KEY, JSON.stringify(nextState))
        } catch {
          // ignore
        }
        return {
          rates: nextState.rates,
          source: nextState.source,
          updatedAt: nextState.updatedAt,
        }
      }
    }
  } catch {
    // Graceful baseline fallback
  }

  return {
    rates: BASELINE_USD_RATES,
    source: 'Estimated FX baseline',
    updatedAt: 'Baseline',
  }
}

export function convertUsdToCurrency(
  usdAmount: number,
  targetCurrencyCode: string,
  rates: Record<string, number> = BASELINE_USD_RATES,
): number {
  const rate = rates[targetCurrencyCode.toUpperCase()] ?? BASELINE_USD_RATES[targetCurrencyCode.toUpperCase()] ?? 1
  return usdAmount * rate
}

export function formatCurrencyAmount(amount: number, currency: CurrencyInfo): string {
  const zeroDecimalCodes = new Set(['JPY', 'KRW', 'IDR', 'VND', 'INR'])
  const rounded = zeroDecimalCodes.has(currency.code)
    ? Math.round(amount)
    : Math.round(amount * 100) / 100
  const locale = currency.code === 'INR' ? 'en-IN' : 'en-US'
  const formattedNumber = new Intl.NumberFormat(locale, {
    maximumFractionDigits: zeroDecimalCodes.has(currency.code) ? 0 : Number.isInteger(rounded) ? 0 : 2,
  }).format(rounded)
  return `${currency.symbol}${formattedNumber}`
}

export interface DualPriceResult {
  localFormatted: string
  homeFormatted: string
  sameCurrency: boolean
  inlineText: string
  localCurrency: CurrencyInfo
  homeCurrency: CurrencyInfo
}

export function formatDualPrice(params: {
  usdAmount: number
  localCurrencyCode: string
  homeCurrencyCode: string
  rates?: Record<string, number>
}): DualPriceResult {
  const rates = params.rates ?? BASELINE_USD_RATES
  const localCurrency = getCurrencyByCode(params.localCurrencyCode)
  const homeCurrency = getCurrencyByCode(params.homeCurrencyCode)

  const localVal = convertUsdToCurrency(params.usdAmount, localCurrency.code, rates)
  const homeVal = convertUsdToCurrency(params.usdAmount, homeCurrency.code, rates)

  const localFormatted = formatCurrencyAmount(localVal, localCurrency)
  const homeFormatted = formatCurrencyAmount(homeVal, homeCurrency)
  const sameCurrency = localCurrency.code === homeCurrency.code

  return {
    localFormatted,
    homeFormatted,
    sameCurrency,
    inlineText: sameCurrency ? localFormatted : `${localFormatted} (≈ ${homeFormatted})`,
    localCurrency,
    homeCurrency,
  }
}
