// Budget utility functions for currency conversion, categorization, and forecasting

export interface CurrencyRate {
  from: string;
  to: string;
  rate: number;
}

// Currency conversion rates (in production, fetch from an API like exchangerate-api.com)
// For now, using approximate rates
const CURRENCY_RATES: Record<string, Record<string, number>> = {
  USD: {
    USD: 1,
    EUR: 0.92,
    GBP: 0.79,
    BRL: 4.95,
    JPY: 149.50,
    CAD: 1.35,
    AUD: 1.52,
    CHF: 0.87,
    CNY: 7.24,
    INR: 83.12,
  },
  EUR: {
    USD: 1.09,
    EUR: 1,
    GBP: 0.86,
    BRL: 5.38,
    JPY: 162.60,
    CAD: 1.47,
    AUD: 1.65,
    CHF: 0.95,
    CNY: 7.87,
    INR: 90.39,
  },
  GBP: {
    USD: 1.27,
    EUR: 1.16,
    GBP: 1,
    BRL: 6.28,
    JPY: 189.87,
    CAD: 1.71,
    AUD: 1.92,
    CHF: 1.10,
    CNY: 9.18,
    INR: 105.56,
  },
  BRL: {
    USD: 0.20,
    EUR: 0.19,
    GBP: 0.16,
    BRL: 1,
    JPY: 30.20,
    CAD: 0.27,
    AUD: 0.31,
    CHF: 0.18,
    CNY: 1.46,
    INR: 16.80,
  },
};

// Expense category keywords for auto-categorization
const CATEGORY_KEYWORDS: Record<string, string[]> = {
  development: ['code', 'development', 'programming', 'developer', 'software', 'github', 'git', 'api', 'backend', 'frontend', 'database', 'server', 'hosting'],
  design: ['design', 'figma', 'adobe', 'photoshop', 'illustrator', 'sketch', 'ui', 'ux', 'mockup', 'prototype', 'graphic'],
  marketing: ['marketing', 'advertising', 'ads', 'google ads', 'facebook ads', 'campaign', 'seo', 'social media', 'promotion', 'branding'],
  infrastructure: ['infrastructure', 'aws', 'azure', 'cloud', 'server', 'vps', 'hosting', 'domain', 'ssl', 'cdn', 'storage'],
  tools: ['tool', 'software', 'license', 'subscription', 'saas', 'app', 'service', 'platform', 'tool', 'plugin', 'extension'],
  personnel: ['salary', 'payroll', 'contractor', 'freelance', 'employee', 'staff', 'consultant', 'hourly', 'wage'],
  other: [],
};

/**
 * Convert amount from one currency to another
 */
export function convertCurrency(amount: number, fromCurrency: string, toCurrency: string): number {
  if (fromCurrency === toCurrency) return amount;
  
  const rates = CURRENCY_RATES[fromCurrency] || {};
  const rate = rates[toCurrency] || 1;
  
  return amount * rate;
}

/**
 * Get exchange rate between two currencies
 */
export function getExchangeRate(fromCurrency: string, toCurrency: string): number {
  if (fromCurrency === toCurrency) return 1;
  
  const rates = CURRENCY_RATES[fromCurrency] || {};
  return rates[toCurrency] || 1;
}

/**
 * Automatically categorize expense based on description
 */
export function autoCategorizeExpense(description: string): string {
  const lowerDescription = description.toLowerCase();
  
  // Check each category's keywords
  for (const [category, keywords] of Object.entries(CATEGORY_KEYWORDS)) {
    if (keywords.some(keyword => lowerDescription.includes(keyword))) {
      return category;
    }
  }
  
  return 'other';
}

/**
 * Calculate forecasted spending based on historical data
 */
export function calculateForecast(
  historicalData: { date: Date; amount: number }[],
  forecastDate: Date
): { forecasted: number; confidence: number } {
  if (historicalData.length === 0) {
    return { forecasted: 0, confidence: 0 };
  }

  // Calculate daily average spending
  const sortedData = [...historicalData].sort((a, b) => a.date.getTime() - b.date.getTime());
  const firstDate = sortedData[0].date;
  const lastDate = sortedData[sortedData.length - 1].date;
  const daysDiff = Math.max(1, Math.ceil((lastDate.getTime() - firstDate.getTime()) / (1000 * 60 * 60 * 24)));
  
  const totalSpent = sortedData.reduce((sum, item) => sum + item.amount, 0);
  const dailyAverage = totalSpent / daysDiff;
  
  // Calculate days until forecast date
  const now = new Date();
  const daysUntilForecast = Math.max(0, Math.ceil((forecastDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)));
  
  // Forecast = current spending + (daily average * days until forecast)
  const forecasted = totalSpent + (dailyAverage * daysUntilForecast);
  
  // Confidence decreases with fewer data points and longer forecast period
  const dataPointsFactor = Math.min(1, historicalData.length / 30); // More data = higher confidence
  const timeFactor = Math.max(0.3, 1 - (daysUntilForecast / 365)); // Closer date = higher confidence
  const confidence = Math.min(0.95, dataPointsFactor * timeFactor);
  
  return { forecasted, confidence };
}

/**
 * Format currency with symbol
 */
export function formatCurrency(amount: number, currency: string): string {
  const symbols: Record<string, string> = {
    USD: '$',
    EUR: '€',
    GBP: '£',
    BRL: 'R$',
    JPY: '¥',
    CAD: 'C$',
    AUD: 'A$',
    CHF: 'CHF',
    CNY: '¥',
    INR: '₹',
  };
  
  const symbol = symbols[currency] || currency;
  return `${symbol}${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/**
 * Check if budget threshold is exceeded
 */
export function checkBudgetThreshold(spent: number, budget: number, threshold: number = 80): {
  exceeded: boolean;
  percentage: number;
  warning: boolean;
} {
  if (budget === 0) {
    return { exceeded: false, percentage: 0, warning: false };
  }
  
  const percentage = (spent / budget) * 100;
  const exceeded = percentage > 100;
  const warning = percentage >= threshold && !exceeded;
  
  return { exceeded, percentage, warning };
}

/**
 * Fetch real-time currency rates (placeholder - would call an API in production)
 */
export async function fetchCurrencyRates(baseCurrency: string = 'USD'): Promise<Record<string, number>> {
  // In production, this would fetch from an API like:
  // https://api.exchangerate-api.com/v4/latest/${baseCurrency}
  // or https://api.exchangerate.host/latest?base=${baseCurrency}
  
  return CURRENCY_RATES[baseCurrency] || CURRENCY_RATES.USD;
}

