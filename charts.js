/**
 * Dashboard v2 極簡高易讀互動圖表引擎（大字體、整數呈現、自動適應亮色／深色雙主題）
 */
(function (root) {
  "use strict";

  const SHORT_NAME_BY_LANG = {
    zh: {
      benchmark: "無摩擦理想基準",
      cathay: "國泰複委託",
      cex_qqqb: "幣安 CEX (QQQB)",
      dex_qqqon: "Web3 錢包 (QQQon)",
      firstrade: "Firstrade 海外券商",
      firstrade_quarterly: "Firstrade (季匯)",
      firstrade_monthly: "Firstrade (逐月匯)",
    },
    en: {
      benchmark: "Frictionless Benchmark",
      cathay: "Cathay Sub-broker",
      cex_qqqb: "Binance CEX (QQQB)",
      dex_qqqon: "Web3 DEX (QQQon)",
      firstrade: "Firstrade (US Broker)",
      firstrade_quarterly: "Firstrade (Quarterly)",
      firstrade_monthly: "Firstrade (Monthly)",
    },
  };

  let currentLang = "zh";

  function setLang(lang) {
    currentLang = lang === "en" ? "en" : "zh";
  }

  function getLang() {
    return currentLang;
  }

  function shortName(key) {
    return (SHORT_NAME_BY_LANG[currentLang] && SHORT_NAME_BY_LANG[currentLang][key]) || SHORT_NAME_BY_LANG.zh[key] || key;
  }

  function fmtCompactAmt(a) {
    if (currentLang === "en") {
      if (a >= 1000000) return (a / 1000000).toFixed(a % 1000000 === 0 ? 0 : 2).replace(/\.?0+$/, "") + "M";
      return Math.round(a / 1000) + "k";
    }
    return a >= 10000 ? a / 10000 + "萬" : a / 1000 + "千";
  }

  function themeVars() {
    const cs = getComputedStyle(document.documentElement);
    const get = (k, fb) => (cs.getPropertyValue(k) || "").trim() || fb;
    const isEn = currentLang === "en";
    return {
      textMain: get("--text-main", "#f8fafc"),
      textSub: get("--text-sub", "#cbd5e1"),
      textMuted: get("--text-muted", "#94a3b8"),
      grid: get("--chart-grid", "rgba(148,163,184,0.14)"),
      zero: get("--chart-zero", "#94a3b8"),
      ch: {
        benchmark: get("--c-bench", "#e2e8f0"),
        cathay: get("--c-cathay", "#38bdf8"),
        cex_qqqb: get("--c-cex", "#10b981"),
        dex_qqqon: get("--c-dex", "#f59e0b"),
        firstrade: get("--c-ft", "#fb7185"),
        firstrade_quarterly: get("--c-ft", "#fb7185"),
        firstrade_monthly: "#e11d48",
      },
      fr: [
        { key: "fx_remittance_twd", label: isEn ? "FX & Wire" : "換匯與電匯", color: get("--f-fx", "#38bdf8") },
        { key: "trading_platform_twd", label: isEn ? "Trading Fees" : "平台手續費", color: get("--f-trade", "#10b981") },
        { key: "transfer_gas_twd", label: isEn ? "Transfer & Gas" : "轉帳與 Gas", color: get("--f-gas", "#a855f7") },
        { key: "spread_slippage_twd", label: isEn ? "Spread & Slippage" : "價差與滑價", color: get("--f-slip", "#f59e0b") },
        { key: "dividend_tax_drag_twd", label: isEn ? "Div Tax & Cash Drag" : "股息稅與閒置", color: get("--f-tax", "#fb7185") },
      ],
    };
  }

  function fmtIntTwd(v) {
    const r = Math.round(v);
    const sign = r < 0 ? "-" : "";
    return sign + "NT$ " + Math.abs(r).toLocaleString("en-US");
  }

  function fmtExactTwd(v) {
    const sign = v < 0 ? "-" : "";
    return sign + "NT$ " + Math.abs(v).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function initCanvas(canvas, heightPx) {
    const parent = canvas.parentElement;
    const w = Math.max(240, Math.floor(parent.getBoundingClientRect().width || 560));
    const h = heightPx || 300;
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = w + "px";
    canvas.style.height = h + "px";
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w, h };
  }

  function bindPointer(canvas, onMove, onLeave) {
    canvas.onmousemove = onMove;
    canvas.onmouseleave = onLeave;
    canvas.ontouchstart = (e) => {
      if (e.touches && e.touches[0]) onMove(e.touches[0]);
    };
    canvas.ontouchmove = (e) => {
      if (e.touches && e.touches[0]) onMove(e.touches[0]);
    };
    canvas.ontouchend = onLeave;
  }

  function showTip(e, html) {
    const el = document.getElementById("v2-tooltip");
    if (!el) return;
    el.innerHTML = html;
    el.style.display = "block";
    let x = e.clientX + 16;
    let y = e.clientY + 16;
    const r = el.getBoundingClientRect();
    if (x + r.width > window.innerWidth - 12) x = e.clientX - r.width - 16;
    if (y + r.height > window.innerHeight - 12) y = e.clientY - r.height - 16;
    el.style.left = Math.max(8, x) + "px";
    el.style.top = Math.max(8, y) + "px";
  }

  function hideTip() {
    const el = document.getElementById("v2-tooltip");
    if (el) el.style.display = "none";
  }

  /**
   * 圖 1：極簡五大成本拆解長條圖（桌面左右排、手機自動切換上下雙列滿版長條）
   */
  function drawFrictionBars(canvas, channels) {
    const tv = themeVars();
    const sorted = [...channels].sort((a, b) => a.total_friction_twd - b.total_friction_twd);
    const availW = Math.floor((canvas.parentElement && canvas.parentElement.getBoundingClientRect().width) || 560);
    const compact = availW < 500;
    const desiredH = compact ? Math.max(260, sorted.length * 68 + 44) : Math.max(270, sorted.length * 60 + 54);
    const { ctx, w, h } = initCanvas(canvas, desiredH);

    const padL = compact ? 10 : 148;
    const padR = compact ? 10 : 150;
    const padT = compact ? 8 : 16;
    const padB = 30;
    const plotW = Math.max(110, w - padL - padR);
    const plotH = h - padT - padB;

    let maxPos = 100;
    let minNeg = 0;
    sorted.forEach((c) => {
      let p = 0;
      let n = 0;
      tv.fr.forEach((m) => {
        const v = c[m.key] || 0;
        if (v >= 0) p += v;
        else n += v;
      });
      maxPos = Math.max(maxPos, p, c.total_friction_twd);
      minNeg = Math.min(minNeg, n, c.total_friction_twd);
    });

    const xMin = minNeg < 0 ? minNeg * 1.18 : 0;
    const xMax = maxPos * 1.08;
    const span = Math.max(1, xMax - xMin);
    const xPx = (v) => padL + ((v - xMin) / span) * plotW;

    ctx.clearRect(0, 0, w, h);

    // 格線
    ctx.font = "600 11.5px 'SF Pro Display', 'PingFang TC', sans-serif";
    const ticks = compact ? 3 : 4;
    for (let i = 0; i <= ticks; i++) {
      const val = xMin + (span * i) / ticks;
      const px = xPx(val);
      ctx.strokeStyle = tv.grid;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(px, padT);
      ctx.lineTo(px, padT + plotH);
      ctx.stroke();

      ctx.fillStyle = tv.textMuted;
      ctx.textAlign = i === 0 ? "left" : i === ticks ? "right" : "center";
      ctx.fillText(Math.round(val).toLocaleString("en-US"), px, padT + plotH + 18);
    }

    // X = 0 基準線
    ctx.strokeStyle = tv.zero;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(xPx(0), padT);
    ctx.lineTo(xPx(0), padT + plotH);
    ctx.stroke();

    const stepY = plotH / sorted.length;
    const barH = compact ? 18 : Math.min(30, stepY * 0.56);
    const hitRows = [];

    sorted.forEach((c, idx) => {
      const rowTop = padT + stepY * idx;
      const cy = compact ? rowTop + stepY * 0.68 : rowTop + stepY * 0.5;
      const y0 = cy - barH / 2;

      if (compact) {
        const lblY = rowTop + stepY * 0.28;
        ctx.fillStyle = tv.textMain;
        ctx.font = "700 12.5px 'PingFang TC', sans-serif";
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText(shortName(c.channel_key), padL, lblY);

        ctx.font = "800 12px 'SF Pro Display', 'PingFang TC', sans-serif";
        ctx.textAlign = "right";
        ctx.fillText(`${fmtIntTwd(c.total_friction_twd)} (${c.total_cost_rate_pct.toFixed(2)}%)`, padL + plotW, lblY);
      } else {
        ctx.fillStyle = tv.textMain;
        ctx.font = "700 13.5px 'PingFang TC', sans-serif";
        ctx.textAlign = "right";
        ctx.textBaseline = "middle";
        ctx.fillText(shortName(c.channel_key), padL - 14, cy);
      }

      let pCur = 0;
      let nCur = 0;
      tv.fr.forEach((m) => {
        const val = c[m.key] || 0;
        if (Math.abs(val) < 0.05) return;
        let xs, xe;
        if (val >= 0) {
          xs = xPx(pCur);
          pCur += val;
          xe = xPx(pCur);
        } else {
          xe = xPx(nCur);
          nCur += val;
          xs = xPx(nCur);
        }
        ctx.fillStyle = m.color;
        ctx.fillRect(xs, y0, Math.max(2, xe - xs), barH);
      });

      if (minNeg < 0) {
        const nx = xPx(c.total_friction_twd);
        ctx.fillStyle = tv.textMain;
        ctx.beginPath();
        ctx.arc(nx, cy, 4, 0, Math.PI * 2);
        ctx.fill();
      }

      if (!compact) {
        const labelX = Math.max(xPx(pCur), xPx(c.total_friction_twd)) + 10;
        ctx.fillStyle = tv.textMain;
        ctx.font = "800 13px 'SF Pro Display', 'PingFang TC', sans-serif";
        ctx.textAlign = "left";
        ctx.fillText(`${fmtIntTwd(c.total_friction_twd)} (${c.total_cost_rate_pct.toFixed(2)}%)`, labelX, cy);
      }

      hitRows.push({ y0: rowTop, y1: rowTop + stepY, ch: c });
    });

    bindPointer(
      canvas,
      (e) => {
        const my = e.clientY - canvas.getBoundingClientRect().top;
        const hit = hitRows.find((r) => my >= r.y0 && my <= r.y1);
        if (!hit) return hideTip();
        const c = hit.ch;
        const lines = tv.fr
          .map(
            (m) =>
              `<div class="tt-line"><span style="color:${m.color}">● ${m.label}</span><span class="num">${fmtExactTwd(c[m.key])}</span></div>`
          )
          .join("");
        const isEn = currentLang === "en";
        showTip(
          e,
          `<div class="tt-head">${shortName(c.channel_key)} | ${isEn ? "Friction Breakdown" : "成本明細"}</div>
           ${lines}
           <div class="tt-line" style="margin-top:6px;padding-top:6px;border-top:1px solid var(--border);font-weight:800">
             <span>${isEn ? "Total Friction" : "總摩擦成本"} (${c.total_cost_rate_pct.toFixed(2)}%)</span>
             <span class="num">${fmtExactTwd(c.total_friction_twd)}</span>
           </div>`
        );
      },
      hideTip
    );
  }

  /**
   * 圖 2：清爽每日台幣淨值走勢圖
   */
  function drawNavLines(canvas, benchmark, channels, hiddenSet) {
    const tv = themeVars();
    const { ctx, w, h } = initCanvas(canvas, 305);
    const compact = w < 480;
    const padL = compact ? 52 : 68;
    const padR = compact ? 22 : 26;
    const padT = 16;
    const padB = 34;
    const plotW = Math.max(120, w - padL - padR);
    const plotH = h - padT - padB;

    const series = [benchmark, ...channels].filter((s) => !(hiddenSet && hiddenSet.has(s.channel_key)));
    const dates = benchmark.daily_nav.map((d) => d.date);
    const n = dates.length;
    if (n < 2 || !series.length) return;

    let yMin = Infinity;
    let yMax = -Infinity;
    series.forEach((s) => {
      s.daily_nav.forEach((p) => {
        if (p.nav_twd > 0) {
          yMin = Math.min(yMin, p.nav_twd);
          yMax = Math.max(yMax, p.nav_twd);
        }
      });
    });
    if (!Number.isFinite(yMin)) {
      yMin = 0;
      yMax = 10000;
    }
    const padY = Math.max(250, (yMax - yMin) * 0.1);
    yMin = Math.max(0, yMin - padY);
    yMax += padY;

    const xPx = (i) => padL + (i / (n - 1)) * plotW;
    const yPx = (v) => padT + plotH - ((v - yMin) / Math.max(1, yMax - yMin)) * plotH;

    function render(hoverIdx) {
      ctx.clearRect(0, 0, w, h);

      ctx.font = "600 12px 'SF Pro Display', sans-serif";
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      for (let t = 0; t <= 4; t++) {
        const val = yMin + ((yMax - yMin) * t) / 4;
        const py = yPx(val);
        ctx.strokeStyle = tv.grid;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(padL, py);
        ctx.lineTo(padL + plotW, py);
        ctx.stroke();

        ctx.fillStyle = tv.textMuted;
        const txt =
          currentLang === "en"
            ? val >= 1000000
              ? (val / 1000000).toFixed(2) + "M"
              : val >= 1000
                ? (val / 1000).toFixed(1) + "k"
                : Math.round(val).toLocaleString("en-US")
            : val >= 10000
              ? (val / 10000).toFixed(1) + "萬"
              : Math.round(val).toLocaleString("en-US");
        ctx.fillText(txt, padL - 10, py);
      }

      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      const steps = Math.min(compact ? 3 : 5, n - 1);
      for (let s = 0; s <= steps; s++) {
        const i = Math.round((s / steps) * (n - 1));
        ctx.fillStyle = tv.textMuted;
        ctx.fillText(dates[i].slice(0, 7).replace("-", "/"), xPx(i), padT + plotH + 10);
      }

      series.forEach((s) => {
        const col = tv.ch[s.channel_key] || tv.ch.cathay;
        ctx.save();
        ctx.strokeStyle = col;
        ctx.lineWidth = s.channel_key === "benchmark" ? 2.0 : 2.8;
        if (s.channel_key === "benchmark") ctx.setLineDash([6, 5]);
        ctx.beginPath();
        s.daily_nav.forEach((p, idx) => {
          if (idx === 0) ctx.moveTo(xPx(idx), yPx(p.nav_twd));
          else ctx.lineTo(xPx(idx), yPx(p.nav_twd));
        });
        ctx.stroke();
        ctx.restore();
      });

      if (hoverIdx !== null) {
        const hx = xPx(hoverIdx);
        ctx.strokeStyle = tv.zero;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(hx, padT);
        ctx.lineTo(hx, padT + plotH);
        ctx.stroke();

        series.forEach((s) => {
          const pt = s.daily_nav[hoverIdx];
          if (!pt) return;
          ctx.fillStyle = tv.ch[s.channel_key] || "#fff";
          ctx.beginPath();
          ctx.arc(hx, yPx(pt.nav_twd), 4.5, 0, Math.PI * 2);
          ctx.fill();
        });
      }
    }

    render(null);

    bindPointer(
      canvas,
      (e) => {
        const mx = e.clientX - canvas.getBoundingClientRect().left;
        const idx = Math.round(Math.max(0, Math.min(1, (mx - padL) / plotW)) * (n - 1));
        render(idx);
        const rows = series
          .map((s) => ({
            k: s.channel_key,
            v: s.daily_nav[idx] ? s.daily_nav[idx].nav_twd : 0,
          }))
          .sort((a, b) => b.v - a.v)
          .map(
            (r) =>
              `<div class="tt-line"><span style="color:${tv.ch[r.k]}">● ${shortName(r.k)}</span><span class="num" style="font-weight:700">${fmtIntTwd(r.v)}</span></div>`
          )
          .join("");
        const exitSuffix = currentLang === "en" ? " (Final Exit Net)" : "（期末出金實拿）";
        showTip(
          e,
          `<div class="tt-head">${dates[idx]}${idx === n - 1 ? exitSuffix : ""}</div>${rows}`
        );
      },
      () => {
        render(null);
        hideTip();
      }
    );
  }

  /**
   * 圖 3：規模黃金交叉曲線（大字標註交叉門檻）
   */
  function drawScaleCurve(canvas, scaleData, metricKey, inspectAmt) {
    const tv = themeVars();
    const availW = Math.floor((canvas.parentElement && canvas.parentElement.getBoundingClientRect().width) || 560);
    const compact = availW < 520;
    const { ctx, w, h } = initCanvas(canvas, compact ? 290 : 360);
    const pts = scaleData.points;
    const padL = compact ? 44 : 62;
    const padR = compact ? 18 : 28;
    const padT = 26;
    const padB = 40;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;

    const minL = Math.log10(pts[0].amount_twd);
    const maxL = Math.log10(pts[pts.length - 1].amount_twd);
    const xAmt = (a) => padL + ((Math.log10(a) - minL) / (maxL - minL)) * plotW;

    const keys = Object.keys(pts[0].channels);
    const yMax = 5.0;
    const yMin = metricKey === "wealth_loss_pct_of_principal" ? -0.5 : 0;
    const yPx = (v) => {
      const c = Math.max(yMin, Math.min(yMax, v));
      return padT + plotH - ((c - yMin) / (yMax - yMin)) * plotH;
    };

    function render(activeAmt) {
      ctx.clearRect(0, 0, w, h);

      ctx.font = "600 12.5px 'SF Pro Display', sans-serif";
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      for (let t = 0; t <= 5; t++) {
        const val = yMin + ((yMax - yMin) * t) / 5;
        const py = yPx(val);
        ctx.strokeStyle = tv.grid;
        ctx.beginPath();
        ctx.moveTo(padL, py);
        ctx.lineTo(padL + plotW, py);
        ctx.stroke();
        ctx.fillStyle = tv.textMuted;
        ctx.fillText(val.toFixed(1) + "%", padL - 10, py);
      }

      const xTicks = compact
        ? [5000, 25000, 150000, 500000, 1500000]
        : [5000, 25000, 60000, 150000, 300000, 500000, 1000000, 1500000];
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      xTicks.forEach((a) => {
        const px = xAmt(a);
        ctx.strokeStyle = tv.grid;
        ctx.beginPath();
        ctx.moveTo(px, padT);
        ctx.lineTo(px, padT + plotH);
        ctx.stroke();
        ctx.fillStyle = tv.textMuted;
        ctx.fillText(fmtCompactAmt(a), px, padT + plotH + 12);
      });

      if (metricKey === "pure_fee_rate_pct") {
        const c1 = scaleData.crossovers.ft_vs_dex_pure;
        if (c1) {
          const cx = xAmt(c1.amount_twd);
          const cy = yPx(c1.rate_pct);
          ctx.save();
          ctx.strokeStyle = tv.ch.dex_qqqon;
          ctx.setLineDash([5, 4]);
          ctx.beginPath();
          ctx.moveTo(cx, padT);
          ctx.lineTo(cx, padT + plotH);
          ctx.stroke();
          ctx.restore();

          ctx.fillStyle = tv.ch.dex_qqqon;
          ctx.beginPath();
          ctx.arc(cx, cy, 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.font = compact ? "700 11px 'PingFang TC', sans-serif" : "800 12.5px 'PingFang TC', sans-serif";
          const lbl1 = compact
            ? fmtCompactAmt(c1.amount_twd)
            : currentLang === "en"
              ? `${fmtCompactAmt(c1.amount_twd)}: Firstrade beats Web3`
              : `${c1.amount_twd / 10000}萬：Firstrade 超車 Web3`;
          ctx.textAlign = cx > w * 0.65 ? "right" : "left";
          ctx.fillText(lbl1, cx > w * 0.65 ? cx - 8 : cx + 8, cy - 10);
        }

        const c2 = scaleData.crossovers.ft_vs_cex_pure;
        if (c2) {
          const cx = xAmt(c2.amount_twd);
          const cy = yPx(c2.rate_pct);
          ctx.save();
          ctx.strokeStyle = tv.ch.cex_qqqb;
          ctx.setLineDash([5, 4]);
          ctx.beginPath();
          ctx.moveTo(cx, padT);
          ctx.lineTo(cx, padT + plotH);
          ctx.stroke();
          ctx.restore();

          ctx.fillStyle = tv.ch.cex_qqqb;
          ctx.beginPath();
          ctx.arc(cx, cy, 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.font = compact ? "700 11px 'PingFang TC', sans-serif" : "800 12.5px 'PingFang TC', sans-serif";
          ctx.textAlign = "right";
          const lbl2 = compact
            ? fmtCompactAmt(c2.amount_twd)
            : currentLang === "en"
              ? `${fmtCompactAmt(c2.amount_twd)}: beats Binance`
              : `${c2.amount_twd / 10000}萬：超車幣安`;
          ctx.fillText(lbl2, cx - 9, cy - 12);
        }
      }

      keys.forEach((k) => {
        ctx.strokeStyle = tv.ch[k];
        ctx.lineWidth = 3;
        ctx.beginPath();
        pts.forEach((p, i) => {
          const px = xAmt(p.amount_twd);
          const py = yPx(p.channels[k][metricKey]);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.stroke();
      });

      const cur = activeAmt || inspectAmt;
      if (cur) {
        const ax = xAmt(Math.max(pts[0].amount_twd, Math.min(pts[pts.length - 1].amount_twd, cur)));
        ctx.strokeStyle = tv.ch.cathay;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(ax, padT);
        ctx.lineTo(ax, padT + plotH);
        ctx.stroke();
      }
    }

    render(null);

    bindPointer(
      canvas,
      (e) => {
        const ratio = Math.max(0, Math.min(1, (e.clientX - canvas.getBoundingClientRect().left - padL) / plotW));
        const amt = Math.pow(10, minL + ratio * (maxL - minL));
        let best = pts[0];
        pts.forEach((p) => {
          if (Math.abs(Math.log10(p.amount_twd) - Math.log10(amt)) < Math.abs(Math.log10(best.amount_twd) - Math.log10(amt))) {
            best = p;
          }
        });
        render(best.amount_twd);
        const lines = keys
          .map((k) => ({ k, v: best.channels[k][metricKey] }))
          .sort((a, b) => a.v - b.v)
          .map(
            (r) =>
              `<div class="tt-line"><span style="color:${tv.ch[r.k]}">● ${shortName(r.k)}</span><span class="num" style="font-weight:700">${r.v.toFixed(2)}%</span></div>`
          )
          .join("");
        const hdr = currentLang === "en" ? `Lump Sum ${fmtIntTwd(best.amount_twd)}` : `單筆投入 ${fmtIntTwd(best.amount_twd)}`;
        showTip(e, `<div class="tt-head">${hdr}</div>${lines}`);
      },
      () => {
        render(null);
        hideTip();
      }
    );
  }

  /**
   * 圖 4：壓力測試「原本基準 vs. 調整後」清爽橫向對比圖（手機自動改上下滿版）
   */
  function drawStressBars(canvas, baseList, stressList) {
    const tv = themeVars();
    const availW = Math.floor((canvas.parentElement && canvas.parentElement.getBoundingClientRect().width) || 560);
    const compact = availW < 500;
    const desiredH = compact ? Math.max(250, stressList.length * 72 + 34) : Math.max(250, stressList.length * 64 + 44);
    const { ctx, w, h } = initCanvas(canvas, desiredH);
    const padL = compact ? 10 : 148;
    const padR = compact ? 10 : 120;
    const padT = compact ? 8 : 16;
    const padB = 22;
    const plotW = Math.max(110, w - padL - padR);
    const plotH = h - padT - padB;

    const baseMap = {};
    baseList.forEach((b) => (baseMap[b.channel_key] = b));

    let maxVal = 2.0;
    stressList.forEach((s) => {
      const b = baseMap[s.channel_key];
      maxVal = Math.max(maxVal, s.total_cost_rate_pct, b ? b.total_cost_rate_pct : 0);
    });
    maxVal *= 1.15;

    const xPx = (v) => padL + (Math.max(0, v) / maxVal) * plotW;

    ctx.clearRect(0, 0, w, h);
    for (let i = 0; i <= 4; i++) {
      const val = (maxVal * i) / 4;
      const px = xPx(val);
      ctx.strokeStyle = tv.grid;
      ctx.beginPath();
      ctx.moveTo(px, padT);
      ctx.lineTo(px, padT + plotH);
      ctx.stroke();
    }

    const stepY = plotH / stressList.length;
    stressList.forEach((s, idx) => {
      const rowTop = padT + stepY * idx;
      const cy = compact ? rowTop + stepY * 0.66 : rowTop + stepY * 0.5;
      const b = baseMap[s.channel_key] || s;
      const diff = s.total_cost_rate_pct - b.total_cost_rate_pct;
      const diffTxt = Math.abs(diff) >= 0.01 ? ` (${diff > 0 ? "+" : ""}${diff.toFixed(2)}%)` : "";

      if (compact) {
        const lblY = rowTop + stepY * 0.24;
        ctx.fillStyle = tv.textMain;
        ctx.font = "700 12.5px 'PingFang TC', sans-serif";
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText(shortName(s.channel_key), padL, lblY);

        ctx.font = "800 12px 'SF Pro Display', sans-serif";
        ctx.textAlign = "right";
        ctx.fillText(`${s.total_cost_rate_pct.toFixed(2)}%${diffTxt}`, padL + plotW, lblY);

        ctx.fillStyle = tv.grid.replace("0.14", "0.42").replace("0.08", "0.25");
        ctx.fillRect(padL, cy - 10, Math.max(2, xPx(b.total_cost_rate_pct) - padL), 8);

        ctx.fillStyle = tv.ch[s.channel_key] || tv.ch.cex_qqqb;
        ctx.fillRect(padL, cy, Math.max(2, xPx(s.total_cost_rate_pct) - padL), 12);
      } else {
        ctx.fillStyle = tv.textMain;
        ctx.font = "700 13.5px 'PingFang TC', sans-serif";
        ctx.textAlign = "right";
        ctx.textBaseline = "middle";
        ctx.fillText(shortName(s.channel_key), padL - 14, cy);

        ctx.fillStyle = tv.grid.replace("0.14", "0.42").replace("0.08", "0.25");
        ctx.fillRect(padL, cy - 13, Math.max(2, xPx(b.total_cost_rate_pct) - padL), 10);

        ctx.fillStyle = tv.ch[s.channel_key] || tv.ch.cex_qqqb;
        const sw = Math.max(2, xPx(s.total_cost_rate_pct) - padL);
        ctx.fillRect(padL, cy + 1, sw, 14);

        ctx.fillStyle = tv.textMain;
        ctx.font = "800 13px 'SF Pro Display', sans-serif";
        ctx.textAlign = "left";
        ctx.fillText(`${s.total_cost_rate_pct.toFixed(2)}%${diffTxt}`, padL + sw + 10, cy + 7);
      }
    });
  }

  /**
   * 圖 5：全區間進場日勝率色帶與純費率圖（含 Y 軸百分比與互動 Tooltip）
   */
  function drawSweepSimple(canvas, sweep) {
    const tv = themeVars();
    const { ctx, w, h } = initCanvas(canvas, 240);
    const compact = w < 480;
    const series = sweep.series;
    const n = series.length;
    const padL = compact ? 44 : 56;
    const padR = compact ? 26 : 34;
    const padT = 16;
    const padB = 42;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;

    const keys = Object.keys(series[0].channels);
    let yMax = 2.0;
    series.forEach((p) => keys.forEach((k) => (yMax = Math.max(yMax, Math.min(9, p.channels[k].pure_fee_rate_pct)))));
    yMax = Math.ceil(yMax * 1.15 * 2) / 2;

    const xPx = (i) => padL + (n > 1 ? (i / (n - 1)) * plotW : 0);
    const yPx = (v) => padT + plotH - (Math.min(yMax, v) / yMax) * plotH;

    function render(hoverIdx) {
      ctx.clearRect(0, 0, w, h);

      // Y 軸網格與百分比刻度
      ctx.font = "600 12px 'SF Pro Display', sans-serif";
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      for (let t = 0; t <= 4; t++) {
        const val = (yMax * t) / 4;
        const py = yPx(val);
        ctx.strokeStyle = tv.grid;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(padL, py);
        ctx.lineTo(padL + plotW, py);
        ctx.stroke();

        ctx.fillStyle = tv.textMuted;
        ctx.fillText(val.toFixed(1) + "%", padL - 10, py);
      }

      keys.forEach((k) => {
        ctx.strokeStyle = tv.ch[k];
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        series.forEach((p, i) => {
          if (i === 0) ctx.moveTo(xPx(i), yPx(p.channels[k].pure_fee_rate_pct));
          else ctx.lineTo(xPx(i), yPx(p.channels[k].pure_fee_rate_pct));
        });
        ctx.stroke();
      });

      const ry = padT + plotH + 8;
      const cw = Math.max(2, plotW / n + 0.8);
      series.forEach((p, i) => {
        ctx.fillStyle = tv.ch[p.winner_net] || "#64748b";
        ctx.fillRect(xPx(i) - cw / 2, ry, cw, 10);
      });

      ctx.font = "600 12px 'SF Pro Display', sans-serif";
      ctx.fillStyle = tv.textMuted;
      ctx.textAlign = "center";
      ctx.textBaseline = "alphabetic";
      const xSteps = compact ? 2 : 4;
      for (let s = 0; s <= xSteps; s++) {
        const idx = Math.round((s / xSteps) * (n - 1));
        ctx.fillText(series[idx].entry_date.slice(0, 7).replace("-", "/"), xPx(idx), ry + 26);
      }

      if (hoverIdx !== null) {
        const hx = xPx(hoverIdx);
        ctx.strokeStyle = tv.zero;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(hx, padT);
        ctx.lineTo(hx, ry + 10);
        ctx.stroke();

        keys.forEach((k) => {
          const val = series[hoverIdx].channels[k].pure_fee_rate_pct;
          ctx.fillStyle = tv.ch[k];
          ctx.beginPath();
          ctx.arc(hx, yPx(val), 4, 0, Math.PI * 2);
          ctx.fill();
        });
      }
    }

    render(null);

    bindPointer(
      canvas,
      (e) => {
        const mx = e.clientX - canvas.getBoundingClientRect().left;
        const idx = Math.round(Math.max(0, Math.min(1, (mx - padL) / plotW)) * (n - 1));
        render(idx);
        const pt = series[idx];
        const isEn = currentLang === "en";
        const rows = keys
          .map((k) => ({ k, ...pt.channels[k] }))
          .sort((a, b) => b.final_twd_net - a.final_twd_net)
          .map(
            (r) =>
              `<div class="tt-line"><span style="color:${tv.ch[r.k]}">● ${shortName(r.k)}</span><span class="num">${fmtIntTwd(r.final_twd_net)} (${isEn ? "Fee " : "費率 "}${r.pure_fee_rate_pct.toFixed(2)}%)</span></div>`
          )
          .join("");
        const head = isEn
          ? `Entry ${pt.entry_date} | #1 ${shortName(pt.winner_net)}`
          : `若於 ${pt.entry_date} 買進｜第 1 名：${shortName(pt.winner_net)}`;
        showTip(e, `<div class="tt-head">${head}</div>${rows}`);
      },
      () => {
        render(null);
        hideTip();
      }
    );
  }

  /**
   * 圖 6：清爽版代幣追蹤偏離圖（開盤 vs. 週末休市）
   */
  function drawTrackingSimple(canvas, calRows) {
    const tv = themeVars();
    const { ctx, w, h } = initCanvas(canvas, 280);
    const compact = w < 480;
    const rows = calRows.filter((r) => r.qqqon_dev_vs_ref_pct !== null || r.qqqb_dev_vs_ref_pct !== null);
    const n = rows.length;
    const padL = compact ? 44 : 58;
    const padR = compact ? 24 : 34;
    const padT = 16;
    const padB = 34;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;

    const maxAbs = 2.0;
    const xPx = (i) => padL + (i / (n - 1)) * plotW;
    const yPx = (v) => padT + plotH / 2 - (Math.max(-maxAbs, Math.min(maxAbs, v)) / maxAbs) * (plotH / 2);

    function render(hoverIdx) {
      ctx.clearRect(0, 0, w, h);
      [-2, -1, 0, 1, 2].forEach((val) => {
        const py = yPx(val);
        ctx.strokeStyle = val === 0 ? tv.zero : tv.grid;
        ctx.lineWidth = val === 0 ? 1.4 : 1;
        ctx.beginPath();
        ctx.moveTo(padL, py);
        ctx.lineTo(padL + plotW, py);
        ctx.stroke();

        ctx.fillStyle = tv.textMuted;
        ctx.font = "600 12px 'SF Pro Display', sans-serif";
        ctx.textAlign = "right";
        ctx.fillText((val > 0 ? "+" : "") + val + "%", padL - 10, py + 4);
      });

      // QQQon
      ctx.strokeStyle = tv.ch.dex_qqqon;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      let s1 = false;
      rows.forEach((r, i) => {
        if (r.qqqon_dev_vs_ref_pct === null) return;
        if (!s1) {
          ctx.moveTo(xPx(i), yPx(r.qqqon_dev_vs_ref_pct));
          s1 = true;
        } else ctx.lineTo(xPx(i), yPx(r.qqqon_dev_vs_ref_pct));
      });
      ctx.stroke();

      // QQQB
      ctx.strokeStyle = tv.ch.cex_qqqb;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      let s2 = false;
      rows.forEach((r, i) => {
        if (r.qqqb_dev_vs_ref_pct === null) return;
        if (!s2) {
          ctx.moveTo(xPx(i), yPx(r.qqqb_dev_vs_ref_pct));
          s2 = true;
        } else ctx.lineTo(xPx(i), yPx(r.qqqb_dev_vs_ref_pct));
      });
      ctx.stroke();

      // 週末休市紅點
      rows.forEach((r, i) => {
        if (!r.is_us_open && r.qqqb_dev_vs_ref_pct !== null) {
          ctx.fillStyle = tv.ch.firstrade;
          ctx.beginPath();
          ctx.arc(xPx(i), yPx(r.qqqb_dev_vs_ref_pct), 2.6, 0, Math.PI * 2);
          ctx.fill();
        }
      });

      ctx.textAlign = "center";
      ctx.fillStyle = tv.textMuted;
      const xSteps = compact ? 3 : 5;
      for (let s = 0; s <= xSteps; s++) {
        const idx = Math.round((s / xSteps) * (n - 1));
        ctx.fillText(rows[idx].date.slice(0, 7).replace("-", "/"), xPx(idx), padT + plotH + 12);
      }

      if (hoverIdx !== null) {
        ctx.strokeStyle = tv.zero;
        ctx.beginPath();
        ctx.moveTo(xPx(hoverIdx), padT);
        ctx.lineTo(xPx(hoverIdx), padT + plotH);
        ctx.stroke();
      }
    }

    render(null);
    bindPointer(
      canvas,
      (e) => {
        const idx = Math.round(
          Math.max(0, Math.min(1, (e.clientX - canvas.getBoundingClientRect().left - padL) / plotW)) * (n - 1)
        );
        render(idx);
        const r = rows[idx];
        const isEn = currentLang === "en";
        const statusTxt = r.is_us_open
          ? isEn ? "US Market Open" : "美股開盤日"
          : isEn ? "US Market Closed" : "美股週末／假日休市";
        showTip(
          e,
          `<div class="tt-head">${r.date} (${statusTxt})</div>
           ${
             r.qqqb_dev_vs_ref_pct !== null
               ? `<div class="tt-line"><span style="color:${tv.ch.cex_qqqb}">● ${isEn ? "Binance QQQB Dev." : "幣安 QQQB 偏離"}</span><span class="num">${r.qqqb_dev_vs_ref_pct >= 0 ? "+" : ""}${r.qqqb_dev_vs_ref_pct.toFixed(2)}%</span></div>`
               : ""
           }
           ${
             r.qqqon_dev_vs_ref_pct !== null
               ? `<div class="tt-line"><span style="color:${tv.ch.dex_qqqon}">● ${isEn ? "Ondo QQQon Dev." : "Ondo QQQon 偏離"}</span><span class="num">${r.qqqon_dev_vs_ref_pct >= 0 ? "+" : ""}${r.qqqon_dev_vs_ref_pct.toFixed(2)}%</span></div>`
               : ""
           }`
        );
      },
      () => {
        render(null);
        hideTip();
      }
    );
  }

  root.RWAChartsV2 = {
    SHORT_NAME: SHORT_NAME_BY_LANG.zh,
    shortName,
    setLang,
    getLang,
    fmtCompactAmt,
    themeVars,
    fmtIntTwd,
    fmtExactTwd,
    drawFrictionBars,
    drawNavLines,
    drawScaleCurve,
    drawStressBars,
    drawSweepSimple,
    drawTrackingSimple,
  };
})(typeof self !== "undefined" ? self : this);
