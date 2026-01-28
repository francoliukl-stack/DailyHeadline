/**
 * 汇率计算器 - 主应用逻辑
 * 处理用户交互、汇率转换、图表渲染和多币种速览
 */

(function () {
  "use strict";

  // ===== DOM 元素引用 =====
  const $amount = document.getElementById("amount");
  const $fromCurrency = document.getElementById("fromCurrency");
  const $toCurrency = document.getElementById("toCurrency");
  const $swapBtn = document.getElementById("swapBtn");
  const $resultAmount = document.getElementById("resultAmount");
  const $resultCurrency = document.getElementById("resultCurrency");
  const $rateFrom = document.getElementById("rateFrom");
  const $rateValue = document.getElementById("rateValue");
  const $rateTo = document.getElementById("rateTo");
  const $rateChange = document.getElementById("rateChange");
  const $currencyGrid = document.getElementById("currencyGrid");
  const $baseCurrencyLabel = document.getElementById("baseCurrencyLabel");
  const $updateTime = document.getElementById("updateTime");
  const $statHigh = document.getElementById("statHigh");
  const $statLow = document.getElementById("statLow");
  const $statAvg = document.getElementById("statAvg");
  const $statVolatility = document.getElementById("statVolatility");

  let rateChart = null;
  let currentPeriod = 7;

  // ===== 初始化 =====
  function init() {
    populateCurrencySelects();
    $fromCurrency.value = "USD";
    $toCurrency.value = "CNY";

    bindEvents();
    updateConversion();
    updateChart();
    updateOverview();
    updateTimestamp();

    // 每 30 秒自动刷新一次（模拟实时波动）
    setInterval(() => {
      simulateRateFluctuation();
      updateConversion();
      updateChart();
      updateOverview();
      updateTimestamp();
    }, 30000);
  }

  // ===== 填充货币下拉列表 =====
  function populateCurrencySelects() {
    const currencies = CurrencyData.currencies;
    const optionsHTML = Object.keys(currencies)
      .map((code) => {
        const c = currencies[code];
        return `<option value="${code}">${c.flag} ${code} - ${c.name}</option>`;
      })
      .join("");

    $fromCurrency.innerHTML = optionsHTML;
    $toCurrency.innerHTML = optionsHTML;
  }

  // ===== 绑定事件 =====
  function bindEvents() {
    $amount.addEventListener("input", updateConversion);
    $fromCurrency.addEventListener("change", onCurrencyChange);
    $toCurrency.addEventListener("change", onCurrencyChange);
    $swapBtn.addEventListener("click", swapCurrencies);

    // 周期切换按钮
    document.querySelectorAll(".period-btn").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        document
          .querySelectorAll(".period-btn")
          .forEach((b) => b.classList.remove("active"));
        e.target.classList.add("active");
        currentPeriod = parseInt(e.target.dataset.period);
        updateChart();
      });
    });

    // 键盘快捷键: Enter 触发换算
    $amount.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        updateConversion();
      }
    });
  }

  // ===== 货币变更处理 =====
  function onCurrencyChange() {
    updateConversion();
    updateChart();
    updateOverview();
  }

  // ===== 交换货币 =====
  function swapCurrencies() {
    const temp = $fromCurrency.value;
    $fromCurrency.value = $toCurrency.value;
    $toCurrency.value = temp;
    onCurrencyChange();
  }

  // ===== 执行汇率换算 =====
  function updateConversion() {
    const amount = parseFloat($amount.value) || 0;
    const from = $fromCurrency.value;
    const to = $toCurrency.value;
    const rate = CurrencyData.getRate(from, to);
    const result = amount * rate;
    const change = CurrencyData.getDailyChange(from, to);

    // 更新结果显示
    $resultAmount.textContent = formatNumber(result);
    $resultCurrency.textContent = to;
    $rateFrom.textContent = from;
    $rateTo.textContent = to;
    $rateValue.textContent = formatRate(rate);

    // 更新日变化指示器
    updateChangeIndicator($rateChange, change, from, to);
  }

  // ===== 更新变化指示器 =====
  function updateChangeIndicator(el, change) {
    const absChange = Math.abs(change).toFixed(2);
    if (change > 0.005) {
      el.className = "rate-change up";
      el.innerHTML = `<span class="change-indicator">▲ +${absChange}% 较昨日上涨</span>`;
    } else if (change < -0.005) {
      el.className = "rate-change down";
      el.innerHTML = `<span class="change-indicator">▼ -${absChange}% 较昨日下跌</span>`;
    } else {
      el.className = "rate-change neutral";
      el.innerHTML = `<span class="change-indicator">— 0.00% 较昨日持平</span>`;
    }
  }

  // ===== 更新汇率波动图表 =====
  function updateChart() {
    const from = $fromCurrency.value;
    const to = $toCurrency.value;
    const history = CurrencyData.generateHistoricalRates(
      from,
      to,
      currentPeriod
    );

    const labels = history.map((h) => {
      const parts = h.date.split("-");
      return `${parts[1]}/${parts[2]}`;
    });
    const data = history.map((h) => h.rate);

    // 计算统计数据
    const rates = data;
    const high = Math.max(...rates);
    const low = Math.min(...rates);
    const avg = rates.reduce((a, b) => a + b, 0) / rates.length;
    const volatilityPct = ((high - low) / avg) * 100;

    $statHigh.textContent = formatRate(high);
    $statLow.textContent = formatRate(low);
    $statAvg.textContent = formatRate(avg);
    $statVolatility.textContent = volatilityPct.toFixed(2) + "%";

    // 渐变色
    const isUp = data[data.length - 1] >= data[0];
    const lineColor = isUp ? "#10b981" : "#ef4444";
    const bgColorTop = isUp
      ? "rgba(16, 185, 129, 0.15)"
      : "rgba(239, 68, 68, 0.15)";
    const bgColorBottom = isUp
      ? "rgba(16, 185, 129, 0.01)"
      : "rgba(239, 68, 68, 0.01)";

    if (rateChart) {
      rateChart.destroy();
    }

    const ctx = document.getElementById("rateChart").getContext("2d");
    const gradient = ctx.createLinearGradient(0, 0, 0, 260);
    gradient.addColorStop(0, bgColorTop);
    gradient.addColorStop(1, bgColorBottom);

    rateChart = new Chart(ctx, {
      type: "line",
      data: {
        labels,
        datasets: [
          {
            label: `${from}/${to} 汇率`,
            data,
            borderColor: lineColor,
            backgroundColor: gradient,
            borderWidth: 2.5,
            fill: true,
            tension: 0.35,
            pointRadius: currentPeriod <= 7 ? 4 : currentPeriod <= 30 ? 2 : 0,
            pointHoverRadius: 6,
            pointBackgroundColor: lineColor,
            pointBorderColor: "#fff",
            pointBorderWidth: 2,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: {
          intersect: false,
          mode: "index",
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: "rgba(30, 41, 59, 0.9)",
            titleFont: { size: 13 },
            bodyFont: { size: 14, weight: "bold" },
            padding: 12,
            cornerRadius: 8,
            callbacks: {
              label: function (context) {
                return `汇率: ${formatRate(context.parsed.y)}`;
              },
            },
          },
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: {
              font: { size: 11 },
              color: "#94a3b8",
              maxTicksLimit: currentPeriod <= 7 ? 7 : 10,
            },
          },
          y: {
            grid: {
              color: "rgba(226, 232, 240, 0.5)",
              drawBorder: false,
            },
            ticks: {
              font: { size: 11 },
              color: "#94a3b8",
              callback: function (value) {
                return formatRate(value);
              },
            },
          },
        },
      },
    });
  }

  // ===== 更新多币种速览 =====
  function updateOverview() {
    const base = $fromCurrency.value;
    $baseCurrencyLabel.textContent = `1 ${base}`;

    const overview = CurrencyData.getOverviewRates(base);
    $currencyGrid.innerHTML = overview
      .map((item) => {
        const changeClass =
          item.change > 0.005
            ? "up"
            : item.change < -0.005
            ? "down"
            : "";
        const changeSign = item.change > 0 ? "+" : "";
        const changeText = `${changeSign}${item.change.toFixed(2)}%`;

        return `
        <div class="currency-item">
          <div class="currency-item-left">
            <span class="currency-item-flag">${item.flag}</span>
            <div>
              <div class="currency-item-code">${item.code}</div>
              <div class="currency-item-name">${item.name}</div>
            </div>
          </div>
          <div class="currency-item-right">
            <div class="currency-item-rate">${formatRate(item.rate)}</div>
            <div class="currency-item-change ${changeClass}">${changeText}</div>
          </div>
        </div>
      `;
      })
      .join("");
  }

  // ===== 模拟实时波动 =====
  function simulateRateFluctuation() {
    const rates = CurrencyData.baseRatesUSD;
    for (const code of Object.keys(rates)) {
      if (code === "USD") continue;
      // 微小随机波动 (±0.05%)
      const fluctuation = 1 + (Math.random() - 0.5) * 0.001;
      rates[code] = parseFloat((rates[code] * fluctuation).toFixed(6));
    }
  }

  // ===== 更新时间戳 =====
  function updateTimestamp() {
    const now = new Date();
    const h = String(now.getHours()).padStart(2, "0");
    const m = String(now.getMinutes()).padStart(2, "0");
    const s = String(now.getSeconds()).padStart(2, "0");
    $updateTime.textContent = `${now.getFullYear()}-${String(
      now.getMonth() + 1
    ).padStart(2, "0")}-${String(now.getDate()).padStart(
      2,
      "0"
    )} ${h}:${m}:${s}`;
  }

  // ===== 格式化工具 =====
  function formatNumber(num) {
    if (Math.abs(num) >= 1) {
      return num.toLocaleString("zh-CN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
    }
    return num.toFixed(6);
  }

  function formatRate(rate) {
    if (rate >= 100) return rate.toFixed(2);
    if (rate >= 1) return rate.toFixed(4);
    return rate.toFixed(6);
  }

  // ===== 启动 =====
  document.addEventListener("DOMContentLoaded", init);
})();
