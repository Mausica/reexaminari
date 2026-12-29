import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { friendlyError } from '../lib/errors.ts';
import {
  DEFAULT_REEXAM_CONFIG,
  fetchReexamConfig,
  fetchReexamDisciplines,
  fetchReexamReports,
} from '../lib/reexamService.ts';
import type {
  ReexamConfig,
  ReexamDiscipline,
  ReexaminationReport,
} from '../shared/types.ts';
import { useAuth } from './AuthContext.tsx';

interface ReexamDataValue {
  reports: ReexaminationReport[];
  disciplines: ReexamDiscipline[];
  config: ReexamConfig;
  loading: boolean;
  /** True once the first load succeeded; stays true during a refresh. */
  ready: boolean;
  error: string | null;
  reload: () => Promise<void>;
  /** Adds the report, or replaces it when it is already in the list. */
  putReport: (report: ReexaminationReport) => void;
  setDisciplines: (next: ReexamDiscipline[]) => void;
  setConfig: (next: ReexamConfig) => void;
}

const ReexamDataContext = createContext<ReexamDataValue | null>(null);

/** Loads once per area, so moving between its pages needs no new request. */
export function ReexamDataProvider({
  scope,
  children,
}: {
  scope: 'mine' | 'all';
  children: ReactNode;
}) {
  const { user } = useAuth();
  const userId = user?.id;
  const role = scope === 'mine' ? 'student' : user?.role;

  const [reports, setReports] = useState<ReexaminationReport[]>([]);
  const [disciplines, setDisciplines] = useState<ReexamDiscipline[]>([]);
  const [config, setConfig] = useState<ReexamConfig>(DEFAULT_REEXAM_CONFIG);
  const [loading, setLoading] = useState(true);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    if (!userId || !role) return;
    setLoading(true);
    setError(null);
    try {
      const [reportList, disciplineList, loadedConfig] = await Promise.all([
        fetchReexamReports(role, userId),
        fetchReexamDisciplines(),
        fetchReexamConfig(),
      ]);
      setReports(reportList);
      setDisciplines(disciplineList);
      setConfig(loadedConfig);
      setReady(true);
    } catch (err) {
      setError(friendlyError(err, 'Rapoartele nu au putut fi încărcate.'));
    } finally {
      setLoading(false);
    }
  }, [userId, role]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const putReport = useCallback((report: ReexaminationReport) => {
    setReports((prev) =>
      prev.some((r) => r.id === report.id)
        ? prev.map((r) => (r.id === report.id ? report : r))
        : [report, ...prev]
    );
  }, []);

  return (
    <ReexamDataContext.Provider
      value={{
        reports,
        disciplines,
        config,
        loading,
        ready,
        error,
        reload,
        putReport,
        setDisciplines,
        setConfig,
      }}
    >
      {children}
    </ReexamDataContext.Provider>
  );
}

export function useReexamData(): ReexamDataValue {
  const ctx = useContext(ReexamDataContext);
  if (!ctx) {
    throw new Error('useReexamData must be used within ReexamDataProvider');
  }
  return ctx;
}
