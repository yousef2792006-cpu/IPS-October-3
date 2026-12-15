/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  STUDENTS_DATA,
  StudentRecord,
  DEFAULT_SUBJECTS,
  MAIN_SUBJECT_ID,
  COORDINATOR_CODE,
  COORDINATOR_NAME,
} from './data/students';
import TeacherWorkspace from './components/TeacherWorkspace';
import StudentWorkspace from './components/StudentWorkspace';
import { usePersistentStudents } from './firebase';
import { ArrowLeft } from 'lucide-react';

export default function App() {
  const portalStore = usePersistentStudents();
  const { students, subjects, subjectGrades, deletedStudents } = portalStore;

  // 'home' is the default landing screen; 'education' is triggered by the top-left Education button
  const [activePortal, setActivePortal] = useState<
    'home' | 'education' | 'student' | 'teacher'
  >('home');

  // Interactive state for the seated studying student in the Education view
  const [checkedTasks, setCheckedTasks] = useState<number>(2);
  const [lampLit, setLampLit] = useState<boolean>(true);
  const [studentBoost, setStudentBoost] = useState<boolean>(false);

  // Teacher Login Form State
  const [teacherName, setTeacherName] = useState('');
  const [teacherCode, setTeacherCode] = useState('');
  const [showTeacherCode, setShowTeacherCode] = useState(false);
  const [teacherError, setTeacherError] = useState<string | null>(null);
  const [teacherAuthenticated, setTeacherAuthenticated] = useState(false);
  const [isCoordinatorMode, setIsCoordinatorMode] = useState(false);
  const [authenticatedSubjectId, setAuthenticatedSubjectId] =
    useState<string>(MAIN_SUBJECT_ID);

  // Student Login Form State (Field 1: Code, Field 2: Class)
  const [studentCode, setStudentCode] = useState('');
  const [studentClass, setStudentClass] = useState('');
  const [showStudentCode, setShowStudentCode] = useState(false);
  const [studentError, setStudentError] = useState<string | null>(null);
  const [verifiedStudent, setVerifiedStudent] = useState<{
    enteredName: string;
    record: StudentRecord;
  } | null>(null);

  const handleSelectPortal = (
    portal: 'home' | 'education' | 'student' | 'teacher'
  ) => {
    setActivePortal(portal);
    setTeacherError(null);
    setStudentError(null);
    if (portal !== 'student') {
      setVerifiedStudent(null);
    }
    if (portal !== 'teacher') {
      setTeacherAuthenticated(false);
      setIsCoordinatorMode(false);
    }
  };

  const handleInteractStudentDesk = () => {
    setCheckedTasks((prev) => (prev >= 3 ? 1 : prev + 1));
    setStudentBoost(true);
    setTimeout(() => setStudentBoost(false), 900);
  };

  const handleTeacherSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setTeacherError(null);

    const trimmedName = teacherName.trim();
    const trimmedCode = teacherCode.trim().toUpperCase();

    if (!trimmedName) {
      setTeacherError('Please enter your Name first.');
      return;
    }

    if (!trimmedCode) {
      setTeacherError('Please enter your Teacher Code.');
      return;
    }

    const activeSubjects = (subjects.length > 0 ? subjects : DEFAULT_SUBJECTS).filter(
      (s) => s.id !== 'subj_main_n27' && s.teacherCode.toUpperCase() !== 'N27'
    );

    // Check if logging in as Academic Coordinator Ms. Rania Mamdouh (Code: R99)
    if (trimmedCode === COORDINATOR_CODE) {
      const firstSubject = activeSubjects[0] || DEFAULT_SUBJECTS[0];
      setTeacherName(COORDINATOR_NAME);
      setIsCoordinatorMode(true);
      setAuthenticatedSubjectId(firstSubject.id);
      setTeacherAuthenticated(true);
      return;
    }

    const matchedSubject =
      activeSubjects.find((s) => s.teacherCode.toUpperCase() === trimmedCode) ||
      DEFAULT_SUBJECTS.find((s) => s.teacherCode.toUpperCase() === trimmedCode);

    if (!matchedSubject) {
      setTeacherError('Invalid Code! The Code you entered is incorrect.');
      return;
    }

    setTeacherName(matchedSubject.teacherName);
    setIsCoordinatorMode(false);
    setAuthenticatedSubjectId(matchedSubject.id);
    setTeacherAuthenticated(true);
  };

  const handleStudentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setStudentError(null);
    setVerifiedStudent(null);

    const trimmedCode = studentCode.trim().toUpperCase();
    const normalizedClass = studentClass
      .trim()
      .toUpperCase()
      .replace(/^CLASS\s+/i, '');

    if (!trimmedCode) {
      setStudentError('Please enter your Student Code first.');
      return;
    }

    if (!normalizedClass) {
      setStudentError('Please enter your Class (8A or 8B).');
      return;
    }

    if (normalizedClass !== '8A' && normalizedClass !== '8B') {
      setStudentError('Invalid Class! Please enter 8A or 8B.');
      return;
    }

    // Validate strictly against the live active students roster
    const matchedStudent = students.find(
      (st) => st.code.toUpperCase() === trimmedCode
    );

    if (!matchedStudent) {
      const deletedInfo =
        deletedStudents[trimmedCode] ||
        STUDENTS_DATA.find((st) => st.code.toUpperCase() === trimmedCode);

      if (deletedInfo) {
        setStudentError(
          `Student Removed: Your student record (${deletedInfo.name} · Code: ${trimmedCode}) has been removed from the class roster by your teacher.`
        );
      } else {
        setStudentError(
          'Invalid Code! This code is not among the registered student codes.'
        );
      }
      return;
    }

    if (matchedStudent.classGroup.toUpperCase() !== normalizedClass) {
      setStudentError(
        `Class Mismatch! Code ${trimmedCode} belongs to Class ${matchedStudent.classGroup}, not ${normalizedClass}.`
      );
      return;
    }

    setVerifiedStudent({
      enteredName: matchedStudent.name,
      record: matchedStudent,
    });
  };

  return (
    <div className="min-h-screen w-full bg-[#3878f2] flex flex-col justify-between overflow-x-hidden select-none">
      {/* Top White Rounded Navigation Header — Responsive for All Android & iPhone Sizes + Desktop */}
      <div className="w-full px-2.5 sm:px-8 lg:px-16 shrink-0">
        <header className="w-full max-w-[1680px] mx-auto bg-white rounded-b-[28px] sm:rounded-b-[50px] px-3.5 sm:px-10 lg:px-16 py-3.5 sm:py-6 flex flex-col md:flex-row items-center justify-between gap-3 sm:gap-4 shadow-[0_12px_34px_rgba(20,54,132,0.18)]">
          {/* Left Brand Pill: Education (Orange) — Opens the dedicated Education Screen */}
          <button
            type="button"
            onClick={() => handleSelectPortal('education')}
            className={`nav-pill-btn nav-pill-orange text-white rounded-full pl-3.5 pr-6 sm:pl-4 sm:pr-7 py-2 sm:py-3 flex items-center justify-center gap-2.5 sm:gap-3 cursor-pointer shrink-0 w-full md:w-auto ${
              activePortal === 'education'
                ? 'bg-[#e86425] ring-4 ring-[#fe7d41]/45 shadow-[0_6px_20px_rgba(254,125,65,0.5)]'
                : 'bg-[#fe7d41] hover:bg-[#f36d30] shadow-[0_4px_14px_rgba(254,125,65,0.35)]'
            }`}
          >
            {/* Concentric Circle Icon */}
            <span className="w-6 h-6 sm:w-8 sm:h-8 rounded-full border-2 border-white flex items-center justify-center shrink-0">
              <span className="w-3 h-3 sm:w-4 sm:h-4 rounded-full border-2 border-white block" />
            </span>
            <span className="font-display font-semibold text-sm sm:text-xl tracking-wide whitespace-nowrap">
              Education
            </span>
          </button>

          {/* Right Action Buttons: Home (Blue), For Student (Green), For Teacher (Yellow) */}
          <div className="grid grid-cols-3 sm:flex items-center justify-center gap-2 sm:gap-4 w-full md:w-auto shrink-0">
            {/* Button 1: Home (Blue) */}
            <button
              type="button"
              onClick={() => handleSelectPortal('home')}
              className={`nav-pill-btn nav-pill-blue rounded-full px-3 sm:px-8 py-2.5 sm:py-3.5 font-display font-semibold text-xs sm:text-lg text-white whitespace-nowrap text-center cursor-pointer ${
                activePortal === 'home'
                  ? 'bg-[#2753ac] ring-4 ring-[#3878f2]/35'
                  : 'bg-[#3878f2] hover:bg-[#2b66d6] shadow-[0_4px_14px_rgba(56,120,242,0.35)]'
              }`}
            >
              Home
            </button>

            {/* Button 2: For Student (Green) */}
            <button
              type="button"
              onClick={() => handleSelectPortal('student')}
              className={`nav-pill-btn nav-pill-green rounded-full px-3 sm:px-9 py-2.5 sm:py-3.5 font-display font-semibold text-xs sm:text-lg text-white whitespace-nowrap text-center cursor-pointer ${
                activePortal === 'student'
                  ? 'bg-[#35a96e] ring-4 ring-[#43be80]/35'
                  : 'bg-[#43be80] hover:bg-[#39ad72] shadow-[0_4px_14px_rgba(67,190,128,0.35)]'
              }`}
            >
              For Student
            </button>

            {/* Button 3: For Teacher (Yellow) */}
            <button
              type="button"
              onClick={() => handleSelectPortal('teacher')}
              className={`nav-pill-btn nav-pill-yellow rounded-full px-3 sm:px-9 py-2.5 sm:py-3.5 font-display font-bold text-xs sm:text-lg text-white whitespace-nowrap text-center cursor-pointer ${
                activePortal === 'teacher'
                  ? 'bg-[#f0b400] ring-4 ring-[#ffcb39]/45'
                  : 'bg-[#ffcb39] hover:bg-[#f5be18] shadow-[0_4px_14px_rgba(255,203,57,0.45)]'
              }`}
            >
              <span className="drop-shadow-[0_1px_2px_rgba(0,0,0,0.18)]">For Teacher</span>
            </button>
          </div>
        </header>
      </div>

      {/* Authenticated Teacher Workspace */}
      {activePortal === 'teacher' && teacherAuthenticated ? (
        <div className="w-full px-3 sm:px-8 lg:px-14 py-4 sm:py-6 flex-1 flex flex-col">
          <TeacherWorkspace
            teacherName={teacherName}
            subjectId={authenticatedSubjectId}
            isCoordinator={isCoordinatorMode}
            store={portalStore}
            onLogout={() => {
              setTeacherAuthenticated(false);
              setIsCoordinatorMode(false);
              setTeacherCode('');
            }}
          />
        </div>
      ) : activePortal === 'student' && verifiedStudent ? (
        /* Authenticated Student Workspace (My Grades, My Dashboard, My Rank) */
        <div className="w-full px-3 sm:px-8 lg:px-14 py-4 sm:py-6 flex-1 flex flex-col">
          <StudentWorkspace
            enteredName={verifiedStudent.enteredName}
            student={
              students.find(
                (s) =>
                  s.id === verifiedStudent.record.id ||
                  s.code.toUpperCase() ===
                    verifiedStudent.record.code.toUpperCase()
              ) || verifiedStudent.record
            }
            isStudentRemoved={
              !students.some(
                (s) =>
                  s.id === verifiedStudent.record.id ||
                  s.code.toUpperCase() ===
                    verifiedStudent.record.code.toUpperCase()
              )
            }
            allStudents={students}
            subjects={subjects.length > 0 ? subjects : DEFAULT_SUBJECTS}
            subjectGrades={subjectGrades}
            onLogout={() => {
              setVerifiedStudent(null);
              setStudentCode('');
              setStudentClass('');
            }}
          />
        </div>
      ) : (
        /* Main Full-Screen Viewport for Education, Home, For Student Login, and For Teacher Login */
        <main className="relative flex-1 w-full max-w-[1680px] mx-auto flex flex-col lg:flex-row items-center justify-center lg:justify-between px-4 sm:px-12 lg:px-20 xl:px-28 py-6 sm:py-10 lg:py-12 gap-8 sm:gap-12">
          {/* Decorative Hollow Rings matching the template positions */}
          <span
            aria-hidden="true"
            className="hidden sm:block absolute top-9 left-12 lg:left-24 w-7 h-7 rounded-full border-[4px] border-white pointer-events-none"
          />
          <span
            aria-hidden="true"
            className="hidden sm:block absolute top-8 right-12 lg:right-20 w-7 h-7 rounded-full border-[4px] border-[#ffcb39] pointer-events-none"
          />
          <span
            aria-hidden="true"
            className="hidden lg:block absolute top-[46%] left-[46%] w-6 h-6 rounded-full border-[4px] border-[#43be80] pointer-events-none"
          />
          <span
            aria-hidden="true"
            className="hidden lg:block absolute bottom-[16%] left-[46%] w-7 h-7 rounded-full border-[4px] border-[#ffcb39] pointer-events-none"
          />

          {activePortal === 'education' ? (
            <>
              {/* ==================== EDUCATION SCREEN: Large Interactive Studying Student Frame on LEFT + 5s Reveal Study Quote on RIGHT ==================== */}
              {/* LEFT COLUMN: Large White & Green Showcase Frame with Interactive Studying Student & Smooth Floating Books/Notebook */}
              <div className="w-full lg:w-[54%] flex items-center justify-center lg:justify-start z-10">
                <div className="relative w-full max-w-[650px] group">
                  {/* Soft Glowing Aura Behind Frame */}
                  <div
                    aria-hidden="true"
                    className="absolute inset-x-6 sm:inset-x-10 top-6 bottom-12 rounded-full bg-[#ffcb39]/25 blur-3xl pointer-events-none z-0 animate-aura-pulse"
                  />

                  {/* White Rounded Card Shell (Matching the signature portal frame) */}
                  <div className="relative z-10 bg-white rounded-[32px] sm:rounded-[48px] p-2.5 sm:p-4 shadow-[0_26px_60px_rgba(16,42,105,0.32)]">
                    {/* Green Inner Stage Housing the Interactive Studying Scene */}
                    <div
                      onClick={handleInteractStudentDesk}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleInteractStudentDesk();
                        }
                      }}
                      title="Click to interact with the studying student and complete study tasks!"
                      className="relative bg-[#42bd7f] rounded-t-[24px] sm:rounded-t-[38px] h-[250px] xs:h-[290px] sm:h-[430px] px-2 sm:px-6 pt-8 sm:pt-4 overflow-hidden flex flex-col items-center justify-end cursor-pointer select-none"
                    >
                      {/* Interactive Status Pill inside Top-Right of Frame */}
                      <div className="absolute top-2.5 right-2.5 sm:top-4 sm:right-5 z-30 flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 py-1 sm:py-1.5 rounded-full bg-white/20 backdrop-blur-xs border border-white/30 text-white text-[10px] sm:text-xs font-display font-bold shadow-xs transition-transform duration-300 group-hover:scale-105">
                        <span
                          className={`w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full shrink-0 ${
                            checkedTasks === 3
                              ? 'bg-[#ffcb39] animate-ping'
                              : 'bg-[#ffcb39]'
                          }`}
                        />
                        <span className="truncate">
                          {checkedTasks === 3
                            ? 'All 3 Modules Completed! ★'
                            : `Study Progress: ${checkedTasks}/3 (Tap)`}
                        </span>
                      </div>

                      {/* Interactive Vector Scene of Student Studying at Computer with Floating Books, Notebook & Globe */}
                      <svg
                        viewBox="0 0 640 430"
                        fill="none"
                        xmlns="http://www.w3.org/2000/svg"
                        className="w-full h-full max-h-[415px] overflow-visible"
                        role="img"
                        aria-label="Interactive illustration of a student studying at a computer with floating books, notebook, checklist, and globe"
                      >
                        <defs>
                          <linearGradient
                            id="screenGlow"
                            x1="320"
                            y1="140"
                            x2="320"
                            y2="265"
                            gradientUnits="userSpaceOnUse"
                          >
                            <stop offset="0%" stopColor="#2CC0B6" />
                            <stop offset="100%" stopColor="#1D9E95" />
                          </linearGradient>
                          <linearGradient
                            id="lampBeam"
                            x1="510"
                            y1="190"
                            x2="450"
                            y2="310"
                            gradientUnits="userSpaceOnUse"
                          >
                            <stop offset="0%" stopColor="#FFF3B0" stopOpacity="0.48" />
                            <stop offset="100%" stopColor="#FFF3B0" stopOpacity="0" />
                          </linearGradient>
                          <linearGradient
                            id="sweaterGrad"
                            x1="320"
                            y1="275"
                            x2="320"
                            y2="425"
                            gradientUnits="userSpaceOnUse"
                          >
                            <stop offset="0%" stopColor="#DC4949" />
                            <stop offset="100%" stopColor="#C13535" />
                          </linearGradient>
                        </defs>

                        {/* ==================== SMOOTH FLOATING UPPER ELEMENTS ==================== */}
                        <path
                          d="M175 112C225 60 405 55 465 118"
                          stroke="#FFFFFF"
                          strokeWidth="4.5"
                          strokeDasharray="10 12"
                          strokeLinecap="round"
                          strokeOpacity="0.65"
                        />

                        {/* Twinkling Sparkles & Rings */}
                        <g className="animate-twinkle">
                          <path
                            d="M78 44L83 56L95 61L83 66L78 78L73 66L61 61L73 56L78 44Z"
                            fill="#FFFFFF"
                          />
                          <g stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round">
                            <line x1="142" y1="24" x2="146" y2="33" />
                            <line x1="164" y1="30" x2="156" y2="37" />
                            <line x1="166" y1="48" x2="156" y2="46" />
                            <line x1="144" y1="56" x2="147" y2="48" />
                            <line x1="128" y1="44" x2="138" y2="43" />
                          </g>
                          <path
                            d="M478 140L483 152L495 157L483 162L478 174L473 162L461 157L473 152L478 140Z"
                            fill="#FFFFFF"
                          />
                          <g stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round">
                            <line x1="552" y1="112" x2="555" y2="120" />
                            <line x1="572" y1="118" x2="564" y2="124" />
                            <line x1="572" y1="136" x2="563" y2="133" />
                            <line x1="552" y1="142" x2="555" y2="134" />
                            <line x1="538" y1="130" x2="546" y2="129" />
                          </g>
                          <circle
                            cx="458"
                            cy="30"
                            r="9"
                            stroke="#FFFFFF"
                            strokeWidth="4.5"
                          />
                          <circle
                            cx="182"
                            cy="158"
                            r="9"
                            stroke="#FFCB39"
                            strokeWidth="4.5"
                          />
                        </g>

                        {/* FLOATING ITEM 1: White Magnifying Glass (Left) */}
                        <g className="animate-float-book-3">
                          <circle
                            cx="82"
                            cy="118"
                            r="18"
                            stroke="#FFFFFF"
                            strokeWidth="6"
                            fill="#FFFFFF"
                            fillOpacity="0.12"
                          />
                          <line
                            x1="97"
                            y1="126"
                            x2="117"
                            y2="135"
                            stroke="#FFFFFF"
                            strokeWidth="6.5"
                            strokeLinecap="round"
                          />
                        </g>

                        {/* FLOATING ITEM 2: Open Red Book (Top Left-Center) */}
                        <g className="animate-float-book-1 cursor-pointer hover:scale-110 transition-transform">
                          <polygon
                            points="116,74 166,80 202,52 152,66"
                            fill="#FFF7EB"
                          />
                          <polygon
                            points="112,75 162,82 186,132 142,126"
                            fill="#E35959"
                          />
                          <polygon
                            points="162,82 204,54 238,104 186,132"
                            fill="#D64545"
                          />
                          <polygon
                            points="158,80 165,81 190,131 182,132"
                            fill="#B33232"
                          />
                          <ellipse
                            cx="204"
                            cy="94"
                            rx="12"
                            ry="20"
                            transform="rotate(-28 204 94)"
                            fill="#B33232"
                          />
                        </g>

                        {/* FLOATING ITEM 3: Closed Mint/Teal Book with Gold Emblem (Top Center) */}
                        <g className="animate-float-book-2 cursor-pointer hover:scale-110 transition-transform">
                          <g transform="translate(276, 36) rotate(-9)">
                            <rect
                              x="0"
                              y="6"
                              width="72"
                              height="84"
                              rx="5"
                              fill="#2C6B5F"
                            />
                            <rect
                              x="5"
                              y="76"
                              width="64"
                              height="10"
                              rx="2"
                              fill="#EDF5F2"
                            />
                            <rect
                              x="4"
                              y="0"
                              width="68"
                              height="76"
                              rx="4"
                              fill="#6ED3B0"
                            />
                            <rect
                              x="0"
                              y="0"
                              width="7"
                              height="82"
                              rx="3"
                              fill="#43A385"
                            />
                            <rect
                              x="16"
                              y="14"
                              width="42"
                              height="6"
                              rx="2"
                              fill="#FFDA66"
                            />
                            <ellipse cx="37" cy="38" rx="13" ry="17" fill="#FFDA66" />
                            <rect
                              x="16"
                              y="58"
                              width="42"
                              height="6"
                              rx="2"
                              fill="#FFDA66"
                            />
                            <rect
                              x="11"
                              y="84"
                              width="4"
                              height="10"
                              fill="#E35959"
                            />
                          </g>
                        </g>

                        {/* FLOATING ITEM 4: Open Notebook with Wavy Pages (Top Right-Center) */}
                        <g className="animate-float-book-3 cursor-pointer hover:scale-110 transition-transform">
                          <g transform="translate(414, 46) rotate(18)">
                            <rect
                              x="-4"
                              y="4"
                              width="112"
                              height="68"
                              rx="4"
                              fill="#3E6B89"
                            />
                            <rect
                              x="0"
                              y="0"
                              width="52"
                              height="64"
                              rx="2"
                              fill="#F5F3EE"
                            />
                            <path
                              d="M52 0C68 -8 86 -12 104 -18L106 48C88 54 70 58 52 64V0Z"
                              fill="#FFFFFF"
                            />
                            <rect
                              x="52"
                              y="2"
                              width="52"
                              height="62"
                              rx="2"
                              fill="#EAE6DF"
                            />
                            <path
                              d="M52 0C68 -6 84 -12 98 -22L100 42C86 52 68 58 52 64V0Z"
                              fill="#FAF9F5"
                            />
                            {[12, 20, 28, 36, 44, 52].map((ly) => (
                              <line
                                key={ly}
                                x1="9"
                                y1={ly}
                                x2="43"
                                y2={ly}
                                stroke="#B8B4AC"
                                strokeWidth="3"
                                strokeLinecap="round"
                              />
                            ))}
                            {[10, 18, 26, 34, 42, 50].map((ry) => (
                              <path
                                key={ry}
                                d={`M58 ${ry} Q75 ${ry - 6} 91 ${ry - 10}`}
                                stroke="#B8B4AC"
                                strokeWidth="2.8"
                                strokeLinecap="round"
                                fill="none"
                              />
                            ))}
                          </g>
                        </g>

                        {/* FLOATING ITEM 5: White Checklist Sheet & Pencil (Far Top Right) */}
                        <g className="animate-float-checklist">
                          <g transform="translate(518, 52) rotate(-14)">
                            <rect
                              x="0"
                              y="0"
                              width="48"
                              height="56"
                              rx="6"
                              stroke="#FFFFFF"
                              strokeWidth="5"
                              fill="#FFFFFF"
                              fillOpacity="0.16"
                            />
                            <circle cx="13" cy="15" r="3.5" fill="#FFFFFF" />
                            <line
                              x1="22"
                              y1="15"
                              x2="37"
                              y2="15"
                              stroke="#FFFFFF"
                              strokeWidth="4.5"
                              strokeLinecap="round"
                            />
                            <circle cx="13" cy="28" r="3.5" fill="#FFFFFF" />
                            <line
                              x1="22"
                              y1="28"
                              x2="37"
                              y2="28"
                              stroke="#FFFFFF"
                              strokeWidth="4.5"
                              strokeLinecap="round"
                            />
                            <circle cx="13" cy="41" r="3.5" fill="#FFFFFF" />
                            <line
                              x1="22"
                              y1="41"
                              x2="32"
                              y2="41"
                              stroke="#FFFFFF"
                              strokeWidth="4.5"
                              strokeLinecap="round"
                            />
                            <line
                              x1="58"
                              y1="26"
                              x2="82"
                              y2="4"
                              stroke="#FFFFFF"
                              strokeWidth="6"
                              strokeLinecap="round"
                            />
                          </g>
                        </g>

                        {/* ==================== STUDY DESK SURFACE & BASE ==================== */}
                        <rect
                          x="42"
                          y="222"
                          width="556"
                          height="160"
                          rx="26"
                          fill="#C79575"
                        />
                        <ellipse
                          cx="340"
                          cy="280"
                          rx="235"
                          ry="52"
                          fill="#D4A687"
                        />
                        <rect
                          x="42"
                          y="338"
                          width="556"
                          height="92"
                          rx="18"
                          fill="#5B0E0E"
                        />
                        <rect
                          x="62"
                          y="354"
                          width="516"
                          height="76"
                          rx="10"
                          fill="#420707"
                        />

                        {/* ==================== COMPUTER MONITOR ("ONLINE EDUCATION") ==================== */}
                        <g transform="translate(200, 128)">
                          <rect
                            x="0"
                            y="0"
                            width="240"
                            height="122"
                            rx="6"
                            fill="#2C2A29"
                          />
                          <rect
                            x="0"
                            y="0"
                            width="240"
                            height="5"
                            rx="2"
                            fill="#2CC0B6"
                          />
                          <rect
                            x="7"
                            y="9"
                            width="226"
                            height="105"
                            rx="3"
                            fill="url(#screenGlow)"
                          />
                          <text
                            x="120"
                            y="32"
                            textAnchor="middle"
                            className="fill-white font-display font-extrabold text-[18px] tracking-wide"
                          >
                            ONLINE EDUCATION
                          </text>

                          {/* Interactive Checkbox 1 */}
                          <rect
                            x="25"
                            y="42"
                            width="26"
                            height="21"
                            rx="4"
                            fill="#FFFFFF"
                          />
                          {checkedTasks >= 1 && (
                            <path
                              d="M30 52L36 58L48 45"
                              stroke="#219E95"
                              strokeWidth="4"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          )}
                          <line
                            x1="66"
                            y1="52"
                            x2="178"
                            y2="52"
                            stroke="#FFFFFF"
                            strokeWidth="4.5"
                            strokeLinecap="round"
                          />

                          {/* Interactive Checkbox 2 */}
                          <rect
                            x="25"
                            y="67"
                            width="26"
                            height="21"
                            rx="4"
                            fill="#FFFFFF"
                          />
                          {checkedTasks >= 2 && (
                            <path
                              d="M30 77L36 83L48 70"
                              stroke="#219E95"
                              strokeWidth="4"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          )}
                          <line
                            x1="66"
                            y1="77"
                            x2="188"
                            y2="77"
                            stroke="#FFFFFF"
                            strokeWidth="4.5"
                            strokeLinecap="round"
                          />

                          {/* Interactive Checkbox 3 */}
                          <rect
                            x="25"
                            y="91"
                            width="26"
                            height="20"
                            rx="4"
                            fill="#FFFFFF"
                          />
                          {checkedTasks >= 3 && (
                            <path
                              d="M30 100L36 106L48 93"
                              stroke="#FE7D41"
                              strokeWidth="4"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          )}
                          <line
                            x1="66"
                            y1="101"
                            x2="195"
                            y2="101"
                            stroke="#FFFFFF"
                            strokeWidth="4.5"
                            strokeLinecap="round"
                          />
                        </g>

                        {/* ==================== DESK LEFT PROPS: GLOBE & STACKED BOOKS ==================== */}
                        <g className="origin-center transition-transform duration-500 hover:scale-105">
                          <ellipse cx="122" cy="242" rx="22" ry="7" fill="#231F20" />
                          <ellipse cx="122" cy="240" rx="20" ry="6" fill="#30B5AD" />
                          <rect x="118" y="224" width="8" height="16" fill="#231F20" />
                          <path
                            d="M114 146C76 154 66 206 118 226"
                            stroke="#231F20"
                            strokeWidth="6.5"
                            strokeLinecap="round"
                            fill="none"
                          />
                          <circle cx="118" cy="186" r="34" fill="#329CA8" />
                          <path
                            d="M95 166C106 164 114 172 110 182C106 192 116 196 112 208C102 212 88 202 86 186C85 175 90 168 95 166Z"
                            fill="#2C7A5B"
                          />
                          <path
                            d="M128 158C140 162 150 174 148 190C144 202 132 204 128 194C124 184 120 170 128 158Z"
                            fill="#2C7A5B"
                          />
                        </g>

                        {/* Two Stacked Books on Left Desk Corner */}
                        <g transform="translate(64, 236)">
                          <g transform="rotate(8 45 45)">
                            <rect
                              x="10"
                              y="14"
                              width="82"
                              height="66"
                              rx="5"
                              fill="#C93B48"
                            />
                            <rect
                              x="14"
                              y="72"
                              width="74"
                              height="9"
                              rx="2"
                              fill="#F5F3EE"
                            />
                            <rect
                              x="22"
                              y="79"
                              width="6"
                              height="10"
                              fill="#2C7A5B"
                            />
                          </g>
                          <rect
                            x="0"
                            y="0"
                            width="76"
                            height="64"
                            rx="5"
                            fill="#2C7A5B"
                          />
                          <circle cx="38" cy="28" r="16" fill="#329CA8" />
                          <rect
                            x="3"
                            y="54"
                            width="70"
                            height="9"
                            rx="2"
                            fill="#F5F3EE"
                            stroke="#231F20"
                            strokeWidth="2.5"
                          />
                        </g>

                        {/* ==================== DESK RIGHT PROPS: RED LAMP & CYAN MOUSE ==================== */}
                        {lampLit && (
                          <polygon
                            points="500,192 435,288 538,288"
                            fill="url(#lampBeam)"
                          />
                        )}

                        <g
                          onClick={(e) => {
                            e.stopPropagation();
                            setLampLit((prev) => !prev);
                          }}
                          className="cursor-pointer"
                        >
                          <rect
                            x="514"
                            y="244"
                            width="56"
                            height="16"
                            rx="7"
                            fill="#231F20"
                          />
                          <rect
                            x="514"
                            y="238"
                            width="56"
                            height="16"
                            rx="7"
                            fill="#E35959"
                          />
                          <path
                            d="M554 242V165C554 156 547 152 536 152H522"
                            stroke="#C83E3E"
                            strokeWidth="8"
                            strokeLinecap="round"
                            fill="none"
                          />
                          <polygon
                            points="514,158 532,164 542,196 484,186"
                            fill="#E35959"
                          />
                          <rect
                            x="514"
                            y="142"
                            width="16"
                            height="20"
                            rx="4"
                            transform="rotate(14 514 142)"
                            fill="#231F20"
                          />
                        </g>

                        <g transform="translate(476, 268)">
                          <rect
                            x="0"
                            y="4"
                            width="34"
                            height="40"
                            rx="16"
                            fill="#231F20"
                          />
                          <rect
                            x="0"
                            y="0"
                            width="34"
                            height="38"
                            rx="16"
                            fill="#2CC0B6"
                          />
                          <line
                            x1="17"
                            y1="2"
                            x2="17"
                            y2="15"
                            stroke="#1C6A65"
                            strokeWidth="3"
                          />
                          <path
                            d="M2 15Q17 20 32 15"
                            stroke="#1C6A65"
                            strokeWidth="2.5"
                            fill="none"
                          />
                        </g>

                        {/* ==================== KEYBOARD ==================== */}
                        <g transform="translate(194, 256)">
                          <rect
                            x="0"
                            y="0"
                            width="252"
                            height="64"
                            rx="6"
                            fill="#E4F0F5"
                          />
                          {[8, 22, 36, 50].map((rowY, rIdx) => (
                            <g key={rowY}>
                              {Array.from({ length: 11 }).map((_, cIdx) => (
                                <rect
                                  key={cIdx}
                                  x={8 + cIdx * 21.5}
                                  y={rowY}
                                  width={rIdx === 3 && cIdx >= 3 && cIdx <= 7 ? 21.5 : 18}
                                  height="10"
                                  rx="1.5"
                                  fill="#4998A6"
                                />
                              ))}
                            </g>
                          ))}
                        </g>

                        {/* ==================== INTERACTIVE SEATED STUDENT ==================== */}
                        <g
                          className={
                            studentBoost ? 'scale-[1.03] transition-transform' : 'transition-transform'
                          }
                        >
                          <g className="animate-typing-left">
                            <path
                              d="M188 286L182 260C181 255 186 252 189 256L194 272L199 248C200 243 206 243 206 249L205 270L213 246C215 241 221 243 219 249L214 272L224 256C227 252 232 255 229 260L219 278L235 273C240 272 242 277 237 280L214 294L188 286Z"
                              fill="#F3AD78"
                            />
                            <path
                              d="M142 350L182 278L204 288L178 352L245 344L245 368L154 374C138 374 134 362 142 350Z"
                              fill="#E35959"
                            />
                          </g>

                          <g className="animate-typing-right">
                            <path
                              d="M446 286L452 260C453 255 448 252 445 256L440 272L435 248C434 243 428 243 428 249L429 270L421 246C419 241 413 243 415 249L420 272L410 256C407 252 402 255 405 260L415 278L399 273C394 272 392 277 397 280L420 294L446 286Z"
                              fill="#F3AD78"
                            />
                            <path
                              d="M498 350L456 278L434 288L460 352L395 344L395 368L486 374C502 374 506 362 498 350Z"
                              fill="#E35959"
                            />
                          </g>

                          <rect
                            x="294"
                            y="264"
                            width="52"
                            height="40"
                            rx="10"
                            fill="#E29863"
                          />

                          <path
                            d="M236 308C258 294 284 290 320 290C356 290 382 294 404 308L418 395H222L236 308Z"
                            fill="url(#sweaterGrad)"
                          />

                          <path
                            d="M242 368C252 358 388 358 398 368L410 430H230L242 368Z"
                            fill="#FFFFFF"
                          />
                          <path
                            d="M248 382C258 374 382 374 392 382L400 430H240L248 382Z"
                            fill="#D7D9DD"
                          />

                          <g className="animate-student-head">
                            <ellipse cx="262" cy="242" rx="12" ry="18" fill="#F3AD78" />
                            <ellipse cx="378" cy="242" rx="12" ry="18" fill="#F3AD78" />
                            <path
                              d="M260 226C254 186 284 166 320 168C356 164 388 188 380 228C376 254 352 280 320 280C288 280 264 254 260 226Z"
                              fill="#BCECF2"
                            />
                            <path
                              d="M263 226C258 190 284 172 318 174C352 170 382 190 377 228C373 254 350 278 320 278C290 278 267 254 263 226Z"
                              fill="#5D1616"
                            />
                            <path
                              d="M276 232C272 204 294 188 320 188C346 188 368 204 364 232C360 256 344 276 320 276C296 276 280 256 276 232Z"
                              fill="#430B0B"
                            />
                          </g>
                        </g>
                      </svg>
                    </div>

                    {/* Bottom White Strip inside Card with the 4 Signature Colored Pills */}
                    <div className="relative bg-white rounded-b-[24px] sm:rounded-b-[38px] h-[56px] sm:h-[80px] px-4 sm:px-14 flex items-center justify-center gap-2.5 sm:gap-6">
                      <span className="flex-1 max-w-[88px] h-8 sm:h-11 rounded-full bg-[#3878f2]" />
                      <div className="relative flex-1 max-w-[68px] h-full flex items-start justify-center">
                        <span className="w-full h-[56px] sm:h-[78px] -mt-3 sm:-mt-4 bg-[#42bd7f] rounded-b-[18px] sm:rounded-b-[26px] block" />
                      </div>
                      <span className="flex-1 max-w-[88px] h-8 sm:h-11 rounded-full bg-[#ffcb39]" />
                      <span className="flex-1 max-w-[88px] h-8 sm:h-11 rounded-full bg-[#fe7d41]" />
                    </div>
                  </div>
                </div>
              </div>

              {/* RIGHT COLUMN: Large Inspiring Study Quote for Students (Revealed Smoothly Left-to-Right in 5 Seconds + Tiny Source Below) */}
              <div className="w-full lg:w-[44%] flex flex-col items-center lg:items-start text-center lg:text-left z-10 px-2 sm:px-0">
                <div key="education-wisdom-quote" className="animate-reveal-ltr-5s space-y-4 sm:space-y-5">
                  {/* Decorative Quote Accent */}
                  <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/14 border border-white/25 text-[#ffcb39] font-display font-bold text-xs uppercase tracking-widest">
                    <span>Student Study Wisdom</span>
                  </div>

                  {/* Large Distinctive Font Quote */}
                  <blockquote
                    className="font-quote italic font-bold text-white tracking-tight leading-[1.22] drop-shadow-[0_8px_24px_rgba(15,38,95,0.28)]"
                    style={{
                      fontSize: 'clamp(1.65rem, 3.6vw, 3.45rem)',
                      textWrap: 'balance',
                    }}
                  >
                    “Education is the passport to the future, for tomorrow belongs to
                    those who prepare for it today.”
                  </blockquote>

                  {/* Very Small Source Line Underneath */}
                  <p className="text-[11px] sm:text-xs font-sans font-medium text-white/75 tracking-wide pt-1">
                    Source: Malcolm X — Founding Address on Education &amp; Study (1964)
                  </p>
                </div>
              </div>
            </>
          ) : activePortal === 'teacher' ? (
            <>
              {/* ==================== FOR TEACHER: Form on LEFT, Books Card on RIGHT ==================== */}
              <div className="w-full lg:w-[46%] flex flex-col items-center lg:items-start z-10">
                <form
                  onSubmit={handleTeacherSubmit}
                  className="w-full max-w-[480px] flex flex-col gap-4 sm:gap-5 text-left"
                  noValidate
                >
                  {/* Field 1: Name */}
                  <div className="flex flex-col gap-2">
                    <label
                      htmlFor="teacher-name-input"
                      className="font-display font-semibold text-white text-base sm:text-[18px] pl-3 tracking-wide"
                    >
                      Name
                    </label>
                    <div className="relative">
                      <input
                        id="teacher-name-input"
                        type="text"
                        value={teacherName}
                        onChange={(e) => {
                          setTeacherName(e.target.value);
                          if (teacherError) setTeacherError(null);
                        }}
                        placeholder="Enter your name"
                        autoComplete="name"
                        className="w-full h-[56px] sm:h-[66px] rounded-full bg-[#f5f6f7] text-[#22252a] placeholder-[#9aa1ac] px-6 sm:px-8 text-base sm:text-[19px] font-normal outline-none border-2 border-transparent focus:border-[#ffcb39] focus:bg-white shadow-[0_10px_28px_rgba(18,48,118,0.2)] transition-all duration-150 select-text"
                      />
                    </div>
                  </div>

                  {/* Field 2: Code (Unique Key = N27) */}
                  <div className="flex flex-col gap-2">
                    <label
                      htmlFor="teacher-code-input"
                      className="font-display font-semibold text-white text-base sm:text-[18px] pl-3 tracking-wide"
                    >
                      Code
                    </label>
                    <div className="relative flex items-center">
                      <input
                        id="teacher-code-input"
                        type={showTeacherCode ? 'text' : 'password'}
                        value={teacherCode}
                        onChange={(e) => {
                          setTeacherCode(e.target.value);
                          if (teacherError) setTeacherError(null);
                        }}
                        placeholder="••••••••••••"
                        autoComplete="off"
                        className="w-full h-[56px] sm:h-[66px] rounded-full bg-[#f5f6f7] text-[#22252a] placeholder-[#8e95a0] pl-6 sm:pl-8 pr-14 sm:pr-16 text-base sm:text-[19px] font-normal tracking-wider outline-none border-2 border-transparent focus:border-[#ffcb39] focus:bg-white shadow-[0_10px_28px_rgba(18,48,118,0.2)] transition-all duration-150 select-text"
                      />

                      {/* Eye Icon Toggle */}
                      <button
                        type="button"
                        onClick={() => setShowTeacherCode((prev) => !prev)}
                        aria-label={showTeacherCode ? 'Hide Code' : 'Show Code'}
                        className="absolute right-4 sm:right-5 w-11 h-11 rounded-full flex items-center justify-center text-[#3a3f47] hover:bg-black/5 transition-colors cursor-pointer"
                      >
                        {showTeacherCode ? (
                          <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            className="w-5 h-5"
                          >
                            <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z" />
                            <circle cx="12" cy="12" r="3" />
                          </svg>
                        ) : (
                          <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            className="w-5 h-5"
                          >
                            <path d="M3 10c2.5 4 5.8 6 9 6s6.5-2 9-6" />
                            <path d="M6 13.5L4.2 16.5" />
                            <path d="M9.8 15.5L8.8 18.8" />
                            <path d="M14.2 15.5L15.2 18.8" />
                            <path d="M18 13.5L19.8 16.5" />
                          </svg>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Validation Error Message if Code is wrong */}
                  {teacherError && (
                    <div
                      role="alert"
                      className="w-full rounded-2xl bg-[#fe7d41] text-white px-5 py-3.5 text-sm sm:text-base font-medium shadow-[0_6px_18px_rgba(254,125,65,0.35)] flex items-center justify-between gap-3"
                    >
                      <span>{teacherError}</span>
                    </div>
                  )}

                  {/* Yellow Pill Submit Button */}
                  <button
                    type="submit"
                    className="mt-1 sm:mt-2 w-full h-[56px] sm:h-[66px] rounded-full bg-[#ffd451] hover:bg-[#ffcb39] active:scale-[0.99] transition-all duration-150 font-display font-semibold text-[#1e2229] text-lg sm:text-[21px] shadow-[0_10px_25px_rgba(255,203,57,0.38)] flex items-center justify-center cursor-pointer"
                  >
                    Submit
                  </button>

                  {/* Yellow "Back" Button with White Text */}
                  <button
                    type="button"
                    onClick={() => handleSelectPortal('home')}
                    className="w-full h-[54px] sm:h-[62px] rounded-full bg-[#ffcb39] hover:bg-[#f5be24] active:scale-[0.99] border-2 border-[#ffe28a] transition-all duration-150 font-display font-extrabold text-white text-base sm:text-[20px] tracking-wide shadow-[0_10px_24px_rgba(255,203,57,0.42)] flex items-center justify-center gap-2.5 cursor-pointer"
                  >
                    <ArrowLeft className="w-5 h-5 text-white stroke-[2.75] drop-shadow-[0_1px_2px_rgba(0,0,0,0.2)]" />
                    <span className="drop-shadow-[0_1px_2px_rgba(0,0,0,0.2)]">Back</span>
                  </button>
                </form>
              </div>

              {/* Teacher Right Column: Green & White Card with Animated Books Stack */}
              <div className="w-full lg:w-[50%] flex items-center justify-center lg:justify-end z-10 mt-4 lg:mt-4">
                <div className="relative w-full max-w-[560px] pt-8 sm:pt-10 group">
                  {/* Soft Glowing Aura Behind Books */}
                  <div
                    aria-hidden="true"
                    className="absolute right-6 sm:right-8 bottom-[90px] sm:bottom-[110px] w-[140px] sm:w-[190px] h-[140px] sm:h-[190px] rounded-full bg-[#ffcb39]/30 blur-2xl pointer-events-none z-10 animate-aura-pulse"
                  />

                  {/* Stacked Colorful Books with CSS Floating & Glow Effect */}
                  <div className="absolute right-2 sm:right-6 bottom-[64px] sm:bottom-[86px] w-[150px] sm:w-[255px] h-[185px] sm:h-[290px] pointer-events-none select-none z-20 flex items-end justify-center">
                    <img
                      src="/assets/aistudio/books_stack.png"
                      alt="Stack of colorful school books"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain animate-float-showcase transition-transform duration-500"
                    />
                  </div>

                  {/* White Rounded Card Shell */}
                  <div className="relative bg-white rounded-[34px] sm:rounded-[46px] p-2.5 sm:p-3.5 shadow-[0_22px_50px_rgba(20,50,122,0.26)]">
                    {/* Green Inner Stage */}
                    <div className="relative bg-[#42bd7f] rounded-t-[26px] sm:rounded-t-[36px] h-[195px] sm:h-[275px] pl-5 sm:pl-11 pr-[145px] sm:pr-[235px] pt-6 sm:pt-8 pb-5 sm:pb-6 flex flex-col justify-center overflow-hidden">
                      <span
                        aria-hidden="true"
                        className="absolute top-5 sm:top-7 left-7 sm:left-14 w-4 h-4 sm:w-6 sm:h-6 rounded-full border-[3px] sm:border-[3.5px] border-[#ffcb39]"
                      />

                      <div key="teacher-card-quote" className="animate-reveal-ltr-5s">
                        <p className="relative z-10 font-display font-bold text-white text-xl sm:text-[32px] leading-[1.24] tracking-wide text-center">
                          “Teacher
                          <br />
                          Portal”
                        </p>
                      </div>

                      <span
                        aria-hidden="true"
                        className="absolute bottom-4 sm:bottom-6 left-[38%] sm:left-[42%] w-4 h-4 sm:w-6 sm:h-6 rounded-full border-[3px] sm:border-[3.5px] border-[#fe7d41]"
                      />

                      <span
                        aria-hidden="true"
                        className="absolute -bottom-1 left-6 sm:left-10 w-6 sm:w-7 h-4 sm:h-5 bg-white rounded-t-full"
                      />
                    </div>

                    {/* Bottom White Strip inside Card with 4 Colored Shapes */}
                    <div className="relative bg-white rounded-b-[26px] sm:rounded-b-[36px] h-[54px] sm:h-[78px] px-4 sm:px-14 flex items-center justify-center gap-2.5 sm:gap-5">
                      <span className="flex-1 max-w-[80px] h-8 sm:h-11 rounded-full bg-[#3878f2]" />
                      <div className="relative flex-1 max-w-[64px] h-full flex items-start justify-center">
                        <span className="w-full h-[54px] sm:h-[76px] -mt-3 sm:-mt-4 bg-[#42bd7f] rounded-b-[18px] sm:rounded-b-[24px] block" />
                      </div>
                      <span className="flex-1 max-w-[80px] h-8 sm:h-11 rounded-full bg-[#ffcb39]" />
                      <span className="flex-1 max-w-[80px] h-8 sm:h-11 rounded-full bg-[#fe7d41]" />
                    </div>
                  </div>
                </div>
              </div>
            </>
          ) : activePortal === 'student' ? (
            <>
              {/* ==================== FOR STUDENT: Graduation Kid Card on LEFT, Student Login Form on RIGHT ==================== */}
              {/* LEFT COLUMN: Green & White Showcase Card with Graduation Student Illustration */}
              <div className="w-full lg:w-[50%] flex items-center justify-center lg:justify-start z-10 order-2 lg:order-1 mt-4 lg:mt-4">
                <div className="relative w-full max-w-[560px] pt-8 sm:pt-12 group">
                  {/* Soft Glowing Aura Behind Graduation Kid */}
                  <div
                    aria-hidden="true"
                    className="absolute right-5 sm:right-6 bottom-[90px] sm:bottom-[110px] w-[145px] sm:w-[200px] h-[145px] sm:h-[200px] rounded-full bg-[#ffcb39]/30 blur-2xl pointer-events-none z-10 animate-aura-pulse"
                  />

                  {/* High-Definition Graduation Kid Illustration */}
                  <div className="absolute right-1.5 sm:right-5 bottom-[60px] sm:bottom-[82px] w-[155px] sm:w-[255px] h-[195px] sm:h-[315px] pointer-events-none select-none z-20 flex items-end justify-center">
                    <svg
                      viewBox="0 0 280 330"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                      className="w-full h-full animate-float-showcase"
                      role="img"
                      aria-label="Happy graduating student in blue cap and gown holding diploma with basketball, book, and pencils"
                    >
                      <defs>
                        <linearGradient
                          id="gradGown"
                          x1="120"
                          y1="165"
                          x2="120"
                          y2="290"
                          gradientUnits="userSpaceOnUse"
                        >
                          <stop offset="0%" stopColor="#14A8FF" />
                          <stop offset="100%" stopColor="#087EE0" />
                        </linearGradient>
                        <linearGradient
                          id="gradSleeve"
                          x1="70"
                          y1="155"
                          x2="175"
                          y2="245"
                          gradientUnits="userSpaceOnUse"
                        >
                          <stop offset="0%" stopColor="#0D82F2" />
                          <stop offset="100%" stopColor="#0759B8" />
                        </linearGradient>
                        <linearGradient
                          id="gradCapTop"
                          x1="75"
                          y1="12"
                          x2="215"
                          y2="65"
                          gradientUnits="userSpaceOnUse"
                        >
                          <stop offset="0%" stopColor="#1689FF" />
                          <stop offset="100%" stopColor="#0962D6" />
                        </linearGradient>
                        <linearGradient
                          id="kidSkin"
                          x1="125"
                          y1="80"
                          x2="125"
                          y2="165"
                          gradientUnits="userSpaceOnUse"
                        >
                          <stop offset="0%" stopColor="#FFA978" />
                          <stop offset="100%" stopColor="#F58D5B" />
                        </linearGradient>
                      </defs>

                      <ellipse
                        cx="140"
                        cy="318"
                        rx="122"
                        ry="8"
                        fill="#0F3570"
                        fillOpacity="0.22"
                      />

                      <g transform="translate(8, 228)">
                        <circle cx="34" cy="34" r="32" fill="#FE6D2E" />
                        <path
                          d="M8 20C22 24 46 24 60 20"
                          stroke="#B83709"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                        />
                        <path
                          d="M6 44C22 39 46 39 62 44"
                          stroke="#B83709"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                        />
                        <path
                          d="M34 2C26 22 26 46 34 66"
                          stroke="#B83709"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                        />
                        <circle
                          cx="34"
                          cy="34"
                          r="31"
                          stroke="#C83E0D"
                          strokeWidth="2"
                        />
                      </g>

                      <g transform="translate(4, 286) rotate(8)">
                        <rect
                          x="0"
                          y="0"
                          width="10"
                          height="16"
                          rx="3"
                          fill="#FF7B70"
                        />
                        <rect x="8" y="0" width="4" height="16" fill="#F2B8A2" />
                        <rect x="12" y="0" width="46" height="16" fill="#FE6433" />
                        <rect x="12" y="0" width="46" height="5" fill="#FF8357" />
                        <polygon points="58,0 74,8 58,16" fill="#F7C99B" />
                        <polygon points="68,5 74,8 68,11" fill="#231F20" />
                      </g>

                      <g transform="translate(158, 266)">
                        <path
                          d="M4 12L24 0H108L94 14H4Z"
                          fill="#2B59FF"
                        />
                        <rect
                          x="4"
                          y="12"
                          width="92"
                          height="24"
                          rx="3"
                          fill="#FFF3E6"
                        />
                        <path
                          d="M4 12H98V16H4V12Z"
                          fill="#2044D6"
                        />
                        <path
                          d="M4 34H104L96 40H4V34Z"
                          fill="#2044D6"
                        />
                        <polygon
                          points="34,34 44,34 46,50 40,45 35,50"
                          fill="#FE4B2B"
                        />
                      </g>

                      <g transform="translate(196, 206)">
                        <rect x="8" y="8" width="7" height="32" fill="#FF4D79" />
                        <polygon points="8,8 11.5,0 15,8" fill="#F7C99B" />
                        <polygon points="10.2,3 11.5,0 12.8,3" fill="#FF4D79" />
                        <rect x="15" y="4" width="7" height="36" fill="#25C4F8" />
                        <polygon points="15,4 18.5,-4 22,4" fill="#F7C99B" />
                        <polygon points="17.2,-1 18.5,-4 19.8,-1" fill="#1B6EF3" />
                        <rect x="22" y="10" width="7" height="30" fill="#FFD026" />
                        <polygon points="22,10 25.5,2 29,10" fill="#F7C99B" />
                        <polygon points="24.2,5 25.5,2 26.8,5" fill="#FE7D41" />
                        <polygon
                          points="4,34 33,34 30,68 7,68"
                          fill="#FE6C32"
                        />
                        <rect
                          x="2"
                          y="31"
                          width="33"
                          height="6"
                          rx="3"
                          fill="#FF8552"
                        />
                      </g>

                      <rect x="103" y="276" width="11" height="26" fill="#1A1228" />
                      <rect x="124" y="276" width="11" height="26" fill="#1A1228" />
                      <rect x="103" y="295" width="11" height="9" fill="#FFFFFF" />
                      <rect x="124" y="295" width="11" height="9" fill="#FFFFFF" />
                      <rect
                        x="98"
                        y="302"
                        width="19"
                        height="12"
                        rx="5"
                        fill="#FE5B30"
                      />
                      <rect
                        x="98"
                        y="311"
                        width="19"
                        height="4"
                        rx="2"
                        fill="#FFFFFF"
                      />
                      <rect
                        x="122"
                        y="302"
                        width="19"
                        height="12"
                        rx="5"
                        fill="#FE5B30"
                      />
                      <rect
                        x="122"
                        y="311"
                        width="19"
                        height="4"
                        rx="2"
                        fill="#FFFFFF"
                      />

                      <path
                        d="M78 158L66 118L76 114L90 156Z"
                        fill="url(#kidSkin)"
                      />
                      <g transform="translate(46, 102) rotate(-26)">
                        <rect
                          x="0"
                          y="0"
                          width="14"
                          height="48"
                          rx="6"
                          fill="#F5EFE6"
                          stroke="#E2D6C5"
                          strokeWidth="1.5"
                        />
                        <rect x="0" y="20" width="14" height="6" fill="#FE4B2B" />
                        <path
                          d="M14 23L24 19M14 24L23 29"
                          stroke="#FE4B2B"
                          strokeWidth="3"
                          strokeLinecap="round"
                        />
                      </g>

                      <path
                        d="M150 182L174 228L165 233L142 190Z"
                        fill="url(#kidSkin)"
                      />
                      <circle cx="172" cy="232" r="6" fill="url(#kidSkin)" />

                      <ellipse cx="73" cy="186" rx="6" ry="22" fill="#0B224E" />
                      <path
                        d="M74 156L98 172L86 212L72 206Z"
                        fill="url(#gradSleeve)"
                      />
                      <path
                        d="M140 172L164 218L152 242L130 198Z"
                        fill="url(#gradSleeve)"
                      />
                      <path
                        d="M94 166C106 162 132 162 142 166L152 280C132 286 104 286 86 280L94 166Z"
                        fill="url(#gradGown)"
                      />

                      <rect
                        x="112"
                        y="150"
                        width="16"
                        height="20"
                        rx="6"
                        fill="#EE8252"
                      />

                      <circle cx="75" cy="116" r="13" fill="url(#kidSkin)" />
                      <path
                        d="M72 112C76 112 78 118 73 120"
                        stroke="#481635"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                      />
                      <circle cx="169" cy="124" r="13" fill="url(#kidSkin)" />
                      <path
                        d="M172 120C168 120 166 126 171 128"
                        stroke="#481635"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                      />

                      <ellipse
                        cx="122"
                        cy="118"
                        rx="46"
                        ry="40"
                        fill="url(#kidSkin)"
                      />

                      <circle cx="103" cy="118" r="13.5" fill="#FFFFFF" />
                      <circle cx="104" cy="118" r="9.5" fill="#461838" />
                      <circle cx="101" cy="114" r="2.8" fill="#FFFFFF" />

                      <circle cx="141" cy="121" r="13.5" fill="#FFFFFF" />
                      <circle cx="140" cy="121" r="9.5" fill="#461838" />
                      <circle cx="137" cy="117" r="2.8" fill="#FFFFFF" />

                      <path
                        d="M99 137C97 134 93 134 93 138C93 141 99 145 99 145C99 145 105 141 105 138C105 134 101 134 99 137Z"
                        fill="#FE4B35"
                      />
                      <path
                        d="M141 140C139 137 135 137 135 141C135 144 141 148 141 148C141 148 147 144 147 141C147 137 143 137 141 140Z"
                        fill="#FE4B35"
                      />

                      <path
                        d="M122 124C120 127 121 130 123 131"
                        stroke="#461838"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                      />
                      <path
                        d="M115 138C119 144 127 143 130 135"
                        stroke="#461838"
                        strokeWidth="3"
                        strokeLinecap="round"
                      />

                      <path
                        d="M76 112C68 82 84 52 116 52C148 46 178 72 172 114C166 96 156 88 144 86C136 96 128 96 122 86C110 94 98 94 92 84C84 92 78 102 76 112Z"
                        fill="#461838"
                      />
                      <path
                        d="M94 96C100 90 110 90 114 96"
                        stroke="#2A0B21"
                        strokeWidth="3"
                        strokeLinecap="round"
                      />
                      <path
                        d="M134 98C140 92 150 94 154 100"
                        stroke="#2A0B21"
                        strokeWidth="3"
                        strokeLinecap="round"
                      />

                      <path
                        d="M104 42L166 58L156 76C136 74 114 68 98 58L104 42Z"
                        fill="#082D66"
                      />
                      <polygon
                        points="80,18 156,28 202,60 128,48"
                        fill="url(#gradCapTop)"
                      />
                      <ellipse cx="141" cy="38" rx="4.5" ry="2.5" fill="#082D66" />
                      <path
                        d="M143 38L182 56L173 88"
                        stroke="#FFB800"
                        strokeWidth="3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      <polygon
                        points="173,84 168,96 176,97"
                        fill="#FFB800"
                      />
                    </svg>
                  </div>

                  {/* White Rounded Card Shell */}
                  <div className="relative bg-white rounded-[34px] sm:rounded-[46px] p-2.5 sm:p-3.5 shadow-[0_22px_50px_rgba(20,50,122,0.26)]">
                    {/* Green Inner Stage */}
                    <div className="relative bg-[#42bd7f] rounded-t-[26px] sm:rounded-t-[36px] h-[195px] sm:h-[275px] pl-5 sm:pl-11 pr-[148px] sm:pr-[235px] pt-6 sm:pt-8 pb-5 sm:pb-6 flex flex-col justify-center overflow-hidden">
                      <span
                        aria-hidden="true"
                        className="absolute top-5 sm:top-7 left-7 sm:left-14 w-4 h-4 sm:w-6 sm:h-6 rounded-full border-[3px] sm:border-[3.5px] border-[#ffcb39]"
                      />

                      <div key="student-portal-quote" className="animate-reveal-ltr-5s">
                        <p className="relative z-10 font-display font-bold text-white text-xl sm:text-[32px] leading-[1.24] tracking-wide text-center">
                          “Student
                          <br />
                          Portal”
                        </p>
                      </div>

                      <span
                        aria-hidden="true"
                        className="absolute bottom-4 sm:bottom-6 left-[38%] sm:left-[42%] w-4 h-4 sm:w-6 sm:h-6 rounded-full border-[3px] sm:border-[3.5px] border-[#fe7d41]"
                      />

                      <span
                        aria-hidden="true"
                        className="absolute -bottom-1 left-6 sm:left-10 w-6 sm:w-7 h-4 sm:h-5 bg-white rounded-t-full"
                      />
                    </div>

                    {/* Bottom White Strip inside Card with 4 Colored Shapes */}
                    <div className="relative bg-white rounded-b-[26px] sm:rounded-b-[36px] h-[54px] sm:h-[78px] px-4 sm:px-14 flex items-center justify-center gap-2.5 sm:gap-5">
                      <span className="flex-1 max-w-[80px] h-8 sm:h-11 rounded-full bg-[#3878f2]" />
                      <div className="relative flex-1 max-w-[64px] h-full flex items-start justify-center">
                        <span className="w-full h-[54px] sm:h-[76px] -mt-3 sm:-mt-4 bg-[#42bd7f] rounded-b-[18px] sm:rounded-b-[24px] block" />
                      </div>
                      <span className="flex-1 max-w-[80px] h-8 sm:h-11 rounded-full bg-[#ffcb39]" />
                      <span className="flex-1 max-w-[80px] h-8 sm:h-11 rounded-full bg-[#fe7d41]" />
                    </div>
                  </div>
                </div>
              </div>

              {/* RIGHT COLUMN: Student Login Form (Code, Class, Submit, Back) on the RIGHT side */}
              <div className="w-full lg:w-[46%] flex flex-col items-center lg:items-end z-10 order-1 lg:order-2">
                <form
                  onSubmit={handleStudentSubmit}
                  className="w-full max-w-[480px] flex flex-col gap-4 sm:gap-5 text-left"
                  noValidate
                >
                  {/* Field 1: Student Code (2 English letters + 2 digits) */}
                  <div className="flex flex-col gap-2">
                    <label
                      htmlFor="student-code-input"
                      className="font-display font-semibold text-white text-base sm:text-[18px] pl-3 tracking-wide"
                    >
                      Code
                    </label>
                    <div className="relative flex items-center">
                      <input
                        id="student-code-input"
                        type={showStudentCode ? 'text' : 'password'}
                        value={studentCode}
                        onChange={(e) => {
                          setStudentCode(e.target.value);
                          if (studentError) setStudentError(null);
                          if (verifiedStudent) setVerifiedStudent(null);
                        }}
                        placeholder="Enter your code"
                        autoComplete="off"
                        className="w-full h-[56px] sm:h-[66px] rounded-full bg-[#f5f6f7] text-[#22252a] placeholder-[#9aa1ac] pl-6 sm:pl-8 pr-14 sm:pr-16 text-base sm:text-[19px] font-normal tracking-wider outline-none border-2 border-transparent focus:border-[#ffcb39] focus:bg-white shadow-[0_10px_28px_rgba(18,48,118,0.2)] transition-all duration-150 select-text"
                      />

                      {/* Eye Icon Toggle */}
                      <button
                        type="button"
                        onClick={() => setShowStudentCode((prev) => !prev)}
                        aria-label={showStudentCode ? 'Hide Code' : 'Show Code'}
                        className="absolute right-4 sm:right-5 w-11 h-11 rounded-full flex items-center justify-center text-[#3a3f47] hover:bg-black/5 transition-colors cursor-pointer"
                      >
                        {showStudentCode ? (
                          <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            className="w-5 h-5"
                          >
                            <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z" />
                            <circle cx="12" cy="12" r="3" />
                          </svg>
                        ) : (
                          <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            className="w-5 h-5"
                          >
                            <path d="M3 10c2.5 4 5.8 6 9 6s6.5-2 9-6" />
                            <path d="M6 13.5L4.2 16.5" />
                            <path d="M9.8 15.5L8.8 18.8" />
                            <path d="M14.2 15.5L15.2 18.8" />
                            <path d="M18 13.5L19.8 16.5" />
                          </svg>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Field 2: Student Class (8A or 8B) */}
                  <div className="flex flex-col gap-2">
                    <label
                      htmlFor="student-class-input"
                      className="font-display font-semibold text-white text-base sm:text-[18px] pl-3 tracking-wide"
                    >
                      Class
                    </label>
                    <div className="relative flex items-center">
                      <input
                        id="student-class-input"
                        type="text"
                        value={studentClass}
                        onChange={(e) => {
                          setStudentClass(e.target.value);
                          if (studentError) setStudentError(null);
                          if (verifiedStudent) setVerifiedStudent(null);
                        }}
                        placeholder="Enter your class (8A or 8B)"
                        autoComplete="off"
                        className="w-full h-[56px] sm:h-[66px] rounded-full bg-[#f5f6f7] text-[#22252a] placeholder-[#9aa1ac] px-6 sm:px-8 text-base sm:text-[19px] font-normal tracking-wider outline-none border-2 border-transparent focus:border-[#ffcb39] focus:bg-white shadow-[0_10px_28px_rgba(18,48,118,0.2)] transition-all duration-150 select-text"
                      />
                    </div>
                  </div>

                  {/* Validation Error Message if Student Code or Class is invalid */}
                  {studentError && (
                    <div
                      role="alert"
                      className="w-full rounded-2xl bg-[#fe7d41] text-white px-5 py-3.5 text-sm sm:text-base font-medium shadow-[0_6px_18px_rgba(254,125,65,0.35)] flex items-center justify-between gap-3"
                    >
                      <span>{studentError}</span>
                    </div>
                  )}

                  {/* Yellow Pill Submit Button */}
                  <button
                    type="submit"
                    className="mt-1 sm:mt-2 w-full h-[56px] sm:h-[66px] rounded-full bg-[#ffd451] hover:bg-[#ffcb39] active:scale-[0.99] transition-all duration-150 font-display font-semibold text-[#1e2229] text-lg sm:text-[21px] shadow-[0_10px_25px_rgba(255,203,57,0.38)] flex items-center justify-center cursor-pointer"
                  >
                    Submit
                  </button>

                  {/* Yellow "Back" Button with White Text */}
                  <button
                    type="button"
                    onClick={() => handleSelectPortal('home')}
                    className="w-full h-[54px] sm:h-[62px] rounded-full bg-[#ffcb39] hover:bg-[#f5be24] active:scale-[0.99] border-2 border-[#ffe28a] transition-all duration-150 font-display font-extrabold text-white text-base sm:text-[20px] tracking-wide shadow-[0_10px_24px_rgba(255,203,57,0.42)] flex items-center justify-center gap-2.5 cursor-pointer"
                  >
                    <ArrowLeft className="w-5 h-5 text-white stroke-[2.75] drop-shadow-[0_1px_2px_rgba(0,0,0,0.2)]" />
                    <span className="drop-shadow-[0_1px_2px_rgba(0,0,0,0.2)]">Back</span>
                  </button>
                </form>
              </div>
            </>
          ) : (
            <>
              {/* ==================== HOME SCREEN (Screen 1): Bold "Welcome To IPS October 3" + Student Card ==================== */}
              <div className="w-full lg:w-[46%] flex flex-col items-center lg:items-start text-center lg:text-left z-10">
                <div key="welcome-hero-title" className="animate-reveal-ltr-5s">
                  <h1
                    className="font-display font-extrabold text-white tracking-tight leading-[1.12] drop-shadow-[0_6px_20px_rgba(18,45,107,0.18)]"
                    style={{ fontSize: 'clamp(2.2rem, 5.2vw, 4.65rem)', textWrap: 'balance' }}
                  >
                    <span className="block">Welcome</span>
                    <span className="block">To IPS October 3</span>
                  </h1>
                </div>
              </div>

              {/* HOME RIGHT COLUMN: Green & White Student Card with Animated Student */}
              <div className="w-full lg:w-[50%] flex items-center justify-center lg:justify-end z-10 mt-4 lg:mt-4">
                <div className="relative w-full max-w-[560px] pt-8 sm:pt-12 group">
                  {/* Soft Glowing Aura Behind Student Illustration */}
                  <div
                    aria-hidden="true"
                    className="absolute right-6 sm:right-10 bottom-[95px] sm:bottom-[120px] w-[140px] sm:w-[190px] h-[140px] sm:h-[190px] rounded-full bg-[#ffcb39]/30 blur-2xl pointer-events-none z-10 animate-aura-pulse"
                  />

                  {/* High-Definition Vector Student Illustration with CSS Floating & Glow Effect */}
                  <div className="absolute right-3 sm:right-8 bottom-[64px] sm:bottom-[86px] w-[142px] sm:w-[230px] h-[215px] sm:h-[330px] pointer-events-none select-none z-20 flex items-end justify-center">
                    <svg
                      viewBox="0 0 240 330"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                      className="w-full h-full animate-float-showcase"
                      role="img"
                      aria-label="Happy school student with backpack and books"
                    >
                      <defs>
                        <linearGradient
                          id="skinGrad"
                          x1="120"
                          y1="30"
                          x2="120"
                          y2="150"
                          gradientUnits="userSpaceOnUse"
                        >
                          <stop offset="0%" stopColor="#F4B386" />
                          <stop offset="100%" stopColor="#E09463" />
                        </linearGradient>
                        <linearGradient
                          id="shirtGrad"
                          x1="80"
                          y1="145"
                          x2="185"
                          y2="330"
                          gradientUnits="userSpaceOnUse"
                        >
                          <stop offset="0%" stopColor="#FFFFFF" />
                          <stop offset="100%" stopColor="#EBF2FA" />
                        </linearGradient>
                        <linearGradient
                          id="bagGrad"
                          x1="145"
                          y1="150"
                          x2="230"
                          y2="320"
                          gradientUnits="userSpaceOnUse"
                        >
                          <stop offset="0%" stopColor="#1D68D8" />
                          <stop offset="100%" stopColor="#0F47A1" />
                        </linearGradient>
                        <linearGradient
                          id="strapGrad"
                          x1="120"
                          y1="150"
                          x2="165"
                          y2="270"
                          gradientUnits="userSpaceOnUse"
                        >
                          <stop offset="0%" stopColor="#2678F0" />
                          <stop offset="100%" stopColor="#1352B8" />
                        </linearGradient>
                      </defs>

                      <path
                        d="M158 164C188 164 218 186 222 226L228 308C229 320 220 330 208 330H152V164Z"
                        fill="url(#bagGrad)"
                      />
                      <path
                        d="M158 148C170 142 184 148 186 164"
                        stroke="#1352B8"
                        strokeWidth="8"
                        strokeLinecap="round"
                      />
                      <path
                        d="M182 225C198 225 212 236 215 256L219 306H178V225Z"
                        fill="#2776EC"
                      />
                      <path
                        d="M182 252H214"
                        stroke="#FFCB39"
                        strokeWidth="4"
                        strokeLinecap="round"
                      />

                      <path d="M108 124H138V162H108V124Z" fill="#D98A59" />
                      <path
                        d="M108 124H138V142C126 146 115 144 108 138V124Z"
                        fill="#C47445"
                      />

                      <circle cx="84" cy="86" r="12" fill="#E59866" />
                      <circle cx="84" cy="86" r="6" fill="#CC7C4B" />
                      <circle cx="154" cy="86" r="12" fill="#E59866" />
                      <circle cx="154" cy="86" r="6" fill="#CC7C4B" />

                      <rect
                        x="84"
                        y="34"
                        width="70"
                        height="96"
                        rx="34"
                        fill="url(#skinGrad)"
                      />

                      <ellipse
                        cx="98"
                        cy="94"
                        rx="7"
                        ry="4.5"
                        fill="#EA7B66"
                        fillOpacity="0.35"
                      />
                      <ellipse
                        cx="138"
                        cy="94"
                        rx="7"
                        ry="4.5"
                        fill="#EA7B66"
                        fillOpacity="0.35"
                      />

                      <path
                        d="M83 68C81 42 96 20 120 20C144 20 159 42 157 68C154 54 146 44 132 42C116 40 96 44 83 68Z"
                        fill="#1F1612"
                      />
                      <path
                        d="M90 32C102 20 132 18 148 32C155 39 158 50 156 62C149 48 134 42 117 42C101 42 90 48 84 62C83 50 85 38 90 32Z"
                        fill="#2B201B"
                      />

                      <path
                        d="M95 66C100 63 107 63 111 66"
                        stroke="#2B201B"
                        strokeWidth="3.5"
                        strokeLinecap="round"
                      />
                      <path
                        d="M125 66C129 63 136 63 141 66"
                        stroke="#2B201B"
                        strokeWidth="3.5"
                        strokeLinecap="round"
                      />

                      <circle cx="103" cy="77" r="5" fill="#1F1612" />
                      <circle cx="101.5" cy="75.2" r="1.8" fill="#FFFFFF" />
                      <circle cx="133" cy="77" r="5" fill="#1F1612" />
                      <circle cx="131.5" cy="75.2" r="1.8" fill="#FFFFFF" />

                      <path
                        d="M117 78L114 89C114 91 117 92 120 91"
                        stroke="#C57747"
                        strokeWidth="3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />

                      <path d="M104 99C109 108 127 108 132 99Z" fill="#FFFFFF" />
                      <path
                        d="M103 99C109 109 127 109 133 99"
                        stroke="#A85734"
                        strokeWidth="3"
                        strokeLinecap="round"
                      />

                      <path
                        d="M72 178C72 158 90 146 114 146H138C164 146 184 162 188 190L198 330H68L72 178Z"
                        fill="url(#shirtGrad)"
                      />

                      <path
                        d="M103 142L118 164L104 172L95 150L103 142Z"
                        fill="#FFFFFF"
                        stroke="#DCE6F2"
                        strokeWidth="2"
                      />
                      <path
                        d="M142 142L122 164L138 172L149 150L142 142Z"
                        fill="#FFFFFF"
                        stroke="#DCE6F2"
                        strokeWidth="2"
                      />

                      <line
                        x1="115"
                        y1="164"
                        x2="112"
                        y2="330"
                        stroke="#DCE6F2"
                        strokeWidth="2.5"
                      />
                      <circle cx="110" cy="186" r="2.5" fill="#FE7D41" />
                      <circle cx="109" cy="218" r="2.5" fill="#3878F2" />
                      <circle cx="108" cy="250" r="2.5" fill="#FE7D41" />
                      <circle cx="107" cy="282" r="2.5" fill="#3878F2" />

                      <path
                        d="M88 154C80 174 76 205 78 232"
                        stroke="url(#strapGrad)"
                        strokeWidth="12"
                        strokeLinecap="round"
                      />

                      <path
                        d="M150 149C132 164 124 202 128 258"
                        stroke="url(#strapGrad)"
                        strokeWidth="16"
                        strokeLinecap="round"
                      />
                      <rect x="120" y="212" width="18" height="9" rx="3" fill="#FFCB39" />

                      <g transform="rotate(-8 62 235)">
                        <rect
                          x="38"
                          y="182"
                          width="52"
                          height="78"
                          rx="6"
                          fill="#3878F2"
                          stroke="#FFFFFF"
                          strokeWidth="2.5"
                        />
                        <rect x="46" y="190" width="52" height="78" rx="6" fill="#FE7D41" />
                        <rect x="52" y="190" width="6" height="78" fill="#FFCB39" />
                        <rect x="65" y="206" width="24" height="14" rx="3" fill="#FFFFFF" />
                      </g>

                      <path
                        d="M42 228C42 221 48 216 56 216H64C70 216 74 220 74 226C74 232 70 237 63 237H49C44 237 42 233 42 228Z"
                        fill="#E59866"
                      />
                      <path
                        d="M44 239C44 234 49 231 56 231H63C68 231 72 234 72 239C72 244 68 247 62 247H50C46 247 44 244 44 239Z"
                        fill="#DC8E5C"
                      />

                      <path
                        d="M156 172C174 176 192 204 196 234C199 252 186 266 168 266L122 252L130 226L164 232C158 212 148 196 142 186L156 172Z"
                        fill="url(#shirtGrad)"
                      />
                      <path
                        d="M174 244L126 240C117 238 112 228 114 218C116 208 124 203 132 206L138 196C141 191 147 192 146 198L142 212L178 222C184 226 184 242 174 244Z"
                        fill="url(#skinGrad)"
                      />
                      <path
                        d="M168 215C180 215 194 225 196 240C197 249 189 256 178 256C172 256 168 248 168 236V215Z"
                        fill="#FFFFFF"
                        stroke="#DCE6F2"
                        strokeWidth="2"
                      />
                      <circle cx="183" cy="236" r="2.5" fill="#FE7D41" />
                    </svg>
                  </div>

                  {/* White Rounded Card Shell */}
                  <div className="relative bg-white rounded-[34px] sm:rounded-[46px] p-2.5 sm:p-3.5 shadow-[0_22px_50px_rgba(20,50,122,0.26)]">
                    {/* Green Inner Stage */}
                    <div className="relative bg-[#42bd7f] rounded-t-[26px] sm:rounded-t-[36px] h-[195px] sm:h-[275px] pl-5 sm:pl-11 pr-[142px] sm:pr-[220px] pt-6 sm:pt-8 pb-5 sm:pb-6 flex flex-col justify-center overflow-hidden">
                      <span
                        aria-hidden="true"
                        className="absolute top-5 sm:top-7 left-7 sm:left-14 w-4 h-4 sm:w-6 sm:h-6 rounded-full border-[3px] sm:border-[3.5px] border-[#ffcb39]"
                      />

                      <div key="student-card-quote" className="animate-reveal-ltr-5s">
                        <p className="relative z-10 font-display font-bold text-white text-xl sm:text-[32px] leading-[1.24] tracking-wide text-center">
                          “Let&apos;s see
                          <br />
                          your grade”
                        </p>
                      </div>

                      <span
                        aria-hidden="true"
                        className="absolute bottom-4 sm:bottom-6 left-[38%] sm:left-[44%] w-4 h-4 sm:w-6 sm:h-6 rounded-full border-[3px] sm:border-[3.5px] border-[#fe7d41]"
                      />

                      <span
                        aria-hidden="true"
                        className="absolute -bottom-1 left-6 sm:left-10 w-6 sm:w-7 h-4 sm:h-5 bg-white rounded-t-full"
                      />
                    </div>

                    {/* Bottom White Strip inside Card with 4 Colored Shapes */}
                    <div className="relative bg-white rounded-b-[26px] sm:rounded-b-[36px] h-[54px] sm:h-[78px] px-4 sm:px-14 flex items-center justify-center gap-2.5 sm:gap-5">
                      <span className="flex-1 max-w-[80px] h-8 sm:h-11 rounded-full bg-[#3878f2]" />
                      <div className="relative flex-1 max-w-[64px] h-full flex items-start justify-center">
                        <span className="w-full h-[54px] sm:h-[76px] -mt-3 sm:-mt-4 bg-[#42bd7f] rounded-b-[18px] sm:rounded-b-[24px] block" />
                      </div>
                      <span className="flex-1 max-w-[80px] h-8 sm:h-11 rounded-full bg-[#ffcb39]" />
                      <span className="flex-1 max-w-[80px] h-8 sm:h-11 rounded-full bg-[#fe7d41]" />
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}
        </main>
      )}

      {/* Bottom 3-Color Bar: Green, Orange, Yellow — Full Viewport Width */}
      <footer className="w-full h-5 sm:h-6 grid grid-cols-3 shrink-0">
        <div className="bg-[#43be80]" />
        <div className="bg-[#fe7d41]" />
        <div className="bg-[#ffcb39]" />
      </footer>
    </div>
  );
}
