import { formatRM } from './store.js?v=20';
import { t } from './i18n.js?v=20';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function renderCategoryDonutChart(container, breakdownData, totalExpense, hideBalances = false, onSelect = null) {
  if (!container) return;
  if (!breakdownData || !breakdownData.length || totalExpense <= 0) {
    container.innerHTML = `<div class="empty-box" style="padding:18px 8px;">${escapeHtml(t('no_expense_yet'))}</div>`;
    return;
  }

  let items = breakdownData.slice(0, 5);
  if (breakdownData.length > 5) {
    const rest = breakdownData.slice(5);
    const restAmt = rest.reduce((s, r) => s + (Number(r.amount) || 0), 0);
    const restPct = totalExpense > 0 ? Math.max(1, Math.round((restAmt / totalExpense) * 100)) : 0;
    items.push({
      categoryId: null,
      displayName: t('other_grouped'),
      name: t('other_grouped'),
      color: '#94A3B8',
      amount: restAmt,
      percent: restPct,
    });
  }

  const r = 50;
  const cx = 70;
  const cy = 70;
  const C = 2 * Math.PI * r;
  const gap = items.length > 1 ? 2.4 : 0;
  let offsetAcc = 0;

  const circles = items.map((item) => {
    const ratio = totalExpense > 0 ? (Number(item.amount) || 0) / totalExpense : 0;
    const rawLen = ratio * C;
    const segLen = Math.max(2, rawLen - gap);
    const dashOffset = -offsetAcc;
    offsetAcc += rawLen;
    const drillAttr = item.categoryId ? `data-cat-drill="${escapeHtml(item.categoryId)}" style="cursor:pointer;"` : '';
    return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${item.color || '#64748B'}" stroke-width="18" stroke-dasharray="${segLen.toFixed(2)} ${(C - segLen).toFixed(2)}" stroke-dashoffset="${dashOffset.toFixed(2)}" stroke-linecap="butt" ${drillAttr} />`;
  }).join('');

  const centerVal = hideBalances ? 'RM ••••' : formatRM(totalExpense, false);
  const centerSize = centerVal.length > 11 ? '0.72rem' : centerVal.length > 9 ? '0.82rem' : '0.9rem';

  const legendHtml = items.map((item) => {
    const label = item.displayName || item.name;
    const tag = item.categoryId ? 'button' : 'div';
    const typeAttr = item.categoryId ? `type="button" data-cat-drill="${escapeHtml(item.categoryId)}"` : '';
    return `
      <${tag} ${typeAttr} class="donut-legend-row${item.categoryId ? ' clickable' : ''}">
        <span class="donut-legend-left">
          <span class="dot" style="background:${item.color || '#64748B'};"></span>
          <span class="donut-legend-name">${escapeHtml(label)}</span>
        </span>
        <span class="donut-legend-pct num">${item.percent}%</span>
      </${tag}>
    `;
  }).join('');

  container.innerHTML = `
    <div class="donut-layout">
      <div class="donut-wrap">
        <svg viewBox="0 0 140 140" style="display:block; width:100%; height:auto;" role="img" aria-label="${escapeHtml(t('aria_donut'))}">
          <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="var(--surface-2)" stroke-width="18" />
          <g transform="rotate(-90 ${cx} ${cy})">
            ${circles}
          </g>
        </svg>
        <div class="donut-center">
          <div class="donut-center-val num" style="font-size:${centerSize};">${escapeHtml(centerVal)}</div>
          <div class="donut-center-sub">${escapeHtml(t('spent_label'))}</div>
        </div>
      </div>
      <div class="donut-legend">
        ${legendHtml}
      </div>
    </div>
  `;

  if (onSelect) {
    container.querySelectorAll('[data-cat-drill]').forEach((el) => {
      el.addEventListener('click', () => {
        if (el.dataset.catDrill) onSelect(el.dataset.catDrill);
      });
    });
  }
}

export function renderCategoryList(container, breakdownData, totalExpense, hideBalances = false, onSelect = null) {
  if (!container) return;
  if (!breakdownData || !breakdownData.length || totalExpense <= 0) {
    container.innerHTML = `<div class="empty-box">${escapeHtml(t('no_expense_yet'))}</div>`;
    return;
  }

  const maxAmt = breakdownData[0]?.amount || 1;
  const rowsHtml = breakdownData.map((item) => {
    const pctBar = Math.max(4, Math.round((item.amount / maxAmt) * 100));
    const label = item.displayName || item.name;
    return `
      <button type="button" class="cat-row" data-cat-drill="${escapeHtml(item.categoryId)}">
        <div class="cat-row-top">
          <div class="cat-row-left">
            <span class="dot" style="background:${item.color};"></span>
            <span class="cat-row-name">${escapeHtml(label)}</span>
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
    container.innerHTML = `<div class="empty-box">${escapeHtml(t('no_cashflow_yet'))}</div>`;
    return;
  }

  const maxVal = Math.max(100, ...monthsData.flatMap((m) => [m.income, m.expense]));
  const H = 168;
  const padL = 8;
  const padR = 8;
  const padT = 12;
  const padB = 26;
  const colW = 54;
  const W = Math.max(360, padL + padR + monthsData.length * colW);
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
    const axisLabel = (m.month === 0 || idx === 0) ? `${m.label} '${String(m.year).slice(-2)}` : m.label;

    return `
      <g class="cf-bar-group" data-idx="${idx}" style="cursor:pointer;">
        <rect x="${(cx - groupW / 2 + 2).toFixed(1)}" y="${padT}" width="${(groupW - 4).toFixed(1)}" height="${plotH + 18}" rx="6" fill="currentColor" fill-opacity="${isLast ? '0.04' : '0'}" />
        <rect x="${(cx - barW - 2).toFixed(1)}" y="${incY.toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(2, incH).toFixed(1)}" rx="3" fill="#22C55E" />
        <rect x="${(cx + 2).toFixed(1)}" y="${expY.toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(2, expH).toFixed(1)}" rx="3" fill="#EF4444" />
        <text x="${cx.toFixed(1)}" y="${H - 7}" text-anchor="middle" font-size="11" font-weight="${isLast ? '600' : '400'}" fill="currentColor" fill-opacity="${isLast ? '0.95' : '0.55'}">${escapeHtml(axisLabel)}</text>
      </g>
    `;
  }).join('');

  const defaultMonth = monthsData[monthsData.length - 1];
  const renderNote = (m) => `
    <span><strong>${escapeHtml(m.label)} ${m.year}</strong></span>
    <span class="num text-income">${escapeHtml(t('chart_in'))} ${formatRM(m.income, hideBalances)}</span>
    <span class="num text-expense">${escapeHtml(t('chart_out'))} ${formatRM(m.expense, hideBalances)}</span>
  `;

  container.innerHTML = `
    <div class="chart-legend">
      <div class="legend-dots">
        <span class="legend-item"><span class="dot" style="background:#22C55E"></span>${escapeHtml(t('chart_in'))}</span>
        <span class="legend-item"><span class="dot" style="background:#EF4444"></span>${escapeHtml(t('chart_out'))}</span>
      </div>
      <span>${escapeHtml(t('tap_month'))}</span>
    </div>
    <div class="chart-scroll" id="cf-chart-scroll">
      <svg viewBox="0 0 ${W} ${H}" style="display:block; width:${W}px; min-width:100%; height:${H}px;" role="img" aria-label="${escapeHtml(t('aria_chart_6m'))}">
        ${gridLines}
        <line x1="${padL}" y1="${padT + plotH}" x2="${W - padR}" y2="${padT + plotH}" stroke="currentColor" stroke-opacity="0.14" />
        ${groups}
      </svg>
    </div>
    <div class="chart-note" id="cf-chart-detail">${renderNote(defaultMonth)}</div>
  `;

  const scrollEl = container.querySelector('#cf-chart-scroll');
  if (scrollEl) {
    scrollEl.scrollLeft = scrollEl.scrollWidth;
    requestAnimationFrame(() => {
      scrollEl.scrollLeft = scrollEl.scrollWidth;
    });
  }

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
    ? t('pace_zero', { day: activeDay, amount: formatRM(curAtDay, hideBalances) })
    : diffAtDay <= 0
      ? t('pace_lower', { diff: formatRM(Math.abs(diffAtDay), hideBalances), prev: prevLabel })
      : t('pace_higher', { diff: formatRM(diffAtDay, hideBalances), prev: prevLabel });

  container.innerHTML = `
    <div class="chart-legend">
      <div class="legend-dots">
        <span class="legend-item"><span class="dot" style="background:#EF4444"></span>${escapeHtml(curLabel)}</span>
        <span class="legend-item"><span class="dot" style="background:#6B7280"></span>${escapeHtml(prevLabel)}</span>
      </div>
      <span>${escapeHtml(t('day_range', { days }))}</span>
    </div>
    <svg viewBox="0 0 ${W} ${H}" style="display:block; width:100%; height:auto;" role="img" aria-label="${escapeHtml(t('aria_chart_pace'))}">
      ${gridLines}
      <line x1="${padL}" y1="${padT + plotH}" x2="${W - padR}" y2="${padT + plotH}" stroke="currentColor" stroke-opacity="0.14" />
      <polyline points="${prevPts}" fill="none" stroke="#6B7280" stroke-width="1.8" stroke-dasharray="4 4" stroke-opacity="0.7" />
      <polyline points="${curPts}" fill="none" stroke="#EF4444" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
      <circle cx="${toX(lastIdx).toFixed(1)}" cy="${toY(curCum[lastIdx] || 0).toFixed(1)}" r="4" fill="#EF4444" />
      ${xLabels}
    </svg>
    <div class="chart-note">
      <span>${escapeHtml(paceText)}</span>
      <span class="text-muted num">${escapeHtml(t('day_num', { day: activeDay }))}</span>
    </div>
  `;
}
