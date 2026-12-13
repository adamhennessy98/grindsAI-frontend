"use client";

import { useEffect, useMemo, useState } from "react";
import { LoaderCircle } from "lucide-react";
import { postLearningEvent } from "@/lib/learning/client";
import { resolveKcId } from "@/lib/learning/kc";
import { getSubjectTopics } from "@/lib/constants";
import { requestExamQuestions, type ExamQuestionDifficulty, type ExamQuestionType, type GeneratedExamQuestion } from "@/lib/exam-generator";
import { MathMarkdown } from "@/components/math-markdown";
import { QuestionTutorPanel } from "./question-tutor-panel";
import { QuestionTutorActions } from "./question-tutor-actions";
import type { FocusArea } from "./study-state";
import { subjectLabel, subjectThemeStyle } from "./subjects";
import type { TutorQuestionHandoff } from "./conversation-view";
import { StudyModal } from "./study-modal";
import { LoadingWaitNote } from "./loading-wait-note";

interface PapersViewProps {
  subjectId: string;
  level: string;
  initialTopicId?: string;
  onTopicChange: (id: string) => void;
  focusAreas: FocusArea[];
  onQuestionGenerated: (topic: { id: string; name: string }) => void;
  onReflect: (outcome: "Comfortable" | "Needed some help" | "Still stuck", topic: { id: string; name: string }) => void;
}

export function PapersView({ subjectId, level, initialTopicId, onTopicChange, focusAreas, onQuestionGenerated, onReflect }: PapersViewProps) {
  const topics = useMemo(() => getSubjectTopics(subjectId), [subjectId]);
  const [topicId, setTopicId] = useState(() => initialTopicId && topics.some((topic) => topic.id === initialTopicId) ? initialTopicId : topics[0]?.id ?? "general");
  const [questionType, setQuestionType] = useState<ExamQuestionType>("mixed");
  const [difficulty, setDifficulty] = useState<ExamQuestionDifficulty>("exam");
  const [includeHints, setIncludeHints] = useState(true);
  const [generated, setGenerated] = useState<GeneratedExamQuestion | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [reflection, setReflection] = useState<"Comfortable" | "Needed some help" | "Still stuck" | null>(null);
  const activeTopic = topics.find((topic) => topic.id === topicId) ?? topics[0];

  const generate = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!activeTopic) return;
    setLoading(true);
    setError("");
    setReflection(null);
    try {
      const result = await requestExamQuestions({ subjectId, level, topicId: activeTopic.id, questionType, difficulty, count: 1, includeHints, includeWorkedSolution: true, includeMarkingScheme: false });
      const question = result.questions[0];
      if (!question) throw new Error("No question was returned.");
      setGenerated(question);
      onQuestionGenerated(activeTopic);
    } catch (err) { setError(err instanceof Error ? err.message : "Could not generate a question."); } finally { setLoading(false); }
  };

  const chooseReflection = (outcome: "Comfortable" | "Needed some help" | "Still stuck") => { if (!activeTopic) return; setReflection(outcome); onReflect(outcome, activeTopic); };

  return <div style={subjectThemeStyle(subjectId)} className="mx-auto max-w-[1060px] px-4 pb-12 pt-6 sm:px-6 lg:pt-9"><div className="mb-6"><div className="subject-context-label mb-1 text-[12px] font-semibold uppercase tracking-[.08em]">{subjectLabel(subjectId)} / {level === "OL" ? "Ordinary Level" : "Higher Level"}</div><h1 className="font-heading m-0 text-[30px] font-semibold tracking-[-.02em] text-gray-900 dark:text-white">Exam Questions</h1><p className="m-0 mt-1 max-w-[680px] text-sm leading-relaxed text-gray-500">Generate one exam-style question, attempt it yourself, then choose the support you need.</p></div>
    <div className={`grid grid-cols-1 items-start gap-4 ${generated ? "xl:grid-cols-[300px_minmax(0,1fr)]" : "xl:grid-cols-[360px_minmax(0,1fr)]"}`}><GeneratorControls topics={topics} activeTopicId={activeTopic?.id ?? ""} questionType={questionType} difficulty={difficulty} includeHints={includeHints} focusAreas={focusAreas} loading={loading} onTopic={(value) => { setTopicId(value); onTopicChange(value); setGenerated(null); setReflection(null); }} onQuestionType={setQuestionType} onDifficulty={setDifficulty} onHints={setIncludeHints} onGenerate={generate} />
      <section aria-busy={loading} className="rounded-2xl border border-lime-100 bg-white px-5 py-5 shadow-[0_14px_38px_-34px_rgba(101,163,13,.55)] dark:bg-slate-900">{error && <div className="w-full rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-[13px] leading-relaxed text-red-800">{error}<button type="button" onClick={() => document.getElementById("generate-exam-question")?.click()} className="ml-3 min-h-11 rounded-lg border border-red-300 px-3 font-semibold">Retry</button></div>}{!error && loading && <QuestionGenerationState />}{!error && !loading && !generated && <div><div className="text-[12px] font-semibold uppercase tracking-[.08em] text-lime-700">Ready when you are</div><h2 className="font-heading m-0 mt-2 text-[21px] font-semibold text-gray-900 dark:text-white">One focused question, tailored to this topic and level.</h2><p className="m-0 mt-2 max-w-[560px] text-[14px] leading-relaxed text-gray-500 dark:text-slate-300">Try it first, then choose help only when you need it. Your exact question can move into Tutor with its context intact.</p></div>}{!loading && generated && <GeneratedQuestion subjectId={subjectId} question={generated} topic={activeTopic!} level={level} reflection={reflection} onReflect={chooseReflection} />}</section>
    </div>{activeTopic && <PastPaperArchive key={activeTopic.id} subjectId={subjectId} level={level} topic={activeTopic} />}</div>;
}

function QuestionGenerationState() {
  return <div role="status" aria-live="polite" className="flex min-h-[190px] flex-col justify-center"><div className="flex items-center gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-lime-50 text-lime-700 dark:bg-lime-400/10 dark:text-lime-300"><LoaderCircle aria-hidden="true" className="h-5 w-5 animate-spin" /></span><div><div className="text-[12px] font-semibold uppercase tracking-[.08em] text-lime-700 dark:text-lime-300">Generating your question</div><h2 className="font-heading m-0 mt-1 text-[21px] font-semibold text-gray-900 dark:text-white">Putting together an exam-style question</h2></div></div><p className="m-0 mt-4 max-w-[560px] text-[14px] leading-relaxed text-gray-500 dark:text-slate-300">This can take a few moments. Your topic, level and question settings are being applied.</p><LoadingWaitNote /><div aria-hidden="true" className="mt-6 h-1.5 overflow-hidden rounded-full bg-lime-100 dark:bg-lime-950"><div className="h-full w-2/5 animate-loading-sweep rounded-full bg-lime-500" /></div></div>;
}

type PastPaperArchiveQuestion = { id: string; year: number; questionNumber: number; topic: string; topicId: string; hasVisual: boolean };
type PastPaperArchiveYear = { year: number; questions: PastPaperArchiveQuestion[] };
type PastPaperArchiveDetail = PastPaperArchiveQuestion & { questionText: string; markingSchemeText: string; tutorQuestionText: string; tutorMarkingSchemeText: string };

function ArchiveContent({ scans, extractedText }: { scans: string; extractedText: string }) {
  const [scanFailed, setScanFailed] = useState(false);
  const hasScans = scans.includes("/api/past-paper-archive?");

  return <div onErrorCapture={(event) => {
    if (event.target instanceof HTMLImageElement) setScanFailed(true);
  }}>
    {scanFailed ? <div role="status" className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-[13px] leading-relaxed text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">The scanned page is unavailable. Showing extracted text instead; diagrams and notation may be incomplete.</div> : null}
    <MathMarkdown linkImages className="mt-3 text-[15px] leading-relaxed text-gray-800 dark:text-slate-100">{scanFailed ? extractedText || "No extracted text is available for this page." : scans}</MathMarkdown>
    {hasScans && !scanFailed && extractedText && <details className="mt-3 text-[13px] text-gray-600 dark:text-slate-300"><summary className="cursor-pointer font-medium">Read extracted text</summary><MathMarkdown className="mt-2 text-[14px] leading-relaxed">{extractedText}</MathMarkdown></details>}
  </div>;
}

function PastPaperArchive({ subjectId, level, topic }: { subjectId: string; level: string; topic: { id: string; name: string } }) {
  const subject = subjectLabel(subjectId);
  const [years, setYears] = useState<PastPaperArchiveYear[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedQuestionId, setSelectedQuestionId] = useState<string | null>(null);
  const [showOlderYears, setShowOlderYears] = useState(false);
  const isGeneral = topic.id === "general";
  const visibleYears = showOlderYears ? years : years.slice(0, 5);

  useEffect(() => {
    const controller = new AbortController();
    const loadArchive = async () => {
      setLoading(true);
      setError("");
      setSelectedQuestionId(null);
      try {
        const response = await fetch(`/api/past-paper-archive?subjectId=${encodeURIComponent(subjectId)}&level=${encodeURIComponent(level)}&topicId=${encodeURIComponent(topic.id)}`, { signal: controller.signal });
        const payload = await response.json() as { years?: PastPaperArchiveYear[]; error?: string };
        if (!response.ok) throw new Error(payload.error ?? "Could not load the past-paper archive.");
        setYears(payload.years ?? []);
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setError(err instanceof Error ? err.message : "Could not load the past-paper archive.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };
    void loadArchive();
    return () => controller.abort();
  }, [level, subjectId, topic.id]);

  return <section className="mt-5 rounded-2xl border border-lime-100 bg-white px-5 py-5 shadow-[0_14px_38px_-34px_rgba(101,163,13,.45)] dark:border-lime-950/80 dark:bg-slate-900"><div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between"><div><div className="text-[12px] font-semibold uppercase tracking-[.08em] text-lime-700 dark:text-lime-300">{subject} past-paper archive</div><h2 className="font-heading m-0 mt-1 text-lg font-semibold text-gray-900 dark:text-white">Archived exam questions</h2><p className="m-0 mt-1 max-w-[660px] text-[13px] leading-relaxed text-gray-500 dark:text-slate-300">{isGeneral ? `Browse all available ${subject} questions by year.` : `Showing questions tagged to ${topic.name}.`}</p></div><span className="w-fit rounded-full border border-lime-200 bg-lime-50 px-2.5 py-1 text-[11.5px] font-semibold text-lime-700 dark:border-lime-800 dark:bg-lime-400/10 dark:text-lime-200">{isGeneral ? "All topics" : topic.name}</span></div>{loading && <div className="mt-4 space-y-2">{[1, 2, 3].map((item) => <div key={item} className="h-14 animate-pulse rounded-xl bg-lime-50 dark:bg-lime-400/10" />)}</div>}{error && <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-[13px] text-red-800 dark:border-red-950 dark:bg-red-950/25 dark:text-red-200">{error}</div>}{!loading && !error && years.length === 0 && <div className="mt-4 rounded-xl border border-dashed border-lime-200 bg-lime-50/50 px-4 py-4 text-[13px] leading-relaxed text-gray-600 dark:border-lime-900 dark:bg-lime-400/5 dark:text-slate-300">No archived questions are tagged to this topic yet. Choose the general topic to browse the complete archive.</div>}{!loading && !error && years.length > 0 && <><div className="mt-4 space-y-2">{visibleYears.map((year) => <details key={year.year} className="group rounded-xl border border-lime-100 bg-lime-50/35 open:bg-lime-50/65 dark:border-lime-950 dark:bg-lime-400/[.04] dark:open:bg-lime-400/[.07]"><summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-left marker:content-none"><span className="font-heading text-[16px] font-semibold text-gray-900 dark:text-white">{year.year}</span><span className="flex items-center gap-3 text-[12.5px] font-medium text-lime-700 dark:text-lime-200"><span>{year.questions.length} {year.questions.length === 1 ? "question" : "questions"}</span><span className="text-base transition-transform group-open:rotate-45">+</span></span></summary><div className="border-t border-lime-100 px-3 py-2 dark:border-lime-950">{year.questions.map((question) => <button key={question.id} type="button" onClick={() => setSelectedQuestionId(question.id)} className="flex w-full items-center justify-between gap-3 rounded-lg px-2 py-2.5 text-left transition-colors hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime-500 dark:hover:bg-slate-950"><span><span className="block text-[13px] font-semibold text-gray-800 dark:text-slate-100">Question {question.questionNumber}</span>{isGeneral && <span className="mt-0.5 block text-[11.5px] text-gray-500 dark:text-slate-400">{question.topic}</span>}</span><span className="shrink-0 text-[11.5px] font-semibold text-lime-700 dark:text-lime-200">View Question -&gt;</span></button>)}</div></details>)}</div>{years.length > visibleYears.length && <button type="button" onClick={() => setShowOlderYears(true)} className="mt-3 rounded-lg border border-lime-200 bg-lime-50 px-3 py-2 text-[12.5px] font-semibold text-lime-700 hover:border-lime-500 dark:border-lime-800 dark:bg-lime-400/10 dark:text-lime-200">Show {years.length - visibleYears.length} older years</button>}</>}{selectedQuestionId && <PastPaperArchiveQuestionDialog key={selectedQuestionId} subjectId={subjectId} questionId={selectedQuestionId} level={level} onClose={() => setSelectedQuestionId(null)} />}</section>;
}

function PastPaperArchiveQuestionDialog({ subjectId, questionId, level, onClose }: { subjectId: string; questionId: string; level: string; onClose: () => void }) {
  const subject = subjectLabel(subjectId);
  const [question, setQuestion] = useState<PastPaperArchiveDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [markingOpen, setMarkingOpen] = useState(false);
  const [tutorHandoff, setTutorHandoff] = useState<TutorQuestionHandoff | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const loadQuestion = async () => {
      try {
        const response = await fetch(`/api/past-paper-archive?subjectId=${encodeURIComponent(subjectId)}&questionId=${encodeURIComponent(questionId)}`, { signal: controller.signal });
        const payload = await response.json() as { question?: PastPaperArchiveDetail; error?: string };
        if (!response.ok) throw new Error(payload.error ?? "Could not load this exam question.");
        setQuestion(payload.question ?? null);
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setError(err instanceof Error ? err.message : "Could not load this exam question.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };
    void loadQuestion();
    return () => controller.abort();
  }, [questionId, subjectId]);

  return <StudyModal label="Past exam question" onClose={onClose} className="inset-0 m-auto max-h-[92dvh] w-[calc(100%-24px)] max-w-[840px] rounded-2xl bg-white dark:bg-slate-900"><article className="max-h-[88vh] w-full max-w-[840px] overflow-y-auto rounded-2xl border border-lime-100 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900" onMouseDown={(event) => event.stopPropagation()}><div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-lime-100 bg-white/95 px-5 py-4 backdrop-blur dark:border-slate-700 dark:bg-slate-900/95"><div><div className="text-[11.5px] font-semibold uppercase tracking-[.08em] text-lime-700 dark:text-lime-300">{question ? `${question.year} / ${question.topic}` : "Past exam question"}</div><h3 className="font-heading m-0 mt-1 text-xl font-semibold text-gray-900 dark:text-white">{question ? `Question ${question.questionNumber}` : "Loading question"}</h3></div><button type="button" onClick={onClose} className="rounded-lg border border-gray-200 px-3 py-2 text-[12.5px] font-semibold text-gray-700 hover:border-gray-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime-500 dark:border-slate-700 dark:text-slate-200">Close</button></div><div className="px-5 py-5">{loading && <div className="h-40 animate-pulse rounded-xl bg-lime-50 dark:bg-lime-400/10" />}{error && <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-[13px] text-red-800 dark:border-red-950 dark:bg-red-950/25 dark:text-red-200">{error}</div>}{question && <><ArchiveContent scans={question.questionText} extractedText={question.tutorQuestionText} />{question.markingSchemeText && <div className="mt-6 border-t border-lime-100 pt-5 dark:border-lime-950"><button type="button" onClick={() => setMarkingOpen((current) => !current)} className="rounded-xl border border-lime-200 bg-lime-50 px-3.5 py-2.5 text-[13px] font-semibold text-lime-700 hover:border-lime-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-offset-2 focus-visible:outline-lime-500 dark:border-lime-800 dark:bg-lime-400/10 dark:text-lime-200">{markingOpen ? "Hide marking scheme" : "Show marking scheme"}</button>{markingOpen && <div className="mt-4 rounded-xl border border-lime-100 bg-lime-50/50 px-4 py-4 dark:border-lime-950 dark:bg-lime-400/[.04]"><div className="mb-3 text-[11.5px] font-semibold uppercase tracking-[.08em] text-lime-700 dark:text-lime-300">Marking scheme</div><ArchiveContent scans={question.markingSchemeText} extractedText={question.tutorMarkingSchemeText} /></div>}</div>}<QuestionTutorActions sourceLabel="Past exam question" title={`${question.year} ${subject} question ${question.questionNumber}`} topic={{ id: question.topicId, name: question.topic }} level={level} question={question.tutorQuestionText} supportingMaterialLabel="marking scheme" supportingMaterial={question.tutorMarkingSchemeText} onOpen={setTutorHandoff} />{tutorHandoff && <QuestionTutorPanel key={tutorHandoff.id} subjectId={subjectId} level={level} handoff={tutorHandoff} onClose={() => setTutorHandoff(null)} />}</>}</div></article></StudyModal>;
}

function GeneratorControls({ topics, activeTopicId, questionType, difficulty, includeHints, focusAreas, loading, onTopic, onQuestionType, onDifficulty, onHints, onGenerate }: { topics: ReturnType<typeof getSubjectTopics>; activeTopicId: string; questionType: ExamQuestionType; difficulty: ExamQuestionDifficulty; includeHints: boolean; focusAreas: FocusArea[]; loading: boolean; onTopic: (value: string) => void; onQuestionType: (value: ExamQuestionType) => void; onDifficulty: (value: ExamQuestionDifficulty) => void; onHints: (value: boolean) => void; onGenerate: (event: React.FormEvent) => void; }) {
  return <form onSubmit={onGenerate} className="rounded-2xl border border-lime-100 bg-white px-5 py-5 shadow-[0_14px_38px_-34px_rgba(101,163,13,.55)] dark:bg-slate-900"><h2 className="font-heading m-0 text-lg font-semibold text-gray-900 dark:text-white">Question settings</h2>{focusAreas[0] && <p className="mb-4 mt-2 rounded-xl bg-lime-50 px-3 py-2 text-[12.5px] leading-relaxed text-lime-800 dark:bg-lime-400/10 dark:text-lime-200">Current focus: {focusAreas[0].label}</p>}<div className="mt-4 space-y-4"><Field label="Topic"><select disabled={loading} value={activeTopicId} onChange={(event) => onTopic(event.target.value)} className={inputClass}>{topics.map((topic) => <option key={topic.id} value={topic.id}>{topic.name}</option>)}</select></Field><Field label="Question type"><Segmented value={questionType} options={[["mixed", "Mixed"], ["short", "Short"], ["long", "Long"]]} onChange={(value) => onQuestionType(value as ExamQuestionType)} /></Field><Field label="Difficulty"><Segmented value={difficulty} options={[["exam", "Exam standard"], ["easy", "Confidence build"]]} onChange={(value) => onDifficulty(value as ExamQuestionDifficulty)} /></Field><button type="button" disabled={loading} onClick={() => onHints(!includeHints)} className="flex w-full items-center justify-between rounded-xl border border-lime-100 bg-lime-50/60 px-3.5 py-3 text-left disabled:cursor-wait disabled:opacity-60 dark:bg-lime-400/10"><span className="text-[13px] font-medium text-gray-700 dark:text-slate-200">Include hints</span><span className={`h-5 w-9 rounded-full p-0.5 ${includeHints ? "bg-lime-500" : "bg-gray-200"}`}><span className={`block h-4 w-4 rounded-full bg-white transition-transform ${includeHints ? "translate-x-4" : "translate-x-0"}`} /></span></button><button id="generate-exam-question" type="submit" disabled={loading} className="flex w-full items-center justify-center gap-2 rounded-xl bg-lime-500 px-4 py-2.5 text-sm font-semibold text-white hover:bg-lime-600 disabled:cursor-wait disabled:bg-lime-400 dark:disabled:bg-lime-700">{loading && <LoaderCircle aria-hidden="true" className="h-4 w-4 animate-spin" />}{loading ? "Generating question..." : "Generate question"}</button></div></form>;
}

function GeneratedQuestion({ subjectId, question, topic, level, reflection, onReflect }: { subjectId: string; question: GeneratedExamQuestion; topic: { id: string; name: string }; level: string; reflection: string | null; onReflect: (outcome: "Comfortable" | "Needed some help" | "Still stuck") => void; }) {
  const [hintOpen, setHintOpen] = useState(false);
  const [hintUsed, setHintUsed] = useState(false);
  const [solutionOpen, setSolutionOpen] = useState(false);
  const [tutorHandoff, setTutorHandoff] = useState<TutorQuestionHandoff | null>(null);

  const reflect = (option: "Comfortable" | "Needed some help" | "Still stuck") => {
    onReflect(option);
    const kcId = resolveKcId(subjectId, level, topic.id);
    if (!kcId) return;
    const outcome = option === "Comfortable" ? "correct" : option === "Needed some help" ? "partial" : "incorrect";
    const hintDepth = hintUsed || solutionOpen ? Math.max(1, hintUsed ? 1 : 0) + (solutionOpen ? 1 : 0) : 0;
    void postLearningEvent({
      kcId,
      subjectId,
      outcome,
      marksPossible: typeof question.marks === "number" ? question.marks : null,
      hintDepth,
      scaffolded: hintDepth > 0,
      transferCheck: option === "Comfortable" && hintDepth === 0,
      source: "exam_gen",
    });
  };

  return <div><div className="flex flex-wrap items-start justify-between gap-3"><div><div className="text-[12px] font-semibold uppercase tracking-[.08em] text-lime-700">{question.topic} / {question.marks} marks</div><h2 className="font-heading m-0 mt-1 text-[22px] font-semibold text-gray-900 dark:text-white">{question.title}</h2></div><span className="rounded-full bg-lime-50 px-2.5 py-1 text-[12px] font-semibold text-lime-700 dark:bg-lime-400/10 dark:text-lime-200">{question.level}</span></div><MathMarkdown className="mt-5 text-[15px] leading-relaxed text-gray-800 dark:text-slate-100">{question.question}</MathMarkdown><div className="mt-5 flex flex-wrap gap-2">{question.hint && <button type="button" onClick={() => { setHintOpen((current) => !current); setHintUsed(true); }} className="rounded-xl border border-lime-200 bg-lime-50 px-3 py-2 text-[12.5px] font-semibold text-lime-700 hover:border-lime-500 dark:bg-lime-400/10 dark:text-lime-200">{hintOpen ? "Hide hint" : "Give me a hint"}</button>}{question.workedSolution && <button type="button" onClick={() => setSolutionOpen((current) => !current)} className="rounded-xl border border-gray-200 bg-white px-3 py-2 text-[12.5px] font-semibold text-gray-700 hover:border-gray-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100">{solutionOpen ? "Hide solution" : "Reveal solution"}</button>}</div>{hintOpen && question.hint && <SupportPanel label="Hint"><MathMarkdown>{question.hint}</MathMarkdown></SupportPanel>}{solutionOpen && question.workedSolution && <SupportPanel label="Worked solution"><MathMarkdown>{question.workedSolution}</MathMarkdown></SupportPanel>}<QuestionTutorActions sourceLabel="Generated exam question" title={question.title} topic={topic} level={level} question={question.question} supportingMaterialLabel="worked solution" supportingMaterial={question.workedSolution ?? question.markingScheme ?? ""} onOpen={setTutorHandoff} />{tutorHandoff && <QuestionTutorPanel key={tutorHandoff.id} subjectId={subjectId} level={level} handoff={tutorHandoff} onClose={() => setTutorHandoff(null)} />}<div className="mt-6 border-t border-lime-100 pt-5 dark:border-lime-900"><div className="font-heading text-[16px] font-semibold text-gray-900 dark:text-white">How did that go?</div><p className="m-0 mt-1 text-[13px] text-gray-500">Your choice helps shape the next useful step.</p><div className="mt-3 flex flex-wrap gap-2">{(["Comfortable", "Needed some help", "Still stuck"] as const).map((option) => <button key={option} type="button" onClick={() => reflect(option)} className={`rounded-xl border px-3 py-2 text-[12.5px] font-semibold ${reflection === option ? "border-lime-500 bg-lime-500 text-white" : "border-lime-100 bg-lime-50 text-lime-700 dark:bg-lime-400/10 dark:text-lime-200"}`}>{option}</button>)}</div>{reflection && <p className="mb-0 mt-3 text-[13px] text-gray-500">{reflection === "Comfortable" ? "Nice. Try another question or move to your next topic." : reflection === "Needed some help" ? "Use Tutor to talk through the first step before trying another question." : `Try ${topic.name} with your Tutor, then add it to your focus areas if it still feels difficult.`}</p>}</div></div>;
}

const inputClass = "w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm text-gray-800 outline-none focus:border-lime-500 focus:ring-4 focus:ring-lime-500/10 dark:border-slate-700 dark:bg-slate-950 dark:text-white";
function Field({ label, children }: { label: string; children: React.ReactNode }) { return <label className="block"><span className="mb-1.5 block text-[12.5px] font-medium text-gray-700 dark:text-slate-200">{label}</span>{children}</label>; }
function Segmented({ value, options, onChange }: { value: string; options: [string, string][]; onChange: (value: string) => void }) { return <div className="grid gap-1 rounded-xl border border-lime-100 bg-lime-50/60 p-1 dark:bg-lime-400/10" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>{options.map(([key, label]) => <button key={key} type="button" onClick={() => onChange(key)} className={`rounded-lg px-2 py-2 text-[12px] font-medium ${value === key ? "bg-white text-lime-700 shadow-sm dark:bg-slate-900 dark:text-lime-200" : "text-gray-500 dark:text-slate-300"}`}>{label}</button>)}</div>; }
function SupportPanel({ label, children }: { label: string; children: React.ReactNode }) { return <div className="mt-4 rounded-xl border border-lime-100 bg-lime-50/60 px-4 py-3 text-[13px] leading-relaxed text-gray-700 dark:bg-lime-400/10 dark:text-slate-200"><div className="mb-1 text-[11px] font-semibold uppercase tracking-[.07em] text-lime-700 dark:text-lime-300">{label}</div>{children}</div>; }
