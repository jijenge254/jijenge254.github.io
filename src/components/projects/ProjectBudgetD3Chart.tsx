import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as d3 from 'd3';
import { formatKES } from '../../shared/domain';
import type { LiveProjectBudgetBreakdown } from '../../shared/types';

interface BudgetBarDatum {
  key: string;
  label: string;
  shortLabel: string;
  amountKes: number;
  color: string;
  note: string;
}

interface ProjectBudgetD3ChartProps {
  budget: LiveProjectBudgetBreakdown;
}

function formatCompactKes(val: number): string {
  if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (val >= 1_000) return `${Math.round(val / 1_000)}k`;
  return String(Math.round(val));
}

export function ProjectBudgetD3Chart({ budget }: ProjectBudgetD3ChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [width, setWidth] = useState(560);
  const [hoveredBar, setHoveredBar] = useState<BudgetBarDatum | null>(null);

  const actualExpenditureKes = budget.baselineRecordedKes + budget.milestonePaymentsDisbursedKes;

  const data = useMemo<BudgetBarDatum[]>(
    () => [
      {
        key: 'estimated',
        label: 'Estimated Budget',
        shortLabel: 'Estimated',
        amountKes: budget.estimatedBudgetKes,
        color: '#202B28',
        note: 'Total planned project budget ceiling',
      },
      {
        key: 'planned',
        label: 'Planned Phase Spend',
        shortLabel: 'Planned',
        amountKes: budget.plannedExpenditureKes,
        color: '#6B7772',
        note: 'Target expenditure for current build stage',
      },
      {
        key: 'committed',
        label: 'Accepted Quotes Committed',
        shortLabel: 'Accepted Quotes',
        amountKes: budget.acceptedQuotesCommittedKes,
        color: '#E97936',
        note: `${budget.contributingQuotes.length} accepted supplier quotation(s)`,
      },
      {
        key: 'actual',
        label: 'Actual Disbursed',
        shortLabel: 'Actual Spent',
        amountKes: actualExpenditureKes,
        color: '#245A45',
        note: `Baseline + ${budget.contributingPayments.length} confirmed payout(s)`,
      },
    ],
    [
      budget.estimatedBudgetKes,
      budget.plannedExpenditureKes,
      budget.acceptedQuotesCommittedKes,
      budget.contributingQuotes.length,
      budget.contributingPayments.length,
      actualExpenditureKes,
    ],
  );

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver((entries) => {
      const nextWidth = entries[0]?.contentRect?.width;
      if (nextWidth && nextWidth > 220) {
        setWidth(Math.round(nextWidth));
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const svgEl = svgRef.current;
    if (!svgEl) return;

    const height = 250;
    const margin = { top: 24, right: 20, bottom: 42, left: 66 };
    const innerWidth = Math.max(180, width - margin.left - margin.right);
    const innerHeight = height - margin.top - margin.bottom;

    const svg = d3.select(svgEl);
    svg.selectAll('*').remove();
    svg.attr('viewBox', `0 0 ${width} ${height}`).attr('width', width).attr('height', height);

    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

    const maxVal = Math.max(...data.map((d) => d.amountKes), 100_000) * 1.15;

    const x = d3
      .scaleBand<string>()
      .domain(data.map((d) => d.shortLabel))
      .range([0, innerWidth])
      .padding(0.34);

    const y = d3.scaleLinear().domain([0, maxVal]).nice(4).range([innerHeight, 0]);

    // Horizontal gridlines
    const gridAxis = d3
      .axisLeft(y)
      .ticks(4)
      .tickSize(-innerWidth)
      .tickFormat(() => '');

    g.append('g')
      .attr('class', 'd3-grid')
      .call(gridAxis)
      .call((sel) => sel.select('.domain').remove())
      .call((sel) =>
        sel
          .selectAll('line')
          .attr('stroke', '#E2E6E0')
          .attr('stroke-dasharray', '3,3'),
      );

    // Y-axis
    const yAxis = d3
      .axisLeft(y)
      .ticks(4)
      .tickFormat((d) => `KES ${formatCompactKes(Number(d))}`);

    g.append('g')
      .call(yAxis)
      .call((sel) => sel.select('.domain').attr('stroke', '#D7DDD5'))
      .call((sel) => sel.selectAll('.tick line').attr('stroke', '#D7DDD5'))
      .call((sel) =>
        sel
          .selectAll('text')
          .attr('fill', '#202B28')
          .attr('opacity', 0.72)
          .style('font-size', '11px')
          .style('font-family', 'ui-monospace, SFMono-Regular, Menlo, monospace'),
      );

    // X-axis
    const xAxis = d3.axisBottom(x);
    g.append('g')
      .attr('transform', `translate(0,${innerHeight})`)
      .call(xAxis)
      .call((sel) => sel.select('.domain').attr('stroke', '#D7DDD5'))
      .call((sel) => sel.selectAll('.tick line').remove())
      .call((sel) =>
        sel
          .selectAll('text')
          .attr('fill', '#202B28')
          .style('font-size', '11px')
          .style('font-weight', '600'),
      );

    // Bars
    const bars = g
      .selectAll<SVGRectElement, BudgetBarDatum>('rect.budget-bar')
      .data(data)
      .join('rect')
      .attr('class', 'budget-bar')
      .attr('x', (d) => x(d.shortLabel) ?? 0)
      .attr('y', (d) => y(d.amountKes))
      .attr('width', x.bandwidth())
      .attr('height', (d) => Math.max(2, innerHeight - y(d.amountKes)))
      .attr('rx', 3)
      .attr('fill', (d) => d.color)
      .style('cursor', 'pointer')
      .on('mouseenter', (_event, d) => setHoveredBar(d))
      .on('mouseleave', () => setHoveredBar(null));

    bars.append('title').text((d) => `${d.label}: ${formatKES(d.amountKes)}`);

    // Value labels above bars
    g.selectAll<SVGTextElement, BudgetBarDatum>('text.bar-value')
      .data(data)
      .join('text')
      .attr('class', 'bar-value')
      .attr('x', (d) => (x(d.shortLabel) ?? 0) + x.bandwidth() / 2)
      .attr('y', (d) => Math.max(10, y(d.amountKes) - 6))
      .attr('text-anchor', 'middle')
      .attr('fill', '#202B28')
      .style('font-size', '11px')
      .style('font-weight', '600')
      .style('font-family', 'ui-monospace, SFMono-Regular, Menlo, monospace')
      .text((d) => formatCompactKes(d.amountKes));
  }, [data, width]);

  const activeDatum = hoveredBar ?? data[2];
  const pctOfBudget =
    budget.estimatedBudgetKes > 0
      ? Math.round((activeDatum.amountKes / budget.estimatedBudgetKes) * 100)
      : 0;

  return (
    <div className="bg-white border border-[#E2E6E0] rounded-md p-4 space-y-3" data-testid="project-budget-d3-chart">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h4 className="text-xs font-semibold text-[#202B28]">
            D3 Budget Distribution: Estimated vs. Quotes & Actual Expenditure
          </h4>
          <p className="text-[11px] text-[#202B28]/60">
            Hover any bar to inspect KES totals against your estimated project ceiling.
          </p>
        </div>

        <div className="bg-[#F2F4F1] border border-[#E2E6E0] rounded-sm px-3 py-1.5 text-xs flex items-center gap-2 shrink-0">
          <span
            className="w-2.5 h-2.5 rounded-[2px] shrink-0"
            style={{ backgroundColor: activeDatum.color }}
            aria-hidden="true"
          />
          <span className="font-medium text-[#202B28]">{activeDatum.label}:</span>
          <span className="font-mono font-bold tabular-nums text-[#202B28]">
            {formatKES(activeDatum.amountKes)}
          </span>
          <span className="font-mono tabular-nums text-[11px] text-[#202B28]/65">
            ({pctOfBudget}%)
          </span>
        </div>
      </div>

      <div ref={containerRef} className="w-full overflow-hidden">
        <svg
          ref={svgRef}
          role="img"
          aria-label={`Bar chart comparing Estimated Budget (${formatKES(budget.estimatedBudgetKes)}), Planned Spend (${formatKES(budget.plannedExpenditureKes)}), Accepted Quotes (${formatKES(budget.acceptedQuotesCommittedKes)}), and Actual Disbursed (${formatKES(actualExpenditureKes)}).`}
          className="w-full block"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#F2F4F1] text-[11px] text-[#202B28]/70">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          {data.map((d) => (
            <span key={d.key} className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-[2px] inline-block" style={{ backgroundColor: d.color }} />
              <span>{d.shortLabel}</span>
            </span>
          ))}
        </div>
        <span className="text-[#202B28]/55">{activeDatum.note}</span>
      </div>
    </div>
  );
}
