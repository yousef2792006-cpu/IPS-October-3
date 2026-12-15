import React, { useState, useMemo, useEffect } from 'react';
import {
  Award,
  BarChart3,
  Trophy,
  LogOut,
  TrendingUp,
  TrendingDown,
  Minus,
  CheckCircle2,
  AlertTriangle,
  Clock,
  FileSpreadsheet,
  Sparkles,
  UserCheck,
  Medal,
  ShieldCheck,
  ArrowUpRight,
  Star,
  BookOpen,
  SlidersHorizontal,
} from 'lucide-react';
import {
  StudentRecord,
  SubjectConfig,
  SubjectGradeDoc,
  DEFAULT_SUBJECTS,
  MAIN_SUBJECT_ID,
  parseScore,
  isAbsent,
  isPending,
  getStudentSubjectScores,
  getDynamicStudentStats,
  normalizeSubjectConfig,
} from '../data/students';
import { computeAnonymizedSubjectAggregates } from '../infrastructure/portalInfrastructure';

interface StudentWorkspaceProps {
  enteredName: string;
  student: StudentRecord;
  isStudentRemoved?: boolean;
  allStudents: StudentRecord[];
  subjects?: SubjectConfig[];
  subjectGrades?: Record<string, SubjectGradeDoc>;
  onLogout: () => void;
}

type StudentTab = 'grades' | 'dashboard' | 'rank';
type StudentEvalFilter = 'ALL' | 'GRADED' | 'FULL_MARKS' | 'ABSENT_PENDING';

const EVAL_CARD_PALETTE = [
  {
    colorHex: '#ffcb39', // 1st column: Yellow
    gradient: 'from-[#f59e0b] via-[#fbbf24] to-[#ffcb39]',
    borderRing: 'border-[#ffcb39]',
    hoverGlow: 'hover:shadow-[0_22px_48px_rgba(255,203,57,0.32)] hover:border-[#ffcb39]',
    activeRing: 'ring-4 ring-[#ffcb39]/45 shadow-[0_20px_45px_rgba(255,203,57,0.28)]',
    badgeBg: 'bg-[#ffcb39]/20 text-[#8a5d00]',
    cellHighlight: 'bg-[#ffcb39]/25',
    legendDot: 'bg-[#ffcb39]',
  },
  {
    colorHex: '#43be80', // 2nd column: Green
    gradient: 'from-[#1e7d4d] via-[#34a86c] to-[#43be80]',
    borderRing: 'border-[#43be80]',
    hoverGlow: 'hover:shadow-[0_22px_48px_rgba(67,190,128,0.32)] hover:border-[#43be80]',
    activeRing: 'ring-4 ring-[#43be80]/45 shadow-[0_20px_45px_rgba(67,190,128,0.28)]',
    badgeBg: 'bg-[#43be80]/15 text-[#1b7a49]',
    cellHighlight: 'bg-[#43be80]/20',
    legendDot: 'bg-[#43be80]',
  },
  {
    colorHex: '#3878f2', // 3rd column: Blue
    gradient: 'from-[#19397c] via-[#2753ac] to-[#3878f2]',
    borderRing: 'border-[#3878f2]',
    hoverGlow: 'hover:shadow-[0_22px_48px_rgba(56,120,242,0.32)] hover:border-[#3878f2]',
    activeRing: 'ring-4 ring-[#3878f2]/45 shadow-[0_20px_45px_rgba(56,120,242,0.28)]',
    badgeBg: 'bg-[#3878f2]/15 text-[#19397c]',
    cellHighlight: 'bg-[#3878f2]/15',
    legendDot: 'bg-[#3878f2]',
  },
  {
    colorHex: '#fe7d41', // 4th column: Orange
    gradient: 'from-[#c2410c] via-[#ea580c] to-[#fe7d41]',
    borderRing: 'border-[#fe7d41]',
    hoverGlow: 'hover:shadow-[0_22px_48px_rgba(254,125,65,0.32)] hover:border-[#fe7d41]',
    activeRing: 'ring-4 ring-[#fe7d41]/45 shadow-[0_20px_45px_rgba(254,125,65,0.28)]',
    badgeBg: 'bg-[#fe7d41]/18 text-[#c2410c]',
    cellHighlight: 'bg-[#fe7d41]/20',
    legendDot: 'bg-[#fe7d41]',
  },
  {
    colorHex: '#8b5cf6', // 5th column: Purple
    gradient: 'from-[#5b21b6] via-[#7c3aed] to-[#8b5cf6]',
    borderRing: 'border-[#8b5cf6]',
    hoverGlow: 'hover:shadow-[0_22px_48px_rgba(139,92,246,0.32)] hover:border-[#8b5cf6]',
    activeRing: 'ring-4 ring-[#8b5cf6]/45 shadow-[0_20px_45px_rgba(139,92,246,0.28)]',
    badgeBg: 'bg-purple-100 text-purple-800',
    cellHighlight: 'bg-purple-100',
    legendDot: 'bg-[#8b5cf6]',
  },
  {
    colorHex: '#14b8a6', // 6th column: Teal
    gradient: 'from-[#0f766e] via-[#0d9488] to-[#14b8a6]',
    borderRing: 'border-[#14b8a6]',
    hoverGlow: 'hover:shadow-[0_22px_48px_rgba(20,184,166,0.32)] hover:border-[#14b8a6]',
    activeRing: 'ring-4 ring-[#14b8a6]/45 shadow-[0_20px_45px_rgba(20,184,166,0.28)]',
    badgeBg: 'bg-teal-100 text-teal-800',
    cellHighlight: 'bg-teal-100',
    legendDot: 'bg-[#14b8a6]',
  },
];

export function StudentWorkspace({
  enteredName,
  student,
  isStudentRemoved = false,
  allStudents,
  subjects = DEFAULT_SUBJECTS,
  subjectGrades = {},
  onLogout,
}: StudentWorkspaceProps) {
  const availableSubjects = useMemo(() => {
    const raw = subjects && subjects.length > 0 ? subjects : DEFAULT_SUBJECTS;
    const filtered = raw.filter(
      (s) => s.id !== 'subj_main_n27' && s.teacherCode?.toUpperCase() !== 'N27'
    );
    return (filtered.length > 0 ? filtered : DEFAULT_SUBJECTS).map(
      normalizeSubjectConfig
    );
  }, [subjects]);

  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(MAIN_SUBJECT_ID);
  const [hasManualSubjectSelection, setHasManualSubjectSelection] =
    useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<StudentTab>('grades');
  const [selectedEvalId, setSelectedEvalId] = useState<string>('eval2');
  const [evalFilter, setEvalFilter] = useState<StudentEvalFilter>('ALL');
  const [selectedDashboardEvalIds, setSelectedDashboardEvalIds] = useState<
    string[]
  >([]);

  const activeSubject = useMemo(
    () =>
      availableSubjects.find((s) => s.id === selectedSubjectId) ||
      availableSubjects[0] ||
      DEFAULT_SUBJECTS[0],
    [availableSubjects, selectedSubjectId]
  );

  // If the current subject has no grades yet and a teacher enters grades for this student
  // in another subject (e.g. Arabic or English), automatically focus that subject tab!
  useEffect(() => {
    if (hasManualSubjectSelection) return;
    const currentScores = getStudentSubjectScores(
      student,
      activeSubject,
      subjectGrades
    );
    const currentStats = getDynamicStudentStats(
      student,
      activeSubject,
      currentScores
    );
    const currentHasActivity =
      currentStats.validCount > 0 ||
      currentStats.absentCount > 0 ||
      currentStats.pendingCount > 0;

    if (!currentHasActivity) {
      const subjectWithGrades = availableSubjects.find((subj) => {
        const sc = getStudentSubjectScores(student, subj, subjectGrades);
        const st = getDynamicStudentStats(student, subj, sc);
        return st.validCount > 0 || st.absentCount > 0 || st.pendingCount > 0;
      });
      if (subjectWithGrades && subjectWithGrades.id !== activeSubject.id) {
        setSelectedSubjectId(subjectWithGrades.id);
      }
    }
  }, [
    student,
    activeSubject,
    availableSubjects,
    subjectGrades,
    hasManualSubjectSelection,
  ]);

  useEffect(() => {
    if (
      activeSubject.columns.length > 0 &&
      !activeSubject.columns.some((c) => c.id === selectedEvalId)
    ) {
      setSelectedEvalId(activeSubject.columns[0].id);
    }
  }, [activeSubject, selectedEvalId]);

  // Keep selectedDashboardEvalIds synchronized if teacher deletes an evaluation column or student switches subject
  useEffect(() => {
    setSelectedDashboardEvalIds((prev) => {
      if (prev.length === 0) return prev;
      const validIds = new Set(activeSubject.columns.map((c) => c.id));
      const next = prev.filter((id) => validIds.has(id));
      return next.length === prev.length ? prev : next;
    });
  }, [activeSubject]);

  const studentScoresMap = useMemo(
    () => getStudentSubjectScores(student, activeSubject, subjectGrades),
    [student, activeSubject, subjectGrades]
  );

  const stats = useMemo(
    () => getDynamicStudentStats(student, activeSubject, studentScoresMap),
    [student, activeSubject, studentScoresMap]
  );

  // Privacy-safe anonymized class & overall subject aggregates
  const anonymizedAggregates = useMemo(
    () =>
      computeAnonymizedSubjectAggregates(
        allStudents,
        activeSubject,
        subjectGrades,
        student.code,
        student.classGroup
      ),
    [allStudents, activeSubject, subjectGrades, student.code, student.classGroup]
  );

  const classEvaluationStats = anonymizedAggregates.columnAverages;

  // Dynamic evaluation items for all columns in activeSubject.columns
  const evaluations = useMemo(() => {
    return activeSubject.columns.map((col, idx) => {
      const raw = (studentScoresMap[col.id] ?? '').trim();
      const palette = EVAL_CARD_PALETTE[idx % EVAL_CARD_PALETTE.length];
      const maxScore =
        Number.isFinite(Number(col.maxScore)) && Number(col.maxScore) > 0
          ? Number(col.maxScore)
          : 20;
      return {
        id: col.id,
        assessmentNum: idx + 1,
        title: col.label,
        shortLabel: col.label,
        maxScore,
        raw,
        score: parseScore(raw),
        absent: isAbsent(raw),
        pending: isPending(raw),
        empty: !raw,
        classAvg: classEvaluationStats[col.id] ?? null,
        ...palette,
      };
    });
  }, [activeSubject.columns, studentScoresMap, classEvaluationStats]);

  const filteredEvaluations = useMemo(() => {
    if (evalFilter === 'ALL') return evaluations;
    if (evalFilter === 'GRADED') return evaluations.filter((e) => e.score !== null);
    if (evalFilter === 'FULL_MARKS')
      return evaluations.filter(
        (e) => e.score !== null && e.score >= e.maxScore
      );
    if (evalFilter === 'ABSENT_PENDING')
      return evaluations.filter((e) => e.absent || e.pending || e.empty);
    return evaluations;
  }, [evaluations, evalFilter]);

  // Combined interactive evaluations for both Column Chart and Line Chart in Dashboard
  const dashboardEvaluations = useMemo(() => {
    if (selectedDashboardEvalIds.length === 0) return filteredEvaluations;
    const selectedSet = new Set(selectedDashboardEvalIds);
    const matching = filteredEvaluations.filter((e) => selectedSet.has(e.id));
    return matching;
  }, [filteredEvaluations, selectedDashboardEvalIds]);

  const toggleDashboardEvalChip = (evalId: string) => {
    setSelectedDashboardEvalIds((prev) => {
      if (prev.includes(evalId)) {
        return prev.filter((id) => id !== evalId);
      }
      return [...prev, evalId];
    });
  };

  const evalFilterCounts = useMemo(
    () => ({
      ALL: evaluations.length,
      GRADED: evaluations.filter((e) => e.score !== null).length,
      FULL_MARKS: evaluations.filter(
        (e) => e.score !== null && e.score >= e.maxScore
      ).length,
      ABSENT_PENDING: evaluations.filter((e) => e.absent || e.pending || e.empty)
        .length,
    }),
    [evaluations]
  );

  const activeEvaluation = useMemo(
    () =>
      filteredEvaluations.find((e) => e.id === selectedEvalId) ||
      evaluations.find((e) => e.id === selectedEvalId) ||
      filteredEvaluations[0] ||
      evaluations[0],
    [filteredEvaluations, evaluations, selectedEvalId]
  );

  const renderStudentFilterBar = () => (
    <div className="bg-gradient-to-r from-slate-50 via-white to-[#eef4ff]/60 p-3.5 sm:p-4 rounded-2xl border border-slate-200/85 flex flex-wrap items-center justify-between gap-3 shadow-[0_6px_20px_rgba(25,57,124,0.04)]">
      <div className="flex items-center gap-2 text-xs font-display font-extrabold uppercase tracking-wider text-[#19397c]">
        <SlidersHorizontal className="w-4 h-4 text-[#3878f2]" />
        <span>Filter {activeSubject.subjectName} Evaluations:</span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            {
              id: 'ALL' as const,
              emoji: '🌐',
              label: 'All Evaluations',
              count: evalFilterCounts.ALL,
            },
            {
              id: 'GRADED' as const,
              emoji: '✅',
              label: 'Graded Only',
              count: evalFilterCounts.GRADED,
            },
            {
              id: 'FULL_MARKS' as const,
              emoji: '🏆',
              label: 'Full Marks (100%)',
              count: evalFilterCounts.FULL_MARKS,
            },
            {
              id: 'ABSENT_PENDING' as const,
              emoji: '⏳',
              label: 'Absent / Pending / Empty',
              count: evalFilterCounts.ABSENT_PENDING,
            },
          ]
        ).map((f) => {
          const isSelected = evalFilter === f.id;
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => {
                setEvalFilter(f.id);
                setSelectedDashboardEvalIds([]);
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-display font-bold transition-all duration-300 flex items-center gap-1.5 cursor-pointer ${
                isSelected
                  ? 'bg-gradient-to-r from-[#19397c] to-[#3878f2] text-white shadow-[0_8px_20px_rgba(56,120,242,0.3)] scale-[1.03]'
                  : 'bg-white hover:bg-slate-100 text-slate-700 border border-slate-200/80 hover:-translate-y-0.5'
              }`}
            >
              <span>{f.emoji}</span>
              <span>{f.label}</span>
              <span
                className={`font-mono text-[10px] px-1.5 py-0.5 rounded-full font-extrabold ${
                  isSelected
                    ? 'bg-[#ffcb39] text-[#19397c]'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                {f.count}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );

  const renderInteractiveEvalChips = () => {
    const isAllSelected = selectedDashboardEvalIds.length === 0;
    return (
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setSelectedDashboardEvalIds([])}
          className={`inline-flex items-center gap-1.5 text-xs font-display font-extrabold px-3 py-1.5 rounded-xl transition-all duration-200 cursor-pointer ${
            isAllSelected
              ? 'bg-[#19397c] text-white shadow-[0_4px_12px_rgba(25,57,124,0.25)] scale-[1.03]'
              : 'bg-slate-100 hover:bg-slate-200/80 text-slate-600 border border-slate-200'
          }`}
        >
          <span>All ({filteredEvaluations.length})</span>
        </button>
        {filteredEvaluations.map((ev) => {
          const isChipActive =
            isAllSelected || selectedDashboardEvalIds.includes(ev.id);
          const isExplicitlySelected = selectedDashboardEvalIds.includes(ev.id);
          return (
            <button
              key={ev.id}
              type="button"
              onClick={() => toggleDashboardEvalChip(ev.id)}
              title={`Click to filter ${ev.shortLabel} on both charts`}
              className={`inline-flex items-center gap-1.5 text-xs font-display font-bold px-3 py-1.5 rounded-xl transition-all duration-200 cursor-pointer border ${
                isExplicitlySelected
                  ? `${ev.badgeBg} ring-2 ring-[#19397c] shadow-sm scale-[1.04] border-transparent`
                  : isChipActive
                  ? `${ev.badgeBg} hover:scale-[1.03] border-transparent`
                  : 'bg-slate-100/70 text-slate-400 border-slate-200/70 opacity-60 hover:opacity-90'
              }`}
            >
              <span
                className="w-3 h-3 rounded-xs inline-block shrink-0"
                style={{ backgroundColor: ev.colorHex }}
              />
              <span>{ev.shortLabel}</span>
              {ev.score !== null && (
                <span className="font-mono text-[10px] font-extrabold opacity-80">
                  ({ev.score}/{ev.maxScore})
                </span>
              )}
            </button>
          );
        })}
      </div>
    );
  };

  // Analyze performance trend across active filtered evaluations on the Dashboard
  const trendAnalysis = useMemo(() => {
    const gradedEvals = dashboardEvaluations.filter(
      (e) => e.score !== null
    ) as Array<(typeof dashboardEvaluations)[number] & { score: number }>;
    const absentEvals = dashboardEvaluations.filter((e) => e.absent);
    const pendingEvals = dashboardEvaluations.filter((e) => e.pending);

    if (gradedEvals.length === 0) {
      if (absentEvals.length > 0) {
        return {
          direction: 'absent' as const,
          headline: 'No Graded Evaluations — Absence Recorded',
          summary: `You were marked Absent (Abs) in ${absentEvals
            .map((e) => e.shortLabel)
            .join(', ')}. Consequently, no columns are displayed on the chart. Please coordinate with your teacher regarding make-up assessments.`,
          delta: 0,
        };
      }
      return {
        direction: 'empty' as const,
        headline: 'No Record Available Yet',
        summary: `There is currently no record for your evaluations in ${activeSubject.subjectName}. Once your teacher records your evaluation marks, your columns and trend line will appear here automatically.`,
        delta: 0,
      };
    }

    const firstPct = (gradedEvals[0].score / gradedEvals[0].maxScore) * 100;
    const lastPct =
      (gradedEvals[gradedEvals.length - 1].score /
        gradedEvals[gradedEvals.length - 1].maxScore) *
      100;
    const delta = +(
      gradedEvals[gradedEvals.length - 1].score - gradedEvals[0].score
    ).toFixed(1);

    // Check if all graded are Full Marks
    if (
      gradedEvals.every((e) => e.score >= e.maxScore) &&
      absentEvals.length === 0
    ) {
      return {
        direction: 'peak' as const,
        headline: 'Outstanding Consistency — Perfect Full Marks (100%)!',
        summary: `Exceptional work! You achieved the maximum score across all ${
          gradedEvals.length
        } graded evaluations in ${activeSubject.subjectName} (${gradedEvals
          .map((e) => `${e.shortLabel}: ${e.score}/${e.maxScore}`)
          .join(' → ')}). Your performance line is steady at the 100% peak.`,
        delta: 0,
      };
    }

    if (gradedEvals.length >= 3) {
      const sequenceText = gradedEvals
        .map((e) => `${e.score}/${e.maxScore}`)
        .join(' → ');
      if (lastPct > firstPct) {
        return {
          direction: 'up' as const,
          headline: `Upward Trajectory (${sequenceText})`,
          summary: `Your performance line in ${activeSubject.subjectName} is climbing! Your grades progressed across ${
            gradedEvals.length
          } evaluations (${sequenceText}) with an overall total of ${stats.total}/${
            stats.maxPossible
          } (${stats.percentage}%). Keep up this strong upward momentum!`,
          delta,
        };
      }
      if (lastPct < firstPct) {
        return {
          direction: 'down' as const,
          headline: `Declining Trend Detected (${sequenceText})`,
          summary: `Your performance line shows a downward slope across your graded evaluations (${sequenceText}). Reviewing recent topics in ${activeSubject.subjectName} will help you bounce back to full marks!`,
          delta,
        };
      }
      return {
        direction: 'steady' as const,
        headline: `Steady Performance Level (${sequenceText})`,
        summary: `Your scores across ${
          gradedEvals.length
        } evaluations in ${activeSubject.subjectName} are consistent (${sequenceText}) with a total of ${
          stats.total
        }/${stats.maxPossible} (${stats.percentage}%).`,
        delta,
      };
    }

    if (gradedEvals.length === 2) {
      const [eA, eB] = gradedEvals;
      const absenceNote =
        absentEvals.length > 0
          ? ` Note: You were marked Absent in ${absentEvals
              .map((a) => a.shortLabel)
              .join(', ')}, so its column is omitted.`
          : '';
      if (lastPct > firstPct) {
        return {
          direction: 'up' as const,
          headline: `Improving Performance (${eA.score}/${eA.maxScore} → ${eB.score}/${eB.maxScore})`,
          summary: `Great progress! Your score rose from ${eA.score}/${eA.maxScore} in ${eA.shortLabel} up to ${eB.score}/${eB.maxScore} in ${eB.shortLabel} (Total: ${stats.total}/${stats.maxPossible}).${absenceNote}`,
          delta,
        };
      }
      if (lastPct < firstPct) {
        return {
          direction: 'down' as const,
          headline: `Score Decreased (${eA.score}/${eA.maxScore} → ${eB.score}/${eB.maxScore})`,
          summary: `Your score went down from ${eA.score}/${eA.maxScore} in ${eA.shortLabel} to ${eB.score}/${eB.maxScore} in ${eB.shortLabel}. Focus on the latest unit to regain your top score!${absenceNote}`,
          delta,
        };
      }
      return {
        direction: 'steady' as const,
        headline: `Consistent Score (${eA.score}/${eA.maxScore} & ${eB.score}/${eB.maxScore})`,
        summary: `You maintained a consistent percentage across both ${eA.shortLabel} (${eA.score}/${eA.maxScore}) and ${eB.shortLabel} (${eB.score}/${eB.maxScore}).${absenceNote}`,
        delta: 0,
      };
    }

    // Only 1 graded evaluation
    const single = gradedEvals[0];
    const extraNotes = [
      absentEvals.length > 0
        ? `Absent in ${absentEvals.map((a) => a.shortLabel).join(', ')}`
        : '',
      pendingEvals.length > 0
        ? `Pending ('..') in ${pendingEvals.map((p) => p.shortLabel).join(', ')}`
        : '',
    ]
      .filter(Boolean)
      .join(' · ');

    return {
      direction: 'steady' as const,
      headline: `Single Graded Evaluation (${single.shortLabel}: ${single.score}/${single.maxScore})`,
      summary: `You currently have 1 numeric grade on record in ${activeSubject.subjectName} (${single.score}/${single.maxScore} in ${single.shortLabel}). ${
        extraNotes ? `Other evaluations status: ${extraNotes}.` : ''
      }`,
      delta: 0,
    };
  }, [
    dashboardEvaluations,
    stats.total,
    stats.maxPossible,
    stats.percentage,
    activeSubject.subjectName,
  ]);

  const overallRankInfo = anonymizedAggregates.overallRankInfo;
  const classRankInfo = anonymizedAggregates.classRankInfo;

  // Dynamic Y-axis reference scale based on active evaluations' maxScore
  const chartReferenceScale = useMemo(() => {
    const source =
      dashboardEvaluations.length > 0 ? dashboardEvaluations : evaluations;
    const highestMax = source.reduce(
      (acc, ev) => Math.max(acc, ev.maxScore || 20),
      0
    );
    const topMark = highestMax > 0 ? highestMax : 20;
    return [
      topMark,
      +(topMark * 0.75).toFixed(1),
      +(topMark * 0.5).toFixed(1),
      +(topMark * 0.25).toFixed(1),
      0,
    ];
  }, [dashboardEvaluations, evaluations]);

  // Dynamic SVG Line Chart metrics, slots & points for filtered evaluations (generous 175px spacing + horizontal scroll)
  const lineChartMetrics = useMemo(() => {
    const count = Math.max(dashboardEvaluations.length, 1);
    const slotSpacing = 175;
    const padLeft = 110;
    const padRight = 95;
    const chartWidth = Math.max(
      920,
      padLeft + padRight + Math.max(count - 1, 1) * slotSpacing
    );
    const gridRightX = chartWidth - 45;

    const slots = dashboardEvaluations.map((ev, idx) => {
      const x =
        count === 1
          ? Math.round(chartWidth / 2)
          : Math.round(
              padLeft +
                (idx * (chartWidth - padLeft - padRight)) /
                  Math.max(count - 1, 1)
            );
      return {
        ...ev,
        x,
      };
    });

    return {
      chartWidth,
      gridRightX,
      slots,
    };
  }, [dashboardEvaluations]);

  const lineChartSlots = lineChartMetrics.slots;

  const lineChartPoints = useMemo(() => {
    const points: Array<{
      id: string;
      index: number;
      x: number;
      y: number;
      score: number;
      maxScore: number;
      label: string;
      color: string;
    }> = [];

    lineChartSlots.forEach((slot, idx) => {
      if (slot.score !== null) {
        const ratio = Math.min(1, Math.max(0, slot.score / slot.maxScore));
        const y = 185 - ratio * 150;
        points.push({
          id: slot.id,
          index: idx,
          x: slot.x,
          y,
          score: slot.score,
          maxScore: slot.maxScore,
          label: slot.shortLabel,
          color: slot.colorHex,
        });
      }
    });
    return points;
  }, [lineChartSlots]);

  // Helper for ordinal suffix (1st, 2nd, 3rd, 4th...)
  const formatOrdinal = (n: number) => {
    const s = ['th', 'st', 'nd', 'rd'];
    const v = n % 100;
    return n + (s[(v - 20) % 10] || s[v] || s[0]);
  };

  if (isStudentRemoved) {
    return (
      <div className="w-full max-w-2xl mx-auto my-auto py-12 px-4 flex flex-col items-center justify-center">
        <div className="w-full bg-white rounded-[32px] p-8 sm:p-10 shadow-[0_24px_60px_rgba(15,35,80,0.35)] border-4 border-rose-500 text-center space-y-5">
          <div className="w-20 h-20 rounded-3xl bg-rose-100 text-rose-600 flex items-center justify-center mx-auto shadow-sm">
            <AlertTriangle className="w-10 h-10" />
          </div>
          <div className="space-y-2">
            <span className="inline-block px-3.5 py-1 rounded-full bg-rose-100 text-rose-700 font-mono font-extrabold text-xs uppercase tracking-wider">
              Live Roster Update · Code: {student.code}
            </span>
            <h2 className="font-display font-extrabold text-slate-900 text-2xl sm:text-3xl">
              Your Student Record Was Removed
            </h2>
            <p className="text-sm sm:text-base text-slate-600 max-w-lg mx-auto leading-relaxed">
              Hello <strong>{student.name}</strong> (Code:{' '}
              <strong className="font-mono">{student.code}</strong>), your record
              has just been removed from the <strong>Class {student.classGroup}</strong>{' '}
              roster by your teacher. If this was a mistake, please contact your
              teacher to restore your student code.
            </p>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-2xl bg-[#19397c] hover:bg-[#2753ac] text-white font-display font-extrabold text-sm shadow-lg transition-all cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Return to Student Login</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-[1680px] mx-auto flex-1 flex flex-col justify-between gap-6">
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* ==================== LEFT SIDEBAR WITH THE 3 BOLD COLOR-BORDERED & HOVER-FILLED BUTTONS ==================== */}
        <aside className="lg:col-span-3 xl:col-span-3 bg-gradient-to-b from-[#19397c] via-[#1f4594] to-[#2753ac] rounded-[28px] p-6 flex flex-col justify-between text-white shadow-[0_18px_45px_rgba(15,35,80,0.35)] border border-white/15">
          <div className="flex flex-col gap-6">
            {/* Logged-in Student Profile Card */}
            <div className="p-4 rounded-2xl bg-white/10 border border-white/15 backdrop-blur-xs">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#43be80] to-[#3878f2] flex items-center justify-center text-white font-mono font-extrabold text-base shadow-md shrink-0 border-2 border-white/30">
                  {student.code}
                </div>
                <div className="min-w-0">
                  <span className="inline-flex items-center gap-1 text-[11px] font-display font-bold text-[#ffcb39] uppercase tracking-wider">
                    <UserCheck className="w-3.5 h-3.5" />
                    <span>Verified Student</span>
                  </span>
                  <h2
                    className="font-display font-extrabold text-base truncate text-white"
                    title={student.name}
                  >
                    {student.name}
                  </h2>
                  <p className="text-xs text-white/75 truncate">
                    Class {student.classGroup} · Seat #{student.serialNumber}
                  </p>
                </div>
              </div>
            </div>

            {/* THE 3 SIDEBAR BUTTONS: Titles Only ("My Grades", "My Dashboard", "My Rank"), Bold, Colored Borders & Colored Interior on Hover/Active */}
            <div className="px-1">
              <p className="text-xs uppercase tracking-wider text-white/60 font-display font-semibold mb-3.5">
                Student Navigation
              </p>

              <div className="flex flex-col gap-4">
                {/* BUTTON 1: GREEN BORDER + GREEN FILL ON HOVER/ACTIVE — "My Grades" */}
                <button
                  type="button"
                  onClick={() => setActiveTab('grades')}
                  className={`w-full group relative flex items-center justify-center gap-3 px-6 py-4 rounded-2xl font-display font-extrabold text-lg tracking-wide transition-all duration-300 cursor-pointer border-[3px] border-[#43be80] ${
                    activeTab === 'grades'
                      ? 'bg-[#43be80] text-white ring-4 ring-[#43be80]/35 shadow-[0_10px_28px_rgba(67,190,128,0.55)] scale-[1.02]'
                      : 'bg-[#43be80]/12 text-white hover:bg-[#43be80] hover:text-white hover:shadow-[0_10px_28px_rgba(67,190,128,0.5)] hover:-translate-y-0.5'
                  }`}
                >
                  <FileSpreadsheet className="w-5 h-5 shrink-0 transition-transform duration-300 group-hover:scale-110" />
                  <span>My Grades</span>
                </button>

                {/* BUTTON 2: YELLOW BORDER + YELLOW FILL ON HOVER/ACTIVE — "My Dashboard" */}
                <button
                  type="button"
                  onClick={() => setActiveTab('dashboard')}
                  className={`w-full group relative flex items-center justify-center gap-3 px-6 py-4 rounded-2xl font-display font-extrabold text-lg tracking-wide transition-all duration-300 cursor-pointer border-[3px] border-[#ffcb39] ${
                    activeTab === 'dashboard'
                      ? 'bg-[#ffcb39] text-[#19397c] ring-4 ring-[#ffcb39]/35 shadow-[0_10px_28px_rgba(255,203,57,0.55)] scale-[1.02]'
                      : 'bg-[#ffcb39]/12 text-white hover:bg-[#ffcb39] hover:text-[#19397c] hover:shadow-[0_10px_28px_rgba(255,203,57,0.5)] hover:-translate-y-0.5'
                  }`}
                >
                  <BarChart3 className="w-5 h-5 shrink-0 transition-transform duration-300 group-hover:scale-110" />
                  <span>My Dashboard</span>
                </button>

                {/* BUTTON 3: ORANGE BORDER + ORANGE FILL ON HOVER/ACTIVE — "My Rank" */}
                <button
                  type="button"
                  onClick={() => setActiveTab('rank')}
                  className={`w-full group relative flex items-center justify-center gap-3 px-6 py-4 rounded-2xl font-display font-extrabold text-lg tracking-wide transition-all duration-300 cursor-pointer border-[3px] border-[#fe7d41] ${
                    activeTab === 'rank'
                      ? 'bg-[#fe7d41] text-white ring-4 ring-[#fe7d41]/35 shadow-[0_10px_28px_rgba(254,125,65,0.55)] scale-[1.02]'
                      : 'bg-[#fe7d41]/12 text-white hover:bg-[#fe7d41] hover:text-white hover:shadow-[0_10px_28px_rgba(254,125,65,0.5)] hover:-translate-y-0.5'
                  }`}
                >
                  <Trophy className="w-5 h-5 shrink-0 transition-transform duration-300 group-hover:scale-110" />
                  <span>My Rank</span>
                </button>
              </div>
            </div>

            {/* Quick Student Summary Card */}
            <div className="p-4 rounded-2xl bg-[#11285a]/75 border border-white/10 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-white/70">Active Subject</span>
                <span className="font-display font-bold text-[#ffcb39] truncate max-w-[130px]">
                  {activeSubject.subjectName}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-white/70">Student Code</span>
                <span className="font-mono font-bold text-white">{student.code}</span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-white/70">Total Score</span>
                <span className="font-mono font-bold text-[#43be80]">
                  {stats.validCount > 0 ? `${stats.total} / ${stats.maxPossible}` : 'No Record'}
                </span>
              </div>
              <div className="pt-2 border-t border-white/10 flex items-center justify-between text-xs">
                <span className="text-white/70">Subject Standing</span>
                <span className="font-mono font-extrabold text-[#fe7d41]">
                  {stats.validCount > 0 ? `Rank #${overallRankInfo.rank}` : 'Not Graded Yet'}
                </span>
              </div>
            </div>
          </div>

          {/* Sign Out / Back to Student Login */}
          <button
            type="button"
            onClick={onLogout}
            className="mt-6 w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-white/10 hover:bg-white/20 text-white/90 text-sm font-display font-semibold transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Exit Student Portal</span>
          </button>
        </aside>

        {/* ==================== RIGHT MAIN WORKSPACE ==================== */}
        <section className="lg:col-span-9 xl:col-span-9 flex flex-col gap-6">
          {/* Student Header Banner + Top Subject Tabs Switcher */}
          <div className="bg-white rounded-[28px] p-5 sm:p-6 shadow-[0_12px_32px_rgba(25,57,124,0.1)] flex flex-col gap-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#3878f2] to-[#19397c] text-white font-mono font-extrabold text-xl flex items-center justify-center shadow-md shrink-0">
                  {student.code}
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="font-display font-extrabold text-slate-900 text-xl sm:text-2xl">
                      {student.name}
                    </h1>
                    <span className="px-3 py-0.5 rounded-full bg-[#3878f2]/12 text-[#19397c] font-mono font-bold text-xs">
                      Class {student.classGroup}
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                    {activeSubject.subjectName} · Teacher: {activeSubject.teacherName} ({activeSubject.columns.length} Evaluations)
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 self-start sm:self-auto">
                <div className="px-4 py-2.5 rounded-2xl bg-slate-50 border border-slate-200/80 text-center">
                  <span className="block text-[10px] uppercase tracking-wider font-display font-bold text-slate-400">
                    Total Score
                  </span>
                  <span className="font-mono font-extrabold text-lg text-[#19397c]">
                    {stats.validCount > 0 ? stats.total : '-'}
                    <span className="text-xs font-normal text-slate-400">
                      {' '}
                      / {stats.maxPossible}
                    </span>
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setActiveTab('rank')}
                  className="px-4 py-2.5 rounded-2xl bg-[#ffcb39]/20 hover:bg-[#ffcb39]/35 border border-[#ffcb39]/50 text-center transition-all cursor-pointer"
                >
                  <span className="block text-[10px] uppercase tracking-wider font-display font-bold text-[#8a5d00]">
                    My Rank
                  </span>
                  <span className="font-mono font-extrabold text-lg text-[#19397c]">
                    {stats.validCount > 0 ? `#${overallRankInfo.rank}` : '-'}
                  </span>
                </button>
              </div>
            </div>

            {/* ==================== SUBJECT TABS BAR AT TOP ==================== */}
            <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <span className="inline-flex items-center gap-1.5 text-xs font-display font-extrabold uppercase tracking-wider text-slate-400 shrink-0">
                <BookOpen className="w-4 h-4 text-[#3878f2]" />
                <span>Select Subject:</span>
              </span>

              <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0 flex-1">
                {availableSubjects.map((subj) => {
                  const isSelected = subj.id === activeSubject.id;
                  const subjScores = getStudentSubjectScores(
                    student,
                    subj,
                    subjectGrades
                  );
                  const subjStats = getDynamicStudentStats(
                    student,
                    subj,
                    subjScores
                  );

                  return (
                    <button
                      key={subj.id}
                      type="button"
                      onClick={() => {
                        setHasManualSubjectSelection(true);
                        setSelectedSubjectId(subj.id);
                      }}
                      className={`px-4 py-2.5 rounded-2xl font-display font-bold text-xs sm:text-sm whitespace-nowrap transition-all flex items-center gap-2 cursor-pointer shrink-0 ${
                        isSelected
                          ? 'bg-gradient-to-r from-[#19397c] to-[#3878f2] text-white shadow-[0_8px_20px_rgba(56,120,242,0.3)] scale-[1.02]'
                          : 'bg-slate-100 hover:bg-slate-200/80 text-slate-700'
                      }`}
                    >
                      <span>{subj.subjectName}</span>
                      <span
                        className={`font-mono text-[11px] px-2 py-0.5 rounded-full font-extrabold ${
                          isSelected
                            ? 'bg-[#ffcb39] text-[#19397c]'
                            : subjStats.validCount > 0
                            ? 'bg-[#43be80]/20 text-[#1b7a49]'
                            : subjStats.absentCount > 0
                            ? 'bg-[#fe7d41]/20 text-[#c2410c]'
                            : 'bg-slate-200 text-slate-500'
                        }`}
                      >
                        {subjStats.validCount > 0
                          ? `${subjStats.total}/${subjStats.maxPossible}`
                          : subjStats.absentCount > 0
                          ? 'Abs'
                          : subjStats.pendingCount > 0
                          ? '..'
                          : 'Empty'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* ==================== SMOOTH ANIMATED STUDENT TABS (GRADES / DASHBOARD / RANK) ==================== */}
          {activeTab === 'grades' && (
            <div
              key={`student_grades_${activeSubject.id}_${evalFilter}`}
              className="flex-1 flex flex-col gap-6 animate-smooth-enter"
            >
              {/* Interactive Student Evaluation Filter Bar */}
              {renderStudentFilterBar()}

              {/* Dynamic Interactive Evaluation Grade Cards */}
              {filteredEvaluations.length === 0 ? (
                <div className="bg-white rounded-[28px] p-10 text-center shadow-[0_12px_32px_rgba(25,57,124,0.08)] border border-slate-100 space-y-3 animate-smooth-enter">
                  <Sparkles className="w-8 h-8 text-[#3878f2] mx-auto" />
                  <h3 className="font-display font-extrabold text-slate-900 text-lg">
                    No Evaluations Match This Filter in {activeSubject.subjectName}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-500">
                    Try switching back to &ldquo;All Evaluations&rdquo; to see all {evaluations.length} assessments.
                  </p>
                  <button
                    type="button"
                    onClick={() => setEvalFilter('ALL')}
                    className="px-4 py-2 rounded-xl bg-[#3878f2] text-white font-display font-bold text-xs cursor-pointer"
                  >
                    Show All Evaluations ({evaluations.length})
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {filteredEvaluations.map((ev, idx) => {
                    const isFullMark =
                      ev.score !== null && ev.score >= ev.maxScore;
                    const isSelected = activeEvaluation?.id === ev.id;
                    const scorePct =
                      ev.score !== null
                        ? Math.min(
                            100,
                            Math.round((ev.score / ev.maxScore) * 100)
                          )
                        : 0;

                    return (
                      <div
                        key={ev.id}
                        style={{ animationDelay: `${idx * 65}ms` }}
                        role="button"
                        tabIndex={0}
                        onClick={() => setSelectedEvalId(ev.id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setSelectedEvalId(ev.id);
                          }
                        }}
                        className={`group relative text-left bg-white rounded-[28px] p-6 border-t-8 ${
                          ev.borderRing
                        } flex flex-col justify-between gap-5 transition-all duration-300 cursor-pointer select-none hover:-translate-y-2 animate-smooth-enter ${
                          ev.hoverGlow
                        } ${
                          isSelected
                            ? `${ev.activeRing} -translate-y-1.5`
                            : 'shadow-[0_14px_35px_rgba(25,57,124,0.1)]'
                        }`}
                      >
                        {/* Top Header */}
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <span className="inline-flex items-center gap-1.5 text-xs font-mono font-bold uppercase tracking-wider text-slate-400 group-hover:text-slate-600 transition-colors">
                              <span>Assessment #{ev.assessmentNum}</span>
                              {isSelected && (
                                <span
                                  className="w-2 h-2 rounded-full animate-ping"
                                  style={{ backgroundColor: ev.colorHex }}
                                />
                              )}
                            </span>
                            <h3 className="font-display font-extrabold text-slate-900 text-xl mt-0.5 group-hover:translate-x-0.5 transition-transform">
                              {ev.shortLabel}
                            </h3>
                          </div>
                          <span
                            className={`px-3 py-1 rounded-xl font-display font-bold text-xs transition-transform duration-300 group-hover:scale-105 ${ev.badgeBg}`}
                          >
                            Max {ev.maxScore} pts
                          </span>
                        </div>

                        {/* Center Interactive Score Box */}
                        <div
                          className={`my-1 p-5 rounded-2xl border transition-all duration-300 flex flex-col items-center justify-center text-center min-h-[155px] ${
                            isSelected
                              ? 'bg-slate-50/95 border-slate-200 shadow-inner'
                              : 'bg-slate-50 border-slate-100 group-hover:bg-white group-hover:border-slate-200'
                          }`}
                        >
                          {ev.score !== null ? (
                            <>
                              <div className="font-mono font-extrabold text-5xl text-slate-900 tabular-nums transition-transform duration-300 group-hover:scale-110">
                                {ev.score}
                                <span className="text-xl font-normal text-slate-400">
                                  /{ev.maxScore}
                                </span>
                              </div>

                              <span
                                className={`mt-2.5 inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-display font-bold ${
                                  isFullMark
                                    ? 'bg-[#43be80]/20 text-[#1b7a49]'
                                    : ev.score >= ev.maxScore * 0.75
                                    ? 'bg-[#3878f2]/15 text-[#19397c]'
                                    : 'bg-[#ffcb39]/30 text-[#8a5d00]'
                                }`}
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>
                                  {isFullMark
                                    ? `Perfect Full Mark (${ev.score}/${ev.maxScore})`
                                    : `Score: ${ev.score} / ${ev.maxScore} (${scorePct}%)`}
                                </span>
                              </span>

                              {/* Animated Interactive Score Progress Bar */}
                              <div className="w-full mt-4">
                                <div className="w-full h-2.5 rounded-full bg-slate-200/80 overflow-hidden p-0.5">
                                  <div
                                    style={{
                                      width: `${scorePct}%`,
                                      backgroundColor: ev.colorHex,
                                      animationDelay: `${idx * 65}ms`,
                                    }}
                                    className="h-full rounded-full animate-bar-grow-x bar-shimmer-effect"
                                  />
                                </div>
                              </div>
                            </>
                          ) : ev.absent ? (
                            <>
                              <div className="w-12 h-12 rounded-2xl bg-[#fe7d41]/15 text-[#d95316] flex items-center justify-center mb-2 transition-transform duration-300 group-hover:scale-110">
                                <AlertTriangle className="w-6 h-6" />
                              </div>
                              <span className="font-display font-extrabold text-xl text-[#d95316]">
                                Absent (Abs)
                              </span>
                              <p className="text-xs text-slate-500 mt-1">
                                Marked as Absent in this evaluation
                              </p>
                            </>
                          ) : ev.pending ? (
                            <>
                              <div className="w-12 h-12 rounded-2xl bg-[#ffcb39]/25 text-[#8f6400] flex items-center justify-center mb-2 transition-transform duration-300 group-hover:scale-110">
                                <Clock className="w-6 h-6" />
                              </div>
                              <span className="font-display font-extrabold text-xl text-[#8f6400]">
                                Pending (&apos;..&apos;)
                              </span>
                              <p className="text-xs text-slate-500 mt-1">
                                Evaluation score is currently pending
                              </p>
                            </>
                          ) : (
                            <>
                              <div className="w-12 h-12 rounded-2xl bg-slate-200/70 text-slate-500 flex items-center justify-center mb-2 transition-transform duration-300 group-hover:scale-110">
                                <Minus className="w-6 h-6" />
                              </div>
                              <span className="font-display font-extrabold text-xl text-slate-500">
                                No Record
                              </span>
                            </>
                          )}
                        </div>

                        {/* Interactive Footer with Status Value & Click Action */}
                        <div className="flex items-center justify-between text-xs text-slate-500 pt-2 border-t border-slate-100">
                          <span>Recorded Status:</span>
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-slate-800 px-2.5 py-0.5 rounded bg-slate-100 group-hover:bg-slate-900 group-hover:text-white transition-colors">
                              {ev.absent
                                ? 'Abs'
                                : ev.pending
                                ? '.. (Pending)'
                                : ev.score !== null
                                ? `${ev.score} / ${ev.maxScore}`
                                : 'No Record'}
                            </span>
                            <span
                              className={`inline-flex items-center gap-0.5 font-display font-bold text-[11px] transition-opacity ${
                                isSelected
                                  ? 'opacity-100 text-[#3878f2]'
                                  : 'opacity-60 group-hover:opacity-100 text-slate-600'
                              }`}
                            >
                              <span>{isSelected ? 'Selected' : 'Inspect'}</span>
                              <ArrowUpRight className="w-3.5 h-3.5" />
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Interactive Selected Assessment Spotlight Panel */}
              {activeEvaluation && (
                <div
                  key={`inspector_${activeEvaluation.id}_${activeSubject.id}`}
                  className="bg-white rounded-[28px] p-6 shadow-[0_12px_32px_rgba(25,57,124,0.09)] border-2 border-slate-100 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 dashboard-card-smooth animate-smooth-enter"
                >
                  <div className="flex items-start sm:items-center gap-4">
                    <div
                      className="w-14 h-14 rounded-2xl flex items-center justify-center text-white font-mono font-extrabold text-lg shadow-md shrink-0"
                      style={{ backgroundColor: activeEvaluation.colorHex }}
                    >
                      #{activeEvaluation.assessmentNum}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-mono font-extrabold uppercase tracking-wider text-[#3878f2]">
                          Interactive Assessment Inspector · {activeSubject.subjectName}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-display font-bold bg-slate-100 text-slate-700">
                          {activeEvaluation.shortLabel} (Max {activeEvaluation.maxScore})
                        </span>
                      </div>
                      <h4 className="font-display font-extrabold text-slate-900 text-lg sm:text-xl mt-0.5">
                        {activeEvaluation.score !== null
                          ? `You scored ${activeEvaluation.score} out of ${
                              activeEvaluation.maxScore
                            } (${Math.round(
                              (activeEvaluation.score / activeEvaluation.maxScore) * 100
                            )}%) in ${activeEvaluation.shortLabel}`
                          : activeEvaluation.absent
                          ? `Recorded as Absent (Abs) in ${activeEvaluation.shortLabel}`
                          : activeEvaluation.pending
                          ? `Recorded as Pending ('..') in ${activeEvaluation.shortLabel}`
                          : `No Record for ${activeEvaluation.shortLabel}`}
                      </h4>
                      <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                        {activeEvaluation.score !== null && activeEvaluation.classAvg !== null
                          ? `Class ${student.classGroup} Average for ${activeEvaluation.shortLabel}: ${activeEvaluation.classAvg}/${activeEvaluation.maxScore} · Your difference: ${
                              activeEvaluation.score >= activeEvaluation.classAvg ? '+' : ''
                            }${(activeEvaluation.score - activeEvaluation.classAvg).toFixed(1)} pts`
                          : 'Click any evaluation card above to inspect its live metrics or jump to your visual chart.'}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 self-stretch sm:self-auto">
                    {evaluations.map((ev) => (
                      <button
                        key={ev.id}
                        type="button"
                        onClick={() => setSelectedEvalId(ev.id)}
                        className={`px-3.5 py-2 rounded-xl font-display font-bold text-xs transition-all duration-300 cursor-pointer ${
                          activeEvaluation.id === ev.id
                            ? 'bg-[#19397c] text-white shadow-sm scale-105'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {ev.shortLabel}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setActiveTab('dashboard')}
                      className="px-4 py-2 rounded-xl bg-[#ffcb39] hover:bg-[#f5b800] text-[#19397c] font-display font-extrabold text-xs inline-flex items-center gap-1.5 shadow-xs transition-all cursor-pointer"
                    >
                      <BarChart3 className="w-4 h-4" />
                      <span>View in Dashboard Chart</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Complete Dynamic Row Mirror Table for the Student */}
              <div className="bg-white rounded-[28px] p-6 shadow-[0_12px_32px_rgba(25,57,124,0.08)] dashboard-card-smooth">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                  <div>
                    <h3 className="font-display font-extrabold text-slate-900 text-lg">
                      {activeSubject.subjectName} — Academic Record Summary
                    </h3>
                    <p className="text-xs text-slate-500">
                      Complete overview of all {evaluations.length} official evaluation columns in {activeSubject.subjectName}
                    </p>
                  </div>
                  <span className="text-xs font-mono font-bold px-3 py-1 rounded-xl bg-[#43be80]/15 text-[#1b7a49]">
                    Total: {stats.total} / {stats.maxPossible} pts
                  </span>
                </div>

                <div className="overflow-x-auto rounded-2xl border border-slate-200">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-gradient-to-r from-[#19397c] via-[#2753ac] to-[#3878f2] text-white text-xs font-display">
                        <th className="py-3.5 px-4 text-center whitespace-nowrap">#</th>
                        <th className="py-3.5 px-4 whitespace-nowrap">Class</th>
                        <th className="py-3.5 px-4 whitespace-nowrap">Student Name</th>
                        <th className="py-3.5 px-4 text-center whitespace-nowrap">Code</th>
                        {evaluations.map((ev) => (
                          <th
                            key={ev.id}
                            className="py-3.5 px-4 text-center bg-white/12 whitespace-nowrap"
                          >
                            <span className="block">{ev.shortLabel}</span>
                            <span className="block text-[10px] font-mono text-[#ffcb39]">
                              Max: {ev.maxScore}
                            </span>
                          </th>
                        ))}
                        <th className="py-3.5 px-4 text-center bg-[#ffcb39] text-[#19397c] font-bold whitespace-nowrap">
                          Total Score
                        </th>
                      </tr>
                    </thead>
                    <tbody className="text-sm">
                      <tr className="bg-slate-50/50 font-medium text-slate-800">
                        <td className="py-4 px-4 text-center font-mono">
                          {student.serialNumber}
                        </td>
                        <td className="py-4 px-4 font-mono font-bold text-[#2753ac]">
                          {student.classGroup}
                        </td>
                        <td className="py-4 px-4 font-bold text-slate-900 whitespace-nowrap">
                          {student.name}
                        </td>
                        <td className="py-4 px-4 text-center font-mono font-bold">
                          <span className="px-2.5 py-1 rounded-lg bg-slate-200/80 text-slate-900">
                            {student.code}
                          </span>
                        </td>
                        {evaluations.map((ev) => (
                          <td
                            key={ev.id}
                            onClick={() => setSelectedEvalId(ev.id)}
                            className={`py-4 px-4 text-center font-mono font-bold text-base cursor-pointer transition-colors whitespace-nowrap ${
                              activeEvaluation?.id === ev.id
                                ? ev.cellHighlight
                                : 'hover:bg-slate-100'
                            }`}
                          >
                            {ev.absent ? (
                              <span className="px-2.5 py-1 rounded-md bg-[#fe7d41]/15 text-[#d95316] text-xs">
                                Absent (Abs)
                              </span>
                            ) : ev.pending ? (
                              <span className="px-2.5 py-1 rounded-md bg-[#ffcb39]/25 text-[#8f6400] text-xs">
                                Pending (..)
                              </span>
                            ) : ev.score !== null ? (
                              <span>
                                {ev.score}
                                <span className="text-xs font-normal text-slate-400">
                                  /{ev.maxScore}
                                </span>
                              </span>
                            ) : (
                              <span className="text-xs font-display font-semibold text-slate-400">
                                No Record
                              </span>
                            )}
                          </td>
                        ))}
                        <td className="py-4 px-4 text-center font-mono font-extrabold text-lg bg-[#ffcb39]/15 text-[#19397c] whitespace-nowrap">
                          {stats.validCount > 0
                            ? `${stats.total} / ${stats.maxPossible}`
                            : '-'}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ==================== TAB 2 (YELLOW): STUDENT PERSONAL DASHBOARD (DYNAMIC N-COLUMN CHART + LINE CHART) ==================== */}
          {activeTab === 'dashboard' && (
            <div
              key={`student_dashboard_${activeSubject.id}_${evalFilter}`}
              className="flex-1 flex flex-col gap-6 animate-smooth-enter"
            >
              {/* Interactive Student Evaluation Filter Bar in Dashboard */}
              {renderStudentFilterBar()}

              {/* CHART 1: LARGE SINGLE-STUDENT DYNAMIC N-EVALUATION COLUMN CHART */}
              <div className="bg-white rounded-[28px] p-6 sm:p-8 shadow-[0_14px_40px_rgba(25,57,124,0.12)] flex flex-col gap-6 dashboard-card-smooth">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h2 className="font-display font-extrabold text-slate-900 text-xl sm:text-2xl">
                      {activeSubject.subjectName} — Personal Evaluations Column Chart
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                      Displays {dashboardEvaluations.length} of {evaluations.length} evaluations in {activeSubject.subjectName} — Click any evaluation button to filter
                    </p>
                  </div>
                  {renderInteractiveEvalChips()}
                </div>

                {/* Big N-Column Stage tailored for a single student */}
                {dashboardEvaluations.length > 0 ? (
                  <div className="overflow-x-auto pb-2 student-chart-scroll">
                    <div
                      key={`col_chart_${activeSubject.id}_${evalFilter}_${dashboardEvaluations
                        .map((e) => `${e.id}:${e.raw}:${e.maxScore}`)
                        .join('_')}`}
                      style={{
                        minWidth: `${Math.max(dashboardEvaluations.length * 165, 860)}px`,
                      }}
                      className="relative h-[290px] sm:h-[350px] pt-8 sm:pt-10 pb-5 sm:pb-6 pl-10 pr-6 sm:px-14 bg-slate-50/90 rounded-3xl border border-slate-200/80 flex items-end justify-around gap-5 sm:gap-10"
                    >
                      {/* Horizontal Reference Grid Lines */}
                      <div
                        aria-hidden="true"
                        className="absolute inset-x-3 sm:inset-x-6 top-8 sm:top-10 bottom-14 sm:bottom-16 flex flex-col justify-between pointer-events-none"
                      >
                        {chartReferenceScale.map((mark) => (
                          <div
                            key={mark}
                            className="w-full border-b border-dashed border-slate-200/90 flex items-center"
                          >
                            <span className="text-[10px] sm:text-[11px] font-mono font-bold text-slate-400 -mt-4 bg-slate-50 pr-1.5 sm:pr-2">
                              {mark}
                            </span>
                          </div>
                        ))}
                      </div>

                      {/* All Dynamic Evaluation Slots */}
                      {dashboardEvaluations.map((ev, idx) => {
                        const hasScore = ev.score !== null;
                        const heightPct = hasScore
                          ? Math.min(
                              100,
                              Math.max(((ev.score as number) / ev.maxScore) * 100, 8)
                            )
                          : 0;

                        return (
                          <div
                            key={ev.id}
                            onClick={() => toggleDashboardEvalChip(ev.id)}
                            title={`Click to toggle filter for ${ev.shortLabel}`}
                            style={{ animationDelay: `${idx * 65}ms` }}
                            className="relative z-10 flex-1 max-w-[180px] h-full flex flex-col items-center justify-end group animate-smooth-enter cursor-pointer"
                          >
                            {/* Top Score Badge or Empty/Absent Notice */}
                            <div className="mb-2 sm:mb-3 text-center">
                              {hasScore ? (
                                <div className="inline-flex flex-col items-center">
                                  <span className="font-mono font-extrabold text-lg sm:text-3xl text-slate-900 tabular-nums">
                                    {ev.score}
                                    <span className="text-[10px] sm:text-xs font-normal text-slate-400">
                                      /{ev.maxScore}
                                    </span>
                                  </span>
                                  <span className="text-[10px] sm:text-[11px] font-display font-bold text-slate-500">
                                    {Math.round(((ev.score as number) / ev.maxScore) * 100)}%
                                  </span>
                                </div>
                              ) : (
                                <div className="px-2 sm:px-3 py-1 sm:py-1.5 rounded-xl bg-white border border-slate-200 shadow-2xs">
                                  <span className="block font-display font-bold text-[10px] sm:text-xs text-[#d95316]">
                                    {ev.absent
                                      ? 'Absent'
                                      : ev.pending
                                      ? "Pending '..'"
                                      : 'No Record'}
                                  </span>
                                </div>
                              )}
                            </div>

                            {/* Column Area: ONLY renders a column if the student actually has a score! */}
                            <div className="w-full h-[170px] sm:h-[200px] flex items-end justify-center">
                              {hasScore ? (
                                <div
                                  style={{
                                    height: `${heightPct}%`,
                                    animationDelay: `${idx * 75}ms`,
                                  }}
                                  className={`w-full max-w-[68px] sm:max-w-[105px] rounded-t-2xl sm:rounded-t-3xl bg-gradient-to-t ${ev.gradient} animate-bar-grow-y bar-shimmer-effect shadow-[0_12px_28px_rgba(25,57,124,0.18)] group-hover:brightness-105 group-hover:scale-x-105 transition-transform relative flex items-start justify-center pt-2.5 sm:pt-3`}
                                >
                                  <span className="w-5 sm:w-8 h-1 sm:h-1.5 rounded-full bg-white/40" />
                                </div>
                              ) : (
                                /* No column rendered when absent or empty! Just a flat dashed base marker */
                                <div className="w-full max-w-[68px] sm:max-w-[105px] h-2 rounded-full border-2 border-dashed border-slate-300 bg-slate-200/40" />
                              )}
                            </div>

                            {/* Bottom X-Axis Label */}
                            <div className="mt-2.5 sm:mt-3 text-center">
                              <span className="block font-display font-extrabold text-xs sm:text-base text-slate-800 truncate max-w-[130px] group-hover:text-[#3878f2] transition-colors">
                                {ev.shortLabel}
                              </span>
                              <span className="block text-[11px] font-mono text-slate-400">
                                {hasScore
                                  ? 'Column Active'
                                  : ev.absent
                                  ? 'Absent'
                                  : 'No Record'}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div className="h-[220px] bg-slate-50/90 rounded-3xl border border-slate-200/80 flex flex-col items-center justify-center text-center p-6">
                    <AlertTriangle className="w-8 h-8 text-[#fe7d41] mb-2" />
                    <p className="font-display font-bold text-slate-700">
                      No Evaluations Match Current Filter
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setEvalFilter('ALL');
                        setSelectedDashboardEvalIds([]);
                      }}
                      className="mt-3 px-4 py-2 rounded-xl bg-[#19397c] text-white font-display font-bold text-xs cursor-pointer hover:bg-[#3878f2] transition-colors"
                    >
                      Show All Evaluations
                    </button>
                  </div>
                )}
              </div>

              {/* CHART 2: INTERACTIVE PERFORMANCE TRAJECTORY LINE CHART */}
              <div className="bg-white rounded-[28px] p-6 sm:p-8 shadow-[0_14px_40px_rgba(25,57,124,0.12)] flex flex-col gap-6 dashboard-card-smooth">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h2 className="font-display font-extrabold text-slate-900 text-xl sm:text-2xl flex items-center gap-2.5">
                      {trendAnalysis.direction === 'up' ||
                      trendAnalysis.direction === 'peak' ? (
                        <TrendingUp className="w-6 h-6 text-[#43be80]" />
                      ) : trendAnalysis.direction === 'down' ? (
                        <TrendingDown className="w-6 h-6 text-[#fe7d41]" />
                      ) : (
                        <Sparkles className="w-6 h-6 text-[#3878f2]" />
                      )}
                      <span>
                        {activeSubject.subjectName} — Performance Trajectory Line Chart
                      </span>
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                      Interactive trajectory across {lineChartPoints.length} graded of {dashboardEvaluations.length} filtered evaluations
                    </p>
                  </div>

                  {/* Direction Indicator Badge */}
                  <div
                    className={`px-4 py-2 rounded-2xl font-display font-extrabold text-xs sm:text-sm flex items-center gap-2 ${
                      trendAnalysis.direction === 'up' ||
                      trendAnalysis.direction === 'peak'
                        ? 'bg-[#43be80]/15 text-[#1b7a49]'
                        : trendAnalysis.direction === 'down'
                        ? 'bg-[#fe7d41]/15 text-[#c2410c]'
                        : 'bg-[#3878f2]/12 text-[#19397c]'
                    }`}
                  >
                    {trendAnalysis.direction === 'up' && (
                      <>
                        <TrendingUp className="w-4 h-4" />
                        <span>Trending Upward 📈</span>
                      </>
                    )}
                    {trendAnalysis.direction === 'peak' && (
                      <>
                        <Award className="w-4 h-4" />
                        <span>Steady at 100% Full Marks 🏆</span>
                      </>
                    )}
                    {trendAnalysis.direction === 'down' && (
                      <>
                        <TrendingDown className="w-4 h-4" />
                        <span>Trending Downward 📉</span>
                      </>
                    )}
                    {(trendAnalysis.direction === 'steady' ||
                      trendAnalysis.direction === 'absent' ||
                      trendAnalysis.direction === 'empty') && (
                      <>
                        <Minus className="w-4 h-4" />
                        <span>
                          {trendAnalysis.direction === 'steady'
                            ? 'Steady Level ➡️'
                            : 'Awaiting Graded Points'}
                        </span>
                      </>
                    )}
                  </div>
                </div>

                {/* Interactive Evaluation Filter Chips for Line Chart */}
                {renderInteractiveEvalChips()}

                {/* SVG Line Chart Canvas with Wide Spacing & Smooth Horizontal Scrollbar */}
                <div className="w-full bg-slate-50/90 rounded-3xl border border-slate-200/80 p-4 sm:p-6 overflow-x-auto student-chart-scroll">
                  {lineChartPoints.length > 0 ? (
                    <div
                      key={`line_chart_${activeSubject.id}_${evalFilter}_${dashboardEvaluations
                        .map((e) => `${e.id}:${e.raw}:${e.maxScore}`)
                        .join('_')}`}
                      style={{ minWidth: `${lineChartMetrics.chartWidth}px` }}
                      className="pb-2"
                    >
                      <svg
                        viewBox={`0 0 ${lineChartMetrics.chartWidth} 245`}
                        className="w-full h-[240px] sm:h-[265px] overflow-visible"
                        role="img"
                        aria-label="Student score progression line chart"
                      >
                        <defs>
                          <linearGradient id="lineAreaGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#3878f2" stopOpacity="0.28" />
                            <stop offset="100%" stopColor="#43be80" stopOpacity="0.02" />
                          </linearGradient>
                          <linearGradient id="lineStrokeGrad" x1="0" y1="0" x2="1" y2="0">
                            <stop offset="0%" stopColor="#ffcb39" />
                            <stop offset="50%" stopColor="#43be80" />
                            <stop offset="100%" stopColor="#3878f2" />
                          </linearGradient>
                        </defs>

                        {/* Horizontal Grid Lines */}
                        {[
                          { val: chartReferenceScale[0], y: 35 },
                          { val: chartReferenceScale[1], y: 72.5 },
                          { val: chartReferenceScale[2], y: 110 },
                          { val: chartReferenceScale[3], y: 147.5 },
                          { val: chartReferenceScale[4], y: 185 },
                        ].map((g) => (
                          <g key={g.y}>
                            <line
                              x1="55"
                              y1={g.y}
                              x2={lineChartMetrics.gridRightX}
                              y2={g.y}
                              stroke="#e2e8f0"
                              strokeDasharray="5 5"
                              strokeWidth="1.5"
                            />
                            <text
                              x="44"
                              y={g.y + 4}
                              textAnchor="end"
                              className="fill-slate-400 font-mono text-[11px] font-bold"
                            >
                              {g.val}
                            </text>
                          </g>
                        ))}

                        {/* Subtle Vertical Slot Guides so each X-axis title aligns clearly with its point */}
                        {lineChartSlots.map((slot) => (
                          <line
                            key={`guide_${slot.id}`}
                            x1={slot.x}
                            y1="35"
                            x2={slot.x}
                            y2="195"
                            stroke="#e2e8f0"
                            strokeDasharray="3 4"
                            strokeWidth="1"
                          />
                        ))}

                        {/* Shaded Area under Line if >= 2 points */}
                        {lineChartPoints.length >= 2 && (
                          <path
                            d={`M ${lineChartPoints[0].x} 185 ${lineChartPoints
                              .map((p) => `L ${p.x} ${p.y}`)
                              .join(' ')} L ${
                              lineChartPoints[lineChartPoints.length - 1].x
                            } 185 Z`}
                            fill="url(#lineAreaGrad)"
                            className="animate-smooth-enter"
                          />
                        )}

                        {/* Connecting Line Path */}
                        {lineChartPoints.length >= 2 && (
                          <polyline
                            fill="none"
                            stroke="url(#lineStrokeGrad)"
                            strokeWidth="5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            points={lineChartPoints.map((p) => `${p.x},${p.y}`).join(' ')}
                            className="animate-svg-draw"
                          />
                        )}

                        {/* Clear Pill-Framed X-Axis Labels for all Dynamic Evaluation slots */}
                        {lineChartSlots.map((slot) => (
                          <g
                            key={slot.id}
                            onClick={() => toggleDashboardEvalChip(slot.id)}
                            className="cursor-pointer"
                          >
                            <rect
                              x={slot.x - 62}
                              y="200"
                              width="124"
                              height="28"
                              rx="9"
                              fill="#ffffff"
                              stroke={slot.score !== null ? slot.colorHex : '#cbd5e1'}
                              strokeWidth="1.5"
                            />
                            <text
                              x={slot.x}
                              y="218"
                              textAnchor="middle"
                              className="fill-[#19397c] font-display text-xs font-extrabold"
                            >
                              {slot.shortLabel}
                            </text>
                          </g>
                        ))}

                        {/* Data Nodes & Score Callouts */}
                        {lineChartPoints.map((pt, pIdx) => (
                          <g
                            key={pt.id}
                            onClick={() => toggleDashboardEvalChip(pt.id)}
                            style={{ animationDelay: `${120 + pIdx * 80}ms` }}
                            className="animate-chip-spring cursor-pointer"
                          >
                            <circle
                              cx={pt.x}
                              cy={pt.y}
                              r="12"
                              fill={pt.color}
                              fillOpacity="0.25"
                            />
                            <circle
                              cx={pt.x}
                              cy={pt.y}
                              r="7.5"
                              fill={pt.color}
                              stroke="#ffffff"
                              strokeWidth="2.5"
                            />
                            <rect
                              x={pt.x - 36}
                              y={pt.y - 38}
                              width="72"
                              height="24"
                              rx="8"
                              fill="#19397c"
                            />
                            <text
                              x={pt.x}
                              y={pt.y - 22}
                              textAnchor="middle"
                              className="fill-white font-mono text-xs font-extrabold"
                            >
                              {pt.score}/{pt.maxScore}
                            </text>
                          </g>
                        ))}
                      </svg>
                    </div>
                  ) : (
                    <div className="h-[180px] flex flex-col items-center justify-center text-center text-slate-400">
                      <AlertTriangle className="w-8 h-8 text-[#fe7d41] mb-2" />
                      <p className="font-display font-bold text-slate-700">
                        No Numeric Points to Plot on Line Chart
                      </p>
                      <p className="text-xs text-slate-400 mt-0.5">
                        At least one graded evaluation in the active filter is required to draw your performance line.
                      </p>
                      {(evalFilter !== 'ALL' ||
                        selectedDashboardEvalIds.length > 0) && (
                        <button
                          type="button"
                          onClick={() => {
                            setEvalFilter('ALL');
                            setSelectedDashboardEvalIds([]);
                          }}
                          className="mt-3 px-4 py-1.5 rounded-xl bg-[#19397c] text-white font-display font-bold text-xs cursor-pointer hover:bg-[#3878f2] transition-colors"
                        >
                          Reset Filter to All Evaluations
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ==================== TAB 3 (ORANGE): PRIVATE STUDENT RANK SHOWCASE (NO OTHER STUDENTS SHOWN) ==================== */}
          {activeTab === 'rank' && (
            <div
              key={`student_rank_${activeSubject.id}`}
              className="flex-1 flex flex-col gap-6 animate-smooth-enter"
            >
              {/* Main Celebratory Private Rank Showcase Card */}
              <div className="relative overflow-hidden bg-gradient-to-br from-[#19397c] via-[#234b9e] to-[#3878f2] rounded-[32px] p-8 sm:p-10 text-white shadow-[0_20px_50px_rgba(25,57,124,0.28)] border border-white/15">
                {/* Decorative Soft Glow Circles */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-[#ffcb39]/20 blur-3xl"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -bottom-24 -left-24 w-72 h-72 rounded-full bg-[#43be80]/20 blur-3xl"
                />

                <div className="relative z-10 flex flex-col items-center text-center max-w-2xl mx-auto gap-5">
                  {/* Privacy Shield Indicator */}
                  <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/12 border border-white/20 text-xs font-display font-bold text-[#ffcb39]">
                    <ShieldCheck className="w-4 h-4 text-[#43be80]" />
                    <span>
                      Private Academic Standing ({activeSubject.subjectName}) · Visible Only to You
                    </span>
                  </div>

                  {/* Giant Animated Rank Medal / Trophy Emblem */}
                  <div className="relative my-2 group animate-trophy-spring">
                    <div className="w-36 h-36 sm:w-40 sm:h-40 rounded-[36px] bg-gradient-to-br from-[#ffcb39] via-[#ffb020] to-[#fe7d41] p-1.5 shadow-[0_18px_45px_rgba(254,125,65,0.45)] transition-transform duration-500 hover:scale-105">
                      <div className="w-full h-full rounded-[31px] bg-[#19397c] flex flex-col items-center justify-center border-2 border-white/25">
                        <Trophy className="w-8 h-8 text-[#ffcb39] mb-1" />
                        <span className="text-[11px] font-display font-extrabold uppercase tracking-widest text-white/75">
                          Your Rank
                        </span>
                        <span className="font-mono font-extrabold text-4xl sm:text-5xl text-white leading-none mt-0.5">
                          #{overallRankInfo.rank}
                        </span>
                      </div>
                    </div>

                    <div className="-bottom-3 left-1/2 -translate-x-1/2 absolute px-4 py-1 rounded-full bg-[#43be80] text-white font-display font-extrabold text-xs shadow-lg whitespace-nowrap border-2 border-white">
                      {formatOrdinal(overallRankInfo.rank)} Place in {activeSubject.subjectName}
                    </div>
                  </div>

                  {/* Student Name & Rank Headline */}
                  <div className="mt-3 space-y-2">
                    <h2 className="font-display font-extrabold text-2xl sm:text-4xl tracking-tight text-white">
                      {student.name}
                    </h2>
                    <p className="text-sm sm:text-base text-white/85 max-w-xl mx-auto leading-relaxed">
                      In <strong className="text-[#ffcb39]">{activeSubject.subjectName}</strong>, you are officially ranked{' '}
                      <strong className="text-[#ffcb39] font-extrabold">
                        #{overallRankInfo.rank} out of {overallRankInfo.totalStudents} students
                      </strong>{' '}
                      across the entire school, and{' '}
                      <strong className="text-[#43be80] font-extrabold">
                        #{classRankInfo.rank} out of {classRankInfo.totalInClass}
                      </strong>{' '}
                      within <strong className="text-white">Class {student.classGroup}</strong>.
                    </p>
                  </div>
                </div>
              </div>

              {/* 3 Elegant Personal Rank & Performance Metric Cards (Strictly Private to This Student) */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {/* Card 1: Overall School Standing */}
                <div className="bg-white rounded-[28px] p-6 shadow-[0_14px_35px_rgba(25,57,124,0.1)] border-t-8 border-[#fe7d41] flex flex-col justify-between gap-4 hover:-translate-y-1.5 transition-all duration-300">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono font-extrabold uppercase tracking-wider text-slate-400">
                      All-School Standing
                    </span>
                    <div className="w-10 h-10 rounded-2xl bg-[#fe7d41]/15 text-[#fe7d41] flex items-center justify-center">
                      <Trophy className="w-5 h-5" />
                    </div>
                  </div>

                  <div className="my-2">
                    <div className="flex items-baseline gap-2">
                      <span className="font-mono font-extrabold text-5xl text-slate-900">
                        #{overallRankInfo.rank}
                      </span>
                      <span className="font-display font-bold text-sm text-slate-400">
                        of {overallRankInfo.totalStudents} Students
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-2">
                      Ranked in the{' '}
                      <strong className="text-[#fe7d41]">
                        Top {overallRankInfo.topPercentile}%
                      </strong>{' '}
                      of all Grade 8 students in {activeSubject.subjectName}.
                    </p>
                  </div>

                  {/* Standing Progress Bar */}
                  <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                    <div
                      style={{
                        width: `${Math.max(
                          12,
                          100 -
                            Math.round(
                              ((overallRankInfo.rank - 1) /
                                Math.max(overallRankInfo.totalStudents, 1)) *
                                100
                            )
                        )}%`,
                      }}
                      className="h-full bg-gradient-to-r from-[#fe7d41] to-[#ffcb39] rounded-full animate-bar-grow-x bar-shimmer-effect"
                    />
                  </div>
                </div>

                {/* Card 2: Class Section Standing (8A / 8B) */}
                <div className="bg-white rounded-[28px] p-6 shadow-[0_14px_35px_rgba(25,57,124,0.1)] border-t-8 border-[#ffcb39] flex flex-col justify-between gap-4 hover:-translate-y-1.5 transition-all duration-300">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono font-extrabold uppercase tracking-wider text-slate-400">
                      Class {student.classGroup} Standing
                    </span>
                    <div className="w-10 h-10 rounded-2xl bg-[#ffcb39]/25 text-[#8a5d00] flex items-center justify-center">
                      <Medal className="w-5 h-5" />
                    </div>
                  </div>

                  <div className="my-2">
                    <div className="flex items-baseline gap-2">
                      <span className="font-mono font-extrabold text-5xl text-slate-900">
                        #{classRankInfo.rank}
                      </span>
                      <span className="font-display font-bold text-sm text-slate-400">
                        of {classRankInfo.totalInClass} in Class {student.classGroup}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-2">
                      Your private position among your classmates in section{' '}
                      <strong className="text-slate-800">{student.classGroup}</strong>.
                    </p>
                  </div>

                  <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                    <div
                      style={{
                        width: `${Math.max(
                          12,
                          100 -
                            Math.round(
                              ((classRankInfo.rank - 1) /
                                Math.max(classRankInfo.totalInClass, 1)) *
                                100
                            )
                        )}%`,
                        animationDelay: '60ms',
                      }}
                      className="h-full bg-gradient-to-r from-[#ffcb39] to-[#43be80] rounded-full animate-bar-grow-x bar-shimmer-effect"
                    />
                  </div>
                </div>

                {/* Card 3: Personal Score & Average Basis */}
                <div className="bg-white rounded-[28px] p-6 shadow-[0_14px_35px_rgba(25,57,124,0.1)] border-t-8 border-[#43be80] flex flex-col justify-between gap-4 hover:-translate-y-1.5 transition-all duration-300">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono font-extrabold uppercase tracking-wider text-slate-400">
                      Your Score Basis
                    </span>
                    <div className="w-10 h-10 rounded-2xl bg-[#43be80]/15 text-[#1b7a49] flex items-center justify-center">
                      <Star className="w-5 h-5" />
                    </div>
                  </div>

                  <div className="my-2">
                    <div className="flex items-baseline gap-2">
                      <span className="font-mono font-extrabold text-5xl text-slate-900">
                        {stats.validCount > 0 ? stats.average.toFixed(1) : '0.0'}
                      </span>
                      <span className="font-display font-bold text-sm text-slate-400">
                        / 20 Average
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-2">
                      Total Points Earned:{' '}
                      <strong className="text-[#1b7a49]">
                        {stats.total} / {stats.maxPossible} pts
                      </strong>{' '}
                      across {stats.validCount} graded evaluations.
                    </p>
                  </div>

                  <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                    <div
                      style={{
                        width: `${
                          stats.validCount > 0
                            ? Math.min(100, Math.round((stats.average / 20) * 100))
                            : 0
                        }%`,
                        animationDelay: '120ms',
                      }}
                      className="h-full bg-gradient-to-r from-[#43be80] to-[#3878f2] rounded-full animate-bar-grow-x bar-shimmer-effect"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

export default StudentWorkspace;
