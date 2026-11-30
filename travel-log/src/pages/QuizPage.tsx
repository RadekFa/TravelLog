import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Check, ChevronLeft, Flag, Flame, Landmark, RotateCcw, Shuffle, Timer, Trophy, X } from "lucide-react";
import PageHeader from "../components/PageHeader";
import BottomMenu from "../components/BottomMenu";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useAchievementToast } from "../context/AchievementToastContext";
import { achievementIcons, fallbackAchievementIcon } from "../data/achievementIcons";
import { loadCountries, type CountryInfo } from "../services/countriesCache";
import { playApi, type QuizMode, type QuizStats } from "../services/playApi";
import { buildQuestions, pointsFor, QUESTIONS_PER_ROUND, SECONDS_PER_QUESTION, type QuizQuestion } from "../utils/quiz";
import { countryFlag } from "../utils/countryAssets";
import { celebrate } from "../utils/celebrations";
import "../styles/pagesStyles/QuizPage.scss";

type Phase = 'start' | 'playing' | 'done';
type Answer = { chosen: string | null; correct: boolean; points: number };

const FEEDBACK_MS = 1200;
const MODES: { mode: QuizMode; icon: typeof Flag }[] = [
  { mode: 'FLAGS', icon: Flag },
  { mode: 'CAPITALS', icon: Landmark },
  { mode: 'MIXED', icon: Shuffle },
];

// zeměpisný kvíz: kolo 10 otázek (vlajky, hlavní města, mix) s časovým limitem, sérií a body
const QuizPage: React.FC = () => {
  const { token } = useAuth();
  const { t, plural, lang } = useLanguage();
  const { showAchievement } = useAchievementToast();
  const [countries, setCountries] = useState<CountryInfo[]>([]);
  const [stats, setStats] = useState<QuizStats | null>(null);
  const [phase, setPhase] = useState<Phase>('start');
  const [mode, setMode] = useState<QuizMode>('MIXED');
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [timeLeft, setTimeLeft] = useState(SECONDS_PER_QUESTION);
  const [locked, setLocked] = useState(false);
  // odpověď na aktuální otázku, než se přejde na další (zvýraznění správné a chybné možnosti)
  const [pending, setPending] = useState<{ chosen: string | null; correct: boolean } | null>(null);
  const deadline = useRef(0);
  const timers = useRef<number[]>([]);

  useEffect(() => {
    loadCountries(token).then(setCountries).catch((err) => console.error('Countries load failed:', err));
    playApi.quizStats(token).then(setStats).catch(() => { /* statistika není nutná */ });
  }, [token]);
  useEffect(() => () => timers.current.forEach((id) => clearTimeout(id)), []);

  const index = answers.length;
  const question = questions[index];
  const streak = (() => {
    let count = 0;
    for (let i = answers.length - 1; i >= 0 && answers[i].correct; i--) count++;
    return count;
  })();
  const score = answers.filter((a) => a.correct).length;
  const points = answers.reduce((sum, a) => sum + a.points, 0);

  const finish = useCallback(async (final: Answer[]) => {
    setPhase('done');
    const correct = final.filter((a) => a.correct).length;
    if (correct === final.length) celebrate({ country: t('quiz.perfect_stamp'), label: t('quiz.title'), date: `${correct}/${final.length}` });
    try {
      const result = await playApi.saveQuiz(token, mode, correct, final.length);
      setStats(result.stats);
      result.newlyUnlocked.forEach((a) => showAchievement({
        code: a.code, title: t(`achievements.${a.code}.title`), svgIcon: achievementIcons[a.code] ?? fallbackAchievementIcon,
      }));
    } catch (err) {
      console.error('Quiz result save failed:', err);
    }
  }, [mode, token, t, showAchievement]);

  const answer = useCallback((choice: string | null) => {
    if (!question || locked) return;
    setLocked(true);
    const correct = choice === question.isoCode;
    const secondsLeft = Math.max(0, (deadline.current - Date.now()) / 1000);
    const next = [...answers, { chosen: choice, correct, points: pointsFor(correct, secondsLeft, correct ? streak + 1 : 0) }];
    timers.current.push(window.setTimeout(() => {
      setAnswers(next);
      setPending(null);
      setLocked(false);
      if (next.length >= questions.length) finish(next);
      else {
        deadline.current = Date.now() + SECONDS_PER_QUESTION * 1000;
        setTimeLeft(SECONDS_PER_QUESTION);
      }
    }, FEEDBACK_MS));
    // okamžitá zpětná vazba: odpověď se zobrazí hned, další otázka po krátké pauze
    setPending({ chosen: choice, correct });
  }, [question, locked, answers, streak, questions.length, finish]);

  // odpočet času na otázku; po vypršení se otázka počítá jako chybná
  useEffect(() => {
    if (phase !== 'playing' || locked) return;
    const timer = window.setInterval(() => {
      const left = Math.max(0, (deadline.current - Date.now()) / 1000);
      setTimeLeft(left);
      if (left <= 0) answer(null);
    }, 100);
    return () => clearInterval(timer);
  }, [phase, locked, answer]);

  const start = useCallback((selected: QuizMode) => {
    setMode(selected);
    setQuestions(buildQuestions(countries, selected));
    setAnswers([]);
    setPending(null);
    setLocked(false);
    deadline.current = Date.now() + SECONDS_PER_QUESTION * 1000;
    setTimeLeft(SECONDS_PER_QUESTION);
    setPhase('playing');
  }, [countries]);

  const optionLabel = (iso: string, kind: QuizQuestion['kind']) => kind === 'capital' ? t(`capitals.${iso}`) : t(`countries.${iso}`);

  return (
    <div className="quiz-page">
      <div className="page">
        <PageHeader title={t('quiz.title')} subtitle={t('quiz.subtitle')}
                    actions={<Link to="/countries" className="btn btn-secondary"><ChevronLeft size={18} /> {t('bottom_menu.explore')}</Link>} />

        {phase === 'start' && (
          <>
            {stats && stats.rounds > 0 && (
              <ul className="quiz-stats">
                <li><strong>{stats.rounds}</strong><span>{t('quiz.stat_rounds')}</span></li>
                <li><strong>{stats.bestPercent} %</strong><span>{t('quiz.stat_best')}</span></li>
                <li><strong>{stats.perfectRounds}</strong><span>{t('quiz.stat_perfect')}</span></li>
                <li><strong>{stats.totalCorrect}</strong><span>{t('quiz.stat_correct')}</span></li>
              </ul>
            )}
            <div className="quiz-modes">
              {MODES.map(({ mode: m, icon: Icon }, i) => (
                <button key={m} type="button" className="quiz-mode card" onClick={() => start(m)} disabled={countries.length < 8}
                        style={{ animationDelay: `${i * 0.08}s` }}>
                  <span className="quiz-mode-icon"><Icon size={28} /></span>
                  <strong>{t(`quiz.mode_${m}`)}</strong>
                  <span>{t(`quiz.mode_${m}_text`)}</span>
                  <span className="quiz-mode-cta">{t('quiz.play')}</span>
                </button>
              ))}
            </div>
            <p className="quiz-rules"><Timer size={15} /> {t('quiz.rules', { count: QUESTIONS_PER_ROUND, seconds: SECONDS_PER_QUESTION })}</p>
          </>
        )}

        {phase === 'playing' && question && (
          <section className="quiz-board card" aria-live="polite">
            <div className="quiz-topbar">
              <ol className="quiz-dots" aria-label={t('quiz.question_of', { current: index + 1, total: questions.length })}>
                {questions.map((q, i) => (
                  <li key={q.isoCode} className={i < answers.length ? (answers[i].correct ? 'correct' : 'wrong') : i === index ? 'current' : ''} />
                ))}
              </ol>
              <span className="quiz-points"><Trophy size={15} /> {points.toLocaleString(lang)}</span>
              {streak >= 2 && <span className="quiz-streak" key={streak}><Flame size={15} /> {streak}×</span>}
            </div>
            <div className="quiz-timer" role="timer" aria-label={t('quiz.seconds_left', { seconds: Math.ceil(timeLeft) })}>
              <span style={{ width: `${(timeLeft / SECONDS_PER_QUESTION) * 100}%` }} className={timeLeft < 5 ? 'hurry' : ''} />
            </div>

            <div className="quiz-question" key={question.isoCode}>
              <p className="quiz-kicker">{t('quiz.question_of', { current: index + 1, total: questions.length })}</p>
              {question.kind === 'flag' && (
                <>
                  <img className="quiz-flag" src={countryFlag(question.isoCode)} alt={t('quiz.flag_alt')} />
                  <h2>{t('quiz.q_flag')}</h2>
                </>
              )}
              {question.kind === 'capital' && (
                <h2>{t('quiz.q_capital', { country: t(`countries.${question.isoCode}`) })}</h2>
              )}
              {question.kind === 'country_of_capital' && (
                <h2>{t('quiz.q_country_of_capital', { capital: t(`capitals.${question.isoCode}`) })}</h2>
              )}
            </div>

            <div className="quiz-options">
              {question.options.map((iso, i) => {
                const state = pending
                  ? iso === question.isoCode ? 'right' : iso === pending.chosen ? 'wrong' : 'dim'
                  : '';
                return (
                  <button key={iso} type="button" className={`quiz-option ${state}`} disabled={locked} onClick={() => answer(iso)}>
                    <span className="quiz-option-key">{String.fromCharCode(65 + i)}</span>
                    <span>{optionLabel(iso, question.kind)}</span>
                    {state === 'right' && <Check size={18} strokeWidth={3} />}
                    {state === 'wrong' && <X size={18} strokeWidth={3} />}
                  </button>
                );
              })}
            </div>
            {pending && pending.chosen === null && <p className="quiz-timeout">{t('quiz.timeout')}</p>}
          </section>
        )}

        {phase === 'done' && (
          <section className="quiz-result card">
            <div className={`quiz-score${score === questions.length ? ' perfect' : ''}`}
                 style={{ '--share': Math.round((score / questions.length) * 100) } as React.CSSProperties}>
              <strong>{score}/{questions.length}</strong>
              <span>{t('quiz.correct')}</span>
            </div>
            <h2>{t(score === questions.length ? 'quiz.result_perfect' : score >= 7 ? 'quiz.result_great' : score >= 4 ? 'quiz.result_ok' : 'quiz.result_low')}</h2>
            <p className="quiz-result-points"><Trophy size={16} /> {plural('quiz.points', points)}</p>
            <div className="quiz-result-actions">
              <button type="button" className="btn btn-primary" onClick={() => start(mode)}><RotateCcw size={16} /> {t('quiz.again')}</button>
              <button type="button" className="btn btn-secondary" onClick={() => setPhase('start')}>{t('quiz.change_mode')}</button>
            </div>
            {answers.some((a) => !a.correct) && (
              <div className="quiz-review">
                <h3>{t('quiz.review')}</h3>
                <ul>
                  {questions.map((q, i) => !answers[i]?.correct && (
                    <li key={q.isoCode}>
                      <img src={countryFlag(q.isoCode)} alt="" />
                      <span><strong>{t(`countries.${q.isoCode}`)}</strong> · {t(`capitals.${q.isoCode}`)}</span>
                      <Link to={`/country/${q.isoCode}`}>{t('quiz.learn')}</Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        )}
      </div>
      <BottomMenu />
    </div>
  );
};

export default QuizPage;
