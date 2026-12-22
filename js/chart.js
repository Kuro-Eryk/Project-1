// Vẽ sơ đồ mạng nhện bằng SVG thuần, không dùng thư viện biểu đồ.
// Màu lấy từ CSS variables (--radar-*) nên đổi sáng/tối là biểu đồ đổi theo.
function drawSpiderChart(svg, skillResults) {
  const center = 210;
  const maxRadius = 140;
  let html = "";
  // Các vòng thang điểm 1, 2, 3
  for (let ring = 1; ring <= 3; ring++) {
    let points = "";
    for (let i = 0; i < 6; i++) {
      const angle = (Math.PI * 2 * i) / 6 - Math.PI / 2;
      const x = center + Math.cos(angle) * maxRadius * ring / 3;
      const y = center + Math.sin(angle) * maxRadius * ring / 3;
      points += x + "," + y + " ";
    }
    html += '<polygon points="' + points + '" fill="none" stroke="var(--radar-grid)" stroke-width="1"/>';
  }
  // Trục nối từ tâm ra từng kỹ năng
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI * 2 * i) / 6 - Math.PI / 2;
    const x = center + Math.cos(angle) * maxRadius;
    const y = center + Math.sin(angle) * maxRadius;
    html += '<line x1="' + center + '" y1="' + center + '" x2="' + x + '" y2="' + y
      + '" stroke="var(--line)" stroke-width="1"/>';
  }
  // Đường nối điểm của người dùng. Tên kỹ năng là chữ cố định trong skill.js,
  // không phải dữ liệu người dùng nhập.
  let userPoints = "";
  let dots = "";
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI * 2 * i) / 6 - Math.PI / 2;
    const safeScore = Math.max(0, Math.min(3, Number(skillResults[i].score) || 0));
    const radius = maxRadius * safeScore / 3;
    const x = center + Math.cos(angle) * radius;
    const y = center + Math.sin(angle) * radius;
    userPoints += x + "," + y + " ";
    dots += '<circle cx="' + x + '" cy="' + y + '" r="5" fill="var(--radar-point)"'
      + ' stroke="var(--surface)" stroke-width="2"/>';
    const labelX = center + Math.cos(angle) * (maxRadius + 35);
    const labelY = center + Math.sin(angle) * (maxRadius + 20);
    html += '<text x="' + labelX + '" y="' + labelY + '" text-anchor="middle" font-size="13" fill="currentColor">'
      + skillResults[i].skill + "</text>";
  }
  html += '<polygon points="' + userPoints + '" fill="var(--radar-fill)" fill-opacity="0.20"'
    + ' stroke="var(--radar-stroke)" stroke-width="2.5" stroke-linejoin="round"/>';
  html += dots;
  svg.innerHTML = html;
}
