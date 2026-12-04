import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { attachments, dashboard, notifications, pdf, projects, reports, search } from "./endpoints.js";

// Query keys follow the outline: ["report", rid], ["weekly", wid], ["sections"/"editor", rid], ["dashboard"].
export const useDashboard = () => useQuery({ queryKey: ["dashboard"], queryFn: dashboard.summary });
export const useProjects = () => useQuery({ queryKey: ["projects"], queryFn: projects.list });
export const useProject = (pid) => useQuery({ queryKey: ["project", pid], queryFn: () => projects.get(pid), enabled: !!pid });
export const useProjectProgress = (pid, enabled = true) =>
  useQuery({ queryKey: ["progress", pid], queryFn: () => projects.progress(pid), enabled: !!pid && enabled });
export const useProgressItems = (pid, enabled = true) =>
  useQuery({ queryKey: ["progress-items", pid], queryFn: () => projects.progressItems(pid), enabled: !!pid && enabled });
export const useWeeks = (pid) => useQuery({ queryKey: ["weeks", pid], queryFn: () => projects.weeks(pid), enabled: !!pid });

export const useReport = (rid) => useQuery({ queryKey: ["report", rid], queryFn: () => reports.get(rid), enabled: !!rid });
export const useWeekly = (wid) => useQuery({ queryKey: ["weekly", wid], queryFn: () => reports.get(wid), enabled: !!wid });
export const useCoverage = (wid) => useQuery({ queryKey: ["coverage", wid], queryFn: () => reports.coverage(wid), enabled: !!wid });
export const useWeeklySummary = (wid) => useQuery({ queryKey: ["weekly-summary", wid], queryFn: () => reports.weeklySummary(wid), enabled: !!wid });
export const useWeeklyEditor = (wid) => useQuery({ queryKey: ["weekly-editor", wid], queryFn: () => reports.weeklyEditor(wid), enabled: !!wid });
export const useEditor = (rid) =>
  useQuery({ queryKey: ["editor", rid], queryFn: () => reports.editor(rid), enabled: !!rid, refetchOnWindowFocus: false, staleTime: Infinity });
export const useWorkflow = (rid) => useQuery({ queryKey: ["workflow", rid], queryFn: () => reports.workflow(rid), enabled: !!rid });
export const useAttachments = (rid) => useQuery({ queryKey: ["attachments", rid], queryFn: () => attachments.list(rid), enabled: !!rid });
export const useNotifications = () => useQuery({ queryKey: ["notifications"], queryFn: notifications.list, refetchInterval: 60000 });
export const useSearch = (q) => useQuery({ queryKey: ["search", q], queryFn: () => search.query(q), enabled: (q || "").trim().length >= 2 });

// After anything that changes a report, everything derived from it is refreshed together.
export function useInvalidateReport() {
  const qc = useQueryClient();
  return (rid, weeklyId) => {
    qc.invalidateQueries({ queryKey: ["report", rid] });
    qc.invalidateQueries({ queryKey: ["workflow", rid] });
    qc.invalidateQueries({ queryKey: ["dashboard"] });
    if (weeklyId) {
      for (const k of ["weekly", "coverage", "weekly-summary", "weekly-editor"]) qc.invalidateQueries({ queryKey: [k, weeklyId] });
    }
  };
}

export function useCreateWeek(pid) {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (date) => projects.createWeek(pid, date), onSuccess: () => qc.invalidateQueries({ queryKey: ["weeks", pid] }) });
}

export function useCreateDaily(weeklyId) {
  const invalidate = useInvalidateReport();
  return useMutation({ mutationFn: (date) => reports.createDaily(weeklyId, date), onSuccess: () => invalidate(weeklyId, weeklyId) });
}

export function useTransition(rid, weeklyId) {
  const invalidate = useInvalidateReport();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ action, reason, section, field }) => reports.transition(rid, action, { reason, section, field }),
    onSuccess: () => { invalidate(rid, weeklyId); qc.invalidateQueries({ queryKey: ["editor", rid] }); },
  });
}

export function useRegenerateWeekly(wid) {
  const invalidate = useInvalidateReport();
  return useMutation({ mutationFn: () => reports.regenerateWeekly(wid), onSuccess: () => invalidate(wid, wid) });
}

export function useSaveWeekly(wid) {
  const invalidate = useInvalidateReport();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload) => reports.saveWeeklyEditor(wid, payload),
    onSuccess: (data) => { qc.setQueryData(["weekly-editor", wid], data); invalidate(wid, wid); },
  });
}

export const useCopySource = (rid, enabled = true) =>
  useQuery({ queryKey: ["copy-source", rid], queryFn: () => reports.copySource(rid), enabled: !!rid && enabled, staleTime: 0, gcTime: 0 });
export const usePdfVersions = (rid, enabled) =>
  useQuery({ queryKey: ["pdf-versions", rid], queryFn: () => pdf.versions(rid), enabled: !!rid && !!enabled });
