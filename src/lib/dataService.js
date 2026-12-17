import { supabase, isSupabaseConfigured } from './supabaseClient.js';
import { calculateSkillWeb } from './skillEngine.js';

/**
 * Lớp dữ liệu của Spider Web.
 * - Có cấu hình Supabase (.env): dùng Supabase Auth + Database thật.
 * - Chưa cấu hình: chạy demo cục bộ bằng localStorage để nhóm demo ngay,
 *   giao diện và luật mạng nhện hoàn toàn giống nhau.
 */

const DEMO_USERS_KEY = 'spider-web-demo-users';
const DEMO_SESSION_KEY = 'spider-web-demo-session';

function localDataKey(email) {
  return `spider-web-data-${email.toLowerCase()}`;
}

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

export function createId() {
  return crypto.randomUUID ? crypto.randomUUID() : `id-${Date.now()}-${Math.random()}`;
}

// 3 đồ án mẫu để demo mạng nhện ngay lần đăng nhập đầu (xóa/sửa được như đồ án thật).
export function buildSampleProjects() {
  const now = Date.now();
  const day = 24 * 60 * 60 * 1000;
  return [
    {
      id: createId(),
      name: 'Website bán sách trực tuyến (mẫu)',
      subject: 'Phát triển ứng dụng web',
      description: 'Xây dựng website bán sách với giỏ hàng và thanh toán demo.',
      role: 'Lập trình viên chính',
      mainTask: 'chuyen-mon',
      mainSkills: ['Chuyên môn', 'Giải quyết vấn đề', 'Làm việc nhóm'],
      evidenceLinks: [
        { id: createId(), type: 'GitHub', url: 'https://github.com/spider-web-demo/bookstore', description: 'Tôi code module giỏ hàng và trang thanh toán.', skills: ['Chuyên môn', 'Giải quyết vấn đề'], selfScore: 3 },
        { id: createId(), type: 'Video', url: 'https://www.youtube.com/watch?v=spiderwebdemo', description: 'Tôi quay video demo luồng mua sách của nhóm.', skills: ['Làm việc nhóm', 'Chuyên môn'], selfScore: 2 },
      ],
      status: 'completed',
      isSample: true,
      createdAt: new Date(now - 12 * day).toISOString(),
      updatedAt: new Date(now - 2 * day).toISOString(),
    },
    {
      id: createId(),
      name: 'Thuyết trình kỹ năng làm việc nhóm (mẫu)',
      subject: 'Kỹ năng thuyết trình',
      description: 'Chuẩn bị slide và trình bày trước lớp về làm việc nhóm hiệu quả.',
      role: 'Người thuyết trình',
      mainTask: 'thuyet-trinh',
      mainSkills: ['Giao tiếp', 'Quản lý thời gian', 'Làm việc nhóm'],
      evidenceLinks: [
        { id: createId(), type: 'Slide', url: 'https://drive.google.com/file/d/spider-web-slide-demo', description: 'Tôi làm slide và trình bày phần giải pháp.', skills: ['Giao tiếp', 'Quản lý thời gian'], selfScore: 2 },
        { id: createId(), type: 'Ảnh', url: 'https://drive.google.com/file/d/spider-web-photo-demo', description: 'Ảnh tôi đang thuyết trình trước lớp.', skills: ['Giao tiếp', 'Làm việc nhóm'], selfScore: 1 },
      ],
      status: 'completed',
      isSample: true,
      createdAt: new Date(now - 9 * day).toISOString(),
      updatedAt: new Date(now - 5 * day).toISOString(),
    },
    {
      id: createId(),
      name: 'Kế hoạch đồ án cuối kỳ (mẫu, đang nháp)',
      subject: 'Quản lý dự án',
      description: 'Lập kế hoạch và bảng phân công cho đồ án cuối kỳ. Đồ án Nháp không tính vào mạng nhện.',
      role: 'Trưởng nhóm',
      mainTask: 'quan-ly',
      mainSkills: ['Quản lý thời gian', 'Làm việc nhóm', 'Tự học'],
      evidenceLinks: [
        { id: createId(), type: 'Bảng kế hoạch', url: 'https://docs.google.com/spreadsheets/d/spider-web-plan-demo', description: 'Tôi lập timeline và bảng phân công cho nhóm.', skills: ['Quản lý thời gian', 'Làm việc nhóm'], selfScore: 3 },
      ],
      status: 'draft',
      isSample: true,
      createdAt: new Date(now - 3 * day).toISOString(),
      updatedAt: new Date(now - 1 * day).toISOString(),
    },
  ];
}

function seedConfirmedAssessments(projects) {
  // Dữ liệu mẫu được xác nhận sẵn để mạng nhện demo hiển thị ngay.
  const assessments = {};
  calculateSkillWeb(projects, {}).forEach((item) => {
    assessments[item.skill] = {
      confirmedLevel: item.proposedLevel,
      confirmedAt: new Date().toISOString(),
    };
  });
  return assessments;
}

function emptyProfile(user) {
  return {
    displayName: user.displayName || user.email.split('@')[0],
    email: user.email,
    githubUrl: '',
    linkedinUrl: '',
    portfolioUrl: '',
  };
}

/* ---------------- Đăng nhập / đăng ký ---------------- */

export async function getCurrentUser() {
  if (isSupabaseConfigured) {
    const { data } = await supabase.auth.getUser();
    if (!data.user) return null;
    return {
      id: data.user.id,
      email: data.user.email,
      displayName: data.user.user_metadata?.display_name || '',
    };
  }
  const email = localStorage.getItem(DEMO_SESSION_KEY);
  if (!email) return null;
  const users = readJson(DEMO_USERS_KEY, []);
  const found = users.find((user) => user.email === email);
  return found ? { id: found.email, email: found.email, displayName: found.displayName } : null;
}

export async function signUp({ displayName, email, password }) {
  const normalizedEmail = email.trim().toLowerCase();
  if (isSupabaseConfigured) {
    const { data, error } = await supabase.auth.signUp({
      email: normalizedEmail,
      password,
      options: { data: { display_name: displayName } },
    });
    if (error) throw error;
    if (!data.session) {
      return { needsEmailConfirmation: true };
    }
    return { user: { id: data.user.id, email: normalizedEmail, displayName } };
  }

  const users = readJson(DEMO_USERS_KEY, []);
  if (users.some((user) => user.email === normalizedEmail)) {
    throw new Error('Email này đã có tài khoản. Vui lòng đăng nhập.');
  }
  // Demo cục bộ chỉ lưu mật khẩu đã mã hóa nhẹ; bản thật dùng Supabase Auth.
  users.push({ email: normalizedEmail, displayName, password: btoa(password) });
  writeJson(DEMO_USERS_KEY, users);
  localStorage.setItem(DEMO_SESSION_KEY, normalizedEmail);
  return { user: { id: normalizedEmail, email: normalizedEmail, displayName } };
}

export async function signIn({ email, password }) {
  const normalizedEmail = email.trim().toLowerCase();
  if (isSupabaseConfigured) {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: normalizedEmail,
      password,
    });
    if (error) throw new Error('Email hoặc mật khẩu không đúng. Vui lòng thử lại.');
    return {
      id: data.user.id,
      email: data.user.email,
      displayName: data.user.user_metadata?.display_name || '',
    };
  }

  const users = readJson(DEMO_USERS_KEY, []);
  const found = users.find(
    (user) => user.email === normalizedEmail && user.password === btoa(password),
  );
  if (!found) throw new Error('Email hoặc mật khẩu không đúng. Vui lòng thử lại.');
  localStorage.setItem(DEMO_SESSION_KEY, normalizedEmail);
  return { id: found.email, email: found.email, displayName: found.displayName };
}

export async function signOut() {
  if (isSupabaseConfigured) await supabase.auth.signOut();
  localStorage.removeItem(DEMO_SESSION_KEY);
}

export async function resetPassword(email) {
  if (isSupabaseConfigured) {
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase());
    if (error) throw error;
    return 'Đã gửi email đặt lại mật khẩu. Vui lòng kiểm tra hộp thư.';
  }
  return 'Chế độ demo cục bộ chưa gửi email thật. Hãy đăng ký tài khoản mới hoặc dùng tài khoản demo.';
}

/* ---------------- Đọc / ghi dữ liệu người dùng ---------------- */

function projectFromRow(row) {
  return {
    id: row.id,
    name: row.name,
    subject: row.subject,
    description: row.description,
    role: row.role,
    mainTask: row.main_task,
    mainSkills: row.main_skills || [],
    evidenceLinks: row.evidence_links || [],
    evidenceHistory: row.evidence_history || [],
    status: row.status,
    isSample: row.is_sample,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function projectToRow(userId, project) {
  return {
    id: project.id,
    user_id: userId,
    name: project.name,
    subject: project.subject,
    description: project.description,
    role: project.role,
    main_task: project.mainTask,
    main_skills: project.mainSkills,
    evidence_links: project.evidenceLinks,
    evidence_history: project.evidenceHistory || [],
    status: project.status,
    is_sample: Boolean(project.isSample),
    updated_at: new Date().toISOString(),
  };
}

export async function loadUserData(user) {
  if (!isSupabaseConfigured) {
    const saved = readJson(localDataKey(user.email), null);
    if (saved) return saved;
    const projects = buildSampleProjects();
    const initialData = {
      profile: emptyProfile(user),
      projects,
      confirmedAssessments: seedConfirmedAssessments(projects),
    };
    writeJson(localDataKey(user.email), initialData);
    return initialData;
  }

  // Supabase: đảm bảo có dòng profiles, rồi đọc đồ án + đánh giá kỹ năng.
  await supabase.from('profiles').upsert(
    { id: user.id, email: user.email, display_name: user.displayName || user.email.split('@')[0] },
    { onConflict: 'id', ignoreDuplicates: true },
  );
  const [{ data: profileRow }, { data: projectRows, error: projectError }, { data: assessmentRows }] =
    await Promise.all([
      supabase.from('profiles').select('*').eq('id', user.id).single(),
      supabase.from('projects').select('*').eq('user_id', user.id).order('updated_at', { ascending: false }),
      supabase.from('skill_assessments').select('*').eq('user_id', user.id),
    ]);
  if (projectError) throw projectError;

  let projects = (projectRows || []).map(projectFromRow);
  const confirmedAssessments = {};
  (assessmentRows || []).forEach((row) => {
    if (row.confirmed_level !== null) {
      confirmedAssessments[row.skill] = {
        confirmedLevel: row.confirmed_level,
        confirmedAt: row.assessed_at,
      };
    }
  });

  // Lần đăng nhập đầu (chưa từng có đánh giá): tạo 3 đồ án mẫu để demo ngay.
  if (projects.length === 0 && (assessmentRows || []).length === 0) {
    projects = buildSampleProjects();
    await supabase.from('projects').insert(projects.map((project) => projectToRow(user.id, project)));
    const seeded = seedConfirmedAssessments(projects);
    Object.assign(confirmedAssessments, seeded);
    await saveAssessments(user, calculateSkillWeb(projects, seeded), seeded);
  }

  return {
    profile: {
      displayName: profileRow?.display_name || user.displayName || user.email.split('@')[0],
      email: user.email,
      githubUrl: profileRow?.github_url || '',
      linkedinUrl: profileRow?.linkedin_url || '',
      portfolioUrl: profileRow?.portfolio_url || '',
    },
    projects,
    confirmedAssessments,
  };
}

export function persistLocalData(user, data) {
  if (!isSupabaseConfigured && user) writeJson(localDataKey(user.email), data);
}

export async function saveProject(user, project) {
  if (!isSupabaseConfigured) return project;
  const { data, error } = await supabase
    .from('projects')
    .upsert(projectToRow(user.id, project))
    .select()
    .single();
  if (error) throw error;
  return projectFromRow(data);
}

export async function deleteProject(user, projectId) {
  if (!isSupabaseConfigured) return;
  const { error } = await supabase
    .from('projects')
    .delete()
    .eq('id', projectId)
    .eq('user_id', user.id);
  if (error) throw error;
}

export async function saveProfile(user, profile) {
  if (!isSupabaseConfigured) return;
  const { error } = await supabase.from('profiles').upsert({
    id: user.id,
    email: user.email,
    display_name: profile.displayName,
    github_url: profile.githubUrl,
    linkedin_url: profile.linkedinUrl,
    portfolio_url: profile.portfolioUrl,
    updated_at: new Date().toISOString(),
  });
  if (error) throw error;
}

export async function saveAssessments(user, skillWeb, confirmedAssessments) {
  if (!isSupabaseConfigured) return;
  const rows = skillWeb.map((item) => ({
    user_id: user.id,
    skill: item.skill,
    score: item.score,
    proposed_level: item.proposedLevel,
    confirmed_level: confirmedAssessments[item.skill]?.confirmedLevel ?? null,
    needs_reconfirmation: item.needsReconfirmation,
    assessed_at: new Date().toISOString(),
  }));
  const { error } = await supabase
    .from('skill_assessments')
    .upsert(rows, { onConflict: 'user_id,skill' });
  if (error) throw error;
}
