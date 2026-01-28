/**
 * 汇率数据模块
 * 提供货币信息、基准汇率以及历史波动数据的模拟生成
 */

const CurrencyData = (() => {
  // 支持的货币列表
  const currencies = {
    USD: { name: "美元", flag: "🇺🇸", symbol: "$" },
    CNY: { name: "人民币", flag: "🇨🇳", symbol: "¥" },
    EUR: { name: "欧元", flag: "🇪🇺", symbol: "€" },
    GBP: { name: "英镑", flag: "🇬🇧", symbol: "£" },
    JPY: { name: "日元", flag: "🇯🇵", symbol: "¥" },
    KRW: { name: "韩元", flag: "🇰🇷", symbol: "₩" },
    HKD: { name: "港币", flag: "🇭🇰", symbol: "HK$" },
    TWD: { name: "新台币", flag: "🇹🇼", symbol: "NT$" },
    SGD: { name: "新加坡元", flag: "🇸🇬", symbol: "S$" },
    AUD: { name: "澳元", flag: "🇦🇺", symbol: "A$" },
    CAD: { name: "加元", flag: "🇨🇦", symbol: "C$" },
    CHF: { name: "瑞士法郎", flag: "🇨🇭", symbol: "Fr" },
    THB: { name: "泰铢", flag: "🇹🇭", symbol: "฿" },
    RUB: { name: "俄罗斯卢布", flag: "🇷🇺", symbol: "₽" },
    INR: { name: "印度卢比", flag: "🇮🇳", symbol: "₹" },
  };

  // 基准汇率 (以 USD 为基准, 即 1 USD = ? 其他货币)
  // 数据近似真实市场值，用于模拟
  const baseRatesUSD = {
    USD: 1.0,
    CNY: 7.245,
    EUR: 0.921,
    GBP: 0.789,
    JPY: 149.52,
    KRW: 1328.5,
    HKD: 7.812,
    TWD: 31.45,
    SGD: 1.342,
    AUD: 1.536,
    CAD: 1.358,
    CHF: 0.876,
    THB: 35.12,
    RUB: 89.75,
    INR: 83.12,
  };

  // 各货币对波动率（日均波动幅度百分比，用于模拟历史数据）
  const volatility = {
    USD: 0,
    CNY: 0.15,
    EUR: 0.25,
    GBP: 0.3,
    JPY: 0.35,
    KRW: 0.3,
    HKD: 0.02,
    TWD: 0.18,
    SGD: 0.12,
    AUD: 0.35,
    CAD: 0.25,
    CHF: 0.2,
    THB: 0.2,
    RUB: 0.6,
    INR: 0.15,
  };

  /**
   * 获取两种货币之间的汇率
   */
  function getRate(from, to) {
    if (from === to) return 1;
    const fromToUSD = 1 / baseRatesUSD[from];
    return fromToUSD * baseRatesUSD[to];
  }

  /**
   * 生成模拟的历史汇率数据（带真实感波动）
   * @param {string} from - 源货币
   * @param {string} to - 目标货币
   * @param {number} days - 天数
   * @returns {Array<{date: string, rate: number}>}
   */
  function generateHistoricalRates(from, to, days) {
    const currentRate = getRate(from, to);
    const history = [];
    const today = new Date();

    // 合并两种货币的波动率
    const vol =
      ((volatility[from] || 0.2) + (volatility[to] || 0.2)) / 100;

    // 使用确定性种子，保证同一货币对同一天数的结果一致
    const seed = hashCode(`${from}-${to}-${days}`);
    let rng = seededRandom(seed);

    // 从过去到现在逐日生成
    let rate = currentRate * (1 + (rng() - 0.5) * vol * days * 0.3);

    for (let i = days; i >= 0; i--) {
      const date = new Date(today);
      date.setDate(date.getDate() - i);

      // 随机游走 + 均值回归
      const randomShock = (rng() - 0.5) * 2 * vol;
      const meanReversion = (currentRate - rate) * 0.05;
      rate = rate * (1 + randomShock) + meanReversion;

      // 确保汇率为正
      rate = Math.max(rate, currentRate * 0.8);
      rate = Math.min(rate, currentRate * 1.2);

      history.push({
        date: formatDate(date),
        rate: parseFloat(rate.toFixed(6)),
      });
    }

    // 确保最后一天的值接近当前汇率
    history[history.length - 1].rate = currentRate;

    return history;
  }

  /**
   * 计算汇率变化百分比（相比昨天）
   */
  function getDailyChange(from, to) {
    const history = generateHistoricalRates(from, to, 2);
    const yesterday = history[0].rate;
    const today = history[history.length - 1].rate;
    return ((today - yesterday) / yesterday) * 100;
  }

  /**
   * 获取所有货币相对于某一基准货币的汇率和日变化
   */
  function getOverviewRates(baseCurrency) {
    const results = [];
    for (const code of Object.keys(currencies)) {
      if (code === baseCurrency) continue;
      const rate = getRate(baseCurrency, code);
      const change = getDailyChange(baseCurrency, code);
      results.push({
        code,
        ...currencies[code],
        rate,
        change,
      });
    }
    return results;
  }

  // ===== 工具函数 =====

  function formatDate(date) {
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${date.getFullYear()}-${m}-${d}`;
  }

  function hashCode(str) {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = (hash << 5) - hash + char;
      hash |= 0;
    }
    return Math.abs(hash);
  }

  function seededRandom(seed) {
    let s = seed;
    return function () {
      s = (s * 9301 + 49297) % 233280;
      return s / 233280;
    };
  }

  // 公开接口
  return {
    currencies,
    baseRatesUSD,
    getRate,
    generateHistoricalRates,
    getDailyChange,
    getOverviewRates,
  };
})();
