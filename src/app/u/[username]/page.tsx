import { requireStudent } from "@/lib/auth";
import { getLang, getT } from "@/lib/i18n-server";
import { formatDate, growthLabel } from "@/lib/labels";
import { ACHIEVEMENTS } from "@/lib/achievements";
import { ProgressChart } from "@/components/progress-chart";
import { JLPT_LEVELS } from "@/lib/types";

export const dynamic = "force-dynamic";

interface PublicProfile {
  username: string;
  joined_at: string;
  growth: {
    level: number;
    name: string;
    next_level: number | null;
    next_name: string | null;
    max_level: number;
  };
  growth_percent: number;
  total_quizzes: number;
  total_questions: number;
  average_percent: number | null;
  highest_percent: number | null;
  perfect_count: number;
  levels_tried: number;
  distribution: { score: number; out_of: number; count: number }[];
  progress: { date: string; percent: number; scope: string }[];
  sections: {
    jlpt: Record<string, { quizzes: number; average_percent: number }>;
    driving: { quizzes: number };
    daily_life: { quizzes: number };
  };
}

import Link from "next/link";
import { Flag } from "@/components/flag";
import { LevelRing } from "@/components/profile/level-ring";
import {
  StudyCalendar,
  type Activity,
} from "@/components/profile/study-calendar";
import { countryName, isCountryCode } from "@/lib/countries";

export default async function ProfilePage({
  params,
}: {
  params: { username: string };
}) {
  const { supabase, profile: me } = await requireStudent();
  const t = getT();
  const lang = getLang();
  const username = decodeURIComponent(params.username);
  const [{ data }, { data: country }, { data: activityData }] =
    await Promise.all([
      supabase.rpc("get_public_profile", { p_username: username }),
      supabase.rpc("get_user_country", { p_username: username }),
      supabase.rpc("get_profile_activity", { p_username: username }),
    ]);
  const activity = (activityData ?? null) as Activity | null;

  if (!data) {
    return (
      <section className="mx-auto max-w-3xl px-5 py-16">
        <p className="text-ink/60">{t("profile.notFound")}</p>
      </section>
    );
  }
  const p = data as PublicProfile;
  const hasCountry = typeof country === "string" && isCountryCode(country);
  const isMe = me.username === p.username;
  // Days since joining, counted in Japan calendar days (day 1 = the day they joined).
  const jstDay = (ms: number) => Math.floor((ms + 9 * 3600000) / 86400000);
  const studyingDays =
    jstDay(Date.now()) - jstDay(new Date(p.joined_at).getTime()) + 1;
  const maxCount = Math.max(1, ...p.distribution.map((d) => d.count));
  const earned = ACHIEVEMENTS.filter((a) => a.earned(p));

  const stat = (label: string, value: string | number) => (
    <div className="rounded-2xl bg-white shadow-sm ring-1 ring-sand p-4">
      <p className="text-xs text-ink/50">{label}</p>
      <p className="mt-1 font-heading text-2xl text-ink">{value}</p>
    </div>
  );

  return (
    <section className="mx-auto max-w-4xl px-4 py-5 sm:px-5 sm:py-10">
      {/* Hero card: flag, username, level ring, streak */}
      <div
        className="motion-safe:animate-rise rounded-3xl bg-gradient-to-br from-indigo via-[#4F7BF0] to-sky p-5 text-white shadow-lg sm:p-7"
        data-testid="profile-hero"
      >
        <div className="flex items-start gap-4">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-3">
              {hasCountry && (
                <Flag
                  code={country as string}
                  title={countryName(country as string, lang)}
                  className="h-7 w-[2.375rem] rounded-md ring-2 ring-white/70"
                />
              )}
              <h1 className="min-w-0 break-all font-heading text-3xl sm:text-4xl">
                {p.username}
              </h1>
            </div>
            <p className="mt-2 text-sm text-white/90">
              {hasCountry && (
                <span>{countryName(country as string, lang)} · </span>
              )}
              {studyingDays <= 1
                ? t("profile.studyingDay1")
                : t("profile.studyingFor", { n: studyingDays })}
            </p>
            <p className="mt-0.5 text-xs text-white/70">
              {t("profile.joined", { date: formatDate(p.joined_at, lang) })}
            </p>
          </div>
          <div className="flex flex-col items-center">
            <LevelRing
              level={p.growth.level}
              percent={p.growth.next_level ? p.growth_percent : 100}
              word={t("rules.level")}
            />
            <p className="mt-1 max-w-[7rem] text-center text-[11px] leading-tight text-white/85">
              {p.growth.next_level
                ? t("profile.toNext", {
                    pct: Math.round(p.growth_percent),
                    level: p.growth.next_level,
                  })
                : t("profile.maxLevel")}
            </p>
          </div>
        </div>
        {p.growth.name !== `Level ${p.growth.level}` && (
          <p className="mt-2 text-sm font-semibold">
            ⭐ {growthLabel(p.growth.level, p.growth.name, t("rules.level"))}
          </p>
        )}

        {activity && (
          <>
            <div className="mt-4 grid grid-cols-3 gap-2 text-center">
              {[
                {
                  icon: "🔥",
                  value: activity.current_streak,
                  label: t("profile.streak"),
                  id: "streak",
                },
                {
                  icon: "🏆",
                  value: activity.best_streak,
                  label: t("profile.best"),
                  id: "best",
                },
                {
                  icon: "📅",
                  value: activity.study_days,
                  label: t("profile.studyDays"),
                  id: "days",
                },
              ].map((c) => (
                <div
                  key={c.id}
                  className="rounded-2xl bg-white/15 px-2 py-2.5 backdrop-blur-sm"
                  data-testid={`stat-${c.id}`}
                >
                  <p className="text-xl leading-none">
                    <span
                      className={
                        c.id === "streak" && c.value > 0
                          ? "inline-block motion-safe:animate-pop"
                          : ""
                      }
                      aria-hidden="true"
                    >
                      {c.icon}
                    </span>{" "}
                    <span className="font-heading text-2xl tabular-nums">
                      {c.value}
                    </span>
                  </p>
                  <p className="mt-1 text-[11px] leading-tight text-white/85">
                    {c.label}
                  </p>
                </div>
              ))}
            </div>
            {isMe && (
              <Link
                href="/jlpt"
                className={`mt-3 block rounded-xl px-3 py-2 text-sm font-medium transition active:scale-[0.98] ${
                  activity.studied_today
                    ? "bg-white/15 text-white"
                    : "bg-sun text-ink shadow-sm"
                }`}
                data-testid="streak-nudge"
              >
                {activity.studied_today
                  ? t("profile.studiedToday")
                  : activity.current_streak > 0
                    ? `🔥 ${t("profile.keepStreak", { n: activity.current_streak })} →`
                    : `🚀 ${t("profile.startStreak")} →`}
              </Link>
            )}
          </>
        )}
      </div>

      {/* Calendar next to the numbers on larger screens */}
      <div className="mt-4 grid gap-4 md:grid-cols-[minmax(0,26rem)_1fr] md:items-start">
        {activity && (
          <StudyCalendar
            activity={activity}
            lang={lang}
            labels={{
              title: t("profile.calendar"),
              sub: t("profile.calendarSub"),
              less: t("profile.less"),
              more: t("profile.more"),
              dayCount: t("profile.dayCount"),
              dayNone: t("profile.dayNone"),
            }}
          />
        )}
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 md:grid-cols-2">
          {stat(t("profile.totalQuizzes"), p.total_quizzes)}
          {stat(t("profile.totalQuestions"), p.total_questions)}
          {stat(
            t("profile.average"),
            p.average_percent != null ? `${p.average_percent}%` : "—",
          )}
          {stat(
            t("profile.highest"),
            p.highest_percent != null ? `${p.highest_percent}%` : "—",
          )}
        </div>
      </div>

      <div className="mt-10 grid gap-10 md:grid-cols-2">
        <div>
          <h2 className="font-heading text-lg text-ink">
            {t("profile.distribution")}
          </h2>
          {p.distribution.length === 0 ? (
            <p className="mt-3 text-sm text-ink/60">{t("profile.noData")}</p>
          ) : (
            <ul className="mt-4 space-y-2">
              {p.distribution.map((d) => (
                <li
                  key={`${d.score}/${d.out_of}`}
                  className="flex items-center gap-3 text-sm"
                >
                  <span className="w-14 shrink-0 tabular-nums text-ink">
                    {d.score}/{d.out_of}
                  </span>
                  <span className="h-3 flex-1 rounded-lg bg-sand/30">
                    <span
                      className="block h-3 rounded-xl bg-indigo shadow-sm transition active:scale-[0.97]/70"
                      style={{ width: `${(d.count / maxCount) * 100}%` }}
                    />
                  </span>
                  <span className="w-16 shrink-0 text-right text-ink/60">
                    {t("profile.times", { n: d.count })}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <h2 className="font-heading text-lg text-ink">
            {t("profile.progress")}
          </h2>
          {p.progress.length === 0 ? (
            <p className="mt-3 text-sm text-ink/60">{t("profile.noData")}</p>
          ) : (
            <div className="mt-4">
              <ProgressChart
                points={p.progress}
                label={t("profile.progress")}
              />
            </div>
          )}
        </div>
      </div>

      <h2 className="mt-10 font-heading text-lg text-ink">
        {t("profile.sections")}
      </h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl bg-white shadow-sm ring-1 ring-sand p-4 sm:col-span-3">
          <p className="font-heading text-ink">{t("section.jlpt")}</p>
          <ul className="mt-3 grid grid-cols-3 gap-3 text-sm sm:grid-cols-6">
            {[...JLPT_LEVELS, "ALL"].map((lv) => {
              const s = p.sections.jlpt[lv];
              return (
                <li key={lv} className="rounded-lg bg-sand/20 px-3 py-2">
                  <p className="text-xs text-ink/50">
                    {lv === "ALL" ? t("jlpt.allLevels") : lv}
                  </p>
                  <p className="text-ink">
                    {s ? `${s.quizzes} · ${s.average_percent}%` : "—"}
                  </p>
                </li>
              );
            })}
          </ul>
        </div>
        <div className="rounded-2xl border-2 border-dashed border-sand bg-white/60 p-4 opacity-70">
          <p className="font-heading text-ink">{t("section.driving")}</p>
          <p className="mt-1 text-xs text-ink/50">{t("dash.comingSoon")}</p>
        </div>
        <div className="rounded-2xl border-2 border-dashed border-sand bg-white/60 p-4 opacity-70">
          <p className="font-heading text-ink">{t("section.daily_life")}</p>
          <p className="mt-1 text-xs text-ink/50">{t("dash.comingSoon")}</p>
        </div>
      </div>

      <h2 className="mt-10 font-heading text-lg text-ink">
        {t("profile.achievements")}
      </h2>
      {earned.length === 0 ? (
        <p className="mt-3 text-sm text-ink/60">
          {t("profile.noAchievements")}
        </p>
      ) : (
        <ul className="mt-4 flex flex-wrap gap-3">
          {earned.map((a) => (
            <li
              key={a.id}
              className="rounded-lg border border-indigo/30 bg-indigo/5 px-4 py-2"
            >
              <p className="text-sm font-medium text-indigo">
                {t(`ach.${a.id}.title`)}
              </p>
              <p className="text-xs text-ink/50">{t(`ach.${a.id}.desc`)}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
