"use client";

import { useEffect, useState } from "react";
import { BarChart3, Filter } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { courses as coursesApi, type Course } from "@/lib/api";
import { AnalysisTab, ALL_VIEWS, MEMBER_VIEWS } from "@/components/dataset-analysis/AnalysisTab";

export default function AnalysisPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === "ADMIN";
  const [coursesList, setCoursesList] = useState<Course[]>([]);
  const [selectedCourse, setSelectedCourse] = useState("");
  const [completeOnly, setCompleteOnly] = useState(false);

  useEffect(() => {
    if (!user) return;
    (isAdmin ? coursesApi.listAll() : coursesApi.myCourses())
      .then((data) => setCoursesList(Array.isArray(data) ? data : []))
      .catch(() => setCoursesList([]));
  }, [user, isAdmin]);

  if (!user) return null;

  const scopeNote = isAdmin
    ? "Seluruh interaksi forum di semua mata kuliah."
    : user.role === "LECTURER"
      ? "Interaksi forum di mata kuliah yang Anda ampu."
      : "Interaksi forum di mata kuliah yang Anda ikuti.";

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#0A3266] text-white shadow-md dark:bg-[#C9A05C] dark:text-[#04132b]">
            <BarChart3 className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#0A3266] dark:text-[#FBF8F3]">
              Analisis Interaksi ARJUNA-Net
            </h1>
            <p className="mt-1 text-xs text-slate-500 dark:text-[#ebd09e]/80">
              Relevansi semantik, sentimen, dan emosi dalam diskusi dosen–mahasiswa. {scopeNote}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-600 dark:text-[#ebd09e]/85">
            <input
              type="checkbox"
              checked={completeOnly}
              onChange={(e) => setCompleteOnly(e.target.checked)}
              className="h-4 w-4 accent-[#C9A05C]"
            />
            Hanya interaksi lengkap
          </label>
          <Filter className="h-4 w-4 text-[#C9A05C]" aria-hidden />
          <select
            aria-label="Filter mata kuliah"
            value={selectedCourse}
            onChange={(e) => setSelectedCourse(e.target.value)}
            className="glass-input rounded-xl px-3 py-2 text-xs font-semibold cursor-pointer"
          >
            <option value="">{isAdmin ? "Semua Mata Kuliah" : "Semua Mata Kuliah Saya"}</option>
            {coursesList.map((c) => (
              <option key={c.id} value={c.id} className="bg-white dark:bg-[#061a3b] text-[#0A3266] dark:text-[#FBF8F3]">
                {c.code} - {c.name}
              </option>
            ))}
          </select>
        </div>
      </header>

      <AnalysisTab
        courseId={selectedCourse || undefined}
        completeOnly={completeOnly}
        allowedViews={isAdmin ? ALL_VIEWS : MEMBER_VIEWS}
      />
    </div>
  );
}
