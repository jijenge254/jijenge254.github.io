import React, { useEffect, useRef, useState } from 'react';
import * as d3 from 'd3';
import type { AdminAnalyticsSummary } from '../../shared/types';

interface AdminAnalyticsDashboardProps {
  analytics: AdminAnalyticsSummary;
}

const VERIFICATION_COLORS: Record<string, string> = {
  business_reviewed: '#245A45',
  credential_checked: '#2F7359',
  reference_checked: '#53B18A',
  identity_reviewed: '#202B28',
  phone_verified: '#E97936',
  demo_profile: '#94A39D',
};

export function AdminAnalyticsDashboard({ analytics }: AdminAnalyticsDashboardProps) {
  return (
    <div className="space-y-4" data-testid="admin-analytics-dashboard">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="font-display font-bold text-lg text-[#202B28]">
            Platform Analytics & Marketplace Health
          </h2>
          <p className="text-xs text-[#202B28]/65">
            Live D3 visualizations of daily account registrations, active vs. paused listings per category, and business verification tiers.
          </p>
        </div>
        <span className="text-xs font-mono text-[#245A45] font-semibold">
          Synced with Live Governance State
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-4 bg-white border border-[#E2E6E0] rounded-md p-5 flex flex-col justify-between">
          <DailySignUpsD3Chart data={analytics.dailySignUps} />
        </div>
        <div className="lg:col-span-4 bg-white border border-[#E2E6E0] rounded-md p-5 flex flex-col justify-between">
          <CategoryVolumeD3Chart data={analytics.listingsByCategory} />
        </div>
        <div className="lg:col-span-4 bg-white border border-[#E2E6E0] rounded-md p-5 flex flex-col justify-between">
          <VerificationDonutD3Chart data={analytics.verificationDistribution} />
        </div>
      </div>
    </div>
  );
}

function DailySignUpsD3Chart({ data }: { data: AdminAnalyticsSummary['dailySignUps'] }) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [width, setWidth] = useState(340);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => setWidth(Math.max(260, Math.round(el.getBoundingClientRect().width)));
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const svgEl = svgRef.current;
    if (!svgEl) return;

    const svg = d3.select(svgEl);
    svg.selectAll('*').remove();

    const height = 210;
    const margin = { top: 18, right: 16, bottom: 32, left: 32 };
    const innerWidth = Math.max(120, width - margin.left - margin.right);
    const innerHeight = height - margin.top - margin.bottom;

    svg.attr('viewBox', `0 0 ${width} ${height}`).attr('width', width).attr('height', height);
    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

    if (data.length === 0) {
      g.append('text')
        .attr('x', innerWidth / 2)
        .attr('y', innerHeight / 2)
        .attr('text-anchor', 'middle')
        .attr('fill', '#202B28')
        .attr('font-size', 11)
        .text('No registration records yet');
      return;
    }

    const x = d3
      .scalePoint<string>()
      .domain(data.map((d) => d.label))
      .range([0, innerWidth])
      .padding(0.25);

    const maxCount = Math.max(2, d3.max(data, (d) => d.cumulative) ?? 2);
    const y = d3.scaleLinear().domain([0, maxCount]).nice().range([innerHeight, 0]);

    const yTicks = y.ticks(4).filter((v) => Number.isInteger(v));

    // Horizontal gridlines
    g.append('g')
      .call(
        d3
          .axisLeft(y)
          .tickValues(yTicks)
          .tickSize(-innerWidth)
          .tickFormat(() => ''),
      )
      .call((axis) => axis.select('.domain').remove())
      .call((axis) =>
        axis.selectAll('line').attr('stroke', '#E2E6E0').attr('stroke-dasharray', '3,3'),
      );

    // Y axis
    g.append('g')
      .call(d3.axisLeft(y).tickValues(yTicks).tickFormat(d3.format('d')))
      .call((axis) => axis.select('.domain').attr('stroke', '#D7DDD5'))
      .call((axis) =>
        axis.selectAll('text').attr('fill', '#202B28').attr('opacity', 0.7).attr('font-size', 10),
      );

    // X axis
    g.append('g')
      .attr('transform', `translate(0,${innerHeight})`)
      .call(d3.axisBottom(x))
      .call((axis) => axis.select('.domain').attr('stroke', '#D7DDD5'))
      .call((axis) =>
        axis.selectAll('text').attr('fill', '#202B28').attr('opacity', 0.7).attr('font-size', 10),
      );

    // Area under cumulative growth curve
    const area = d3
      .area<AdminAnalyticsSummary['dailySignUps'][number]>()
      .x((d) => x(d.label) ?? 0)
      .y0(innerHeight)
      .y1((d) => y(d.cumulative))
      .curve(d3.curveMonotoneX);

    g.append('path').datum(data).attr('fill', '#245A45').attr('fill-opacity', 0.14).attr('d', area);

    // Cumulative growth line
    const line = d3
      .line<AdminAnalyticsSummary['dailySignUps'][number]>()
      .x((d) => x(d.label) ?? 0)
      .y((d) => y(d.cumulative))
      .curve(d3.curveMonotoneX);

    g.append('path')
      .datum(data)
      .attr('fill', 'none')
      .attr('stroke', '#245A45')
      .attr('stroke-width', 2.4)
      .attr('d', line);

    // Daily sign-up bars at bottom
    const barWidth = Math.min(20, Math.max(8, innerWidth / Math.max(1, data.length * 3)));
    g.selectAll('rect.daily-bar')
      .data(data)
      .enter()
      .append('rect')
      .attr('class', 'daily-bar')
      .attr('x', (d) => (x(d.label) ?? 0) - barWidth / 2)
      .attr('y', (d) => y(d.count))
      .attr('width', barWidth)
      .attr('height', (d) => Math.max(2, innerHeight - y(d.count)))
      .attr('rx', 2)
      .attr('fill', '#E97936')
      .attr('opacity', 0.85);

    // Cumulative data points
    g.selectAll('circle.signup-dot')
      .data(data)
      .enter()
      .append('circle')
      .attr('class', 'signup-dot')
      .attr('cx', (d) => x(d.label) ?? 0)
      .attr('cy', (d) => y(d.cumulative))
      .attr('r', 3.5)
      .attr('fill', '#245A45')
      .attr('stroke', '#FFFFFF')
      .attr('stroke-width', 1.5);
  }, [data, width]);

  const totalSignUps = data.length > 0 ? data[data.length - 1].cumulative : 0;

  return (
    <div ref={containerRef} className="space-y-3" data-testid="admin-d3-signups">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="font-display font-bold text-sm text-[#202B28]">Daily Sign-Up Trends</h3>
          <p className="text-[11px] text-[#202B28]/65">Daily registrations & cumulative accounts</p>
        </div>
        <span className="font-mono font-bold text-sm text-[#245A45] tabular-nums">
          {totalSignUps} total
        </span>
      </div>
      <svg ref={svgRef} role="img" aria-label="D3 chart showing daily sign-up trends" className="w-full overflow-visible" />
      <div className="flex items-center gap-4 text-[11px] text-[#202B28]/70 pt-1 border-t border-[#F2F4F1]">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 bg-[#245A45] inline-block rounded-[2px]" />
          Cumulative Accounts
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 bg-[#E97936] inline-block rounded-[2px]" />
          Daily Sign-Ups
        </span>
      </div>
    </div>
  );
}

function CategoryVolumeD3Chart({ data }: { data: AdminAnalyticsSummary['listingsByCategory'] }) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [width, setWidth] = useState(340);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => setWidth(Math.max(260, Math.round(el.getBoundingClientRect().width)));
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const svgEl = svgRef.current;
    if (!svgEl) return;

    const svg = d3.select(svgEl);
    svg.selectAll('*').remove();

    const height = 210;
    const margin = { top: 18, right: 16, bottom: 38, left: 32 };
    const innerWidth = Math.max(120, width - margin.left - margin.right);
    const innerHeight = height - margin.top - margin.bottom;

    svg.attr('viewBox', `0 0 ${width} ${height}`).attr('width', width).attr('height', height);
    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

    if (data.length === 0) {
      g.append('text')
        .attr('x', innerWidth / 2)
        .attr('y', innerHeight / 2)
        .attr('text-anchor', 'middle')
        .attr('fill', '#202B28')
        .attr('font-size', 11)
        .text('No product listings available');
      return;
    }

    const shortLabel = (name: string) => name.split('&')[0].trim();
    const x = d3
      .scaleBand<string>()
      .domain(data.map((d) => shortLabel(d.categoryName)))
      .range([0, innerWidth])
      .padding(0.32);

    const maxTotal = Math.max(2, d3.max(data, (d) => d.totalCount) ?? 2);
    const y = d3.scaleLinear().domain([0, maxTotal]).nice().range([innerHeight, 0]);

    const yTicks = y.ticks(4).filter((v) => Number.isInteger(v));

    g.append('g')
      .call(
        d3
          .axisLeft(y)
          .tickValues(yTicks)
          .tickSize(-innerWidth)
          .tickFormat(() => ''),
      )
      .call((axis) => axis.select('.domain').remove())
      .call((axis) =>
        axis.selectAll('line').attr('stroke', '#E2E6E0').attr('stroke-dasharray', '3,3'),
      );

    g.append('g')
      .call(d3.axisLeft(y).tickValues(yTicks).tickFormat(d3.format('d')))
      .call((axis) => axis.select('.domain').attr('stroke', '#D7DDD5'))
      .call((axis) =>
        axis.selectAll('text').attr('fill', '#202B28').attr('opacity', 0.7).attr('font-size', 10),
      );

    g.append('g')
      .attr('transform', `translate(0,${innerHeight})`)
      .call(d3.axisBottom(x))
      .call((axis) => axis.select('.domain').attr('stroke', '#D7DDD5'))
      .call((axis) =>
        axis.selectAll('text').attr('fill', '#202B28').attr('opacity', 0.8).attr('font-size', 10),
      );

    // Stacked Active + Paused bars
    const groups = g
      .selectAll('g.cat-group')
      .data(data)
      .enter()
      .append('g')
      .attr('class', 'cat-group')
      .attr('transform', (d) => `translate(${x(shortLabel(d.categoryName)) ?? 0},0)`);

    groups
      .append('rect')
      .attr('x', 0)
      .attr('y', (d) => y(d.activeCount))
      .attr('width', x.bandwidth())
      .attr('height', (d) => Math.max(0, innerHeight - y(d.activeCount)))
      .attr('rx', 2)
      .attr('fill', '#245A45');

    groups
      .filter((d) => d.pausedCount > 0)
      .append('rect')
      .attr('x', 0)
      .attr('y', (d) => y(d.totalCount))
      .attr('width', x.bandwidth())
      .attr('height', (d) => Math.max(0, y(d.activeCount) - y(d.totalCount)))
      .attr('rx', 2)
      .attr('fill', '#E97936');

    groups
      .append('text')
      .attr('x', x.bandwidth() / 2)
      .attr('y', (d) => y(d.totalCount) - 5)
      .attr('text-anchor', 'middle')
      .attr('fill', '#202B28')
      .attr('font-size', 10)
      .attr('font-weight', 600)
      .text((d) => `${d.totalCount}`);
  }, [data, width]);

  const totalListings = data.reduce((sum, item) => sum + item.totalCount, 0);

  return (
    <div ref={containerRef} className="space-y-3" data-testid="admin-d3-categories">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="font-display font-bold text-sm text-[#202B28]">Listing Volume per Category</h3>
          <p className="text-[11px] text-[#202B28]/65">Active vs. paused material listings</p>
        </div>
        <span className="font-mono font-bold text-sm text-[#245A45] tabular-nums">
          {totalListings} SKUs
        </span>
      </div>
      <svg ref={svgRef} role="img" aria-label="D3 bar chart showing listing volume per category" className="w-full overflow-visible" />
      <div className="flex items-center gap-4 text-[11px] text-[#202B28]/70 pt-1 border-t border-[#F2F4F1]">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 bg-[#245A45] inline-block rounded-[2px]" />
          Active Listings
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 bg-[#E97936] inline-block rounded-[2px]" />
          Paused by Admin
        </span>
      </div>
    </div>
  );
}

function VerificationDonutD3Chart({ data }: { data: AdminAnalyticsSummary['verificationDistribution'] }) {
  const svgRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    const svgEl = svgRef.current;
    if (!svgEl) return;

    const svg = d3.select(svgEl);
    svg.selectAll('*').remove();

    const size = 132;
    const radius = size / 2;
    const innerRadius = 38;
    const outerRadius = radius - 4;

    svg.attr('viewBox', `0 0 ${size} ${size}`).attr('width', size).attr('height', size);
    const g = svg.append('g').attr('transform', `translate(${radius},${radius})`);

    const total = data.reduce((sum, d) => sum + d.count, 0);
    if (total === 0) {
      g.append('text')
        .attr('text-anchor', 'middle')
        .attr('dy', '0.35em')
        .attr('font-size', 11)
        .text('0');
      return;
    }

    const pie = d3
      .pie<AdminAnalyticsSummary['verificationDistribution'][number]>()
      .sort(null)
      .value((d) => d.count);

    const arc = d3
      .arc<d3.PieArcDatum<AdminAnalyticsSummary['verificationDistribution'][number]>>()
      .innerRadius(innerRadius)
      .outerRadius(outerRadius)
      .padAngle(0.03)
      .cornerRadius(2);

    g.selectAll('path.donut-slice')
      .data(pie(data))
      .enter()
      .append('path')
      .attr('class', 'donut-slice')
      .attr('d', arc)
      .attr('fill', (d) => VERIFICATION_COLORS[d.data.level] ?? '#245A45');

    g.append('text')
      .attr('text-anchor', 'middle')
      .attr('dy', '-0.1em')
      .attr('fill', '#202B28')
      .attr('font-size', 20)
      .attr('font-weight', 700)
      .text(`${total}`);

    g.append('text')
      .attr('text-anchor', 'middle')
      .attr('dy', '1.3em')
      .attr('fill', '#202B28')
      .attr('opacity', 0.65)
      .attr('font-size', 10)
      .text('Storefronts');
  }, [data]);

  return (
    <div className="space-y-3" data-testid="admin-d3-verification">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="font-display font-bold text-sm text-[#202B28]">Business Verification Mix</h3>
          <p className="text-[11px] text-[#202B28]/65">Current trust status across storefronts</p>
        </div>
        <span className="font-mono font-bold text-sm text-[#245A45] tabular-nums">
          {data.length} tiers
        </span>
      </div>

      <div className="flex items-center gap-4 py-1">
        <svg
          ref={svgRef}
          role="img"
          aria-label="D3 donut chart showing business verification distribution"
          className="shrink-0"
        />
        <ul className="flex-1 space-y-2 text-xs">
          {data.map((item) => (
            <li key={item.level} className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 min-w-0">
                <span
                  className="w-2.5 h-2.5 rounded-[2px] shrink-0"
                  style={{ backgroundColor: VERIFICATION_COLORS[item.level] ?? '#245A45' }}
                />
                <span className="truncate text-[#202B28]/85">{item.label}</span>
              </span>
              <span className="font-mono font-semibold text-[#202B28] tabular-nums shrink-0">
                {item.count} ({item.percentage}%)
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
