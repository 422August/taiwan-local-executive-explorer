import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  Filler,
  Tooltip,
  Legend,
} from 'chart.js'
import { Bar, Line } from 'react-chartjs-2'
import type { ElectionRecord } from '../types/executive'

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  Filler,
  Tooltip,
  Legend,
)

interface ElectionChartProps {
  selectedRace: ElectionRecord
  allRaces: ElectionRecord[]
  executiveName: string
}

export function ElectionChart({
  selectedRace,
  allRaces,
  executiveName,
}: ElectionChartProps) {
  const candidates = [...selectedRace.candidates].sort((a, b) => b.votes - a.votes)

  const barData = {
    labels: candidates.map((c) => `${c.candNo}號 ${c.name}`),
    datasets: [
      {
        label: '得票數',
        data: candidates.map((c) => c.votes),
        backgroundColor: candidates.map((c) =>
          c.name.includes(executiveName)
            ? c.partyColor || '#1B3B5A'
            : `${c.partyColor || '#9CA3AF'}88`,
        ),
        borderColor: candidates.map((c) =>
          c.name.includes(executiveName) ? '#111315' : 'transparent',
        ),
        borderWidth: candidates.map((c) => (c.name.includes(executiveName) ? 1.5 : 0)),
        borderRadius: 6,
        barThickness: 22,
      },
    ],
  }

  const barOptions = {
    indexAxis: 'y' as const,
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: '#111315',
        padding: 10,
        cornerRadius: 8,
        callbacks: {
          label: (ctx: { dataIndex: number }) => {
            const c = candidates[ctx.dataIndex]
            return ` ${c.votes.toLocaleString('zh-TW')} 票（${c.votePercent.toFixed(2)}%）· ${c.partyName}`
          },
        },
      },
    },
    scales: {
      x: {
        ticks: {
          color: '#6B7280',
          font: { size: 11 },
          callback: (value: string | number) => Number(value).toLocaleString('zh-TW'),
        },
        grid: { color: '#ECE7DD' },
        border: { display: false },
      },
      y: {
        ticks: { color: '#111315', font: { size: 12, weight: 500 as const } },
        grid: { display: false },
        border: { display: false },
      },
    },
  }

  const chronologicalRaces = [...allRaces].sort((a, b) =>
    a.voteDate.localeCompare(b.voteDate),
  )

  const trendData = {
    labels: chronologicalRaces.map((r) => `${r.electionYear} ${r.office}`),
    datasets: [
      {
        label: '得票率 (%)',
        data: chronologicalRaces.map((r) => r.votePercent),
        borderColor: '#1B3B5A',
        backgroundColor: 'rgba(27, 59, 90, 0.08)',
        fill: true,
        tension: 0.25,
        pointRadius: 5,
        pointBackgroundColor: '#1B3B5A',
        pointBorderColor: '#FFFFFF',
        pointBorderWidth: 2,
      },
      {
        label: '選區投票率 (%)',
        data: chronologicalRaces.map((r) => r.turnoutPercent),
        borderColor: '#D97706',
        backgroundColor: 'transparent',
        borderDash: [5, 4],
        tension: 0.25,
        pointRadius: 4,
        pointBackgroundColor: '#D97706',
      },
    ],
  }

  const trendOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'bottom' as const,
        labels: { boxWidth: 12, usePointStyle: true, padding: 16, font: { size: 12 } },
      },
      tooltip: {
        backgroundColor: '#111315',
        padding: 10,
        cornerRadius: 8,
      },
    },
    scales: {
      y: {
        min: 0,
        max: 100,
        ticks: { color: '#6B7280', callback: (v: string | number) => `${v}%` },
        grid: { color: '#ECE7DD' },
        border: { display: false },
      },
      x: {
        ticks: { color: '#4B5563', font: { size: 11 } },
        grid: { display: false },
        border: { display: false },
      },
    },
  }

  const chartHeight = Math.max(190, candidates.length * 38)

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-[#E0DBD1] bg-white p-5">
        <div className="flex items-center justify-between mb-4">
          <h4 className="text-sm font-semibold text-[#111315]">
            各候選人得票分布
          </h4>
          <span className="text-xs text-stone-500">
            {selectedRace.constituency} · 共 {candidates.length} 組
          </span>
        </div>
        <div style={{ height: `${chartHeight}px` }}>
          <Bar data={barData} options={barOptions} />
        </div>
      </div>

      {chronologicalRaces.length >= 2 && (
        <div className="rounded-xl border border-[#E0DBD1] bg-white p-5">
          <h4 className="text-sm font-semibold text-[#111315] mb-4">
            歷次參選得票率與投票率走勢
          </h4>
          <div className="h-60">
            <Line data={trendData} options={trendOptions} />
          </div>
        </div>
      )}
    </div>
  )
}
