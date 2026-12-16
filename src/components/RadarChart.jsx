import { useEffect, useRef } from 'react';
import {
  Chart,
  RadarController,
  RadialLinearScale,
  PointElement,
  LineElement,
  Filler,
  Tooltip,
} from 'chart.js';
import { LEVEL_LABELS } from '../lib/skillEngine.js';

Chart.register(RadarController, RadialLinearScale, PointElement, LineElement, Filler, Tooltip);

// Biểu đồ radar Chart.js: vùng đậm = mức đã xác nhận, đường đứt nét = mức đề xuất mới.
export default function RadarChart({ skillWeb, theme, onSelectSkill }) {
  const canvasRef = useRef(null);
  const chartRef = useRef(null);

  useEffect(() => {
    const isDark = theme === 'dark';
    const gridColor = isDark ? 'rgba(148, 184, 255, 0.28)' : 'rgba(23, 78, 166, 0.18)';
    const labelColor = isDark ? '#eaf2ff' : '#123a75';

    chartRef.current?.destroy();
    chartRef.current = new Chart(canvasRef.current, {
      type: 'radar',
      data: {
        labels: skillWeb.map((item) => item.skill),
        datasets: [
          {
            label: 'Mức đã xác nhận',
            data: skillWeb.map((item) => item.confirmedLevel ?? item.proposedLevel),
            backgroundColor: isDark ? 'rgba(59, 140, 255, 0.38)' : 'rgba(25, 103, 210, 0.28)',
            borderColor: isDark ? '#6db3ff' : '#174ea6',
            pointBackgroundColor: isDark ? '#9cc8ff' : '#174ea6',
            borderWidth: 2,
          },
          {
            label: 'Mức hệ thống đề xuất',
            data: skillWeb.map((item) => item.score),
            backgroundColor: 'transparent',
            borderColor: isDark ? '#ffb35c' : '#e07b00',
            pointBackgroundColor: isDark ? '#ffb35c' : '#e07b00',
            borderDash: [6, 5],
            borderWidth: 2,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: true,
        onClick: (_event, elements) => {
          if (elements.length > 0) onSelectSkill(skillWeb[elements[0].index].skill);
        },
        scales: {
          r: {
            min: 0,
            max: 3,
            ticks: {
              stepSize: 1,
              display: false, // Không hiện điểm số, chỉ hiện mức mô tả.
            },
            grid: { color: gridColor },
            angleLines: { color: gridColor },
            pointLabels: { color: labelColor, font: { size: 12, weight: '600' } },
          },
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (context) => {
                const item = skillWeb[context.dataIndex];
                const sameLevel = item.confirmedLabel && item.confirmedLabel === item.proposedLabel;
                if (sameLevel) {
                  // Hai mức trùng nhau thì chỉ hiện một dòng cho đỡ rối.
                  return context.datasetIndex === 0
                    ? ` Đã xác nhận: ${item.confirmedLabel} (đề xuất hiện tại trùng mức này)`
                    : '';
                }
                return context.datasetIndex === 0
                  ? ` Đã xác nhận: ${item.confirmedLabel || item.proposedLabel}`
                  : ` Đề xuất: ${item.proposedLabel}`;
              },
            },
          },
        },
      },
    });

    return () => chartRef.current?.destroy();
  }, [skillWeb, theme, onSelectSkill]);

  return (
    <div>
      <div className="radar-wrap">
        <canvas ref={canvasRef} aria-label="Biểu đồ mạng nhện kỹ năng" />
      </div>
      <div className="radar-legend">
        <span><i className="legend-swatch confirmed" /> Mức đã xác nhận</span>
        <span><i className="legend-swatch proposed" /> Mức hệ thống đề xuất</span>
      </div>
      <p className="radar-levels">
        Các mức: {LEVEL_LABELS[0]} · {LEVEL_LABELS[1]} · {LEVEL_LABELS[2]} · {LEVEL_LABELS[3]}.
        Bấm vào một kỹ năng để xem đồ án và minh chứng tạo nên mức đó.
      </p>
      <p className="radar-levels">
        “Đề xuất” là mức hệ thống tính lại từ đồ án và minh chứng hiện tại theo luật cố định;
        “Đã xác nhận” là mức bạn đã chốt. Hai mức khác nhau nghĩa là cần xác nhận lại.
      </p>
    </div>
  );
}
