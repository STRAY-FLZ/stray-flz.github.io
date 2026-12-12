import { dayKey } from "./model.mjs";
import { retrievability } from "./scheduler.mjs";
import { assessmentResult } from "./assessment.mjs";
export function calculateAnalytics(
  units,
  events,
  assessments,
  prefs,
  now = Date.now(),
) {
  const today = dayKey(now, prefs.timezone),
    studied = new Set(
      units.filter((u) => u.card.reps > 0).map((u) => u.wordId),
    );
  const byWord = new Map();
  for (const u of units) {
    if (!byWord.has(u.wordId)) byWord.set(u.wordId, []);
    byWord.get(u.wordId).push(u);
  }
  const mastered = [...byWord.values()].filter((us) =>
    us.every(
      (u) =>
        u.state === 2 &&
        u.card.stability >= 30 &&
        u.card.reps >= 3 &&
        retrievability(u, now, prefs.retention) >= prefs.retention,
    ),
  ).length;
  const eventDays = new Map();
  let reviewEvents = 0;
  for (const e of events) {
    const key = dayKey(e.timestamp, prefs.timezone);
    if (!eventDays.has(key)) eventDays.set(key, []);
    eventDays.get(key).push(e);
    if (e.previousState > 0) reviewEvents++;
  }
  const todays = eventDays.get(today) || [];
  const offset = (key, n) => {
    const d = new Date(key + "T12:00:00Z");
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  };
  let streak = 0,
    key = eventDays.has(today) ? today : offset(today, -1);
  while (eventDays.has(key)) {
    streak++;
    key = offset(key, -1);
  }
  const trends = Array.from({ length: 30 }, (_, i) => {
    const date = offset(today, i - 29);
    const ev = eventDays.get(date) || [];
    return {
      date,
      newWords: new Set(ev.filter((e) => e.isNewWord).map((e) => e.wordId))
        .size,
      reviews: ev.filter((e) => e.previousState > 0).length,
    };
  });
  const completed = assessments.filter((a) => a.status === "completed");
  const answerDays = new Map();
  const errors = new Map();
  const directions = {
    en: { total: 0, correct: 0 },
    zh: { total: 0, correct: 0 },
  };
  let questions = 0,
    correct = 0;
  for (const assessment of assessments) {
    for (const answer of assessment.answers) {
      const key = dayKey(answer.timestamp, prefs.timezone);
      if (!answerDays.has(key)) answerDays.set(key, { total: 0, errors: 0 });
      const day = answerDays.get(key);
      const direction = directions[answer.direction];
      questions++;
      day.total++;
      if (direction) direction.total++;
      if (answer.correct) {
        correct++;
        if (direction) direction.correct++;
      } else {
        day.errors++;
        errors.set(answer.unitId, (errors.get(answer.unitId) || 0) + 1);
      }
    }
  }
  const accuracy = ({ correct, total }) => (total ? correct / total : null);
  const dueUnits = units.filter((u) => u.state > 0 && u.due <= now);
  return {
    todayNew: trends.at(-1).newWords,
    todayReviews: trends.at(-1).reviews,
    todayReviewedWords: new Set(
      todays.filter((e) => e.previousState > 0).map((e) => e.wordId),
    ).size,
    studied: studied.size,
    totalEvents: events.length,
    reviewEvents,
    wordCount: byWord.size,
    unitCount: units.length,
    mastered,
    dueWords: new Set(dueUnits.map((u) => u.wordId)).size,
    dueUnits: dueUnits.length,
    states: [0, 1, 2, 3].map((s) => units.filter((u) => u.state === s).length),
    streak,
    trends,
    assessments: completed.length,
    questions,
    accuracy: questions ? correct / questions : null,
    en: accuracy(directions.en),
    zh: accuracy(directions.zh),
    scores: completed.map((a) => ({
      id: a.id,
      date: a.completedAt,
      ...assessmentResult(a),
    })),
    frequentErrors: [...errors].sort((a, b) => b[1] - a[1]).slice(0, 20),
    errorTrend: Array.from({ length: 30 }, (_, i) => {
      const date = offset(today, i - 29);
      return { date, ...(answerDays.get(date) || { total: 0, errors: 0 }) };
    }),
  };
}
