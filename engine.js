/**
 * RWA 四大投資管道總交易成本 1:1 前端回測計算引擎 (ES/CommonJS 雙相容)
 * 與 Python src/backtest/*.py 數學邏輯完全對齊（經 pytest + Node.js 自動對拍驗證至 NT$0.01）
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.RWAEngine = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  function roundN(v, n) {
    const f = Math.pow(10, n);
    return Math.round((v + Number.EPSILON) * f) / f;
  }

  function calcSecSection31Fee(proceedsUsd, rate, ceilUnit) {
    const r = rate === undefined ? 0.0000206 : rate;
    const c = ceilUnit === undefined ? 0.01 : ceilUnit;
    if (proceedsUsd <= 0 || r <= 0) return 0.0;
    const raw = proceedsUsd * r;
    return Math.ceil(raw / c - 1e-12) * c;
  }

  function calcUniswapxQuoteCostUsd(notionalUsd, fixedUsd, propRate) {
    if (notionalUsd <= 0) return 0.0;
    return Math.min(fixedUsd + notionalUsd * propRate, notionalUsd * 0.99);
  }

  function simulateBinanceOrderbookCostVsMid(levels, notionalUsd, mid, side) {
    let rem = notionalUsd;
    let qtySum = 0.0;
    let usdSum = 0.0;
    for (let i = 0; i < levels.length; i++) {
      const px = Number(levels[i][0]);
      const qty = Number(levels[i][1]);
      const lvlUsd = px * qty;
      if (lvlUsd >= rem) {
        qtySum += rem / px;
        usdSum += rem;
        rem = 0.0;
        break;
      }
      qtySum += qty;
      usdSum += lvlUsd;
      rem -= lvlUsd;
    }
    if (qtySum <= 0) return 0.005;
    const avgPx = usdSum / qtySum;
    if (side === "buy") return Math.max((avgPx - mid) / mid, 0.0);
    return Math.max((mid - avgPx) / mid, 0.0);
  }

  function emptyFriction() {
    return {
      fx_remittance_twd: 0.0,
      trading_platform_twd: 0.0,
      transfer_gas_twd: 0.0,
      spread_slippage_twd: 0.0,
      dividend_tax_drag_twd: 0.0,
    };
  }

  function totalFriction(f) {
    return (
      f.fx_remittance_twd +
      f.trading_platform_twd +
      f.transfer_gas_twd +
      f.spread_slippage_twd +
      f.dividend_tax_drag_twd
    );
  }

  function buildSummaryRow(res, benchmarkFinalTwd) {
    const tf = totalFriction(res.friction);
    const inv = res.total_invested_twd;
    const netRetPct = inv > 0 ? ((res.final_twd_net - inv) / inv) * 100.0 : 0.0;
    const costRatePct = inv > 0 ? (tf / inv) * 100.0 : 0.0;
    const wealthLoss = benchmarkFinalTwd - res.final_twd_net;
    const wealthLossPct = inv > 0 ? (wealthLoss / inv) * 100.0 : 0.0;
    const benchRetPct = inv > 0 ? ((benchmarkFinalTwd - inv) / inv) * 100.0 : 0.0;
    const gap = wealthLoss - tf;

    const cashDrag = res.notes && res.notes.cash_drag_twd_component ? res.notes.cash_drag_twd_component : 0.0;
    const pureFeeTwd = tf - cashDrag;
    const pureFeeRatePct = inv > 0 ? (pureFeeTwd / inv) * 100.0 : 0.0;

    return {
      window: res.window,
      scenario: res.scenario,
      channel_key: res.channel_key,
      channel_label: res.channel_label,
      total_invested_twd: roundN(inv, 2),
      final_twd_net: roundN(res.final_twd_net, 2),
      net_return_pct: roundN(netRetPct, 4),
      benchmark_final_twd: roundN(benchmarkFinalTwd, 2),
      benchmark_return_pct: roundN(benchRetPct, 4),
      wealth_loss_vs_benchmark_twd: roundN(wealthLoss, 2),
      wealth_loss_pct_of_principal: roundN(wealthLossPct, 4),
      fx_remittance_twd: roundN(res.friction.fx_remittance_twd, 2),
      trading_platform_twd: roundN(res.friction.trading_platform_twd, 2),
      transfer_gas_twd: roundN(res.friction.transfer_gas_twd, 2),
      spread_slippage_twd: roundN(res.friction.spread_slippage_twd, 2),
      dividend_tax_drag_twd: roundN(res.friction.dividend_tax_drag_twd, 2),
      total_friction_twd: roundN(tf, 2),
      total_cost_rate_pct: roundN(costRatePct, 4),
      compounding_and_tracking_gap_twd: roundN(gap, 2),
      pure_fee_twd: roundN(pureFeeTwd, 2),
      pure_fee_rate_pct: roundN(pureFeeRatePct, 4),
      notes: res.notes || {},
      daily_nav: res.daily_nav,
      ledger: res.ledger,
    };
  }

  /**
   * 動態產生 DCA 買入時程與 Firstrade 電匯合併時程
   * @param {Array} rows 已依起迄日期篩選之交易日陣列
   * @param {Object} opts { startYm, endYm, dayRule: 1|5|10|15|20|'last', amountTwd, ftGroupSize: 1|3|6|99 }
   */
  function buildDcaSchedule(rows, opts) {
    const startYm = opts.startYm || rows[0].date.slice(0, 7);
    const endYm = opts.endYm || rows[rows.length - 1].date.slice(0, 7);
    const dayRule = opts.dayRule === undefined ? 1 : opts.dayRule;
    const amountTwd = Number(opts.amountTwd || 5000);
    const ftGroupSize = Number(opts.ftGroupSize || 3);
    const lastDate = rows[rows.length - 1].date;

    const byMonth = new Map();
    for (let i = 0; i < rows.length; i++) {
      const d = rows[i].date;
      if (d === lastDate && opts.excludeExitDay !== false) {
        // 期末結算日不新扣款（除非區間極短無其他日期）
      }
      const ym = d.slice(0, 7);
      if (ym < startYm || ym > endYm) continue;
      if (!byMonth.has(ym)) byMonth.set(ym, []);
      byMonth.get(ym).push(d);
    }

    const buyDates = [];
    for (const [ym, dates] of byMonth.entries()) {
      const usable = dates.filter((d) => d < lastDate);
      if (usable.length === 0) continue;
      let chosen = usable[0];
      if (dayRule === "last") {
        chosen = usable[usable.length - 1];
      } else {
        const targetDay = Number(dayRule);
        const found = usable.find((d) => Number(d.slice(8, 10)) >= targetDay);
        chosen = found || usable[usable.length - 1];
      }
      buyDates.push(chosen);
    }

    const buySchedule = {};
    for (let i = 0; i < buyDates.length; i++) {
      buySchedule[buyDates[i]] = amountTwd;
    }

    // Firstrade 逐月 vs 分批集中電匯（每 ftGroupSize 期合併於該組第 1 個買入日匯出）
    const ftRemitMonthly = {};
    for (let i = 0; i < buyDates.length; i++) {
      ftRemitMonthly[buyDates[i]] = { twd: amountTwd, targets: [buyDates[i]] };
    }

    const ftRemitPooled = {};
    const g = Math.max(1, ftGroupSize);
    for (let i = 0; i < buyDates.length; i += g) {
      const chunk = buyDates.slice(i, i + g);
      ftRemitPooled[chunk[0]] = {
        twd: amountTwd * chunk.length,
        targets: chunk,
      };
    }

    return {
      buyDates,
      buySchedule,
      ftRemitMonthly,
      ftRemitPooled,
    };
  }

  function runBenchmark(rows, buySchedule, windowName, scenarioName) {
    let adjShares = 0.0;
    let totalInvested = 0.0;
    const ledger = [];
    const navRows = [];
    const lastDate = rows[rows.length - 1].date;
    let finalTwdNet = 0.0;

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const d = row.date;
      const botMid = row.bot_mid;
      const adjPx = row.qqq_adj_close;

      if (Object.prototype.hasOwnProperty.call(buySchedule, d)) {
        const twdIn = Number(buySchedule[d]);
        const usdIn = twdIn / botMid;
        const bought = usdIn / adjPx;
        adjShares += bought;
        totalInvested += twdIn;
        ledger.push({
          date: d,
          event: "BUY",
          twd_flow: -twdIn,
          fx_rate: botMid,
          usd_amount: usdIn,
          price_usd: adjPx,
          units_delta: bought,
          units_after: adjShares,
          fee_twd: 0,
          fee_note: "無摩擦基準（台銀中間價＋QQQ Adj Close）",
        });
      }

      const navTwd = adjShares * adjPx * botMid;
      if (d === lastDate) {
        finalTwdNet = navTwd;
        ledger.push({
          date: d,
          event: "SELL_AND_EXIT",
          twd_flow: finalTwdNet,
          fx_rate: botMid,
          usd_amount: adjShares * adjPx,
          price_usd: adjPx,
          units_delta: -adjShares,
          units_after: 0,
          fee_twd: 0,
          fee_note: "期末依台銀中間價無摩擦結算",
        });
      }
      navRows.push({ date: d, nav_twd: navTwd, invested_cum_twd: totalInvested });
    }

    return {
      window: windowName,
      scenario: scenarioName,
      channel_key: "benchmark",
      channel_label: "無摩擦基準線（台銀中間價＋QQQ Adj Close）",
      total_invested_twd: totalInvested,
      final_twd_net: finalTwdNet,
      friction: emptyFriction(),
      daily_nav: navRows,
      ledger,
      notes: {},
    };
  }

  function runCathay(rows, buySchedule, cfg, taxRate, opts) {
    const isDca = Boolean(opts.isDca);
    let shares = 0.0;
    let usdCash = 0.0;
    let totalInvested = 0.0;
    const friction = emptyFriction();
    const ledger = [];
    const navRows = [];

    const halfSpread =
      opts.halfSpreadOverride !== undefined && opts.halfSpreadOverride !== null
        ? Number(opts.halfSpreadOverride)
        : Number(cfg.bid_ask_half_spread_pct);
    const buyFeeUsd = isDca
      ? Number(opts.dcaFeeOverrideUsd !== undefined ? opts.dcaFeeOverrideUsd : cfg.dca_fee_usd)
      : Number(opts.lumpBuyFeeOverrideUsd !== undefined ? opts.lumpBuyFeeOverrideUsd : cfg.lump_buy_fee_usd);
    const sellFeeUsd = Number(
      opts.sellFeeOverrideUsd !== undefined ? opts.sellFeeOverrideUsd : cfg.sell_fee_usd
    );
    const wholeShareOnly =
      opts.lumpWholeShareOnly !== undefined ? Boolean(opts.lumpWholeShareOnly) : Boolean(cfg.lump_whole_share_only);
    const secRate = Number(cfg.sec_section31_rate);
    const secCeil = Number(cfg.sec_round_up_usd);

    const idleCashLots = [];
    const lastRow = rows[rows.length - 1];
    const lastDate = lastRow.date;
    const lastAdjClose = lastRow.qqq_adj_close;
    const lastBotMid = lastRow.bot_mid;
    let finalTwdNet = 0.0;
    let firstWholeShares = null;
    let firstIdlePct = null;

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const d = row.date;
      const botMid = row.bot_mid;
      const fxBuyUsd = row.cathay_sell_digital;
      const fxSellUsd = row.cathay_buy_digital;
      const qqqPx = row.qqq_close;
      const qqqAdj = row.qqq_adj_close;
      const divUsd = row.qqq_dividend_usd;

      if (divUsd > 0 && shares > 0) {
        const grossDiv = shares * divUsd;
        const taxUsd = grossDiv * taxRate;
        const netDiv = grossDiv - taxUsd;
        usdCash += netDiv;
        idleCashLots.push([netDiv, qqqAdj]);
        friction.dividend_tax_drag_twd += taxUsd * botMid;
        ledger.push({
          date: d,
          event: "DIVIDEND_CASH",
          twd_flow: 0,
          fx_rate: botMid,
          usd_amount: netDiv,
          price_usd: qqqPx,
          units_delta: 0,
          units_after: shares,
          fee_twd: roundN(taxUsd * botMid, 2),
          fee_note: `QQQ 配息 US$${divUsd}/股，預扣30%稅 US$${taxUsd.toFixed(4)}，淨息 US$${netDiv.toFixed(4)} 留存交割戶(無DRIP)`,
        });
      }

      if (Object.prototype.hasOwnProperty.call(buySchedule, d)) {
        const twdIn = Number(buySchedule[d]);
        totalInvested += twdIn;
        const usdConverted = twdIn / fxBuyUsd;
        const fxCostTwd = usdConverted * (fxBuyUsd - botMid);
        friction.fx_remittance_twd += fxCostTwd;

        const execBuyPx = qqqPx * (1.0 + halfSpread);
        const availForStock = Math.max(usdConverted - buyFeeUsd, 0.0);

        let boughtShares = 0.0;
        let leftoverUsd = 0.0;
        if (isDca || !wholeShareOnly) {
          boughtShares = availForStock / execBuyPx;
        } else {
          boughtShares = Math.floor(availForStock / execBuyPx);
          const spentUsd = boughtShares * execBuyPx;
          leftoverUsd = availForStock - spentUsd;
          if (leftoverUsd > 0) {
            usdCash += leftoverUsd;
            idleCashLots.push([leftoverUsd, qqqAdj]);
          }
          if (firstWholeShares === null) {
            firstWholeShares = boughtShares;
            firstIdlePct = ((leftoverUsd * fxBuyUsd) / twdIn) * 100.0;
          }
        }

        shares += boughtShares;
        const feeTwd = buyFeeUsd * botMid;
        const spreadTwd = boughtShares * qqqPx * halfSpread * botMid;
        friction.trading_platform_twd += feeTwd;
        friction.spread_slippage_twd += spreadTwd;

        ledger.push({
          date: d,
          event: isDca ? "BUY_DCA" : "BUY_LUMP",
          twd_flow: -twdIn,
          fx_rate: fxBuyUsd,
          usd_amount: usdConverted,
          price_usd: execBuyPx,
          units_delta: boughtShares,
          units_after: shares,
          fee_twd: roundN(fxCostTwd + feeTwd + spreadTwd, 2),
          fee_note:
            `國泰數位買匯 ${fxBuyUsd.toFixed(4)}（匯差 NT$${fxCostTwd.toFixed(2)}），手續費 US$${buyFeeUsd.toFixed(2)}` +
            (leftoverUsd > 0 ? `，整股買入餘額 US$${leftoverUsd.toFixed(2)} 留存交割戶` : ""),
        });
      }

      let navTwd = 0.0;
      if (d === lastDate) {
        const execSellPx = qqqPx * (1.0 - halfSpread);
        const grossProceedsUsd = shares * execSellPx;
        const secFeeUsd = calcSecSection31Fee(grossProceedsUsd, secRate, secCeil);
        const spreadSellTwd = shares * qqqPx * halfSpread * botMid;
        const netStockUsd = Math.max(grossProceedsUsd - sellFeeUsd - secFeeUsd, 0.0);
        const totalExitUsd = netStockUsd + usdCash;

        finalTwdNet = totalExitUsd * fxSellUsd;
        const fxExitCostTwd = totalExitUsd * (botMid - fxSellUsd);
        const sellFeeTwd = (sellFeeUsd + secFeeUsd) * botMid;

        friction.fx_remittance_twd += fxExitCostTwd;
        friction.trading_platform_twd += sellFeeTwd;
        friction.spread_slippage_twd += spreadSellTwd;

        let cashDragTwd = 0.0;
        for (let k = 0; k < idleCashLots.length; k++) {
          const [amtUsd, startAdj] = idleCashLots[k];
          cashDragTwd += amtUsd * (lastAdjClose / startAdj - 1.0) * lastBotMid;
        }
        friction.dividend_tax_drag_twd += cashDragTwd;

        ledger.push({
          date: d,
          event: "SELL_AND_EXIT",
          twd_flow: finalTwdNet,
          fx_rate: fxSellUsd,
          usd_amount: totalExitUsd,
          price_usd: execSellPx,
          units_delta: -shares,
          units_after: 0,
          fee_twd: roundN(fxExitCostTwd + sellFeeTwd + spreadSellTwd, 2),
          fee_note: `全額賣出 ${shares.toFixed(5)} 股，賣出手續費 US$${sellFeeUsd.toFixed(2)}＋SEC US$${secFeeUsd.toFixed(2)}，加計交割戶現金 US$${usdCash.toFixed(2)} 換回台幣`,
        });
        navTwd = finalTwdNet;
      } else {
        navTwd = (shares * qqqPx + usdCash) * botMid;
      }

      navRows.push({ date: d, nav_twd: navTwd, invested_cum_twd: totalInvested });
    }

    let idleTotalUsd = 0.0;
    let cashDragComp = 0.0;
    for (let k = 0; k < idleCashLots.length; k++) {
      idleTotalUsd += idleCashLots[k][0];
      cashDragComp += idleCashLots[k][0] * (lastAdjClose / idleCashLots[k][1] - 1.0) * lastBotMid;
    }

    return {
      window: opts.windowName || "custom",
      scenario: opts.scenarioName || "",
      channel_key: "cathay",
      channel_label: opts.channelLabel || cfg.label,
      total_invested_twd: totalInvested,
      final_twd_net: finalTwdNet,
      friction,
      daily_nav: navRows,
      ledger,
      notes: {
        idle_usd_cash_at_exit: roundN(idleTotalUsd, 4),
        cash_drag_twd_component: roundN(cashDragComp, 2),
        whole_shares_bought: firstWholeShares,
        idle_cash_pct: firstIdlePct !== null ? roundN(firstIdlePct, 2) : 0,
      },
    };
  }

  function runFirstrade(rows, remitSchedule, cfg, taxRate, opts) {
    let shares = 0.0;
    let usdCash = 0.0;
    let totalInvested = 0.0;
    const friction = emptyFriction();
    const ledger = [];
    const navRows = [];

    const wireOutTwd =
      opts.wireOutFeeOverrideTwd !== undefined ? Number(opts.wireOutFeeOverrideTwd) : Number(cfg.wire_out_fee_twd);
    const wireInBrokerUsd = Number(cfg.wire_in_broker_fee_usd);
    const wireInBankTwd = Number(cfg.wire_in_bank_fee_twd);
    const intermediaryUsd =
      opts.intermediaryFeeOverrideUsd !== undefined && opts.intermediaryFeeOverrideUsd !== null
        ? Number(opts.intermediaryFeeOverrideUsd)
        : Number(cfg.intermediary_bank_fee_usd);
    const halfSpread =
      opts.halfSpreadOverride !== undefined && opts.halfSpreadOverride !== null
        ? Number(opts.halfSpreadOverride)
        : Number(cfg.bid_ask_half_spread_pct);
    const secRate = Number(cfg.sec_section31_rate);
    const secCeil = Number(cfg.sec_round_up_usd);

    const pendingUsdBuys = {};
    let remitCount = 0;
    const lastDate = rows[rows.length - 1].date;
    let finalTwdNet = 0.0;

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const d = row.date;
      const botMid = row.bot_mid;
      const fxBuyUsd = row.cathay_sell_digital;
      const fxSellUsd = row.cathay_buy_digital;
      const qqqPx = row.qqq_close;
      const divUsd = row.qqq_dividend_usd;

      if (divUsd > 0 && shares > 0) {
        const grossDiv = shares * divUsd;
        const taxUsd = grossDiv * taxRate;
        const netDiv = grossDiv - taxUsd;
        const dripShares = netDiv / qqqPx;
        shares += dripShares;
        friction.dividend_tax_drag_twd += taxUsd * botMid;
        ledger.push({
          date: d,
          event: "DIVIDEND_DRIP",
          twd_flow: 0,
          fx_rate: botMid,
          usd_amount: netDiv,
          price_usd: qqqPx,
          units_delta: dripShares,
          units_after: shares,
          fee_twd: roundN(taxUsd * botMid, 2),
          fee_note: `QQQ 配息 US$${divUsd}/股，預扣30%稅後 0費 DRIP 再買 ${dripShares.toFixed(6)} 股`,
        });
      }

      if (Object.prototype.hasOwnProperty.call(remitSchedule, d)) {
        const item = remitSchedule[d];
        const twdIn = Number(Array.isArray(item) ? item[0] : item.twd);
        const targetBuyDates = Array.isArray(item) ? item[1] : item.targets;
        totalInvested += twdIn;
        remitCount += 1;
        const twdForFx = Math.max(twdIn - wireOutTwd, 0.0);
        const usdWired = twdForFx / fxBuyUsd;
        const fxSpreadTwd = usdWired * (fxBuyUsd - botMid);
        friction.fx_remittance_twd += wireOutTwd + fxSpreadTwd;
        usdCash += usdWired;

        const perBuyUsd = usdWired / targetBuyDates.length;
        for (let k = 0; k < targetBuyDates.length; k++) {
          const bd = targetBuyDates[k];
          pendingUsdBuys[bd] = (pendingUsdBuys[bd] || 0.0) + perBuyUsd;
        }

        ledger.push({
          date: d,
          event: "WIRE_OUT",
          twd_flow: -twdIn,
          fx_rate: fxBuyUsd,
          usd_amount: usdWired,
          price_usd: 0,
          units_delta: 0,
          units_after: shares,
          fee_twd: roundN(wireOutTwd + fxSpreadTwd, 2),
          fee_note: `國泰電匯匯出 NT$${wireOutTwd.toFixed(0)}，餘額換得 US$${usdWired.toFixed(2)}（分 ${targetBuyDates.length} 期買入）`,
        });
      }

      if (Object.prototype.hasOwnProperty.call(pendingUsdBuys, d)) {
        const buyUsd = Math.min(pendingUsdBuys[d], usdCash);
        const execBuyPx = qqqPx * (1.0 + halfSpread);
        const boughtShares = buyUsd / execBuyPx;
        usdCash -= buyUsd;
        shares += boughtShares;
        const spreadTwd = boughtShares * qqqPx * halfSpread * botMid;
        friction.spread_slippage_twd += spreadTwd;

        ledger.push({
          date: d,
          event: "BUY_QQQ",
          twd_flow: 0,
          fx_rate: botMid,
          usd_amount: buyUsd,
          price_usd: execBuyPx,
          units_delta: boughtShares,
          units_after: shares,
          fee_twd: roundN(spreadTwd, 2),
          fee_note: `Firstrade 0佣金碎股買入 ${boughtShares.toFixed(6)} 股（動用 US$${buyUsd.toFixed(2)}）`,
        });
      }

      let navTwd = 0.0;
      if (d === lastDate) {
        const execSellPx = qqqPx * (1.0 - halfSpread);
        const grossProceedsUsd = shares * execSellPx;
        const secFeeUsd = calcSecSection31Fee(grossProceedsUsd, secRate, secCeil);
        const spreadSellTwd = shares * qqqPx * halfSpread * botMid;
        const totalBeforeWireUsd = Math.max(grossProceedsUsd - secFeeUsd, 0.0) + usdCash;

        const netWireArrivedUsd = Math.max(totalBeforeWireUsd - wireInBrokerUsd - intermediaryUsd, 0.0);
        const twdBeforeBankFee = netWireArrivedUsd * fxSellUsd;
        finalTwdNet = Math.max(twdBeforeBankFee - wireInBankTwd, 0.0);

        const fxExitSpreadTwd = netWireArrivedUsd * (botMid - fxSellUsd);
        const wireExitFeeTwd = (wireInBrokerUsd + intermediaryUsd) * botMid + wireInBankTwd;
        const secFeeTwd = secFeeUsd * botMid;

        friction.fx_remittance_twd += fxExitSpreadTwd + wireExitFeeTwd;
        friction.trading_platform_twd += secFeeTwd;
        friction.spread_slippage_twd += spreadSellTwd;

        ledger.push({
          date: d,
          event: "SELL_AND_WIRE_BACK",
          twd_flow: finalTwdNet,
          fx_rate: fxSellUsd,
          usd_amount: netWireArrivedUsd,
          price_usd: execSellPx,
          units_delta: -shares,
          units_after: 0,
          fee_twd: roundN(fxExitSpreadTwd + wireExitFeeTwd + secFeeTwd + spreadSellTwd, 2),
          fee_note:
            `全額賣出 ${shares.toFixed(5)} 股，Firstrade 出金 US$${wireInBrokerUsd}` +
            (intermediaryUsd > 0 ? `＋中轉行 US$${intermediaryUsd}` : "") +
            `＋國泰解款 NT$${wireInBankTwd}`,
        });
        navTwd = finalTwdNet;
      } else {
        navTwd = (shares * qqqPx + usdCash) * botMid;
      }

      navRows.push({ date: d, nav_twd: navTwd, invested_cum_twd: totalInvested });
    }

    return {
      window: opts.windowName || "custom",
      scenario: opts.scenarioName || "",
      channel_key: opts.channelKey || "firstrade",
      channel_label: opts.channelLabel || cfg.label,
      total_invested_twd: totalInvested,
      final_twd_net: finalTwdNet,
      friction,
      daily_nav: navRows,
      ledger,
      notes: {
        wire_out_count: remitCount,
        intermediary_fee_usd: intermediaryUsd,
      },
    };
  }

  function runCexQqqb(rows, buySchedule, cfg, taxRate, opts) {
    let units = 0.0;
    let totalInvested = 0.0;
    const friction = emptyFriction();
    const ledger = [];
    const navRows = [];

    const bpTaker = Number(cfg.bitopro_taker_rate);
    const bpTwdOut = Number(cfg.bitopro_twd_withdraw_fee_twd);
    const bpBep20Out = Number(cfg.bitopro_usdt_bep20_withdraw_usdt);
    const bnTaker = Number(cfg.binance_spot_taker_rate);
    const bnBep20Out = Number(cfg.binance_usdt_bep20_withdraw_usdt);
    const slipBuy =
      opts.buySlippageOverride !== undefined && opts.buySlippageOverride !== null
        ? Number(opts.buySlippageOverride)
        : Number(cfg.binance_slippage_buy_pct);
    const slipSell =
      opts.sellSlippageOverride !== undefined && opts.sellSlippageOverride !== null
        ? Number(opts.sellSlippageOverride)
        : Number(cfg.binance_slippage_sell_pct);
    const distFee = Number(opts.dividendDistFee || 0.0);
    const netDivRatio = Number(cfg.dividend_net_ratio) - distFee;

    const lastDate = rows[rows.length - 1].date;
    let finalTwdNet = 0.0;
    let totalRebasedUnits = 0.0;

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const d = row.date;
      const botMid = row.bot_mid;
      const usdtTwd = row.bitopro_usdt_twd_close;
      const qqqbPx = row.binance_qqqb_close;
      const divUsd = row.qqq_dividend_usd;

      if (qqqbPx === null || qqqbPx === undefined || Number.isNaN(qqqbPx)) {
        continue;
      }

      if (divUsd > 0 && units > 0) {
        const grossDivUsd = units * divUsd;
        const netDivUsd = grossDivUsd * netDivRatio;
        const taxAndDistUsd = grossDivUsd - netDivUsd;
        const addedUnits = netDivUsd / qqqbPx;
        units += addedUnits;
        totalRebasedUnits += addedUnits;
        friction.dividend_tax_drag_twd += taxAndDistUsd * botMid;
        ledger.push({
          date: d,
          event: "DIVIDEND_UNIT_REBASE",
          twd_flow: 0,
          fx_rate: botMid,
          usd_amount: netDivUsd,
          price_usd: qqqbPx,
          units_delta: addedUnits,
          units_after: units,
          fee_twd: roundN(taxAndDistUsd * botMid, 2),
          fee_note: `QQQ 除息 US$${divUsd}/股，淨息增發 ${addedUnits.toFixed(6)} 顆 QQQB（再投資比 ${(netDivRatio * 100).toFixed(0)}%）`,
        });
      }

      if (Object.prototype.hasOwnProperty.call(buySchedule, d)) {
        const twdIn = Number(buySchedule[d]);
        totalInvested += twdIn;

        const bpFeeTwd = twdIn * bpTaker;
        const twdAfterBpFee = twdIn - bpFeeTwd;
        const usdtBought = twdAfterBpFee / usdtTwd;
        const fxPremiumTwd = usdtBought * (usdtTwd - botMid);

        const usdtArrivedBn = Math.max(usdtBought - bpBep20Out, 0.0);
        const bnFeeUsdt = usdtArrivedBn * bnTaker;
        const usdtForQqqb = usdtArrivedBn - bnFeeUsdt;

        const execBuyPx = qqqbPx * (1.0 + slipBuy);
        const boughtUnits = usdtForQqqb / execBuyPx;
        const slipCostUsdt = boughtUnits * qqqbPx * slipBuy;
        units += boughtUnits;

        friction.fx_remittance_twd += fxPremiumTwd;
        friction.trading_platform_twd += bpFeeTwd + bnFeeUsdt * botMid;
        friction.transfer_gas_twd += bpBep20Out * botMid;
        friction.spread_slippage_twd += slipCostUsdt * botMid;

        ledger.push({
          date: d,
          event: "BUY_QQQB",
          twd_flow: -twdIn,
          fx_rate: usdtTwd,
          usd_amount: usdtArrivedBn,
          price_usd: execBuyPx,
          units_delta: boughtUnits,
          units_after: units,
          fee_twd: roundN(fxPremiumTwd + bpFeeTwd + (bnFeeUsdt + bpBep20Out + slipCostUsdt) * botMid, 2),
          fee_note: `BitoPro USDT=${usdtTwd.toFixed(3)}，BEP20轉幣安 ${bpBep20Out} USDT，幣安買入 Taker 0.10%＋滑價 ${(slipBuy * 100).toFixed(4)}%`,
        });
      }

      let navTwd = 0.0;
      if (d === lastDate) {
        const execSellPx = qqqbPx * (1.0 - slipSell);
        const grossUsdt = units * execSellPx;
        const slipSellUsdt = units * qqqbPx * slipSell;
        const bnSellFeeUsdt = grossUsdt * bnTaker;
        const usdtAfterBn = Math.max(grossUsdt - bnSellFeeUsdt - bnBep20Out, 0.0);

        const grossTwd = usdtAfterBn * usdtTwd;
        const bpSellFeeTwd = grossTwd * bpTaker;
        finalTwdNet = Math.max(grossTwd - bpSellFeeTwd - bpTwdOut, 0.0);

        const fxExitPremiumTwd = usdtAfterBn * (botMid - usdtTwd);

        friction.fx_remittance_twd += fxExitPremiumTwd + bpTwdOut;
        friction.trading_platform_twd += bnSellFeeUsdt * botMid + bpSellFeeTwd;
        friction.transfer_gas_twd += bnBep20Out * botMid;
        friction.spread_slippage_twd += slipSellUsdt * botMid;

        ledger.push({
          date: d,
          event: "SELL_AND_EXIT",
          twd_flow: finalTwdNet,
          fx_rate: usdtTwd,
          usd_amount: usdtAfterBn,
          price_usd: execSellPx,
          units_delta: -units,
          units_after: 0,
          fee_twd: roundN(
            fxExitPremiumTwd + bpTwdOut + bpSellFeeTwd + (bnSellFeeUsdt + bnBep20Out + slipSellUsdt) * botMid,
            2
          ),
          fee_note: `幣安全額賣出 ${units.toFixed(6)} 顆(滑價 ${(slipSell * 100).toFixed(4)}%)，BEP20提回 ${bnBep20Out} USDT，BitoPro 台幣出金 NT$${bpTwdOut}`,
        });
        navTwd = finalTwdNet;
      } else {
        navTwd = units * qqqbPx * botMid;
      }

      navRows.push({ date: d, nav_twd: navTwd, invested_cum_twd: totalInvested });
    }

    return {
      window: opts.windowName || "custom",
      scenario: opts.scenarioName || "",
      channel_key: opts.channelKey || "cex_qqqb",
      channel_label: opts.channelLabel || cfg.label,
      total_invested_twd: totalInvested,
      final_twd_net: finalTwdNet,
      friction,
      daily_nav: navRows,
      ledger,
      notes: {
        total_rebased_qqqb_units: roundN(totalRebasedUnits, 6),
        dividend_dist_fee_applied: distFee,
      },
    };
  }

  function runDexUniswapx(rows, buySchedule, cfg, taxRate, opts) {
    let units = 0.0;
    let walletEth = 0.0;
    let ethFunded = false;
    let usdtApproved = false;
    let totalInvested = 0.0;
    let actualGasBurnedEth = 0.0;
    let actualGasBurnedTwd = 0.0;
    let embeddedDivTaxEstTwd = 0.0;

    const friction = emptyFriction();
    const ledger = [];
    const navRows = [];

    const bpTaker = Number(cfg.bitopro_taker_rate);
    const bpTwdOut = Number(cfg.bitopro_twd_withdraw_fee_twd);
    const bpErc20Out = Number(cfg.bitopro_usdt_erc20_withdraw_usdt);
    const ethMinWd = Number(cfg.initial_eth_min_withdraw);
    const ethWdFee = Number(cfg.initial_eth_withdraw_fee);
    const ethTotalBuy = ethMinWd + ethWdFee;

    const uxFixed =
      opts.uniswapxFixedOverrideUsd !== undefined && opts.uniswapxFixedOverrideUsd !== null
        ? Number(opts.uniswapxFixedOverrideUsd)
        : Number(cfg.uniswapx_fixed_cost_usd);
    const uxProp =
      opts.uniswapxPropOverrideRate !== undefined && opts.uniswapxPropOverrideRate !== null
        ? Number(opts.uniswapxPropOverrideRate)
        : Number(cfg.uniswapx_prop_spread_rate);
    const interfaceFeeRate = Number(cfg.uniswap_interface_fee_rate);

    const gasGweiOverride =
      opts.gasGweiOverride !== undefined && opts.gasGweiOverride !== null ? Number(opts.gasGweiOverride) : null;
    const approveUnits = Number(cfg.gas_units_erc20_approve || 46000);
    const transferUnits = Number(cfg.gas_units_erc20_transfer || 65000);

    const lastDate = rows[rows.length - 1].date;
    let finalTwdNet = 0.0;
    let initialEthOutlayTwd = 0.0;

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const d = row.date;
      const botMid = row.bot_mid;
      const usdtTwd = row.bitopro_usdt_twd_close;
      const ethTwd = row.bitopro_eth_twd_close;
      const qqqonPx = row.ondo_qqqon_close;
      const divUsd = row.qqq_dividend_usd;

      const gasApproveEth =
        gasGweiOverride !== null ? gasGweiOverride * 1e-9 * approveUnits : row.gas_approve_eth;
      const gasTransferEth =
        gasGweiOverride !== null ? gasGweiOverride * 1e-9 * transferUnits : row.gas_transfer_eth;

      if (divUsd > 0 && units > 0) {
        embeddedDivTaxEstTwd += units * divUsd * taxRate * botMid;
      }

      if (Object.prototype.hasOwnProperty.call(buySchedule, d)) {
        const twdIn = Number(buySchedule[d]);
        totalInvested += twdIn;
        let twdRemaining = twdIn;

        if (!ethFunded) {
          const ethNetTwd = ethTotalBuy * ethTwd;
          const twdForEth = ethNetTwd / (1.0 - bpTaker);
          const ethBuyFeeTwd = twdForEth - ethNetTwd;
          twdRemaining = Math.max(twdRemaining - twdForEth, 0.0);
          walletEth = ethMinWd;
          ethFunded = true;
          initialEthOutlayTwd = ethNetTwd;

          friction.transfer_gas_twd += ethNetTwd;
          friction.trading_platform_twd += ethBuyFeeTwd;

          ledger.push({
            date: d,
            event: "INIT_ETH_GAS_RESERVE",
            twd_flow: -twdForEth,
            fx_rate: ethTwd,
            usd_amount: ethTotalBuy * row.eth_usd_close,
            price_usd: row.eth_usd_close,
            units_delta: walletEth,
            units_after: walletEth,
            fee_twd: roundN(twdForEth, 2),
            fee_note: `期初購置 ${ethTotalBuy.toFixed(4)} ETH Gas 預備金（口徑 A，提領 ${walletEth.toFixed(4)} ETH 上鏈）`,
          });
        }

        const bpUsdtFeeTwd = twdRemaining * bpTaker;
        const twdAfterFee = twdRemaining - bpUsdtFeeTwd;
        const usdtBought = twdAfterFee / usdtTwd;
        const fxPremiumTwd = usdtBought * (usdtTwd - botMid);
        const usdtOnchain = Math.max(usdtBought - bpErc20Out, 0.0);

        if (!usdtApproved) {
          walletEth = Math.max(walletEth - gasApproveEth, 0.0);
          actualGasBurnedEth += gasApproveEth;
          actualGasBurnedTwd += gasApproveEth * ethTwd;
          usdtApproved = true;
        }

        const ifaceFeeUsd = usdtOnchain * interfaceFeeRate;
        const usdtForSwap = usdtOnchain - ifaceFeeUsd;
        const uxCostUsd = calcUniswapxQuoteCostUsd(usdtForSwap, uxFixed, uxProp);
        const effectiveValueUsd = Math.max(usdtForSwap - uxCostUsd, 0.0);
        const boughtUnits = effectiveValueUsd / qqqonPx;
        units += boughtUnits;

        friction.fx_remittance_twd += fxPremiumTwd;
        friction.trading_platform_twd += bpUsdtFeeTwd + ifaceFeeUsd * botMid;
        friction.transfer_gas_twd += bpErc20Out * botMid;
        friction.spread_slippage_twd += uxCostUsd * botMid;

        ledger.push({
          date: d,
          event: "BUY_QQQON_UNISWAPX",
          twd_flow: -twdRemaining,
          fx_rate: usdtTwd,
          usd_amount: usdtOnchain,
          price_usd: effectiveValueUsd > 0 ? qqqonPx * (usdtForSwap / effectiveValueUsd) : qqqonPx,
          units_delta: boughtUnits,
          units_after: units,
          fee_twd: roundN(fxPremiumTwd + bpUsdtFeeTwd + (bpErc20Out + uxCostUsd + ifaceFeeUsd) * botMid, 2),
          fee_note: `ERC20提幣 ${bpErc20Out} USDT，UniswapX 報價磨損 US$${uxCostUsd.toFixed(2)}（${usdtForSwap > 0 ? ((uxCostUsd / usdtForSwap) * 100).toFixed(2) : "0.00"}%）`,
        });
      }

      let navTwd = 0.0;
      if (d === lastDate) {
        const exitGasEth = gasApproveEth + gasTransferEth;
        let extraGasShortfallTwd = 0.0;
        if (walletEth >= exitGasEth) {
          walletEth -= exitGasEth;
        } else {
          const shortfall = exitGasEth - walletEth;
          walletEth = 0.0;
          extraGasShortfallTwd = shortfall * ethTwd;
          friction.transfer_gas_twd += extraGasShortfallTwd;
        }
        actualGasBurnedEth += exitGasEth;
        actualGasBurnedTwd += exitGasEth * ethTwd;

        const grossUsd = units * qqqonPx;
        const uxSellCostUsd = calcUniswapxQuoteCostUsd(grossUsd, uxFixed, uxProp);
        const ifaceSellUsd = grossUsd * interfaceFeeRate;
        const usdtReceived = Math.max(grossUsd - uxSellCostUsd - ifaceSellUsd, 0.0);

        const grossTwd = usdtReceived * usdtTwd;
        const bpSellFeeTwd = grossTwd * bpTaker;
        finalTwdNet = Math.max(grossTwd - bpSellFeeTwd - bpTwdOut - extraGasShortfallTwd, 0.0);

        const fxExitPremiumTwd = usdtReceived * (botMid - usdtTwd);
        friction.fx_remittance_twd += fxExitPremiumTwd + bpTwdOut;
        friction.trading_platform_twd += bpSellFeeTwd + ifaceSellUsd * botMid;
        friction.spread_slippage_twd += uxSellCostUsd * botMid;

        ledger.push({
          date: d,
          event: "SELL_AND_EXIT_UNISWAPX",
          twd_flow: finalTwdNet,
          fx_rate: usdtTwd,
          usd_amount: usdtReceived,
          price_usd: grossUsd > 0 ? qqqonPx * (usdtReceived / grossUsd) : qqqonPx,
          units_delta: -units,
          units_after: 0,
          fee_twd: roundN(
            fxExitPremiumTwd + bpTwdOut + bpSellFeeTwd + (uxSellCostUsd + ifaceSellUsd) * botMid + extraGasShortfallTwd,
            2
          ),
          fee_note:
            `UniswapX 賣出磨損 US$${uxSellCostUsd.toFixed(2)}，BitoPro 台幣出金 NT$${bpTwdOut}` +
            (extraGasShortfallTwd > 0 ? `（Gas 超額補繳 NT$${extraGasShortfallTwd.toFixed(0)}）` : ""),
        });
        navTwd = finalTwdNet;
      } else {
        navTwd = units * qqqonPx * botMid;
      }

      navRows.push({ date: d, nav_twd: navTwd, invested_cum_twd: totalInvested });
    }

    const lastEthTwd = rows[rows.length - 1].bitopro_eth_twd_close;
    return {
      window: opts.windowName || "custom",
      scenario: opts.scenarioName || "",
      channel_key: opts.channelKey || "dex_qqqon",
      channel_label: opts.channelLabel || cfg.label,
      total_invested_twd: totalInvested,
      final_twd_net: finalTwdNet,
      friction,
      daily_nav: navRows,
      ledger,
      notes: {
        eth_accounting_mode: cfg.eth_dust_accounting_mode,
        initial_eth_reserve_twd: roundN(initialEthOutlayTwd, 2),
        actual_onchain_gas_burned_eth: roundN(actualGasBurnedEth, 6),
        actual_onchain_gas_burned_twd: roundN(actualGasBurnedTwd, 2),
        residual_eth_dust_eth: roundN(walletEth, 6),
        residual_eth_dust_twd_disclosed: roundN(walletEth * lastEthTwd, 2),
        estimated_embedded_div_tax_twd_disclosed: roundN(embeddedDivTaxEstTwd, 2),
      },
    };
  }

  /**
   * 執行完整單一情境回測（支援 DCA 或單筆、自訂期間與費率覆寫）
   */
  function runScenario(data, options) {
    const params = data.params;
    const taxRate = Number(params.project.us_dividend_withholding_tax);
    const startDate = options.startDate;
    const endDate = options.endDate;
    const rows = data.panel.filter((r) => r.date >= startDate && r.date <= endDate);
    if (rows.length < 2) {
      throw new Error("回測區間至少須包含 2 個共同交易日");
    }

    const hasQqqb =
      options.forceDisableQqqb
        ? false
        : rows.every(
            (r) =>
              r.binance_qqqb_close !== null && r.binance_qqqb_close !== undefined && !Number.isNaN(r.binance_qqqb_close)
          );
    const ov = options.overrides || {};
    const mode = options.mode || "dca"; // 'dca' | 'lump'
    const windowName = options.windowName || "custom";

    let buySchedule = {};
    let ftMonthlySchedule = {};
    let ftPooledSchedule = {};
    let buyDates = [];

    if (mode === "dca") {
      const sched = buildDcaSchedule(rows, {
        startYm: options.dcaStartYm || rows[0].date.slice(0, 7),
        endYm: options.dcaEndYm || rows[rows.length - 1].date.slice(0, 7),
        dayRule: options.dcaDayRule === undefined ? 1 : options.dcaDayRule,
        amountTwd: options.amountTwd || 5000,
        ftGroupSize: options.ftGroupSize || 3,
      });
      buySchedule = sched.buySchedule;
      ftMonthlySchedule = sched.ftRemitMonthly;
      ftPooledSchedule = sched.ftRemitPooled;
      buyDates = sched.buyDates;
    } else {
      const entryIdx = rows.findIndex((r) => r.date >= (options.lumpEntryDate || rows[0].date));
      const actualEntryDate = entryIdx >= 0 && entryIdx < rows.length - 1 ? rows[entryIdx].date : rows[0].date;
      const amt = Number(options.amountTwd || 25000);
      buySchedule = { [actualEntryDate]: amt };
      ftPooledSchedule = { [actualEntryDate]: { twd: amt, targets: [actualEntryDate] } };
      buyDates = [actualEntryDate];
    }

    const scenarioName = options.scenarioName || (mode === "dca" ? "DCA" : "LUMP");
    const bench = runBenchmark(rows, buySchedule, windowName, scenarioName);

    const cathayRes = runCathay(rows, buySchedule, params.channels.cathay, taxRate, {
      isDca: mode === "dca",
      windowName,
      scenarioName,
      halfSpreadOverride: ov.qqqHalfSpread,
      lumpBuyFeeOverrideUsd: ov.cathayLumpFeeUsd,
      sellFeeOverrideUsd: ov.cathaySellFeeUsd,
      lumpWholeShareOnly: ov.cathayWholeShareOnly,
    });

    const results = [buildSummaryRow(cathayRes, bench.final_twd_net)];

    if (mode === "dca") {
      const ftPoolLabel =
        Number(options.ftGroupSize || 3) === 1
          ? "海外券商（Firstrade 逐月電匯）"
          : `海外券商（Firstrade 每 ${options.ftGroupSize || 3} 期集中電匯）`;
      const ftPooledRes = runFirstrade(rows, ftPooledSchedule, params.channels.firstrade, taxRate, {
        windowName,
        scenarioName,
        channelKey: "firstrade_quarterly",
        channelLabel: ftPoolLabel,
        intermediaryFeeOverrideUsd: ov.ftIntermediaryUsd,
        halfSpreadOverride: ov.qqqHalfSpread,
      });
      results.push(buildSummaryRow(ftPooledRes, bench.final_twd_net));

      if (options.includeFtMonthlyControl !== false && Number(options.ftGroupSize || 3) !== 1) {
        const ftMonthlyRes = runFirstrade(rows, ftMonthlySchedule, params.channels.firstrade, taxRate, {
          windowName,
          scenarioName,
          channelKey: "firstrade_monthly",
          channelLabel: "海外券商（Firstrade 逐月直接電匯對照）",
          intermediaryFeeOverrideUsd: ov.ftIntermediaryUsd,
          halfSpreadOverride: ov.qqqHalfSpread,
        });
        results.push(buildSummaryRow(ftMonthlyRes, bench.final_twd_net));
      }
    } else {
      const ftRes = runFirstrade(rows, ftPooledSchedule, params.channels.firstrade, taxRate, {
        windowName,
        scenarioName,
        channelKey: "firstrade",
        channelLabel: "海外券商（Firstrade 單筆電匯）",
        intermediaryFeeOverrideUsd: ov.ftIntermediaryUsd,
        halfSpreadOverride: ov.qqqHalfSpread,
      });
      results.push(buildSummaryRow(ftRes, bench.final_twd_net));
    }

    if (hasQqqb) {
      let slipBuy = ov.cexSlipBuy;
      let slipSell = ov.cexSlipSell;
      if ((slipBuy === undefined || slipBuy === null) && options.useOrderbookWalk && data.orderbook) {
        const firstBuyDate = buyDates[0] || rows[0].date;
        const entryRow = rows.find((r) => r.date === firstBuyDate) || rows[0];
        const notionalUsd = Number(options.amountTwd || 25000) / entryRow.bot_mid;
        slipBuy = simulateBinanceOrderbookCostVsMid(data.orderbook.asks, notionalUsd, data.orderbook.mid, "buy");
        slipSell = simulateBinanceOrderbookCostVsMid(data.orderbook.bids, notionalUsd, data.orderbook.mid, "sell");
      }
      const cexRes = runCexQqqb(rows, buySchedule, params.channels.cex_qqqb, taxRate, {
        windowName,
        scenarioName,
        dividendDistFee: ov.cexDividendDistFee || 0.0,
        buySlippageOverride: slipBuy,
        sellSlippageOverride: slipSell,
      });
      results.push(buildSummaryRow(cexRes, bench.final_twd_net));
    }

    const dexRes = runDexUniswapx(rows, buySchedule, params.channels.dex_qqqon, taxRate, {
      windowName,
      scenarioName,
      uniswapxFixedOverrideUsd: ov.uxFixedUsd,
      uniswapxPropOverrideRate: ov.uxPropRate,
      gasGweiOverride: ov.gasGweiOverride,
    });
    results.push(buildSummaryRow(dexRes, bench.final_twd_net));

    return {
      benchmark: buildSummaryRow(bench, bench.final_twd_net),
      channels: results,
      buyDates,
      hasQqqb,
      tradingDaysCount: rows.length,
      startDate: rows[0].date,
      endDate: rows[rows.length - 1].date,
    };
  }

  /**
   * 進場時點穩健性檢驗：全區間任意單筆進場日勝率掃描
   */
  function runEntryDaySweep(data, options) {
    const startDate = options.startDate;
    const endDate = options.endDate;
    const amountTwd = Number(options.amountTwd || 25000);
    const allRows = data.panel.filter((r) => r.date >= startDate && r.date <= endDate);
    const windowHasFullQqqb = allRows.every(
      (r) => r.binance_qqqb_close !== null && r.binance_qqqb_close !== undefined && !Number.isNaN(r.binance_qqqb_close)
    );
    const sweepRows = [];
    const winCountsNet = {};
    const winCountsPure = {};

    // 至少保留最後 5 個交易日作持有出場，避免當日買賣極端噪音
    const maxEntryIdx = Math.max(1, allRows.length - 5);
    for (let idx = 0; idx < maxEntryIdx; idx++) {
      const subRows = allRows.slice(idx);
      const entryDate = subRows[0].date;
      const sim = runScenario(
        { ...data, panel: subRows },
        {
          mode: "lump",
          startDate: entryDate,
          endDate,
          lumpEntryDate: entryDate,
          amountTwd,
          useOrderbookWalk: true,
          forceDisableQqqb: !windowHasFullQqqb,
          overrides: options.overrides || {},
        }
      );

      let bestNetKey = null;
      let bestNetVal = -Infinity;
      let bestPureKey = null;
      let bestPureVal = Infinity;
      const byKey = {};

      for (let c = 0; c < sim.channels.length; c++) {
        const ch = sim.channels[c];
        byKey[ch.channel_key] = {
          final_twd_net: ch.final_twd_net,
          total_cost_rate_pct: ch.total_cost_rate_pct,
          pure_fee_rate_pct: ch.pure_fee_rate_pct,
        };
        if (ch.final_twd_net > bestNetVal) {
          bestNetVal = ch.final_twd_net;
          bestNetKey = ch.channel_key;
        }
        if (ch.pure_fee_rate_pct < bestPureVal) {
          bestPureVal = ch.pure_fee_rate_pct;
          bestPureKey = ch.channel_key;
        }
      }
      winCountsNet[bestNetKey] = (winCountsNet[bestNetKey] || 0) + 1;
      winCountsPure[bestPureKey] = (winCountsPure[bestPureKey] || 0) + 1;

      sweepRows.push({
        entry_date: entryDate,
        holding_days: subRows.length,
        bench_return_pct: sim.benchmark.net_return_pct,
        winner_net: bestNetKey,
        winner_pure: bestPureKey,
        channels: byKey,
      });
    }

    return {
      totalTestedDays: sweepRows.length,
      winCountsNet,
      winCountsPure,
      series: sweepRows,
    };
  }

  /**
   * 規模放大掃描與黃金交叉插值計算（NT$5,000 -> NT$1,500,000）
   */
  function runScaleCurve(data, options) {
    const grid = options.amounts || [
      5000, 10000, 15000, 25000, 40000, 60000, 90000, 120000, 125000, 150000, 200000,
      255000, 260000, 300000, 400000, 465000, 470000, 500000, 650000, 705000, 800000,
      1000000, 1130000, 1135000, 1200000, 1500000,
    ];
    const startDate = options.startDate;
    const endDate = options.endDate;
    const points = [];

    for (let i = 0; i < grid.length; i++) {
      const amt = grid[i];
      const sim = runScenario(data, {
        mode: "lump",
        startDate,
        endDate,
        lumpEntryDate: startDate,
        amountTwd: amt,
        useOrderbookWalk: true,
        overrides: options.overrides || {},
      });
      const map = {};
      for (let c = 0; c < sim.channels.length; c++) {
        map[sim.channels[c].channel_key] = sim.channels[c];
      }
      points.push({ amount_twd: amt, channels: map, hasQqqb: sim.hasQqqb });
    }

    // 線性插值尋找純費率交叉點（Firstrade 超車 Web3 DEX / CEX；國泰超車 CEX）
    function findCrossover(highAtSmallKey, lowAtSmallKey, metric) {
      for (let i = 1; i < points.length; i++) {
        const p0 = points[i - 1];
        const p1 = points[i];
        if (!p0.channels[highAtSmallKey] || !p0.channels[lowAtSmallKey]) return null;
        const d0 = p0.channels[highAtSmallKey][metric] - p0.channels[lowAtSmallKey][metric];
        const d1 = p1.channels[highAtSmallKey][metric] - p1.channels[lowAtSmallKey][metric];
        if (d0 > 0 && d1 <= 0) {
          const ratio = d0 / (d0 - d1);
          const crossAmt = p0.amount_twd + ratio * (p1.amount_twd - p0.amount_twd);
          const crossRate =
            p0.channels[highAtSmallKey][metric] +
            ratio * (p1.channels[highAtSmallKey][metric] - p0.channels[highAtSmallKey][metric]);
          return {
            amount_twd: Math.ceil(crossAmt / 5000) * 5000,
            rate_pct: roundN(crossRate, 3),
          };
        }
      }
      return null;
    }

    return {
      points,
      crossovers: {
        ft_vs_dex_pure: findCrossover("firstrade", "dex_qqqon", "pure_fee_rate_pct"),
        ft_vs_cex_pure: findCrossover("firstrade", "cex_qqqb", "pure_fee_rate_pct"),
        cathay_vs_cex_pure: findCrossover("cathay", "cex_qqqb", "pure_fee_rate_pct"),
      },
    };
  }

  return {
    calcSecSection31Fee,
    calcUniswapxQuoteCostUsd,
    simulateBinanceOrderbookCostVsMid,
    buildDcaSchedule,
    runBenchmark,
    runCathay,
    runFirstrade,
    runCexQqqb,
    runDexUniswapx,
    runScenario,
    runEntryDaySweep,
    runScaleCurve,
  };
});
