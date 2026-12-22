// Luật mạng nhện cố định, không dùng AI.
// File này chỉ chứa luật tính điểm để dễ đọc và dễ test riêng.
const SKILLS = [
  "Chuyên môn",
  "Giải quyết vấn đề",
  "Làm việc nhóm",
  "Quản lý thời gian",
  "Giao tiếp/Thuyết trình",
  "Tự học/Nghiên cứu",
];
const LEVEL_NAMES = ["Chưa có minh chứng", "Đang hình thành", "Đã thể hiện rõ", "Nổi bật"];

function levelFromScore(score) {
  if (score <= 0) return 0;
  if (score < 1.5) return 1;
  if (score < 2.5) return 2;
  return 3;
}

function isValidEvidenceUrl(value) {
  const text = (value || "").trim();
  if (!text || /\s/.test(text)) return false;
  try {
    const url = new URL(text);
    if (url.protocol !== "http:" && url.protocol !== "https:") return false;
    if (!url.hostname || url.port === "0") return false;

    // new URL() tự sửa một số IPv4 viết tắt/thêm số 0. Chỉ nhận
    // IPv4 chuẩn 4 số 0–255 để frontend khớp kiểm tra ở database.
    const hostMatch = text.match(/^https?:\/\/(\[[^\]]+\]|[^/?#:]+)/i);
    const rawHost = hostMatch ? hostMatch[1] : "";
    if (/^[0-9.]+$/.test(rawHost)) {
      const parts = rawHost.split(".");
      const validIpv4 = parts.length === 4 && parts.every(function (part) {
        return /^(0|[1-9][0-9]{0,2})$/.test(part) && Number(part) <= 255;
      });
      if (!validIpv4) return false;
    }
    if (url.hostname === "localhost" || url.hostname.includes(":")) return true;
    // Hostname phải có ít nhất một dấu chấm, ví dụ example.com.
    // Cách này chặn các link như https://? hoặc https://abc.
    return /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/i
      .test(url.hostname);
  } catch (error) {
    return false;
  }
}

function isValidEvidence(evidence) {
  const hasDescription = evidence.description && evidence.description.trim() !== "";
  return isValidEvidenceUrl(evidence.url) && hasDescription;
}

// Chỉ chuẩn hóa để so trùng, không sửa URL gốc sẽ lưu.
// Ví dụ EXAMPLE.com/bai/ và example.com/bai được coi là một link.
function normalizeEvidenceUrl(value) {
  const text = (value || "").trim();
  try {
    const url = new URL(text);
    const path = url.pathname.replace(/\/+$/, "");
    return url.protocol + "//" + url.host + path + url.search + url.hash;
  } catch (error) {
    return text.toLowerCase();
  }
}

function hasDuplicateEvidenceUrl(evidenceList) {
  const seenUrls = new Set();
  for (const item of evidenceList || []) {
    const url = (item.url || "").trim();
    if (!url) continue;
    const normalizedUrl = normalizeEvidenceUrl(url);
    if (seenUrls.has(normalizedUrl)) return url;
    seenUrls.add(normalizedUrl);
  }
  return "";
}

function averageScore(scores) {
  if (!scores || scores.length === 0) return null;
  let total = 0;
  for (const score of scores) total += Number(score) || 0;
  return total / scores.length;
}

// Điểm cuối của một minh chứng:
// Tự khai 20%, thành viên 30%, giảng viên 50%.
// Nguồn nào chưa chấm thì bỏ nguồn đó và chia lại trọng số,
// không coi nguồn chưa chấm là 0 điểm.
function evidenceFinalScore(evidence, grades) {
  const memberScores = [];
  const lecturerScores = [];
  for (const grade of grades || []) {
    if (!evidence.id || grade.evidence_id !== evidence.id) continue;
    if (grade.evaluator_role === "member") memberScores.push(Number(grade.score));
    if (grade.evaluator_role === "lecturer") lecturerScores.push(Number(grade.score));
  }

  const sources = [{ score: Number(evidence.selfScore) || 0, weight: 0.2 }];
  const memberAverage = averageScore(memberScores);
  const lecturerAverage = averageScore(lecturerScores);
  if (memberAverage !== null) sources.push({ score: memberAverage, weight: 0.3 });
  if (lecturerAverage !== null) sources.push({ score: lecturerAverage, weight: 0.5 });

  if (sources.length === 1) return sources[0].score;

  let weightedTotal = 0;
  let totalWeight = 0;
  for (const source of sources) {
    weightedTotal += source.score * source.weight;
    totalWeight += source.weight;
  }
  return weightedTotal / totalWeight;
}

// Chỉ đồ án Công khai + Hoàn chỉnh + minh chứng hợp lệ mới tính mạng nhện.
// Đồ án Riêng tư hoặc Nháp không tính, kể cả với chính chủ.
function calculateSkills(projects, grades) {
  const result = [];
  for (const skill of SKILLS) {
    const projectScores = [];
    for (const project of projects || []) {
      if (project.visibility !== "public") continue;
      if (project.status !== "completed") continue;
      if (!(project.skills || []).includes(skill)) continue;
      const evidenceList = (project.evidence || [])
        .filter(function (item) { return item.skill === skill && isValidEvidence(item); })
        .slice(0, 2); // tối đa 2 minh chứng / đồ án / kỹ năng
      if (evidenceList.length === 0) continue;
      const evidenceScores = evidenceList.map(function (item) {
        return evidenceFinalScore(item, grades || []);
      });
      projectScores.push(averageScore(evidenceScores));
    }
    const score = averageScore(projectScores) || 0;
    result.push({ skill: skill, score: score, level: levelFromScore(score) });
  }
  return result;
}
