export interface StudentRecord {
  id: string;
  serialNumber: number;
  classGroup: '8A' | '8B';
  name: string;
  code: string;
  monthExam1: string;
  eval1: string;
  eval2: string;
  eval3: string;
  eval4: string;
  eval5: string;
  monthExam2: string;
  isCustom?: boolean;
  updatedAt?: number;
}

export interface DeletedStudentInfo {
  id: string;
  code: string;
  name: string;
  classGroup: '8A' | '8B';
  deletedAt: number;
}

export interface EvaluationColumn {
  id: string;
  label: string;
  maxScore: number;
  isDefault?: boolean;
  createdAt: number;
}

export interface SubjectConfig {
  id: string;
  teacherCode: string;
  teacherName: string;
  subjectName: string;
  columns: EvaluationColumn[];
  updatedAt: number;
}

export interface SubjectGradeDoc {
  id: string; // `${subjectId}__${studentId}`
  subjectId: string;
  studentId: string;
  scores: Record<string, string>;
  updatedAt: number;
}

export const COORDINATOR_CODE = 'R88';
export const COORDINATOR_NAME = 'Ms. Rania Mamdouh';
export const COORDINATOR_ROLE = 'Academic Coordinator';
export const TEACHER_UNIQUE_CODE = COORDINATOR_CODE;
export const MAIN_SUBJECT_ID = 'subj_english_e10';

export const DEFAULT_EVAL_COLUMNS: EvaluationColumn[] = [
  { id: 'eval2', label: 'Evaluation 1', maxScore: 20, isDefault: false, createdAt: 1700000001000 },
  { id: 'eval3', label: 'Evaluation 2', maxScore: 20, isDefault: false, createdAt: 1700000002000 },
  { id: 'eval4', label: 'Evaluation 3', maxScore: 20, isDefault: false, createdAt: 1700000003000 },
];

/**
 * Normalizes legacy seeded "Evaluation 2, Evaluation 3, Evaluation 4..." headers to start
 * from "Evaluation 1" while preserving any custom or teacher-renamed column titles as-is.
 */
export function normalizeEvaluationColumns(
  columns: EvaluationColumn[]
): EvaluationColumn[] {
  const hasLegacyShift =
    columns.length > 0 &&
    columns[0].id === 'eval2' &&
    /^eval(?:uation|ution)?\s*2$/i.test((columns[0].label || '').trim());

  if (!hasLegacyShift) {
    return columns;
  }

  let evalCounter = 1;
  return columns.map((col) => {
    const trimmed = (col.label || '').trim();
    if (/^eval(?:uation|ution)?\s*\d+$/i.test(trimmed)) {
      const displayLabel = `Evaluation ${evalCounter}`;
      evalCounter += 1;
      return {
        ...col,
        label: displayLabel,
        isDefault: false,
      };
    }
    return {
      ...col,
      isDefault: false,
    };
  });
}

export function normalizeSubjectConfig(subject: SubjectConfig): SubjectConfig {
  return {
    ...subject,
    columns: normalizeEvaluationColumns(
      Array.isArray(subject.columns) && subject.columns.length > 0
        ? subject.columns
        : DEFAULT_EVAL_COLUMNS
    ),
  };
}

export const DEFAULT_SUBJECTS: SubjectConfig[] = [
  {
    id: 'subj_english_e10',
    teacherCode: 'E10',
    teacherName: 'Mr. Maged Aziz',
    subjectName: 'English',
    columns: DEFAULT_EVAL_COLUMNS,
    updatedAt: 1700000002000,
  },
  {
    id: 'subj_math_m20',
    teacherCode: 'M20',
    teacherName: 'Ms. Abeer',
    subjectName: 'Math',
    columns: DEFAULT_EVAL_COLUMNS,
    updatedAt: 1700000003000,
  },
  {
    id: 'subj_arabic_a30',
    teacherCode: 'N40',
    teacherName: 'Mr. Nour El-Hosseiny',
    subjectName: 'Arabic',
    columns: DEFAULT_EVAL_COLUMNS,
    updatedAt: 1700000004000,
  },
  {
    id: 'subj_social_s40',
    teacherCode: 'S40',
    teacherName: 'Ms. Mariam',
    subjectName: 'Social Studies',
    columns: DEFAULT_EVAL_COLUMNS,
    updatedAt: 1700000005000,
  },
  {
    id: 'subj_german_g50',
    teacherCode: 'G50',
    teacherName: 'Ms. Reem',
    subjectName: 'German',
    columns: DEFAULT_EVAL_COLUMNS,
    updatedAt: 1700000006000,
  },
  {
    id: 'subj_french_f60',
    teacherCode: 'F60',
    teacherName: 'Ms. Nermeen',
    subjectName: 'French',
    columns: DEFAULT_EVAL_COLUMNS,
    updatedAt: 1700000007000,
  },
  {
    id: 'subj_science_c70',
    teacherCode: 'C70',
    teacherName: 'Ms. Alyaa',
    subjectName: 'Science',
    columns: DEFAULT_EVAL_COLUMNS,
    updatedAt: 1700000008000,
  },
  {
    id: 'subj_islamic_i80',
    teacherCode: 'I80',
    teacherName: 'Mr. Nour El-Hosseiny',
    subjectName: 'Islamic Religion',
    columns: DEFAULT_EVAL_COLUMNS,
    updatedAt: 1700000009000,
  },
];

export const LEGACY_STUDENT_CODES = new Set<string>([
  'Y38', 'L26', 'Q24', 'X90', 'G12', 'H22', 'F06', 'V16', 'M35', 'M76',
  'P18', 'E82', 'I50', 'I24', 'W47', 'I35', 'H09', 'N28', 'X49', 'H35',
  'L07', 'E53', 'A78', 'T41', 'V02', 'F16', 'J69', 'N15', 'G16', 'K75',
  'W03', 'Z98', 'Z75', 'G07', 'T89', 'Z77', 'L82', 'J56', 'W70', 'Q88',
  'J64', 'Q07', 'X50', 'S40', 'W26', 'M56', 'K72', 'P69', 'Q37', 'N06',
]);

// Official 50-student roster (Classes 8A & 8B) with 2-letter + 2-digit student codes
// and EMPTY initial evaluation cells so every teacher starts with a clean sheet.
export const STUDENTS_DATA: StudentRecord[] = [
  // ==================== CLASS 8A (25 Students) ====================
  { id: 'std_1', serialNumber: 1, classGroup: '8A', name: 'Emmy Ahmed said Saaid Elgarhy', code: 'EM41', monthExam1: '', eval1: '', eval2: '', eval3: '', eval4: '', eval5: '', monthExam2: '' },
  { id: 'std_2', serialNumber: 2, classGroup: '8A', name: 'Karma Ehab', code: 'KR52', monthExam1: '', eval1: '', eval2: '', eval3: '', eval4: '', eval5: '', monthExam2: '' },
  { id: 'std_3', serialNumber: 3, classGroup: '8A', name: 'khadeja Ahmed Abd El Ellah', code: 'KA63', monthExam1: '', eval1: '', eval2: '', eval3: '', eval4: '', eval5: '', monthExam2: '' },
  { id: 'std_4', serialNumber: 4, classGroup: '8A', name: 'khadeja Waleed Atya', code: 'KW74', monthExam1: '', eval1: '', eval2: '', eval3: '', eval4: '', eval5: '', monthExam2: '' },
  { id: 'std_5', serialNumber: 5, classGroup: '8A', name: 'Sara Belal Mohamed Gamil', code: 'SB85', monthExam1: '', eval1: '', eval2: '', eval3: '', eval4: '', eval5: '', monthExam2: '' },
  { id: 'std_6', serialNumber: 6, classGroup: '8A', name: 'Shahd Kamal', code: 'SK96', monthExam1: '', eval1: '', eval2: '', eval3: '', eval4: '', eval5: '', monthExam2: '' },
  { id: 'std_7', serialNumber: 7, classGroup: '8A', name: 'Alyaa Mohamed Mahmoud Ahmed', code: 'AL17', monthExam1: '', eval1: '', eval2: '', eval3: '', eval4: '', eval5: '', monthExam2: '' },
  { id: 'std_8', serialNumber: 8, classGroup: '8A', name: 'Fatma Hanafy Mohamed Hanafy', code: 'FH28', monthExam1: '', eval1: '', eval2: '', eval3: '', eval4: '', eval5: '', monthExam2: '' },
  { id: 'std_9', serialNumber: 9, classGroup: '8A', name: 'Farida Khaled Abd El Motelp', code: 'FK39', monthExam1: '', eval1: '', eval2: '', eval3: '', eval4: '', eval5: '', monthExam2: '' },
  { id: 'std_10', serialNumber: 10, classGroup: '8A', name: 'Malak Mohamed Wafaa', code: 'MW45', monthExam1: '', eval1: '', eval2: '', eval3: '', eval4: '', eval5: '', monthExam2: '' },
  { id: 'std_11', serialNumber: 11, classGroup: '8A', name: 'Mira Tarik Hazem', code: 'MT56', monthExam1: '', eval1: '', eval2: '', eval3: '', eval4: '', eval5: '', monthExam2: '' },
  { id: 'std_12', serialNumber: 12, classGroup: '8A', name: 'Eyad Aly Salah  Abd Elmageed', code: 'EA67', monthExam1: '', eval1: '', eval2: '', eval3: '', eval4: '', eval5: '', monthExam2: '' },
  { id: 'std_13', serialNumber: 13, classGroup: '8A', name: 'Ahmed Mostafa Ahmed Hassan', code: 'AM78', monthExam1: '', eval1: '', eval2: '', eval3: '', eval4: '', eval5: '', monthExam2: '' },
  { id: 'std_14', serialNumber: 14, classGroup: '8A', name: 'Adam Aly Salah Abd Elmageed', code: 'AD89', monthExam1: '', eval1: '', eval2: '', eval3: '', eval4: '', eval5: '', monthExam2: '' },
  { id: 'std_15', serialNumber: 15, classGroup: '8A', name: 'Patrice Peter Fared', code: 'PP91', monthExam1: '', eval1: '', eval2: '', eval3: '', eval4: '', eval5: '', monthExam2: '' },
  { id: 'std_16', serialNumber: 16, classGroup: '8A', name: 'Tomas Marcos Awad', code: 'TM14', monthExam1: '', eval1: '', eval2: '', eval3: '', eval4: '', eval5: '', monthExam2: '' },
  { id: 'std_17', serialNumber: 17, classGroup: '8A', name: 'Hamza Ahmed Ismael', code: 'HA25', monthExam1: '', eval1: '', eval2: '', eval3: '', eval4: '', eval5: '', monthExam2: '' },
  { id: 'std_18', serialNumber: 18, classGroup: '8A', name: 'Adam Hossam', code: 'AH36', monthExam1: '', eval1: '', eval2: '', eval3: '', eval4: '', eval5: '', monthExam2: '' },
  { id: 'std_19', serialNumber: 19, classGroup: '8A', name: 'Omar Tamer Abd El Hakim', code: 'OT47', monthExam1: '', eval1: '', eval2: '', eval3: '', eval4: '', eval5: '', monthExam2: '' },
  { id: 'std_20', serialNumber: 20, classGroup: '8A', name: 'Omar Sayed Aly', code: 'OS58', monthExam1: '', eval1: '', eval2: '', eval3: '', eval4: '', eval5: '', monthExam2: '' },
  { id: 'std_21', serialNumber: 21, classGroup: '8A', name: 'Michel Marten', code: 'MM69', monthExam1: '', eval1: '', eval2: '', eval3: '', eval4: '', eval5: '', monthExam2: '' },
  { id: 'std_22', serialNumber: 22, classGroup: '8A', name: 'Mohamed Saeed Mohamed', code: 'MS71', monthExam1: '', eval1: '', eval2: '', eval3: '', eval4: '', eval5: '', monthExam2: '' },
  { id: 'std_23', serialNumber: 23, classGroup: '8A', name: 'Yassen Mohamed Galal', code: 'YG82', monthExam1: '', eval1: '', eval2: '', eval3: '', eval4: '', eval5: '', monthExam2: '' },
  { id: 'std_24', serialNumber: 24, classGroup: '8A', name: 'Yahia Mohamed Kamal Mahmoud', code: 'YK93', monthExam1: '', eval1: '', eval2: '', eval3: '', eval4: '', eval5: '', monthExam2: '' },
  { id: 'std_25', serialNumber: 25, classGroup: '8A', name: 'Yousef Mohamed Mohamed', code: 'YM15', monthExam1: '', eval1: '', eval2: '', eval3: '', eval4: '', eval5: '', monthExam2: '' },

  // ==================== CLASS 8B (25 Students) ====================
  { id: 'std_26', serialNumber: 1, classGroup: '8B', name: 'Joudy Ahmed Ibrahim', code: 'JA21', monthExam1: '', eval1: '', eval2: '', eval3: '', eval4: '', eval5: '', monthExam2: '' },
  { id: 'std_27', serialNumber: 2, classGroup: '8B', name: 'Joudy Ahmed Abdallah', code: 'JD32', monthExam1: '', eval1: '', eval2: '', eval3: '', eval4: '', eval5: '', monthExam2: '' },
  { id: 'std_28', serialNumber: 3, classGroup: '8B', name: 'khadeja Ahmed Abd Elbadea', code: 'KB43', monthExam1: '', eval1: '', eval2: '', eval3: '', eval4: '', eval5: '', monthExam2: '' },
  { id: 'std_29', serialNumber: 4, classGroup: '8B', name: 'Khadeja Ahmed Mohamed', code: 'KM54', monthExam1: '', eval1: '', eval2: '', eval3: '', eval4: '', eval5: '', monthExam2: '' },
  { id: 'std_30', serialNumber: 5, classGroup: '8B', name: 'Daren Mohamed Saeed', code: 'DM65', monthExam1: '', eval1: '', eval2: '', eval3: '', eval4: '', eval5: '', monthExam2: '' },
  { id: 'std_31', serialNumber: 6, classGroup: '8B', name: 'Retaj Yaser', code: 'RY76', monthExam1: '', eval1: '', eval2: '', eval3: '', eval4: '', eval5: '', monthExam2: '' },
  { id: 'std_32', serialNumber: 7, classGroup: '8B', name: 'Retal Yaser', code: 'RT87', monthExam1: '', eval1: '', eval2: '', eval3: '', eval4: '', eval5: '', monthExam2: '' },
  { id: 'std_33', serialNumber: 8, classGroup: '8B', name: 'Zaina Mohamed', code: 'ZM98', monthExam1: '', eval1: '', eval2: '', eval3: '', eval4: '', eval5: '', monthExam2: '' },
  { id: 'std_34', serialNumber: 9, classGroup: '8B', name: 'Sara Amr Abdo', code: 'SA19', monthExam1: '', eval1: '', eval2: '', eval3: '', eval4: '', eval5: '', monthExam2: '' },
  { id: 'std_35', serialNumber: 10, classGroup: '8B', name: 'Farida Ahmed Mohamed', code: 'FA23', monthExam1: '', eval1: '', eval2: '', eval3: '', eval4: '', eval5: '', monthExam2: '' },
  { id: 'std_36', serialNumber: 11, classGroup: '8B', name: 'karma Sameh Ali', code: 'KS34', monthExam1: '', eval1: '', eval2: '', eval3: '', eval4: '', eval5: '', monthExam2: '' },
  { id: 'std_37', serialNumber: 12, classGroup: '8B', name: 'Lamar Medhat Mokhtar', code: 'LM46', monthExam1: '', eval1: '', eval2: '', eval3: '', eval4: '', eval5: '', monthExam2: '' },
  { id: 'std_38', serialNumber: 13, classGroup: '8B', name: 'Maya Mohamed', code: 'MY57', monthExam1: '', eval1: '', eval2: '', eval3: '', eval4: '', eval5: '', monthExam2: '' },
  { id: 'std_39', serialNumber: 14, classGroup: '8B', name: 'Naden Mohamed Esam', code: 'NM68', monthExam1: '', eval1: '', eval2: '', eval3: '', eval4: '', eval5: '', monthExam2: '' },
  { id: 'std_40', serialNumber: 15, classGroup: '8B', name: 'Adam Karem Maher', code: 'AK79', monthExam1: '', eval1: '', eval2: '', eval3: '', eval4: '', eval5: '', monthExam2: '' },
  { id: 'std_41', serialNumber: 16, classGroup: '8B', name: 'Hamza Mahmoud Elsayed', code: 'HM81', monthExam1: '', eval1: '', eval2: '', eval3: '', eval4: '', eval5: '', monthExam2: '' },
  { id: 'std_42', serialNumber: 17, classGroup: '8B', name: 'Seleem Nezar', code: 'SN92', monthExam1: '', eval1: '', eval2: '', eval3: '', eval4: '', eval5: '', monthExam2: '' },
  { id: 'std_43', serialNumber: 18, classGroup: '8B', name: 'Odai Ahmed Gamal', code: 'OG13', monthExam1: '', eval1: '', eval2: '', eval3: '', eval4: '', eval5: '', monthExam2: '' },
  { id: 'std_44', serialNumber: 19, classGroup: '8B', name: 'Ali Mohammed Ali', code: 'AA24', monthExam1: '', eval1: '', eval2: '', eval3: '', eval4: '', eval5: '', monthExam2: '' },
  { id: 'std_45', serialNumber: 20, classGroup: '8B', name: 'Omar Mahmoud Essawy', code: 'OE35', monthExam1: '', eval1: '', eval2: '', eval3: '', eval4: '', eval5: '', monthExam2: '' },
  { id: 'std_46', serialNumber: 21, classGroup: '8B', name: 'Kareem Osama Abas', code: 'KO48', monthExam1: '', eval1: '', eval2: '', eval3: '', eval4: '', eval5: '', monthExam2: '' },
  { id: 'std_47', serialNumber: 22, classGroup: '8B', name: 'kareem Zakria Mahmoud', code: 'KZ59', monthExam1: '', eval1: '', eval2: '', eval3: '', eval4: '', eval5: '', monthExam2: '' },
  { id: 'std_48', serialNumber: 23, classGroup: '8B', name: 'Mohamed Ahmed Ali', code: 'MA61', monthExam1: '', eval1: '', eval2: '', eval3: '', eval4: '', eval5: '', monthExam2: '' },
  { id: 'std_49', serialNumber: 24, classGroup: '8B', name: 'Mohamed Ahmed Mohamed', code: 'MH73', monthExam1: '', eval1: '', eval2: '', eval3: '', eval4: '', eval5: '', monthExam2: '' },
  { id: 'std_50', serialNumber: 25, classGroup: '8B', name: 'Zyad Mohamed Fathi', code: 'ZF84', monthExam1: '', eval1: '', eval2: '', eval3: '', eval4: '', eval5: '', monthExam2: '' },
];

export const OFFICIAL_STUDENT_CODE_BY_ID: Record<string, string> = Object.fromEntries(
  STUDENTS_DATA.map((st) => [st.id, st.code])
);

export function parseScore(val: string): number | null {
  if (!val) return null;
  const trimmed = val.trim();
  const lower = trimmed.toLowerCase();
  if (
    !trimmed ||
    trimmed === 'غ' ||
    trimmed === '?' ||
    trimmed === '..' ||
    lower === 'abs' ||
    lower === 'absent'
  ) {
    return null;
  }
  const num = Number(trimmed);
  return Number.isFinite(num) ? num : null;
}

export function isAbsent(val: string): boolean {
  if (!val) return false;
  const trimmed = val.trim();
  const lower = trimmed.toLowerCase();
  return trimmed === 'غ' || trimmed === '?' || lower === 'abs' || lower === 'absent';
}

export function isPending(val: string): boolean {
  if (!val) return false;
  const lower = val.trim().toLowerCase();
  return lower === '..' || lower === 'pending';
}

export function formatGradeDisplay(val: string): string {
  if (!val) return '-';
  if (isAbsent(val)) return 'Abs';
  if (isPending(val)) return '..';
  return val.trim() || '-';
}

/**
 * Returns a student's evaluation scores for a specific teacher/subject.
 * All teachers start with an EMPTY grade sheet ('') for every column.
 * Any grade entered, edited, or cleared by a teacher is stored exclusively under
 * `subjectGradesMap[\`${subject.id}__${student.id}\`]` so it is 100% isolated
 * to that teacher's workspace and that subject's tab in the Student Portal.
 */
export function getStudentSubjectScores(
  student: StudentRecord,
  subject: SubjectConfig,
  subjectGradesMap: Record<string, SubjectGradeDoc>
): Record<string, string> {
  const docKey = `${subject.id}__${student.id}`;
  const savedScores = subjectGradesMap[docKey]?.scores || {};

  const result: Record<string, string> = {};
  for (const col of subject.columns) {
    result[col.id] = savedScores[col.id] !== undefined ? savedScores[col.id] : '';
  }
  return {
    ...savedScores,
    ...result,
  };
}

export function getDynamicStudentStats(
  _student: StudentRecord,
  subject: SubjectConfig,
  scoresMap: Record<string, string>
) {
  const displayColumns = normalizeEvaluationColumns(subject.columns);
  const columnDetails = displayColumns.map((col) => {
    const raw = (scoresMap[col.id] ?? '').trim();
    const colMax =
      Number.isFinite(Number(col.maxScore)) && Number(col.maxScore) > 0
        ? Number(col.maxScore)
        : 20;
    return {
      column: { ...col, maxScore: colMax },
      maxScore: colMax,
      raw,
      score: parseScore(raw),
      absent: isAbsent(raw),
      pending: isPending(raw),
    };
  });

  const gradedDetails = columnDetails.filter((c) => c.score !== null);
  const validScores = gradedDetails.map((c) => c.score as number);
  const total = +validScores.reduce((acc, n) => acc + n, 0).toFixed(2);

  // Max possible scales dynamically with the sum of maxScore for graded evaluations.
  // When no evaluations are graded yet, maxPossible reflects the sum of maxScore across all columns.
  const maxPossible =
    gradedDetails.length > 0
      ? +gradedDetails.reduce((acc, c) => acc + c.maxScore, 0).toFixed(2)
      : +columnDetails.reduce((acc, c) => acc + c.maxScore, 0).toFixed(2) || 20;

  // Normalized 20-point equivalent average so grade brackets & filters work seamlessly across any maxScore
  const average =
    gradedDetails.length > 0 && maxPossible > 0
      ? +((total / maxPossible) * 20).toFixed(2)
      : 0;
  const percentage =
    gradedDetails.length > 0 && maxPossible > 0
      ? +((total / maxPossible) * 100).toFixed(1)
      : 0;

  const absentCount = columnDetails.filter((c) => c.absent).length;
  const pendingCount = columnDetails.filter((c) => c.pending).length;

  const hasAnyFullMark = gradedDetails.some(
    (c) => c.score !== null && c.score >= c.maxScore
  );
  const isAllFullMarks =
    gradedDetails.length > 0 &&
    gradedDetails.every((c) => c.score !== null && c.score >= c.maxScore);

  return {
    columnDetails,
    s2: parseScore(scoresMap.eval2 ?? ''),
    s3: parseScore(scoresMap.eval3 ?? ''),
    s4: parseScore(scoresMap.eval4 ?? ''),
    validCount: validScores.length,
    total,
    maxPossible,
    average,
    percentage,
    absentCount,
    pendingCount,
    hasAnyFullMark,
    isAllFullMarks,
  };
}

