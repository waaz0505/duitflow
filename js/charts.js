import { formatRM } from './store.js?v=12';

export function renderCategoryList(container, breakdownData, totalExpense, hideBalances = false, onSelect = null) {
  if (!container) return;
  if (!breakdownData || !breakdownData.length || totalExpense <= 0) {
    container.innerHTML = '<div class="empty-box">Tiada perbelanjaan direkodkan lagi.</div>';
    return;
  }

  const maxAmt = breakdownData[0]?.amount || 1;
  const rowsHtml = breakdownData.map((item) => {
    const pctBar = Math.max(4, Math.round((item.amount / maxAmt) * 100));
    return `
      <button type="button" class="cat-row" data-cat-drill="${item.categoryId}">
        <div class="cat-row-top">
          <div class="cat-row-left">
            <span class="dot" style="background:${item.color};"></span>
            <span class="cat-row-name">${item.name}</span>
          </div>
          <div class="cat-row-right">
            <span class="text-muted num" style="font-size:0.76rem;">${item.percent}%</span>
            <span class="num" style="font-weight:600;">${formatRM(item.amount, hideBalances)}</span>
            <span class="text-muted">›</span>
          </div>
        </div>
        <div class="bar-track">
          <div class="bar-fill" style="width:${pctBar}%; background:${item.color};"></div>
        </div>
      </button>
    `;
  }).join('');

  container.innerHTML = `<div class="cat-list">${rowsHtml}</div>`;

  if (onSelect) {
    container.querySelectorAll('[data-cat-drill]').forEach((btn) => {
      btn.addEventListener('click', () => onSelect(btn.dataset.catDrill));
    });
  }
}

export function renderSixMonthChart(container, monthsData, hideBalances = false) {
  if (!container) return;
  if (!monthsData || !monthsData.length) {
    container.innerHTML = '<div class="empty-box">Tiada data aliran tunai lagi.</div>';
    return;
  }

  const maxVal = Math.max(100, ...monthsData.flatMap((m) => [m.income, m.expense]));
  const W = 360;
  const H = 164;
  const padL = 8;
  const padR = 8;
  const padT = 12;
  const padB = 26;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const groupW = plotW / monthsData.length;
  const barW = Math.min(14, groupW * 0.28);

  const gridLines = [0.25, 0.5, 0.75, 1].map((f) => {
    const y = padT + plotH * (1 - f);
    return `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="currentColor" stroke-opacity="0.07" />`;
  }).join('');

  const groups = monthsData.map((m, idx) => {
    const cx = padL + groupW * idx + groupW / 2;
    const incH = (m.income / maxVal) * plotH;
    const expH = (m.expense / maxVal) * plotH;
    const incY = padT + plotH - incH;
    const expY = padT + plotH - expH;
    const isLast = idx === monthsData.length - 1;

    return `
      <g class="cf-bar-group" data-idx="${idx}" style="cursor:pointer;">
        <rect x="${(cx - groupW / 2 + 2).toFixed(1)}" y="${padT}" width="${(groupW - 4).toFixed(1)}" height="${plotH + 18}" rx="6" fill="currentColor" fill-opacity="${isLast ? '0.04' : '0'}" />
        <rect x="${(cx - barW - 2).toFixed(1)}" y="${incY.toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(2, incH).toFixed(1)}" rx="3" fill="#22C55E" />
        <rect x="${(cx + 2).toFixed(1)}" y="${expY.toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(2, expH).toFixed(1)}" rx="3" fill="#EF4444" />
        <text x="${cx.toFixed(1)}" y="${H - 7}" text-anchor="middle" font-size="11" font-weight="${isLast ? '600' : '400'}" fill="currentColor" fill-opacity="${isLast ? '0.95' : '0.55'}">${m.label}</text>
      </g>
    `;
  }).join('');

  const defaultMonth = monthsData[monthsData.length - 1];
  const renderNote = (m) => `
    <span><strong>${m.label} ${m.year}</strong></span>
    <span class="num text-income">Masuk ${formatRM(m.income, hideBalances)}</span>
    <span class="num text-expense">Keluar ${formatRM(m.expense, hideBalances)}</span>
  `;

  container.innerHTML = `
    <div class="chart-legend">
      <div class="legend-dots">
        <span class="legend-item"><span class="dot" style="background:#22C55E"></span>Masuk</span>
        <span class="legend-item"><span class="dot" style="background:#EF4444"></span>Keluar</span>
      </div>
      <span>Ketik bulan</span>
    </div>
    <svg viewBox="0 0 ${W} ${H}" style="display:block; width:100%; height:auto;" role="img" aria-label="Graf 6 bulan">
      ${gridLines}
      <line x1="${padL}" y1="${padT + plotH}" x2="${W - padR}" y2="${padT + plotH}" stroke="currentColor" stroke-opacity="0.14" />
      ${groups}
    </svg>
    <div class="chart-note" id="cf-chart-detail">${renderNote(defaultMonth)}</div>
  `;

  const detailBox = container.querySelector('#cf-chart-detail');
  container.querySelectorAll('.cf-bar-group').forEach((g) => {
    g.addEventListener('click', () => {
      const idx = Number(g.dataset.idx);
      container.querySelectorAll('.cf-bar-group rect:first-child').forEach((r, rIdx) => {
        r.setAttribute('fill-opacity', rIdx === idx ? '0.06' : '0');
      });
      detailBox.innerHTML = renderNote(monthsData[idx]);
    });
  });
}

export function renderMonthPaceChart(container, burnData, hideBalances = false) {
  if (!container) return;
  const { days, activeDay, curCum, prevCum, curAtDay, prevAtDay, diffAtDay, prevLabel, curLabel } = burnData;

  const maxVal = Math.max(100, ...curCum, ...prevCum);
  const W = 360;
  const H = 164;
  const padL = 8;
  const padR = 8;
  const padT = 12;
  const padB = 26;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const toX = (idx) => padL + (idx / Math.max(1, days - 1)) * plotW;
  const toY = (val) => padT + plotH - (val / maxVal) * plotH;

  const prevPts = prevCum.map((v, i) => `${toX(i).toFixed(1)},${toY(v).toFixed(1)}`).join(' ');
  const curPts = curCum.map((v, i) => `${toX(i).toFixed(1)},${toY(v).toFixed(1)}`).join(' ');
  const lastIdx = Math.max(0, curCum.length - 1);

  const gridLines = [0.25, 0.5, 0.75, 1].map((f) => {
    const y = padT + plotH * (1 - f);
    return `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="currentColor" stroke-opacity="0.07" />`;
  }).join('');

  const xLabels = [1, 10, 20, days].map((d) => `
    <text x="${toX(d - 1).toFixed(1)}" y="${H - 7}" text-anchor="middle" font-size="10" fill="currentColor" fill-opacity="0.55">${d}</text>
  `).join('');

  const paceText = prevAtDay === 0
    ? `Jumlah hari ke-${activeDay}: ${formatRM(curAtDay, hideBalances)}`
    : diffAtDay <= 0
      ? `${formatRM(Math.abs(diffAtDay), hideBalances)} lebih rendah drpd ${prevLabel}`
      : `${formatRM(diffAtDay, hideBalances)} lebih tinggi drpd ${prevLabel}`;

  container.innerHTML = `
    <div class="chart-legend">
      <div class="legend-dots">
        <span class="legend-item"><span class="dot" style="background:#EF4444"></span>${curLabel}</span>
        <span class="legend-item"><span class="dot" style="background:#6B7280"></span>${prevLabel}</span>
      </div>
      <span>Hari 1–${days}</span>
    </div>
    <svg viewBox="0 0 ${W} ${H}" style="display:block; width:100%; height:auto;" role="img" aria-label="Perbandingan belanja bulan ini">
      ${gridLines}
      <line x1="${padL}" y1="${padT + plotH}" x2="${W - padR}" y2="${padT + plotH}" stroke="currentColor" stroke-opacity="0.14" />
      <polyline points="${prevPts}" fill="none" stroke="#6B7280" stroke-width="1.8" stroke-dasharray="4 4" stroke-opacity="0.7" />
      <polyline points="${curPts}" fill="none" stroke="#EF4444" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
      <circle cx="${toX(lastIdx).toFixed(1)}" cy="${toY(curCum[lastIdx] || 0).toFixed(1)}" r="4" fill="#EF4444" />
      ${xLabels}
    </svg>
    <div class="chart-note">
      <span>${paceText}</span>
      <span class="text-muted num">Hari ${activeDay}</span>
    </div>
  `;
}
