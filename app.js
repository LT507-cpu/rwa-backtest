/**
 * Dashboard v2 極簡高易讀版主控制器（支援繁中／英文雙語切換與深色／亮色主題切換）
 */
(function () {
  "use strict";

  const DATA = window.RWA_DATA;
  const ENG = window.RWAEngine;
  const CH = window.RWAChartsV2;

  const DATES = DATA.panel.map((r) => r.date);
  const MAIN_DCA_START = DATA.params.windows.main.start_date; // 2026-06-30
  const MAIN_LUMP_START = DATA.params.windows.main.lump_sum_date; // 2026-07-01
  const EXT_START = DATA.params.windows.extended.start_date; // 2025-09-02
  const END_DATE = DATA.params.windows.main.end_date; // 2026-11-27

  const I18N = {
    zh: {
      page_title: "代幣化美股 vs. 傳統券商｜總交易成本互動試算 (極簡版 v2)",
      app_title: "代幣化美股 vs. 傳統券商：總交易成本互動試算",
      authors_pill: "115-1 加密貨幣金融專題｜指導老師：顏廣杰 教授｜組員：蔡常緯・林彥均・林川",
      btn_lang: "English",
      btn_theme_light: "亮色模式",
      btn_theme_dark: "深色模式",
      btn_reset: "↺ 恢復論文預設",
      tab_sim: "1. 實拿金額與成本比較",
      tab_scale: "2. 投多少錢該換管道？",
      tab_stress: "3. 壓力測試與價格偏離",
      lbl_how: "投資方式",
      mode_dca: "定期定額（每月買）",
      mode_lump: "單筆一次買",
      lbl_win: "回測期間",
      win_main: "5 個月（四管道）",
      win_ext: "15 個月（三管道）",
      lbl_amt_dca: "每月投入金額",
      lbl_amt_lump: "單筆投入總金額",
      adv_summary: "進階調參（點擊可改扣款日期、自訂起迄日、Firstrade 匯款頻率、國泰整股開關）",
      lbl_start: "進場起算日",
      lbl_end: "期末賣出出金日",
      lbl_dca_day: "每月扣款日",
      opt_dca_1: "每月第 1 個交易日（論文預設）",
      opt_dca_5: "每月 5 日起首個交易日",
      opt_dca_10: "每月 10 日起首個交易日",
      opt_dca_15: "每月 15 日起（月中）",
      opt_dca_20: "每月 20 日起首個交易日",
      opt_dca_last: "每月最後 1 個交易日",
      lbl_ft_freq: "Firstrade 電匯方式",
      opt_ft_3: "每季集中匯款 1 次（實務預設）",
      opt_ft_1: "每個月都直接電匯（付 NT$800/月）",
      opt_ft_6: "每半年集中匯款 1 次",
      opt_ft_99: "期初一次全匯、按月分批買",
      lbl_whole: "國泰單筆整股限制",
      opt_whole_true: "須買滿 1 整股（真實規則）",
      opt_whole_false: "假設單筆也能買碎股",
      chart_fric_title: "錢被誰吃掉了？（五大成本拆解）",
      chart_fric_desc: "條越短代表被扣走的錢越少；滑鼠移上去可看精確明細",
      chart_nav_title: "資產淨值走勢（新台幣）",
      chart_nav_desc: "虛線為零手續費理想基準；點擊下方管道名稱可隱藏／顯示線條",
      sweep_summary: "換別天買，最省的管道會變嗎？（全期間單筆進場測試）",
      sweep_intro: "把這段期間內<strong>每一個開盤日</strong>都當成單筆買進日、統一抱到期末賣出，統計各管道「<strong>最後實拿台幣第 1 名</strong>」的天數佔比：",
      sweep_caption: "上方折線＝該日買進並抱到期末的顯性費用率（線越低越省）；下方彩色橫條＝該日買進時實拿台幣第 1 名的管道（滑鼠移到圖上可看當天明細）。",
      ledger_summary: "展開完整數據明細表與逐筆交易流水帳",
      ledger_title: "逐筆交易與配息流水帳",
      sc_lbl_win: "比較期間",
      sc_lbl_metric: "成本計算口徑",
      sc_metric_pure: "純手續費率（不含漲跌運氣）",
      sc_metric_loss: "總財富損耗（含整股閒置）",
      sc_lbl_budget: "拉動檢視各投入預算的管道排行",
      sc_chart_title: "投入金額從 5 千放大到 150 萬：各管道成本率黃金交叉圖",
      sc_chart_desc: "線越低越省錢；圓點與虛線標示海外券商固定電匯費被稀釋後，正式超車加密管道的門檻",
      st_ctrl_title: "調整假設看結論穩不穩",
      st_ctrl_desc: "一鍵套用常見極端市場情境，或自由拉動滑桿：",
      st_p_base: "論文基準",
      st_p_ft25: "中轉行扣 $25",
      st_p_cex: "幣安休市滑價",
      st_p_gas: "ETH 大塞車",
      st_lbl_target: "測試哪種買法？",
      st_opt_main_dca: "5 個月定期定額（總本金 NT$ 25,000）",
      st_opt_ext_dca: "15 個月定期定額（總本金 NT$ 75,000）",
      st_opt_main_lump: "5 個月單筆投入（NT$ 25,000）",
      st_opt_main_300k: "中大額單筆投入（NT$ 300,000）",
      st_s1: "Firstrade 中轉行多扣費",
      st_s2: "幣安 QQQB 休市滑價",
      st_s3: "UniswapX 報價價差",
      st_s4: "以太坊網路 Gas 擁塞",
      st_chart_title: "總成本率變化（上排淺條＝原本基準，下排彩條＝調整後）",
      st_chart_desc: "一眼確認調整參數後，最省錢的管道有沒有換人",
      trk_title: "鏈上代幣有沒有跟緊美股 QQQ？（454 天每日價格偏離率）",
      trk_desc: "綠線＝幣安 QQQB；橘線＝Ondo QQQon（因股息自動滾入淨值故緩步正偏離）；粉紅點＝美股週末與假日休市",
      footer: "公開實證資料區間：2025/09/02 – 2026/11/27（100% 瀏覽器離線計算，與 Python 回測引擎自動對拍一致）",
    },
    en: {
      page_title: "Tokenized US Stocks vs. Traditional Brokers | Total Cost Simulator",
      app_title: "Tokenized US Stocks vs. Traditional Brokers: Cost Simulator",
      authors_pill: "115-1 Crypto Finance Capstone | Advisor: Prof. 顏廣杰 | Team: 蔡常緯・林彥均・林川",
      btn_lang: "繁體中文",
      btn_theme_light: "Light Mode",
      btn_theme_dark: "Dark Mode",
      btn_reset: "↺ Reset Defaults",
      tab_sim: "1. Net Value & Costs",
      tab_scale: "2. Scale & Breakevens",
      tab_stress: "3. Stress Test & Tracking",
      lbl_how: "Investment Strategy",
      mode_dca: "Monthly DCA",
      mode_lump: "Lump Sum",
      lbl_win: "Backtest Window",
      win_main: "5 Months (4 Channels)",
      win_ext: "15 Months (3 Channels)",
      lbl_amt_dca: "Monthly Amount",
      lbl_amt_lump: "Lump-Sum Amount",
      adv_summary: "Advanced Settings (DCA date, custom dates, wire frequency, whole-share rule)",
      lbl_start: "Start Date",
      lbl_end: "Exit Date",
      lbl_dca_day: "Monthly Buy Day",
      opt_dca_1: "1st trading day of month (Default)",
      opt_dca_5: "1st trading day on/after 5th",
      opt_dca_10: "1st trading day on/after 10th",
      opt_dca_15: "1st trading day on/after 15th",
      opt_dca_20: "1st trading day on/after 20th",
      opt_dca_last: "Last trading day of month",
      lbl_ft_freq: "Firstrade Wire Schedule",
      opt_ft_3: "Quarterly batch wire (Default)",
      opt_ft_1: "Monthly wire (NT$800/mo)",
      opt_ft_6: "Semi-annual batch wire",
      opt_ft_99: "Single upfront wire, buy monthly",
      lbl_whole: "Cathay Whole-Share Rule",
      opt_whole_true: "Whole shares only (Actual rule)",
      opt_whole_false: "Hypothetical fractional shares",
      chart_fric_title: "Where Did the Money Go? (5-Component Friction Breakdown)",
      chart_fric_desc: "Shorter bars mean lower friction; hover for exact breakdown",
      chart_nav_title: "Portfolio Net Value Over Time (TWD)",
      chart_nav_desc: "Dashed line = frictionless benchmark; click legend pills to toggle lines",
      sweep_summary: "Does Changing the Entry Date Flip the Winner? (All-Day Sweep)",
      sweep_intro: "Simulates buying lump-sum on <strong>every single trading day</strong> and holding until exit, counting how often each channel finishes <strong>#1 in net TWD</strong>:",
      sweep_caption: "Lines = explicit fee rate for each entry date (lower is cheaper); bottom color bar = #1 net TWD winner (hover for daily details).",
      ledger_summary: "Full Summary Table & Transaction Ledger",
      ledger_title: "Transaction & Dividend Ledger",
      sc_lbl_win: "Backtest Window",
      sc_lbl_metric: "Cost Metric",
      sc_metric_pure: "Explicit Fee Rate (Excl. Cash Drag)",
      sc_metric_loss: "Total Wealth Loss (Incl. Cash Drag)",
      sc_lbl_budget: "Drag to Inspect Budget Ranking",
      sc_chart_title: "Scale Scan (NT$5k to NT$1.5M): Cost Rate Breakeven Curve",
      sc_chart_desc: "Lower is cheaper; markers indicate thresholds where Firstrade's diluted wire fee beats crypto channels",
      st_ctrl_title: "Sensitivity Stress Controls",
      st_ctrl_desc: "Apply preset stress scenarios or adjust sliders below:",
      st_p_base: "Baseline",
      st_p_ft25: "Intermediary $25",
      st_p_cex: "Off-Hours Slippage",
      st_p_gas: "ETH Congestion",
      st_lbl_target: "Target Scenario",
      st_opt_main_dca: "5-Mo DCA (Total NT$ 25,000)",
      st_opt_ext_dca: "15-Mo DCA (Total NT$ 75,000)",
      st_opt_main_lump: "5-Mo Lump Sum (NT$ 25,000)",
      st_opt_main_300k: "Mid-Large Lump Sum (NT$ 300,000)",
      st_s1: "Firstrade Intermediary Fee",
      st_s2: "Binance QQQB Off-Hours Slippage",
      st_s3: "UniswapX Quote Spread",
      st_s4: "Ethereum L1 Gas Congestion",
      st_chart_title: "Total Cost Rate Shift (Top Gray = Baseline, Bottom Color = Stressed)",
      st_chart_desc: "Check at a glance whether rankings flip under stress",
      trk_title: "Do Tokenized Stocks Track QQQ? (454-Day Tracking Deviation)",
      trk_desc: "Green = Binance QQQB; Orange = Ondo QQQon (accrual dividend drift); Pink dots = US market closed (weekends & holidays)",
      footer: "Public empirical window: 2025/09/02 – 2026/11/27 (100% client-side calculation, verified 1:1 against Python backtest engine)",
    },
  };

  const st = {
    lang: "zh",
    theme: "dark",
    tab: "p-sim",
    sim: {
      mode: "dca",
      win: "main",
      startDate: MAIN_DCA_START,
      endDate: END_DATE,
      amountTwd: 5000,
      dcaDay: 1,
      ftFreq: 3,
      wholeShare: true,
      hiddenNav: new Set(),
      ledgerKey: "cathay",
      lastRes: null,
    },
    scale: {
      win: "main",
      metric: "pure_fee_rate_pct",
      amt: 300000,
      lastData: null,
    },
    stress: {
      target: "main_dca",
      ftUsd: 0,
      cexSlipPct: 0,
      uxPropPct: 0.234,
      gasGwei: 0,
    },
  };

  const $ = (id) => document.getElementById(id);
  const t = (k) => (I18N[st.lang] && I18N[st.lang][k]) || I18N.zh[k] || k;
  const isEn = () => st.lang === "en";

  function applyStaticI18n() {
    document.documentElement.lang = isEn() ? "en" : "zh-Hant";
    document.title = t("page_title");
    CH.setLang(st.lang);

    document.querySelectorAll("[data-i18n]").forEach((el) => {
      el.textContent = t(el.dataset.i18n);
    });
    document.querySelectorAll("[data-i18n-html]").forEach((el) => {
      el.innerHTML = t(el.dataset.i18nHtml);
    });

    $("btn-lang").textContent = t("btn_lang");
    $("btn-theme").textContent = st.theme === "light" ? t("btn_theme_dark") : t("btn_theme_light");
  }

  function translateFeeNote(note) {
    if (!isEn() || !note) return note || "";
    return String(note)
      .replace(/無摩擦基準買進/g, "Benchmark buy")
      .replace(/無摩擦基準賣出/g, "Benchmark exit")
      .replace(/國泰數位換匯/g, "Cathay digital FX")
      .replace(/定期定額/g, "DCA")
      .replace(/單筆買進/g, "Lump-sum buy")
      .replace(/全額賣出/g, "Full exit")
      .replace(/剩餘現金/g, "idle cash")
      .replace(/整股/g, "whole sh.")
      .replace(/手續費/g, "fee")
      .replace(/預扣稅/g, "withholding tax")
      .replace(/現金股息/g, "cash dividend")
      .replace(/自動再投資/g, "DRIP")
      .replace(/電匯匯出/g, "Wire out")
      .replace(/期末電匯出金/g, "Exit wire")
      .replace(/解款費/g, "inward fee")
      .replace(/中轉行/g, "intermediary")
      .replace(/規費/g, "SEC fee")
      .replace(/增發單位/g, "unit rebase")
      .replace(/期初購置/g, "Initial")
      .replace(/Gas 預備金/g, "ETH gas reserve")
      .replace(/提幣費/g, "withdrawal fee")
      .replace(/報價價差/g, "quote spread")
      .replace(/滑價/g, "slippage")
      .replace(/台幣出金/g, "TWD withdrawal")
      .replace(/買進/g, "Buy")
      .replace(/賣出/g, "Sell");
  }

  function plainReasonTag(ch, isChamp, mode) {
    if (isEn()) {
      if (isChamp) {
        if (ch.channel_key === "cathay") {
          if (mode === "dca") return "US$0.1/order with no wire fees — lowest cost for small DCA";
          const cd = ch.notes.cash_drag_twd_component || 0;
          if (cd < -20) return `Flat US$3 fee; ${ch.notes.idle_cash_pct}% idle cash cushioned ${CH.fmtIntTwd(Math.abs(cd))} in bear market`;
          return "Flat US$3 fee with zero international wire cost";
        }
        if (ch.channel_key === "cex_qqqb") return "~0.30% proportional fee with fractional shares and zero cash drag";
        if (ch.channel_key === "dex_qqqon") return "Fractional shares avoid whole-share cash drag in bull market";
        return "Large principal dilutes fixed wire fee; $0 commission + DRIP wins";
      }
      if (ch.channel_key === "cathay") {
        const cd = ch.notes.cash_drag_twd_component || 0;
        if (mode === "lump" && cd > 100) {
          return `Whole-share rule leaves ${ch.notes.idle_cash_pct}% idle cash, missing ${CH.fmtIntTwd(cd)} upside`;
        }
        return "Flat US$3/trade with no cross-border wire fees";
      }
      if (ch.channel_key === "cex_qqqb") {
        return "No wire fee and low orderbook slippage; close to #1";
      }
      if (ch.channel_key === "dex_qqqon") {
        return `UniswapX implicit quote spread cost ${CH.fmtIntTwd(ch.spread_slippage_twd)}`;
      }
      return `Cross-border wire in/out fees cost ${CH.fmtIntTwd(ch.fx_remittance_twd)}`;
    }

    if (isChamp) {
      if (ch.channel_key === "cathay") {
        if (mode === "dca") return "定期定額每筆僅 US$0.1 且免電匯費，小額成本最低";
        const cd = ch.notes.cash_drag_twd_component || 0;
        if (cd < -20) return `均一價 US$3；空頭留 ${ch.notes.idle_cash_pct}% 現金緩衝減少虧損 ${CH.fmtIntTwd(Math.abs(cd))}`;
        return "單筆均一價 US$3 且免跨境電匯，實拿金額最高";
      }
      if (ch.channel_key === "cex_qqqb") return "雙邊比例費僅約 0.30% 且支援碎股，無閒置現金損耗";
      if (ch.channel_key === "dex_qqqon") return "支援碎股免整股閒置，多頭下實拿高於整股門檻";
      return "大額本金稀釋固定電匯費，0 佣金與股息再投資勝出";
    }
    if (ch.channel_key === "cathay") {
      const cd = ch.notes.cash_drag_twd_component || 0;
      if (mode === "lump" && cd > 100) {
        return `限買整股留 ${ch.notes.idle_cash_pct}% 閒置現金，多頭錯失漲幅 ${CH.fmtIntTwd(cd)}`;
      }
      return "買賣均一價 US$3，無跨境電匯負擔";
    }
    if (ch.channel_key === "cex_qqqb") {
      return "免電匯費且盤口滑價低，與第 1 名差距極小";
    }
    if (ch.channel_key === "dex_qqqon") {
      return `UniswapX 隱性報價價差共耗損 ${CH.fmtIntTwd(ch.spread_slippage_twd)}`;
    }
    return `跨境匯出與期末出金電匯費共耗損 ${CH.fmtIntTwd(ch.fx_remittance_twd)}`;
  }

  function initSelects() {
    $("sel-start").innerHTML = DATES.slice(0, -1).map((d) => `<option value="${d}">${d}</option>`).join("");
    $("sel-end").innerHTML = DATES.slice(1).map((d) => `<option value="${d}">${d}</option>`).join("");
    $("sel-start").value = st.sim.startDate;
    $("sel-end").value = st.sim.endDate;
  }

  function syncSimAmountUI() {
    const rng = $("rng-amt");
    const pills = $("quick-pills");
    if (st.sim.mode === "dca") {
      $("lbl-amt-title").textContent = t("lbl_amt_dca");
      rng.min = 1000;
      rng.max = 50000;
      rng.step = 1000;
      const list = [3000, 5000, 10000, 20000];
      pills.innerHTML = list
        .map((v) => {
          const lbl = isEn()
            ? `${v / 1000}k/mo`
            : `每月 ${v >= 10000 ? v / 10000 + "萬" : v / 1000 + "千"}`;
          return `<button type="button" class="q-pill ${st.sim.amountTwd === v ? "active" : ""}" data-v="${v}">${lbl}</button>`;
        })
        .join("");
      $("wrap-dca-day").style.display = "block";
      $("wrap-ft-freq").style.display = "block";
      $("wrap-cathay-whole").style.display = "none";
    } else {
      $("lbl-amt-title").textContent = t("lbl_amt_lump");
      rng.min = 5000;
      rng.max = 1000000;
      rng.step = 5000;
      const list = [25000, 60000, 75000, 300000, 1000000];
      pills.innerHTML = list
        .map((v) => {
          const lbl = isEn() ? CH.fmtCompactAmt(v) : `${v / 10000}萬`;
          return `<button type="button" class="q-pill ${st.sim.amountTwd === v ? "active" : ""}" data-v="${v}">${lbl}</button>`;
        })
        .join("");
      $("wrap-dca-day").style.display = "none";
      $("wrap-ft-freq").style.display = "none";
      $("wrap-cathay-whole").style.display = "block";
    }
    rng.value = st.sim.amountTwd;
    $("lbl-amt-val").textContent = CH.fmtIntTwd(st.sim.amountTwd);

    pills.querySelectorAll(".q-pill").forEach((b) => {
      b.onclick = () => {
        st.sim.amountTwd = Number(b.dataset.v);
        syncSimAmountUI();
        renderSim();
      };
    });
  }

  function renderSim() {
    if (st.sim.startDate >= st.sim.endDate) {
      const idx = DATES.indexOf(st.sim.startDate);
      st.sim.endDate = DATES[Math.min(DATES.length - 1, idx + 1)];
      $("sel-end").value = st.sim.endDate;
    }

    const isStdMainDca = st.sim.mode === "dca" && st.sim.startDate === MAIN_DCA_START && st.sim.endDate === END_DATE;
    const isPaperExact =
      (st.sim.mode === "dca" && st.sim.amountTwd === 5000) ||
      (st.sim.mode === "lump" &&
        ((st.sim.startDate === MAIN_LUMP_START && st.sim.amountTwd === 25000) ||
          (st.sim.startDate === EXT_START && st.sim.amountTwd === 75000)));

    const res = ENG.runScenario(DATA, {
      mode: st.sim.mode,
      windowName: st.sim.win,
      startDate: st.sim.startDate,
      endDate: st.sim.endDate,
      dcaStartYm: isStdMainDca ? "2026-07" : st.sim.startDate.slice(0, 7),
      dcaEndYm: st.sim.endDate.slice(0, 7),
      dcaDayRule: st.sim.dcaDay,
      amountTwd: st.sim.amountTwd,
      ftGroupSize: st.sim.ftFreq,
      lumpEntryDate: st.sim.startDate,
      includeFtMonthlyControl: false,
      useOrderbookWalk: !isPaperExact,
      overrides: { cathayWholeShareOnly: st.sim.wholeShare },
    });
    st.sim.lastRes = res;

    const tv = CH.themeVars();
    const sorted = [...res.channels].sort((a, b) => b.final_twd_net - a.final_twd_net);
    const best = sorted[0];
    const worst = sorted[sorted.length - 1];
    const diffWorst = best.final_twd_net - worst.final_twd_net;

    // 1. 一句話白話結論
    if (isEn()) {
      $("sim-takeaway").innerHTML = `
        <div>
          Total Invested <span class="num">${CH.fmtIntTwd(res.benchmark.total_invested_twd)}</span>:
          <strong>${CH.shortName(best.channel_key)}</strong> nets the most (<span class="num">${CH.fmtIntTwd(best.final_twd_net)}</span>),
          beating last place by <span class="num">${CH.fmtIntTwd(diffWorst)}</span>.
        </div>
        <div class="takeaway-sub num">
          Window: ${res.startDate.replace(/-/g, "/")} → ${res.endDate.replace(/-/g, "/")} | Benchmark: ${CH.fmtIntTwd(res.benchmark.final_twd_net)} (${res.benchmark.net_return_pct >= 0 ? "+" : ""}${res.benchmark.net_return_pct.toFixed(1)}%)
        </div>
      `;
    } else {
      $("sim-takeaway").innerHTML = `
        <div>
          總投入 <span class="num">${CH.fmtIntTwd(res.benchmark.total_invested_twd)}</span>：
          <strong>${CH.shortName(best.channel_key)}</strong> 實拿最多（<span class="num">${CH.fmtIntTwd(best.final_twd_net)}</span>），
          較最後一名多領回 <span class="num">${CH.fmtIntTwd(diffWorst)}</span>。
        </div>
        <div class="takeaway-sub num">
          期間：${res.startDate.replace(/-/g, "/")} → ${res.endDate.replace(/-/g, "/")}｜理想無摩擦基準：${CH.fmtIntTwd(res.benchmark.final_twd_net)} (${res.benchmark.net_return_pct >= 0 ? "+" : ""}${res.benchmark.net_return_pct.toFixed(1)}%)
        </div>
      `;
    }

    // 2. 四張大字整數卡片
    const maxRate = Math.max(3, ...sorted.map((c) => Math.abs(c.total_cost_rate_pct)));
    const simCardsEl = $("sim-cards");
    simCardsEl.className = `cards-grid ${sorted.length === 4 ? "cols-4" : "cols-3"}`;
    simCardsEl.innerHTML = sorted
      .map((c, idx) => {
        const col = tv.ch[c.channel_key] || tv.ch.cathay;
        const barPct = Math.min(100, Math.max(4, (Math.max(0, c.total_cost_rate_pct) / maxRate) * 100));
        const up = c.net_return_pct >= 0;
        let displayTitle = CH.shortName(c.channel_key);
        if (c.channel_key === "firstrade_quarterly" && st.sim.ftFreq === 1) {
          displayTitle = CH.shortName("firstrade_monthly");
        }
        const rankTxt = isEn() ? `#${idx + 1}` : `第 ${idx + 1} 名`;
        const heroLbl = isEn() ? "Final Net Exit Value (TWD)" : "期末出金實拿台幣";
        const costLbl = isEn() ? "Total Friction" : "總摩擦成本";
        const hoverTip = isEn()
          ? `Exact Net ${CH.fmtExactTwd(c.final_twd_net)} | Exact Friction ${CH.fmtExactTwd(c.total_friction_twd)}`
          : `滑鼠提示：精確淨值 ${CH.fmtExactTwd(c.final_twd_net)}｜精確摩擦 ${CH.fmtExactTwd(c.total_friction_twd)}`;

        return `
          <div class="ch-card ${idx === 0 ? "winner" : ""}" title="${hoverTip}">
            <div class="card-head">
              <div class="ch-title">
                <span class="dot" style="background:${col}"></span>
                <span>${displayTitle}</span>
              </div>
              <span class="rank-badge ${idx === 0 ? "first" : ""}">${rankTxt}</span>
            </div>

            <div class="hero-money-label">${heroLbl}</div>
            <div class="hero-money-row">
              <div class="hero-money num">${CH.fmtIntTwd(c.final_twd_net)}</div>
              <span class="ret-pill num ${up ? "up" : "down"}">${up ? "+" : ""}${c.net_return_pct.toFixed(1)}%</span>
            </div>

            <div class="cost-line">
              <span style="color:var(--text-muted)">${costLbl}</span>
              <strong class="num">${CH.fmtIntTwd(c.total_friction_twd)} (${c.total_cost_rate_pct.toFixed(2)}%)</strong>
            </div>
            <div class="cost-bar-track">
              <div class="cost-bar-fill" style="width:${barPct}%;background:${col}"></div>
            </div>

            <div class="plain-tag">${plainReasonTag(c, idx === 0, st.sim.mode)}</div>
          </div>
        `;
      })
      .join("");

    // 3. 兩張核心大圖
    CH.drawFrictionBars($("cv-friction"), res.channels);
    $("leg-friction").innerHTML = tv.fr
      .map((m) => `<span class="leg-pill" style="cursor:default"><span class="leg-box" style="background:${m.color}"></span>${m.label}</span>`)
      .join("");

    CH.drawNavLines($("cv-nav"), res.benchmark, res.channels, st.sim.hiddenNav);
    const navList = [res.benchmark, ...res.channels];
    $("leg-nav").innerHTML = navList
      .map(
        (s) =>
          `<span class="leg-pill ${st.sim.hiddenNav.has(s.channel_key) ? "off" : ""}" data-k="${s.channel_key}"><span class="leg-box" style="background:${tv.ch[s.channel_key]}"></span>${CH.shortName(s.channel_key)}</span>`
      )
      .join("");
    $("leg-nav").querySelectorAll(".leg-pill").forEach((el) => {
      el.onclick = () => {
        const k = el.dataset.k;
        if (st.sim.hiddenNav.has(k)) st.sim.hiddenNav.delete(k);
        else if (st.sim.hiddenNav.size < navList.length - 1) st.sim.hiddenNav.add(k);
        renderSim();
      };
    });

    // 4. 若進場日勝率抽屜已展開則同步更新
    if ($("drawer-sweep").open) renderSweepInsideDrawer();

    // 5. 收合抽屜內的簡潔明細表與流水帳
    const thSum = isEn()
      ? ["Channel", "Invested", "Final Net TWD", "Return", "FX & Wire", "Trading Fees", "Transfer & Gas", "Spread/Slip", "Tax & Drag", "Total Friction", "Cost Rate"]
      : ["管道名稱", "總投入", "期末實拿台幣", "報酬率", "換匯與電匯", "平台手續費", "轉帳與 Gas", "價差與滑價", "股息稅與閒置", "總摩擦成本", "總成本率"];

    $("tbl-summary").innerHTML = `
      <thead>
        <tr>${thSum.map((h) => `<th>${h}</th>`).join("")}</tr>
      </thead>
      <tbody>
        ${[res.benchmark, ...sorted]
          .map(
            (r) => `<tr>
            <td style="font-weight:700;color:${tv.ch[r.channel_key]}">● ${CH.shortName(r.channel_key)}</td>
            <td>${CH.fmtIntTwd(r.total_invested_twd)}</td>
            <td style="font-weight:800">${CH.fmtExactTwd(r.final_twd_net)}</td>
            <td>${r.net_return_pct >= 0 ? "+" : ""}${r.net_return_pct.toFixed(2)}%</td>
            <td>${CH.fmtIntTwd(r.fx_remittance_twd)}</td>
            <td>${CH.fmtIntTwd(r.trading_platform_twd)}</td>
            <td>${CH.fmtIntTwd(r.transfer_gas_twd)}</td>
            <td>${CH.fmtIntTwd(r.spread_slippage_twd)}</td>
            <td>${CH.fmtIntTwd(r.dividend_tax_drag_twd)}</td>
            <td style="font-weight:700">${CH.fmtExactTwd(r.total_friction_twd)}</td>
            <td style="font-weight:700">${r.total_cost_rate_pct.toFixed(2)}%</td>
          </tr>`
          )
          .join("")}
      </tbody>
    `;

    const keys = res.channels.map((c) => c.channel_key);
    if (!keys.includes(st.sim.ledgerKey)) st.sim.ledgerKey = keys[0];
    $("sel-ledger").innerHTML = res.channels
      .map((c) => `<option value="${c.channel_key}" ${c.channel_key === st.sim.ledgerKey ? "selected" : ""}>${CH.shortName(c.channel_key)}</option>`)
      .join("");
    renderLedger();
  }

  function renderLedger() {
    const res = st.sim.lastRes;
    if (!res) return;
    const ch = res.channels.find((c) => c.channel_key === st.sim.ledgerKey) || res.channels[0];
    const thLed = isEn()
      ? ["Date", "Action", "TWD Flow", "Price (USD)", "Units Δ", "Fee", "Notes"]
      : ["日期", "動作", "台幣收支", "成交價 (USD)", "股數／顆數變動", "當筆費用", "白話說明"];

    $("tbl-ledger").innerHTML = `
      <thead>
        <tr>
          <th>${thLed[0]}</th>
          <th style="text-align:left">${thLed[1]}</th>
          <th>${thLed[2]}</th>
          <th>${thLed[3]}</th>
          <th>${thLed[4]}</th>
          <th>${thLed[5]}</th>
          <th style="text-align:left">${thLed[6]}</th>
        </tr>
      </thead>
      <tbody>
        ${ch.ledger
          .map(
            (e) => `<tr>
            <td>${e.date}</td>
            <td style="text-align:left;font-weight:700">${e.event}</td>
            <td>${e.twd_flow === 0 ? "—" : CH.fmtIntTwd(e.twd_flow)}</td>
            <td>${e.price_usd ? "$" + Number(e.price_usd).toFixed(2) : "—"}</td>
            <td>${e.units_delta ? (e.units_delta > 0 ? "+" : "") + Number(e.units_delta).toFixed(4) : "—"}</td>
            <td>${e.fee_twd !== undefined ? CH.fmtIntTwd(e.fee_twd) : "—"}</td>
            <td style="text-align:left;white-space:normal;min-width:240px;color:var(--text-sub)">${translateFeeNote(e.fee_note)}</td>
          </tr>`
          )
          .join("")}
      </tbody>
    `;
  }

  function renderSweepInsideDrawer() {
    const res = st.sim.lastRes;
    if (!res) return;
    const tv = CH.themeVars();
    const totalAmt = st.sim.mode === "dca" ? st.sim.amountTwd * res.buyDates.length : st.sim.amountTwd;
    const sw = ENG.runEntryDaySweep(DATA, {
      startDate: st.sim.startDate,
      endDate: st.sim.endDate,
      amountTwd: totalAmt,
      overrides: { cathayWholeShareOnly: st.sim.wholeShare },
    });

    const keys = Object.keys(sw.series[0].channels);
    const sweepCardsEl = $("sweep-cards");
    sweepCardsEl.className = `cards-grid ${keys.length === 4 ? "cols-4" : "cols-3"}`;
    sweepCardsEl.innerHTML = keys
      .map((k) => {
        const w = sw.winCountsNet[k] || 0;
        const pct = ((w / sw.totalTestedDays) * 100).toFixed(1);
        const daysLbl = isEn() ? `(${w}/${sw.totalTestedDays} days #1)` : `(${w}/${sw.totalTestedDays} 天奪冠)`;
        return `
          <div class="ch-card" style="padding:14px 16px">
            <div class="ch-title"><span class="dot" style="background:${tv.ch[k]}"></span>${CH.shortName(k)}</div>
            <div class="hero-money num" style="font-size:23px">${pct}% <span style="font-size:12.5px;color:var(--text-muted);font-weight:600">${daysLbl}</span></div>
          </div>
        `;
      })
      .join("");
    CH.drawSweepSimple($("cv-sweep"), sw);
  }

  /* ==================== 分頁 2：投多少錢該換管道？ ==================== */
  function renderScale() {
    const tv = CH.themeVars();
    const startDate = st.scale.win === "main" ? MAIN_LUMP_START : EXT_START;
    const sc = ENG.runScaleCurve(DATA, { startDate, endDate: END_DATE });
    st.scale.lastData = sc;

    const cDex = sc.crossovers.ft_vs_dex_pure;
    const cCex = sc.crossovers.ft_vs_cex_pure;

    if (isEn()) {
      $("scale-cards").innerHTML = `
        <div class="ch-card">
          <div class="ch-title" style="color:${tv.ch.cathay}">Small Lump Sum (≤ NT$125k)</div>
          <div class="hero-money" style="font-size:22px">${st.scale.win === "main" ? "Binance CEX or Cathay" : "Cathay Sub-broker"}</div>
          <div class="plain-tag">Avoids the NT$800 wire floor; note Cathay's 1-share minimum (~NT$20k/share)</div>
        </div>
        <div class="ch-card winner">
          <div class="ch-title" style="color:${tv.ch.dex_qqqon}">Breakeven 1: Beats Web3 DEX</div>
          <div class="hero-money num" style="font-size:24px">${cDex ? "≥ " + CH.fmtIntTwd(cDex.amount_twd) : "—"}</div>
          <div class="plain-tag">Above this ticket size, Firstrade's diluted wire fee beats UniswapX's proportional spread</div>
        </div>
        <div class="ch-card">
          <div class="ch-title" style="color:${tv.ch.cex_qqqb}">Breakeven 2: Beats Binance CEX</div>
          <div class="hero-money num" style="font-size:24px">${st.scale.win === "main" && cCex ? "≥ " + CH.fmtIntTwd(cCex.amount_twd) : "No QQQB in 15-Mo"}</div>
          <div class="plain-tag">${st.scale.win === "main" ? "Above NT$1.135M, Binance OB slippage rises while Firstrade's $0 commission wins" : "Extended 15-month window compares Cathay, Firstrade, and Web3 QQQon"}</div>
        </div>
      `;
    } else {
      $("scale-cards").innerHTML = `
        <div class="ch-card">
          <div class="ch-title" style="color:${tv.ch.cathay}">小額單筆（12.5 萬以下）</div>
          <div class="hero-money" style="font-size:23px">${st.scale.win === "main" ? "選 幣安 CEX 或 國泰" : "選 國泰複委託"}</div>
          <div class="plain-tag">免付 NT$800 跨境電匯固定門檻；國泰單筆須留意湊滿 1 股（約台幣 2 萬出頭）</div>
        </div>
        <div class="ch-card winner">
          <div class="ch-title" style="color:${tv.ch.dex_qqqon}">黃金交叉 1：超車 Web3 錢包</div>
          <div class="hero-money num" style="font-size:25px">${cDex ? CH.fmtIntTwd(cDex.amount_twd) + " 起" : "—"}</div>
          <div class="plain-tag">投入超過此金額後，Firstrade 固定電匯費率比 UniswapX 比例價差更低</div>
        </div>
        <div class="ch-card">
          <div class="ch-title" style="color:${tv.ch.cex_qqqb}">黃金交叉 2：超車 幣安 CEX</div>
          <div class="hero-money num" style="font-size:25px">${st.scale.win === "main" && cCex ? CH.fmtIntTwd(cCex.amount_twd) + " 起" : "15 個月區間無 QQQB"}</div>
          <div class="plain-tag">${st.scale.win === "main" ? "突破 113.5 萬後，幣安訂單簿大單滑價上升，Firstrade 0 佣金正式勝出" : "延伸 15 個月區間主要比較國泰、Firstrade 與 Web3 QQQon"}</div>
        </div>
      `;
    }

    CH.drawScaleCurve($("cv-scale"), sc, st.scale.metric, st.scale.amt);
    $("leg-scale").innerHTML = Object.keys(sc.points[0].channels)
      .map((k) => `<span class="leg-pill" style="cursor:default"><span class="leg-box" style="background:${tv.ch[k]}"></span>${CH.shortName(k)}</span>`)
      .join("");

    renderScaleDetail(startDate);
  }

  function renderScaleDetail(startDate) {
    const tv = CH.themeVars();
    const amt = st.scale.amt;
    $("lbl-sc-amt").textContent = CH.fmtIntTwd(amt);
    $("sc-table-title").textContent = isEn()
      ? `Cost Ranking for a ${CH.fmtIntTwd(amt)} Lump-Sum Investment`
      : `單筆投入 ${CH.fmtIntTwd(amt)} 時，各管道花費從最省到最貴排行`;

    const sim = ENG.runScenario(DATA, {
      mode: "lump",
      startDate,
      endDate: END_DATE,
      lumpEntryDate: startDate,
      amountTwd: amt,
      useOrderbookWalk: true,
    });

    const sorted = [...sim.channels].sort((a, b) => a.pure_fee_rate_pct - b.pure_fee_rate_pct);
    const thSc = isEn()
      ? ["Rank & Channel", "Explicit Fee", "Explicit Fee Rate", "Cash Drag Cost", "Final Net TWD", "Notes"]
      : ["排行與管道", "實際付出的手續費", "純手續費率", "整股閒置機會成本", "期末實拿台幣", "白話備註"];

    $("tbl-scale").innerHTML = `
      <thead>
        <tr>
          <th>${thSc[0]}</th>
          <th>${thSc[1]}</th>
          <th>${thSc[2]}</th>
          <th>${thSc[3]}</th>
          <th>${thSc[4]}</th>
          <th style="text-align:left">${thSc[5]}</th>
        </tr>
      </thead>
      <tbody>
        ${sorted
          .map((r, i) => {
            const cd = r.notes.cash_drag_twd_component || 0;
            let note;
            if (isEn()) {
              note = "Fractional shares — 100% capital invested";
              if (r.channel_key === "cathay") note = `Bought ${r.notes.whole_shares_bought} whole sh., ${r.notes.idle_cash_pct}% idle cash`;
              else if (r.channel_key === "firstrade") note = "Single wire fixed fee diluted by principal";
              else if (r.channel_key === "cex_qqqb") note = "Includes empirical 100-level orderbook slippage";
              else if (r.channel_key === "dex_qqqon") note = "Proportional quote spread scales with order size";
            } else {
              note = "支援碎股，資金 100% 投入";
              if (r.channel_key === "cathay") note = `買進 ${r.notes.whole_shares_bought} 整股，剩餘 ${r.notes.idle_cash_pct}% 現金放交割戶`;
              else if (r.channel_key === "firstrade") note = "單次電匯固定費已被本金稀釋";
              else if (r.channel_key === "cex_qqqb") note = "含真實 100 檔訂單簿吃單滑價";
              else if (r.channel_key === "dex_qqqon") note = "比例報價價差隨金額放大而變貴";
            }

            return `<tr>
              <td style="font-weight:800;color:${tv.ch[r.channel_key]}">#${i + 1} ${CH.shortName(r.channel_key)}</td>
              <td>${CH.fmtIntTwd(r.pure_fee_twd)}</td>
              <td style="font-weight:800">${r.pure_fee_rate_pct.toFixed(2)}%</td>
              <td>${Math.abs(cd) < 1 ? "NT$ 0" : CH.fmtIntTwd(cd)}</td>
              <td style="font-weight:800">${CH.fmtIntTwd(r.final_twd_net)}</td>
              <td style="text-align:left;color:var(--text-sub)">${note}</td>
            </tr>`;
          })
          .join("")}
      </tbody>
    `;
  }

  /* ==================== 分頁 3：壓力測試與價格偏離 ==================== */
  function buildStressOpts(ov) {
    const tKey = st.stress.target;
    if (tKey === "main_dca") {
      return { mode: "dca", startDate: MAIN_DCA_START, endDate: END_DATE, dcaStartYm: "2026-07", dcaEndYm: "2026-11", amountTwd: 5000, ftGroupSize: 3, includeFtMonthlyControl: false, overrides: ov };
    }
    if (tKey === "ext_dca") {
      return { mode: "dca", startDate: EXT_START, endDate: END_DATE, dcaStartYm: "2025-09", dcaEndYm: "2026-11", amountTwd: 5000, ftGroupSize: 3, includeFtMonthlyControl: false, overrides: ov };
    }
    if (tKey === "main_lump") {
      return { mode: "lump", startDate: MAIN_LUMP_START, endDate: END_DATE, lumpEntryDate: MAIN_LUMP_START, amountTwd: 25000, overrides: ov };
    }
    return { mode: "lump", startDate: MAIN_LUMP_START, endDate: END_DATE, lumpEntryDate: MAIN_LUMP_START, amountTwd: 300000, useOrderbookWalk: true, overrides: ov };
  }

  function renderStress() {
    const s = st.stress;
    $("v-ft").textContent = `US$ ${s.ftUsd}`;
    $("v-cex").textContent = s.cexSlipPct === 0 ? (isEn() ? "Live OB" : "實測盤口") : `${s.cexSlipPct.toFixed(2)}%`;
    $("v-ux").textContent = `${s.uxPropPct.toFixed(2)}%`;
    $("v-gas").textContent = s.gasGwei === 0 ? (isEn() ? "Historical" : "歷史實測") : `${s.gasGwei} Gwei`;

    const ov = {
      ftIntermediaryUsd: s.ftUsd,
      cexSlipBuy: s.cexSlipPct > 0 ? s.cexSlipPct / 100 : undefined,
      cexSlipSell: s.cexSlipPct > 0 ? s.cexSlipPct / 100 : undefined,
      uxPropRate: s.uxPropPct / 100,
      gasGweiOverride: s.gasGwei > 0 ? s.gasGwei : null,
    };

    const baseRes = ENG.runScenario(DATA, buildStressOpts({}));
    const strRes = ENG.runScenario(DATA, buildStressOpts(ov));

    const bChamp = [...baseRes.channels].sort((a, b) => b.final_twd_net - a.final_twd_net)[0];
    const sChamp = [...strRes.channels].sort((a, b) => b.final_twd_net - a.final_twd_net)[0];
    const same = bChamp.channel_key === sChamp.channel_key;

    if (isEn()) {
      $("stress-banner").innerHTML = same
        ? `<div><strong>Robust Result:</strong> Even under stress, <strong>${CH.shortName(sChamp.channel_key)}</strong> remains #1.</div>`
        : `<div><strong>Ranking Flipped:</strong> Under stress, #1 shifts from ${CH.shortName(bChamp.channel_key)} to <strong>${CH.shortName(sChamp.channel_key)}</strong>.</div>`;
    } else {
      $("stress-banner").innerHTML = same
        ? `<div><strong>結論穩健：</strong>即使套用壓力條件，最省錢第 1 名依然是 <strong>${CH.shortName(sChamp.channel_key)}</strong>。</div>`
        : `<div><strong>排名翻轉：</strong>在極端壓力下，第 1 名由 ${CH.shortName(bChamp.channel_key)} 變為 <strong>${CH.shortName(sChamp.channel_key)}</strong>。</div>`;
    }

    CH.drawStressBars($("cv-stress"), baseRes.channels, strRes.channels);

    const scStr = ENG.runScaleCurve(DATA, { startDate: MAIN_LUMP_START, endDate: END_DATE, overrides: ov });
    const c1 = scStr.crossovers.ft_vs_dex_pure;
    const c2 = scStr.crossovers.ft_vs_cex_pure;
    if (isEn()) {
      $("stress-cross-note").innerHTML =
        `Under these settings: Firstrade beats Web3 DEX at <strong class="num">${c1 ? CH.fmtIntTwd(c1.amount_twd) : "> NT$1.5M"}</strong> | ` +
        `beats Binance CEX at <strong class="num">${c2 ? CH.fmtIntTwd(c2.amount_twd) : "> NT$1.5M"}</strong>`;
    } else {
      $("stress-cross-note").innerHTML =
        `在此設定下，Firstrade 超車 Web3 錢包門檻為 <strong class="num">${c1 ? CH.fmtIntTwd(c1.amount_twd) : "＞150萬"}</strong>｜` +
        `超車幣安 CEX 門檻為 <strong class="num">${c2 ? CH.fmtIntTwd(c2.amount_twd) : "＞150萬"}</strong>`;
    }

    CH.drawTrackingSimple($("cv-tracking"), DATA.calendar);
  }

  function redrawCurrentTab() {
    if (st.tab === "p-sim") renderSim();
    else if (st.tab === "p-scale") renderScale();
    else if (st.tab === "p-stress") renderStress();
  }

  function bindAll() {
    // 中英文一鍵切換
    $("btn-lang").onclick = () => {
      st.lang = st.lang === "zh" ? "en" : "zh";
      applyStaticI18n();
      syncSimAmountUI();
      redrawCurrentTab();
    };

    // 亮色／深色主題一鍵切換
    $("btn-theme").onclick = () => {
      st.theme = st.theme === "dark" ? "light" : "dark";
      if (st.theme === "light") {
        document.documentElement.setAttribute("data-theme", "light");
      } else {
        document.documentElement.removeAttribute("data-theme");
      }
      $("btn-theme").textContent = st.theme === "light" ? t("btn_theme_dark") : t("btn_theme_light");
      redrawCurrentTab();
    };

    $("btn-reset").onclick = () => {
      st.sim.mode = "dca";
      st.sim.win = "main";
      st.sim.startDate = MAIN_DCA_START;
      st.sim.endDate = END_DATE;
      st.sim.amountTwd = 5000;
      st.sim.dcaDay = 1;
      st.sim.ftFreq = 3;
      st.sim.wholeShare = true;
      st.sim.hiddenNav.clear();
      $("sel-start").value = st.sim.startDate;
      $("sel-end").value = st.sim.endDate;
      $("sel-dca-day").value = "1";
      $("sel-ft-freq").value = "3";
      $("sel-whole").value = "true";
      document.querySelectorAll(".js-mode").forEach((b) => b.classList.toggle("active", b.dataset.mode === "dca"));
      document.querySelectorAll(".js-win").forEach((b) => b.classList.toggle("active", b.dataset.win === "main"));

      st.scale.win = "main";
      st.scale.metric = "pure_fee_rate_pct";
      st.scale.amt = 300000;
      $("rng-sc-amt").value = 300000;

      applyStressPreset("base");
      syncSimAmountUI();
      redrawCurrentTab();
    };

    // 分頁切換
    document.querySelectorAll(".tab-btn").forEach((b) => {
      b.onclick = () => {
        st.tab = b.dataset.tab;
        document.querySelectorAll(".tab-btn").forEach((x) => x.classList.toggle("active", x === b));
        document.querySelectorAll(".pane").forEach((p) => p.classList.toggle("active", p.id === st.tab));
        redrawCurrentTab();
      };
    });

    // Tab 1 控制
    document.querySelectorAll(".js-mode").forEach((b) => {
      b.onclick = () => {
        st.sim.mode = b.dataset.mode;
        document.querySelectorAll(".js-mode").forEach((x) => x.classList.toggle("active", x === b));
        if (st.sim.mode === "lump") {
          st.sim.startDate = st.sim.win === "extended" ? EXT_START : MAIN_LUMP_START;
          st.sim.amountTwd = st.sim.win === "extended" ? 75000 : 25000;
        } else {
          st.sim.startDate = st.sim.win === "extended" ? EXT_START : MAIN_DCA_START;
          st.sim.amountTwd = 5000;
        }
        $("sel-start").value = st.sim.startDate;
        syncSimAmountUI();
        renderSim();
      };
    });

    document.querySelectorAll(".js-win").forEach((b) => {
      b.onclick = () => {
        st.sim.win = b.dataset.win;
        document.querySelectorAll(".js-win").forEach((x) => x.classList.toggle("active", x === b));
        if (st.sim.win === "main") {
          st.sim.startDate = st.sim.mode === "dca" ? MAIN_DCA_START : MAIN_LUMP_START;
          if (st.sim.mode === "lump" && st.sim.amountTwd === 75000) st.sim.amountTwd = 25000;
        } else {
          st.sim.startDate = EXT_START;
          if (st.sim.mode === "lump" && st.sim.amountTwd === 25000) st.sim.amountTwd = 75000;
        }
        st.sim.endDate = END_DATE;
        $("sel-start").value = st.sim.startDate;
        $("sel-end").value = st.sim.endDate;
        syncSimAmountUI();
        renderSim();
      };
    });

    $("rng-amt").oninput = (e) => {
      st.sim.amountTwd = Number(e.target.value);
      $("lbl-amt-val").textContent = CH.fmtIntTwd(st.sim.amountTwd);
      $("quick-pills").querySelectorAll(".q-pill").forEach((p) => p.classList.toggle("active", Number(p.dataset.v) === st.sim.amountTwd));
      renderSim();
    };

    $("sel-start").onchange = (e) => {
      st.sim.startDate = e.target.value;
      renderSim();
    };
    $("sel-end").onchange = (e) => {
      st.sim.endDate = e.target.value;
      renderSim();
    };
    $("sel-dca-day").onchange = (e) => {
      st.sim.dcaDay = e.target.value === "last" ? "last" : Number(e.target.value);
      renderSim();
    };
    $("sel-ft-freq").onchange = (e) => {
      st.sim.ftFreq = Number(e.target.value);
      renderSim();
    };
    $("sel-whole").onchange = (e) => {
      st.sim.wholeShare = e.target.value === "true";
      renderSim();
    };
    $("sel-ledger").onchange = (e) => {
      st.sim.ledgerKey = e.target.value;
      renderLedger();
    };
    $("drawer-sweep").ontoggle = () => {
      if ($("drawer-sweep").open) renderSweepInsideDrawer();
    };

    // Tab 2 控制
    document.querySelectorAll(".js-sc-win").forEach((b) => {
      b.onclick = () => {
        st.scale.win = b.dataset.win;
        document.querySelectorAll(".js-sc-win").forEach((x) => x.classList.toggle("active", x === b));
        renderScale();
      };
    });
    document.querySelectorAll(".js-sc-metric").forEach((b) => {
      b.onclick = () => {
        st.scale.metric = b.dataset.metric;
        document.querySelectorAll(".js-sc-metric").forEach((x) => x.classList.toggle("active", x === b));
        renderScale();
      };
    });
    $("rng-sc-amt").oninput = (e) => {
      st.scale.amt = Number(e.target.value);
      if (st.scale.lastData) {
        CH.drawScaleCurve($("cv-scale"), st.scale.lastData, st.scale.metric, st.scale.amt);
        renderScaleDetail(st.scale.win === "main" ? MAIN_LUMP_START : EXT_START);
      }
    };

    // Tab 3 控制
    function applyStressPreset(p) {
      document.querySelectorAll(".js-st-preset").forEach((b) => b.classList.toggle("active", b.dataset.p === p));
      st.stress.ftUsd = p === "ft25" ? 25 : 0;
      st.stress.cexSlipPct = p === "cex_off" ? 0.20 : 0;
      st.stress.uxPropPct = 0.234;
      st.stress.gasGwei = p === "gas50" ? 50 : 0;
      $("s-ft").value = st.stress.ftUsd;
      $("s-cex").value = st.stress.cexSlipPct;
      $("s-ux").value = st.stress.uxPropPct;
      $("s-gas").value = st.stress.gasGwei;
      if (st.tab === "p-stress") renderStress();
    }

    document.querySelectorAll(".js-st-preset").forEach((b) => {
      b.onclick = () => applyStressPreset(b.dataset.p);
    });
    $("sel-st-target").onchange = (e) => {
      st.stress.target = e.target.value;
      renderStress();
    };
    const bindS = (id, key) => {
      $(id).oninput = (e) => {
        st.stress[key] = Number(e.target.value);
        document.querySelectorAll(".js-st-preset").forEach((b) => b.classList.remove("active"));
        renderStress();
      };
    };
    bindS("s-ft", "ftUsd");
    bindS("s-cex", "cexSlipPct");
    bindS("s-ux", "uxPropPct");
    bindS("s-gas", "gasGwei");

    let rt = null;
    window.addEventListener("resize", () => {
      clearTimeout(rt);
      rt = setTimeout(redrawCurrentTab, 120);
    });
  }

  function boot() {
    initSelects();
    bindAll();
    applyStaticI18n();
    syncSimAmountUI();
    renderSim();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
