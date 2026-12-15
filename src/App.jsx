import React, { useState, useRef, useEffect, useMemo } from 'react';
import { 
  ShieldCheck, Mail, ArrowRight, Filter, School, Calendar, 
  Users, BookOpen, Clock, Search, UploadCloud, FileText, 
  FileSpreadsheet, FileCheck, CheckCircle, Circle, Info, FolderOpen,
  Lock, ArrowLeft, LogIn, UserPlus, ChevronRight, Plus,
  Trash2, Folder, Image, Download, Home, HardDrive,
  Star, Cloud, MoreVertical, LayoutGrid, ChevronDown,
  Film, FileCode, Archive, X, Check, Sun, Moon,
  Share2, FolderInput, Copy, Pencil, ExternalLink, RotateCcw,
  User, Settings, LogOut, PanelLeft, PanelLeftClose, Eye
} from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { supabase, isSupabaseConfigured } from './lib/supabase';
import { api } from './lib/api';
import { useResizableColumns, TableColGroup, ResizableTh } from './useResizableColumns';
import { formatDocumentAccessSummary, formatFolderAccessSummary } from './folderAccessSummary';
import {
  INITIAL_FOLDERS,
  INITIAL_DOCUMENTS,
  WORKSPACE_CLASS_FILTER_OPTIONS,
  FILTER_DEFINITIONS,
  USER_TYPE_LABELS,
  VIEW_AS_USER_TYPES,
  INSTITUTION_OPTIONS,
  ADMIN_USER_TYPE_OPTIONS,
  INACTIVITY_LOGOUT_MS,
  VAULT_SECTION_SUGGESTIONS,
  ORGANIZE_LIBRARY_SECTION,
  TRASH_RETENTION_DAYS,
  ACL_ROLE_OPTIONS,
  ACL_CLASS_OPTIONS,
} from './constants/vault';
import {
  formatClassFilterLabel,
  getSelectedVaultSectionId,
  matchesVaultSectionFilter,
  folderInOrganizeSection,
  isFolderDescendantOf,
  formatFolderPathLabel,
  formatDocOriginalPath,
  trashDaysRemaining,
  mapFolderFromApi,
  mapSectionFromApi,
  fileToBase64,
  mapDocumentFromApi,
  normalizeUserTypeKey,
  isAdminUser,
  getEffectiveUserType,
  canWriteWorkspace,
  formatUserTypeLabel,
  sessionFromApiUser,
  userDisplayName,
  shouldFallbackFromApi,
  persistUserLocal,
} from './utils/vaultHelpers';
import { UserAvatar } from './components/common/UserAvatar';
import { Modal } from './components/common/Modal';
import { AccessRulesEditor } from './components/common/AccessRulesEditor';
import { HomeView } from './components/views/HomeView';
import { AuthView } from './components/views/AuthView';
import { AdminUsersView } from './components/views/AdminUsersView';
import { AccountView } from './components/views/AccountView';
import { Header } from './components/layout/Header';
import { WorkspaceView } from './components/views/WorkspaceView';
import { AccountModals } from './components/modals/AccountModals';
import { WorkspaceModals } from './components/modals/WorkspaceModals';
import { useTheme } from './hooks/useTheme';
import { useInactivityLogout } from './hooks/useInactivityLogout';
import { getDocTypeIcon, renderCardThumbnail, formatDocMetaLine } from './components/workspace/docVisuals';
import { AcademicFilterSelects } from './components/workspace/AcademicFilterSelects';
import { DocumentOptionsMenu, FolderOptionsMenu } from './components/workspace/OptionMenus';
import { useAdminUsers } from './hooks/useAdminUsers';
import { useAccountSettings } from './hooks/useAccountSettings';

function App() {
  const [documents, setDocuments] = useState([]);
  const [filterInst, setFilterInst] = useState("inst-1");
  const [filterYear, setFilterYear] = useState("2026-2027");
  const [filterClass, setFilterClass] = useState("class-10");
  const [filterSubject, setFilterSubject] = useState("physics");
  const [filterTimeline, setFilterTimeline] = useState("term-1");
  const [searchQuery, setSearchQuery] = useState("");
  
  const navigate = useNavigate();
  const location = useLocation();
  const isHome = location.pathname === '/';
  const isWorkspace = location.pathname === '/workspace' || location.pathname === '/workspace/trash';
  const trashNavActive = location.pathname === '/workspace/trash';
  const isLogin = location.pathname === '/login';
  const isSignup = location.pathname === '/signup';
  const isAccount = location.pathname === '/account';
  const isAdminUsers = location.pathname === '/admin/users';

  const [currentUser, setCurrentUser] = useState(null); // { email, full_name, user_type }
  const [viewAsUserType, setViewAsUserType] = useState(null); // admin preview: null => own admin view
  const [viewAsMenuOpen, setViewAsMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  
  // Form states
  const [emailInput, setEmailInput] = useState("");
  const [passwordInput, setPasswordInput] = useState("");
  const [nameInput, setNameInput] = useState("");
  const [institutionInput, setInstitutionInput] = useState("inst-1");
  const [authError, setAuthError] = useState("");
  const [authSubmitting, setAuthSubmitting] = useState(false);


  const { colorTheme, toggleColorTheme } = useTheme();

  // Workspace specific states
  const [selectedNav, setSelectedNav] = useState("home"); // 'home', 'shared', 'recent', 'starred', 'trash', section:*
  const [showNewDropdown, setShowNewDropdown] = useState(false);
  const [suggestedFoldersOpen, setSuggestedFoldersOpen] = useState(true);
  const [suggestedFilesOpen, setSuggestedFilesOpen] = useState(true);
  const [workspaceSearchQuery, setWorkspaceSearchQuery] = useState("");
  const [workspaceSidebarOpen, setWorkspaceSidebarOpen] = useState(true);
  const [vaultSections, setVaultSections] = useState([]);
  const [showNewSectionModal, setShowNewSectionModal] = useState(false);
  const [newSectionNameInput, setNewSectionNameInput] = useState('');
  const [sectionToDelete, setSectionToDelete] = useState(null);
  const [deleteSectionPassword, setDeleteSectionPassword] = useState('');
  const [deleteSectionError, setDeleteSectionError] = useState('');
  const [sectionDeleteBusy, setSectionDeleteBusy] = useState(false);
  
  // Custom User Filters
  const [customFilters, setCustomFilters] = useState([]);
  const [showCreateFilterModal, setShowCreateFilterModal] = useState(false);
  const [filterCategory, setFilterCategory] = useState("class");
  const [filterVal, setFilterVal] = useState("class-10");
  
  // Folders & Modal states
  const [folders, setFolders] = useState([]);
  const [activeFoldersForPaths, setActiveFoldersForPaths] = useState([]);
  const [activeFolderId, setActiveFolderId] = useState(null);
  const [newFolderName, setNewFolderName] = useState("");
  const [selectedFileForPreview, setSelectedFileForPreview] = useState(null);
  const [movingDoc, setMovingDoc] = useState(null);
  const [movingFolder, setMovingFolder] = useState(null);
  const [organizeModalSection, setOrganizeModalSection] = useState(null);
  const [sharingDoc, setSharingDoc] = useState(null);
  const [renamingDoc, setRenamingDoc] = useState(null);
  const [renameInputVal, setRenameInputVal] = useState("");
  const [activeMenuFolderId, setActiveMenuFolderId] = useState(null);
  const [activeMenuDocId, setActiveMenuDocId] = useState(null);
  const [renamingFolder, setRenamingFolder] = useState(null);
  const [renameFolderInputVal, setRenameFolderInputVal] = useState("");
  const [sharingFolder, setSharingFolder] = useState(null);
  const [pendingUpload, setPendingUpload] = useState(null);
  const [uploadAccessRules, setUploadAccessRules] = useState({ roles: ['admin', 'teacher', 'student'], class_grades: [] });
  const [pendingFolderCreate, setPendingFolderCreate] = useState(null);
  const [folderCreateAccessRules, setFolderCreateAccessRules] = useState({ roles: ['admin', 'teacher', 'student'], class_grades: [] });
  const [aclManageDoc, setAclManageDoc] = useState(null);
  const [aclManageRules, setAclManageRules] = useState({ roles: [], class_grades: [] });
  const [aclManageFolder, setAclManageFolder] = useState(null);
  const [aclManageFolderRules, setAclManageFolderRules] = useState({ roles: [], class_grades: [] });
  const [aclBusy, setAclBusy] = useState(false);
  
  const workspaceFileInputRef = useRef(null);
  const fileInputRef = useRef(null);
  const newDropdownRef = useRef(null);
  const avatarInputRef = useRef(null);

  const showToast = () => {};

  const redirectToLogin = () => {
    setEmailInput("arabisvi@gmail.com");
    navigate('/login', { state: { from: location } });
  };

  const requireAuth = () => {
    if (currentUser) return true;
    redirectToLogin();
    return false;
  };
  const {
    pwdCurrent,
    setPwdCurrent,
    pwdNew,
    setPwdNew,
    pwdConfirm,
    setPwdConfirm,
    accountNotice,
    accountError,
    setAccountError,
    accountBusy,
    showDeleteAccountConfirm,
    setShowDeleteAccountConfirm,
    deleteAccountPassword,
    setDeleteAccountPassword,
    showChangePasswordModal,
    setShowChangePasswordModal,
    pwdModalError,
    accountNameInput,
    setAccountNameInput,
    isEditingAccountName,
    setIsEditingAccountName,
    openAccount,
    handleAvatarPick,
    handleSaveName,
    openChangePasswordModal,
    handleChangePassword,
    handleDeleteAccount,
  } = useAccountSettings({
    currentUser,
    setCurrentUser,
    viewAsUserType,
    setViewAsUserType,
    isAccount,
    requireAuth,
    navigate,
  });
  const {
    adminUsers,
    adminUsersLoading,
    adminUsersError,
    adminUserNotice,
    adminUserBusy,
    newUserName,
    setNewUserName,
    newUserEmail,
    setNewUserEmail,
    newUserType,
    setNewUserType,
    newUserInstitution,
    setNewUserInstitution,
    newUserClass,
    setNewUserClass,
    newUserDivision,
    setNewUserDivision,
    editingRosterUser,
    setEditingRosterUser,
    editUserName,
    setEditUserName,
    editUserEmail,
    setEditUserEmail,
    editUserType,
    setEditUserType,
    editUserInstitution,
    setEditUserInstitution,
    editUserClass,
    setEditUserClass,
    editUserDivision,
    setEditUserDivision,
    openEditRosterUser,
    handleUpdateRosterUser,
    handleCreateRosterUser,
  } = useAdminUsers({ currentUser, isAdminUsers });

  const openWorkspace = () => {
    if (!requireAuth()) return;
    navigate('/workspace');
  };

  const scrollHomeSection = (sectionId) => {
    document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
  };

  const goToHomeSection = (sectionId) => {
    if (!requireAuth()) return;
    if (isHome) scrollHomeSection(sectionId);
    else navigate('/', { state: { scrollTo: sectionId } });
  };

  const scrollToRoadmap = () => goToHomeSection('roadmap');

  useEffect(() => {
    const allowed = new Set(['/', '/login', '/signup', '/workspace', '/workspace/trash', '/account', '/admin/users']);
    if (!allowed.has(location.pathname)) {
      navigate('/', { replace: true });
    }
  }, [location.pathname, navigate]);

  useEffect(() => {
    if (isAdminUsers && currentUser && !isAdminUser(currentUser)) {
      navigate('/workspace', { replace: true });
    }
  }, [isAdminUsers, currentUser, navigate]);

  useEffect(() => {
    if ((isWorkspace || isAccount || isAdminUsers) && !currentUser) {
      setEmailInput("arabisvi@gmail.com");
      navigate('/login', { replace: true, state: { from: location } });
    }
  }, [isWorkspace, isAccount, currentUser, navigate, location]);

  useEffect(() => {
    if (currentUser && isHome) {
      navigate('/workspace', { replace: true });
    }
  }, [currentUser, isHome, navigate]);


  useEffect(() => {
    if (typeof api.setViewAsContext !== 'function') return;
    if (!currentUser || !isAdminUser(currentUser)) {
      api.setViewAsContext(null);
      return;
    }
    if (viewAsUserType && viewAsUserType !== 'admin') {
      api.setViewAsContext(viewAsUserType, filterClass);
    } else {
      api.setViewAsContext(null);
    }
  }, [currentUser, viewAsUserType, filterClass]);

  useEffect(() => {
    if (canWriteWorkspace(currentUser, viewAsUserType)) return;
    setPendingFolderCreate(null);
    setShowNewDropdown(false);
    setRenamingDoc(null);
    setRenamingFolder(null);
    setMovingDoc(null);
    setMovingFolder(null);
    setOrganizeModalSection(null);
    setSharingDoc(null);
    setSharingFolder(null);
    if (trashNavActive) navigate('/workspace', { replace: true });
  }, [currentUser, viewAsUserType, trashNavActive, navigate]);

  const workspaceInstitutionId = filterInst !== 'all' ? filterInst : (currentUser?.institution || 'inst-1');

  const openDocumentAccessRules = async (doc) => {
    setAclBusy(true);
    try {
      const rules = await api.documents.getAcl(doc.id);
      setAclManageRules(rules);
      setAclManageDoc(doc);
    } catch (err) {
      showToast(err.message || 'Could not load access rules', 'info');
    } finally {
      setAclBusy(false);
    }
  };

  const openFolderAccessRules = async (folder) => {
    setAclBusy(true);
    try {
      const rules = await api.folders.getAcl(folder.id);
      setAclManageFolderRules(rules);
      setAclManageFolder(folder);
    } catch (err) {
      showToast(err.message || 'Could not load folder access rules', 'info');
    } finally {
      setAclBusy(false);
    }
  };

  const saveFolderAccessRules = async () => {
    if (!aclManageFolder) return;
    setAclBusy(true);
    try {
      await api.folders.saveAcl(aclManageFolder.id, aclManageFolderRules);
      setFolders((prev) =>
        prev.map((f) =>
          f.id === aclManageFolder.id
            ? {
                ...f,
                accessRules: {
                  roles: [...aclManageFolderRules.roles],
                  class_grades: [...aclManageFolderRules.class_grades],
                },
              }
            : f
        )
      );
      showToast(`Access rules saved for "${aclManageFolder.name}"`, 'check-circle');
      setAclManageFolder(null);
    } catch (err) {
      showToast(err.message || 'Could not save folder access rules', 'info');
    } finally {
      setAclBusy(false);
    }
  };

  const completePendingFolderCreate = async () => {
    if (!pendingFolderCreate) return;
    const folderName = newFolderName.trim();
    if (!folderName) {
      showToast('Enter a folder name', 'info');
      return;
    }
    const { vaultSectionId, parentFolderId } = pendingFolderCreate;
    if (!currentUser?.email) {
      setFolders((prev) => [
        {
          id: `folder-${Date.now()}`,
          name: folderName,
          path: '',
          vaultSectionId: vaultSectionId || undefined,
          parentFolderId: parentFolderId || undefined,
          accessRules: { ...folderCreateAccessRules },
        },
        ...prev,
      ]);
      setNewFolderName('');
      setShowNewDropdown(false);
      setPendingFolderCreate(null);
      showToast(`Created folder "${folderName}"`, 'check-circle');
      return;
    }
    setAclBusy(true);
    try {
      const created = await api.folders.create({
        institution_id: workspaceInstitutionId,
        name: folderName,
        path_label: '',
        vault_section_id: vaultSectionId || null,
        parent_folder_id: parentFolderId || null,
        access_rules: folderCreateAccessRules,
      });
      const folder = mapFolderFromApi(created);
      setFolders((prev) => [folder, ...prev]);
      setNewFolderName('');
      setShowNewDropdown(false);
      setPendingFolderCreate(null);
      showToast(`Created folder "${folder.name}"`, 'check-circle');
    } catch (err) {
      showToast(err.message || 'Could not create folder', 'info');
    } finally {
      setAclBusy(false);
    }
  };

  const saveDocumentAccessRules = async () => {
    if (!aclManageDoc) return;
    setAclBusy(true);
    try {
      await api.documents.saveAcl(aclManageDoc.id, aclManageRules);
      showToast(`Access rules saved for "${aclManageDoc.title}"`, 'check-circle');
      setAclManageDoc(null);
    } catch (err) {
      showToast(err.message || 'Could not save access rules', 'info');
    } finally {
      setAclBusy(false);
    }
  };

  const completePendingUpload = async () => {
    if (!pendingUpload) return;
    const { file, newDoc } = pendingUpload;
    setAclBusy(true);
    try {
      const savedDoc = await api.documents.create({
        title: newDoc.title,
        institution: newDoc.institution,
        academic_year: newDoc.year,
        class_grade: newDoc.class,
        subject: newDoc.subject,
        timeline: newDoc.timeline,
        file_type: newDoc.type,
        file_size: newDoc.size,
        owner: newDoc.owner,
        section: newDoc.section,
        role: newDoc.role,
        folder_id: newDoc.folderId,
        vault_section_id: newDoc.vaultSectionId || null,
        access_rules: uploadAccessRules,
      });
      if (savedDoc?.id) {
        newDoc.id = savedDoc.id;
        if (file.size <= 2 * 1024 * 1024) {
          try {
            const data = await fileToBase64(file);
            await api.documents.uploadBlob(savedDoc.id, {
              content_type: file.type || 'application/octet-stream',
              data,
            });
            newDoc.hasStorage = true;
          } catch {
            showToast(`"${newDoc.title}" saved without file bytes`, 'info');
          }
        }
      }
      setDocuments((prev) => [newDoc, ...prev]);
      showToast(`Uploaded "${newDoc.title}" to Workspace`, 'check-circle');
      setPendingUpload(null);
      setShowNewDropdown(false);
    } catch (err) {
      showToast(err.message || 'Upload failed', 'info');
    } finally {
      setAclBusy(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const folderListPromise = api.folders.list(workspaceInstitutionId, { trash: trashNavActive });
        const activeFolderListPromise = trashNavActive
          ? api.folders.list(workspaceInstitutionId, { trash: false })
          : Promise.resolve([]);
        const [sections, folderRows, activeFolderRows] = await Promise.all([
          api.vaultSections.list(workspaceInstitutionId),
          folderListPromise,
          activeFolderListPromise,
        ]);
        if (cancelled) return;
        setVaultSections(sections.map(mapSectionFromApi));
        setFolders(folderRows.map(mapFolderFromApi));
        setActiveFoldersForPaths(trashNavActive ? activeFolderRows.map(mapFolderFromApi) : []);
      } catch {
        if (cancelled) return;
        setFolders(INITIAL_FOLDERS);
      }
    })();
    return () => { cancelled = true; };
  }, [workspaceInstitutionId, trashNavActive, currentUser?.email, viewAsUserType, filterClass]);

  useEffect(() => {
    const activeId = getSelectedVaultSectionId(selectedNav);
    if (activeId && !vaultSections.some((s) => s.id === activeId)) {
      setSelectedNav('home');
    }
  }, [vaultSections, selectedNav]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const d1Docs = await api.documents.list(workspaceInstitutionId, { trash: trashNavActive });
        if (cancelled) return;
        setDocuments(d1Docs.map(mapDocumentFromApi));
        return;
      } catch {
        // API offline
      }
      if (cancelled) return;
      if (isSupabaseConfigured && supabase) {
        try {
          const { data, error } = await supabase
            .from('documents')
            .select('*')
            .order('created_at', { ascending: false });
          if (!error && data?.length) {
            setDocuments(data.map((row) => mapDocumentFromApi({ ...row, folder_id: row.folderId })));
            return;
          }
        } catch (err) {
          console.warn('Could not load documents from Supabase', err);
        }
      }
      if (!cancelled) {
        setDocuments(trashNavActive ? [] : INITIAL_DOCUMENTS);
      }
    })();
    return () => { cancelled = true; };
  }, [workspaceInstitutionId, trashNavActive, currentUser?.email, viewAsUserType, filterClass]);

  useEffect(() => {
    const target = location.state?.scrollTo;
    if (!isHome || !target) return;
    requestAnimationFrame(() => scrollHomeSection(target));
    navigate('/', { replace: true, state: {} });
  }, [isHome, location.state, navigate]);

  useEffect(() => {
    if (!currentUser || !(isLogin || isSignup)) return;
    goAfterAuth();
  }, [currentUser, isLogin, isSignup, location.state, navigate]);

  // Close new dropdown and context menus on click outside
  useEffect(() => {
    setAccountMenuOpen(false);
    setViewAsMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    function handleClickOutside(event) {
      if (newDropdownRef.current && !newDropdownRef.current.contains(event.target)) {
        setShowNewDropdown(false);
      }
      if (!event.target.closest('.folder-menu-wrapper')) {
        setActiveMenuFolderId(null);
      }
      if (!event.target.closest('.file-menu-wrapper')) {
        setActiveMenuDocId(null);
      }
      if (!event.target.closest('.user-account-menu')) {
        setAccountMenuOpen(false);
        setViewAsMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Auth (Cloudflare D1 localStorage + optional Supabase session)
  useEffect(() => {
    const savedUser = api.auth.getCurrentUser();
    if (savedUser?.email) {
      setCurrentUser(sessionFromApiUser(savedUser));
    }

    // Check Supabase session if configured
    let subscription;
    if (isSupabaseConfigured && supabase) {
      supabase.auth.getSession().then(({ data: { session } }) => {
        if (session?.user) {
          setCurrentUser(sessionFromApiUser(
            { email: session.user.email, full_name: session.user.user_metadata?.full_name }
          ));
        }
      });
      const sub = supabase.auth.onAuthStateChange((_event, session) => {
        if (session?.user) {
          setCurrentUser(sessionFromApiUser(
            { email: session.user.email, full_name: session.user.user_metadata?.full_name }
          ));
        }
      });
      subscription = sub?.data?.subscription;
    }

    return () => {
      subscription?.unsubscribe?.();
    };
  }, []);
  const filteredDocs = documents.filter(doc => {
    if (filterInst !== 'all' && doc.institution !== filterInst) return false;
    if (filterYear !== 'all' && doc.year !== filterYear) return false;
    if (filterClass !== 'all' && doc.class !== filterClass) return false;
    if (filterSubject !== 'all' && doc.subject !== filterSubject) return false;
    if (filterTimeline !== 'all' && doc.timeline !== filterTimeline) return false;
    if (searchQuery && !doc.title.toLowerCase().includes(searchQuery.toLowerCase().trim())) return false;
    return true;
  });

  const matchesAcademicFilters = (doc) => {
    if (filterInst !== 'all' && doc.institution !== filterInst) return false;
    if (filterYear !== 'all' && doc.year !== filterYear) return false;
    if (filterClass !== 'all' && doc.class !== filterClass) return false;
    if (filterSubject !== 'all' && doc.subject !== filterSubject) return false;
    if (filterTimeline !== 'all' && doc.timeline !== filterTimeline) return false;
    return true;
  };

  // Workspace Filtered Documents
  const workspaceFilteredDocs = documents.filter(doc => {
    if (trashNavActive) {
      if (!doc.isTrash) return false;
    } else {
      if (!matchesAcademicFilters(doc)) return false;
      if (activeFolderId !== null && doc.folderId !== activeFolderId) return false;
      if (!matchesVaultSectionFilter(selectedNav, doc.vaultSectionId)) return false;
      if (selectedNav === 'starred') {
        if (!doc.starred) return false;
      } else if (doc.isTrash) {
        return false;
      }
    }

    // Custom User Filters
    for (const cf of customFilters) {
      if (cf.category === 'class' && doc.class !== cf.value) return false;
      if (cf.category === 'section' && doc.section !== cf.value) return false;
      if (cf.category === 'type' && doc.type !== cf.value) return false;
      
      if (cf.category === 'teaching_staff') {
        if (doc.role !== 'teaching_staff' && !doc.owner.toLowerCase().includes('teacher') && !doc.owner.toLowerCase().includes('prof') && !doc.owner.toLowerCase().includes('instructor')) return false;
        if (cf.value !== 'all_teaching' && !doc.owner.toLowerCase().includes(cf.value.toLowerCase())) return false;
      }
      
      if (cf.category === 'non_teaching_staff') {
        if (doc.role !== 'non_teaching_staff' && !doc.owner.toLowerCase().includes('admin') && !doc.owner.toLowerCase().includes('registrar')) return false;
        if (cf.value !== 'all_non_teaching' && !doc.owner.toLowerCase().includes(cf.value.toLowerCase())) return false;
      }
      
      if (cf.category === 'circulars') {
        const isCirc = doc.title.toLowerCase().includes('circular') || doc.title.toLowerCase().includes('regulation') || doc.title.toLowerCase().includes('syllabus') || doc.folderId === 'folder-4';
        if (!isCirc) return false;
      }
      
      if (cf.category === 'report_cards') {
        const isRep = doc.title.toLowerCase().includes('report') || doc.title.toLowerCase().includes('rubric') || doc.title.toLowerCase().includes('nomenclature');
        if (!isRep) return false;
      }
      
      if (cf.category === 'question_papers') {
        const isQP = doc.title.toLowerCase().includes('exam') || doc.title.toLowerCase().includes('question') || doc.title.toLowerCase().includes('exercise') || doc.title.toLowerCase().includes('guide') || doc.folderId === 'folder-3' || doc.folderId === 'folder-5';
        if (!isQP) return false;
      }
    }

    // Search Query
    if (workspaceSearchQuery && !doc.title.toLowerCase().includes(workspaceSearchQuery.toLowerCase().trim())) {
      return false;
    }
    return true;
  });

  const activeVaultSectionId = getSelectedVaultSectionId(selectedNav);

  const workspaceFolders = folders.filter((folder) =>
    !folder.isTrash
    && matchesVaultSectionFilter(selectedNav, folder.vaultSectionId)
    && !folder.parentFolderId
  );

  const foldersForPaths = trashNavActive ? [...folders, ...activeFoldersForPaths] : folders;
  const trashedFolders = folders.filter((folder) => folder.isTrash);
  const trashedDocs = workspaceFilteredDocs;
  const trashIsEmpty = trashedFolders.length === 0 && trashedDocs.length === 0;

  const workspaceChildFolders = activeFolderId
    ? folders.filter(
        (folder) => !folder.isTrash
          && folder.parentFolderId === activeFolderId
          && matchesVaultSectionFilter(selectedNav, folder.vaultSectionId)
      )
    : [];

  const foldersForGrid = activeFolderId === null ? workspaceFolders : workspaceChildFolders;

  const handleDownloadDocument = (doc) => {
    const url = api.documents.downloadUrl(doc.id);
    if (!url) {
      showToast('Sign in to download files', 'info');
      return;
    }
    window.open(url, '_blank', 'noopener,noreferrer');
    showToast(`Downloading "${doc.title}"`, 'check-circle');
  };

  const handleWorkspaceFileUpload = async (e) => {
    if (!requireAuth()) {
      e.target.value = null;
      return;
    }
    if (!canWriteWorkspace(currentUser, viewAsUserType)) {
      e.target.value = null;
      showToast('You have read-only access in the workspace', 'info');
      return;
    }
    const file = e.target.files[0];
    if (!file) return;

    const ext = file.name.split('.').pop().toLowerCase();
    let type = 'pdf';
    if (['png', 'jpg', 'jpeg', 'gif', 'svg', 'webp'].includes(ext)) {
      type = 'image';
    } else if (['xlsx', 'xls', 'csv'].includes(ext)) {
      type = 'xlsx';
    } else if (['doc', 'docx', 'txt', 'rtf'].includes(ext)) {
      type = 'doc';
    } else if (['mp4', 'mov', 'mkv', 'avi'].includes(ext)) {
      type = 'video';
    } else if (['ts', 'js', 'py', 'ipynb', 'html', 'css', 'cpp', 'java'].includes(ext)) {
      type = 'code';
    } else if (['zip', 'rar', 'tar', 'gz'].includes(ext)) {
      type = 'zip';
    }

    const newDoc = {
      id: Date.now(),
      title: file.name,
      institution: workspaceInstitutionId,
      year: filterYear || "2026-2027",
      class: filterClass === 'all' ? 'class-10' : (filterClass || 'class-10'),
      subject: filterSubject || "general",
      timeline: filterTimeline || "term-1",
      type: type,
      size: file.size > 1024 * 1024 
        ? (file.size / (1024 * 1024)).toFixed(1) + ' MB'
        : (file.size / 1024).toFixed(0) + ' KB',
      date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
      activity: `You uploaded • ${new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`,
      owner: currentUser?.email ? currentUser.email.split('@')[0] : "me",
      section: "Section A",
      role: "students",
      folderId: activeFolderId,
      vaultSectionId: activeVaultSectionId || undefined,
      previewType: type === 'image' ? 'image-preview' : type === 'xlsx' ? 'sheet-preview' : type === 'code' ? 'code-preview' : 'pdf-text'
    };

    setUploadAccessRules({ roles: ['admin', 'teacher', 'student'], class_grades: [] });
    setPendingUpload({ file, newDoc });
    setShowNewDropdown(false);
    e.target.value = null;
  };

  const handleCreateVaultSection = async (e) => {
    if (e) e.preventDefault();
    if (!canWriteWorkspace(currentUser, viewAsUserType)) return;
    const name = newSectionNameInput.trim();
    if (!name || !currentUser?.email) return;
    const applySection = (section) => {
      setVaultSections((prev) => [...prev, section]);
      setNewSectionNameInput('');
      setShowNewSectionModal(false);
      setShowNewDropdown(false);
      setSelectedNav(`section:${section.id}`);
      setActiveFolderId(null);
      showToast(`Created section "${name}"`, 'check-circle');
    };
    try {
      const created = await api.vaultSections.create({
        institution_id: workspaceInstitutionId,
        name,
      });
      applySection(mapSectionFromApi(created));
    } catch (err) {
      if (!shouldFallbackFromApi(err)) {
        showToast(err.message || 'Could not create section', 'info');
        return;
      }
      applySection({ id: `section-${Date.now()}`, name });
    }
  };

  const openDeleteVaultSectionModal = (section) => {
    if (!canWriteWorkspace(currentUser, viewAsUserType)) return;
    setDeleteSectionPassword('');
    setDeleteSectionError('');
    setSectionToDelete(section);
  };

  const closeDeleteVaultSectionModal = () => {
    if (sectionDeleteBusy) return;
    setSectionToDelete(null);
    setDeleteSectionPassword('');
    setDeleteSectionError('');
  };

  const handleDeleteVaultSection = async (e) => {
    e.preventDefault();
    if (!sectionToDelete || !currentUser?.email) return;
    if (!canWriteWorkspace(currentUser, viewAsUserType)) return;
    if (!deleteSectionPassword.trim()) {
      setDeleteSectionError('Enter your password to confirm.');
      return;
    }
    setSectionDeleteBusy(true);
    setDeleteSectionError('');
    try {
      const sectionId = sectionToDelete.id;
      try {
        await api.vaultSections.delete({
          password: deleteSectionPassword,
          id: sectionId,
          institution_id: workspaceInstitutionId,
        });
      } catch (err) {
        if (shouldFallbackFromApi(err)) {
          try {
            await api.auth.login(currentUser.email, deleteSectionPassword);
          } catch (loginErr) {
            if (!shouldFallbackFromApi(loginErr)) {
              setDeleteSectionError(loginErr.message || 'Password is incorrect.');
              return;
            }
          }
        } else {
          setDeleteSectionError(err.message || 'Password is incorrect.');
          return;
        }
      }
      setVaultSections((prev) => prev.filter((s) => s.id !== sectionId));
      setDocuments((prev) => prev.filter((d) => d.vaultSectionId !== sectionId));
      setFolders((prev) => prev.filter((f) => f.vaultSectionId !== sectionId));
      if (selectedNav === `section:${sectionId}`) {
        setSelectedNav('home');
        setActiveFolderId(null);
      }
      showToast(`Deleted section "${sectionToDelete.name}"`, 'info');
      setSectionToDelete(null);
      setDeleteSectionPassword('');
      setDeleteSectionError('');
    } finally {
      setSectionDeleteBusy(false);
    }
  };

  const handleMoveDocumentToTrash = async (id, title, e) => {
    if (e) e.stopPropagation();
    if (!canWriteWorkspace(currentUser, viewAsUserType)) return;
    const removeFromView = () => {
      setDocuments((prev) => prev.filter((doc) => doc.id !== id));
      showToast(`Moved "${title}" to trash`, 'info');
    };
    if (!currentUser?.email) {
      setDocuments((prev) => prev.map((d) => (d.id === id ? { ...d, isTrash: true } : d)));
      showToast(`Moved "${title}" to trash`, 'info');
      return;
    }
    try {
      await api.documents.patch(id, { trash: true });
      removeFromView();
    } catch (err) {
      if (shouldFallbackFromApi(err)) {
        setDocuments((prev) => prev.map((d) => (d.id === id ? { ...d, isTrash: true } : d)));
        showToast(`Moved "${title}" to trash`, 'info');
      } else {
        showToast(err.message || 'Could not move to trash', 'info');
      }
    }
  };

  const handleRestoreDocumentFromTrash = async (id, title, e) => {
    if (e) e.stopPropagation();
    if (!canWriteWorkspace(currentUser, viewAsUserType)) return;
    const removeFromView = () => {
      setDocuments((prev) => prev.filter((doc) => doc.id !== id));
      showToast(`Restored "${title}"`, 'check-circle');
    };
    if (!currentUser?.email) {
      removeFromView();
      return;
    }
    try {
      await api.documents.patch(id, { restore: true });
      removeFromView();
    } catch (err) {
      if (shouldFallbackFromApi(err)) removeFromView();
      else showToast(err.message || 'Could not restore', 'info');
    }
  };

  const handleToggleStar = (docId) => {
    if (!canWriteWorkspace(currentUser, viewAsUserType)) return;
    setDocuments(documents.map(doc => {
      if (doc.id === docId) {
        const nextStarred = !doc.starred;
        showToast(nextStarred ? `Added "${doc.title}" to Starred` : `Removed "${doc.title}" from Starred`, "check-circle");
        return { ...doc, starred: nextStarred };
      }
      return doc;
    }));
  };

  const handleMakeCopy = (doc) => {
    if (!canWriteWorkspace(currentUser, viewAsUserType)) return;
    const today = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    const copyDoc = {
      ...doc,
      id: Date.now(),
      title: `Copy of ${doc.title}`,
      date: today,
      activity: `You created • ${today.split(',')[0]}`
    };
    setDocuments([copyDoc, ...documents]);
    showToast(`Created "Copy of ${doc.title}"`, "check-circle");
  };

  const handleAddCustomFilter = (e) => {
    if (e) e.preventDefault();
    const def = FILTER_DEFINITIONS[filterCategory];
    const opt = def.options.find(o => o.value === filterVal) || { label: filterVal };
    const newFilter = {
      id: `filter-${Date.now()}`,
      category: filterCategory,
      value: filterVal,
      label: `${def.label}: ${opt.label}`
    };
    setCustomFilters([...customFilters.filter(f => f.category !== filterCategory), newFilter]);
    setShowCreateFilterModal(false);
    showToast(`Applied filter "${newFilter.label}"`, "check-circle");
  };

  const handleRemoveCustomFilter = (id) => {
    setCustomFilters(customFilters.filter(f => f.id !== id));
  };

  const documentFiltersAreActive =
    filterInst !== 'all' ||
    filterClass !== 'all' ||
    filterSubject !== 'all' ||
    filterTimeline !== 'all' ||
    customFilters.length > 0 ||
    workspaceSearchQuery.trim() !== '' ||
    searchQuery.trim() !== '';

  const clearDocumentFilters = () => {
    setFilterInst('all');
    setFilterClass('all');
    setFilterSubject('all');
    setFilterTimeline('all');
    setCustomFilters([]);
    setWorkspaceSearchQuery('');
    setSearchQuery('');
    showToast('Filters cleared', 'info');
  };

  const handleDeleteFolder = async (folderId, folderName, e) => {
    if (e) e.stopPropagation();
    if (!canWriteWorkspace(currentUser, viewAsUserType)) return;
    const refreshAfterTrash = async () => {
      setFolders((prev) => prev.filter((f) => f.id !== folderId));
      showToast(`Moved "${folderName}" to trash`, 'info');
      setActiveMenuFolderId(null);
      if (!currentUser?.email) return;
      try {
        const d1Docs = await api.documents.list(workspaceInstitutionId, { trash: false });
        setDocuments(d1Docs.map(mapDocumentFromApi));
      } catch { /* keep optimistic UI */ }
    };
    if (!currentUser?.email || String(folderId).startsWith('folder-demo')) {
      await refreshAfterTrash();
      return;
    }
    try {
      await api.folders.patch(folderId, { trash: true });
      await refreshAfterTrash();
    } catch (err) {
      if (shouldFallbackFromApi(err)) await refreshAfterTrash();
      else showToast(err.message || 'Could not move folder to trash', 'info');
    }
  };

  const handleRestoreFolderFromTrash = async (folder, e) => {
    if (e) e.stopPropagation();
    if (!canWriteWorkspace(currentUser, viewAsUserType)) return;
    const removeFromTrash = () => {
      setFolders((prev) => prev.filter((f) => f.id !== folder.id));
      showToast(`Restored folder "${folder.name}"`, 'check-circle');
    };
    if (!currentUser?.email) {
      removeFromTrash();
      return;
    }
    try {
      await api.folders.patch(folder.id, { restore: true });
      removeFromTrash();
    } catch (err) {
      if (shouldFallbackFromApi(err)) removeFromTrash();
      else showToast(err.message || 'Could not restore folder', 'info');
    }
  };

  const handleRenameSubmit = async (e) => {
    e.preventDefault();
    if (!canWriteWorkspace(currentUser, viewAsUserType)) return;
    if (!renamingDoc || !renameInputVal.trim()) return;
    const nextTitle = renameInputVal.trim();
    const apply = () => {
      setDocuments((prev) => prev.map((d) => (
        d.id === renamingDoc.id ? { ...d, title: nextTitle } : d
      )));
      showToast(`Renamed to "${nextTitle}"`, 'check-circle');
      setRenamingDoc(null);
      setRenameInputVal('');
    };
    if (!currentUser?.email || typeof renamingDoc.id === 'number') {
      apply();
      return;
    }
    try {
      await api.documents.patch(renamingDoc.id, { title: nextTitle });
      apply();
    } catch (err) {
      if (shouldFallbackFromApi(err)) apply();
      else showToast(err.message || 'Could not rename file', 'info');
    }
  };

  const handleRenameFolderSubmit = async (e) => {
    e.preventDefault();
    if (!canWriteWorkspace(currentUser, viewAsUserType)) return;
    if (!renamingFolder || !renameFolderInputVal.trim()) return;
    const nextName = renameFolderInputVal.trim();
    const apply = () => {
      setFolders((prev) => prev.map((f) => (
        f.id === renamingFolder.id ? { ...f, name: nextName } : f
      )));
      showToast(`Renamed folder to "${nextName}"`, 'check-circle');
      setRenamingFolder(null);
      setRenameFolderInputVal('');
    };
    if (!currentUser?.email) {
      apply();
      return;
    }
    try {
      await api.folders.patch(renamingFolder.id, { name: nextName });
      apply();
    } catch (err) {
      if (shouldFallbackFromApi(err)) apply();
      else showToast(err.message || 'Could not rename folder', 'info');
    }
  };

  const closeOrganizeModal = () => {
    setMovingDoc(null);
    setMovingFolder(null);
    setOrganizeModalSection(null);
  };

  const openOrganizeForDoc = (doc) => {
    setMovingFolder(null);
    setMovingDoc(doc);
    setOrganizeModalSection(null);
  };

  const openOrganizeForFolder = (folder) => {
    setMovingDoc(null);
    setMovingFolder(folder);
    setOrganizeModalSection(null);
    setActiveMenuFolderId(null);
  };

  const vaultSectionIdFromOrganizeKey = (sectionKey) => (
    sectionKey === ORGANIZE_LIBRARY_SECTION ? undefined : sectionKey
  );

  const handleOrganizeDocument = async (folderId, sectionKey) => {
    if (!movingDoc || !canWriteWorkspace(currentUser, viewAsUserType)) return;
    const targetFolder = folderId ? folders.find((f) => f.id === folderId) : null;
    const vaultSectionId = targetFolder
      ? targetFolder.vaultSectionId
      : vaultSectionIdFromOrganizeKey(sectionKey);
    const destLabel = targetFolder ? targetFolder.name : 'section root';
    const apply = () => {
      setDocuments((prev) => prev.map((d) => (
        d.id === movingDoc.id ? { ...d, folderId: folderId || null, vaultSectionId } : d
      )));
      showToast(`Moved "${movingDoc.title}" to ${destLabel}`, 'check-circle');
      closeOrganizeModal();
    };
    if (!currentUser?.email || typeof movingDoc.id === 'number') {
      apply();
      return;
    }
    try {
      await api.documents.patch(movingDoc.id, {
        folder_id: folderId || null,
        vault_section_id: vaultSectionId || null,
      });
      apply();
    } catch (err) {
      if (shouldFallbackFromApi(err)) apply();
      else showToast(err.message || 'Could not move file', 'info');
    }
  };

  const handleOrganizeFolder = async (parentFolderId, sectionKey) => {
    if (!movingFolder || !canWriteWorkspace(currentUser, viewAsUserType)) return;
    if (parentFolderId === movingFolder.id) return;
    if (parentFolderId && isFolderDescendantOf(folders, movingFolder.id, parentFolderId)) {
      showToast('Cannot move a folder into its own subfolder', 'info');
      return;
    }
    const targetParent = parentFolderId ? folders.find((f) => f.id === parentFolderId) : null;
    const vaultSectionId = targetParent
      ? targetParent.vaultSectionId
      : vaultSectionIdFromOrganizeKey(sectionKey);
    const destLabel = targetParent ? targetParent.name : 'section root';
    const apply = () => {
      setFolders((prev) => prev.map((f) => (
        f.id === movingFolder.id
          ? { ...f, parentFolderId: parentFolderId || undefined, vaultSectionId }
          : f
      )));
      showToast(`Moved folder "${movingFolder.name}" to ${destLabel}`, 'check-circle');
      closeOrganizeModal();
    };
    if (!currentUser?.email) {
      apply();
      return;
    }
    try {
      await api.folders.patch(movingFolder.id, {
        parent_folder_id: parentFolderId || null,
        vault_section_id: vaultSectionId || null,
      });
      apply();
    } catch (err) {
      if (shouldFallbackFromApi(err)) apply();
      else showToast(err.message || 'Could not move folder', 'info');
    }
  };

  const organizeSectionChoices = [
    {
      key: ORGANIZE_LIBRARY_SECTION,
      name: 'Library',
      folderCount: folders.filter((f) => folderInOrganizeSection(f, ORGANIZE_LIBRARY_SECTION)).length,
    },
    ...vaultSections.map((s) => ({
      key: s.id,
      name: s.name,
      folderCount: folders.filter((f) => folderInOrganizeSection(f, s.id)).length,
    })),
  ];

  const organizeFoldersInSection = (sectionKey) => {
    let list = folders.filter((f) => folderInOrganizeSection(f, sectionKey));
    if (movingFolder) {
      list = list.filter(
        (f) => f.id !== movingFolder.id && !isFolderDescendantOf(folders, movingFolder.id, f.id)
      );
    }
    return list;
  };

  const organizeSectionLabel = (sectionKey) => (
    sectionKey === ORGANIZE_LIBRARY_SECTION
      ? 'Library'
      : vaultSections.find((s) => s.id === sectionKey)?.name || 'Section'
  );

  const isDocAtOrganizeLocation = (folderId, sectionKey) => {
    if (!movingDoc) return false;
    const docSectionKey = movingDoc.vaultSectionId || ORGANIZE_LIBRARY_SECTION;
    const atRoot = movingDoc.folderId == null && folderId == null;
    const atFolder = movingDoc.folderId === folderId && folderId != null;
    return docSectionKey === sectionKey && (atRoot || atFolder);
  };

  const isFolderAtOrganizeLocation = (parentFolderId, sectionKey) => {
    if (!movingFolder) return false;
    const folderSectionKey = movingFolder.vaultSectionId || ORGANIZE_LIBRARY_SECTION;
    const atRoot = !movingFolder.parentFolderId && !parentFolderId;
    const atParent = !!parentFolderId && movingFolder.parentFolderId === parentFolderId;
    return folderSectionKey === sectionKey && (atRoot || atParent);
  };

  const goAfterAuth = () => {
    const from = location.state?.from?.pathname;
    if (from && from !== '/login' && from !== '/signup' && from !== '/') {
      navigate(from, { replace: true });
    } else {
      navigate('/workspace', { replace: true });
    }
  };


  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setAuthError("");
    if (!emailInput || !passwordInput) {
      setAuthError("Please fill in email and password.");
      return;
    }
    if (isSignup && !nameInput.trim()) {
      setAuthError("Please enter your full name.");
      return;
    }

    setAuthSubmitting(true);
    try {
      // 1. Try Cloudflare D1 Auth API first
      try {
        if (isLogin) {
          const res = await api.auth.login(emailInput, passwordInput);
          setCurrentUser(sessionFromApiUser(res.user, emailInput));
        } else if (isSignup) {
          const res = await api.auth.signup({
            email: emailInput,
            password: passwordInput,
            full_name: nameInput,
            institution: institutionInput
          });
          setCurrentUser(sessionFromApiUser(res.user, emailInput, nameInput));
        }
        setEmailInput("");
        setPasswordInput("");
        setNameInput("");
        goAfterAuth();
        return;
      } catch (d1Err) {
        if (!shouldFallbackFromApi(d1Err)) {
          setAuthError(d1Err.message || "Sign-up failed. Please try again.");
          return;
        }
      }

      if (isSupabaseConfigured && supabase) {
        if (isLogin) {
          const { data, error } = await supabase.auth.signInWithPassword({
            email: emailInput,
            password: passwordInput
          });
          if (error) {
            setAuthError(error.message);
            return;
          }
          setCurrentUser(sessionFromApiUser(
            {
              email: data.user?.email,
              full_name: data.user?.user_metadata?.full_name,
              user_type: data.user?.user_metadata?.user_type,
            },
            emailInput
          ));
        } else if (isSignup) {
          const { data, error } = await supabase.auth.signUp({
            email: emailInput,
            password: passwordInput,
            options: {
              data: {
                full_name: nameInput,
                institution: institutionInput
              }
            }
          });
          if (error) {
            setAuthError(error.message);
            return;
          }
          setCurrentUser(sessionFromApiUser(
            { email: data.user?.email, full_name: nameInput },
            emailInput,
            nameInput
          ));
        }
      } else {
        // Local / demo when /api is not available
        setCurrentUser(sessionFromApiUser(
          null,
          emailInput,
          isSignup ? nameInput : ''
        ));
      }

      setEmailInput("");
      setPasswordInput("");
      setNameInput("");
      goAfterAuth();
    } catch (err) {
      setAuthError(err.message || "Something went wrong. Please try again.");
    } finally {
      setAuthSubmitting(false);
    }
  };

  const dismissAccountMenu = () => {
    setAccountMenuOpen(false);
    setViewAsMenuOpen(false);
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  };

  const onAccountMenuAction = (action) => (e) => {
    e.preventDefault();
    dismissAccountMenu();
    action();
  };


  const handleLogout = async (toastMessage = 'Logged out successfully') => {
    api.auth.logout();
    if (isSupabaseConfigured && supabase) {
      try {
        await supabase.auth.signOut();
      } catch (err) {
        console.warn("Logout error:", err);
      }
    }
    setCurrentUser(null);
    setViewAsUserType(null);
    showToast(toastMessage, 'info');
    navigate('/');
  };

  useInactivityLogout(currentUser?.email, handleLogout);

  const handleViewAsSelect = (typeKey) => {
    if (typeKey === 'admin') {
      setViewAsUserType(null);
    } else {
      setViewAsUserType(typeKey);
    }
    showToast(`Viewing as ${formatUserTypeLabel(typeKey)}`, 'info');
  };


  const getBreadcrumb = () => {
    const instName = filterInst === 'inst-1' ? 'St. Xavier High School' : filterInst === 'inst-2' ? 'Cambridge Global Academy' : 'All Institutions';
    const className = formatClassFilterLabel(filterClass);
    const classForCrumb = className === 'All classes' ? 'All Classes' : className;
    const subName = filterSubject === 'all' ? 'All Subjects' : filterSubject.charAt(0).toUpperCase() + filterSubject.slice(1);
    const termName = filterTimeline === 'term-1' ? 'Term 1' : filterTimeline === 'term-2' ? 'Term 2' : 'All Terms';
    return `${instName} / ${classForCrumb} / ${subName} / ${termName}`;
  };

  const getFolderContextPath = () => {
    const classLabel = formatClassFilterLabel(filterClass);
    const subLabel = filterSubject === 'all' ? 'General' : filterSubject.charAt(0).toUpperCase() + filterSubject.slice(1);
    const termLabel = filterTimeline === 'term-1' ? 'Term 1' : filterTimeline === 'term-2' ? 'Term 2' : 'All terms';
    return `${classLabel} · ${subLabel} · ${termLabel}`;
  };


  const renderAcademicFilterSelects = (className = '', categoryTriggerLabels = false) => (
    <AcademicFilterSelects
      className={className}
      categoryTriggerLabels={categoryTriggerLabels}
      filterInst={filterInst}
      setFilterInst={setFilterInst}
      filterYear={filterYear}
      setFilterYear={setFilterYear}
      filterClass={filterClass}
      setFilterClass={setFilterClass}
      filterSubject={filterSubject}
      setFilterSubject={setFilterSubject}
      filterTimeline={filterTimeline}
      setFilterTimeline={setFilterTimeline}
    />
  );

  const effectiveUserType = getEffectiveUserType(currentUser, viewAsUserType);
  const workspaceCanWrite = canWriteWorkspace(currentUser, viewAsUserType);
  const isViewAsPreview = Boolean(currentUser && isAdminUser(currentUser) && viewAsUserType);

  const folderTableColumnCount = activeFolderId === null ? 3 : 2;
  const filesTableColumnCount = 5;
  const folderTableDefaults = useMemo(
    () => (folderTableColumnCount === 3 ? ['32%', '50%', '18%'] : ['78%', '22%']),
    [folderTableColumnCount],
  );
  const filesTableDefaults = useMemo(
    () => (filesTableColumnCount === 5 ? ['28%', '18%', '22%', '14%', '18%'] : ['32%', '22%', '26%', '20%']),
    [filesTableColumnCount],
  );
  const folderTableColumns = useResizableColumns(folderTableColumnCount, folderTableDefaults);
  const filesTableColumns = useResizableColumns(filesTableColumnCount, filesTableDefaults);

  const documentOptionsMenu = (doc) => (
    <DocumentOptionsMenu
      doc={doc}
      activeMenuDocId={activeMenuDocId}
      setActiveMenuDocId={setActiveMenuDocId}
      setActiveMenuFolderId={setActiveMenuFolderId}
      handleDownloadDocument={handleDownloadDocument}
      workspaceCanWrite={workspaceCanWrite}
      setRenamingDoc={setRenamingDoc}
      setRenameInputVal={setRenameInputVal}
      setSharingDoc={setSharingDoc}
      openDocumentAccessRules={openDocumentAccessRules}
      openOrganizeForDoc={openOrganizeForDoc}
      showToast={showToast}
      handleMoveDocumentToTrash={handleMoveDocumentToTrash}
    />
  );

  const folderOptionsMenu = (folder) => (
    <FolderOptionsMenu
      folder={folder}
      activeMenuFolderId={activeMenuFolderId}
      setActiveMenuFolderId={setActiveMenuFolderId}
      setActiveMenuDocId={setActiveMenuDocId}
      showToast={showToast}
      workspaceCanWrite={workspaceCanWrite}
      setRenamingFolder={setRenamingFolder}
      setRenameFolderInputVal={setRenameFolderInputVal}
      setSharingFolder={setSharingFolder}
      openFolderAccessRules={openFolderAccessRules}
      openOrganizeForFolder={openOrganizeForFolder}
      documents={documents}
      handleDeleteFolder={handleDeleteFolder}
    />
  );

  return (
    <div
      className={`app-root ${isWorkspace ? 'gdrive-theme' : ''}${isViewAsPreview ? ' view-as-active' : ''}`}
      data-effective-user-type={currentUser ? effectiveUserType : undefined}
      data-workspace-can-write={currentUser ? String(workspaceCanWrite) : undefined}
    >
      {/* Background glow for all pages */}
      <div className="glow-bg">
        <div className="glow-sphere sphere-1"></div>
        <div className="glow-sphere sphere-2"></div>
        <div className="glow-sphere sphere-3"></div>
      </div>

      {/* Global Header Navigation */}
      <Header
        isWorkspace={isWorkspace}
        isHome={isHome}
        currentUser={currentUser}
        navigate={navigate}
        requireAuth={requireAuth}
        scrollToRoadmap={scrollToRoadmap}
        openWorkspace={openWorkspace}
        accountMenuOpen={accountMenuOpen}
        setAccountMenuOpen={setAccountMenuOpen}
        viewAsMenuOpen={viewAsMenuOpen}
        setViewAsMenuOpen={setViewAsMenuOpen}
        dismissAccountMenu={dismissAccountMenu}
        onAccountMenuAction={onAccountMenuAction}
        openAccount={openAccount}
        effectiveUserType={effectiveUserType}
        handleViewAsSelect={handleViewAsSelect}
        setShowLogoutConfirm={setShowLogoutConfirm}
        setEmailInput={setEmailInput}
        colorTheme={colorTheme}
        toggleColorTheme={toggleColorTheme}
      />

      {isViewAsPreview && (
        <div className="view-as-banner" role="status">
          <span>
            Previewing as <strong>{formatUserTypeLabel(effectiveUserType)}</strong> (admin view-as mode)
          </span>
          <button type="button" className="view-as-banner-exit" onClick={() => setViewAsUserType(null)}>
            Exit preview
          </button>
        </div>
      )}

      <main className="main-content">
        {isHome && (
          <HomeView
            searchQuery={searchQuery}
            setSearchQuery={setSearchQuery}
            requireAuth={requireAuth}
            openWorkspace={openWorkspace}
            scrollToRoadmap={scrollToRoadmap}
            getBreadcrumb={getBreadcrumb}
            filterInst={filterInst}
            setFilterInst={setFilterInst}
            filterYear={filterYear}
            setFilterYear={setFilterYear}
            filterClass={filterClass}
            setFilterClass={setFilterClass}
            filterSubject={filterSubject}
            setFilterSubject={setFilterSubject}
            filterTimeline={filterTimeline}
            setFilterTimeline={setFilterTimeline}
            clearDocumentFilters={clearDocumentFilters}
            documentFiltersAreActive={documentFiltersAreActive}
            fileInputRef={fileInputRef}
            documents={documents}
            setDocuments={setDocuments}
            showToast={showToast}
            filteredDocs={filteredDocs}
            formatDocMetaLine={formatDocMetaLine}
          />
        )}
        {isWorkspace && (
          <WorkspaceView
            workspaceSidebarOpen={workspaceSidebarOpen}
            setWorkspaceSidebarOpen={setWorkspaceSidebarOpen}
            workspaceCanWrite={workspaceCanWrite}
            newDropdownRef={newDropdownRef}
            showNewDropdown={showNewDropdown}
            setShowNewDropdown={setShowNewDropdown}
            setFolderCreateAccessRules={setFolderCreateAccessRules}
            setNewFolderName={setNewFolderName}
            setPendingFolderCreate={setPendingFolderCreate}
            activeVaultSectionId={activeVaultSectionId}
            activeFolderId={activeFolderId}
            setActiveFolderId={setActiveFolderId}
            setSuggestedFoldersOpen={setSuggestedFoldersOpen}
            suggestedFoldersOpen={suggestedFoldersOpen}
            workspaceFileInputRef={workspaceFileInputRef}
            handleWorkspaceFileUpload={handleWorkspaceFileUpload}
            setNewSectionNameInput={setNewSectionNameInput}
            setShowNewSectionModal={setShowNewSectionModal}
            trashNavActive={trashNavActive}
            selectedNav={selectedNav}
            setSelectedNav={setSelectedNav}
            navigate={navigate}
            vaultSections={vaultSections}
            openDeleteVaultSectionModal={openDeleteVaultSectionModal}
            workspaceSearchQuery={workspaceSearchQuery}
            setWorkspaceSearchQuery={setWorkspaceSearchQuery}
            currentUser={currentUser}
            renderAcademicFilterSelects={renderAcademicFilterSelects}
            clearDocumentFilters={clearDocumentFilters}
            documentFiltersAreActive={documentFiltersAreActive}
            setFilterCategory={setFilterCategory}
            setFilterVal={setFilterVal}
            setShowCreateFilterModal={setShowCreateFilterModal}
            customFilters={customFilters}
            handleRemoveCustomFilter={handleRemoveCustomFilter}
            getBreadcrumb={getBreadcrumb}
            folders={folders}
            trashIsEmpty={trashIsEmpty}
            trashedFolders={trashedFolders}
            trashedDocs={trashedDocs}
            foldersForPaths={foldersForPaths}
            handleRestoreFolderFromTrash={handleRestoreFolderFromTrash}
            setSelectedFileForPreview={setSelectedFileForPreview}
            getDocTypeIcon={getDocTypeIcon}
            handleRestoreDocumentFromTrash={handleRestoreDocumentFromTrash}
            workspaceChildFolders={workspaceChildFolders}
            folderTableColumnCount={folderTableColumnCount}
            folderTableColumns={folderTableColumns}
            foldersForGrid={foldersForGrid}
            folderOptionsMenu={folderOptionsMenu}
            suggestedFilesOpen={suggestedFilesOpen}
            setSuggestedFilesOpen={setSuggestedFilesOpen}
            workspaceFilteredDocs={workspaceFilteredDocs}
            filesTableColumnCount={filesTableColumnCount}
            filesTableColumns={filesTableColumns}
            documentOptionsMenu={documentOptionsMenu}
            showToast={showToast}
          />
        )}
        {isAdminUsers && currentUser && isAdminUser(currentUser) && (
          <AdminUsersView
            navigate={navigate}
            adminUserNotice={adminUserNotice}
            adminUsersError={adminUsersError}
            handleCreateRosterUser={handleCreateRosterUser}
            newUserName={newUserName}
            setNewUserName={setNewUserName}
            newUserEmail={newUserEmail}
            setNewUserEmail={setNewUserEmail}
            newUserType={newUserType}
            setNewUserType={setNewUserType}
            newUserInstitution={newUserInstitution}
            setNewUserInstitution={setNewUserInstitution}
            newUserClass={newUserClass}
            setNewUserClass={setNewUserClass}
            newUserDivision={newUserDivision}
            setNewUserDivision={setNewUserDivision}
            adminUserBusy={adminUserBusy}
            adminUsersLoading={adminUsersLoading}
            adminUsers={adminUsers}
            openEditRosterUser={openEditRosterUser}
            editingRosterUser={editingRosterUser}
            setEditingRosterUser={setEditingRosterUser}
            handleUpdateRosterUser={handleUpdateRosterUser}
            editUserName={editUserName}
            setEditUserName={setEditUserName}
            editUserEmail={editUserEmail}
            setEditUserEmail={setEditUserEmail}
            editUserType={editUserType}
            setEditUserType={setEditUserType}
            editUserInstitution={editUserInstitution}
            setEditUserInstitution={setEditUserInstitution}
            editUserClass={editUserClass}
            setEditUserClass={setEditUserClass}
            editUserDivision={editUserDivision}
            setEditUserDivision={setEditUserDivision}
          />
        )}
        {isAccount && currentUser && (
          <AccountView
            currentUser={currentUser}
            effectiveUserType={effectiveUserType}
            navigate={navigate}
            accountNotice={accountNotice}
            accountError={accountError}
            showDeleteAccountConfirm={showDeleteAccountConfirm}
            showChangePasswordModal={showChangePasswordModal}
            avatarInputRef={avatarInputRef}
            handleAvatarPick={handleAvatarPick}
            accountBusy={accountBusy}
            isEditingAccountName={isEditingAccountName}
            setIsEditingAccountName={setIsEditingAccountName}
            accountNameInput={accountNameInput}
            setAccountNameInput={setAccountNameInput}
            setAccountError={setAccountError}
            handleSaveName={handleSaveName}
            openChangePasswordModal={openChangePasswordModal}
            setDeleteAccountPassword={setDeleteAccountPassword}
            setShowDeleteAccountConfirm={setShowDeleteAccountConfirm}
          />
        )}
        {(isLogin || isSignup) && (
          <AuthView
            isLogin={isLogin}
            isSignup={isSignup}
            handleAuthSubmit={handleAuthSubmit}
            authError={authError}
            nameInput={nameInput}
            setNameInput={setNameInput}
            institutionInput={institutionInput}
            setInstitutionInput={setInstitutionInput}
            emailInput={emailInput}
            setEmailInput={setEmailInput}
            passwordInput={passwordInput}
            setPasswordInput={setPasswordInput}
            authSubmitting={authSubmitting}
            navigate={navigate}
          />
        )}
      </main>

      <AccountModals
        showChangePasswordModal={showChangePasswordModal}
        setShowChangePasswordModal={setShowChangePasswordModal}
        handleChangePassword={handleChangePassword}
        pwdModalError={pwdModalError}
        pwdCurrent={pwdCurrent}
        setPwdCurrent={setPwdCurrent}
        pwdNew={pwdNew}
        setPwdNew={setPwdNew}
        pwdConfirm={pwdConfirm}
        setPwdConfirm={setPwdConfirm}
        accountBusy={accountBusy}
        showDeleteAccountConfirm={showDeleteAccountConfirm}
        setShowDeleteAccountConfirm={setShowDeleteAccountConfirm}
        accountError={accountError}
        handleDeleteAccount={handleDeleteAccount}
        deleteAccountPassword={deleteAccountPassword}
        setDeleteAccountPassword={setDeleteAccountPassword}
        showLogoutConfirm={showLogoutConfirm}
        setShowLogoutConfirm={setShowLogoutConfirm}
        handleLogout={handleLogout}
      />

      <WorkspaceModals
        selectedFileForPreview={selectedFileForPreview}
        setSelectedFileForPreview={setSelectedFileForPreview}
        getDocTypeIcon={getDocTypeIcon}
        renderCardThumbnail={renderCardThumbnail}
        handleDownloadDocument={handleDownloadDocument}
        movingDoc={movingDoc}
        movingFolder={movingFolder}
        closeOrganizeModal={closeOrganizeModal}
        organizeModalSection={organizeModalSection}
        setOrganizeModalSection={setOrganizeModalSection}
        organizeSectionChoices={organizeSectionChoices}
        organizeSectionLabel={organizeSectionLabel}
        isDocAtOrganizeLocation={isDocAtOrganizeLocation}
        isFolderAtOrganizeLocation={isFolderAtOrganizeLocation}
        handleOrganizeDocument={handleOrganizeDocument}
        handleOrganizeFolder={handleOrganizeFolder}
        organizeFoldersInSection={organizeFoldersInSection}
        sharingDoc={sharingDoc}
        setSharingDoc={setSharingDoc}
        showToast={showToast}
        pendingUpload={pendingUpload}
        setPendingUpload={setPendingUpload}
        uploadAccessRules={uploadAccessRules}
        setUploadAccessRules={setUploadAccessRules}
        aclBusy={aclBusy}
        completePendingUpload={completePendingUpload}
        aclManageDoc={aclManageDoc}
        setAclManageDoc={setAclManageDoc}
        aclManageRules={aclManageRules}
        setAclManageRules={setAclManageRules}
        saveDocumentAccessRules={saveDocumentAccessRules}
        pendingFolderCreate={pendingFolderCreate}
        setPendingFolderCreate={setPendingFolderCreate}
        newFolderName={newFolderName}
        setNewFolderName={setNewFolderName}
        folderCreateAccessRules={folderCreateAccessRules}
        setFolderCreateAccessRules={setFolderCreateAccessRules}
        completePendingFolderCreate={completePendingFolderCreate}
        aclManageFolder={aclManageFolder}
        setAclManageFolder={setAclManageFolder}
        aclManageFolderRules={aclManageFolderRules}
        setAclManageFolderRules={setAclManageFolderRules}
        saveFolderAccessRules={saveFolderAccessRules}
        renamingDoc={renamingDoc}
        setRenamingDoc={setRenamingDoc}
        handleRenameSubmit={handleRenameSubmit}
        renameInputVal={renameInputVal}
        setRenameInputVal={setRenameInputVal}
        renamingFolder={renamingFolder}
        setRenamingFolder={setRenamingFolder}
        handleRenameFolderSubmit={handleRenameFolderSubmit}
        renameFolderInputVal={renameFolderInputVal}
        setRenameFolderInputVal={setRenameFolderInputVal}
        sharingFolder={sharingFolder}
        setSharingFolder={setSharingFolder}
        sectionToDelete={sectionToDelete}
        closeDeleteVaultSectionModal={closeDeleteVaultSectionModal}
        sectionDeleteBusy={sectionDeleteBusy}
        deleteSectionError={deleteSectionError}
        handleDeleteVaultSection={handleDeleteVaultSection}
        deleteSectionPassword={deleteSectionPassword}
        setDeleteSectionPassword={setDeleteSectionPassword}
        showNewSectionModal={showNewSectionModal}
        setShowNewSectionModal={setShowNewSectionModal}
        handleCreateVaultSection={handleCreateVaultSection}
        newSectionNameInput={newSectionNameInput}
        setNewSectionNameInput={setNewSectionNameInput}
        showCreateFilterModal={showCreateFilterModal}
        setShowCreateFilterModal={setShowCreateFilterModal}
        handleAddCustomFilter={handleAddCustomFilter}
        filterCategory={filterCategory}
        setFilterCategory={setFilterCategory}
        filterVal={filterVal}
        setFilterVal={setFilterVal}
      />

      {/* Global Footer (only for non-workspace view) */}
      {!isWorkspace && (
        <footer className="main-footer">
          <div className="container">
            <p>&copy; 2026 EduVault. All rights reserved.</p>
          </div>
        </footer>
      )}

    </div>
  );
}

export default App;
