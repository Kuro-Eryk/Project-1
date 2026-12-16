import { SKILLS, taskLabel } from './constants.js';

/**
 * LUẬT MẠNG NHỆN CHÍNH THỨC CỦA SPIDER WEB
 * ---------------------------------------
 * Không dùng AI. Mọi mức kỹ năng đều suy ra bằng luật cố định dưới đây:
 * 1) Chỉ đồ án "Hoàn chỉnh" mới được tính. Đồ án "Nháp" bị bỏ qua.
 * 2) Minh chứng phải khớp nhiệm vụ chính, link không khớp bị loại + cảnh báo.
 * 3) Mỗi đồ án tối đa 3 kỹ năng chính (chặn ở form), mỗi kỹ năng trong một
 *    đồ án lấy tối đa 2 minh chứng hợp lệ có mức cao nhất.
 * 4) Điểm một đồ án cho một kỹ năng = trung bình cộng mức của các minh chứng
 *    hợp lệ được lấy (1 minh chứng thì lấy chính mức đó).
 * 5) Điểm kỹ năng = trung bình cộng điểm của các đồ án Hoàn chỉnh có minh
 *    chứng hợp lệ cho kỹ năng đó. Không làm tròn trước khi phân loại.
 * 6) Quy đổi: 0 = Chưa có minh chứng; 0 < điểm < 1.5 = Đang hình thành;
 *    1.5 <= điểm < 2.5 = Đã thể hiện rõ; 2.5 <= điểm <= 3 = Nổi bật.
 *
 * Mức của từng minh chứng (thang mô tả 0–3, người dùng không sửa trực tiếp):
 * - 3 Nổi bật: minh chứng chính đúng chuẩn mạnh (repo GitHub, Figma,
 *   Google Slides/PPT, bảng kế hoạch/tiến độ, bài viết hoàn chỉnh).
 * - 2 Ổn định: minh chứng chính đúng loại hoặc minh chứng bổ trợ rõ ràng.
 * - 1 Chưa thể hiện tốt: minh chứng phụ/yếu, chỉ hỗ trợ một phần.
 * - 0 / không hợp lệ: link không khớp nhiệm vụ, bị loại khỏi tính điểm.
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

function includesAny(text, keywords) {
  return keywords.some((keyword) => text.includes(keyword));
}

/**
 * Chấm một minh chứng theo nhiệm vụ chính.
 * Trả về { isValid, score, reason } — reason dùng để giải thích cho người dùng.
 */
export function evaluateEvidence(evidence, mainTask) {
  const type = evidence?.type || '';
  const url = (evidence?.url || '').trim().toLowerCase();

  if (!url) {
    return { isValid: false, score: 0, reason: 'Chưa có link minh chứng.' };
  }

  const isSlidesLink = includesAny(url, ['slides.google', 'presentation', '.ppt', '.pptx', 'canva.com/design']);
  const isFigmaLink = url.includes('figma.com');
  const isGithubRepo = /github\.com\/[^/]+\/[^/]+/.test(url);
  const isSheetOrBoard = includesAny(url, ['spreadsheets', 'trello.com', 'notion.', 'clickup', 'asana', 'monday.com']);
  const isDocOrArticle = includesAny(url, ['docs.google', 'medium.com', 'wordpress', 'blog', 'notion.']);
  const isVideoLink = includesAny(url, ['youtube.com', 'youtu.be', 'vimeo.com', 'drive.google']);

  switch (mainTask) {
    case 'thuyet-trinh': {
      if (type === 'Slide' || isSlidesLink) {
        return { isValid: true, score: isSlidesLink ? 3 : 2, reason: 'Slide thuyết trình là minh chứng chính của nhiệm vụ thuyết trình.' };
      }
      if (type === 'Video' && isVideoLink) {
        return { isValid: true, score: 2, reason: 'Video ghi lại phần thuyết trình là minh chứng bổ trợ tốt.' };
      }
      if (type === 'Ảnh') {
        return { isValid: true, score: 1, reason: 'Ảnh buổi thuyết trình chỉ hỗ trợ một phần, nên kèm slide.' };
      }
      return { isValid: false, score: 0, reason: 'Nhiệm vụ thuyết trình cần link slide PPT (thêm video/ảnh càng tốt).' };
    }
    case 'content': {
      if (type === 'Drive' && isDocOrArticle) {
        return { isValid: true, score: 3, reason: 'Bài viết hoàn chỉnh là minh chứng chính của nhiệm vụ content.' };
      }
      if (type === 'Drive') {
        return { isValid: true, score: 2, reason: 'Tài liệu content trên Drive, nên kèm hình minh họa.' };
      }
      if (type === 'Ảnh') {
        return { isValid: true, score: 1, reason: 'Hình minh họa cần đi kèm link bài viết mới thể hiện rõ.' };
      }
      return { isValid: false, score: 0, reason: 'Nhiệm vụ content cần link bài viết kèm hình.' };
    }
    case 'chuyen-mon': {
      if (type === 'GitHub' && isGithubRepo) {
        return { isValid: true, score: 3, reason: 'Repo GitHub là minh chứng sản phẩm/code đúng chuẩn chuyên môn.' };
      }
      if (type === 'GitHub' || type === 'Drive') {
        return { isValid: true, score: 2, reason: 'Link sản phẩm/code/báo cáo khớp nhiệm vụ chuyên môn.' };
      }
      if (type === 'Video' && isVideoLink) {
        return { isValid: true, score: 2, reason: 'Video demo sản phẩm là minh chứng bổ trợ tốt.' };
      }
      if (type === 'Ảnh' || type === 'Slide') {
        return { isValid: true, score: 1, reason: 'Ảnh/slide chỉ hỗ trợ một phần, nên kèm link sản phẩm hoặc code.' };
      }
      return { isValid: false, score: 0, reason: 'Nhiệm vụ chuyên môn cần link sản phẩm, code hoặc báo cáo.' };
    }
    case 'thiet-ke': {
      if (isFigmaLink) {
        return { isValid: true, score: 3, reason: 'Bản thiết kế Figma là minh chứng chính của nhiệm vụ thiết kế.' };
      }
      if (type === 'Drive' || type === 'Ảnh') {
        return { isValid: true, score: 2, reason: 'Bản thiết kế/hình thiết kế khớp nhiệm vụ thiết kế.' };
      }
      if (type === 'Slide' || type === 'Video') {
        return { isValid: true, score: 1, reason: 'Slide/video chỉ trình bày lại thiết kế, nên kèm bản thiết kế gốc.' };
      }
      return { isValid: false, score: 0, reason: 'Nhiệm vụ thiết kế cần link bản thiết kế hoặc Figma.' };
    }
    case 'quan-ly': {
      if (isSheetOrBoard) {
        return { isValid: true, score: 3, reason: 'Kế hoạch/bảng phân công/tiến độ là minh chứng chính của nhiệm vụ quản lý.' };
      }
      if (type === 'Drive') {
        return { isValid: true, score: 2, reason: 'Tài liệu kế hoạch trên Drive khớp nhiệm vụ quản lý.' };
      }
      if (type === 'Ảnh' || type === 'Slide') {
        return { isValid: true, score: 1, reason: 'Ảnh/slide tiến độ chỉ hỗ trợ một phần, nên kèm bảng kế hoạch.' };
      }
      return { isValid: false, score: 0, reason: 'Nhiệm vụ quản lý cần kế hoạch, bảng phân công hoặc bảng tiến độ.' };
    }
    default:
      return { isValid: false, score: 0, reason: 'Chưa chọn nhiệm vụ chính nên chưa xét được minh chứng.' };
  }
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
 * Trả về mảng 6 kỹ năng kèm chi tiết đồ án/minh chứng tạo nên mức đó.
 */
export function calculateSkillWeb(projects, confirmedAssessments = {}) {
  return SKILLS.map((skill) => {
    const contributions = [];

    projects
      .filter((project) => project.status === 'completed')
      .filter((project) => (project.mainSkills || []).includes(skill))
      .forEach((project) => {
        const evaluatedEvidence = (project.evidenceLinks || []).map((evidence) => ({
          ...evidence,
          evaluation: evaluateEvidence(evidence, project.mainTask),
        }));
        const validEvidence = evaluatedEvidence
          .filter((evidence) => evidence.evaluation.isValid)
          .sort((a, b) => b.evaluation.score - a.evaluation.score)
          .slice(0, 2); // Mỗi đồ án, mỗi kỹ năng tối đa 2 minh chứng hợp lệ.

        if (validEvidence.length === 0) return; // Không minh chứng hợp lệ: không tính vào trung bình.

        contributions.push({
          projectId: project.id,
          projectName: project.name,
          subject: project.subject,
          mainTask: project.mainTask,
          mainTaskLabel: taskLabel(project.mainTask),
          evidence: validEvidence,
          invalidEvidence: evaluatedEvidence.filter((evidence) => !evidence.evaluation.isValid),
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
      score, // Chỉ dùng nội bộ để vẽ radar/phân loại, giao diện hiện mức mô tả.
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
