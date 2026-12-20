import { SKILLS, taskConfig, taskLabel } from './constants.js';

/**
 * LUẬT MẠNG NHỆN CHÍNH THỨC CỦA SPIDER WEB
 * ---------------------------------------
 * Không dùng AI. Mọi mức kỹ năng đều suy ra bằng luật cố định dưới đây:
 * 1) Mọi nhiệm vụ đều là đóng góp chính thức (chuyên môn, thuyết trình,
 *    content, thiết kế, quản lý, nghiên cứu, kiểm thử). Mỗi thành viên khai
 *    nhiệm vụ của mình + tối đa 3 kỹ năng trong bảng ánh xạ của nhiệm vụ.
 *    Minh chứng khớp nhiệm vụ của chính người khai được tính điểm như nhau.
 * 2) Mỗi minh chứng là một thẻ: loại link, URL, mô tả bắt buộc "Bạn đã làm
 *    phần nào trong link này?", kỹ năng chứng minh tối đa 2, điểm tự khai
 *    1-3 kèm nhãn "Tự khai" (giai đoạn 2 thành viên xác nhận chéo thì đổi
 *    thành "Đã xác nhận").
 * 3) Chống link tào lao: URL phải hợp lệ và đúng miền theo loại; không khớp
 *    nhiệm vụ -> cảnh báo vàng, không tính điểm; thiếu mô tả -> không tính;
 *    link trùng trong cùng đồ án chỉ tính một lần; link bị báo cáo sai/hỏng
 *    bị tạm ngừng tính điểm.
 * 4) Chỉ đồ án Công khai + Hoàn chỉnh mới tính điểm, kể cả với chính chủ.
 *    Đồ án Riêng tư và Nháp bị loại khỏi mạng nhện. Mỗi đồ án/kỹ năng lấy tối đa 2 minh
 *    chứng hợp lệ chứng minh kỹ năng đó, điểm đồ án là trung bình cộng
 *    điểm tự khai của chúng.
 * 5) Điểm kỹ năng = trung bình cộng điểm các đồ án Hoàn chỉnh có minh
 *    chứng hợp lệ. Không làm tròn trước khi phân loại.
 * 6) Quy đổi: 0 = Chưa có minh chứng; 0 < điểm < 1.5 = Đang hình thành;
 *    1.5 <= điểm < 2.5 = Đã thể hiện rõ; 2.5 <= điểm <= 3 = Nổi bật.
 */

export const LEVEL_LABELS = {
  0: 'Chưa có minh chứng',
  1: 'Đang hình thành',
  2: 'Đã thể hiện rõ',
  3: 'Nổi bật',
};

export const EVIDENCE_LEVEL_LABELS = {
  0: 'Cần cải thiện ngay!!!',
  1: 'Chưa thể hiện tốt',
  2: 'Ổn định',
  3: 'Nổi bật',
};

// Miền hợp lệ theo loại link, chống dán link tào lao.
const DOMAIN_RULES = {
  GitHub: ['github.com'],
  Drive: ['drive.google.com', 'docs.google.com'],
  Slide: ['slides.google.com', 'docs.google.com', 'drive.google.com', 'canva.com'],
  Video: ['youtube.com', 'youtu.be', 'vimeo.com', 'drive.google.com'],
  Ảnh: ['drive.google.com', 'docs.google.com', 'imgur.com', 'i.imgur.com'],
  'Bài viết': ['medium.com', 'wordpress.com', 'blogspot.com', 'docs.google.com', 'notion.site', 'notion.so'],
  Figma: ['figma.com'],
  'Tài liệu': ['drive.google.com', 'docs.google.com', 'notion.site', 'notion.so'],
  'Bảng kế hoạch': ['docs.google.com', 'drive.google.com', 'trello.com', 'notion.site', 'notion.so', 'clickup.com', 'asana.com'],
  'Báo cáo lỗi': ['github.com', 'docs.google.com', 'drive.google.com'],
};

// Loại minh chứng khớp từng nhiệm vụ.
const TASK_EVIDENCE_TYPES = {
  'chuyen-mon': ['GitHub', 'Drive', 'Tài liệu', 'Video', 'Ảnh', 'Slide'],
  'thuyet-trinh': ['Slide', 'Video', 'Ảnh'],
  content: ['Bài viết', 'Drive', 'Tài liệu', 'Ảnh'],
  'thiet-ke': ['Figma', 'Ảnh', 'Drive', 'Slide', 'Video'],
  'quan-ly': ['Bảng kế hoạch', 'Drive', 'Tài liệu', 'Ảnh', 'Slide'],
  'nghien-cuu': ['Tài liệu', 'Drive', 'Bài viết', 'Ảnh'],
  'kiem-thu': ['Báo cáo lỗi', 'Tài liệu', 'Drive', 'Ảnh', 'GitHub'],
};

function parseUrl(value) {
  try {
    const url = new URL((value || '').trim());
    return url.protocol === 'http:' || url.protocol === 'https:' ? url : null;
  } catch {
    return null;
  }
}

export function normalizeEvidenceUrl(value) {
  const url = parseUrl(value);
  if (!url) return (value || '').trim().toLowerCase();
  return `${url.hostname.replace(/^www\./, '')}${url.pathname.replace(/\/$/, '')}`.toLowerCase();
}

/**
 * Xét một thẻ minh chứng theo nhiệm vụ của người khai.
 * Trả về { isValid, score, reason } — score là điểm tự khai 1-3 khi hợp lệ.
 * Minh chứng cũ chưa có điểm tự khai/mô tả (dữ liệu mẫu) được suy mức theo
 * độ khớp như trước để không vỡ dữ liệu đã lưu.
 */
export function evaluateEvidence(evidence, mainTask) {
  const type = evidence?.type || '';
  const url = parseUrl(evidence?.url);
  const config = taskConfig(mainTask);

  if (!config) {
    return { isValid: false, score: 0, reason: 'Chưa chọn nhiệm vụ chính nên chưa xét được minh chứng.' };
  }
  if (!url) {
    return { isValid: false, score: 0, reason: 'Link minh chứng chưa đúng định dạng URL.' };
  }
  if (evidence?.reported) {
    return { isValid: false, score: 0, reason: 'Link đang bị báo cáo sai/hỏng nên tạm ngừng tính điểm.' };
  }
  if (evidence && 'description' in evidence && !String(evidence.description || '').trim()) {
    return { isValid: false, score: 0, reason: 'Thiếu mô tả "Bạn đã làm phần nào trong link này?" nên chưa tính điểm.' };
  }

  const allowedDomains = DOMAIN_RULES[type];
  const hostname = url.hostname.replace(/^www\./, '');
  const isImageFile = /\.(png|jpe?g|gif|webp)$/i.test(url.pathname);
  const domainOk = allowedDomains
    ? allowedDomains.some((domain) => hostname === domain || hostname.endsWith(`.${domain}`))
      || (type === 'Ảnh' && isImageFile)
    : true;
  if (!domainOk) {
    return {
      isValid: false,
      score: 0,
      reason: `Link không đúng miền của loại ${type} (cần ${allowedDomains.join(', ')}).`,
    };
  }

  const matchingTypes = TASK_EVIDENCE_TYPES[mainTask] || [];
  if (!matchingTypes.includes(type)) {
    return {
      isValid: false,
      score: 0,
      reason: `Nhiệm vụ ${config.label} cần minh chứng: ${config.evidenceHint}`,
    };
  }

  const selfScore = Number(evidence?.selfScore);
  const score = selfScore >= 1 && selfScore <= 3 ? selfScore : 2;
  return {
    isValid: true,
    score,
    reason: `Minh chứng khớp nhiệm vụ ${config.label}, điểm tự khai mức ${EVIDENCE_LEVEL_LABELS[score]}.`,
  };
}

export function levelFromScore(score) {
  if (!score || score <= 0) return 0;
  if (score < 1.5) return 1;
  if (score < 2.5) return 2;
  return 3;
}

function average(numbers) {
  return numbers.reduce((sum, value) => sum + value, 0) / numbers.length;
}

/**
 * Tính toàn bộ mạng nhện từ danh sách đồ án.
 * confirmedAssessments: { [skill]: { confirmedLevel, confirmedAt } }
 */
export function calculateSkillWeb(projects, confirmedAssessments = {}) {
  return SKILLS.map((skill) => {
    const contributions = [];

    projects
      .filter((project) => project.status === 'completed')
      .filter((project) => (project.mainSkills || []).includes(skill))
      .forEach((project) => {
        // Link trùng trong cùng đồ án chỉ tính một lần.
        const seenUrls = new Set();
        const evaluatedEvidence = (project.evidenceLinks || []).map((evidence) => {
          const normalized = normalizeEvidenceUrl(evidence.url);
          const isDuplicate = seenUrls.has(normalized);
          seenUrls.add(normalized);
          const evaluation = isDuplicate
            ? { isValid: false, score: 0, reason: 'Link trùng với minh chứng khác trong đồ án nên không tính hai lần.' }
            : evaluateEvidence(evidence, project.mainTask);
          return { ...evidence, evaluation };
        });

        // Minh chứng chỉ tính cho kỹ năng nó chứng minh (tối đa 2);
        // minh chứng cũ chưa khai kỹ năng thì tính cho mọi kỹ năng chính.
        const provesSkill = (evidence) => !evidence.skills?.length || evidence.skills.includes(skill);
        const validEvidence = evaluatedEvidence
          .filter((evidence) => evidence.evaluation.isValid && provesSkill(evidence))
          .sort((a, b) => b.evaluation.score - a.evaluation.score)
          .slice(0, 2); // Trần 2 minh chứng/đồ án/kỹ năng.

        if (validEvidence.length === 0) return;

        contributions.push({
          projectId: project.id,
          projectName: project.name,
          subject: project.subject,
          mainTask: project.mainTask,
          mainTaskLabel: taskLabel(project.mainTask),
          evidence: validEvidence,
          invalidEvidence: evaluatedEvidence.filter(
            (evidence) => !evidence.evaluation.isValid && provesSkill(evidence),
          ),
          projectScore: average(validEvidence.map((evidence) => evidence.evaluation.score)),
        });
      });

    const score = contributions.length
      ? average(contributions.map((item) => item.projectScore))
      : 0;
    const proposedLevel = levelFromScore(score);
    const confirmed = confirmedAssessments[skill];
    const confirmedLevel = confirmed?.confirmedLevel ?? null;

    return {
      skill,
      score,
      proposedLevel,
      proposedLabel: LEVEL_LABELS[proposedLevel],
      confirmedLevel,
      confirmedLabel: confirmedLevel === null ? null : LEVEL_LABELS[confirmedLevel],
      needsReconfirmation: confirmedLevel !== null && confirmedLevel !== proposedLevel,
      isUnconfirmed: confirmedLevel === null,
      contributions,
    };
  });
}

/**
 * Gợi ý cố định: cao nhất = Điểm mạnh; thấp nhất trong kỹ năng có minh chứng
 * = Cần cải thiện; điểm 0 = Điểm yếu cần bổ sung minh chứng. Trùng điểm hiện tất cả.
 */
export function buildSkillSuggestions(skillWeb) {
  const withEvidence = skillWeb.filter((item) => item.score > 0);
  const zeroSkills = skillWeb.filter((item) => item.score === 0);
  const highestScore = withEvidence.length ? Math.max(...withEvidence.map((item) => item.score)) : null;
  const lowestScore = withEvidence.length ? Math.min(...withEvidence.map((item) => item.score)) : null;

  return {
    strengths: highestScore === null ? [] : withEvidence.filter((item) => item.score === highestScore),
    weaknesses: zeroSkills,
    improvements:
      lowestScore === null || lowestScore === highestScore
        ? []
        : withEvidence.filter((item) => item.score === lowestScore),
  };
}
