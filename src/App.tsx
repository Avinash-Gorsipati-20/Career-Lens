import React, { useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider, useTheme } from './context/ThemeContext';
import { useResume } from './hooks/useResume';
import { Header, NavTab } from './components/layout/Header';
import { DashboardView } from './components/dashboard/DashboardView';
import { ResumeForm } from './components/form/ResumeForm';
import { ResumePreview } from './components/preview/ResumePreview';
import { ProgressTracker } from './components/widgets/ProgressTracker';
import { TemplateSelector } from './components/widgets/TemplateSelector';
import { PortfolioEngine } from './components/portfolio/PortfolioEngine';
import { PublicPortfolioView } from './components/portfolio/PublicPortfolioView';
import { CareerLensAiView } from './components/career/CareerLensAiView';
import { TargetedResumeView } from './components/targetedResume/TargetedResumeView';
import { JobOpportunitiesView } from './components/career/JobOpportunitiesView';
import { SkillGapRoadmapView } from './components/career/SkillGapRoadmapView';
import { LandingPage } from './components/landing/LandingPage';
import { GoogleLoginPage } from './components/auth/GoogleLoginPage';
import { ResumeImportModal } from './components/widgets/ResumeImportModal';
import { CodeImportModal } from './components/widgets/CodeImportModal';
import { GuidedInputModal } from './components/widgets/GuidedInputModal';
import { AuthModal } from './components/auth/AuthModal';
import { IntegrationPanel } from './components/widgets/IntegrationPanel';
import { AtsScoreCheckerModal } from './components/widgets/AtsScoreCheckerModal';
import { DocumentNameModal } from './components/documents/DocumentNameModal';
import { AdminRoot } from './components/admin/AdminRoot';
import { FeedbackFloatingWidget } from './components/feedback/FeedbackFloatingWidget';
import { trackFeatureUsage } from './services/analyticsService';
import { Eye, Edit3, ShieldAlert, LogOut } from 'lucide-react';
import { pdfService } from './services/pdfService';
import {
  createDocument,
  deleteDocument,
  getDocument,
  updateDocument,
  publishPortfolio
} from './services/documentService';
import { getPortfolioSlug } from './services/portfolioService';
import { uploadProfilePhoto } from './services/userProfileService';
import { storageService } from './services/storageService';
import { DocumentType, SavedDocument } from './types/documents';
import { PortfolioTemplateId, PortfolioThemeId } from './types/portfolio';
import { ResumeData, TemplateId } from './types/resume';

type ActiveCloudDocument = { id: string | null; type: DocumentType | null };
type NameDialogState = {
  type: DocumentType;
  mode: 'new' | 'saveAs';
  contentOverride?: Record<string, unknown>;
} | null;

const isResumeData = (value: unknown): value is ResumeData => Boolean(
  value && typeof value === 'object' && 'personal' in value && 'skills' in value
);

const MainAppContent: React.FC = () => {
  const { user, isAuthenticated, setProfilePhotoUrl, logout } = useAuth();
  const { theme } = useTheme();
  const {
    resumeData,
    selectedTemplate,
    setSelectedTemplate,
    updatePersonal,
    updateSummary,
    addItem,
    updateItem,
    removeItem,
    addSkill,
    clearData,
    importFromJson,
    replaceResumeData,
    validationErrors
  } = useResume();

  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [mobileTab, setMobileTab] = useState<'editor' | 'preview'>('editor');
  const [activeDocument, setActiveDocument] = useState<ActiveCloudDocument>({ id: null, type: null });
  const [portfolioSettings, setPortfolioSettings] = useState<{ templateId: PortfolioTemplateId; themeId: PortfolioThemeId }>({
    templateId: 'modern',
    themeId: 'ai-cyan'
  });
  const [nameDialog, setNameDialog] = useState<NameDialogState>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; message: string } | null>(null);
  const [isPhotoUploading, setIsPhotoUploading] = useState(false);

  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [isCodeImportOpen, setIsCodeImportOpen] = useState(false);
  const [isGuidedInputOpen, setIsGuidedInputOpen] = useState(false);
  const [isIntegrationOpen, setIsIntegrationOpen] = useState(false);
  const [isAtsCheckerOpen, setIsAtsCheckerOpen] = useState(false);

  useEffect(() => {
    if (user?.avatarUrl && resumeData.personal.profilePhoto !== user.avatarUrl) {
      updatePersonal({ profilePhoto: user.avatarUrl });
    }
  }, [resumeData.personal.profilePhoto, updatePersonal, user?.avatarUrl]);

  useEffect(() => {
    if (!isAuthenticated || !user || user.status === 'suspended' || user.status === 'deactivated') return;
    if (activeTab === 'career') void trackFeatureUsage('career_recommendations', 'opened');
    if (activeTab === 'roadmap') {
      void trackFeatureUsage('skill_gap_analysis', 'opened');
      void trackFeatureUsage('learning_roadmap', 'opened');
    }
    if (activeTab === 'targeted') void trackFeatureUsage('targeted_resume', 'opened');
  }, [activeTab, isAuthenticated, user]);

  if (!isAuthenticated || !user) return <GoogleLoginPage />;

  if (user.status === 'suspended' || user.status === 'deactivated') {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-slate-900 border border-rose-500/40 rounded-3xl p-7 text-center space-y-4 shadow-2xl">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-400">
            <ShieldAlert size={24} />
          </div>
          <h1 className="text-xl font-extrabold text-white">
            Account {user.status === 'suspended' ? 'Suspended' : 'Deactivated'}
          </h1>
          <p className="text-xs text-slate-300 leading-relaxed">
            Your CareerLens AI account ({user.email}) is currently {user.status}. Please contact an administrator if you believe this is an error.
          </p>
          <button
            type="button"
            onClick={() => void logout()}
            className="w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold inline-flex items-center justify-center gap-2"
          >
            <LogOut size={15} />
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    );
  }

  const showNotice = (tone: 'success' | 'error', message: string) => {
    setNotice({ tone, message });
    window.setTimeout(() => setNotice(current => current?.message === message ? null : current), 4500);
  };

  const currentContent = (type: DocumentType): Record<string, unknown> => {
    if (type === 'resume') {
      return { resumeData, templateId: selectedTemplate };
    }
    return {
      resumeData,
      templateId: portfolioSettings.templateId,
      themeId: portfolioSettings.themeId
    };
  };

  const documentTypeForActiveTab = (): DocumentType | null => {
    if (activeTab === 'resume') return 'resume';
    if (activeTab === 'portfolio') return 'portfolio';
    return null;
  };

  const saveCurrentDocument = async () => {
    const type = documentTypeForActiveTab();
    if (!type) return;

    if (activeDocument.id && activeDocument.type === type) {
      setIsSaving(true);
      try {
        await updateDocument(user.id, activeDocument.id, currentContent(type));
        if (type === 'portfolio') await publishPortfolio(user.id, getPortfolioSlug(resumeData.personal.fullName), currentContent(type));
        void trackFeatureUsage(
          type === 'resume' ? 'resume_builder' : 'portfolio_generation',
          'saved',
          type === 'resume' ? { templateId: selectedTemplate } : { templateId: portfolioSettings.templateId }
        );
        showNotice('success', `${type === 'resume' ? 'Resume' : 'Portfolio'} saved successfully`);
      } catch (error) {
        console.error('Unable to save document:', error);
        showNotice('error', type === 'resume'
          ? 'Unable to save your resume. Please try again.'
          : 'Unable to save your portfolio. Please try again.');
      } finally {
        setIsSaving(false);
      }
      return;
    }

    setNameDialog({ type, mode: 'new' });
  };

  const saveCurrentDocumentAs = () => {
    const type = documentTypeForActiveTab();
    if (type) setNameDialog({ type, mode: 'saveAs' });
  };

  const createNamedDocument = async (name: string) => {
    if (!nameDialog) return;
    setIsSaving(true);
    try {
      const content = nameDialog.contentOverride || currentContent(nameDialog.type);
      const documentId = await createDocument({
        userId: user.id,
        type: nameDialog.type,
        name,
        content
      });
      if (!nameDialog.contentOverride) {
        setActiveDocument({ id: documentId, type: nameDialog.type });
      }
      if (nameDialog.type === 'resume' && !nameDialog.contentOverride) {
        // Existing local data is only removed after its cloud save succeeds.
        storageService.clearResumeData();
      }
      if (nameDialog.type === 'portfolio') {
        await publishPortfolio(user.id, getPortfolioSlug(resumeData.personal.fullName), content);
      }
      void trackFeatureUsage(
        nameDialog.type === 'resume' ? 'resume_builder' : 'portfolio_generation',
        'created',
        nameDialog.type === 'resume' ? { templateId: selectedTemplate } : { templateId: portfolioSettings.templateId }
      );
      setNameDialog(null);
      showNotice('success', `${nameDialog.type === 'resume' ? 'Resume' : 'Portfolio'} saved successfully`);
    } catch (error) {
      console.error('Unable to create document:', error);
      showNotice('error', nameDialog.type === 'resume'
        ? 'Unable to save your resume. Please try again.'
        : 'Unable to save your portfolio. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  const openCloudDocument = async (summary: SavedDocument) => {
    try {
      const saved = await getDocument(user.id, summary.id);
      if (!saved) throw new Error('The document no longer exists.');
      const content = saved.content as Record<string, unknown>;
      const savedResumeData = content.resumeData || content.data || content;
      if (!isResumeData(savedResumeData)) throw new Error('The saved document has an invalid format.');

      replaceResumeData(savedResumeData);
      if (saved.type === 'resume') {
        if (typeof content.templateId === 'string') setSelectedTemplate(content.templateId as TemplateId);
        setActiveTab('resume');
      } else {
        setPortfolioSettings({
          templateId: typeof content.templateId === 'string' ? content.templateId as PortfolioTemplateId : portfolioSettings.templateId,
          themeId: typeof content.themeId === 'string' ? content.themeId as PortfolioThemeId : portfolioSettings.themeId
        });
        setActiveTab('portfolio');
      }
      setActiveDocument({ id: saved.id, type: saved.type });
    } catch (error) {
      console.error('Unable to open document:', error);
      showNotice('error', 'Unable to open your document. Please try again.');
      throw error;
    }
  };

  const deleteCloudDocument = async (document: SavedDocument) => {
    await deleteDocument(user.id, document.id);
    if (activeDocument.id === document.id) setActiveDocument({ id: null, type: null });
    showNotice('success', `${document.type === 'resume' ? 'Resume' : 'Portfolio'} deleted successfully`);
  };

  const saveAsCloudDocument = (document: SavedDocument) => {
    setNameDialog({ type: document.type, mode: 'saveAs', contentOverride: document.content });
  };

  const handlePhotoUpload = async (file: File) => {
    setIsPhotoUploading(true);
    try {
      const photoUrl = await uploadProfilePhoto(user.id, file);
      setProfilePhotoUrl(photoUrl);
      updatePersonal({ profilePhoto: photoUrl });
      showNotice('success', 'Profile photo updated successfully');
    } catch (error) {
      console.error('Unable to upload profile photo:', error);
      const message = error instanceof Error ? error.message : 'Unknown upload error';
      showNotice('error', `Unable to upload photo: ${message}`);
    } finally {
      setIsPhotoUploading(false);
    }
  };

  const handleDownloadPdf = (elementId = 'resume-preview-document') => {
    const fileName = `Resume_${(resumeData.personal.fullName || 'builder').replace(/\s+/g, '_')}.pdf`;
    const portfolioFileName = `Portfolio_${(resumeData.personal.fullName || 'builder').replace(/\s+/g, '_')}.pdf`;
    pdfService.downloadPdf(elementId, elementId === 'portfolio-preview-document' ? portfolioFileName : fileName);
  };

  const themeClasses = theme === 'light'
    ? 'bg-slate-50 text-slate-900 selection:bg-blue-600 selection:text-white'
    : theme === 'eye-protection'
      ? 'bg-[#faf6ed] text-[#2c2825] selection:bg-amber-600 selection:text-white'
      : 'bg-slate-950 text-slate-100 selection:bg-cyan-500 selection:text-slate-950';

  return (
    <div className={`min-h-screen flex flex-col font-sans transition-colors duration-200 ${themeClasses}`}>
      <Header
        activeTab={activeTab}
        onTabChange={setActiveTab}
        selectedTemplate={selectedTemplate}
        onSelectTemplate={setSelectedTemplate}
        saveStatus={isSaving ? 'saving' : 'idle'}
        lastSavedTime={null}
        resumeData={resumeData}
        onClear={() => { clearData(); setActiveDocument({ id: null, type: null }); }}
        onImportJson={json => { const result = importFromJson(json); if (!result.success) showNotice('error', result.error || 'Unable to import resume data.'); }}
        onOpenIntegration={() => setIsIntegrationOpen(true)}
        onOpenAtsChecker={() => {
          setIsAtsCheckerOpen(true);
          void trackFeatureUsage('ats_analysis', 'checked');
        }}
        onOpenAuthModal={() => setIsAuthOpen(true)}
        onSaveDocument={() => void saveCurrentDocument()}
        onSaveDocumentAs={saveCurrentDocumentAs}
      />

      {notice && <div className={`fixed top-20 right-4 z-50 max-w-sm px-4 py-3 rounded-xl border text-sm shadow-xl ${notice.tone === 'success' ? 'bg-emerald-950 border-emerald-700 text-emerald-100' : 'bg-rose-950 border-rose-700 text-rose-100'}`}>{notice.message}</div>}

      <main className="flex-1 max-w-7xl w-full mx-auto p-4 md:p-6 space-y-6">
        {activeTab === 'landing' && <LandingPage onStartBuilding={() => setActiveTab('resume')} onExploreCareer={() => setActiveTab('career')} />}
        {activeTab === 'dashboard' && <DashboardView
          data={resumeData}
          onNavigate={setActiveTab}
          onOpenDocument={openCloudDocument}
          onSaveAsDocument={saveAsCloudDocument}
          onDeleteDocument={deleteCloudDocument}
          onOpenImport={() => setIsImportOpen(true)}
          onOpenCodeImport={() => setIsCodeImportOpen(true)}
          onOpenGuidedInput={() => setIsGuidedInputOpen(true)}
          onOpenIntegration={() => setIsIntegrationOpen(true)}
          onOpenAtsChecker={() => {
            setIsAtsCheckerOpen(true);
            void trackFeatureUsage('ats_analysis', 'checked');
          }}
        />}
        {activeTab === 'resume' && <div className="space-y-6 animate-fadeIn">
          <ProgressTracker resumeData={resumeData} />
          <TemplateSelector selectedTemplate={selectedTemplate} onSelectTemplate={setSelectedTemplate} />
          <div className="flex md:hidden bg-slate-900 p-1 rounded-lg border border-slate-800"><button onClick={() => setMobileTab('editor')} className={`flex-1 py-2 text-xs font-semibold rounded-md flex items-center justify-center gap-1.5 ${mobileTab === 'editor' ? 'bg-blue-600 text-white' : 'text-slate-400'}`}><Edit3 size={14} /> Resume Form</button><button onClick={() => setMobileTab('preview')} className={`flex-1 py-2 text-xs font-semibold rounded-md flex items-center justify-center gap-1.5 ${mobileTab === 'preview' ? 'bg-blue-600 text-white' : 'text-slate-400'}`}><Eye size={14} /> Paper Preview</button></div>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"><div className={`lg:col-span-6 space-y-4 ${mobileTab === 'preview' ? 'hidden lg:block' : 'block'}`}><ResumeForm resumeData={resumeData} updatePersonal={updatePersonal} updateSummary={updateSummary} addItem={addItem} updateItem={updateItem} removeItem={removeItem} addSkill={addSkill} validationErrors={validationErrors} profilePhotoUrl={user.avatarUrl} isPhotoUploading={isPhotoUploading} onPhotoUpload={file => void handlePhotoUpload(file)} /></div><div className={`lg:col-span-6 lg:sticky lg:top-24 h-[85vh] ${mobileTab === 'editor' ? 'hidden lg:block' : 'block'}`}><ResumePreview data={resumeData} templateId={selectedTemplate} /></div></div>
        </div>}
        {activeTab === 'targeted' && <TargetedResumeView data={resumeData} onAddSkill={skill => addSkill(skill)} />}
        {activeTab === 'portfolio' && <PortfolioEngine data={resumeData} onDownloadPdf={handleDownloadPdf} initialTemplateId={portfolioSettings.templateId} initialThemeId={portfolioSettings.themeId} onSettingsChange={setPortfolioSettings} onSave={() => void saveCurrentDocument()} onSaveAs={saveCurrentDocumentAs} />}
        {activeTab === 'career' && <CareerLensAiView data={resumeData} onNavigateToTargeted={() => setActiveTab('targeted')} onNavigateToRoadmap={() => setActiveTab('roadmap')} />}
        {activeTab === 'jobs' && <JobOpportunitiesView />}
        {activeTab === 'roadmap' && <SkillGapRoadmapView data={resumeData} onAddSkill={skill => addSkill(skill)} />}
      </main>

      <AuthModal isOpen={isAuthOpen} onClose={() => setIsAuthOpen(false)} />
      <ResumeImportModal isOpen={isImportOpen} onClose={() => setIsImportOpen(false)} onImportComplete={data => { importFromJson(JSON.stringify(data)); setActiveDocument({ id: null, type: null }); void trackFeatureUsage('resume_import', 'imported'); }} />
      <CodeImportModal isOpen={isCodeImportOpen} onClose={() => setIsCodeImportOpen(false)} onImportSuccess={text => updateSummary(text.slice(0, 300))} />
      <GuidedInputModal isOpen={isGuidedInputOpen} onClose={() => setIsGuidedInputOpen(false)} onAddSkills={skills => skills.forEach(skill => addSkill(skill))} />
      <IntegrationPanel resumeData={resumeData} isOpen={isIntegrationOpen} onClose={() => setIsIntegrationOpen(false)} />
      <AtsScoreCheckerModal resumeData={resumeData} isOpen={isAtsCheckerOpen} onClose={() => setIsAtsCheckerOpen(false)} onAddSkill={skill => addSkill(skill)} />
      {nameDialog && <DocumentNameModal isOpen type={nameDialog.type} mode={nameDialog.mode} isSaving={isSaving} onClose={() => setNameDialog(null)} onConfirm={createNamedDocument} />}
      <FeedbackFloatingWidget />
    </div>
  );
};

export const App: React.FC = () => {
  const pathname = typeof window !== 'undefined' ? window.location.pathname : '/';
  if (/^\/admin(\/.*)?$/i.test(pathname)) {
    return <AdminRoot />;
  }

  const pathSlug = pathname.match(/^\/([a-z0-9]+(?:-[a-z0-9]+)*)\/?$/i)?.[1] || null;
  return <ThemeProvider><AuthProvider>{pathSlug && pathSlug !== 'dashboard' ? <PublicPortfolioView slug={pathSlug} /> : <MainAppContent />}</AuthProvider></ThemeProvider>;
};

export default App;
