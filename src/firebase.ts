import { useState, useEffect, useCallback, useRef } from 'react';
import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  setLogLevel,
  collection,
  doc,
  getDoc,
  getDocFromServer,
  setDoc,
  onSnapshot,
  writeBatch,
  getDocs,
  deleteField,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import {
  STUDENTS_DATA,
  StudentRecord,
  DeletedStudentInfo,
  SubjectConfig,
  SubjectGradeDoc,
  EvaluationColumn,
  DEFAULT_SUBJECTS,
  DEFAULT_EVAL_COLUMNS,
  normalizeEvaluationColumns,
} from './data/students';
import {
  sanitizeStudentForFirestore,
  sanitizeSubjectForFirestore,
  sanitizeSubjectGradeDoc,
  sanitizeDeletedRegistryMap,
  chunkArray,
  DeletedRegistryDoc,
} from './infrastructure/portalInfrastructure';

// Silence internal Firestore WebChannel timeout warnings in restricted iframe/proxy networks
setLogLevel('silent');

const app = initializeApp(firebaseConfig);
export const db = initializeFirestore(
  app,
  {
    experimentalAutoDetectLongPolling: true,
    localCache: persistentLocalCache({
      tabManager: persistentMultipleTabManager(),
    }),
  },
  firebaseConfig.firestoreDatabaseId
);
export const auth = getAuth(app);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
) {
  const message = error instanceof Error ? error.message : String(error);
  if (
    message.includes('client is offline') ||
    message.includes('Could not reach Cloud Firestore backend') ||
    message.includes('unavailable')
  ) {
    return;
  }

  const errInfo: FirestoreErrorInfo = {
    error: message,
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch {
    // Fallback to local/cached mode silently until connection resumes
  }
}
testConnection();

const LOCAL_STORAGE_KEY = 'education_portal_students_v3';
const LOCAL_SEEDED_KEY = 'education_portal_seeded_v3';
const LOCAL_SUBJECTS_KEY = 'education_portal_subjects_v3';
const LOCAL_SUBJECT_GRADES_KEY = 'education_portal_subject_grades_v3';
const LOCAL_DELETED_STUDENTS_KEY = 'education_portal_deleted_students_v3';
const BROADCAST_CHANNEL_NAME = 'education_portal_live_sync_v3';

const LEGACY_PLACEHOLDER_SUBJECT_IDS = new Set([
  'subj_main_n27',
  'subj_arabic_a20',
  'subj_math_m30',
  'subj_science_s40',
]);

type BroadcastPayload =
  | { type: 'STUDENTS_UPDATED'; students: StudentRecord[] }
  | { type: 'SUBJECTS_UPDATED'; subjects: SubjectConfig[] }
  | { type: 'GRADES_UPDATED'; subjectGrades: Record<string, SubjectGradeDoc> }
  | {
      type: 'DELETED_STUDENTS_UPDATED';
      deletedStudents: Record<string, DeletedStudentInfo>;
    };

function broadcastLiveSync(payload: BroadcastPayload) {
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const bc = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
      bc.postMessage(payload);
      bc.close();
    }
  } catch {
    // ignore if BroadcastChannel is not supported
  }
}

function sortStudentsList(list: StudentRecord[]): StudentRecord[] {
  return [...list].sort((a, b) => {
    if (a.classGroup !== b.classGroup) {
      return a.classGroup === '8A' ? -1 : 1;
    }
    return a.serialNumber - b.serialNumber;
  });
}

function sortSubjectsList(list: SubjectConfig[]): SubjectConfig[] {
  const defaultMap = new Map<string, SubjectConfig>();
  for (const def of DEFAULT_SUBJECTS) {
    defaultMap.set(def.id, sanitizeSubjectForFirestore(def));
  }

  const mergedMap = new Map<string, SubjectConfig>(defaultMap);
  for (const item of list) {
    if (
      LEGACY_PLACEHOLDER_SUBJECT_IDS.has(item.id) ||
      (item.teacherCode && item.teacherCode.trim().toUpperCase() === 'N27')
    ) {
      continue;
    }
    const clean = sanitizeSubjectForFirestore(item);
    const matchingDef = defaultMap.get(clean.id);
    if (matchingDef) {
      mergedMap.set(clean.id, {
        ...clean,
        teacherCode: matchingDef.teacherCode,
        teacherName: matchingDef.teacherName,
        subjectName: matchingDef.subjectName,
      });
    } else {
      mergedMap.set(clean.id, clean);
    }
  }

  const orderIndex = new Map<string, number>(
    DEFAULT_SUBJECTS.map((d, idx) => [d.id, idx])
  );

  return Array.from(mergedMap.values()).sort((a, b) => {
    const idxA = orderIndex.get(a.id) ?? 999;
    const idxB = orderIndex.get(b.id) ?? 999;
    if (idxA !== idxB) return idxA - idxB;
    return a.updatedAt - b.updatedAt;
  });
}

function loadInitialLocalStudents(): StudentRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return sortStudentsList(parsed.map(sanitizeStudentForFirestore));
      }
    }
  } catch {
    // ignore storage read error
  }
  return sortStudentsList(STUDENTS_DATA.map(sanitizeStudentForFirestore));
}

function saveLocalStudents(list: StudentRecord[]) {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(list));
    localStorage.setItem(LOCAL_SEEDED_KEY, 'true');
  } catch {
    // ignore storage write error
  }
}

function loadInitialLocalSubjects(): SubjectConfig[] {
  try {
    const raw = localStorage.getItem(LOCAL_SUBJECTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return sortSubjectsList(parsed);
      }
    }
  } catch {
    // ignore
  }
  return sortSubjectsList(DEFAULT_SUBJECTS);
}

function saveLocalSubjects(list: SubjectConfig[]) {
  try {
    localStorage.setItem(LOCAL_SUBJECTS_KEY, JSON.stringify(list));
  } catch {
    // ignore
  }
}

function loadInitialLocalSubjectGrades(): Record<string, SubjectGradeDoc> {
  try {
    const raw = localStorage.getItem(LOCAL_SUBJECT_GRADES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return parsed;
      }
    }
  } catch {
    // ignore
  }
  return {};
}

function saveLocalSubjectGrades(map: Record<string, SubjectGradeDoc>) {
  try {
    localStorage.setItem(LOCAL_SUBJECT_GRADES_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

function loadInitialDeletedStudents(): Record<string, DeletedStudentInfo> {
  try {
    const raw = localStorage.getItem(LOCAL_DELETED_STUDENTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return sanitizeDeletedRegistryMap(parsed);
      }
    }
  } catch {
    // ignore
  }
  return {};
}

function saveLocalDeletedStudents(map: Record<string, DeletedStudentInfo>) {
  try {
    localStorage.setItem(LOCAL_DELETED_STUDENTS_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

export function usePersistentStudents() {
  const [students, setStudents] = useState<StudentRecord[]>(() =>
    loadInitialLocalStudents()
  );
  const [subjects, setSubjects] = useState<SubjectConfig[]>(() =>
    loadInitialLocalSubjects()
  );
  const [subjectGrades, setSubjectGrades] = useState<Record<string, SubjectGradeDoc>>(
    () => loadInitialLocalSubjectGrades()
  );
  const [deletedStudents, setDeletedStudents] = useState<
    Record<string, DeletedStudentInfo>
  >(() => loadInitialDeletedStudents());
  const [syncStatus, setSyncStatus] = useState<'synced' | 'syncing' | 'local'>('synced');
  const [syncError, setSyncError] = useState<string | null>(null);
  const [lastSavedAt, setLastSavedAt] = useState<number>(() => Date.now());

  const subjectGradesRef = useRef<Record<string, SubjectGradeDoc>>(subjectGrades);
  useEffect(() => {
    subjectGradesRef.current = subjectGrades;
  }, [subjectGrades]);

  const deletedStudentsRef = useRef<Record<string, DeletedStudentInfo>>(deletedStudents);
  useEffect(() => {
    deletedStudentsRef.current = deletedStudents;
  }, [deletedStudents]);

  const pendingWritesRef = useRef<number>(0);

  // Guard against accidental tab close while rapid grade edits/deletions are still in flight to Cloud Firestore
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (pendingWritesRef.current > 0) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, []);

  const clearSyncError = useCallback(() => {
    setSyncError(null);
  }, []);

  const reportWriteFailure = useCallback(
    (err: unknown, op: OperationType, path: string) => {
      setSyncStatus('local');
      const rawMsg = err instanceof Error ? err.message : String(err);
      setSyncError(
        `Cloud sync warning (${op} on ${path}): Changes are saved locally in your browser. Please verify connection or export a CSV backup.`
      );
      try {
        handleFirestoreError(err, op, path);
      } catch {
        // Handled via syncError state so UI does not crash
      }
    },
    []
  );

  // Instant cross-tab synchronization via BroadcastChannel & localStorage events
  useEffect(() => {
    let bc: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        bc = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
        bc.onmessage = (event: MessageEvent<BroadcastPayload>) => {
          const data = event.data;
          if (!data || typeof data !== 'object') return;
          if (data.type === 'STUDENTS_UPDATED') {
            setStudents(sortStudentsList(data.students));
            setLastSavedAt(Date.now());
          } else if (data.type === 'SUBJECTS_UPDATED') {
            setSubjects(sortSubjectsList(data.subjects));
            setLastSavedAt(Date.now());
          } else if (data.type === 'GRADES_UPDATED') {
            setSubjectGrades(data.subjectGrades);
            setLastSavedAt(Date.now());
          } else if (data.type === 'DELETED_STUDENTS_UPDATED') {
            setDeletedStudents(data.deletedStudents);
            setLastSavedAt(Date.now());
          }
        };
      } catch {
        // ignore
      }
    }

    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === LOCAL_STORAGE_KEY && e.newValue) {
        try {
          setStudents(
            sortStudentsList(JSON.parse(e.newValue).map(sanitizeStudentForFirestore))
          );
        } catch {
          // ignore
        }
      } else if (e.key === LOCAL_SUBJECTS_KEY && e.newValue) {
        try {
          setSubjects(sortSubjectsList(JSON.parse(e.newValue)));
        } catch {
          // ignore
        }
      } else if (e.key === LOCAL_SUBJECT_GRADES_KEY && e.newValue) {
        try {
          setSubjectGrades(JSON.parse(e.newValue));
        } catch {
          // ignore
        }
      } else if (e.key === LOCAL_DELETED_STUDENTS_KEY && e.newValue) {
        try {
          setDeletedStudents(sanitizeDeletedRegistryMap(JSON.parse(e.newValue)));
        } catch {
          // ignore
        }
      }
    };

    window.addEventListener('storage', handleStorageChange);
    return () => {
      window.removeEventListener('storage', handleStorageChange);
      if (bc) bc.close();
    };
  }, []);

  useEffect(() => {
    let isMounted = true;
    let hasCheckedDefaultSubjects = false;
    let unsubscribeStudents: (() => void) | null = null;
    let unsubscribeSubjects: (() => void) | null = null;
    let unsubscribeGrades: (() => void) | null = null;
    let unsubscribeDeletedRegistry: (() => void) | null = null;

    const studentsColRef = collection(db, 'students');
    const subjectsColRef = collection(db, 'subjects');
    const gradesColRef = collection(db, 'subject_grades');
    const emptyEvalsV3DocRef = doc(db, 'portal_meta', 'empty_evals_v3');
    const subjectsSeedDocRef = doc(db, 'portal_meta', 'subjects_seed_status');
    const deletedRegistryDocRef = doc(db, 'portal_meta', 'deleted_registry');

    async function initAndSubscribe() {
      try {
        // One-time v3 initialization: ensure all 50 students start with empty evaluations
        // and clear any pre-v3 sample grades so every teacher starts with an empty grade sheet.
        const v3Snap = await getDoc(emptyEvalsV3DocRef);
        if (!v3Snap.exists() || !v3Snap.data()?.seeded) {
          const existingStudentsSnap = await getDocs(studentsColRef);
          const existingGradesSnap = await getDocs(gradesColRef);
          const batch = writeBatch(db);

          existingStudentsSnap.forEach((d) => {
            batch.delete(doc(db, 'students', d.id));
          });
          existingGradesSnap.forEach((d) => {
            batch.delete(doc(db, 'subject_grades', d.id));
          });

          for (const st of STUDENTS_DATA) {
            const clean = sanitizeStudentForFirestore(st);
            batch.set(doc(db, 'students', clean.id), clean);
          }

          batch.set(emptyEvalsV3DocRef, { seeded: true, updatedAt: Date.now() });
          batch.set(deletedRegistryDocRef, {
            seeded: true,
            entries: {},
            updatedAt: Date.now(),
          });
          await batch.commit();

          if (isMounted) {
            const cleanDefaults = sortStudentsList(
              STUDENTS_DATA.map(sanitizeStudentForFirestore)
            );
            setStudents(cleanDefaults);
            saveLocalStudents(cleanDefaults);
            setSubjectGrades({});
            saveLocalSubjectGrades({});
            setDeletedStudents({});
            saveLocalDeletedStudents({});
          }
        }
      } catch (err) {
        if (isMounted) setSyncStatus('local');
        try {
          handleFirestoreError(err, OperationType.WRITE, 'portal_meta/empty_evals_v3');
        } catch {
          // Continue to attach real-time listeners
        }
      }

      if (!isMounted) return;

      let hasSyncedStudentCodesToCloud = false;

      unsubscribeStudents = onSnapshot(
        studentsColRef,
        async (snapshot) => {
          if (!isMounted) return;
          if (snapshot.empty && localStorage.getItem(LOCAL_SEEDED_KEY) !== 'true') {
            return;
          }
          const remoteList: StudentRecord[] = [];
          const studentsNeedingCloudCodeSync: StudentRecord[] = [];
          snapshot.forEach((docSnap) => {
            const data = docSnap.data() as StudentRecord;
            if (data && data.id) {
              const sanitized = sanitizeStudentForFirestore(data);
              remoteList.push(sanitized);
              const rawUpper = String(data.code || '').trim().toUpperCase();
              if (rawUpper !== sanitized.code) {
                studentsNeedingCloudCodeSync.push({
                  ...sanitized,
                  updatedAt: Date.now(),
                });
              }
            }
          });
          const sorted = sortStudentsList(remoteList);
          setStudents(sorted);
          saveLocalStudents(sorted);
          setSyncStatus('synced');
          setLastSavedAt(Date.now());

          // Persist upgraded 2-letter + 2-digit student codes to Cloud Firestore while preserving 100% of grades
          if (
            !hasSyncedStudentCodesToCloud &&
            !snapshot.metadata.fromCache &&
            studentsNeedingCloudCodeSync.length > 0
          ) {
            hasSyncedStudentCodesToCloud = true;
            try {
              const batch = writeBatch(db);
              for (const st of studentsNeedingCloudCodeSync) {
                batch.set(doc(db, 'students', st.id), st);
              }
              await batch.commit();
            } catch {
              // Ignore if offline
            }
          }
        },
        (err) => {
          if (isMounted) setSyncStatus('local');
          try {
            handleFirestoreError(err, OperationType.LIST, 'students');
          } catch {
            // Keep app running with cached local data
          }
        }
      );

      unsubscribeSubjects = onSnapshot(
        subjectsColRef,
        async (snapshot) => {
          if (!isMounted) return;
          const remoteSubjects: SubjectConfig[] = [];
          const legacyDocIdsToDelete: string[] = [];
          snapshot.forEach((docSnap) => {
            const data = docSnap.data() as SubjectConfig;
            if (
              LEGACY_PLACEHOLDER_SUBJECT_IDS.has(docSnap.id) ||
              (data?.teacherCode && data.teacherCode.trim().toUpperCase() === 'N27')
            ) {
              legacyDocIdsToDelete.push(docSnap.id);
              return;
            }
            if (data && data.id) {
              remoteSubjects.push(sanitizeSubjectForFirestore(data));
            }
          });

          const sorted = sortSubjectsList(remoteSubjects);
          setSubjects(sorted);
          saveLocalSubjects(sorted);

          // Seed or sync default teacher metadata ONLY after receiving an authoritative server snapshot (!fromCache)
          // and NEVER overwrite existing teacher columns in Firestore.
          if (!hasCheckedDefaultSubjects && !snapshot.metadata.fromCache) {
            hasCheckedDefaultSubjects = true;
            const outOfSyncDefaults = DEFAULT_SUBJECTS.filter((def) => {
              const remote = remoteSubjects.find((r) => r.id === def.id);
              return (
                !remote ||
                remote.teacherName !== def.teacherName ||
                remote.subjectName !== def.subjectName ||
                remote.teacherCode !== def.teacherCode
              );
            });
            if (outOfSyncDefaults.length > 0 || legacyDocIdsToDelete.length > 0) {
              try {
                const batch = writeBatch(db);
                for (const legacyId of legacyDocIdsToDelete) {
                  batch.delete(doc(db, 'subjects', legacyId));
                }
                for (const subj of outOfSyncDefaults) {
                  const existingRemote = remoteSubjects.find((r) => r.id === subj.id);
                  if (existingRemote) {
                    const updatedExisting = sanitizeSubjectForFirestore({
                      ...existingRemote,
                      teacherCode: subj.teacherCode,
                      teacherName: subj.teacherName,
                      subjectName: subj.subjectName,
                      columns: existingRemote.columns,
                      updatedAt: Date.now(),
                    });
                    batch.set(doc(db, 'subjects', updatedExisting.id), updatedExisting, {
                      merge: true,
                    });
                  } else {
                    const clean = sanitizeSubjectForFirestore(subj);
                    batch.set(doc(db, 'subjects', clean.id), clean);
                  }
                }
                batch.set(subjectsSeedDocRef, {
                  seeded: true,
                  updatedAt: Date.now(),
                });
                await batch.commit();
              } catch {
                // Ignore if offline
              }
            }
          }
        },
        (err) => {
          if (isMounted) setSyncStatus('local');
          try {
            handleFirestoreError(err, OperationType.LIST, 'subjects');
          } catch {
            // Keep app running with cached local subjects
          }
        }
      );

      unsubscribeGrades = onSnapshot(
        gradesColRef,
        (snapshot) => {
          if (!isMounted) return;
          const remoteGrades: Record<string, SubjectGradeDoc> = {};
          snapshot.forEach((docSnap) => {
            const data = docSnap.data() as SubjectGradeDoc;
            if (data && data.id) {
              const clean = sanitizeSubjectGradeDoc(data);
              remoteGrades[clean.id] = clean;
            }
          });
          // Replace state directly with remoteGrades so cleared/deleted grades disappear immediately
          subjectGradesRef.current = remoteGrades;
          setSubjectGrades(remoteGrades);
          saveLocalSubjectGrades(remoteGrades);
          setLastSavedAt(Date.now());
        },
        (err) => {
          if (isMounted) setSyncStatus('local');
          try {
            handleFirestoreError(err, OperationType.LIST, 'subject_grades');
          } catch {
            // Keep app running with cached local grades
          }
        }
      );

      // Cross-device Deleted Students Registry listener
      unsubscribeDeletedRegistry = onSnapshot(
        deletedRegistryDocRef,
        (docSnap) => {
          if (!isMounted || !docSnap.exists()) return;
          const data = docSnap.data() as Partial<DeletedRegistryDoc>;
          if (data && data.entries && typeof data.entries === 'object') {
            const cleanEntries = sanitizeDeletedRegistryMap(data.entries);
            deletedStudentsRef.current = cleanEntries;
            setDeletedStudents(cleanEntries);
            saveLocalDeletedStudents(cleanEntries);
          }
        },
        () => {
          // Fallback to localStorage if deleted_registry is not yet created
        }
      );
    }

    initAndSubscribe();

    return () => {
      isMounted = false;
      if (unsubscribeStudents) unsubscribeStudents();
      if (unsubscribeSubjects) unsubscribeSubjects();
      if (unsubscribeGrades) unsubscribeGrades();
      if (unsubscribeDeletedRegistry) unsubscribeDeletedRegistry();
    };
  }, []);

  const persistDeletedRegistryToCloud = useCallback(
    async (nextDeletedMap: Record<string, DeletedStudentInfo>) => {
      const cleanEntries = sanitizeDeletedRegistryMap(nextDeletedMap);
      const payload: DeletedRegistryDoc = {
        seeded: true,
        entries: cleanEntries,
        updatedAt: Date.now(),
      };
      await setDoc(doc(db, 'portal_meta', 'deleted_registry'), payload);
    },
    []
  );

  const updateSubjectStudentScores = useCallback(
    async (
      subjectId: string,
      studentId: string,
      scores: Record<string, string>
    ) => {
      setSyncStatus('syncing');
      const docId = `${subjectId}__${studentId}`;
      const gradeDoc = sanitizeSubjectGradeDoc({
        id: docId,
        subjectId,
        studentId,
        scores,
        updatedAt: Date.now(),
      });

      setSubjectGrades((prev) => {
        const next = { ...prev, [gradeDoc.id]: gradeDoc };
        subjectGradesRef.current = next;
        saveLocalSubjectGrades(next);
        broadcastLiveSync({ type: 'GRADES_UPDATED', subjectGrades: next });
        return next;
      });
      setLastSavedAt(Date.now());

      try {
        await setDoc(doc(db, 'subject_grades', gradeDoc.id), gradeDoc, {
          merge: true,
        });
        setSyncStatus('synced');
        setSyncError(null);
      } catch (err) {
        reportWriteFailure(err, OperationType.WRITE, `subject_grades/${gradeDoc.id}`);
      }
    },
    [reportWriteFailure]
  );

  // Set or clear a single evaluation cell for a student in a specific subject
  // Uses atomic map merge ({ merge: true }) on the specific columnId so concurrent edits
  // on different columns of the same student never overwrite each other.
  const setSingleEvaluationScore = useCallback(
    async (
      subjectId: string,
      studentId: string,
      columnId: string,
      rawValue: string
    ) => {
      setSyncStatus('syncing');
      const docId = `${subjectId}__${studentId}`;
      const existingScores = subjectGradesRef.current[docId]?.scores || {};
      const nextScores: Record<string, string> = {
        ...existingScores,
        [columnId]: rawValue.trim(),
      };
      const fullLocalDoc = sanitizeSubjectGradeDoc({
        id: docId,
        subjectId,
        studentId,
        scores: nextScores,
        updatedAt: Date.now(),
      });
      const cleanCellVal = fullLocalDoc.scores[columnId] ?? '';

      setSubjectGrades((prev) => {
        const next = { ...prev, [docId]: fullLocalDoc };
        subjectGradesRef.current = next;
        saveLocalSubjectGrades(next);
        broadcastLiveSync({ type: 'GRADES_UPDATED', subjectGrades: next });
        return next;
      });
      setLastSavedAt(Date.now());

      pendingWritesRef.current += 1;
      try {
        await setDoc(
          doc(db, 'subject_grades', docId),
          {
            id: docId,
            subjectId,
            studentId,
            scores: { [columnId]: cleanCellVal },
            updatedAt: Date.now(),
          },
          { merge: true }
        );
        if (pendingWritesRef.current <= 1) {
          setSyncStatus('synced');
        }
        setSyncError(null);
      } catch (err) {
        reportWriteFailure(err, OperationType.WRITE, `subject_grades/${docId}`);
      } finally {
        pendingWritesRef.current = Math.max(0, pendingWritesRef.current - 1);
      }
    },
    [reportWriteFailure]
  );

  // Clear all grades for a specific teacher's subject without affecting other teachers
  const clearSubjectGrades = useCallback(
    async (subjectId: string) => {
      setSyncStatus('syncing');
      const keysToDelete: string[] = [];
      const nextGrades: Record<string, SubjectGradeDoc> = {};

      Object.entries(subjectGradesRef.current).forEach(([key, docVal]) => {
        if (docVal.subjectId === subjectId || key.startsWith(`${subjectId}__`)) {
          keysToDelete.push(key);
        } else {
          nextGrades[key] = docVal;
        }
      });

      subjectGradesRef.current = nextGrades;
      setSubjectGrades(nextGrades);
      saveLocalSubjectGrades(nextGrades);
      broadcastLiveSync({ type: 'GRADES_UPDATED', subjectGrades: nextGrades });
      setLastSavedAt(Date.now());

      try {
        if (keysToDelete.length > 0) {
          const chunks = chunkArray(keysToDelete, 450);
          for (const chunk of chunks) {
            const batch = writeBatch(db);
            for (const k of chunk) {
              batch.delete(doc(db, 'subject_grades', k));
            }
            await batch.commit();
          }
        }
        setSyncStatus('synced');
        setSyncError(null);
      } catch (err) {
        reportWriteFailure(err, OperationType.DELETE, 'subject_grades');
      }
    },
    [reportWriteFailure]
  );

  const addEvaluationColumn = useCallback(
    async (
      subjectId: string,
      label: string,
      maxScoreInput: number = 20
    ): Promise<EvaluationColumn> => {
      setSyncStatus('syncing');
      const targetSubject =
        subjects.find((s) => s.id === subjectId) || DEFAULT_SUBJECTS[0];
      const baseColumns = normalizeEvaluationColumns(targetSubject.columns);
      const cleanLabel =
        label.trim().slice(0, 48) || `Evaluation ${baseColumns.length + 1}`;
      const validMaxScore =
        Number.isFinite(Number(maxScoreInput)) && Number(maxScoreInput) > 0
          ? Math.min(Math.round(Number(maxScoreInput) * 100) / 100, 10000)
          : 20;
      const newCol: EvaluationColumn = {
        id: `eval_col_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        label: cleanLabel,
        maxScore: validMaxScore,
        isDefault: false,
        createdAt: Date.now(),
      };

      const updatedSubject = sanitizeSubjectForFirestore({
        ...targetSubject,
        columns: [...baseColumns, newCol],
        updatedAt: Date.now(),
      });

      const nextSubjects = sortSubjectsList(
        subjects.map((s) => (s.id === updatedSubject.id ? updatedSubject : s))
      );
      setSubjects(nextSubjects);
      saveLocalSubjects(nextSubjects);
      broadcastLiveSync({ type: 'SUBJECTS_UPDATED', subjects: nextSubjects });
      setLastSavedAt(Date.now());

      try {
        await setDoc(doc(db, 'subjects', updatedSubject.id), updatedSubject);
        setSyncStatus('synced');
        setSyncError(null);
      } catch (err) {
        reportWriteFailure(
          err,
          OperationType.UPDATE,
          `subjects/${updatedSubject.id}`
        );
      }

      return newCol;
    },
    [subjects, reportWriteFailure]
  );

  const updateEvaluationColumnLabel = useCallback(
    async (subjectId: string, columnId: string, labelInput: string) => {
      const cleanLabel = labelInput.trim().slice(0, 48);
      if (!cleanLabel) return;
      setSyncStatus('syncing');
      const targetSubject =
        subjects.find((s) => s.id === subjectId) || DEFAULT_SUBJECTS[0];
      const baseColumns = normalizeEvaluationColumns(targetSubject.columns);
      const updatedSubject = sanitizeSubjectForFirestore({
        ...targetSubject,
        columns: baseColumns.map((c) =>
          c.id === columnId ? { ...c, label: cleanLabel, isDefault: false } : c
        ),
        updatedAt: Date.now(),
      });

      const nextSubjects = sortSubjectsList(
        subjects.map((s) => (s.id === updatedSubject.id ? updatedSubject : s))
      );
      setSubjects(nextSubjects);
      saveLocalSubjects(nextSubjects);
      broadcastLiveSync({ type: 'SUBJECTS_UPDATED', subjects: nextSubjects });
      setLastSavedAt(Date.now());

      try {
        await setDoc(doc(db, 'subjects', updatedSubject.id), updatedSubject);
        setSyncStatus('synced');
        setSyncError(null);
      } catch (err) {
        reportWriteFailure(
          err,
          OperationType.UPDATE,
          `subjects/${updatedSubject.id}`
        );
      }
    },
    [subjects, reportWriteFailure]
  );

  const updateEvaluationColumnMaxScore = useCallback(
    async (subjectId: string, columnId: string, maxScoreInput: number) => {
      const validMaxScore =
        Number.isFinite(Number(maxScoreInput)) && Number(maxScoreInput) > 0
          ? Math.min(Math.round(Number(maxScoreInput) * 100) / 100, 10000)
          : 20;
      setSyncStatus('syncing');
      const targetSubject =
        subjects.find((s) => s.id === subjectId) || DEFAULT_SUBJECTS[0];
      const baseColumns = normalizeEvaluationColumns(targetSubject.columns);
      const updatedSubject = sanitizeSubjectForFirestore({
        ...targetSubject,
        columns: baseColumns.map((c) =>
          c.id === columnId ? { ...c, maxScore: validMaxScore, isDefault: false } : c
        ),
        updatedAt: Date.now(),
      });

      const nextSubjects = sortSubjectsList(
        subjects.map((s) => (s.id === updatedSubject.id ? updatedSubject : s))
      );
      setSubjects(nextSubjects);
      saveLocalSubjects(nextSubjects);
      broadcastLiveSync({ type: 'SUBJECTS_UPDATED', subjects: nextSubjects });
      setLastSavedAt(Date.now());

      try {
        await setDoc(doc(db, 'subjects', updatedSubject.id), updatedSubject);
        setSyncStatus('synced');
        setSyncError(null);
      } catch (err) {
        reportWriteFailure(
          err,
          OperationType.UPDATE,
          `subjects/${updatedSubject.id}`
        );
      }
    },
    [subjects, reportWriteFailure]
  );

  const deleteEvaluationColumn = useCallback(
    async (subjectId: string, columnId: string) => {
      setSyncStatus('syncing');
      const targetSubject = subjects.find((s) => s.id === subjectId);
      if (!targetSubject || targetSubject.columns.length <= 1) return;
      const baseColumns = normalizeEvaluationColumns(targetSubject.columns);

      const updatedSubject = sanitizeSubjectForFirestore({
        ...targetSubject,
        columns: baseColumns.filter((c) => c.id !== columnId),
        updatedAt: Date.now(),
      });

      const nextSubjects = sortSubjectsList(
        subjects.map((s) => (s.id === updatedSubject.id ? updatedSubject : s))
      );
      setSubjects(nextSubjects);
      saveLocalSubjects(nextSubjects);
      broadcastLiveSync({ type: 'SUBJECTS_UPDATED', subjects: nextSubjects });

      // Concurrency-safe cascade cleanup: remove only the deleted column's key from subject_grades
      // for this subject while leaving all other columns and other subjects untouched.
      const affectedGradeDocIds: string[] = [];
      const nextGrades: Record<string, SubjectGradeDoc> = {};
      Object.entries(subjectGradesRef.current).forEach(([docKey, gradeDoc]) => {
        if (
          (gradeDoc.subjectId === subjectId || docKey.startsWith(`${subjectId}__`)) &&
          gradeDoc.scores &&
          columnId in gradeDoc.scores
        ) {
          const restScores = { ...gradeDoc.scores };
          delete restScores[columnId];
          affectedGradeDocIds.push(docKey);
          nextGrades[docKey] = {
            ...gradeDoc,
            scores: restScores,
            updatedAt: Date.now(),
          };
        } else {
          nextGrades[docKey] = gradeDoc;
        }
      });

      if (affectedGradeDocIds.length > 0) {
        subjectGradesRef.current = nextGrades;
        setSubjectGrades(nextGrades);
        saveLocalSubjectGrades(nextGrades);
        broadcastLiveSync({ type: 'GRADES_UPDATED', subjectGrades: nextGrades });
      }
      setLastSavedAt(Date.now());

      pendingWritesRef.current += 1;
      try {
        const batch = writeBatch(db);
        batch.set(doc(db, 'subjects', updatedSubject.id), updatedSubject);
        for (const gradeDocId of affectedGradeDocIds) {
          batch.set(
            doc(db, 'subject_grades', gradeDocId),
            {
              scores: { [columnId]: deleteField() },
              updatedAt: Date.now(),
            },
            { merge: true }
          );
        }
        await batch.commit();
        if (pendingWritesRef.current <= 1) {
          setSyncStatus('synced');
        }
        setSyncError(null);
      } catch (err) {
        reportWriteFailure(
          err,
          OperationType.UPDATE,
          `subjects/${updatedSubject.id}`
        );
      } finally {
        pendingWritesRef.current = Math.max(0, pendingWritesRef.current - 1);
      }
    },
    [subjects, reportWriteFailure]
  );

  const addSubjectTeacher = useCallback(
    async (input: {
      teacherCode: string;
      teacherName: string;
      subjectName: string;
    }): Promise<SubjectConfig> => {
      setSyncStatus('syncing');
      const cleanCode = input.teacherCode.trim().toUpperCase().slice(0, 24);
      const newSubj = sanitizeSubjectForFirestore({
        id: `subj_${cleanCode.toLowerCase()}_${Date.now()}`,
        teacherCode: cleanCode,
        teacherName: input.teacherName.trim().slice(0, 120) || 'Teacher',
        subjectName: input.subjectName.trim().slice(0, 80) || 'Subject',
        columns: DEFAULT_EVAL_COLUMNS,
        updatedAt: Date.now(),
      });

      const nextSubjects = sortSubjectsList([...subjects, newSubj]);
      setSubjects(nextSubjects);
      saveLocalSubjects(nextSubjects);
      broadcastLiveSync({ type: 'SUBJECTS_UPDATED', subjects: nextSubjects });
      setLastSavedAt(Date.now());

      try {
        await setDoc(doc(db, 'subjects', newSubj.id), newSubj);
        setSyncStatus('synced');
        setSyncError(null);
      } catch (err) {
        reportWriteFailure(err, OperationType.CREATE, `subjects/${newSubj.id}`);
      }

      return newSubj;
    },
    [subjects, reportWriteFailure]
  );

  const addStudent = useCallback(
    async (
      newStudentInput: Omit<
        StudentRecord,
        'id' | 'serialNumber' | 'isCustom' | 'updatedAt'
      > & {
        serialNumber?: number;
        id?: string;
      },
      subjectScorePayload?: {
        subjectId: string;
        scores: Record<string, string>;
      }
    ) => {
      setSyncStatus('syncing');
      const targetClass = newStudentInput.classGroup === '8B' ? '8B' : '8A';
      const classPeers = students.filter((s) => s.classGroup === targetClass);
      const maxSerial = classPeers.reduce(
        (max, s) => Math.max(max, s.serialNumber),
        0
      );
      const nextSerial = newStudentInput.serialNumber ?? maxSerial + 1;

      const newId =
        newStudentInput.id ||
        `std_custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

      const record = sanitizeStudentForFirestore({
        ...newStudentInput,
        eval2: '',
        eval3: '',
        eval4: '',
        id: newId,
        serialNumber: nextSerial,
        classGroup: targetClass,
        isCustom: !STUDENTS_DATA.some((d) => d.id === newId),
        updatedAt: Date.now(),
      });

      const nextList = sortStudentsList([
        ...students.filter((s) => s.id !== record.id),
        record,
      ]);
      setStudents(nextList);
      saveLocalStudents(nextList);
      broadcastLiveSync({ type: 'STUDENTS_UPDATED', students: nextList });

      // If this student code was previously marked as deleted, clear it from deletedStudents & cloud registry
      const upperCode = record.code.toUpperCase();
      let updatedDeletedMap: Record<string, DeletedStudentInfo> | null = null;
      if (deletedStudentsRef.current[upperCode]) {
        const copy = { ...deletedStudentsRef.current };
        delete copy[upperCode];
        deletedStudentsRef.current = copy;
        updatedDeletedMap = copy;
        setDeletedStudents(copy);
        saveLocalDeletedStudents(copy);
        broadcastLiveSync({
          type: 'DELETED_STUDENTS_UPDATED',
          deletedStudents: copy,
        });
      }

      setLastSavedAt(Date.now());

      try {
        await setDoc(doc(db, 'students', record.id), record);
        if (updatedDeletedMap !== null) {
          await persistDeletedRegistryToCloud(updatedDeletedMap);
        }
        if (
          subjectScorePayload &&
          Object.values(subjectScorePayload.scores).some((v) => v.trim() !== '')
        ) {
          await updateSubjectStudentScores(
            subjectScorePayload.subjectId,
            record.id,
            subjectScorePayload.scores
          );
        }
        setSyncStatus('synced');
        setSyncError(null);
      } catch (err) {
        reportWriteFailure(err, OperationType.CREATE, `students/${record.id}`);
      }
      return record;
    },
    [
      students,
      updateSubjectStudentScores,
      persistDeletedRegistryToCloud,
      reportWriteFailure,
    ]
  );

  const updateStudent = useCallback(
    async (
      updatedRecord: StudentRecord,
      subjectScorePayload?: {
        subjectId: string;
        scores: Record<string, string>;
      }
    ) => {
      setSyncStatus('syncing');
      const clean = sanitizeStudentForFirestore({
        ...updatedRecord,
        updatedAt: Date.now(),
      });

      const nextList = sortStudentsList(
        students.map((st) => (st.id === clean.id ? clean : st))
      );
      setStudents(nextList);
      saveLocalStudents(nextList);
      broadcastLiveSync({ type: 'STUDENTS_UPDATED', students: nextList });
      setLastSavedAt(Date.now());

      try {
        await setDoc(doc(db, 'students', clean.id), clean);
        if (subjectScorePayload) {
          const docId = `${subjectScorePayload.subjectId}__${clean.id}`;
          const hasAnyScore = Object.values(subjectScorePayload.scores).some(
            (v) => v.trim() !== ''
          );
          if (hasAnyScore || Boolean(subjectGradesRef.current[docId])) {
            await updateSubjectStudentScores(
              subjectScorePayload.subjectId,
              clean.id,
              subjectScorePayload.scores
            );
          }
        }
        setSyncStatus('synced');
        setSyncError(null);
      } catch (err) {
        reportWriteFailure(err, OperationType.UPDATE, `students/${clean.id}`);
      }
      return clean;
    },
    [students, updateSubjectStudentScores, reportWriteFailure]
  );

  const deleteStudent = useCallback(
    async (studentId: string) => {
      setSyncStatus('syncing');
      const targetStudent = students.find((st) => st.id === studentId);
      const prevSerialById = new Map<string, number>(
        students.map((s) => [s.id, s.serialNumber])
      );
      const remaining = students.filter((st) => st.id !== studentId);
      const reindexed8A = remaining
        .filter((s) => s.classGroup === '8A')
        .sort((a, b) => a.serialNumber - b.serialNumber)
        .map((s, idx) =>
          sanitizeStudentForFirestore({ ...s, serialNumber: idx + 1 })
        );
      const reindexed8B = remaining
        .filter((s) => s.classGroup === '8B')
        .sort((a, b) => a.serialNumber - b.serialNumber)
        .map((s, idx) =>
          sanitizeStudentForFirestore({ ...s, serialNumber: idx + 1 })
        );

      const nextList = [...reindexed8A, ...reindexed8B];
      setStudents(nextList);
      saveLocalStudents(nextList);
      broadcastLiveSync({ type: 'STUDENTS_UPDATED', students: nextList });

      // Remove any subject_grades docs belonging to the deleted student
      const orphanGradeKeys: string[] = [];
      const nextGrades: Record<string, SubjectGradeDoc> = {};
      Object.entries(subjectGradesRef.current).forEach(([key, docVal]) => {
        if (docVal.studentId === studentId || key.endsWith(`__${studentId}`)) {
          orphanGradeKeys.push(key);
        } else {
          nextGrades[key] = docVal;
        }
      });
      if (orphanGradeKeys.length > 0) {
        subjectGradesRef.current = nextGrades;
        setSubjectGrades(nextGrades);
        saveLocalSubjectGrades(nextGrades);
        broadcastLiveSync({ type: 'GRADES_UPDATED', subjectGrades: nextGrades });
      }

      let nextDeletedSnapshot = deletedStudentsRef.current;
      if (targetStudent) {
        const upperCode = targetStudent.code.toUpperCase();
        const deletedEntry: DeletedStudentInfo = {
          id: targetStudent.id,
          code: upperCode,
          name: targetStudent.name,
          classGroup: targetStudent.classGroup,
          deletedAt: Date.now(),
        };
        nextDeletedSnapshot = {
          ...deletedStudentsRef.current,
          [upperCode]: deletedEntry,
        };
        deletedStudentsRef.current = nextDeletedSnapshot;
        setDeletedStudents(nextDeletedSnapshot);
        saveLocalDeletedStudents(nextDeletedSnapshot);
        broadcastLiveSync({
          type: 'DELETED_STUDENTS_UPDATED',
          deletedStudents: nextDeletedSnapshot,
        });
      }

      setLastSavedAt(Date.now());

      try {
        const ops: Array<
          | { type: 'deleteStudent'; id: string }
          | { type: 'deleteGrade'; id: string }
          | { type: 'setStudent'; student: StudentRecord }
        > = [{ type: 'deleteStudent', id: studentId }];

        for (const gradeKey of orphanGradeKeys) {
          ops.push({ type: 'deleteGrade', id: gradeKey });
        }
        for (const st of nextList) {
          if (prevSerialById.get(st.id) !== st.serialNumber) {
            ops.push({ type: 'setStudent', student: st });
          }
        }

        const chunks = chunkArray(ops, 450);
        for (const chunk of chunks) {
          const batch = writeBatch(db);
          for (const op of chunk) {
            if (op.type === 'deleteStudent') {
              batch.delete(doc(db, 'students', op.id));
            } else if (op.type === 'deleteGrade') {
              batch.delete(doc(db, 'subject_grades', op.id));
            } else {
              batch.set(doc(db, 'students', op.student.id), op.student);
            }
          }
          await batch.commit();
        }

        if (targetStudent) {
          await persistDeletedRegistryToCloud(nextDeletedSnapshot);
        }

        setSyncStatus('synced');
        setSyncError(null);
      } catch (err) {
        reportWriteFailure(err, OperationType.DELETE, `students/${studentId}`);
      }
    },
    [students, persistDeletedRegistryToCloud, reportWriteFailure]
  );

  const resetToDefaultCsv = useCallback(async () => {
    setSyncStatus('syncing');
    const defaults = sortStudentsList(
      STUDENTS_DATA.map(sanitizeStudentForFirestore)
    );
    setStudents(defaults);
    saveLocalStudents(defaults);
    broadcastLiveSync({ type: 'STUDENTS_UPDATED', students: defaults });
    deletedStudentsRef.current = {};
    setDeletedStudents({});
    saveLocalDeletedStudents({});
    broadcastLiveSync({
      type: 'DELETED_STUDENTS_UPDATED',
      deletedStudents: {},
    });
    setLastSavedAt(Date.now());

    try {
      const existingDocs = await getDocs(collection(db, 'students'));
      const batch = writeBatch(db);
      existingDocs.forEach((d) => {
        batch.delete(doc(db, 'students', d.id));
      });
      for (const st of defaults) {
        batch.set(doc(db, 'students', st.id), st);
      }
      batch.set(doc(db, 'portal_meta', 'empty_evals_v3'), {
        seeded: true,
        updatedAt: Date.now(),
      });
      batch.set(doc(db, 'portal_meta', 'deleted_registry'), {
        seeded: true,
        entries: {},
        updatedAt: Date.now(),
      });
      await batch.commit();
      setSyncStatus('synced');
      setSyncError(null);
    } catch (err) {
      reportWriteFailure(err, OperationType.WRITE, 'students');
    }
  }, [reportWriteFailure]);

  return {
    students,
    subjects,
    subjectGrades,
    deletedStudents,
    syncStatus,
    syncError,
    clearSyncError,
    lastSavedAt,
    addStudent,
    updateStudent,
    deleteStudent,
    resetToDefaultCsv,
    addEvaluationColumn,
    updateEvaluationColumnLabel,
    updateEvaluationColumnMaxScore,
    deleteEvaluationColumn,
    updateSubjectStudentScores,
    setSingleEvaluationScore,
    clearSubjectGrades,
    addSubjectTeacher,
  };
}

export type PersistentStudentsStore = ReturnType<typeof usePersistentStudents>;
