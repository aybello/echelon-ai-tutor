/**
 * QuizSkeleton — loading placeholder shown while question data
 * is being fetched from the database.
 *
 * When `dbUnavailable` is true, shows a friendly "starting up" message
 * with a smart retry countdown. The first retry waits 10s (TiDB cold-start
 * typically takes 8–15s), subsequent retries wait 15s each.
 */
import { useState, useEffect, useRef } from "react";

interface QuizSkeletonProps {
  dbUnavailable?: boolean;
  /** Quebec courses show this screen in French. */
  locale?: "en" | "fr";
}

// Retry delays in seconds: first retry at 10s, then 15s each subsequent
const RETRY_DELAYS = [10, 15, 15, 15, 15];

export default function QuizSkeleton({ dbUnavailable = false, locale = "en" }: QuizSkeletonProps) {
  const fr = locale === "fr";
  const [retryCount, setRetryCount] = useState(0);
  const [retrying, setRetrying] = useState(false);
  const [countdown, setCountdown] = useState(RETRY_DELAYS[0]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const totalDelay = RETRY_DELAYS[Math.min(retryCount, RETRY_DELAYS.length - 1)];

  // Auto-retry countdown when DB is waking up
  useEffect(() => {
    if (!dbUnavailable) return;

    const delay = RETRY_DELAYS[Math.min(retryCount, RETRY_DELAYS.length - 1)];
    setCountdown(delay);

    timerRef.current = setInterval(() => {
      setCountdown(prev => {
        if (prev <= 1) {
          setRetrying(true);
          window.location.reload();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [dbUnavailable, retryCount]);

  if (dbUnavailable) {
    const progress = ((totalDelay - countdown) / totalDelay) * 100;

    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center px-4">
        <div className="text-center space-y-5 max-w-md">
          {/* Animated icon */}
          <div className="mx-auto w-16 h-16 rounded-full bg-blue-100 flex items-center justify-center">
            <svg className="w-8 h-8 text-blue-500 animate-spin" viewBox="0 0 24 24" fill="none">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
          </div>

          {/* Message */}
          <div>
            <h2 className="text-xl font-semibold text-slate-800 mb-2">
              {fr ? "Démarrage de la banque de questions…" : "Waking Up the Question Bank…"}
            </h2>
            <p className="text-slate-500 text-sm leading-relaxed">
              {fr ? "Vous êtes la première personne aujourd'hui : la base de données démarre. Cela prend environ 10 à 15 secondes et n'arrive qu'une fois par jour."
                : "You are the first visitor today — the database is starting up fresh. This takes about 10–15 seconds and only happens once per day."}
            </p>
          </div>

          {/* Progress bar */}
          <div className="w-full bg-slate-200 rounded-full h-1.5 overflow-hidden">
            <div
              className="bg-blue-500 h-1.5 rounded-full transition-all duration-1000 ease-linear"
              style={{ width: `${progress}%` }}
            />
          </div>

          {/* Countdown */}
          <p className="text-sm text-slate-500">
            {fr ? "Nouvel essai automatique dans " : "Retrying automatically in "}<strong className="text-slate-700">{countdown}s</strong>…
          </p>

          {/* Manual retry */}
          <button
            onClick={() => { setRetrying(true); window.location.reload(); }}
            disabled={retrying}
            className="inline-flex items-center gap-2 px-6 py-2.5 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-60 disabled:cursor-not-allowed text-sm"
          >
            {retrying ? (
              <>
                <svg className="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
                {fr ? "Nouvel essai…" : "Retrying…"}
              </>
            ) : (
              <>
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                {fr ? "Réessayer maintenant" : "Try Now"}
              </>
            )}
          </button>

          <p className="text-slate-500 text-xs">
            {fr ? "Une fois chargées, les questions restent en mémoire 24 heures : vous ne verrez plus ce message aujourd'hui." : "Once loaded, questions are cached for 24 hours — you will never see this again today."}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center">
      <div className="text-center space-y-4">
        <div className="relative w-16 h-16 mx-auto">
          <div className="absolute inset-0 rounded-full border-4 border-slate-200" />
          <div className="absolute inset-0 rounded-full border-4 border-t-blue-600 animate-spin" />
        </div>
        <p className="text-slate-600 font-medium text-lg">
          {fr ? "Chargement des questions…" : "Loading questions…"}
        </p>
        <p className="text-slate-500 text-sm">
          {fr ? "Préparation de votre séance d'étude" : "Preparing your study session"}
        </p>
      </div>
    </div>
  );
}
