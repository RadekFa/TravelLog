import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Check, Flag, Flame, Landmark, RotateCcw, Shuffle, Timer, Trophy, X } from "lucide-react";
import PageHeader from "../components/PageHeader";
import SectionTabs from "../components/SectionTabs";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useAchievementToast } from "../context/AchievementToastContext";
import { achievementIcons, fallbackAchievementIcon } from "../data/achievementIcons";
import { playApi, type QuizAnswerResult, type QuizMode, type QuizStats } from "../services/playApi";
import { pointsFor, QUESTIONS_PER_ROUND, SECONDS_PER_QUESTION, type QuizOption, type QuizQuestion } from "../utils/quiz";
import { countryFlag } from "../utils/countryAssets";
import { celebrate } from "../utils/celebrations";
import "../styles/pagesStyles/QuizPage.scss";

type Phase = 'start' | 'playing' | 'done';
// chosen = pořadí zvolené možnosti (null = vypršel čas), answer = stát, na který se otázka ptala (pro přehled chyb)
type Answer = { chosen: number | null; correct: boolean; points: number; answer: string };

const FEEDBACK_MS = 1200;
const MODES: { mode: QuizMode; icon: typeof Flag }[] = [
  { mode: 'FLAGS', icon: Flag },
  { mode: 'CAPITALS', icon: Landmark },
  { mode: 'MIXED', icon: Shuffle },
];

// zeměpisný kvíz: kolo 10 otázek (vlajky, hlavní města, mix) s časovým limitem, sérií a body
// otázky vybírá a odpovědi vyhodnocuje server (počítá skóre i čas), stránka jen zobrazuje průběh;
// správnou odpověď otázka neobsahuje – stránka ji zjistí až z vyhodnocení
const QuizPage: React.FC = () => {
  const { token } = useAuth();
  const { t, plural, lang } = useLanguage();
  const { showAchievement } = useAchievementToast();
  const [stats, setStats] = useState<QuizStats | null>(null);
  const [phase, setPhase] = useState<Phase>('start');
  const [mode, setMode] = useState<QuizMode>('MIXED');
  const [roundId, setRoundId] = useState<number | null>(null);
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [timeLeft, setTimeLeft] = useState(SECONDS_PER_QUESTION);
  const [locked, setLocked] = useState(false);
  // odpověď na aktuální otázku, než se přejde na další (zvýraznění správné a chybné možnosti)
  const [pending, setPending] = useState<{ chosen: number | null; correct: boolean; correctOption: number } | null>(null);
  // vlajky otázek kola (adresy obrázků v paměti prohlížeče podle pořadí otázky)
  const [flags, setFlags] = useState<Record<number, string>>({});
  const deadline = useRef(0);
  const timers = useRef<number[]>([]);
  // brání dvojímu odeslání odpovědi (klik a vypršení času ve stejnou chvíli); server by druhou odmítl
  const answeringRef = useRef(false);

  useEffect(() => {
    playApi.quizStats(token).then(setStats).catch(() => { /* statistika není nutná */ });
  }, [token]);
  useEffect(() => () => timers.current.forEach((id) => clearTimeout(id)), []);
  // vlajky předchozího kola se uvolní z paměti
  useEffect(() => () => Object.values(flags).forEach((url) => URL.revokeObjectURL(url)), [flags]);

  const index = answers.length;
  const question = questions[index];
  const streak = (() => {
    let count = 0;
    for (let i = answers.length - 1; i >= 0 && answers[i].correct; i--) count++;
    return count;
  })();
  const score = answers.filter((a) => a.correct).length;
  const points = answers.reduce((sum, a) => sum + a.points, 0);

  // konec kola: výsledek už uložil server, stránka převezme statistiku a nové úspěchy
  const finish = useCallback((result: QuizAnswerResult) => {
    setPhase('done');
    if (result.score === result.total) celebrate({ country: t('quiz.perfect_stamp'), label: t('quiz.title'), date: `${result.score}/${result.total}` });
    if (result.stats) setStats(result.stats);
    result.newlyUnlocked.forEach((a) => showAchievement({
      code: a.code, title: t(`achievements.${a.code}.title`), svgIcon: achievementIcons[a.code] ?? fallbackAchievementIcon,
    }));
  }, [t, showAchievement]);

  const answer = useCallback(async (choice: number | null) => {
    if (!question || roundId === null || answeringRef.current) return;
    answeringRef.current = true;
    setLocked(true);
    const secondsLeft = Math.max(0, (deadline.current - Date.now()) / 1000);
    let result: QuizAnswerResult;
    try {
      result = await playApi.answerQuiz(token, roundId, index, choice);
    } catch (err) {
      console.error('Quiz answer failed:', err);
      answeringRef.current = false;
      setError(t('quiz.error'));
      setPhase('start');
      return;
    }
    const next = [...answers, {
      chosen: choice, correct: result.correct, answer: result.answer,
      points: pointsFor(result.correct, secondsLeft, result.correct ? streak + 1 : 0),
    }];
    timers.current.push(window.setTimeout(() => {
      setAnswers(next);
      setPending(null);
      setLocked(false);
      answeringRef.current = false;
      if (result.finished) finish(result);
      else {
        deadline.current = Date.now() + SECONDS_PER_QUESTION * 1000;
        setTimeLeft(SECONDS_PER_QUESTION);
      }
    }, FEEDBACK_MS));
    // okamžitá zpětná vazba: vyhodnocení serveru se zobrazí hned, další otázka po krátké pauze
    setPending({ chosen: choice, correct: result.correct, correctOption: result.correctOption });
  }, [question, roundId, token, index, answers, streak, finish, t]);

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

  // nové kolo: otázky vybere server
  const start = useCallback(async (selected: QuizMode) => {
    setMode(selected);
    setStarting(true);
    setError(null);
    try {
      const round = await playApi.startQuiz(token, selected, lang);
      // vlajky se načtou předem, aby se čas na otázku neukrajoval čekáním na obrázek
      const loaded = await Promise.all(round.questions.map(async (q, i) =>
        q.kind === 'flag' ? [i, await playApi.quizFlag(token, round.id, i)] as const : null));
      setFlags(Object.fromEntries(loaded.filter((entry) => entry !== null)));
      timers.current.forEach((id) => clearTimeout(id));
      answeringRef.current = false;
      setRoundId(round.id);
      setQuestions(round.questions);
      setAnswers([]);
      setPending(null);
      setLocked(false);
      deadline.current = Date.now() + SECONDS_PER_QUESTION * 1000;
      setTimeLeft(SECONDS_PER_QUESTION);
      setPhase('playing');
    } catch (err) {
      console.error('Quiz start failed:', err);
      setError(t('quiz.error'));
      setPhase('start');
    } finally {
      setStarting(false);
    }
  }, [token, t, lang]);

  // možnost je buď stát (název z překladů), nebo hotový název hlavního města ze serveru
  const optionLabel = (option: QuizOption) => option.label ?? t(`countries.${option.isoCode}`);
  const questionKey = (q: QuizQuestion, i: number) => `${roundId}-${i}-${q.kind}`;

  return (
    <div className="quiz-page">
      <div className="page">
        <SectionTabs section="game" />
        <PageHeader title={t('quiz.title')} subtitle={t('quiz.subtitle')} />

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
                <button key={m} type="button" className="quiz-mode card" onClick={() => start(m)} disabled={starting}
                        style={{ animationDelay: `${i * 0.08}s` }}>
                  <span className="quiz-mode-icon"><Icon size={28} /></span>
                  <strong>{t(`quiz.mode_${m}`)}</strong>
                  <span>{t(`quiz.mode_${m}_text`)}</span>
                  <span className="quiz-mode-cta">{t('quiz.play')}</span>
                </button>
              ))}
            </div>
            {error && <p className="quiz-error" role="alert">{error}</p>}
            <p className="quiz-rules"><Timer size={15} /> {t('quiz.rules', { count: QUESTIONS_PER_ROUND, seconds: SECONDS_PER_QUESTION })}</p>
          </>
        )}

        {phase === 'playing' && question && (
          <section className="quiz-board card" aria-live="polite">
            <div className="quiz-topbar">
              <ol className="quiz-dots" aria-label={t('quiz.question_of', { current: index + 1, total: questions.length })}>
                {questions.map((q, i) => (
                  <li key={questionKey(q, i)} className={i < answers.length ? (answers[i].correct ? 'correct' : 'wrong') : i === index ? 'current' : ''} />
                ))}
              </ol>
              <span className="quiz-points"><Trophy size={15} /> {points.toLocaleString(lang)}</span>
              {streak >= 2 && <span className="quiz-streak" key={streak}><Flame size={15} /> {streak}×</span>}
            </div>
            <div className="quiz-timer" role="timer" aria-label={t('quiz.seconds_left', { seconds: Math.ceil(timeLeft) })}>
              <span style={{ width: `${(timeLeft / SECONDS_PER_QUESTION) * 100}%` }} className={timeLeft < 5 ? 'hurry' : ''} />
            </div>

            <div className="quiz-question" key={questionKey(question, index)}>
              <p className="quiz-kicker">{t('quiz.question_of', { current: index + 1, total: questions.length })}</p>
              {question.kind === 'flag' && (
                <>
                  <img className="quiz-flag" src={flags[index]} alt={t('quiz.flag_alt')} />
                  <h2>{t('quiz.q_flag')}</h2>
                </>
              )}
              {question.kind === 'capital' && (
                <h2>{t('quiz.q_capital', { country: t(`countries.${question.prompt}`) })}</h2>
              )}
              {question.kind === 'country_of_capital' && (
                <h2>{t('quiz.q_country_of_capital', { capital: question.prompt ?? '' })}</h2>
              )}
            </div>

            <div className="quiz-options">
              {question.options.map((option, i) => {
                const state = pending
                  ? i === pending.correctOption ? 'right' : i === pending.chosen ? 'wrong' : 'dim'
                  : '';
                return (
                  <button key={i} type="button" className={`quiz-option ${state}`} disabled={locked} onClick={() => answer(i)}>
                    <span className="quiz-option-key">{String.fromCharCode(65 + i)}</span>
                    <span>{optionLabel(option)}</span>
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
              <button type="button" className="btn btn-primary" onClick={() => start(mode)} disabled={starting}><RotateCcw size={16} /> {t('quiz.again')}</button>
              <button type="button" className="btn btn-secondary" onClick={() => setPhase('start')}>{t('quiz.change_mode')}</button>
            </div>
            {answers.some((a) => !a.correct) && (
              <div className="quiz-review">
                <h3>{t('quiz.review')}</h3>
                <ul>
                  {answers.map((a, i) => !a.correct && (
                    <li key={i}>
                      <img src={countryFlag(a.answer)} alt="" />
                      <span><strong>{t(`countries.${a.answer}`)}</strong> · {t(`capitals.${a.answer}`)}</span>
                      <Link to={`/country/${a.answer}`}>{t('quiz.learn')}</Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
};

export default QuizPage;
