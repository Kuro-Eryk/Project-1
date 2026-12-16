import { useEffect, useMemo, useState } from 'react';
import Layout from './components/Layout.jsx';
import AuthPage from './pages/AuthPage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import ProjectListPage from './pages/ProjectListPage.jsx';
import ProjectFormPage from './pages/ProjectFormPage.jsx';
import ProfilePage from './pages/ProfilePage.jsx';
import { useTheme } from './hooks/useTheme.js';
import { calculateSkillWeb } from './lib/skillEngine.js';
import {
  deleteProject,
  getCurrentUser,
  loadUserData,
  persistLocalData,
  saveAssessments,
  saveProfile,
  saveProject,
  signOut,
} from './lib/dataService.js';

// App giữ trạng thái đăng nhập, điều hướng 5 màn Giai đoạn 1 và đồng bộ dữ liệu.
export default function App() {
  const { theme, setTheme } = useTheme();
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [projects, setProjects] = useState([]);
  const [confirmedAssessments, setConfirmedAssessments] = useState({});
  const [page, setPage] = useState('dashboard');
  const [editingProject, setEditingProject] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [toast, setToast] = useState('');

  // Mạng nhện luôn suy ra từ đồ án + minh chứng, không nhập điểm riêng.
  const skillWeb = useMemo(
    () => calculateSkillWeb(projects, confirmedAssessments),
    [projects, confirmedAssessments],
  );

  async function loadDataForUser(nextUser) {
    setIsLoading(true);
    setLoadError('');
    try {
      const data = await loadUserData(nextUser);
      setUser(nextUser);
      setProfile(data.profile);
      setProjects(data.projects);
      setConfirmedAssessments(data.confirmedAssessments);
      setPage('dashboard');
    } catch (error) {
      setLoadError(error.message || 'Chưa tải được dữ liệu. Vui lòng thử lại.');
      setUser(nextUser);
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    getCurrentUser()
      .then((currentUser) => {
        if (currentUser) return loadDataForUser(currentUser);
        setIsLoading(false);
        return null;
      })
      .catch(() => setIsLoading(false));
    // Chỉ kiểm tra phiên đăng nhập một lần khi mở web.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Demo cục bộ: lưu lại mỗi khi dữ liệu đổi. Supabase: ghi mức đề xuất/cần xác nhận lại.
  useEffect(() => {
    if (!user || !profile || isLoading) return;
    persistLocalData(user, { profile, projects, confirmedAssessments });
    saveAssessments(user, skillWeb, confirmedAssessments).catch(() => {
      // Lỗi đồng bộ đánh giá không chặn luồng demo; lần đổi dữ liệu sau sẽ ghi lại.
    });
  }, [user, profile, projects, confirmedAssessments, skillWeb, isLoading]);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(''), 3500);
    return () => clearTimeout(timer);
  }, [toast]);

  function navigate(nextPage) {
    if (nextPage === 'project-form') setEditingProject(null);
    setPage(nextPage);
  }

  function openProject(project) {
    setEditingProject(project);
    setPage('project-edit');
  }

  async function handleSaveProject(project) {
    const savedProject = await saveProject(user, project);
    setProjects((current) => {
      const exists = current.some((item) => item.id === savedProject.id);
      return exists
        ? current.map((item) => (item.id === savedProject.id ? savedProject : item))
        : [savedProject, ...current];
    });
    setEditingProject(null);
    setPage('projects');
    setToast(
      savedProject.status === 'completed'
        ? 'Đã lưu đồ án Hoàn chỉnh. Mạng nhện kỹ năng đã được tính lại.'
        : 'Đã lưu nháp. Đồ án Nháp chưa tính vào mạng nhện kỹ năng.',
    );
  }

  async function handleDeleteProject(projectId) {
    await deleteProject(user, projectId);
    setProjects((current) => current.filter((project) => project.id !== projectId));
    setEditingProject(null);
    setPage('projects');
    setToast('Đã xóa đồ án. Mạng nhện kỹ năng đã được tính lại.');
  }

  function handleConfirmSkill(skill) {
    const item = skillWeb.find((entry) => entry.skill === skill);
    if (!item) return;
    setConfirmedAssessments((current) => ({
      ...current,
      [skill]: { confirmedLevel: item.proposedLevel, confirmedAt: new Date().toISOString() },
    }));
    setToast(`Đã xác nhận mức ${item.proposedLabel} cho kỹ năng ${skill}.`);
  }

  async function handleSaveProfile(nextProfile) {
    await saveProfile(user, nextProfile);
    setProfile(nextProfile);
    setToast('Đã lưu hồ sơ thành công.');
  }

  async function handleSignOut() {
    await signOut();
    setUser(null);
    setProfile(null);
    setProjects([]);
    setConfirmedAssessments({});
    setPage('dashboard');
  }

  if (isLoading) {
    return (
      <div className="loading-screen">
        <div className="spinner" aria-hidden="true" />
        <p>Đang tải Spider Web…</p>
      </div>
    );
  }

  if (!user) {
    return (
      <AuthPage theme={theme} onThemeChange={setTheme} onAuthenticated={loadDataForUser} />
    );
  }

  return (
    <Layout
      user={user}
      profile={profile}
      theme={theme}
      onThemeChange={setTheme}
      page={page}
      onNavigate={navigate}
      onSignOut={handleSignOut}
    >
      {loadError && (
        <div className="card empty-state">
          <p>{loadError}</p>
          <button type="button" className="primary-button" onClick={() => loadDataForUser(user)}>
            Thử tải lại
          </button>
        </div>
      )}

      {!loadError && page === 'dashboard' && (
        <DashboardPage
          projects={projects}
          skillWeb={skillWeb}
          theme={theme}
          onNavigate={navigate}
          onOpenProject={openProject}
          onConfirmSkill={handleConfirmSkill}
        />
      )}
      {!loadError && page === 'projects' && (
        <ProjectListPage projects={projects} onNavigate={navigate} onOpenProject={openProject} />
      )}
      {!loadError && (page === 'project-form' || page === 'project-edit') && (
        <ProjectFormPage
          key={editingProject?.id || 'new-project'}
          initialProject={editingProject}
          onSave={handleSaveProject}
          onDelete={handleDeleteProject}
          onCancel={() => navigate('projects')}
        />
      )}
      {!loadError && page === 'profile' && profile && (
        <ProfilePage profile={profile} onSaveProfile={handleSaveProfile} />
      )}

      {toast && <div className="toast" role="status">{toast}</div>}
    </Layout>
  );
}
