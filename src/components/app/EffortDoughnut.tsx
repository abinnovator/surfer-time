import {
  ArcElement,
  Chart as ChartJS,
  Legend,
  Tooltip,
  type ChartOptions,
} from "chart.js"
import { Doughnut } from "react-chartjs-2"

ChartJS.register(ArcElement, Tooltip, Legend)

const colors = ["#c6cf72", "#b37a4e", "#d49a3c", "#819b83", "#8a5a6a"]

const options: ChartOptions<"doughnut"> = {
  responsive: true,
  maintainAspectRatio: false,
  cutout: "76%",
  plugins: {
    legend: { display: false },
    tooltip: {
      backgroundColor: "#100f10",
      borderColor: "rgb(239 228 210 / 16%)",
      borderWidth: 1,
      titleColor: "#efe4d2",
      bodyColor: "#efe4d2",
      callbacks: {
        label: (context) => {
          const value = Number(context.raw)
          return ` ${context.label}: ${formatDuration(value)}`
        },
      },
    },
  },
}

function formatDuration(seconds: number) {
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  return `${hours}h ${minutes.toString().padStart(2, "0")}m`
}

export default function EffortDoughnut({
  isDemo,
  activity,
}: {
  isDemo: boolean
  activity: { label: string; seconds: number }[]
}) {
  const values = isDemo
    ? [15120, 6480, 3120, 2460]
    : activity.map((item) => item.seconds)
  const total = values.reduce((sum, value) => sum + value, 0)

  return (
    <div className="absolute inset-0">
      <Doughnut
        data={{
          labels: activity.map((item) => item.label),
          datasets: [{
            data: values,
            backgroundColor: colors.slice(0, values.length),
            borderColor: "#272527",
            borderWidth: 3,
            hoverOffset: 4,
          }],
        }}
        options={options}
      />
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-mono text-[8px] tracking-wider text-paper/45 uppercase">Tracked</span>
        <span className="mt-1 font-display text-lg leading-none text-paper">{formatDuration(total)}</span>
      </div>
    </div>
  )
}
