import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { AppShell } from "../../components/AppShell";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { Input } from "../../components/Input";
import { pickLocalized, useI18n } from "../../i18n/I18nContext";
import { apiFetch } from "../../lib/api";

interface SubjectOption {
  id: string;
  nameOm: string;
  nameEn: string;
  nameAm: string;
}

interface StudyTask {
  id: string;
  title: string;
  taskType: string;
  scheduledFor: string;
  durationMin: number;
  isCompleted: boolean;
  subject: SubjectOption | null;
}

export function PlannerPage() {
  const { t, lang } = useI18n();

  const [tasks, setTasks] = useState<StudyTask[]>([]);
  const [subjects, setSubjects] = useState<SubjectOption[]>([]);
  const [title, setTitle] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [taskType, setTaskType] = useState<"lesson" | "quiz" | "flashcards" | "reading">("quiz");
  const [scheduledFor, setScheduledFor] = useState(() => new Date().toISOString().slice(0, 10));
  const [durationMin, setDurationMin] = useState(20);
  const [busy, setBusy] = useState(false);

  const loadPlanner = () => {
    apiFetch<{ tasks: StudyTask[] }>("/planner/tasks").then((r) => setTasks(r.tasks));
  };

  useEffect(() => {
    loadPlanner();
    apiFetch<{ subjects: SubjectOption[] }>("/curriculum/subjects").then((r) => {
      setSubjects(r.subjects);
      if (r.subjects[0]) setSubjectId(r.subjects[0].id);
    });
  }, []);

  async function onCreate(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await apiFetch("/planner/tasks", {
        method: "POST",
        body: JSON.stringify({
          title,
          ...(subjectId ? { subjectId } : {}),
          taskType,
          scheduledFor,
          durationMin,
        }),
      });
      setTitle("");
      loadPlanner();
    } finally {
      setBusy(false);
    }
  }

  async function toggleTask(task: StudyTask) {
    await apiFetch(`/planner/tasks/${task.id}`, {
      method: "PATCH",
      body: JSON.stringify({ isCompleted: !task.isCompleted }),
    });
    loadPlanner();
  }

  async function deleteTask(id: string) {
    await apiFetch(`/planner/tasks/${id}`, { method: "DELETE" });
    loadPlanner();
  }

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">{t.plannerTitle}</h1>
            <p className="text-sm text-slate-600">{t.plannerDesc}</p>
          </div>
          <Link
            to="/analytics"
            className="rounded-[10px] border border-brand px-4 py-2 text-xs font-semibold text-brand hover:bg-brand-soft"
          >
            ← {t.analyticsTitle}
          </Link>
        </div>

        {/* Add Study Task */}
        <Card>
          <h2 className="mb-4 text-base font-bold text-slate-900">{t.addTaskTitle}</h2>
          <form onSubmit={onCreate} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="sm:col-span-2">
              <Input
                id="taskTitle"
                label={t.taskTitleLabel}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
            </div>

            <label className="block space-y-1.5">
              <span className="block text-sm font-medium text-slate-700">{t.selectSubject}</span>
              <select
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
                className="min-h-[44px] w-full rounded-[10px] border border-slate-300 bg-white px-3 text-sm"
              >
                <option value="">—</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {pickLocalized(lang, s)}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1.5">
              <span className="block text-sm font-medium text-slate-700">{t.taskTypeLabel}</span>
              <select
                value={taskType}
                onChange={(e) =>
                  setTaskType(e.target.value as "lesson" | "quiz" | "flashcards" | "reading")
                }
                className="min-h-[44px] w-full rounded-[10px] border border-slate-300 bg-white px-3 text-sm"
              >
                <option value="reading">{t.navBooks}</option>
                <option value="quiz">{t.navQuizzes}</option>
                <option value="flashcards">{t.navFlashcards}</option>
                <option value="lesson">{t.studyShort}</option>
              </select>
            </label>

            <Input
              id="scheduledFor"
              type="date"
              label={t.taskDateLabel}
              value={scheduledFor}
              onChange={(e) => setScheduledFor(e.target.value)}
              required
            />

            <Input
              id="durationMin"
              type="number"
              min={5}
              max={180}
              label={t.taskDurationLabel}
              value={durationMin}
              onChange={(e) => setDurationMin(Number(e.target.value))}
              required
            />

            <div className="flex items-end sm:col-span-2">
              <Button type="submit" disabled={busy} className="w-full">
                {t.addTaskBtn}
              </Button>
            </div>
          </form>
        </Card>

        {/* Task List */}
        <section className="space-y-3">
          <h2 className="text-lg font-bold text-slate-900">{t.myTasksTitle}</h2>
          {tasks.length === 0 ? (
            <Card>
              <p className="text-sm text-slate-600">{t.noTasksYet}</p>
            </Card>
          ) : (
            <div className="grid gap-3">
              {tasks.map((task) => (
                <Card key={task.id} className="flex flex-wrap items-center justify-between gap-3">
                  <label className="flex cursor-pointer items-start gap-3">
                    <input
                      type="checkbox"
                      checked={task.isCompleted}
                      onChange={() => toggleTask(task)}
                      className="mt-1 h-5 w-5 accent-brand"
                    />
                    <div>
                      <p
                        className={`font-semibold ${
                          task.isCompleted ? "text-slate-400 line-through" : "text-slate-900"
                        }`}
                      >
                        {task.title}
                      </p>
                      <p className="text-xs text-slate-500">
                        {task.scheduledFor.slice(0, 10)} • {task.durationMin} min
                        {task.subject ? ` • ${pickLocalized(lang, task.subject)}` : ""}
                      </p>
                    </div>
                  </label>

                  <Button
                    variant="secondary"
                    onClick={() => deleteTask(task.id)}
                    className="min-h-[36px] px-3 py-1 text-xs"
                  >
                    {t.deleteDoc}
                  </Button>
                </Card>
              ))}
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}




