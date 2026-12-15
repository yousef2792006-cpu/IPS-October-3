import {
  StudentRecord,
  DeletedStudentInfo,
  SubjectConfig,
  SubjectGradeDoc,
  EvaluationColumn,
  DEFAULT_SUBJECTS,
  DEFAULT_EVAL_COLUMNS,
  MAIN_SUBJECT_ID,
  OFFICIAL_STUDENT_CODE_BY_ID,
  LEGACY_STUDENT_CODES,
  parseScore,
  isAbsent,
  isPending,
  getStudentSubjectScores,
  getDynamicStudentStats,
  normalizeSubjectConfig,
} from '../data/students';

// ============================================================================
// LAYER 1: STRICT SCHEMA & SCORE VALIDATION ENGINE
// Synchronized 1:1 with firestore.rules to guarantee zero rejected writes
// ============================================================================

export const GRADE_VALUE_REGEX =
  /^(\d{1,5}(\.\d{1,2})?|Abs|abs|absent|\.\.|\.|\?|غ)?$/;

export function sanitizeGradeValue(raw: unknown): string {
  const trimmed = String(raw ?? '')
    .trim()
    .slice(0, 16);
  if (!trimmed) return '';
  if (GRADE_VALUE_REGEX.test(trimmed)) {
    return trimmed;
  }
  const parsed = parseScore(trimmed);
  if (parsed !== null) {
    return String(parsed);
  }
  if (isAbsent(trimmed)) return 'Abs';
  if (isPending(trimmed)) return '..';
  return '';
}

export function sanitizeStudentForFirestore(st: StudentRecord): StudentRecord {
  const cleanId =
    String(st.id)
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .slice(0, 64) || `std_${Date.now()}`;
  const serial = Number.isFinite(Number(st.serialNumber))
    ? Math.min(Math.max(Math.round(Number(st.serialNumber)), 1), 10000)
    : 1;
  const classGroup: '8A' | '8B' = st.classGroup === '8B' ? '8B' : '8A';
  const name = (st.name || 'Student').trim().slice(0, 120) || 'Student';
  const rawCode = (st.code || 'AA00').trim().toUpperCase().slice(0, 24) || 'AA00';
  const officialCode = OFFICIAL_STUDENT_CODE_BY_ID[cleanId];
  const code =
    officialCode &&
    (LEGACY_STUDENT_CODES.has(rawCode) || !/^[A-Z]{2}\d{2}$/.test(rawCode))
      ? officialCode
      : rawCode;

  return {
    id: cleanId,
    serialNumber: serial,
    classGroup,
    name,
    code,
    monthExam1: sanitizeGradeValue(st.monthExam1),
    eval1: sanitizeGradeValue(st.eval1),
    eval2: sanitizeGradeValue(st.eval2),
    eval3: sanitizeGradeValue(st.eval3),
    eval4: sanitizeGradeValue(st.eval4),
    eval5: sanitizeGradeValue(st.eval5),
    monthExam2: sanitizeGradeValue(st.monthExam2),
    isCustom: Boolean(st.isCustom),
    updatedAt: Number.isFinite(st.updatedAt) ? Number(st.updatedAt) : Date.now(),
  };
}

export function sanitizeSubjectForFirestore(subj: SubjectConfig): SubjectConfig {
  const cleanId =
    String(subj.id)
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .slice(0, 64) || `subj_${Date.now()}`;
  const teacherCode =
    (subj.teacherCode || 'T01').trim().toUpperCase().slice(0, 24) || 'T01';
  const teacherName =
    (subj.teacherName || 'Teacher').trim().slice(0, 120) || 'Teacher';
  const subjectName =
    (subj.subjectName || 'Subject').trim().slice(0, 80) || 'Subject';

  const rawCols =
    Array.isArray(subj.columns) && subj.columns.length > 0
      ? subj.columns
      : DEFAULT_EVAL_COLUMNS;

  const columns: EvaluationColumn[] = rawCols.slice(0, 60).map((col, idx) => ({
    id:
      String(col.id || `col_${idx + 1}`)
        .replace(/[^a-zA-Z0-9_-]/g, '_')
        .slice(0, 48) || `col_${idx + 1}`,
    label:
      String(col.label || `Evaluation ${idx + 1}`).trim().slice(0, 48) ||
      `Evaluation ${idx + 1}`,
    maxScore:
      Number.isFinite(Number(col.maxScore)) && Number(col.maxScore) > 0
        ? Math.min(Math.round(Number(col.maxScore) * 100) / 100, 10000)
        : 20,
    isDefault: Boolean(col.isDefault),
    createdAt: Number.isFinite(col.createdAt) ? Number(col.createdAt) : Date.now(),
  }));

  return {
    id: cleanId,
    teacherCode,
    teacherName,
    subjectName,
    columns,
    updatedAt: Number.isFinite(subj.updatedAt) ? Number(subj.updatedAt) : Date.now(),
  };
}

export function sanitizeSubjectGradeDoc(docData: SubjectGradeDoc): SubjectGradeDoc {
  const subjectId = String(docData.subjectId || MAIN_SUBJECT_ID)
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 64);
  const studentId = String(docData.studentId || 'std_1')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 64);
  const id = `${subjectId}__${studentId}`.slice(0, 128);

  const cleanScores: Record<string, string> = {};
  if (docData.scores && typeof docData.scores === 'object') {
    Object.entries(docData.scores)
      .slice(0, 60)
      .forEach(([k, v]) => {
        const cleanKey = String(k).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 48);
        if (cleanKey) {
          cleanScores[cleanKey] = sanitizeGradeValue(v);
        }
      });
  }

  return {
    id,
    subjectId,
    studentId,
    scores: cleanScores,
    updatedAt: Number.isFinite(docData.updatedAt)
      ? Number(docData.updatedAt)
      : Date.now(),
  };
}

// ============================================================================
// LAYER 2: CROSS-DEVICE DELETED REGISTRY & BATCH CHUNKING
// Ensures deleted custom/original students show "Removed" across all browsers
// ============================================================================

export interface DeletedRegistryDoc {
  seeded: boolean;
  entries: Record<string, DeletedStudentInfo>;
  updatedAt: number;
}

export function sanitizeDeletedRegistryMap(
  rawMap: Record<string, DeletedStudentInfo> | undefined | null
): Record<string, DeletedStudentInfo> {
  const clean: Record<string, DeletedStudentInfo> = {};
  if (!rawMap || typeof rawMap !== 'object') return clean;

  Object.entries(rawMap)
    .slice(0, 500)
    .forEach(([codeKey, info]) => {
      if (!info || typeof info !== 'object') return;
      const rawUpperCode = String(info.code || codeKey)
        .trim()
        .toUpperCase()
        .slice(0, 24);
      if (!rawUpperCode) return;
      const cleanId = String(info.id || `std_${rawUpperCode}`).slice(0, 64);
      const officialCode = OFFICIAL_STUDENT_CODE_BY_ID[cleanId];
      const upperCode =
        officialCode &&
        (LEGACY_STUDENT_CODES.has(rawUpperCode) ||
          !/^[A-Z]{2}\d{2}$/.test(rawUpperCode))
          ? officialCode
          : rawUpperCode;
      clean[upperCode] = {
        id: cleanId,
        code: upperCode,
        name: String(info.name || 'Student').trim().slice(0, 120) || 'Student',
        classGroup: info.classGroup === '8B' ? '8B' : '8A',
        deletedAt: Number.isFinite(info.deletedAt)
          ? Number(info.deletedAt)
          : Date.now(),
      };
    });
  return clean;
}

export function chunkArray<T>(items: T[], chunkSize = 450): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += chunkSize) {
    chunks.push(items.slice(i, i + chunkSize));
  }
  return chunks;
}

// ============================================================================
// LAYER 3: PRIVACY-SAFE CLASS & SUBJECT ANALYTICS ENGINE
// Isolates rank & class average calculation so Student UI only consumes
// anonymized aggregate metrics without exposing peer PII.
// ============================================================================

export interface AnonymizedStudentSubjectAggregates {
  columnAverages: Record<string, number | null>;
  overallRankInfo: {
    rank: number;
    totalStudents: number;
    topPercentile: number;
  };
  classRankInfo: {
    rank: number;
    totalInClass: number;
  };
}

export function computeAnonymizedSubjectAggregates(
  allStudents: StudentRecord[],
  activeSubject: SubjectConfig,
  subjectGrades: Record<string, SubjectGradeDoc>,
  targetStudentCode: string,
  targetClassGroup: '8A' | '8B'
): AnonymizedStudentSubjectAggregates {
  const classPeers = allStudents.filter((s) => s.classGroup === targetClassGroup);

  // 1. Per-column class averages for the student's class group
  const columnAverages: Record<string, number | null> = {};
  for (const col of activeSubject.columns) {
    const validScores = classPeers
      .map((peer) => {
        const peerScores = getStudentSubjectScores(
          peer,
          activeSubject,
          subjectGrades
        );
        return parseScore(peerScores[col.id] ?? '');
      })
      .filter((v): v is number => v !== null);

    if (validScores.length === 0) {
      columnAverages[col.id] = null;
    } else {
      const sum = validScores.reduce((a, b) => a + b, 0);
      columnAverages[col.id] = +(sum / validScores.length).toFixed(1);
    }
  }

  // 2. Anonymized rank calculation (sorted by average, total, absences, serial)
  const rankComparator = (
    a: {
      code: string;
      serialNumber: number;
      average: number;
      total: number;
      absentCount: number;
    },
    b: {
      code: string;
      serialNumber: number;
      average: number;
      total: number;
      absentCount: number;
    }
  ) => {
    if (b.average !== a.average) return b.average - a.average;
    if (b.total !== a.total) return b.total - a.total;
    if (a.absentCount !== b.absentCount) return a.absentCount - b.absentCount;
    return a.serialNumber - b.serialNumber;
  };

  const normalizedTargetCode = targetStudentCode.trim().toUpperCase();

  const allScoredSummaries = allStudents
    .map((st) => {
      const sc = getStudentSubjectScores(st, activeSubject, subjectGrades);
      const stStats = getDynamicStudentStats(st, activeSubject, sc);
      return {
        code: st.code.trim().toUpperCase(),
        classGroup: st.classGroup,
        serialNumber: st.serialNumber,
        average: stStats.average,
        total: stStats.total,
        absentCount: stStats.absentCount,
      };
    })
    .sort(rankComparator);

  const overallIdx = allScoredSummaries.findIndex(
    (x) => x.code === normalizedTargetCode
  );
  const overallRank = overallIdx >= 0 ? overallIdx + 1 : 1;
  const totalStudents = Math.max(allScoredSummaries.length, 1);
  const topPercentile = Math.max(1, Math.round((overallRank / totalStudents) * 100));

  const classScoredSummaries = allScoredSummaries.filter(
    (x) => x.classGroup === targetClassGroup
  );
  const classIdx = classScoredSummaries.findIndex(
    (x) => x.code === normalizedTargetCode
  );
  const classRank = classIdx >= 0 ? classIdx + 1 : 1;
  const totalInClass = Math.max(classScoredSummaries.length, 1);

  return {
    columnAverages,
    overallRankInfo: {
      rank: overallRank,
      totalStudents,
      topPercentile,
    },
    classRankInfo: {
      rank: classRank,
      totalInClass,
    },
  };
}

// ============================================================================
// LAYER 4: GRADEBOOK BACKUP & CSV EXPORT ENGINE
// Generates an Excel-compatible UTF-8 BOM CSV backup for teachers at any time
// ============================================================================

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportSubjectGradebookCsv(
  subject: SubjectConfig,
  students: StudentRecord[],
  subjectGrades: Record<string, SubjectGradeDoc>
): void {
  const normalizedSubj = normalizeSubjectConfig(subject);
  const headers = [
    'Serial',
    'Class',
    'Student Name',
    'Student Code',
    ...normalizedSubj.columns.map((c) => `${c.label} (/${c.maxScore || 20})`),
    'Total Score',
    'Max Possible',
    'Normalized Avg (/20)',
    'Percentage (%)',
    'Graded Count',
    'Absent Count',
  ];

  const rows = students.map((st) => {
    const scoresMap = getStudentSubjectScores(st, normalizedSubj, subjectGrades);
    const stats = getDynamicStudentStats(st, normalizedSubj, scoresMap);
    const pct =
      stats.validCount > 0 && stats.maxPossible > 0
        ? Math.round((stats.total / stats.maxPossible) * 100)
        : 0;
    const evalCells = normalizedSubj.columns.map((col) => {
      const raw = (scoresMap[col.id] ?? '').trim();
      return raw || '-';
    });

    return [
      st.serialNumber,
      st.classGroup,
      st.name,
      st.code,
      ...evalCells,
      stats.validCount > 0 ? stats.total : '-',
      stats.maxPossible,
      stats.validCount > 0 ? stats.average.toFixed(1) : '-',
      stats.validCount > 0 ? `${pct}%` : '-',
      stats.validCount,
      stats.absentCount,
    ].map(escapeCsvCell);
  });

  const csvContent =
    '\uFEFF' + [headers.map(escapeCsvCell).join(','), ...rows.map((r) => r.join(','))].join('\r\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const safeSubjName = subject.subjectName
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .replace(/_+/g, '_');
  const dateStamp = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.setAttribute('download', `${safeSubjName}_Grades_Backup_${dateStamp}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export { DEFAULT_SUBJECTS };
