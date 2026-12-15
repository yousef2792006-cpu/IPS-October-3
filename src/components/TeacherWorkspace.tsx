import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  Users,
  BarChart3,
  Search,
  LogOut,
  CheckCircle2,
  AlertCircle,
  Award,
  TrendingUp,
  Table2,
  Plus,
  Pencil,
  Trash2,
  X,
  Check,
  RotateCcw,
  CloudCheck,
  Sparkles,
  UserPlus,
  Undo2,
  ChevronDown,
  SlidersHorizontal,
  Columns3,
  BookOpen,
  KeyRound,
  Download,
} from 'lucide-react';
import {
  StudentRecord,
  DEFAULT_SUBJECTS,
  MAIN_SUBJECT_ID,
  COORDINATOR_CODE,
  COORDINATOR_NAME,
  COORDINATOR_ROLE,
  parseScore,
  isAbsent,
  isPending,
  formatGradeDisplay,
  getStudentSubjectScores,
  getDynamicStudentStats,
  normalizeSubjectConfig,
} from '../data/students';
import { PersistentStudentsStore } from '../firebase';
import { exportSubjectGradebookCsv } from '../infrastructure/portalInfrastructure';

interface TeacherWorkspaceProps {
  teacherName: string;
  subjectId?: string;
  isCoordinator?: boolean;
  store: PersistentStudentsStore;
  onLogout: () => void;
}

type ActiveTab = 'table' | 'dashboard';
type ClassFilter = 'ALL' | '8A' | '8B';
type StatusFilter =
  | 'ALL'
  | 'ALL_FULL_MARKS'
  | 'ANY_FULL_MARK'
  | 'EXCELLENT_18_19'
  | 'GOOD_UNDER_18'
  | 'COMPLETE_NO_ABSENCE'
  | 'ABSENT_ANY'
  | 'ABSENT_ALL'
  | 'PENDING_DOTS'
  | 'UNRECORDED_EMPTY'
  | 'EVAL2_GRADED'
  | 'EVAL3_GRADED'
  | 'EVAL4_GRADED'
  | 'CUSTOM_ADDED';

interface FilterOptionMeta {
  id: StatusFilter;
  emoji: string;
  label: string;
  sublabel: string;
  badgeColor: string;
}

const FILTER_OPTIONS: FilterOptionMeta[] = [
  {
    id: 'ALL',
    emoji: '🌐',
    label: 'All Student Cases',
    sublabel: 'Show complete class roster',
    badgeColor: 'bg-[#3878f2]/12 text-[#19397c]',
  },
  {
    id: 'ALL_FULL_MARKS',
    emoji: '🏆',
    label: 'Full Marks in All Evals (20/20)',
    sublabel: 'Perfect 20 in every graded evaluation',
    badgeColor: 'bg-[#43be80]/18 text-[#1b7a49]',
  },
  {
    id: 'ANY_FULL_MARK',
    emoji: '🌟',
    label: 'Has Any Full Mark (20/20)',
    sublabel: 'Scored 20 in at least one evaluation',
    badgeColor: 'bg-[#43be80]/15 text-[#1b7a49]',
  },
  {
    id: 'EXCELLENT_18_19',
    emoji: '💎',
    label: 'Excellent: Avg 18 – 19.9',
    sublabel: 'High academic performance',
    badgeColor: 'bg-[#3878f2]/15 text-[#2753ac]',
  },
  {
    id: 'GOOD_UNDER_18',
    emoji: '📈',
    label: 'Good / Mid: Avg < 18',
    sublabel: 'Average score below 18',
    badgeColor: 'bg-[#ffcb39]/25 text-[#8a5d00]',
  },
  {
    id: 'COMPLETE_NO_ABSENCE',
    emoji: '✅',
    label: 'Complete & Zero Absence',
    sublabel: 'All evaluations graded with full attendance',
    badgeColor: 'bg-[#43be80]/15 text-[#1b7a49]',
  },
  {
    id: 'ABSENT_ANY',
    emoji: '🚨',
    label: 'Has Absence (Abs) in Any Eval',
    sublabel: '1 or more absent marks recorded',
    badgeColor: 'bg-[#fe7d41]/18 text-[#c2410c]',
  },
  {
    id: 'ABSENT_ALL',
    emoji: '🚫',
    label: 'Absent in All Graded Evals',
    sublabel: 'No numeric scores due to absence',
    badgeColor: 'bg-rose-100 text-rose-700',
  },
  {
    id: 'PENDING_DOTS',
    emoji: '⏳',
    label: "Pending Entry ('..')",
    sublabel: 'Awaiting grade completion',
    badgeColor: 'bg-[#ffcb39]/25 text-[#8a5d00]',
  },
  {
    id: 'UNRECORDED_EMPTY',
    emoji: '📋',
    label: 'Unrecorded / All Empty',
    sublabel: 'No grades or absences entered yet',
    badgeColor: 'bg-slate-200 text-slate-700',
  },
  {
    id: 'EVAL2_GRADED',
    emoji: '📘',
    label: 'Graded in 1st Evaluation',
    sublabel: 'Has numeric score in 1st evaluation',
    badgeColor: 'bg-[#3878f2]/12 text-[#19397c]',
  },
  {
    id: 'EVAL3_GRADED',
    emoji: '📗',
    label: 'Graded in 2nd Evaluation',
    sublabel: 'Has numeric score in 2nd evaluation',
    badgeColor: 'bg-[#43be80]/15 text-[#1b7a49]',
  },
  {
    id: 'EVAL4_GRADED',
    emoji: '📙',
    label: 'Graded in 3rd Evaluation',
    sublabel: 'Has numeric score in 3rd evaluation',
    badgeColor: 'bg-[#fe7d41]/15 text-[#c2410c]',
  },
  {
    id: 'CUSTOM_ADDED',
    emoji: '🆕',
    label: 'Newly Added by Teacher',
    sublabel: 'Custom students added via portal',
    badgeColor: 'bg-purple-100 text-purple-700',
  },
];

const BAR_PALETTE = [
  {
    emoji: '📘',
    gradient: 'from-[#19397c] via-[#2b62d9] to-[#3878f2]',
    colGradient: 'bg-gradient-to-t from-[#19397c] to-[#3878f2]',
    badgeColor: 'text-[#19397c] bg-[#3878f2]/12',
    dotColor: 'bg-[#3878f2]',
    textAccent: 'text-[#93c5fd]',
    thClass:
      'bg-gradient-to-b from-[#4786ff] to-[#3878f2] text-white border-x border-white/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.28)]',
    deleteBtnClass: 'text-white/75 hover:text-[#ffcb39]',
  },
  {
    emoji: '📒',
    gradient: 'from-[#f59e0b] via-[#fbbf24] to-[#ffcb39]',
    colGradient: 'bg-gradient-to-t from-[#f59e0b] to-[#ffcb39]',
    badgeColor: 'text-[#8a5d00] bg-[#ffcb39]/25',
    dotColor: 'bg-[#ffcb39]',
    textAccent: 'text-[#ffcb39]',
    thClass:
      'bg-gradient-to-b from-[#ffd859] to-[#ffcb39] text-[#19397c] border-x border-white/30 shadow-[inset_0_1px_0_rgba(255,255,255,0.55)]',
    deleteBtnClass: 'text-[#19397c]/65 hover:text-rose-600',
  },
  {
    emoji: '📗',
    gradient: 'from-[#1e7d4d] via-[#34a86c] to-[#43be80]',
    colGradient: 'bg-gradient-to-t from-[#1e7d4d] to-[#43be80]',
    badgeColor: 'text-[#1b7a49] bg-[#43be80]/15',
    dotColor: 'bg-[#43be80]',
    textAccent: 'text-[#43be80]',
    thClass:
      'bg-gradient-to-b from-[#4fd18f] to-[#38b274] text-white border-x border-white/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.28)]',
    deleteBtnClass: 'text-white/75 hover:text-[#ffcb39]',
  },
  {
    emoji: '🟪',
    gradient: 'from-[#5b21b6] via-[#7c3aed] to-[#a78bfa]',
    colGradient: 'bg-gradient-to-t from-[#5b21b6] to-[#8b5cf6]',
    badgeColor: 'text-purple-800 bg-purple-100',
    dotColor: 'bg-purple-500',
    textAccent: 'text-purple-300',
    thClass:
      'bg-gradient-to-b from-[#9b6bff] to-[#7c3aed] text-white border-x border-white/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.28)]',
    deleteBtnClass: 'text-white/75 hover:text-[#ffcb39]',
  },
  {
    emoji: '📙',
    gradient: 'from-[#ea580c] via-[#fe7d41] to-[#ff9d3b]',
    colGradient: 'bg-gradient-to-t from-[#ea580c] to-[#fe7d41]',
    badgeColor: 'text-[#c2410c] bg-[#fe7d41]/18',
    dotColor: 'bg-[#fe7d41]',
    textAccent: 'text-[#fe7d41]',
    thClass:
      'bg-gradient-to-b from-[#ff8e57] to-[#f46b2a] text-white border-x border-white/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.28)]',
    deleteBtnClass: 'text-white/75 hover:text-[#ffcb39]',
  },
  {
    emoji: '🟦',
    gradient: 'from-[#0f766e] via-[#14b8a6] to-[#2dd4bf]',
    colGradient: 'bg-gradient-to-t from-[#0f766e] to-[#14b8a6]',
    badgeColor: 'text-teal-800 bg-teal-100',
    dotColor: 'bg-teal-500',
    textAccent: 'text-teal-300',
    thClass:
      'bg-gradient-to-b from-[#22cbb8] to-[#0d9488] text-white border-x border-white/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.28)]',
    deleteBtnClass: 'text-white/75 hover:text-[#ffcb39]',
  },
  {
    emoji: '🟥',
    gradient: 'from-[#be123c] via-[#e11d48] to-[#fb7185]',
    colGradient: 'bg-gradient-to-t from-[#be123c] to-[#f43f5e]',
    badgeColor: 'text-rose-800 bg-rose-100',
    dotColor: 'bg-rose-500',
    textAccent: 'text-rose-300',
    thClass:
      'bg-gradient-to-b from-[#f458a2] to-[#db2777] text-white border-x border-white/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.28)]',
    deleteBtnClass: 'text-white/75 hover:text-[#ffcb39]',
  },
  {
    emoji: '💎',
    gradient: 'from-[#0369a1] via-[#0284c7] to-[#38bdf8]',
    colGradient: 'bg-gradient-to-t from-[#0369a1] to-[#0ea5e9]',
    badgeColor: 'text-sky-800 bg-sky-100',
    dotColor: 'bg-sky-500',
    textAccent: 'text-sky-300',
    thClass:
      'bg-gradient-to-b from-[#29b6f6] to-[#0284c7] text-white border-x border-white/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.28)]',
    deleteBtnClass: 'text-white/75 hover:text-[#ffcb39]',
  },
];

interface StudentFormState {
  name: string;
  code: string;
  classGroup: '8A' | '8B';
  dynamicScores: Record<string, string>;
  monthExam1: string;
  eval1: string;
  eval5: string;
  monthExam2: string;
}

const EMPTY_FORM: StudentFormState = {
  name: '',
  code: '',
  classGroup: '8A',
  dynamicScores: {},
  monthExam1: '',
  eval1: '',
  eval5: '',
  monthExam2: '',
};

export function TeacherWorkspace({
  teacherName,
  subjectId = MAIN_SUBJECT_ID,
  isCoordinator = false,
  store,
  onLogout,
}: TeacherWorkspaceProps) {
  const {
    students,
    subjects: rawSubjects,
    subjectGrades,
    syncStatus,
    syncError,
    clearSyncError,
    addStudent,
    updateStudent,
    deleteStudent,
    resetToDefaultCsv,
    addEvaluationColumn,
    updateEvaluationColumnLabel,
    updateEvaluationColumnMaxScore,
    deleteEvaluationColumn,
    setSingleEvaluationScore,
    clearSubjectGrades,
  } = store;

  const subjects = useMemo(() => {
    const base = rawSubjects.length > 0 ? rawSubjects : DEFAULT_SUBJECTS;
    return base
      .filter((s) => s.id !== 'subj_main_n27' && s.teacherCode.toUpperCase() !== 'N27')
      .map(normalizeSubjectConfig);
  }, [rawSubjects]);

  // Only Academic Coordinator Ms. Rania Mamdouh (Code: R99) is authorized to view all teacher codes & switch workspaces
  const isMasterAdmin = Boolean(isCoordinator);

  const [currentSubjectId, setCurrentSubjectId] = useState<string>(subjectId);
  useEffect(() => {
    setCurrentSubjectId(subjectId);
    setIsManageTeachersOpen(Boolean(isCoordinator));
  }, [subjectId, isCoordinator]);

  const effectiveSubjectId = isMasterAdmin ? currentSubjectId : subjectId;

  const activeSubject = useMemo(() => {
    const fallbackNormalized = DEFAULT_SUBJECTS.map(normalizeSubjectConfig);
    const list = subjects.length > 0 ? subjects : fallbackNormalized;
    return (
      list.find((s) => s.id === effectiveSubjectId) ||
      fallbackNormalized.find((s) => s.id === effectiveSubjectId) ||
      list[0] ||
      fallbackNormalized[0]
    );
  }, [subjects, effectiveSubjectId]);

  const officialTeacherName = isCoordinator
    ? COORDINATOR_NAME
    : activeSubject.teacherName || teacherName.trim() || 'Teacher';
  const teacherAvatarInitial =
    officialTeacherName
      .replace(/^(mr\.?|ms\.?|mrs\.?|dr\.?)\s+/i, '')
      .trim()
      .charAt(0)
      .toUpperCase() || 'T';

  const isMainSubject = false;

  const [activeTab, setActiveTab] = useState<ActiveTab>('table');

  // Shared Table & Dashboard Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [classFilter, setClassFilter] = useState<ClassFilter>('ALL');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [isFilterMenuOpen, setIsFilterMenuOpen] = useState(false);
  const [showAllCsvColumns, setShowAllCsvColumns] = useState(false);

  // Add / Edit Student Modal / Drawer State
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingStudentId, setEditingStudentId] = useState<string | null>(null);
  const [formState, setFormState] = useState<StudentFormState>(EMPTY_FORM);
  const [showExtraFormCols, setShowExtraFormCols] = useState(false);
  const [formError, setFormError] = useState('');

  // "+ Add Evaluate" Column Modal State
  const [isAddEvalOpen, setIsAddEvalOpen] = useState(false);
  const [newEvalTitle, setNewEvalTitle] = useState('');
  const [newEvalMaxScore, setNewEvalMaxScore] = useState('20');
  const [evalError, setEvalError] = useState('');
  const [confirmDeleteColId, setConfirmDeleteColId] = useState<string | null>(null);
  const [editingColLabel, setEditingColLabel] = useState<{
    colId: string;
    value: string;
  } | null>(null);
  const [editingColMax, setEditingColMax] = useState<{
    colId: string;
    value: string;
  } | null>(null);

  // "Manage Teachers / Subject Codes" Modal State (Coordinator Only)
  const [isManageTeachersOpen, setIsManageTeachersOpen] = useState<boolean>(
    Boolean(isCoordinator)
  );

  const [feedbackBanner, setFeedbackBanner] = useState<{
    message: string;
    deletedStudent?: StudentRecord;
  } | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmResetCsv, setConfirmResetCsv] = useState(false);
  const [confirmClearGrades, setConfirmClearGrades] = useState(false);
  const [inlineEditCell, setInlineEditCell] = useState<{
    studentId: string;
    columnId: string;
    value: string;
  } | null>(null);

  // Dashboard Interactive State
  const [chartClassTab, setChartClassTab] = useState<'ALL' | '8A' | '8B'>('8B');
  const [chartMetric, setChartMetric] = useState<string>('GROUPED');
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>('std_27');
  const [selectedBracket, setSelectedBracket] = useState<string | null>(null);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const evalTitleInputRef = useRef<HTMLInputElement>(null);
  const filterMenuRef = useRef<HTMLDivElement>(null);
  const isNavigatingCellRef = useRef<boolean>(false);

  useEffect(() => {
    if (isFormOpen) {
      setTimeout(() => nameInputRef.current?.focus(), 60);
    }
  }, [isFormOpen]);

  useEffect(() => {
    if (isAddEvalOpen) {
      setTimeout(() => evalTitleInputRef.current?.focus(), 60);
    }
  }, [isAddEvalOpen]);

  // Close custom filter popover when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        filterMenuRef.current &&
        !filterMenuRef.current.contains(event.target as Node)
      ) {
        setIsFilterMenuOpen(false);
      }
    };
    if (isFilterMenuOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isFilterMenuOpen]);

  const getScoresForStudent = (st: StudentRecord): Record<string, string> => {
    return getStudentSubjectScores(st, activeSubject, subjectGrades);
  };

  const getStatsForStudent = (st: StudentRecord) => {
    const scoresMap = getScoresForStudent(st);
    return getDynamicStudentStats(st, activeSubject, scoresMap);
  };

  // Helper to evaluate whether a student matches a specific StatusFilter case
  const matchesStatusCase = (st: StudentRecord, filter: StatusFilter): boolean => {
    if (filter === 'ALL') return true;
    const stats = getStatsForStudent(st);
    const col0 = stats.columnDetails[0]?.score ?? null;
    const col1 = stats.columnDetails[1]?.score ?? null;
    const col2 = stats.columnDetails[2]?.score ?? null;

    switch (filter) {
      case 'ALL_FULL_MARKS':
        return stats.isAllFullMarks;
      case 'ANY_FULL_MARK':
        return stats.hasAnyFullMark;
      case 'EXCELLENT_18_19':
        return stats.validCount > 0 && stats.average >= 18 && stats.average < 20;
      case 'GOOD_UNDER_18':
        return stats.validCount > 0 && stats.average < 18;
      case 'COMPLETE_NO_ABSENCE': {
        const expectedCount = Math.max(1, activeSubject.columns.length);
        return (
          stats.validCount >= expectedCount &&
          stats.absentCount === 0 &&
          stats.pendingCount === 0
        );
      }
      case 'ABSENT_ANY':
        return stats.absentCount > 0;
      case 'ABSENT_ALL':
        return stats.absentCount > 0 && stats.validCount === 0;
      case 'PENDING_DOTS':
        return stats.pendingCount > 0;
      case 'UNRECORDED_EMPTY':
        return (
          stats.validCount === 0 &&
          stats.absentCount === 0 &&
          stats.pendingCount === 0
        );
      case 'EVAL2_GRADED':
        return col0 !== null;
      case 'EVAL3_GRADED':
        return col1 !== null;
      case 'EVAL4_GRADED':
        return col2 !== null;
      case 'CUSTOM_ADDED':
        return Boolean(st.isCustom);
      default:
        return true;
    }
  };

  // Class-filtered students (before status & search) for accurate case counts
  const classScopedStudents = useMemo(() => {
    if (classFilter === 'ALL') return students;
    return students.filter((s) => s.classGroup === classFilter);
  }, [students, classFilter]);

  // Live counts for each filtration case
  const caseCounts = useMemo(() => {
    const counts: Record<StatusFilter, number> = {
      ALL: classScopedStudents.length,
      ALL_FULL_MARKS: 0,
      ANY_FULL_MARK: 0,
      EXCELLENT_18_19: 0,
      GOOD_UNDER_18: 0,
      COMPLETE_NO_ABSENCE: 0,
      ABSENT_ANY: 0,
      ABSENT_ALL: 0,
      PENDING_DOTS: 0,
      UNRECORDED_EMPTY: 0,
      EVAL2_GRADED: 0,
      EVAL3_GRADED: 0,
      EVAL4_GRADED: 0,
      CUSTOM_ADDED: 0,
    };

    for (const st of classScopedStudents) {
      (Object.keys(counts) as StatusFilter[]).forEach((key) => {
        if (key !== 'ALL' && matchesStatusCase(st, key)) {
          counts[key] += 1;
        }
      });
    }
    return counts;
  }, [classScopedStudents, activeSubject, subjectGrades]);

  // Filtered students for both Table and Dashboard
  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return students.filter((st) => {
      if (classFilter !== 'ALL' && st.classGroup !== classFilter) return false;
      if (q) {
        const matchName = st.name.toLowerCase().includes(q);
        const matchCode = st.code.toLowerCase().includes(q);
        const matchSerial = String(st.serialNumber) === q;
        if (!matchName && !matchCode && !matchSerial) return false;
      }
      return matchesStatusCase(st, statusFilter);
    });
  }, [students, searchQuery, classFilter, statusFilter, activeSubject, subjectGrades]);

  // Class counts
  const count8A = useMemo(
    () => students.filter((s) => s.classGroup === '8A').length,
    [students]
  );
  const count8B = useMemo(
    () => students.filter((s) => s.classGroup === '8B').length,
    [students]
  );

  // ==================== DASHBOARD REAL-TIME METRICS (DYNAMIC ACROSS ALL COLUMNS) ====================
  const dashboardScopeStudents = useMemo(() => {
    return filteredStudents;
  }, [filteredStudents]);

  const kpiMetrics = useMemo(() => {
    let totalAbsentInstances = 0;
    let studentsWithAllFullMarks = 0;
    let studentsWithAnyFullMark = 0;

    const columnSummaries = activeSubject.columns.map((col, idx) => {
      let sum = 0;
      let count = 0;
      let full = 0;
      let absent = 0;
      const colMax =
        Number.isFinite(Number(col.maxScore)) && Number(col.maxScore) > 0
          ? Number(col.maxScore)
          : 20;

      for (const st of dashboardScopeStudents) {
        const scoresMap = getScoresForStudent(st);
        const raw = scoresMap[col.id] ?? '';
        const num = parseScore(raw);
        if (num !== null) {
          sum += num;
          count++;
          if (num >= colMax) full++;
        }
        if (isAbsent(raw)) {
          absent++;
        }
      }

      const avg = count > 0 ? +(sum / count).toFixed(2) : 0;
      const palette = BAR_PALETTE[idx % BAR_PALETTE.length];

      return {
        col,
        maxScore: colMax,
        avg,
        graded: count,
        full,
        absent,
        palette,
      };
    });

    for (const st of dashboardScopeStudents) {
      const stats = getStatsForStudent(st);
      totalAbsentInstances += stats.absentCount;
      if (stats.hasAnyFullMark) studentsWithAnyFullMark++;
      if (stats.isAllFullMarks) studentsWithAllFullMarks++;
    }

    const firstColSummary = columnSummaries[0] || {
      col: { label: 'Evaluation 1', maxScore: 20 },
      maxScore: 20,
      avg: 0,
      full: 0,
    };
    const lastColSummary =
      columnSummaries[columnSummaries.length - 1] || firstColSummary;

    return {
      totalStudents: dashboardScopeStudents.length,
      class8ACount: dashboardScopeStudents.filter((s) => s.classGroup === '8A').length,
      class8BCount: dashboardScopeStudents.filter((s) => s.classGroup === '8B').length,
      columnSummaries,
      firstColSummary,
      lastColSummary,
      totalAbsentInstances,
      studentsWithAllFullMarks,
      studentsWithAnyFullMark,
    };
  }, [dashboardScopeStudents, activeSubject, subjectGrades]);

  // Grade Distribution Horizontal Bar Brackets (100% English)
  const distributionBrackets = useMemo(() => {
    const brackets = [
      {
        id: 'perfect',
        label: '🏆 Full Marks (Avg 20)',
        sublabel: '20/20 in all graded evals',
        count: 0,
        gradient: 'from-[#43be80] via-[#35b575] to-[#21965b]',
        badgeBg: 'bg-[#43be80]/15 text-[#1b7a49]',
        students: [] as StudentRecord[],
      },
      {
        id: 'excellent',
        label: '💎 Excellent (18 – 19.9)',
        sublabel: 'High performance',
        count: 0,
        gradient: 'from-[#3878f2] via-[#2c66d4] to-[#2753ac]',
        badgeBg: 'bg-[#3878f2]/15 text-[#19397c]',
        students: [] as StudentRecord[],
      },
      {
        id: 'good',
        label: '📈 Good / Mid (< 18)',
        sublabel: 'Graded below 18 avg',
        count: 0,
        gradient: 'from-[#ffcb39] via-[#f6b426] to-[#f29f05]',
        badgeBg: 'bg-[#ffcb39]/25 text-[#7a5200]',
        students: [] as StudentRecord[],
      },
      {
        id: 'absent',
        label: '🚨 Has Absence (Abs)',
        sublabel: '1 or more absent marks',
        count: 0,
        gradient: 'from-[#fe7d41] via-[#eb6428] to-[#d95316]',
        badgeBg: 'bg-[#fe7d41]/15 text-[#c2410c]',
        students: [] as StudentRecord[],
      },
      {
        id: 'incomplete',
        label: '⏳ Pending / Empty (.. / -)',
        sublabel: 'No numeric grades yet',
        count: 0,
        gradient: 'from-slate-500 to-slate-600',
        badgeBg: 'bg-slate-200 text-slate-700',
        students: [] as StudentRecord[],
      },
    ];

    for (const st of dashboardScopeStudents) {
      const stats = getStatsForStudent(st);
      if (stats.absentCount > 0) {
        brackets[3].count++;
        brackets[3].students.push(st);
      } else if (stats.validCount === 0) {
        brackets[4].count++;
        brackets[4].students.push(st);
      } else if (stats.average === 20) {
        brackets[0].count++;
        brackets[0].students.push(st);
      } else if (stats.average >= 18) {
        brackets[1].count++;
        brackets[1].students.push(st);
      } else {
        brackets[2].count++;
        brackets[2].students.push(st);
      }
    }

    return brackets;
  }, [dashboardScopeStudents, activeSubject, subjectGrades]);

  // Students for the Bottom Student-by-Student Chart
  const chartStudents = useMemo(() => {
    const base =
      chartClassTab === 'ALL'
        ? filteredStudents
        : filteredStudents.filter((s) => s.classGroup === chartClassTab);
    return base;
  }, [filteredStudents, chartClassTab]);

  const selectedStudent = useMemo(
    () =>
      students.find((s) => s.id === selectedStudentId) ||
      chartStudents[0] ||
      students[0] ||
      null,
    [students, selectedStudentId, chartStudents]
  );

  // ==================== "+ ADD EVALUATE" HANDLERS ====================
  const evalColumnsCount = useMemo(
    () =>
      activeSubject.columns.filter((c) =>
        /^eval(?:uation|ution)?\s*\d+$/i.test((c.label || '').trim())
      ).length,
    [activeSubject.columns]
  );

  const openAddEvalModal = () => {
    const suggestedNumber = evalColumnsCount + 1;
    setNewEvalTitle(`Evaluation ${suggestedNumber}`);
    setNewEvalMaxScore('20');
    setEvalError('');
    setIsAddEvalOpen(true);
  };

  const handleCreateEvaluationColumn = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newEvalTitle.trim();
    if (!trimmed) {
      setEvalError('Please enter a name for the new evaluation column.');
      return;
    }
    const parsedMax = Number(newEvalMaxScore.trim());
    if (!Number.isFinite(parsedMax) || parsedMax <= 0) {
      setEvalError(
        'Max Score must be a number greater than 0 (e.g. 20, 30, 50, 100).'
      );
      return;
    }
    const exists = activeSubject.columns.some(
      (c) => c.label.toLowerCase() === trimmed.toLowerCase()
    );
    if (exists) {
      setEvalError(`Column "${trimmed}" already exists in ${activeSubject.subjectName}.`);
      return;
    }

    setEvalError('');
    const createdCol = await addEvaluationColumn(
      activeSubject.id,
      trimmed,
      parsedMax
    );
    setIsAddEvalOpen(false);
    setNewEvalTitle('');
    setNewEvalMaxScore('20');
    setFeedbackBanner({
      message: `Added new column "${createdCol.label}" (Max ${createdCol.maxScore} pts) to ${activeSubject.subjectName}! Table & Student Portal updated live.`,
    });
  };

  const handleCommitColumnLabel = async (
    colId: string,
    oldLabel: string,
    rawLabel: string
  ) => {
    if (isCoordinator) return;
    const trimmed = rawLabel.trim();
    setEditingColLabel(null);
    if (!trimmed) {
      setFeedbackBanner({
        message: 'Column title cannot be empty.',
      });
      return;
    }
    if (trimmed === oldLabel) return;
    const duplicate = activeSubject.columns.some(
      (c) => c.id !== colId && c.label.toLowerCase() === trimmed.toLowerCase()
    );
    if (duplicate) {
      setFeedbackBanner({
        message: `Column "${trimmed}" already exists in ${activeSubject.subjectName}.`,
      });
      return;
    }
    await updateEvaluationColumnLabel(activeSubject.id, colId, trimmed);
    setFeedbackBanner({
      message: `Renamed column "${oldLabel}" to "${trimmed}" in ${activeSubject.subjectName} — Synced live to Student Portal!`,
    });
  };

  const handleCommitColumnMaxScore = async (
    colId: string,
    colLabel: string,
    rawMax: string
  ) => {
    if (isCoordinator) return;
    const parsed = Number(rawMax.trim());
    setEditingColMax(null);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setFeedbackBanner({
        message: `Max Score for ${colLabel} must be greater than 0.`,
      });
      return;
    }
    await updateEvaluationColumnMaxScore(activeSubject.id, colId, parsed);
    setFeedbackBanner({
      message: `Updated ${colLabel} Max Score to ${parsed} pts in ${activeSubject.subjectName} — Synced live to Student Portal!`,
    });
  };

  const handleDeleteColumn = async (colId: string, colLabel: string) => {
    await deleteEvaluationColumn(activeSubject.id, colId);
    setConfirmDeleteColId(null);
    if (chartMetric === colId) {
      setChartMetric('GROUPED');
    }
    setFeedbackBanner({
      message: `Removed evaluation column "${colLabel}" from ${activeSubject.subjectName}.`,
    });
  };

  // ==================== CRUD HANDLERS ====================
  const openAddForm = () => {
    setEditingStudentId(null);
    const defaultClass: '8A' | '8B' = classFilter === '8B' ? '8B' : '8A';
    const initialScores: Record<string, string> = {};
    activeSubject.columns.forEach((col) => {
      initialScores[col.id] = '';
    });

    setFormState({
      ...EMPTY_FORM,
      classGroup: defaultClass,
      dynamicScores: initialScores,
    });
    setFormError('');
    setIsFormOpen(true);
  };

  const openEditForm = (st: StudentRecord) => {
    setEditingStudentId(st.id);
    const currentScores = getScoresForStudent(st);
    const formattedScores: Record<string, string> = {};
    activeSubject.columns.forEach((col) => {
      const raw = currentScores[col.id] ?? '';
      formattedScores[col.id] = isAbsent(raw) ? 'Abs' : raw;
    });

    setFormState({
      name: st.name,
      code: st.code,
      classGroup: st.classGroup,
      dynamicScores: formattedScores,
      monthExam1: isAbsent(st.monthExam1) ? 'Abs' : st.monthExam1,
      eval1: isAbsent(st.eval1) ? 'Abs' : st.eval1,
      eval5: isAbsent(st.eval5) ? 'Abs' : st.eval5,
      monthExam2: isAbsent(st.monthExam2) ? 'Abs' : st.monthExam2,
    });
    setShowExtraFormCols(
      Boolean(st.monthExam1 || st.eval1 || st.eval5 || st.monthExam2)
    );
    setFormError('');
    setIsFormOpen(true);
  };

  const generateUniqueCode = () => {
    const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    const existingCodes = new Set(students.map((s) => s.code.toUpperCase()));
    for (let i = 0; i < 300; i++) {
      const char1 = letters[Math.floor(Math.random() * letters.length)];
      const char2 = letters[Math.floor(Math.random() * letters.length)];
      const num = String(Math.floor(10 + Math.random() * 89));
      const candidate = `${char1}${char2}${num}`;
      if (!existingCodes.has(candidate)) {
        setFormState((prev) => ({ ...prev, code: candidate }));
        return;
      }
    }
  };

  const validateGradeField = (
    val: string,
    fieldLabel: string,
    maxScore: number = 20
  ): string | null => {
    const t = (val || '').trim();
    if (!t || isAbsent(t) || isPending(t)) return null;
    const validMax =
      Number.isFinite(Number(maxScore)) && Number(maxScore) > 0
        ? Number(maxScore)
        : 20;
    const num = Number(t);
    if (!Number.isFinite(num) || num < 0 || num > validMax) {
      return `${fieldLabel} must be a number between 0 and ${validMax}, 'Abs' (absent), '..' (pending), or empty.`;
    }
    return null;
  };

  const handleSaveStudent = async (keepOpenForNext: boolean) => {
    const trimmedName = formState.name.trim();
    const trimmedCode = formState.code.trim().toUpperCase();

    if (!trimmedName) {
      setFormError('Please enter the Student Full Name.');
      return;
    }
    if (!trimmedCode) {
      setFormError('Please enter the Student Unique Code, or click Auto Code.');
      return;
    }

    const duplicate = students.find(
      (s) => s.code.toUpperCase() === trimmedCode && s.id !== editingStudentId
    );
    if (duplicate) {
      setFormError(
        `Code "${trimmedCode}" is already assigned to ${duplicate.name}. Please use a unique code.`
      );
      return;
    }

    for (const col of activeSubject.columns) {
      const val = formState.dynamicScores[col.id] ?? '';
      const err = validateGradeField(val, col.label, col.maxScore || 20);
      if (err) {
        setFormError(err);
        return;
      }
    }

    if (showExtraFormCols) {
      const extraFields: [string, string][] = [
        [formState.eval1, 'Evaluation 1'],
        [formState.eval5, 'Evaluation 5'],
        [formState.monthExam1, 'Month Exam 1'],
        [formState.monthExam2, 'Month Exam 2'],
      ];
      for (const [val, label] of extraFields) {
        const err = validateGradeField(val, label);
        if (err) {
          setFormError(err);
          return;
        }
      }
    }

    setFormError('');

    const cleanedDynamicScores: Record<string, string> = {};
    activeSubject.columns.forEach((col) => {
      cleanedDynamicScores[col.id] = (formState.dynamicScores[col.id] ?? '').trim();
    });

    if (editingStudentId) {
      const existing = students.find((s) => s.id === editingStudentId);
      if (existing) {
        const updated = await updateStudent(
          {
            ...existing,
            name: trimmedName,
            code: trimmedCode,
            classGroup: formState.classGroup,
            eval2: existing.eval2,
            eval3: existing.eval3,
            eval4: existing.eval4,
            monthExam1: formState.monthExam1.trim(),
            eval1: formState.eval1.trim(),
            eval5: formState.eval5.trim(),
            monthExam2: formState.monthExam2.trim(),
          },
          {
            subjectId: activeSubject.id,
            scores: cleanedDynamicScores,
          }
        );
        setSelectedStudentId(updated.id);
        setFeedbackBanner({
          message: `Updated "${updated.name}" (${updated.code}) in ${activeSubject.subjectName} — Dashboard & Student Portal synced live!`,
        });
      }
      setIsFormOpen(false);
      setEditingStudentId(null);
    } else {
      const created = await addStudent(
        {
          name: trimmedName,
          code: trimmedCode,
          classGroup: formState.classGroup,
          eval2: isMainSubject ? cleanedDynamicScores.eval2 ?? '' : '',
          eval3: isMainSubject ? cleanedDynamicScores.eval3 ?? '' : '',
          eval4: isMainSubject ? cleanedDynamicScores.eval4 ?? '' : '',
          monthExam1: formState.monthExam1.trim(),
          eval1: formState.eval1.trim(),
          eval5: formState.eval5.trim(),
          monthExam2: formState.monthExam2.trim(),
        },
        {
          subjectId: activeSubject.id,
          scores: cleanedDynamicScores,
        }
      );
      setSelectedStudentId(created.id);
      setFeedbackBanner({
        message: `Added student "${created.name}" (${created.code}) to Class ${created.classGroup} — Saved permanently!`,
      });

      if (keepOpenForNext) {
        const nextScores: Record<string, string> = {};
        activeSubject.columns.forEach((col) => {
          nextScores[col.id] = '';
        });
        setFormState((prev) => ({
          ...EMPTY_FORM,
          classGroup: prev.classGroup,
          dynamicScores: nextScores,
        }));
        setTimeout(() => nameInputRef.current?.focus(), 50);
      } else {
        setIsFormOpen(false);
      }
    }
  };

  const handleCommitInlineCell = async (
    student: StudentRecord,
    colId: string,
    colLabel: string,
    rawInput: string,
    moveDirection: 'down' | 'up' | 'none' = 'none',
    colMaxScore: number = 20
  ) => {
    if (isCoordinator) return;
    const trimmed = rawInput.trim();
    const validMax =
      Number.isFinite(Number(colMaxScore)) && Number(colMaxScore) > 0
        ? Number(colMaxScore)
        : 20;
    const err = validateGradeField(trimmed, colLabel, validMax);
    if (err) {
      setFeedbackBanner({ message: err });
      setInlineEditCell(null);
      return;
    }
    const formatted = isAbsent(trimmed) ? 'Abs' : trimmed;

    if (moveDirection === 'down' || moveDirection === 'up') {
      isNavigatingCellRef.current = true;
      const currentRowIdx = filteredStudents.findIndex((s) => s.id === student.id);
      const targetRowIdx =
        moveDirection === 'down' ? currentRowIdx + 1 : currentRowIdx - 1;
      const nextStudent =
        currentRowIdx >= 0 &&
        targetRowIdx >= 0 &&
        targetRowIdx < filteredStudents.length
          ? filteredStudents[targetRowIdx]
          : null;

      if (nextStudent) {
        const nextScoresMap = getScoresForStudent(nextStudent);
        const nextRaw = (nextScoresMap[colId] ?? '').trim();
        setInlineEditCell({
          studentId: nextStudent.id,
          columnId: colId,
          value: isAbsent(nextRaw) ? 'Abs' : nextRaw,
        });
        setSelectedStudentId(nextStudent.id);
      } else {
        setInlineEditCell(null);
        setSelectedStudentId(student.id);
      }
      setTimeout(() => {
        isNavigatingCellRef.current = false;
      }, 60);
    } else {
      setInlineEditCell((prev) =>
        prev && prev.studentId === student.id && prev.columnId === colId
          ? null
          : prev
      );
      setSelectedStudentId(student.id);
    }

    await setSingleEvaluationScore(activeSubject.id, student.id, colId, formatted);
    setFeedbackBanner({
      message: formatted
        ? `Saved ${colLabel} = "${formatted}/${validMax}" for ${student.name} (${student.code}) in ${activeSubject.subjectName} — Live on Student Portal!`
        : `Cleared ${colLabel} grade for ${student.name} (${student.code}) in ${activeSubject.subjectName} — Removed from Student Portal!`,
    });
  };

  const handleDeleteStudent = async (st: StudentRecord) => {
    await deleteStudent(st.id);
    setConfirmDeleteId(null);
    setFeedbackBanner({
      message: `Deleted student "${st.name}" (${st.code}). Dashboard & Student Portal updated live.`,
      deletedStudent: st,
    });
  };

  const handleUndoDelete = async () => {
    if (!feedbackBanner?.deletedStudent) return;
    const restored = feedbackBanner.deletedStudent;
    await addStudent({
      id: restored.id,
      name: restored.name,
      code: restored.code,
      classGroup: restored.classGroup,
      eval2: restored.eval2,
      eval3: restored.eval3,
      eval4: restored.eval4,
      monthExam1: restored.monthExam1,
      eval1: restored.eval1,
      eval5: restored.eval5,
      monthExam2: restored.monthExam2,
      serialNumber: restored.serialNumber,
    });
    setFeedbackBanner({
      message: `Restored "${restored.name}" (${restored.code}) back to Class ${restored.classGroup}.`,
    });
  };

  // Render helper for CSV cell value (100% English labels)
  const renderCsvCell = (
    val: string,
    isHighlightedCol = false,
    maxScore = 20
  ) => {
    const trimmed = (val || '').trim();
    if (!trimmed) {
      return <span className="text-slate-300 font-mono text-xs select-none">-</span>;
    }
    if (isAbsent(trimmed)) {
      return (
        <span
          title="Absent"
          className="inline-flex items-center justify-center px-2.5 py-0.5 rounded-md bg-[#fe7d41]/15 text-[#d95316] font-bold text-xs font-mono"
        >
          Abs
        </span>
      );
    }
    if (isPending(trimmed)) {
      return (
        <span
          title="Pending / Incomplete"
          className="inline-flex items-center justify-center px-2 py-0.5 rounded-md bg-[#ffcb39]/25 text-[#8f6400] font-bold text-xs font-mono"
        >
          ..
        </span>
      );
    }
    const validMax =
      Number.isFinite(Number(maxScore)) && Number(maxScore) > 0
        ? Number(maxScore)
        : 20;
    const num = Number(trimmed);
    if (num >= validMax) {
      return (
        <span className="inline-flex items-center justify-center px-2.5 py-0.5 rounded-md bg-[#43be80]/18 text-[#1b7a49] font-extrabold text-sm font-mono tabular-nums">
          {trimmed}
          <span className="text-[10px] font-semibold text-[#1b7a49]/70 ml-0.5">
            /{validMax}
          </span>
        </span>
      );
    }
    if (num < validMax * 0.75) {
      return (
        <span className="inline-flex items-center justify-center px-2.5 py-0.5 rounded-md bg-[#ffcb39]/25 text-[#946600] font-bold text-sm font-mono tabular-nums">
          {trimmed}
          <span className="text-[10px] font-semibold text-[#946600]/70 ml-0.5">
            /{validMax}
          </span>
        </span>
      );
    }
    return (
      <span
        className={`font-mono tabular-nums text-sm ${
          isHighlightedCol ? 'font-bold text-[#19397c]' : 'font-semibold text-slate-700'
        }`}
      >
        {trimmed}
        <span className="text-[10px] font-normal text-slate-400 ml-0.5">
          /{validMax}
        </span>
      </span>
    );
  };

  const activeFilterMeta =
    FILTER_OPTIONS.find((o) => o.id === statusFilter) || FILTER_OPTIONS[0];

  const hasActiveFilters =
    classFilter !== 'ALL' ||
    statusFilter !== 'ALL' ||
    Boolean(searchQuery.trim()) ||
    Boolean(selectedBracket);

  const filterTransitionKey = `${activeSubject.id}__${classFilter}__${statusFilter}__${searchQuery.trim()}`;

  // Quick-access joyful filter pills for 1-click multi-condition filtering
  const QUICK_CASE_PILLS: StatusFilter[] = [
    'ALL',
    'ALL_FULL_MARKS',
    'ANY_FULL_MARK',
    'EXCELLENT_18_19',
    'COMPLETE_NO_ABSENCE',
    'ABSENT_ANY',
    'PENDING_DOTS',
  ];

  // Shared Filtration Bar Component with Modern Custom Emoji Popover Menu + Smooth Multi-Condition Chips
  const renderFiltrationToolbar = (showTableColumnToggle: boolean) => (
    <div className="flex flex-col gap-3 bg-gradient-to-br from-slate-50 via-white to-[#eef4ff]/60 p-4 rounded-2xl border border-slate-200/90 shadow-[0_6px_22px_rgba(25,57,124,0.05)] transition-all duration-300">
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3.5">
        {/* Search Box */}
        <div className="relative flex-1 min-w-[240px] max-w-md">
          <Search className="w-4 h-4 text-[#3878f2] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by student name or code (e.g. Emmy, EM41, JD32)..."
            className="w-full h-11 rounded-xl bg-white text-slate-800 placeholder-slate-400 pl-10 pr-14 text-sm outline-none border border-slate-200 focus:border-[#3878f2] focus:ring-4 focus:ring-[#3878f2]/15 transition-all select-text shadow-2xs"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-rose-600 font-semibold cursor-pointer transition-colors"
            >
              Clear
            </button>
          )}
        </div>

        {/* Filter Controls */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Class Segmented Filter with Smooth Animated Active Pill */}
          <div className="inline-flex flex-wrap items-center bg-slate-100/90 p-1 rounded-xl border border-slate-200/80 min-h-[44px] w-full sm:w-auto">
            {(['ALL', '8A', '8B'] as ClassFilter[]).map((cls) => {
              const count =
                cls === 'ALL' ? students.length : cls === '8A' ? count8A : count8B;
              const isSelected = classFilter === cls;
              return (
                <button
                  key={cls}
                  type="button"
                  onClick={() => setClassFilter(cls)}
                  className={`relative flex-1 sm:flex-initial px-3 sm:px-3.5 py-1.5 rounded-lg text-xs font-display font-bold transition-all duration-300 cursor-pointer whitespace-nowrap text-center ${
                    isSelected
                      ? 'bg-gradient-to-r from-[#19397c] to-[#3878f2] text-white shadow-[0_6px_16px_rgba(56,120,242,0.32)] scale-[1.02]'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
                  }`}
                >
                  {cls === 'ALL' ? `All (${count})` : `Class ${cls} (${count})`}
                </button>
              );
            })}
          </div>

          {/* Modern Custom Emoji Filtration Dropdown Popover */}
          <div className="relative w-full sm:w-auto" ref={filterMenuRef}>
            <button
              type="button"
              onClick={() => setIsFilterMenuOpen((prev) => !prev)}
              className={`w-full sm:w-auto h-11 px-3.5 sm:px-4 rounded-xl text-xs font-display font-bold border transition-all duration-300 flex items-center justify-between sm:justify-start gap-2 cursor-pointer ${
                statusFilter !== 'ALL'
                  ? 'bg-gradient-to-r from-[#19397c] via-[#2753ac] to-[#3878f2] text-white border-[#3878f2] shadow-[0_8px_22px_rgba(56,120,242,0.32)] scale-[1.01]'
                  : 'bg-white hover:bg-slate-50 text-slate-800 border-slate-200 hover:border-[#3878f2] shadow-2xs'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <SlidersHorizontal
                  className={`w-3.5 h-3.5 shrink-0 ${
                    statusFilter !== 'ALL' ? 'text-[#ffcb39]' : 'text-[#3878f2]'
                  }`}
                />
                <span className="text-base leading-none shrink-0">{activeFilterMeta.emoji}</span>
                <span className="truncate">{activeFilterMeta.label}</span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span
                  className={`font-mono text-[11px] px-2 py-0.5 rounded-full font-extrabold transition-all ${
                    statusFilter !== 'ALL'
                      ? 'bg-[#ffcb39] text-[#19397c]'
                      : 'bg-[#3878f2]/12 text-[#3878f2]'
                  }`}
                >
                  {caseCounts[statusFilter]}
                </span>
                <ChevronDown
                  className={`w-4 h-4 transition-transform duration-300 ${
                    isFilterMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </div>
            </button>

            {/* Custom Styled Floating Popover Menu */}
            {isFilterMenuOpen && (
              <div className="absolute left-0 sm:left-auto sm:right-0 mt-2.5 w-full sm:w-[395px] max-w-[calc(100vw-2rem)] bg-white rounded-3xl p-3 shadow-[0_24px_60px_rgba(18,45,105,0.28)] border border-slate-200/90 z-50 animate-dropdown-pop">
                  <div className="flex items-center justify-between px-3 py-2 border-b border-slate-100 mb-2">
                    <div>
                      <p className="font-display font-extrabold text-xs uppercase tracking-wider text-[#19397c]">
                        Filter by Student Case (14 Conditions)
                      </p>
                      <p className="text-[11px] text-slate-400">
                        Combine with Class 8A/8B or Search for multi-condition analytics
                      </p>
                    </div>
                    {statusFilter !== 'ALL' && (
                      <button
                        type="button"
                        onClick={() => {
                          setStatusFilter('ALL');
                          setIsFilterMenuOpen(false);
                        }}
                        className="text-[11px] font-display font-bold text-[#fe7d41] hover:underline cursor-pointer"
                      >
                        Reset
                      </button>
                    )}
                  </div>

                  <div className="max-h-[340px] overflow-y-auto space-y-1 pr-1">
                    {FILTER_OPTIONS.map((opt) => {
                      const isSelected = statusFilter === opt.id;
                      const count = caseCounts[opt.id];
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            setStatusFilter(opt.id);
                            setIsFilterMenuOpen(false);
                          }}
                          className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-2xl text-left transition-all duration-200 cursor-pointer ${
                            isSelected
                              ? 'bg-gradient-to-r from-[#3878f2] to-[#2753ac] text-white shadow-sm scale-[1.01]'
                              : 'hover:bg-[#3878f2]/8 text-slate-800'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span
                              className={`w-9 h-9 rounded-xl flex items-center justify-center text-lg shrink-0 ${
                                isSelected ? 'bg-white/20' : 'bg-slate-100'
                              }`}
                            >
                              {opt.emoji}
                            </span>
                            <div className="min-w-0">
                              <p
                                className={`font-display font-bold text-xs sm:text-sm truncate ${
                                  isSelected ? 'text-white' : 'text-slate-800'
                                }`}
                              >
                                {opt.label}
                              </p>
                              <p
                                className={`text-[11px] truncate ${
                                  isSelected ? 'text-white/75' : 'text-slate-400'
                                }`}
                              >
                                {opt.sublabel}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <span
                              className={`font-mono text-xs font-extrabold px-2.5 py-0.5 rounded-full ${
                                isSelected
                                  ? 'bg-[#ffcb39] text-[#19397c]'
                                  : opt.badgeColor
                              }`}
                            >
                              {count}
                            </span>
                            {isSelected && <Check className="w-4 h-4 text-[#ffcb39]" />}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                setClassFilter('ALL');
                setStatusFilter('ALL');
                setSearchQuery('');
                setSelectedBracket(null);
              }}
              className="h-11 px-3.5 rounded-xl bg-gradient-to-r from-amber-50 to-orange-50 hover:from-amber-100 hover:to-orange-100 text-[#c2410c] border border-amber-300/80 text-xs font-display font-extrabold transition-all cursor-pointer whitespace-nowrap shadow-2xs animate-chip-spring"
            >
              Reset All Filters
            </button>
          )}

          {showTableColumnToggle && isMainSubject && (
            <button
              type="button"
              onClick={() => setShowAllCsvColumns((prev) => !prev)}
              className={`h-11 px-3.5 rounded-xl text-xs font-display font-bold border transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                showAllCsvColumns
                  ? 'bg-[#43be80]/15 border-[#43be80] text-[#1b7a49]'
                  : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Table2 className="w-3.5 h-3.5" />
              <span>
                {showAllCsvColumns ? 'Full CSV Sheet' : 'Active Evaluations'}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Quick 1-Tap Joyful Condition Pills Row */}
      <div className="pt-2.5 border-t border-slate-200/70 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          <span className="text-[11px] font-display font-extrabold uppercase tracking-wider text-slate-400 mr-1 shrink-0 flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5 text-[#ffcb39]" />
            <span>Quick Filter:</span>
          </span>
          {QUICK_CASE_PILLS.map((caseId) => {
            const opt =
              FILTER_OPTIONS.find((o) => o.id === caseId) || FILTER_OPTIONS[0];
            const isSelected = statusFilter === caseId;
            const count = caseCounts[caseId];
            return (
              <button
                key={caseId}
                type="button"
                onClick={() => setStatusFilter(caseId)}
                className={`px-3 py-1.5 rounded-xl text-xs font-display font-bold transition-all duration-300 flex items-center gap-1.5 cursor-pointer shrink-0 ${
                  isSelected
                    ? 'bg-gradient-to-r from-[#43be80] to-[#2ebd9c] text-white shadow-[0_6px_16px_rgba(67,190,128,0.35)] scale-[1.03]'
                    : 'bg-white/90 hover:bg-white text-slate-700 border border-slate-200/80 hover:border-[#3878f2]/50 hover:-translate-y-0.5'
                }`}
              >
                <span>{opt.emoji}</span>
                <span>
                  {caseId === 'ALL'
                    ? 'All'
                    : caseId === 'ALL_FULL_MARKS'
                    ? 'All 20/20'
                    : caseId === 'ANY_FULL_MARK'
                    ? 'Any 20/20'
                    : caseId === 'EXCELLENT_18_19'
                    ? 'Excellent 18+'
                    : caseId === 'COMPLETE_NO_ABSENCE'
                    ? 'Zero Absence'
                    : caseId === 'ABSENT_ANY'
                    ? 'Has Absence'
                    : "Pending '..'"}
                </span>
                <span
                  className={`font-mono text-[10px] px-1.5 py-0.2 rounded-full font-extrabold ${
                    isSelected
                      ? 'bg-white text-[#1b7a49]'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Live Multi-Condition Active Summary Pill */}
        <div
          key={filterTransitionKey}
          className="inline-flex flex-wrap items-center gap-1.5 text-xs font-display font-bold px-3 py-1.5 rounded-xl bg-[#19397c] text-white shadow-xs shrink-0 animate-chip-spring"
        >
          <span className="text-[#ffcb39] font-mono font-extrabold">
            {filteredStudents.length}
          </span>
          <span className="text-white/85">of {students.length} Students</span>
          {classFilter !== 'ALL' && (
            <span className="px-2 py-0.5 rounded-md bg-[#3878f2] text-white font-mono text-[11px]">
              Class {classFilter}
            </span>
          )}
          {statusFilter !== 'ALL' && (
            <span className="px-2 py-0.5 rounded-md bg-[#43be80] text-white text-[11px]">
              {activeFilterMeta.emoji} {activeFilterMeta.label}
            </span>
          )}
          {searchQuery.trim() && (
            <span className="px-2 py-0.5 rounded-md bg-[#fe7d41] text-white font-mono text-[11px]">
              &ldquo;{searchQuery.trim()}&rdquo;
            </span>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="w-full max-w-[1680px] mx-auto flex-1 flex flex-col justify-between gap-6">
      {/* Main Content Grid: Left Sidebar with Action Buttons + Right Workspace */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* ==================== LEFT SIDEBAR ==================== */}
        <aside className="lg:col-span-3 xl:col-span-3 bg-gradient-to-b from-[#19397c] via-[#1f4594] to-[#2753ac] rounded-[28px] p-6 flex flex-col justify-between text-white shadow-[0_18px_45px_rgba(15,35,80,0.35)] border border-white/15">
          <div className="flex flex-col gap-5">
            {/* Teacher / Coordinator Profile & Active Subject Badge */}
            <div className="p-4 rounded-2xl bg-white/10 border border-white/15 backdrop-blur-xs space-y-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#ffcb39] to-[#fe7d41] flex items-center justify-center text-[#19397c] font-display font-extrabold text-lg shadow-md shrink-0">
                  {teacherAvatarInitial}
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-display font-bold text-[#ffcb39] uppercase tracking-wider">
                    {isCoordinator ? COORDINATOR_ROLE : 'Hi, Welcome Back'}
                  </p>
                  <h2
                    className="font-display font-extrabold text-base truncate text-white"
                    title={officialTeacherName}
                  >
                    {officialTeacherName}
                  </h2>
                  <p className="text-[11px] font-mono text-white/80 truncate">
                    {isCoordinator
                      ? `Code: ${COORDINATOR_CODE} · Live Read-Only Monitor`
                      : `Code: ${activeSubject.teacherCode} · ${students.length} Students`}
                  </p>
                </div>
              </div>

              <div className="pt-2.5 border-t border-white/10 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-display font-bold text-[#43be80] truncate">
                  <BookOpen className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">
                    {isCoordinator
                      ? `${activeSubject.subjectName} (${activeSubject.teacherName})`
                      : activeSubject.subjectName}
                  </span>
                </div>
                <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-white/15 text-white shrink-0">
                  {isCoordinator
                    ? `Code: ${activeSubject.teacherCode}`
                    : `${activeSubject.columns.length} Evals`}
                </span>
              </div>
            </div>

            {/* Section Label */}
            <div className="px-1">
              <p className="text-xs uppercase tracking-wider text-white/60 font-display font-semibold mb-3">
                {isCoordinator ? 'Coordinator Live Views' : 'Teacher Controls'}
              </p>

              {/* THE TWO MAIN SIDEBAR BUTTONS */}
              <div className="flex flex-col gap-3">
                {/* Button 1: Students Data Table */}
                <button
                  type="button"
                  onClick={() => setActiveTab('table')}
                  className={`w-full group relative flex items-center gap-3.5 px-5 py-4 rounded-2xl font-display font-bold text-left transition-all duration-200 cursor-pointer ${
                    activeTab === 'table'
                      ? 'bg-gradient-to-r from-[#43be80] to-[#2ebd9c] text-white shadow-[0_10px_25px_rgba(67,190,128,0.4)] scale-[1.01]'
                      : 'bg-white/8 hover:bg-white/15 text-white/85'
                  }`}
                >
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center transition-colors shrink-0 ${
                      activeTab === 'table'
                        ? 'bg-white/20 text-white'
                        : 'bg-white/10 text-[#43be80]'
                    }`}
                  >
                    <Users className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="block text-base leading-tight">Students Table</span>
                    <span className="block text-xs font-sans font-normal text-white/80 mt-0.5">
                      {isCoordinator
                        ? `Live Read-Only Sheet (${students.length})`
                        : `Add, Edit, Delete & Filter (${students.length})`}
                    </span>
                  </div>
                </button>

                {/* Button 2: Analytics Dashboard */}
                <button
                  type="button"
                  onClick={() => setActiveTab('dashboard')}
                  className={`w-full group relative flex items-center gap-3.5 px-5 py-4 rounded-2xl font-display font-bold text-left transition-all duration-200 cursor-pointer ${
                    activeTab === 'dashboard'
                      ? 'bg-gradient-to-r from-[#fe7d41] to-[#ffcb39] text-[#19397c] shadow-[0_10px_25px_rgba(254,125,65,0.4)] scale-[1.01]'
                      : 'bg-white/8 hover:bg-white/15 text-white/85'
                  }`}
                >
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center transition-colors shrink-0 ${
                      activeTab === 'dashboard'
                        ? 'bg-[#19397c]/15 text-[#19397c]'
                        : 'bg-white/10 text-[#ffcb39]'
                    }`}
                  >
                    <BarChart3 className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="block text-base leading-tight">Dashboard</span>
                    <span
                      className={`block text-xs font-sans font-normal mt-0.5 ${
                        activeTab === 'dashboard' ? 'text-[#19397c]/80' : 'text-white/80'
                      }`}
                    >
                      Live Bar &amp; Column Analytics
                    </span>
                  </div>
                </button>
              </div>
            </div>

            {/* Action CTAs in Sidebar */}
            <div className="space-y-2.5 pt-1">
              {!isCoordinator && (
                <>
                  <button
                    type="button"
                    onClick={openAddEvalModal}
                    className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-[#fe7d41] to-[#ffcb39] hover:brightness-105 text-[#19397c] font-display font-extrabold text-sm shadow-[0_10px_24px_rgba(254,125,65,0.35)] flex items-center justify-center gap-2 transition-all cursor-pointer active:scale-[0.99]"
                  >
                    <Columns3 className="w-4 h-4 stroke-[2.4]" />
                    <span>+ Add Evaluate</span>
                  </button>

                  <button
                    type="button"
                    onClick={openAddForm}
                    className="w-full py-3 px-4 rounded-2xl bg-[#ffcb39] hover:bg-[#ffd454] text-[#19397c] font-display font-extrabold text-sm shadow-[0_10px_24px_rgba(255,203,57,0.25)] flex items-center justify-center gap-2 transition-all cursor-pointer active:scale-[0.99]"
                  >
                    <UserPlus className="w-4 h-4 stroke-[2.4]" />
                    <span>+ Add New Student</span>
                  </button>
                </>
              )}

              {isMasterAdmin && (
                <button
                  type="button"
                  onClick={() => setIsManageTeachersOpen((prev) => !prev)}
                  className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-[#ffcb39] to-[#fe7d41] hover:brightness-105 text-[#19397c] font-display font-extrabold text-sm shadow-[0_10px_24px_rgba(255,203,57,0.35)] flex items-center justify-center gap-2 transition-all cursor-pointer active:scale-[0.99]"
                >
                  <KeyRound className="w-4 h-4 stroke-[2.4]" />
                  <span>Teacher Subject Codes ({subjects.length})</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  exportSubjectGradebookCsv(activeSubject, students, subjectGrades);
                  setFeedbackBanner({
                    message: `Exported ${activeSubject.subjectName} (${activeSubject.teacherName}) Excel/CSV report (${students.length} students).`,
                  });
                }}
                className="w-full py-3 px-4 rounded-2xl bg-[#43be80]/25 hover:bg-[#43be80]/35 text-white font-display font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer border border-[#43be80]/50 shadow-xs"
              >
                <Download className="w-4 h-4 text-[#43be80]" />
                <span>Export {activeSubject.subjectName} CSV Backup</span>
              </button>
            </div>

            {/* Live Cloud Persistence Card */}
            <div className="p-4 rounded-2xl bg-[#11285a]/70 border border-white/10 space-y-2">
              <div className="flex items-center justify-between text-xs text-white/75">
                <span className="flex items-center gap-1.5 font-semibold text-[#43be80]">
                  <CloudCheck className="w-4 h-4" />
                  <span>{isCoordinator ? 'Live Concurrency Sync' : 'Permanent Cloud Save'}</span>
                </span>
                <span
                  className={`font-mono text-[11px] ${
                    syncStatus === 'local' ? 'text-amber-300' : 'text-[#ffcb39]'
                  }`}
                >
                  {syncStatus === 'syncing'
                    ? 'Syncing...'
                    : syncStatus === 'local'
                    ? 'Local Cache ⚠️'
                    : 'Live ✓'}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs text-white/75">
                <span>Active Teacher</span>
                <span className="font-display font-bold text-[#ffcb39] truncate max-w-[130px]">
                  {activeSubject.teacherName}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs text-white/75">
                <span>Class 8A / 8B</span>
                <span className="font-mono font-bold text-white">
                  {count8A} / {count8B}
                </span>
              </div>
              <div className="pt-2 border-t border-white/10 flex items-center justify-between text-xs">
                <span className="text-white/70">Total Saved Records</span>
                <span className="font-mono font-bold text-[#ffcb39]">
                  {students.length} Students
                </span>
              </div>
            </div>
          </div>

          {/* Bottom Actions: Clear Subject Grades + Restore Roster (Teachers Only) + Sign Out */}
          <div className="mt-6 space-y-2.5">
            {!isCoordinator && (
              <>
                {!confirmClearGrades ? (
                  <button
                    type="button"
                    onClick={() => setConfirmClearGrades(true)}
                    className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-white/8 hover:bg-white/15 text-[#ffcb39] hover:text-white text-xs font-display font-semibold transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Clear All {activeSubject.subjectName} Grades</span>
                  </button>
                ) : (
                  <div className="p-3 rounded-xl bg-amber-500/20 border border-amber-300/30 text-xs space-y-2">
                    <p className="text-white/95 font-medium text-center">
                      Clear all entered grades for {activeSubject.subjectName} back to empty?
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          await clearSubjectGrades(activeSubject.id);
                          setConfirmClearGrades(false);
                          setFeedbackBanner({
                            message: `Cleared all evaluation grades in ${activeSubject.subjectName}. Table & Student Portal are now empty.`,
                          });
                        }}
                        className="flex-1 py-1.5 rounded-lg bg-[#fe7d41] hover:bg-[#e5672c] text-white font-bold cursor-pointer"
                      >
                        Yes, Clear
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmClearGrades(false)}
                        className="flex-1 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white font-semibold cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}

                {!confirmResetCsv ? (
                  <button
                    type="button"
                    onClick={() => setConfirmResetCsv(true)}
                    className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-white/6 hover:bg-white/12 text-white/70 hover:text-white text-xs font-display font-semibold transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Restore 50 Students Roster</span>
                  </button>
                ) : (
                  <div className="p-3 rounded-xl bg-rose-500/20 border border-rose-300/30 text-xs space-y-2">
                    <p className="text-white/95 font-medium text-center">
                      Restore the default 50 students roster?
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          await resetToDefaultCsv();
                          setConfirmResetCsv(false);
                          setFeedbackBanner({
                            message: 'Restored all 50 students to the class roster.',
                          });
                        }}
                        className="flex-1 py-1.5 rounded-lg bg-rose-500 hover:bg-rose-600 text-white font-bold cursor-pointer"
                      >
                        Yes, Restore
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmResetCsv(false)}
                        className="flex-1 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white font-semibold cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}

            <button
              type="button"
              onClick={onLogout}
              className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-white/10 hover:bg-white/20 text-white/90 text-sm font-display font-semibold transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>{isCoordinator ? 'Exit Coordinator Portal' : 'Exit Teacher Portal'}</span>
            </button>
          </div>
        </aside>

        {/* ==================== RIGHT MAIN WORKSPACE (100% ENGLISH) ==================== */}
        <section className="lg:col-span-9 xl:col-span-9 flex flex-col gap-5">
          {/* Top KPI Summary Strip (100% English) with Smooth Filter Transitions */}
          <div
            key={`kpi_${filterTransitionKey}`}
            className="grid grid-cols-2 sm:grid-cols-4 gap-4 animate-smooth-enter"
          >
            {/* KPI 1: Active Students */}
            <div className="bg-white rounded-2xl p-4 shadow-[0_8px_24px_rgba(25,57,124,0.08)] flex items-center gap-3.5 dashboard-card-smooth border border-slate-100">
              <div className="w-12 h-12 rounded-2xl bg-[#3878f2]/12 text-[#3878f2] flex items-center justify-center shrink-0">
                <Users className="w-6 h-6" />
              </div>
              <div>
                <p className="text-xs text-slate-500 font-medium">Students in View</p>
                <p className="text-2xl font-display font-extrabold text-slate-900 font-mono tabular-nums">
                  {kpiMetrics.totalStudents}
                </p>
                <p className="text-[11px] text-slate-400">
                  8A: {kpiMetrics.class8ACount} · 8B: {kpiMetrics.class8BCount}
                </p>
              </div>
            </div>

            {/* KPI 2: First Evaluation Average */}
            <div className="bg-white rounded-2xl p-4 shadow-[0_8px_24px_rgba(25,57,124,0.08)] flex items-center gap-3.5 dashboard-card-smooth border border-slate-100">
              <div className="w-12 h-12 rounded-2xl bg-[#43be80]/15 text-[#21965b] flex items-center justify-center shrink-0">
                <TrendingUp className="w-6 h-6" />
              </div>
              <div className="min-w-0">
                <p className="text-xs text-slate-500 font-medium truncate">
                  {kpiMetrics.firstColSummary.col.label} Avg
                </p>
                <p className="text-2xl font-display font-extrabold text-slate-900 font-mono tabular-nums">
                  {kpiMetrics.firstColSummary.avg}
                  <span className="text-xs font-normal text-slate-400">
                    {' '}
                    / {kpiMetrics.firstColSummary.maxScore}
                  </span>
                </p>
                <p className="text-[11px] text-[#21965b] font-medium">
                  {kpiMetrics.firstColSummary.full} full marks (
                  {kpiMetrics.firstColSummary.maxScore}/
                  {kpiMetrics.firstColSummary.maxScore})
                </p>
              </div>
            </div>

            {/* KPI 3: Latest Evaluation Average */}
            <div className="bg-white rounded-2xl p-4 shadow-[0_8px_24px_rgba(25,57,124,0.08)] flex items-center gap-3.5 dashboard-card-smooth border border-slate-100">
              <div className="w-12 h-12 rounded-2xl bg-[#ffcb39]/25 text-[#9a6b00] flex items-center justify-center shrink-0">
                <Award className="w-6 h-6" />
              </div>
              <div className="min-w-0">
                <p className="text-xs text-slate-500 font-medium truncate">
                  {kpiMetrics.lastColSummary.col.label} Avg
                </p>
                <p className="text-2xl font-display font-extrabold text-slate-900 font-mono tabular-nums">
                  {kpiMetrics.lastColSummary.avg}
                  <span className="text-xs font-normal text-slate-400">
                    {' '}
                    / {kpiMetrics.lastColSummary.maxScore}
                  </span>
                </p>
                <p className="text-[11px] text-[#9a6b00] font-medium">
                  {kpiMetrics.lastColSummary.full} full marks (
                  {kpiMetrics.lastColSummary.maxScore}/
                  {kpiMetrics.lastColSummary.maxScore})
                </p>
              </div>
            </div>

            {/* KPI 4: Full Marks & Absences */}
            <div className="bg-white rounded-2xl p-4 shadow-[0_8px_24px_rgba(25,57,124,0.08)] flex items-center gap-3.5 dashboard-card-smooth border border-slate-100">
              <div className="w-12 h-12 rounded-2xl bg-[#fe7d41]/15 text-[#fe7d41] flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div>
                <p className="text-xs text-slate-500 font-medium">All-20s / Absences</p>
                <p className="text-2xl font-display font-extrabold text-slate-900 font-mono tabular-nums">
                  {kpiMetrics.studentsWithAllFullMarks}
                  <span className="text-xs font-normal text-slate-400">
                    {' '}
                    / {kpiMetrics.totalAbsentInstances} Abs
                  </span>
                </p>
                <p className="text-[11px] text-slate-400">
                  {kpiMetrics.studentsWithAnyFullMark} have at least one 20
                </p>
              </div>
            </div>
          </div>

          {/* Cloud Sync Resilience Warning Banner */}
          {syncError && (
            <div className="bg-amber-50 border-2 border-amber-300 text-amber-900 px-5 py-3.5 rounded-2xl shadow-sm flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-xs sm:text-sm font-semibold">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>{syncError}</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    exportSubjectGradebookCsv(activeSubject, students, subjectGrades)
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-display font-bold text-xs cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download CSV Backup</span>
                </button>
                <button
                  type="button"
                  onClick={clearSyncError}
                  className="p-1 rounded-lg hover:bg-amber-200/60 text-amber-700 cursor-pointer"
                  aria-label="Dismiss sync warning"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* Live Action Feedback Toast / Undo Banner */}
          {feedbackBanner && (
            <div className="bg-[#19397c] text-white px-5 py-3 rounded-2xl shadow-md flex flex-wrap items-center justify-between gap-3 border border-white/15">
              <div className="flex items-center gap-2.5 text-sm font-medium">
                <Sparkles className="w-4 h-4 text-[#ffcb39] shrink-0" />
                <span>{feedbackBanner.message}</span>
              </div>
              <div className="flex items-center gap-2">
                {feedbackBanner.deletedStudent && (
                  <button
                    type="button"
                    onClick={handleUndoDelete}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#ffcb39] text-[#19397c] font-display font-bold text-xs cursor-pointer hover:bg-[#ffd454]"
                  >
                    <Undo2 className="w-3.5 h-3.5" />
                    <span>Undo Delete</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setFeedbackBanner(null)}
                  className="p-1 rounded-lg hover:bg-white/10 text-white/70 hover:text-white cursor-pointer"
                  aria-label="Dismiss notification"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* ==================== "+ ADD EVALUATE" DYNAMIC COLUMN MODAL ==================== */}
          {isAddEvalOpen && (
            <div className="bg-white rounded-[28px] p-6 shadow-[0_16px_40px_rgba(25,57,124,0.18)] border-2 border-[#fe7d41] animate-dropdown-pop">
              <div className="flex items-center justify-between gap-4 pb-4 mb-4 border-b border-slate-100">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#fe7d41] to-[#ffcb39] text-[#19397c] flex items-center justify-center shadow-sm">
                    <Columns3 className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-display font-extrabold text-slate-900 text-lg">
                      Add New Evaluation Column ({activeSubject.subjectName})
                    </h3>
                    <p className="text-xs text-slate-500">
                      Creates a new evaluation column with your custom Max Score (e.g. 20, 30, 50, 100) isolated to {activeSubject.subjectName} and links it live to Teacher &amp; Student Dashboards.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setIsAddEvalOpen(false);
                    setEvalError('');
                  }}
                  className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {evalError && (
                <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{evalError}</span>
                </div>
              )}

              <form onSubmit={handleCreateEvaluationColumn} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
                  <div className="md:col-span-6">
                    <label className="block text-xs font-display font-bold text-slate-700 mb-1.5">
                      New Evaluation Column Title *
                    </label>
                    <input
                      ref={evalTitleInputRef}
                      type="text"
                      value={newEvalTitle}
                      onChange={(e) => setNewEvalTitle(e.target.value)}
                      placeholder="e.g. Evaluation 5, Quiz 1, Oral Test..."
                      className="w-full h-11 rounded-xl bg-slate-50 focus:bg-white px-4 text-sm font-semibold text-slate-900 border border-slate-200 focus:border-[#3878f2] outline-none"
                    />
                  </div>
                  <div className="md:col-span-3">
                    <label className="block text-xs font-display font-bold text-slate-700 mb-1.5">
                      Max Score (Full Mark &gt; 0) *
                    </label>
                    <div className="relative flex items-center">
                      <input
                        type="number"
                        min="1"
                        max="10000"
                        step="any"
                        value={newEvalMaxScore}
                        onChange={(e) => setNewEvalMaxScore(e.target.value)}
                        placeholder="e.g. 20, 30, 100"
                        className="w-full h-11 rounded-xl bg-slate-50 focus:bg-white pl-3.5 pr-11 font-mono font-extrabold text-sm text-[#19397c] border-2 border-[#3878f2]/40 focus:border-[#3878f2] outline-none"
                      />
                      <span className="absolute right-3 text-xs font-mono font-bold text-slate-400 pointer-events-none">
                        pts
                      </span>
                    </div>
                  </div>
                  <div className="md:col-span-3 flex items-center gap-2">
                    <button
                      type="submit"
                      className="w-full h-11 rounded-xl bg-gradient-to-r from-[#3878f2] to-[#2753ac] hover:brightness-105 text-white font-display font-bold text-xs sm:text-sm shadow-md flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Add Column Now</span>
                    </button>
                  </div>
                </div>

                {/* Quick Column Name & Max Score Suggestions */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-display font-semibold text-slate-400">
                      Title presets:
                    </span>
                    {[
                      `Evaluation ${evalColumnsCount + 1}`,
                      `Evaluation ${evalColumnsCount + 2}`,
                      'Quiz 1',
                      'Quiz 2',
                      'Month Exam',
                      'Project Eval',
                    ].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setNewEvalTitle(preset)}
                        className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-[#3878f2]/12 text-slate-700 hover:text-[#19397c] text-xs font-display font-semibold transition-colors cursor-pointer"
                      >
                        {preset}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-display font-semibold text-slate-400">
                      Max Score presets:
                    </span>
                    {['10', '20', '30', '50', '100'].map((scorePreset) => (
                      <button
                        key={scorePreset}
                        type="button"
                        onClick={() => setNewEvalMaxScore(scorePreset)}
                        className={`px-2.5 py-1 rounded-lg font-mono text-xs font-extrabold transition-colors cursor-pointer ${
                          newEvalMaxScore.trim() === scorePreset
                            ? 'bg-[#19397c] text-[#ffcb39] shadow-2xs'
                            : 'bg-slate-100 hover:bg-[#3878f2]/12 text-slate-700'
                        }`}
                      >
                        {scorePreset} pts
                      </button>
                    ))}
                  </div>
                </div>
              </form>
            </div>
          )}

          {/* ==================== COORDINATOR TEACHER SUBJECT CODES & LIVE CONCURRENCY MONITOR (AUTHORIZED FOR R99 ONLY) ==================== */}
          {isMasterAdmin && isManageTeachersOpen && (
            <div className="bg-white rounded-[28px] p-6 shadow-[0_16px_40px_rgba(25,57,124,0.18)] border-2 border-[#3878f2] animate-dropdown-pop">
              <div className="flex items-center justify-between gap-4 pb-4 mb-4 border-b border-slate-100">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-[#19397c] text-[#ffcb39] flex items-center justify-center shadow-sm">
                    <KeyRound className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-display font-extrabold text-slate-900 text-lg">
                      Multi-Teacher Subject Codes &amp; Live Concurrency Monitor
                    </h3>
                    <p className="text-xs text-slate-500">
                      Click any teacher below to inspect their live grade sheet &amp; dashboard in real-time (Read-Only Coordinator View for {COORDINATOR_NAME}).
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsManageTeachersOpen(false)}
                  className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Active Subject Codes Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {subjects.map((subj) => {
                  const isCurrent = subj.id === activeSubject.id;
                  let gradedStudentsCount = 0;
                  for (const st of students) {
                    const sc = getStudentSubjectScores(st, subj, subjectGrades);
                    const stStats = getDynamicStudentStats(st, subj, sc);
                    if (
                      stStats.validCount > 0 ||
                      stStats.absentCount > 0 ||
                      stStats.pendingCount > 0
                    ) {
                      gradedStudentsCount++;
                    }
                  }

                  return (
                    <button
                      key={subj.id}
                      type="button"
                      onClick={() => {
                        setCurrentSubjectId(subj.id);
                        setFeedbackBanner({
                          message: `Now monitoring ${subj.subjectName} — ${subj.teacherName} (Code: ${subj.teacherCode}) in real time.`,
                        });
                      }}
                      className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer flex items-center justify-between gap-3 ${
                        isCurrent
                          ? 'bg-[#3878f2]/10 border-[#3878f2] ring-2 ring-[#3878f2]/30 shadow-xs'
                          : 'bg-slate-50 hover:bg-slate-100 border-slate-200'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="font-display font-extrabold text-sm text-slate-900 truncate">
                            {subj.subjectName}
                          </p>
                          {gradedStudentsCount > 0 && (
                            <span className="px-2 py-0.5 rounded-full bg-[#43be80]/20 text-[#1b7a49] font-mono font-bold text-[10px]">
                              {gradedStudentsCount} Active
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 truncate mt-0.5">
                          {subj.teacherName} · {subj.columns.length} Evals
                        </p>
                      </div>
                      <span className="px-2.5 py-1 rounded-xl bg-[#19397c] text-[#ffcb39] font-mono font-extrabold text-xs shrink-0">
                        Code: {subj.teacherCode}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <span className="flex items-center gap-2 font-medium text-[#19397c]">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#43be80] animate-ping" />
                  <span>
                    Currently Watching: <strong>{activeSubject.subjectName}</strong> ({activeSubject.teacherName} · Code: {activeSubject.teacherCode})
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    exportSubjectGradebookCsv(activeSubject, students, subjectGrades);
                    setFeedbackBanner({
                      message: `Exported ${activeSubject.subjectName} (${activeSubject.teacherName}) Excel/CSV report (${students.length} students).`,
                    });
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#43be80] hover:bg-[#36a86e] text-white font-display font-bold text-xs shadow-xs cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download {activeSubject.subjectName} Excel (CSV)</span>
                </button>
              </div>
            </div>
          )}

          {/* ==================== ADD / EDIT STUDENT FORM PANEL (DYNAMIC COLUMNS) ==================== */}
          {isFormOpen && (
            <div className="bg-white rounded-[28px] p-6 shadow-[0_16px_40px_rgba(25,57,124,0.16)] border-2 border-[#3878f2]">
              <div className="flex items-center justify-between gap-4 pb-4 mb-5 border-b border-slate-100">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#3878f2] to-[#43be80] text-white flex items-center justify-center shadow-sm">
                    {editingStudentId ? (
                      <Pencil className="w-5 h-5" />
                    ) : (
                      <UserPlus className="w-5 h-5" />
                    )}
                  </div>
                  <div>
                    <h3 className="font-display font-extrabold text-slate-900 text-lg">
                      {editingStudentId
                        ? `Edit Student Grades — ${activeSubject.subjectName}`
                        : `Add New Student — ${activeSubject.subjectName}`}
                    </h3>
                    <p className="text-xs text-slate-500">
                      Changes immediately update the {activeSubject.subjectName} Table, Teacher Dashboard &amp; Student Portal.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setIsFormOpen(false);
                    setEditingStudentId(null);
                    setFormError('');
                  }}
                  className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {formError && (
                <div className="mb-4 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                {/* Student Name */}
                <div className="md:col-span-5">
                  <label className="block text-xs font-display font-bold text-slate-700 mb-1.5">
                    Student Full Name *
                  </label>
                  <input
                    ref={nameInputRef}
                    type="text"
                    value={formState.name}
                    onChange={(e) =>
                      setFormState((prev) => ({ ...prev, name: e.target.value }))
                    }
                    placeholder="e.g. Omar Khaled Mahmoud"
                    className="w-full h-11 rounded-xl bg-slate-50 focus:bg-white px-3.5 text-sm font-medium text-slate-900 border border-slate-200 focus:border-[#3878f2] outline-none"
                  />
                </div>

                {/* Student Unique Code */}
                <div className="md:col-span-4">
                  <label className="block text-xs font-display font-bold text-slate-700 mb-1.5">
                    Unique Student Code *
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={formState.code}
                      onChange={(e) =>
                        setFormState((prev) => ({
                          ...prev,
                          code: e.target.value.toUpperCase(),
                        }))
                      }
                      placeholder="e.g. EM41"
                      className="w-full h-11 rounded-xl bg-slate-50 focus:bg-white px-3.5 text-sm font-mono font-bold text-slate-900 uppercase border border-slate-200 focus:border-[#3878f2] outline-none"
                    />
                    <button
                      type="button"
                      onClick={generateUniqueCode}
                      className="h-11 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-display font-bold whitespace-nowrap cursor-pointer"
                    >
                      Auto Code
                    </button>
                  </div>
                </div>

                {/* Class Group */}
                <div className="md:col-span-3">
                  <label className="block text-xs font-display font-bold text-slate-700 mb-1.5">
                    Class Group
                  </label>
                  <div className="grid grid-cols-2 gap-2 h-11 bg-slate-100 p-1 rounded-xl">
                    {(['8A', '8B'] as const).map((cls) => (
                      <button
                        key={cls}
                        type="button"
                        onClick={() =>
                          setFormState((prev) => ({ ...prev, classGroup: cls }))
                        }
                        className={`rounded-lg font-display font-bold text-xs transition-all cursor-pointer ${
                          formState.classGroup === cls
                            ? 'bg-[#3878f2] text-white shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Class {cls}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Dynamic Evaluations Inputs for all columns in activeSubject.columns */}
              <div className="mt-4 pt-4 border-t border-slate-100">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <span className="text-xs font-display font-bold text-slate-700">
                    {activeSubject.subjectName} Evaluation Grades (Enter 0–20, &apos;Abs&apos; for Absent, &apos;..&apos; for Pending, or leave empty)
                  </span>
                  {isMainSubject && (
                    <button
                      type="button"
                      onClick={() => setShowExtraFormCols((prev) => !prev)}
                      className="text-xs font-display font-semibold text-[#3878f2] hover:underline cursor-pointer"
                    >
                      {showExtraFormCols
                        ? 'Hide Extra CSV Columns'
                        : '+ Show Extra CSV Columns'}
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {activeSubject.columns.map((col) => {
                    const currentVal = formState.dynamicScores[col.id] ?? '';
                    const colMax = col.maxScore > 0 ? col.maxScore : 20;
                    const numericPresets = Array.from(
                      new Set([
                        String(colMax),
                        String(Math.round(colMax * 0.95)),
                        String(Math.round(colMax * 0.9)),
                        String(Math.round(colMax * 0.75)),
                      ])
                    );
                    return (
                      <div
                        key={col.id}
                        className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80"
                      >
                        <label className="block text-xs font-display font-bold text-slate-700 mb-1.5">
                          {col.label} (Max {colMax} pts)
                        </label>
                        <input
                          type="text"
                          value={currentVal}
                          onChange={(e) =>
                            setFormState((prev) => ({
                              ...prev,
                              dynamicScores: {
                                ...prev.dynamicScores,
                                [col.id]: e.target.value,
                              },
                            }))
                          }
                          placeholder={`0 - ${colMax} or Abs`}
                          className="w-full h-10 rounded-xl bg-white px-3 text-sm font-mono font-bold text-slate-900 border border-slate-200 focus:border-[#3878f2] outline-none mb-2"
                        />
                        {/* Quick Grade Presets */}
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {[...numericPresets, 'Abs', '..'].map((preset) => (
                            <button
                              key={preset}
                              type="button"
                              onClick={() =>
                                setFormState((prev) => ({
                                  ...prev,
                                  dynamicScores: {
                                    ...prev.dynamicScores,
                                    [col.id]: preset,
                                  },
                                }))
                              }
                              className={`px-2 py-0.5 rounded-md text-[11px] font-mono font-bold border transition-colors cursor-pointer ${
                                currentVal === preset
                                  ? 'bg-[#3878f2] text-white border-[#3878f2]'
                                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                              }`}
                            >
                              {preset}
                            </button>
                          ))}
                          <button
                            type="button"
                            onClick={() =>
                              setFormState((prev) => ({
                                ...prev,
                                dynamicScores: {
                                  ...prev.dynamicScores,
                                  [col.id]: '',
                                },
                              }))
                            }
                            className="px-2 py-0.5 rounded-md text-[11px] font-sans text-slate-400 hover:text-slate-700 cursor-pointer ml-auto"
                          >
                            Clear
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Optional Extra CSV Columns */}
                {showExtraFormCols && isMainSubject && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-3 pt-3 border-t border-slate-100">
                    {(
                      [
                        { key: 'monthExam1', label: 'Month Exam 1' },
                        { key: 'eval1', label: 'Evaluation 1' },
                        { key: 'eval5', label: 'Evaluation 5' },
                        { key: 'monthExam2', label: 'Month Exam 2' },
                      ] as const
                    ).map((field) => (
                      <div key={field.key}>
                        <label className="block text-[11px] font-display font-semibold text-slate-600 mb-1">
                          {field.label}
                        </label>
                        <input
                          type="text"
                          value={formState[field.key]}
                          onChange={(e) =>
                            setFormState((prev) => ({
                              ...prev,
                              [field.key]: e.target.value,
                            }))
                          }
                          placeholder="-"
                          className="w-full h-9 rounded-xl bg-slate-50 focus:bg-white px-3 text-xs font-mono font-bold text-slate-800 border border-slate-200 focus:border-[#3878f2] outline-none"
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Form Footer Buttons */}
              <div className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setIsFormOpen(false);
                    setEditingStudentId(null);
                    setFormError('');
                  }}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-display font-bold text-xs cursor-pointer"
                >
                  Cancel
                </button>

                {!editingStudentId && (
                  <button
                    type="button"
                    onClick={() => handleSaveStudent(true)}
                    className="px-5 py-2.5 rounded-xl bg-[#43be80] hover:bg-[#38a86f] text-white font-display font-bold text-xs shadow-sm flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Save &amp; Add Another Student</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => handleSaveStudent(false)}
                  className="px-6 py-2.5 rounded-xl bg-[#3878f2] hover:bg-[#2753ac] text-white font-display font-bold text-xs shadow-md flex items-center gap-1.5 cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>{editingStudentId ? 'Save Changes' : 'Save Student'}</span>
                </button>
              </div>
            </div>
          )}

          {/* ==================== VIEW 1: STUDENTS DATA TABLE (100% ENGLISH + DYNAMIC COLUMNS) ==================== */}
          {activeTab === 'table' ? (
            <div
              key={`table_${activeSubject.id}`}
              className="flex-1 bg-white rounded-[28px] p-5 sm:p-6 shadow-[0_14px_40px_rgba(25,57,124,0.12)] flex flex-col gap-5 animate-smooth-enter"
            >
              {/* Table Header Action Bar */}
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h3 className="font-display font-extrabold text-slate-900 text-lg sm:text-xl flex flex-wrap items-center gap-2">
                    <span>
                      {activeSubject.subjectName} ({activeSubject.teacherName}) — Students Grade Sheet
                    </span>
                    <span className="text-xs font-mono font-bold px-2.5 py-1 rounded-lg bg-[#3878f2]/10 text-[#3878f2]">
                      {filteredStudents.length} / {students.length} Shown
                    </span>
                    <span className="text-xs font-mono font-bold px-2.5 py-1 rounded-lg bg-[#43be80]/15 text-[#1b7a49]">
                      {activeSubject.columns.length} Evaluations
                    </span>
                    {isCoordinator && (
                      <span className="text-xs font-mono font-extrabold px-2.5 py-1 rounded-lg bg-[#19397c] text-[#ffcb39]">
                        Read-Only Live Monitor
                      </span>
                    )}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {isCoordinator
                      ? `Live concurrency view for ${COORDINATOR_NAME}: Any grade entered by ${activeSubject.teacherName} updates here in real time.`
                      : "Click + Add Evaluate to add new assessment columns, or click any student's row to enter grades."}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  {isCoordinator ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setIsManageTeachersOpen((prev) => !prev)}
                        className="px-4 sm:px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#19397c] to-[#3878f2] hover:brightness-105 text-white font-display font-extrabold text-xs sm:text-sm shadow-sm flex items-center gap-2 cursor-pointer"
                      >
                        <KeyRound className="w-4 h-4 text-[#ffcb39]" />
                        <span>Teacher Subject Codes ({subjects.length})</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          exportSubjectGradebookCsv(activeSubject, students, subjectGrades);
                          setFeedbackBanner({
                            message: `Exported ${activeSubject.subjectName} (${activeSubject.teacherName}) Excel/CSV report (${students.length} students).`,
                          });
                        }}
                        className="px-4 sm:px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#43be80] to-[#2ebd9c] hover:brightness-105 text-white font-display font-bold text-xs sm:text-sm shadow-[0_8px_20px_rgba(67,190,128,0.35)] flex items-center gap-2 cursor-pointer"
                      >
                        <Download className="w-4 h-4" />
                        <span>Export {activeSubject.subjectName} CSV Backup</span>
                      </button>
                    </>
                  ) : (
                    <>
                      {/* PROMINENT "+ Add Evaluate" BUTTON */}
                      <button
                        type="button"
                        onClick={openAddEvalModal}
                        className="px-4 sm:px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#fe7d41] to-[#ffcb39] hover:brightness-105 text-[#19397c] font-display font-extrabold text-xs sm:text-sm shadow-[0_8px_20px_rgba(254,125,65,0.32)] flex items-center gap-2 cursor-pointer active:scale-[0.99]"
                      >
                        <Columns3 className="w-4 h-4 stroke-[2.3]" />
                        <span>+ Add Evaluate</span>
                      </button>

                      <button
                        type="button"
                        onClick={openAddForm}
                        className="px-4 sm:px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#43be80] to-[#2ebd9c] hover:brightness-105 text-white font-display font-bold text-xs sm:text-sm shadow-[0_8px_20px_rgba(67,190,128,0.35)] flex items-center gap-2 cursor-pointer active:scale-[0.99]"
                      >
                        <UserPlus className="w-4 h-4" />
                        <span>+ Add Student</span>
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* Shared Filtration Bar */}
              {renderFiltrationToolbar(true)}

              {/* Table Data Grid (2D Sticky: Frozen Top Header + Frozen Left Student Name & Code) */}
              <div className="overflow-auto max-h-[72vh] rounded-2xl border border-slate-200/90 bg-white relative scroll-pt-16 scroll-pl-[235px] sm:scroll-pl-[350px] gradebook-table-scroll">
                <table className="w-full text-left border-separate border-spacing-0">
                  <thead>
                    <tr className="bg-[#19397c] text-white text-xs font-display">
                      <th className="sticky top-0 z-30 py-3.5 px-3 text-center font-semibold whitespace-nowrap bg-[#19397c] border-b border-white/15">
                        #
                      </th>
                      <th className="sticky top-0 z-30 py-3.5 px-3 font-semibold whitespace-nowrap bg-[#19397c] border-b border-white/15">
                        Class
                      </th>
                      <th className="sticky top-0 left-0 z-40 w-[155px] min-w-[155px] max-w-[155px] sm:w-[260px] sm:min-w-[260px] sm:max-w-[260px] py-3.5 px-3.5 font-semibold whitespace-nowrap bg-[#19397c] border-b border-white/15 border-r border-white/10">
                        Student Name
                      </th>
                      <th className="sticky top-0 left-[155px] sm:left-[260px] z-40 w-[76px] min-w-[76px] sm:w-[84px] sm:min-w-[84px] py-3.5 px-3 text-center font-semibold whitespace-nowrap bg-[#19397c] border-b border-white/15 border-r border-white/20 shadow-[4px_0_10px_-2px_rgba(15,23,42,0.28)]">
                        Code
                      </th>
                      {showAllCsvColumns && isMainSubject && (
                        <th className="sticky top-0 z-30 py-3.5 px-2.5 text-center font-medium text-white/80 whitespace-nowrap bg-[#19397c] border-b border-white/15">
                          Month Exam 1
                        </th>
                      )}
                      {showAllCsvColumns && isMainSubject && (
                        <th className="sticky top-0 z-30 py-3.5 px-2.5 text-center font-medium text-white/80 whitespace-nowrap bg-[#19397c] border-b border-white/15">
                          Eval 1
                        </th>
                      )}
                      {activeSubject.columns.map((col, colIdx) => {
                        const headerTheme =
                          BAR_PALETTE[colIdx % BAR_PALETTE.length];
                        const colMax = col.maxScore > 0 ? col.maxScore : 20;
                        const isEditingLabel =
                          !isCoordinator && editingColLabel?.colId === col.id;
                        const isEditingMax =
                          !isCoordinator && editingColMax?.colId === col.id;
                        return (
                          <th
                            key={col.id}
                            className={`sticky top-0 z-30 py-3 px-3.5 text-center font-extrabold whitespace-nowrap border-b border-black/10 transition-all duration-300 ${headerTheme.thClass}`}
                          >
                            <div className="flex flex-col items-center justify-center gap-0.5">
                              <div className="inline-flex items-center justify-center gap-1.5">
                                {isEditingLabel ? (
                                  <input
                                    type="text"
                                    autoFocus
                                    maxLength={40}
                                    value={editingColLabel.value}
                                    onFocus={(e) => e.currentTarget.select()}
                                    onChange={(e) =>
                                      setEditingColLabel({
                                        colId: col.id,
                                        value: e.target.value,
                                      })
                                    }
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') {
                                        e.preventDefault();
                                        handleCommitColumnLabel(
                                          col.id,
                                          col.label,
                                          editingColLabel.value
                                        );
                                      } else if (e.key === 'Escape') {
                                        setEditingColLabel(null);
                                      }
                                    }}
                                    onBlur={() =>
                                      handleCommitColumnLabel(
                                        col.id,
                                        col.label,
                                        editingColLabel.value
                                      )
                                    }
                                    className="w-28 h-6 rounded bg-white text-[#19397c] px-1.5 text-center font-display text-xs font-extrabold outline-none border border-[#19397c] shadow-xs"
                                  />
                                ) : (
                                  <button
                                    type="button"
                                    disabled={isCoordinator}
                                    onClick={() => {
                                      if (!isCoordinator) {
                                        setEditingColLabel({
                                          colId: col.id,
                                          value: col.label,
                                        });
                                      }
                                    }}
                                    title={
                                      isCoordinator
                                        ? col.label
                                        : `Click to rename "${col.label}"`
                                    }
                                    className={`inline-flex items-center gap-1 tracking-wide rounded px-1 py-0.2 transition-colors ${
                                      isCoordinator
                                        ? 'cursor-default'
                                        : 'hover:bg-black/15 cursor-pointer'
                                    }`}
                                  >
                                    <span>{col.label}</span>
                                    {!isCoordinator && (
                                      <Pencil className="w-2.5 h-2.5 opacity-60 hover:opacity-100 shrink-0" />
                                    )}
                                  </button>
                                )}

                                {!isCoordinator &&
                                  activeSubject.columns.length > 1 &&
                                  (confirmDeleteColId === col.id ? (
                                    <span className="inline-flex items-center gap-1 bg-rose-600 text-white px-1.5 py-0.5 rounded text-[10px]">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleDeleteColumn(col.id, col.label)
                                        }
                                        className="font-bold underline cursor-pointer"
                                      >
                                        Del
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setConfirmDeleteColId(null)}
                                        className="opacity-80 cursor-pointer"
                                      >
                                        ×
                                      </button>
                                    </span>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteColId(col.id)}
                                      title={`Remove ${col.label} column`}
                                      className={`transition-colors cursor-pointer ${headerTheme.deleteBtnClass}`}
                                    >
                                      <X className="w-3.5 h-3.5 stroke-[2.5]" />
                                    </button>
                                  ))}
                              </div>

                              {/* Editable or Read-Only Max Score Badge */}
                              {isEditingMax ? (
                                <input
                                  type="number"
                                  min="1"
                                  max="10000"
                                  step="any"
                                  autoFocus
                                  value={editingColMax.value}
                                  onFocus={(e) => e.currentTarget.select()}
                                  onChange={(e) =>
                                    setEditingColMax({
                                      colId: col.id,
                                      value: e.target.value,
                                    })
                                  }
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      e.preventDefault();
                                      handleCommitColumnMaxScore(
                                        col.id,
                                        col.label,
                                        editingColMax.value
                                      );
                                    } else if (e.key === 'Escape') {
                                      setEditingColMax(null);
                                    }
                                  }}
                                  onBlur={() =>
                                    handleCommitColumnMaxScore(
                                      col.id,
                                      col.label,
                                      editingColMax.value
                                    )
                                  }
                                  className="w-14 h-5 rounded bg-white text-[#19397c] text-center font-mono text-[10px] font-extrabold outline-none border border-[#19397c]"
                                />
                              ) : (
                                <button
                                  type="button"
                                  disabled={isCoordinator}
                                  onClick={() => {
                                    if (!isCoordinator) {
                                      setEditingColMax({
                                        colId: col.id,
                                        value: String(colMax),
                                      });
                                    }
                                  }}
                                  title={
                                    isCoordinator
                                      ? `Max Score: ${colMax} pts`
                                      : `Click to change Max Score for ${col.label} (Currently ${colMax} pts)`
                                  }
                                  className={`font-mono text-[10px] font-bold px-2 py-0.2 rounded-full bg-black/15 text-current opacity-90 ${
                                    isCoordinator
                                      ? 'cursor-default'
                                      : 'hover:bg-black/25 hover:opacity-100 cursor-pointer'
                                  }`}
                                >
                                  Max: {colMax}
                                </button>
                              )}
                            </div>
                          </th>
                        );
                      })}
                      {showAllCsvColumns && isMainSubject && (
                        <th className="sticky top-0 z-30 py-3.5 px-2.5 text-center font-medium text-white/80 whitespace-nowrap bg-[#19397c] border-b border-white/15">
                          Eval 5
                        </th>
                      )}
                      {showAllCsvColumns && isMainSubject && (
                        <th className="sticky top-0 z-30 py-3.5 px-2.5 text-center font-medium text-white/80 whitespace-nowrap bg-[#19397c] border-b border-white/15">
                          Month Exam 2
                        </th>
                      )}
                      <th className="sticky top-0 z-30 py-3.5 px-3.5 text-center font-extrabold bg-[#0f2557] text-[#ffcb39] border-l border-white/20 border-b border-white/15 whitespace-nowrap">
                        Total
                      </th>
                      {!isCoordinator && (
                        <th className="sticky top-0 z-30 py-3.5 px-3.5 text-center font-semibold bg-[#19397c] border-b border-white/15 whitespace-nowrap">
                          Actions
                        </th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="text-sm [&_td]:border-b [&_td]:border-slate-100 [&_tr:last-child_td]:border-b-0">
                    {filteredStudents.length === 0 ? (
                      <tr>
                        <td
                          colSpan={
                            activeSubject.columns.length +
                            (showAllCsvColumns && isMainSubject ? 10 : isCoordinator ? 5 : 6)
                          }
                          className="py-12 text-center text-slate-400 bg-white"
                        >
                          No matching student records found for this filter.
                        </td>
                      </tr>
                    ) : (
                      filteredStudents.map((student) => {
                        const scoresMap = getScoresForStudent(student);
                        const stats = getStatsForStudent(student);
                        const isConfirmingDelete = confirmDeleteId === student.id;
                        return (
                          <tr
                            key={student.id}
                            className="bg-white hover:bg-[#f5f8fe] transition-colors group"
                          >
                            <td className="py-3 px-3 text-center font-mono tabular-nums text-xs text-slate-500">
                              {student.serialNumber}
                            </td>
                            <td className="py-3 px-3 whitespace-nowrap">
                              <span
                                className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-mono font-bold ${
                                  student.classGroup === '8A'
                                    ? 'bg-[#3878f2]/12 text-[#2753ac]'
                                    : 'bg-[#43be80]/15 text-[#1b7a49]'
                                }`}
                              >
                                {student.classGroup}
                              </span>
                            </td>
                            <td className="sticky left-0 z-20 w-[155px] min-w-[155px] max-w-[155px] sm:w-[260px] sm:min-w-[260px] sm:max-w-[260px] py-3 px-3.5 font-medium text-slate-800 whitespace-nowrap select-text bg-white group-hover:bg-[#f5f8fe] transition-colors border-r border-slate-100">
                              <div className="flex items-center gap-1.5 min-w-0 w-full" title={student.name}>
                                <span className="truncate">{student.name}</span>
                                {student.isCustom && (
                                  <span className="shrink-0 text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-[#43be80]/15 text-[#1b7a49]">
                                    NEW
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="sticky left-[155px] sm:left-[260px] z-20 w-[76px] min-w-[76px] sm:w-[84px] sm:min-w-[84px] py-3 px-3 text-center whitespace-nowrap bg-white group-hover:bg-[#f5f8fe] transition-colors border-r border-slate-200/90 shadow-[4px_0_10px_-2px_rgba(15,23,42,0.08)]">
                              <span className="font-mono font-bold text-xs px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 select-text">
                                {student.code}
                              </span>
                            </td>
                            {showAllCsvColumns && isMainSubject && (
                              <td className="py-3 px-2.5 text-center">
                                {renderCsvCell(student.monthExam1)}
                              </td>
                            )}
                            {showAllCsvColumns && isMainSubject && (
                              <td className="py-3 px-2.5 text-center">
                                {renderCsvCell(student.eval1)}
                              </td>
                            )}
                            {activeSubject.columns.map((col) => {
                              const currentVal = (scoresMap[col.id] ?? '').trim();
                              const isEditingInline =
                                !isCoordinator &&
                                inlineEditCell?.studentId === student.id &&
                                inlineEditCell?.columnId === col.id;

                              return (
                                <td
                                  key={col.id}
                                  onClick={() => {
                                    if (!isCoordinator && !isEditingInline) {
                                      setInlineEditCell({
                                        studentId: student.id,
                                        columnId: col.id,
                                        value: isAbsent(currentVal)
                                          ? 'Abs'
                                          : currentVal,
                                      });
                                    }
                                  }}
                                  title={
                                    isCoordinator
                                      ? `${student.name} · ${col.label} (Live Read-Only View)`
                                      : `Click to enter or clear ${student.name}'s ${col.label} grade`
                                  }
                                  className={`py-2.5 px-2.5 text-center bg-slate-50/60 transition-colors relative group/cell ${
                                    isCoordinator
                                      ? 'cursor-default'
                                      : 'hover:bg-[#3878f2]/10 cursor-pointer'
                                  }`}
                                >
                                  {isEditingInline ? (
                                    <div
                                      className="inline-flex items-center gap-1"
                                      onClick={(e) => e.stopPropagation()}
                                    >
                                      <input
                                        type="text"
                                        autoFocus
                                        value={inlineEditCell.value}
                                        onFocus={(e) => {
                                          e.currentTarget.select();
                                          e.currentTarget.scrollIntoView({
                                            block: 'nearest',
                                            behavior: 'smooth',
                                          });
                                        }}
                                        onChange={(e) =>
                                          setInlineEditCell((prev) =>
                                            prev
                                              ? { ...prev, value: e.target.value }
                                              : null
                                          )
                                        }
                                        onKeyDown={(e) => {
                                          if (e.key === 'Enter' || e.key === 'ArrowDown') {
                                            e.preventDefault();
                                            e.stopPropagation();
                                            handleCommitInlineCell(
                                              student,
                                              col.id,
                                              col.label,
                                              inlineEditCell.value,
                                              'down',
                                              col.maxScore || 20
                                            );
                                          } else if (e.key === 'ArrowUp') {
                                            e.preventDefault();
                                            e.stopPropagation();
                                            handleCommitInlineCell(
                                              student,
                                              col.id,
                                              col.label,
                                              inlineEditCell.value,
                                              'up',
                                              col.maxScore || 20
                                            );
                                          } else if (e.key === 'Escape') {
                                            e.preventDefault();
                                            e.stopPropagation();
                                            isNavigatingCellRef.current = true;
                                            setInlineEditCell(null);
                                            setTimeout(() => {
                                              isNavigatingCellRef.current = false;
                                            }, 60);
                                          }
                                        }}
                                        onBlur={() => {
                                          if (isNavigatingCellRef.current) return;
                                          handleCommitInlineCell(
                                            student,
                                            col.id,
                                            col.label,
                                            inlineEditCell.value,
                                            'none',
                                            col.maxScore || 20
                                          );
                                        }}
                                        placeholder={`0-${col.maxScore || 20}`}
                                        className="w-16 h-8 rounded-lg bg-white px-2 text-center font-mono font-bold text-xs text-slate-900 border-2 border-[#3878f2] ring-4 ring-[#3878f2]/15 outline-none shadow-sm"
                                      />
                                    </div>
                                  ) : (
                                    <div className="inline-flex items-center justify-center gap-1 min-w-[54px]">
                                      {renderCsvCell(
                                        currentVal,
                                        true,
                                        col.maxScore || 20
                                      )}
                                      {!isCoordinator && currentVal && (
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            handleCommitInlineCell(
                                              student,
                                              col.id,
                                              col.label,
                                              '',
                                              'none',
                                              col.maxScore || 20
                                            );
                                          }}
                                          title={`Clear ${col.label} grade`}
                                          className="opacity-0 group-hover/cell:opacity-100 w-4 h-4 rounded-full bg-rose-100 hover:bg-rose-500 text-rose-600 hover:text-white inline-flex items-center justify-center text-[10px] font-bold transition-all cursor-pointer"
                                        >
                                          ×
                                        </button>
                                      )}
                                    </div>
                                  )}
                                </td>
                              );
                            })}
                            {showAllCsvColumns && isMainSubject && (
                              <td className="py-3 px-2.5 text-center">
                                {renderCsvCell(student.eval5)}
                              </td>
                            )}
                            {showAllCsvColumns && isMainSubject && (
                              <td className="py-3 px-2.5 text-center">
                                {renderCsvCell(student.monthExam2)}
                              </td>
                            )}
                            <td className="py-3 px-3.5 text-center font-mono tabular-nums font-extrabold text-slate-900 bg-[#ffcb39]/12 whitespace-nowrap">
                              {stats.validCount > 0 ? (
                                <span>
                                  {stats.total}
                                  <span className="text-[11px] font-normal text-slate-400">
                                    /{stats.maxPossible}
                                  </span>
                                </span>
                              ) : (
                                <span className="text-slate-300">-</span>
                              )}
                            </td>
                            {!isCoordinator && (
                              <td className="py-2.5 px-3 text-center whitespace-nowrap">
                                {isConfirmingDelete ? (
                                  <div className="inline-flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteStudent(student)}
                                      className="px-2 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-display font-bold cursor-pointer"
                                    >
                                      Delete
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteId(null)}
                                      className="px-2 py-1 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-700 text-[11px] font-display font-semibold cursor-pointer"
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                ) : (
                                  <div className="inline-flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => openEditForm(student)}
                                      title="Edit student or grades"
                                      className="p-1.5 rounded-lg bg-slate-100 hover:bg-[#3878f2] text-slate-600 hover:text-white transition-colors cursor-pointer"
                                    >
                                      <Pencil className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteId(student.id)}
                                      title="Delete student"
                                      className="p-1.5 rounded-lg bg-slate-100 hover:bg-rose-500 text-slate-600 hover:text-white transition-colors cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                )}
                              </td>
                            )}
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Footer Legend (100% English) */}
              <div className="flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500 pt-1">
                <div className="flex flex-wrap items-center gap-4">
                  <span>
                    Showing{' '}
                    <strong className="text-slate-800 font-mono">
                      {filteredStudents.length}
                    </strong>{' '}
                    of <strong className="text-slate-800 font-mono">{students.length}</strong>{' '}
                    saved students
                  </span>
                  <span>·</span>
                  <span>
                    <strong className="text-[#d95316] font-mono">Abs</strong> = Absent
                  </span>
                  <span>·</span>
                  <span>
                    <strong className="text-[#8f6400] font-mono">..</strong> = Pending entry
                  </span>
                </div>
                <span className="font-mono text-[#21965b] font-semibold">
                  {isCoordinator
                    ? 'Real-Time Concurrency Stream Active (Read-Only)'
                    : 'Auto-saved to Cloud & Synced with Student Portal'}
                </span>
              </div>
            </div>
          ) : (
            /* ==================== VIEW 2: REAL-TIME INTERACTIVE DASHBOARD (DYNAMIC FOR ALL COLUMNS) ==================== */
            <div
              key={`dashboard_${activeSubject.id}`}
              className="flex-1 flex flex-col gap-6 animate-smooth-enter"
            >
              {/* Dashboard Filtration & Controls Bar */}
              <div
                className={`bg-white rounded-[28px] p-5 shadow-[0_10px_30px_rgba(25,57,124,0.08)] flex flex-col gap-3.5 transition-all duration-300 ${
                  hasActiveFilters ? 'ring-2 ring-[#3878f2]/35 filter-active-glow' : ''
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-display font-extrabold text-slate-900 text-base sm:text-lg flex items-center gap-2">
                      <Sparkles className="w-5 h-5 text-[#ffcb39]" />
                      <span>
                        {activeSubject.subjectName} ({activeSubject.teacherName}) — Live Dashboard Filtration &amp; Controls
                      </span>
                    </h3>
                    <p className="text-xs text-slate-500">
                      {isCoordinator
                        ? `Live read-only analytics for ${activeSubject.subjectName}. Any grade entered by ${activeSubject.teacherName} updates these charts immediately.`
                        : 'Filter the entire dashboard by class or student case, or add a new evaluation column right here.'}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {isCoordinator ? (
                      <>
                        <button
                          type="button"
                          onClick={() => setIsManageTeachersOpen((prev) => !prev)}
                          className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#19397c] to-[#3878f2] text-white font-display font-extrabold text-xs shadow-sm flex items-center gap-1.5 cursor-pointer"
                        >
                          <KeyRound className="w-3.5 h-3.5 text-[#ffcb39]" />
                          <span>Teacher Subject Codes ({subjects.length})</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            exportSubjectGradebookCsv(activeSubject, students, subjectGrades);
                            setFeedbackBanner({
                              message: `Exported ${activeSubject.subjectName} (${activeSubject.teacherName}) Excel/CSV report (${students.length} students).`,
                            });
                          }}
                          className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#43be80] to-[#2ebd9c] text-white font-display font-bold text-xs shadow-sm flex items-center gap-1.5 cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Export {activeSubject.subjectName} CSV Backup</span>
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={openAddEvalModal}
                          className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#fe7d41] to-[#ffcb39] text-[#19397c] font-display font-extrabold text-xs shadow-sm flex items-center gap-1.5 cursor-pointer"
                        >
                          <Columns3 className="w-3.5 h-3.5" />
                          <span>+ Add Evaluate</span>
                        </button>
                        <button
                          type="button"
                          onClick={openAddForm}
                          className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#43be80] to-[#2ebd9c] text-white font-display font-bold text-xs shadow-sm flex items-center gap-1.5 cursor-pointer"
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                          <span>+ Add Student</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>
                {renderFiltrationToolbar(false)}
              </div>

              {/* Top Row of Charts: HORIZONTAL BAR CHARTS (100% English) */}
              <div
                key={`top_charts_${filterTransitionKey}`}
                className="grid grid-cols-1 xl:grid-cols-12 gap-6 animate-smooth-enter"
              >
                {/* Left Card (5 cols): Evaluations Summary HORIZONTAL BAR CHART (Dynamic for all columns) */}
                <div className="xl:col-span-5 bg-white rounded-[28px] p-6 shadow-[0_10px_30px_rgba(25,57,124,0.07)] flex flex-col justify-between dashboard-card-smooth border border-slate-100">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <h3 className="font-display font-bold text-slate-900 text-lg">
                        Evaluations Summary (Bar Chart)
                      </h3>
                      <span className="text-xs font-mono text-[#3878f2] font-semibold">
                        Out of 20 pts
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mb-5">
                      Horizontal bar comparison across all {activeSubject.columns.length} evaluations in {activeSubject.subjectName}
                    </p>
                  </div>

                  {/* Dynamic Horizontal Bars for every Evaluation Column in activeSubject */}
                  <div className="flex-1 flex flex-col justify-center gap-4 p-4 bg-slate-50/80 rounded-2xl border border-slate-100">
                    {kpiMetrics.columnSummaries.map((item, idx) => {
                      const widthPercent =
                        item.avg > 0
                          ? Math.min(
                              100,
                              Math.max((item.avg / item.maxScore) * 100, 10)
                            )
                          : 3;
                      return (
                        <div
                          key={item.col.id}
                          style={{ animationDelay: `${idx * 55}ms` }}
                          className="space-y-2 animate-smooth-enter"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div>
                              <span className="font-display font-bold text-sm text-slate-800">
                                {item.palette.emoji} {item.col.label}
                              </span>
                              <span className="ml-2 text-[11px] font-mono text-slate-400">
                                ({item.graded} graded · {item.absent} Abs)
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              <span
                                className={`text-[11px] font-mono font-bold px-2 py-0.5 rounded-md ${item.palette.badgeColor}`}
                              >
                                {item.full} full ({item.maxScore})
                              </span>
                              <span className="font-mono tabular-nums font-extrabold text-sm text-slate-900">
                                {item.avg > 0 ? item.avg : '-'}
                                <span className="text-[11px] font-normal text-slate-400">
                                  /{item.maxScore}
                                </span>
                              </span>
                            </div>
                          </div>

                          {/* Horizontal Animated Bar Track */}
                          <div className="w-full h-9 bg-slate-200/75 rounded-xl p-1 flex items-center overflow-hidden">
                            <div
                              style={{
                                width: `${widthPercent}%`,
                                animationDelay: `${idx * 65}ms`,
                              }}
                              className={`h-full rounded-lg bg-gradient-to-r ${item.palette.gradient} animate-bar-grow-x bar-shimmer-effect flex items-center justify-end pr-2.5 shadow-xs`}
                            >
                              {item.avg > 0 && (
                                <span className="text-[11px] font-mono font-extrabold text-white drop-shadow-xs">
                                  {Math.round((item.avg / item.maxScore) * 100)}%
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Right Card (7 cols): Interactive Grade Distribution HORIZONTAL BAR CHART */}
                <div className="xl:col-span-7 bg-white rounded-[28px] p-6 shadow-[0_10px_30px_rgba(25,57,124,0.07)] flex flex-col justify-between dashboard-card-smooth border border-slate-100">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
                    <div>
                      <h3 className="font-display font-bold text-slate-900 text-lg">
                        Interactive Grade Distribution (Bar Chart)
                      </h3>
                      <p className="text-xs text-slate-500">
                        Click any horizontal bar to inspect the exact students in that grade bracket
                      </p>
                    </div>
                    {selectedBracket && (
                      <button
                        type="button"
                        onClick={() => setSelectedBracket(null)}
                        className="text-xs font-display font-semibold text-[#3878f2] hover:underline cursor-pointer self-start sm:self-auto"
                      >
                        Reset Bracket Selection
                      </button>
                    )}
                  </div>

                  {/* Horizontal Bars for Score Brackets */}
                  <div className="flex-1 flex flex-col justify-center gap-3.5 p-4 bg-slate-50/80 rounded-2xl border border-slate-100">
                    {distributionBrackets.map((b, bIdx) => {
                      const maxCount = Math.max(
                        ...distributionBrackets.map((x) => x.count),
                        1
                      );
                      const widthPct =
                        b.count > 0 ? Math.max((b.count / maxCount) * 100, 8) : 3;
                      const pctOfTotal =
                        dashboardScopeStudents.length > 0
                          ? Math.round((b.count / dashboardScopeStudents.length) * 100)
                          : 0;
                      const isSelected = selectedBracket === b.id;

                      return (
                        <button
                          key={b.id}
                          style={{ animationDelay: `${bIdx * 50}ms` }}
                          type="button"
                          onClick={() =>
                            setSelectedBracket((prev) => (prev === b.id ? null : b.id))
                          }
                          className={`w-full text-left p-2.5 rounded-xl transition-all duration-300 cursor-pointer focus:outline-none animate-smooth-enter ${
                            isSelected
                              ? 'bg-[#3878f2]/12 ring-2 ring-[#3878f2] scale-[1.01] shadow-xs'
                              : 'hover:bg-slate-200/60'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 mb-1.5">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="font-display font-bold text-xs sm:text-sm text-slate-800 truncate">
                                {b.label}
                              </span>
                              <span className="text-[11px] text-slate-400 hidden sm:inline">
                                · {b.sublabel}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <span
                                className={`text-[11px] font-mono font-bold px-2 py-0.5 rounded-md ${b.badgeBg}`}
                              >
                                {b.count} students ({pctOfTotal}%)
                              </span>
                            </div>
                          </div>

                          {/* Horizontal Bar Track */}
                          <div className="w-full h-7 bg-slate-200/75 rounded-lg p-1 flex items-center overflow-hidden">
                            <div
                              style={{
                                width: `${widthPct}%`,
                                animationDelay: `${bIdx * 55}ms`,
                              }}
                              className={`h-full rounded-md bg-gradient-to-r ${b.gradient} animate-bar-grow-x bar-shimmer-effect shadow-xs`}
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Selected Bracket Student Chips Preview */}
                  {selectedBracket && (
                    <div
                      key={`bracket_${selectedBracket}`}
                      className="mt-4 p-3.5 rounded-2xl bg-[#eef4ff] border border-[#3878f2]/25 overflow-hidden animate-smooth-enter"
                    >
                      <p className="text-xs font-display font-bold text-[#19397c] mb-2">
                        {
                          distributionBrackets.find((b) => b.id === selectedBracket)
                            ?.label
                        }{' '}
                        —{' '}
                        {
                          distributionBrackets.find((b) => b.id === selectedBracket)
                            ?.students.length
                        }{' '}
                        Students:
                      </p>
                      <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                        {distributionBrackets
                          .find((b) => b.id === selectedBracket)
                          ?.students.map((st, sIdx) => (
                            <button
                              key={st.id}
                              style={{ animationDelay: `${sIdx * 15}ms` }}
                              type="button"
                              onClick={() => {
                                setChartClassTab(st.classGroup);
                                setSelectedStudentId(st.id);
                              }}
                              className="text-xs bg-white hover:bg-[#3878f2] hover:text-white text-slate-700 font-medium px-2.5 py-1 rounded-lg border border-slate-200 transition-all hover:scale-105 cursor-pointer shadow-2xs animate-chip-spring"
                            >
                              {st.name}{' '}
                              <span className="font-mono opacity-75">({st.code})</span>
                            </button>
                          ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Bottom Full-Width Interactive Student-by-Student Chart with WIDER SPACING (Dynamic Columns) */}
              <div
                key={`bottom_chart_${filterTransitionKey}__${chartClassTab}__${chartMetric}`}
                className="bg-white rounded-[28px] p-6 shadow-[0_10px_30px_rgba(25,57,124,0.07)] flex flex-col gap-5 dashboard-card-smooth border border-slate-100 animate-smooth-enter"
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div>
                    <h3 className="font-display font-bold text-slate-900 text-lg flex items-center gap-2">
                      <TrendingUp className="w-5 h-5 text-[#3878f2]" />
                      <span>
                        Interactive Student-by-Student Chart (
                        {chartClassTab === 'ALL'
                          ? `All Classes · ${chartStudents.length} Students`
                          : `Class ${chartClassTab} · ${chartStudents.length} Students`}
                        )
                      </span>
                    </h3>
                    <p className="text-xs text-slate-500">
                      Generously spaced columns — scroll horizontally or click any student to inspect or edit their {activeSubject.subjectName} grades
                    </p>
                  </div>

                  {/* Controls for Student Chart */}
                  <div className="flex flex-wrap items-center gap-2.5">
                    {/* Class 8A vs Class 8B vs All Switch */}
                    <div className="inline-flex bg-slate-100 p-1 rounded-full">
                      {(['8A', '8B', 'ALL'] as const).map((cls) => (
                        <button
                          key={cls}
                          type="button"
                          onClick={() => {
                            setChartClassTab(cls);
                            const firstInClass =
                              cls === 'ALL'
                                ? filteredStudents[0]
                                : filteredStudents.find((s) => s.classGroup === cls);
                            if (firstInClass) setSelectedStudentId(firstInClass.id);
                          }}
                          className={`px-3.5 py-1.5 rounded-full text-xs font-display font-bold transition-all duration-300 cursor-pointer whitespace-nowrap ${
                            chartClassTab === cls
                              ? 'bg-gradient-to-r from-[#3878f2] to-[#43be80] text-white shadow-sm scale-[1.03]'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {cls === 'ALL'
                            ? `All Combined (${filteredStudents.length})`
                            : `Class ${cls}`}
                        </button>
                      ))}
                    </div>

                    {/* Dynamic Metric Selector */}
                    <div className="inline-flex flex-wrap bg-slate-100 p-1 rounded-2xl gap-1">
                      <button
                        type="button"
                        onClick={() => setChartMetric('GROUPED')}
                        className={`px-3 py-1.5 rounded-xl text-xs font-display font-semibold transition-all duration-300 cursor-pointer whitespace-nowrap ${
                          chartMetric === 'GROUPED'
                            ? 'bg-[#19397c] text-white shadow-sm scale-[1.02]'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        All Evals Grouped
                      </button>
                      {activeSubject.columns.map((col) => (
                        <button
                          key={col.id}
                          type="button"
                          onClick={() => setChartMetric(col.id)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-display font-semibold transition-all duration-300 cursor-pointer whitespace-nowrap ${
                            chartMetric === col.id
                              ? 'bg-[#19397c] text-white shadow-sm scale-[1.02]'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {col.label}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => setChartMetric('TOTAL')}
                        className={`px-3 py-1.5 rounded-xl text-xs font-display font-semibold transition-all duration-300 cursor-pointer whitespace-nowrap ${
                          chartMetric === 'TOTAL'
                            ? 'bg-[#19397c] text-white shadow-sm scale-[1.02]'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Total Score
                      </button>
                    </div>
                  </div>
                </div>

                {/* Selected Student Spotlight Strip (Dynamic Columns) */}
                {selectedStudent && (
                  <div
                    key={`spotlight_${selectedStudent.id}_${activeSubject.id}`}
                    className="p-4 rounded-2xl bg-gradient-to-r from-[#19397c] via-[#2753ac] to-[#3878f2] text-white flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-md animate-smooth-enter"
                  >
                    <div className="flex items-center gap-3.5">
                      <div className="w-11 h-11 rounded-2xl bg-[#ffcb39] text-[#19397c] font-mono font-extrabold text-sm flex items-center justify-center shrink-0 shadow-sm">
                        {selectedStudent.code}
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="font-display font-bold text-base sm:text-lg">
                            {selectedStudent.name}
                          </h4>
                          <span className="text-xs font-mono px-2 py-0.5 rounded bg-white/15">
                            Class {selectedStudent.classGroup} · #
                            {selectedStudent.serialNumber}
                          </span>
                          {!isCoordinator && (
                            <button
                              type="button"
                              onClick={() => openEditForm(selectedStudent)}
                              className="inline-flex items-center gap-1 text-xs font-display font-bold px-2.5 py-0.5 rounded-lg bg-white/15 hover:bg-white/25 text-[#ffcb39] cursor-pointer"
                            >
                              <Pencil className="w-3 h-3" />
                              <span>Edit Grades</span>
                            </button>
                          )}
                        </div>
                        <p className="text-xs text-white/80">
                          {isCoordinator
                            ? 'Click or hover any student column group below to inspect live grades'
                            : "Click or hover any student's column group below to inspect or edit"}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-4 sm:gap-5 self-end sm:self-auto bg-white/10 px-4 py-2.5 rounded-xl backdrop-blur-xs">
                      {getStatsForStudent(selectedStudent).columnDetails.map(
                        (cd, idx) => {
                          const pal = BAR_PALETTE[idx % BAR_PALETTE.length];
                          return (
                            <div key={cd.column.id} className="text-center">
                              <span className="block text-[10px] text-white/70">
                                {cd.column.label}
                              </span>
                              <span
                                className={`font-mono font-bold text-sm ${pal.textAccent}`}
                              >
                                {cd.score !== null
                                  ? `${cd.score}/${cd.maxScore}`
                                  : formatGradeDisplay(cd.raw)}
                              </span>
                            </div>
                          );
                        }
                      )}
                      <div className="pl-3 border-l border-white/20 text-center">
                        <span className="block text-[10px] text-white/70">Total</span>
                        <span className="font-mono font-extrabold text-base text-white">
                          {getStatsForStudent(selectedStudent).total}
                          <span className="text-[11px] font-normal text-white/70">
                            /{getStatsForStudent(selectedStudent).maxPossible}
                          </span>
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {/* Expanded, Generously Spaced Student Column Chart Canvas */}
                <div className="overflow-x-auto pb-3">
                  <div
                    style={{
                      minWidth: `${Math.max(
                        chartStudents.length * Math.max(68, activeSubject.columns.length * 18),
                        920
                      )}px`,
                    }}
                    className="h-[275px] pt-8 pb-3 px-6 bg-slate-50/90 rounded-2xl border border-slate-200/80 flex items-end justify-start gap-4 sm:gap-5"
                  >
                    {chartStudents.map((st, sIdx) => {
                      const stats = getStatsForStudent(st);
                      const isSelected = selectedStudent?.id === st.id;

                      let singleValue: number | null = null;
                      let maxVal = 20;
                      let singleColIdx = 0;

                      if (chartMetric === 'TOTAL') {
                        singleValue = stats.validCount > 0 ? stats.total : null;
                        maxVal = stats.maxPossible;
                      } else if (chartMetric !== 'GROUPED') {
                        const foundIdx = stats.columnDetails.findIndex(
                          (c) => c.column.id === chartMetric
                        );
                        if (foundIdx >= 0) {
                          singleColIdx = foundIdx;
                          singleValue = stats.columnDetails[foundIdx].score;
                          maxVal = stats.columnDetails[foundIdx].maxScore || 20;
                        }
                      }

                      return (
                        <button
                          key={st.id}
                          style={{ animationDelay: `${Math.min(sIdx * 12, 320)}ms` }}
                          type="button"
                          onClick={() => setSelectedStudentId(st.id)}
                          onMouseEnter={() => setSelectedStudentId(st.id)}
                          title={`${st.name} (${st.code})`}
                          className={`min-w-[58px] sm:min-w-[66px] flex-1 h-full flex flex-col items-center justify-end group cursor-pointer rounded-2xl px-2 py-1.5 transition-all duration-300 animate-smooth-enter ${
                            isSelected
                              ? 'bg-[#3878f2]/12 ring-2 ring-[#3878f2] shadow-xs -translate-y-1'
                              : 'hover:bg-slate-200/60 hover:-translate-y-0.5'
                          }`}
                        >
                          {/* Top Numeric Label (100% English) */}
                          <span className="mb-1.5 font-mono tabular-nums font-extrabold text-[11px] text-slate-800">
                            {chartMetric === 'GROUPED'
                              ? stats.validCount > 0
                                ? `${stats.total}/${stats.maxPossible}`
                                : stats.absentCount > 0
                                ? 'Abs'
                                : '-'
                              : singleValue !== null
                              ? `${singleValue}/${maxVal}`
                              : '-'}
                          </span>

                          {/* Vertical Bar Track with generous spacing between grouped bars */}
                          <div className="w-full h-[168px] flex items-end justify-center gap-1 px-1">
                            {chartMetric === 'GROUPED' ? (
                              <>
                                {stats.columnDetails.map((cd, cIdx) => {
                                  if (
                                    cd.column.id === 'eval3' &&
                                    st.classGroup === '8A' &&
                                    cd.score === null
                                  ) {
                                    return null;
                                  }
                                  const pal = BAR_PALETTE[cIdx % BAR_PALETTE.length];
                                  const targetHeight =
                                    cd.score !== null
                                      ? `${Math.min(
                                          100,
                                          Math.max((cd.score / cd.maxScore) * 100, 10)
                                        )}%`
                                      : '5%';
                                  return (
                                    <div
                                      key={cd.column.id}
                                      style={{
                                        height: targetHeight,
                                        animationDelay: `${Math.min(sIdx * 10, 250)}ms`,
                                      }}
                                      title={`${cd.column.label}: ${
                                        cd.score !== null
                                          ? `${cd.score}/${cd.maxScore}`
                                          : formatGradeDisplay(cd.raw)
                                      }`}
                                      className={`w-3 sm:w-3.5 rounded-t-md animate-bar-grow-y ${
                                        cd.score !== null
                                          ? `${pal.colGradient} shadow-xs`
                                          : 'bg-slate-300'
                                      }`}
                                    />
                                  );
                                })}
                              </>
                            ) : (
                              <div
                                style={{
                                  height:
                                    singleValue !== null
                                      ? `${Math.max((singleValue / maxVal) * 100, 10)}%`
                                      : '5%',
                                  animationDelay: `${Math.min(sIdx * 10, 250)}ms`,
                                }}
                                className={`w-6 sm:w-7 rounded-t-lg animate-bar-grow-y ${
                                  singleValue !== null
                                    ? chartMetric === 'TOTAL'
                                      ? 'bg-gradient-to-t from-[#3878f2] via-[#2ebd9c] to-[#43be80]'
                                      : BAR_PALETTE[singleColIdx % BAR_PALETTE.length]
                                          .colGradient
                                    : 'bg-slate-300'
                                }`}
                              />
                            )}
                          </div>

                          {/* Student Code Label */}
                          <span
                            className={`mt-2 font-mono text-[11px] font-bold ${
                              isSelected ? 'text-[#2753ac]' : 'text-slate-700'
                            }`}
                          >
                            {st.code}
                          </span>
                          {/* First Name */}
                          <span className="text-[10px] text-slate-500 font-medium truncate max-w-[54px]">
                            {st.name.split(' ')[0]}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Dynamic Legend for Grouped Columns (100% English) */}
                <div className="flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
                  <div className="flex flex-wrap items-center gap-4">
                    {activeSubject.columns.map((col, idx) => {
                      const pal = BAR_PALETTE[idx % BAR_PALETTE.length];
                      return (
                        <span
                          key={col.id}
                          className="inline-flex items-center gap-2 font-medium"
                        >
                          <span
                            className={`w-3.5 h-3.5 rounded-xs ${pal.dotColor} inline-block`}
                          />
                          <span>{col.label}</span>
                        </span>
                      );
                    })}
                  </div>
                  <span className="font-mono text-[#21965b] font-semibold">
                    100% Live Synced with Table &amp; Student Portal
                  </span>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

export default TeacherWorkspace;
