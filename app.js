/**
 * Dashboard v2 極簡高易讀版主控制器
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

  const st = {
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

  function plainReasonTag(ch, isChamp, mode) {
    if (isChamp) {
      if (ch.channel_key === "cathay") {
        if (mode === "dca") return "✅ 定期定額每筆僅 US$0.1 且免電匯費，小額最省";
        const cd = ch.notes.cash_drag_twd_component || 0;
        if (cd < -20) return `✅ 均一價 US$3＋空頭留 ${ch.notes.idle_cash_pct}% 現金意外少賠 ${CH.fmtIntTwd(Math.abs(cd))}`;
        return "✅ 單筆均一價 US$3 免跨境電匯，實拿金額居冠";
      }
      if (ch.channel_key === "cex_qqqb") return "✅ 雙邊比例費僅約 0.30% 且支援碎股，零閒置損耗";
      if (ch.channel_key === "dex_qqqon") return "✅ 碎股免整股閒置，牛市下實拿勝過傳統整股門檻";
      return "✅ 大額資金成功稀釋固定電匯費，0 佣金＋DRIP 勝出";
    }
    if (ch.channel_key === "cathay") {
      const cd = ch.notes.cash_drag_twd_component || 0;
      if (mode === "lump" && cd > 100) {
        return `⚠️ 限買整股留 ${ch.notes.idle_cash_pct}% 閒置現金，牛市少賺 ${CH.fmtIntTwd(cd)}`;
      }
      return "買賣均一價 US$3，無跨境電匯負擔";
    }
    if (ch.channel_key === "cex_qqqb") {
      return "⚡ 免電匯費、盤口滑價極低，與第 1 名差距極微";
    }
    if (ch.channel_key === "dex_qqqon") {
      return `⚠️ UniswapX 隱性報價價差共吃掉 ${CH.fmtIntTwd(ch.spread_slippage_twd)}`;
    }
    return `⚠️ 跨境匯出與期末出金電匯費共吃掉 ${CH.fmtIntTwd(ch.fx_remittance_twd)}`;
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
      $("lbl-amt-title").textContent = "③ 每月投入金額";
      rng.min = 1000;
      rng.max = 50000;
      rng.step = 1000;
      const list = [3000, 5000, 10000, 20000];
      pills.innerHTML = list
        .map(
          (v) =>
            `<button type="button" class="q-pill ${st.sim.amountTwd === v ? "active" : ""}" data-v="${v}">每月 ${v >= 10000 ? v / 10000 + "萬" : v / 1000 + "千"}</button>`
        )
        .join("");
      $("wrap-dca-day").style.display = "block";
      $("wrap-ft-freq").style.display = "block";
      $("wrap-cathay-whole").style.display = "none";
    } else {
      $("lbl-amt-title").textContent = "③ 單筆投入總金額";
      rng.min = 5000;
      rng.max = 1000000;
      rng.step = 5000;
      const list = [25000, 60000, 75000, 300000, 1000000];
      pills.innerHTML = list
        .map(
          (v) =>
            `<button type="button" class="q-pill ${st.sim.amountTwd === v ? "active" : ""}" data-v="${v}">${v / 10000}萬</button>`
        )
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

    // 主畫面 Firstrade 只顯示所選那一種（預設季匯），不重複塞兩張 Firstrade 卡片讓畫面變亂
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
    $("sim-takeaway").innerHTML = `
      <div>
        🏆 總投入 <span class="num">${CH.fmtIntTwd(res.benchmark.total_invested_twd)}</span>：
        <strong>「${CH.SHORT_NAME[best.channel_key]}」</strong>實拿最多（<span class="num">${CH.fmtIntTwd(best.final_twd_net)}</span>），
        比最後一名多拿回 <span class="num">${CH.fmtIntTwd(diffWorst)}</span>！
      </div>
      <div class="takeaway-sub num">
        期間：${res.startDate.replace(/-/g, "/")} → ${res.endDate.replace(/-/g, "/")}｜理想無摩擦基準：${CH.fmtIntTwd(res.benchmark.final_twd_net)} (${res.benchmark.net_return_pct >= 0 ? "+" : ""}${res.benchmark.net_return_pct.toFixed(1)}%)
      </div>
    `;

    // 2. 四張大字整數卡片
    const maxRate = Math.max(3, ...sorted.map((c) => Math.abs(c.total_cost_rate_pct)));
    $("sim-cards").innerHTML = sorted
      .map((c, idx) => {
        const col = tv.ch[c.channel_key] || tv.ch.cathay;
        const barPct = Math.min(100, Math.max(4, (Math.max(0, c.total_cost_rate_pct) / maxRate) * 100));
        const up = c.net_return_pct >= 0;
        let displayTitle = CH.SHORT_NAME[c.channel_key];
        if (c.channel_key === "firstrade_quarterly" && st.sim.ftFreq === 1) displayTitle = "Firstrade (逐月匯)";

        return `
          <div class="ch-card ${idx === 0 ? "winner" : ""}" title="滑鼠提示：精確淨值 ${CH.fmtExactTwd(c.final_twd_net)}｜精確摩擦 ${CH.fmtExactTwd(c.total_friction_twd)}">
            <div class="card-head">
              <div class="ch-title">
                <span class="dot" style="background:${col}"></span>
                <span>${displayTitle}</span>
              </div>
              <span class="rank-badge ${idx === 0 ? "first" : ""}">${idx === 0 ? "🏆 最省第 1 名" : `第 ${idx + 1} 名`}</span>
            </div>

            <div class="hero-money-label">期末出金實拿台幣</div>
            <div class="hero-money-row">
              <div class="hero-money num">${CH.fmtIntTwd(c.final_twd_net)}</div>
              <span class="ret-pill num ${up ? "up" : "down"}">${up ? "+" : ""}${c.net_return_pct.toFixed(1)}%</span>
            </div>

            <div class="cost-line">
              <span style="color:var(--text-muted)">被吃掉的總成本</span>
              <strong class="num">${CH.fmtIntTwd(c.total_friction_twd)}（${c.total_cost_rate_pct.toFixed(2)}%）</strong>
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
          `<span class="leg-pill ${st.sim.hiddenNav.has(s.channel_key) ? "off" : ""}" data-k="${s.channel_key}"><span class="leg-box" style="background:${tv.ch[s.channel_key]}"></span>${CH.SHORT_NAME[s.channel_key]}</span>`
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
    $("tbl-summary").innerHTML = `
      <thead>
        <tr>
          <th>管道名稱</th>
          <th>總投入</th>
          <th>期末實拿台幣</th>
          <th>報酬率</th>
          <th>換匯與電匯</th>
          <th>平台手續費</th>
          <th>轉帳與 Gas</th>
          <th>價差與滑價</th>
          <th>股息稅與閒置</th>
          <th>總摩擦成本</th>
          <th>總成本率</th>
        </tr>
      </thead>
      <tbody>
        ${[res.benchmark, ...sorted]
          .map(
            (r) => `<tr>
            <td style="font-weight:700;color:${tv.ch[r.channel_key]}">● ${CH.SHORT_NAME[r.channel_key]}</td>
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
      .map((c) => `<option value="${c.channel_key}" ${c.channel_key === st.sim.ledgerKey ? "selected" : ""}>${CH.SHORT_NAME[c.channel_key]}</option>`)
      .join("");
    renderLedger();
  }

  function renderLedger() {
    const res = st.sim.lastRes;
    if (!res) return;
    const ch = res.channels.find((c) => c.channel_key === st.sim.ledgerKey) || res.channels[0];
    $("tbl-ledger").innerHTML = `
      <thead>
        <tr>
          <th>日期</th>
          <th style="text-align:left">動作</th>
          <th>台幣收支</th>
          <th>成交價 (USD)</th>
          <th>股數／顆數變動</th>
          <th>當筆費用</th>
          <th style="text-align:left">白話說明</th>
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
            <td style="text-align:left;white-space:normal;min-width:240px;color:var(--text-sub)">${e.fee_note || ""}</td>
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
    $("sweep-cards").innerHTML = keys
      .map((k) => {
        const w = sw.winCountsNet[k] || 0;
        const pct = ((w / sw.totalTestedDays) * 100).toFixed(1);
        return `
          <div class="ch-card" style="padding:14px 16px">
            <div class="ch-title"><span class="dot" style="background:${tv.ch[k]}"></span>${CH.SHORT_NAME[k]}</div>
            <div class="hero-money num" style="font-size:24px">${pct}% <span style="font-size:13px;color:var(--text-muted);font-weight:600">(${w}/${sw.totalTestedDays} 天奪冠)</span></div>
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

    $("scale-cards").innerHTML = `
      <div class="ch-card">
        <div class="ch-title" style="color:${tv.ch.cathay}">💡 小額單筆（12.5 萬以下）</div>
        <div class="hero-money" style="font-size:23px">${st.scale.win === "main" ? "選 幣安 CEX 或 國泰" : "選 國泰複委託"}</div>
        <div class="plain-tag">免付 NT$800 跨境電匯固定門檻；但買國泰單筆要注意湊滿 1 股（約台幣 2 萬出頭）</div>
      </div>
      <div class="ch-card winner">
        <div class="ch-title" style="color:${tv.ch.dex_qqqon}">★ 黃金交叉 ①：超車 Web3 錢包</div>
        <div class="hero-money num" style="font-size:26px">${cDex ? CH.fmtIntTwd(cDex.amount_twd) + " 起" : "—"}</div>
        <div class="plain-tag">投入超過此金額後，Firstrade 固定電匯費率比 UniswapX 比例價差更便宜</div>
      </div>
      <div class="ch-card">
        <div class="ch-title" style="color:${tv.ch.cex_qqqb}">★ 黃金交叉 ②：超車 幣安 CEX</div>
        <div class="hero-money num" style="font-size:26px">${st.scale.win === "main" && cCex ? CH.fmtIntTwd(cCex.amount_twd) + " 起" : "15 個月區間無 QQQB"}</div>
        <div class="plain-tag">${st.scale.win === "main" ? "突破 113.5 萬後，幣安訂單簿大單滑價上升，Firstrade 0 佣金正式勝出" : "延伸 15 個月區間主要比較國泰、Firstrade 與 Web3 QQQon"}</div>
      </div>
    `;

    CH.drawScaleCurve($("cv-scale"), sc, st.scale.metric, st.scale.amt);
    $("leg-scale").innerHTML = Object.keys(sc.points[0].channels)
      .map((k) => `<span class="leg-pill" style="cursor:default"><span class="leg-box" style="background:${tv.ch[k]}"></span>${CH.SHORT_NAME[k]}</span>`)
      .join("");

    renderScaleDetail(startDate);
  }

  function renderScaleDetail(startDate) {
    const tv = CH.themeVars();
    const amt = st.scale.amt;
    $("lbl-sc-amt").textContent = CH.fmtIntTwd(amt);
    $("sc-table-title").textContent = `單筆投入 ${CH.fmtIntTwd(amt)} 時，各管道花費從最省到最貴排行`;

    const sim = ENG.runScenario(DATA, {
      mode: "lump",
      startDate,
      endDate: END_DATE,
      lumpEntryDate: startDate,
      amountTwd: amt,
      useOrderbookWalk: true,
    });

    const sorted = [...sim.channels].sort((a, b) => a.pure_fee_rate_pct - b.pure_fee_rate_pct);
    $("tbl-scale").innerHTML = `
      <thead>
        <tr>
          <th>排行與管道</th>
          <th>實際付出的手續費</th>
          <th>純手續費率</th>
          <th>整股閒置機會成本</th>
          <th>期末實拿台幣</th>
          <th style="text-align:left">白話備註</th>
        </tr>
      </thead>
      <tbody>
        ${sorted
          .map((r, i) => {
            const cd = r.notes.cash_drag_twd_component || 0;
            let note = "支援碎股，資金 100% 投入";
            if (r.channel_key === "cathay") note = `買進 ${r.notes.whole_shares_bought} 整股，剩餘 ${r.notes.idle_cash_pct}% 現金放交割戶`;
            else if (r.channel_key === "firstrade") note = "單次電匯固定費已被本金稀釋";
            else if (r.channel_key === "cex_qqqb") note = "含真實 100 檔訂單簿吃單滑價";
            else if (r.channel_key === "dex_qqqon") note = "比例報價價差隨金額放大而變貴";

            return `<tr>
              <td style="font-weight:800;color:${tv.ch[r.channel_key]}">${i === 0 ? "🏆 " : `#${i + 1} `}${CH.SHORT_NAME[r.channel_key]}</td>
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
    const t = st.stress.target;
    if (t === "main_dca") {
      return { mode: "dca", startDate: MAIN_DCA_START, endDate: END_DATE, dcaStartYm: "2026-07", dcaEndYm: "2026-11", amountTwd: 5000, ftGroupSize: 3, includeFtMonthlyControl: false, overrides: ov };
    }
    if (t === "ext_dca") {
      return { mode: "dca", startDate: EXT_START, endDate: END_DATE, dcaStartYm: "2025-09", dcaEndYm: "2026-11", amountTwd: 5000, ftGroupSize: 3, includeFtMonthlyControl: false, overrides: ov };
    }
    if (t === "main_lump") {
      return { mode: "lump", startDate: MAIN_LUMP_START, endDate: END_DATE, lumpEntryDate: MAIN_LUMP_START, amountTwd: 25000, overrides: ov };
    }
    return { mode: "lump", startDate: MAIN_LUMP_START, endDate: END_DATE, lumpEntryDate: MAIN_LUMP_START, amountTwd: 300000, useOrderbookWalk: true, overrides: ov };
  }

  function renderStress() {
    const s = st.stress;
    $("v-ft").textContent = `US$ ${s.ftUsd}`;
    $("v-cex").textContent = s.cexSlipPct === 0 ? "實測盤口" : `${s.cexSlipPct.toFixed(2)}%`;
    $("v-ux").textContent = `${s.uxPropPct.toFixed(2)}%`;
    $("v-gas").textContent = s.gasGwei === 0 ? "歷史實測" : `${s.gasGwei} Gwei`;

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

    $("stress-banner").innerHTML = same
      ? `<div>✅ <strong>結論穩健：</strong>即使套用壓力條件，最省錢第 1 名依然是 <strong>「${CH.SHORT_NAME[sChamp.channel_key]}」</strong>！</div>`
      : `<div>⚠️ <strong>排名翻轉：</strong>在極端壓力下，第 1 名由 ${CH.SHORT_NAME[bChamp.channel_key]} 變為 <strong>「${CH.SHORT_NAME[sChamp.channel_key]}」</strong></div>`;

    CH.drawStressBars($("cv-stress"), baseRes.channels, strRes.channels);

    const scStr = ENG.runScaleCurve(DATA, { startDate: MAIN_LUMP_START, endDate: END_DATE, overrides: ov });
    const c1 = scStr.crossovers.ft_vs_dex_pure;
    const c2 = scStr.crossovers.ft_vs_cex_pure;
    $("stress-cross-note").innerHTML =
      `📐 在此設定下，Firstrade 超車 Web3 錢包門檻為 <strong class="num">${c1 ? CH.fmtIntTwd(c1.amount_twd) : "＞150萬"}</strong>｜` +
      `超車幣安 CEX 門檻為 <strong class="num">${c2 ? CH.fmtIntTwd(c2.amount_twd) : "＞150萬"}</strong>`;

    CH.drawTrackingSimple($("cv-tracking"), DATA.calendar);
  }

  function redrawCurrentTab() {
    if (st.tab === "p-sim") renderSim();
    else if (st.tab === "p-scale") renderScale();
    else if (st.tab === "p-stress") renderStress();
  }

  function bindAll() {
    // 亮色／深色主題一鍵切換
    $("btn-theme").onclick = () => {
      st.theme = st.theme === "dark" ? "light" : "dark";
      if (st.theme === "light") {
        document.documentElement.setAttribute("data-theme", "light");
        $("btn-theme").textContent = "🌙 切換深色模式";
      } else {
        document.documentElement.removeAttribute("data-theme");
        $("btn-theme").textContent = "☀️ 切換亮色模式";
      }
      redrawCurrentTab();
    };

    $("btn-authors").onclick = () => $("authors-pill").classList.toggle("hidden");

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
    syncSimAmountUI();
    renderSim();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
