"use client";

import * as React from "react";
import * as Dialog from "@radix-ui/react-dialog";
import * as Select from "@radix-ui/react-select";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { RiAddLine, RiDeleteBinLine, RiEditLine } from "@remixicon/react";
import type { ScreenInfo, ShowSlot } from "@/lib/types";
import { AdminShell } from "@/components/AdminShell";
import { toast } from "@/components/base/toast/toast";
import { Switch } from "@/components/base/switch/switch";
import { TimePicker } from "@/components/TimePicker";
import { Skeleton } from "@/components/base/skeleton/skeleton";
import { subscribeToTables } from "@/lib/realtime";

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

function parseTodayIstMs(timeStr: string): number | null {
  const trimmed = timeStr.trim();
  const istNow = new Date(Date.now() + IST_OFFSET_MS);
  const y = istNow.getUTCFullYear();
  const m = istNow.getUTCMonth();
  const d = istNow.getUTCDate();

  const match12 = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(trimmed);
  if (match12) {
    let hours = Number.parseInt(match12[1], 10);
    const mins = Number.parseInt(match12[2], 10);
    const meridiem = match12[3].toUpperCase();
    if (hours < 1 || hours > 12 || mins < 0 || mins > 59) return null;
    if (meridiem === "PM" && hours !== 12) hours += 12;
    if (meridiem === "AM" && hours === 12) hours = 0;
    return Date.UTC(y, m, d, hours, mins, 0, 0) - IST_OFFSET_MS;
  }
  const match24 = /^(\d{1,2}):(\d{2})$/.exec(trimmed);
  if (match24) {
    const hours = Number.parseInt(match24[1], 10);
    const mins = Number.parseInt(match24[2], 10);
    if (hours < 0 || hours > 23 || mins < 0 || mins > 59) return null;
    return Date.UTC(y, m, d, hours, mins, 0, 0) - IST_OFFSET_MS;
  }
  return null;
}

function getShowStatus(sh: ShowSlot): "live" | "upcoming" | "ended" {
  const startMs = parseTodayIstMs(sh.startTime);
  let endMs = parseTodayIstMs(sh.endTime);
  if (startMs === null || endMs === null) return "upcoming";
  if (endMs <= startMs) endMs += DAY_MS;
  const now = Date.now();
  if (
    (now >= startMs && now <= endMs) ||
    (now >= startMs - DAY_MS && now <= endMs - DAY_MS)
  ) {
    return "live";
  }
  if (now < startMs) return "upcoming";
  return "ended";
}

export default function AdminScreensPage() {
  const prefersReducedMotion = useReducedMotion();
  const [screens, setScreens] = React.useState<ScreenInfo[]>([]);
  const [shows, setShows] = React.useState<ShowSlot[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [openBeforeMin, setOpenBeforeMin] = React.useState(10);
  const [cutoffMin, setCutoffMin] = React.useState(15);
  const [screenFilter, setScreenFilter] = React.useState<"all" | number>("all");

  const [showAddForm, setShowAddForm] = React.useState(false);
  const [targetScreen, setTargetScreen] = React.useState("1");
  const [movieName, setMovieName] = React.useState("");
  const [startTime, setStartTime] = React.useState("10:00 AM");
  const [intervalStartTime, setIntervalStartTime] = React.useState("11:25 AM");
  const [intervalEndTime, setIntervalEndTime] = React.useState("11:40 AM");
  const [endTime, setEndTime] = React.useState("1:00 PM");
  const [addError, setAddError] = React.useState<string | null>(null);
  const [adding, setAdding] = React.useState(false);

  const [editingShowId, setEditingShowId] = React.useState<string | null>(null);
  const [editMovie, setEditMovie] = React.useState("");
  const [editStart, setEditStart] = React.useState("");
  const [editIntStart, setEditIntStart] = React.useState("");
  const [editIntEnd, setEditIntEnd] = React.useState("");
  const [editEnd, setEditEnd] = React.useState("");
  const [savingShowId, setSavingShowId] = React.useState<string | null>(null);
  const [deleteShowTarget, setDeleteShowTarget] =
    React.useState<ShowSlot | null>(null);
  const [deletingShow, setDeletingShow] = React.useState(false);

  const loadAll = React.useCallback(async () => {
    try {
      const [screensRes, settingsRes] = await Promise.all([
        fetch("/api/screens", { cache: "no-store" }),
        fetch("/api/settings", { cache: "no-store" }),
      ]);
      if (screensRes.ok) {
        const data = (await screensRes.json()) as {
          screens: ScreenInfo[];
          shows?: ShowSlot[];
        };
        setScreens(data.screens ?? []);
        setShows(data.shows ?? []);
      }
      if (settingsRes.ok) {
        const settingsData = (await settingsRes.json()) as {
          settings?: {
            openBeforeShowMinutes?: number;
            cutoffBeforeIntervalMinutes?: number;
          };
        };
        if (
          typeof settingsData.settings?.openBeforeShowMinutes === "number"
        ) {
          setOpenBeforeMin(settingsData.settings.openBeforeShowMinutes);
        }
        if (
          typeof settingsData.settings?.cutoffBeforeIntervalMinutes === "number"
        ) {
          setCutoffMin(settingsData.settings.cutoffBeforeIntervalMinutes);
        }
      }
    } catch {
      // Ignore transient poll/network errors; next interval retries
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadAll();
    const unsubscribeRealtime = subscribeToTables(["screens", "shows"], () => {
      if (!document.hidden) void loadAll();
    });
    const timer = setInterval(() => void loadAll(), 30000);
    return () => {
      unsubscribeRealtime();
      clearInterval(timer);
    };
  }, [loadAll]);

  const toggleScreenAccepting = async (
    screenNumber: number,
    accepting: boolean
  ) => {
    const prevScreens = screens;
    setScreens((curr) =>
      curr.map((s) =>
        s.screenNumber === screenNumber
          ? { ...s, autoSchedule: accepting, orderingOpen: accepting }
          : s
      )
    );
    try {
      const res = await fetch("/api/screens", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          screenNumber,
          autoSchedule: accepting,
          orderingOpen: accepting,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          screens: ScreenInfo[];
          shows?: ShowSlot[];
        };
        setScreens(data.screens ?? []);
        if (data.shows) setShows(data.shows);
      } else {
        setScreens(prevScreens);
        toast.error("Could not update screen status");
      }
    } catch {
      setScreens(prevScreens);
      toast.error("Network error while updating screen status");
    }
  };

  const startEditShow = (sh: ShowSlot) => {
    setEditingShowId(sh.id);
    setEditMovie(sh.movieName);
    setEditStart(sh.startTime);
    setEditIntStart(sh.intervalStartTime);
    setEditIntEnd(sh.intervalEndTime);
    setEditEnd(sh.endTime);
  };

  const handleSaveShowEdit = async (showId: string) => {
    if (!editMovie.trim() || savingShowId) return;
    setSavingShowId(showId);
    try {
      const res = await fetch("/api/screens", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          showId,
          movieName: editMovie.trim(),
          startTime: editStart.trim(),
          intervalStartTime: editIntStart.trim(),
          intervalEndTime: editIntEnd.trim(),
          endTime: editEnd.trim(),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        screens?: ScreenInfo[];
        shows?: ShowSlot[];
        error?: string;
      };
      if (res.ok) {
        if (data.screens) setScreens(data.screens);
        if (data.shows) setShows(data.shows);
        setEditingShowId(null);
        toast.success("Showtimes updated");
      } else {
        toast.error(data.error ?? "Could not update showtimes");
      }
    } catch {
      toast.error("Network error while updating showtimes");
    } finally {
      setSavingShowId(null);
    }
  };

  const handleDeleteShow = async (showId: string) => {
    setDeletingShow(true);
    try {
      const res = await fetch(
        `/api/screens?showId=${encodeURIComponent(showId)}`,
        {
          method: "DELETE",
        }
      );
      if (res.ok) {
        const data = (await res.json()) as {
          screens: ScreenInfo[];
          shows?: ShowSlot[];
        };
        setScreens(data.screens ?? []);
        if (data.shows) setShows(data.shows);
        setDeleteShowTarget(null);
        toast.success("Show removed");
      } else {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        toast.error(err.error ?? "Could not delete show");
      }
    } catch {
      toast.error("Network error while deleting show");
    } finally {
      setDeletingShow(false);
    }
  };

  const handleAddShow = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!movieName.trim() || adding) return;
    setAdding(true);
    setAddError(null);
    try {
      const res = await fetch("/api/screens", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          screenNumber: Number.parseInt(targetScreen, 10),
          movieName: movieName.trim(),
          startTime: startTime.trim(),
          intervalStartTime: intervalStartTime.trim(),
          intervalEndTime: intervalEndTime.trim(),
          endTime: endTime.trim(),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        screens?: ScreenInfo[];
        shows?: ShowSlot[];
        error?: string;
      };
      if (!res.ok) {
        setAddError(data.error ?? "Could not add show.");
        return;
      }
      if (data.screens) setScreens(data.screens);
      if (data.shows) setShows(data.shows);
      setMovieName("");
      setShowAddForm(false);
      toast.success(`Show scheduled on Screen ${targetScreen}`);
    } catch {
      setAddError("Network error while adding show.");
    } finally {
      setAdding(false);
    }
  };

  const visibleScreens =
    screenFilter === "all"
      ? screens
      : screens.filter((s) => s.screenNumber === screenFilter);

  return (
    <AdminShell active="screens">
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-display text-3xl font-bold">
                Screens &amp; Showtimes
              </h1>
              <span className="rounded-full border border-line bg-surface px-3 py-1 text-xs font-semibold text-muted">
                {screens.length} screens · {shows.length} shows today
              </span>
            </div>
            <p className="mt-1 text-xs text-muted">
              Schedule all shows for the day in the morning. Screens
              auto-switch between shows and close ordering {cutoffMin} min before
              each interval.
            </p>
          </div>

          <motion.button
            type="button"
            whileTap={prefersReducedMotion ? undefined : { scale: 0.96 }}
            onClick={() => setShowAddForm((v) => !v)}
            className={[
              "inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-4 py-2 text-sm font-bold cursor-pointer transition-colors",
              showAddForm
                ? "border border-line bg-surface text-ink"
                : "bg-gold text-bg",
            ].join(" ")}
          >
            <motion.span
              animate={{ rotate: showAddForm ? 45 : 0 }}
              transition={
                prefersReducedMotion
                  ? { duration: 0.01 }
                  : { type: "spring", bounce: 0, duration: 0.22 }
              }
              className="inline-flex"
            >
              <RiAddLine className="size-4" aria-hidden="true" />
            </motion.span>
            <span>{showAddForm ? "Close" : "Add show"}</span>
          </motion.button>
        </div>

        <AnimatePresence initial={false}>
          {showAddForm && (
            <motion.div
              key="add-show-form"
              initial={
                prefersReducedMotion
                  ? { opacity: 0 }
                  : { height: 0, opacity: 0, y: -6 }
              }
              animate={
                prefersReducedMotion
                  ? { opacity: 1 }
                  : { height: "auto", opacity: 1, y: 0 }
              }
              exit={
                prefersReducedMotion
                  ? { opacity: 0 }
                  : { height: 0, opacity: 0, y: -6 }
              }
              transition={
                prefersReducedMotion
                  ? { duration: 0.01 }
                  : { type: "spring", bounce: 0, duration: 0.28 }
              }
              className="overflow-hidden"
            >
              <form
                onSubmit={handleAddShow}
                className="grid gap-3 rounded-2xl border border-gold/40 bg-surface p-4 text-xs sm:grid-cols-2 lg:grid-cols-6 lg:items-end"
              >
                <div>
                  <span className="block font-semibold text-muted">Screen</span>
                  <Select.Root
                    value={targetScreen}
                    onValueChange={setTargetScreen}
                  >
                    <Select.Trigger
                      aria-label="Select screen"
                      className="mt-1 flex h-11 w-full items-center justify-between rounded-lg border border-line bg-bg px-3 text-sm font-semibold text-ink outline-none transition-colors hover:border-gold/60 focus:border-gold cursor-pointer"
                    >
                      <Select.Value />
                      <Select.Icon className="text-muted">▾</Select.Icon>
                    </Select.Trigger>
                    <Select.Portal>
                      <Select.Content position="popper" sideOffset={6} asChild>
                        <motion.div
                          initial={{ opacity: 0, scale: 0.95, y: -4 }}
                          animate={{ opacity: 1, scale: 1, y: 0 }}
                          transition={{ duration: 0.16, ease: "easeOut" }}
                          className="glass-chrome z-50 w-[var(--radix-select-trigger-width)] overflow-hidden rounded-[12px] border border-line p-1.5 shadow-2xl"
                        >
                          <Select.Viewport className="space-y-1">
                            {screens.map((s) => (
                              <Select.Item
                                key={s.screenNumber}
                                value={String(s.screenNumber)}
                                className="flex min-h-[40px] cursor-pointer items-center justify-between rounded-[8px] px-3 text-sm font-semibold text-ink outline-none data-[highlighted]:bg-surface-elevated data-[state=checked]:text-gold"
                              >
                                <Select.ItemText>
                                  Screen {s.screenNumber}
                                </Select.ItemText>
                                <Select.ItemIndicator className="text-gold">
                                  ✓
                                </Select.ItemIndicator>
                              </Select.Item>
                            ))}
                          </Select.Viewport>
                        </motion.div>
                      </Select.Content>
                    </Select.Portal>
                  </Select.Root>
                </div>

                <label className="block font-semibold text-muted lg:col-span-2">
                  Movie name
                  <input
                    required
                    value={movieName}
                    onChange={(e) => setMovieName(e.target.value)}
                    placeholder="e.g. Pushpa 2: The Rule"
                    className="mt-1 h-11 w-full rounded-lg border border-line bg-bg px-3 text-sm font-normal text-ink outline-none focus:border-gold"
                  />
                </label>

                <div className="block font-semibold text-muted">
                  <span>Show starts</span>
                  <TimePicker
                    ariaLabel="Show starts"
                    value={startTime}
                    onChange={setStartTime}
                  />
                </div>

                <div className="block font-semibold text-muted">
                  <span>Interval starts</span>
                  <TimePicker
                    ariaLabel="Interval starts"
                    value={intervalStartTime}
                    onChange={setIntervalStartTime}
                  />
                </div>

                <div className="block font-semibold text-muted">
                  <span>Interval ends</span>
                  <TimePicker
                    ariaLabel="Interval ends"
                    value={intervalEndTime}
                    onChange={setIntervalEndTime}
                  />
                </div>

                <div className="block font-semibold text-muted">
                  <span>Show ends</span>
                  <TimePicker
                    ariaLabel="Show ends"
                    value={endTime}
                    onChange={setEndTime}
                  />
                </div>

                <div className="sm:col-span-2 lg:col-span-5" />

                <button
                  type="submit"
                  disabled={adding}
                  className="h-11 rounded-lg bg-gold px-5 text-sm font-bold text-bg transition-transform active:scale-[0.97] disabled:opacity-50 cursor-pointer"
                >
                  {adding ? "Adding..." : "Save show"}
                </button>

                {addError && (
                  <p className="col-span-full text-xs font-semibold text-danger">
                    {addError}
                  </p>
                )}
              </form>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Screen filter tabs (uniform glass-chrome + sliding gold pill) */}
        <div className="flex justify-start">
          <div
            role="group"
            aria-label="Filter screens"
            className="glass-chrome inline-flex flex-wrap items-center gap-1 rounded-full border border-white/10 p-1.5 shadow-[0_10px_28px_-10px_rgba(0,0,0,0.6)]"
          >
            {(["all", ...screens.map((s) => s.screenNumber)] as const).map(
              (val) => {
                const isActive = screenFilter === val;
                return (
                  <button
                    key={String(val)}
                    type="button"
                    onClick={() => setScreenFilter(val)}
                    className={[
                      "relative min-h-[36px] rounded-full px-4 text-xs font-semibold cursor-pointer transition-colors",
                      isActive ? "text-bg" : "text-muted hover:text-ink",
                    ].join(" ")}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="admin-screens-pill"
                        transition={
                          prefersReducedMotion
                            ? { duration: 0.01 }
                            : { type: "spring", bounce: 0.12, duration: 0.32 }
                        }
                        className="absolute inset-0 rounded-full bg-gold shadow-[0_4px_14px_-2px_color-mix(in_srgb,var(--color-gold)_50%,transparent)]"
                      />
                    )}
                    <span className="relative z-10">
                      {val === "all" ? "All screens" : `Screen ${val}`}
                    </span>
                  </button>
                );
              }
            )}
          </div>
        </div>

        <div
          aria-busy={loading && screens.length === 0}
          className="grid gap-4 lg:grid-cols-2 lg:items-start"
        >
          {loading && screens.length === 0 ? (
            Array.from({ length: 3 }).map((_, idx) => (
              <div
                key={`admin-screen-skel-${idx}`}
                className="space-y-4 rounded-2xl border border-white/[0.07] bg-surface p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-2">
                    <Skeleton shape="text" className="h-6 w-28" />
                    <Skeleton shape="text" className="h-3.5 w-48" />
                  </div>
                  <Skeleton shape="rect" className="h-7 w-24 rounded-full" />
                </div>
                <div className="space-y-2 border-t border-white/[0.07] pt-3">
                  <Skeleton shape="rect" className="h-14 w-full" />
                  <Skeleton shape="rect" className="h-14 w-full" />
                </div>
              </div>
            ))
          ) : (
            visibleScreens.map((screen) => {
            const screenShows = shows.filter(
              (sh) => sh.screenNumber === screen.screenNumber
            );
            const hasScheduledShow =
              screenShows.length > 0 && Boolean(screen.activeShowId);
            const autoScheduleEnabled =
              hasScheduledShow && screen.autoSchedule !== false;
            const isAccepting = screen.orderingOpen;
            const switchLabel = !hasScheduledShow
              ? "No show"
              : !autoScheduleEnabled
                ? "Paused"
                : isAccepting
                  ? "Accepting orders"
                  : "Auto-closed";
            return (
              <section
                key={screen.screenNumber}
                className="flex flex-col gap-5 rounded-2xl border border-white/[0.07] bg-surface p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <h2 className="font-display text-2xl font-bold text-gold">
                      Screen {screen.screenNumber}
                    </h2>
                    <span
                      className={[
                        "rounded-full px-2.5 py-0.5 text-xs font-bold",
                        isAccepting
                          ? "bg-ok/20 text-ok"
                          : "bg-danger/20 text-danger",
                      ].join(" ")}
                    >
                      {isAccepting ? "Ordering open" : "Closed"}
                    </span>
                  </div>

                  <Switch
                    size="sm"
                    isSelected={isAccepting}
                    isDisabled={
                      !hasScheduledShow || (autoScheduleEnabled && !isAccepting)
                    }
                    onChange={(val) =>
                      toggleScreenAccepting(screen.screenNumber, val)
                    }
                    aria-label={`Accepting orders for Screen ${screen.screenNumber}`}
                  >
                    {switchLabel}
                  </Switch>
                </div>

                {/* Show summary */}
                <div className="rounded-xl bg-bg/60 px-3.5 py-2.5 text-xs">
                  <p className="font-semibold text-ink">
                    {!hasScheduledShow
                      ? "No show scheduled"
                      : `${
                          screen.showStatus === "running"
                            ? "Now showing"
                            : screen.showStatus === "pre_open"
                              ? "Opening soon"
                              : screen.showStatus === "ended"
                                ? "Last show"
                                : "Next show"
                        }: ${screen.movieName}`}
                    {hasScheduledShow && screen.showTime ? (
                      <span className="font-normal text-muted">
                        {" "}
                        ({screen.showTime})
                      </span>
                    ) : null}
                  </p>
                  <p className="mt-0.5 text-muted">
                    {!hasScheduledShow
                      ? "No show scheduled — ordering is closed automatically."
                      : !autoScheduleEnabled
                        ? `Ordering paused manually for Screen ${screen.screenNumber}.`
                        : isAccepting
                          ? `Interval in ${screen.intervalInMinutes} min · Auto-closes ${cutoffMin} min before ${screen.intervalTime || "interval"}.`
                          : `Closed (opens ${openBeforeMin} min before ${screen.showTime}, or within ${cutoffMin} min of ${screen.intervalTime || "interval"} / show ended).`}
                  </p>
                </div>

                {/* Day's scheduled shows */}
                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                    Today&apos;s schedule ({screenShows.length})
                  </p>
                  {screenShows.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-line p-4 text-center text-xs text-muted">
                      No shows scheduled yet. Click &ldquo;Add show&rdquo; above.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {screenShows.map((sh) => {
                        const showStatus = getShowStatus(sh);
                        const isLive = showStatus === "live";
                        const isEditing = editingShowId === sh.id;
                        return (
                          <div
                            key={sh.id}
                            className={[
                              "rounded-xl p-3 text-xs",
                              isLive
                                ? "border border-gold/50 bg-gold/5"
                                : "bg-bg/45",
                            ].join(" ")}
                          >
                            {isEditing ? (
                              <div className="space-y-2">
                                <input
                                  value={editMovie}
                                  onChange={(e) => setEditMovie(e.target.value)}
                                  aria-label="Edit movie name"
                                  className="h-10 w-full rounded-lg border border-line bg-bg px-2.5 text-base font-semibold text-ink outline-none focus:border-gold sm:text-xs"
                                />
                                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                                  <div className="space-y-1">
                                    <span className="block text-[11px] font-semibold text-muted">
                                      Start
                                    </span>
                                    <TimePicker
                                      compact
                                      ariaLabel="Edit start time"
                                      value={editStart}
                                      onChange={setEditStart}
                                    />
                                  </div>
                                  <div className="space-y-1">
                                    <span className="block text-[11px] font-semibold text-muted">
                                      Int. start
                                    </span>
                                    <TimePicker
                                      compact
                                      ariaLabel="Edit interval start"
                                      value={editIntStart}
                                      onChange={setEditIntStart}
                                    />
                                  </div>
                                  <div className="space-y-1">
                                    <span className="block text-[11px] font-semibold text-muted">
                                      Int. end
                                    </span>
                                    <TimePicker
                                      compact
                                      ariaLabel="Edit interval end"
                                      value={editIntEnd}
                                      onChange={setEditIntEnd}
                                    />
                                  </div>
                                  <div className="space-y-1">
                                    <span className="block text-[11px] font-semibold text-muted">
                                      Show end
                                    </span>
                                    <TimePicker
                                      compact
                                      ariaLabel="Edit show end"
                                      value={editEnd}
                                      onChange={setEditEnd}
                                    />
                                  </div>
                                </div>
                                <div className="flex gap-2 pt-1">
                                  <button
                                    type="button"
                                    disabled={savingShowId === sh.id}
                                    onClick={() => handleSaveShowEdit(sh.id)}
                                    className="min-h-[40px] flex-1 rounded-lg bg-gold text-xs font-bold text-bg transition-transform active:scale-[0.97] disabled:opacity-50 cursor-pointer"
                                  >
                                    {savingShowId === sh.id
                                      ? "Saving..."
                                      : "Save"}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingShowId(null)}
                                    className="min-h-[38px] rounded-lg border border-line px-3 text-xs font-semibold text-ink transition-transform active:scale-[0.97] cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="min-w-0 flex-1">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="font-semibold text-ink">
                                      {sh.movieName}
                                    </span>
                                    <span
                                      className={[
                                        "rounded-full px-2 py-0.5 text-[10px] font-bold",
                                        showStatus === "live"
                                          ? "bg-gold/20 text-gold"
                                          : showStatus === "upcoming"
                                            ? "bg-ok/15 text-ok"
                                            : "bg-surface-elevated text-muted",
                                      ].join(" ")}
                                    >
                                      {showStatus === "live"
                                        ? "Live now"
                                        : showStatus === "upcoming"
                                          ? "Upcoming"
                                          : "Ended"}
                                    </span>
                                  </div>
                                  <p className="mt-1 text-[11px] text-muted tabular-nums">
                                    Show {sh.startTime} – {sh.endTime} · Interval{" "}
                                    {sh.intervalStartTime} – {sh.intervalEndTime}
                                  </p>
                                </div>

                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    aria-label={`Edit ${sh.movieName} at ${sh.startTime}`}
                                    onClick={() => startEditShow(sh)}
                                    className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border border-white/10 bg-surface-elevated px-3 text-xs font-semibold text-ink transition-all hover:border-gold/50 hover:bg-gold/10 hover:text-gold active:scale-[0.96] cursor-pointer"
                                  >
                                    <RiEditLine
                                      className="size-3.5 shrink-0"
                                      aria-hidden="true"
                                    />
                                    <span>Edit</span>
                                  </button>
                                  <button
                                    type="button"
                                    aria-label={`Remove ${sh.movieName} at ${sh.startTime}`}
                                    onClick={() => setDeleteShowTarget(sh)}
                                    className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-white/10 bg-surface-elevated text-muted transition-all hover:border-danger/50 hover:bg-danger/10 hover:text-danger active:scale-[0.96] cursor-pointer"
                                  >
                                    <RiDeleteBinLine
                                      className="size-4"
                                      aria-hidden="true"
                                    />
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </section>
            );
          })
          )}
        </div>
      </div>

      <Dialog.Root
        open={Boolean(deleteShowTarget)}
        onOpenChange={(open) => {
          if (!open && !deletingShow) setDeleteShowTarget(null);
        }}
      >
        <AnimatePresence>
          {deleteShowTarget && (
            <Dialog.Portal forceMount>
              <Dialog.Overlay asChild>
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="fixed inset-0 z-40 bg-bg/85 backdrop-blur-sm"
                />
              </Dialog.Overlay>
              <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4 pointer-events-none">
                <Dialog.Content asChild>
                  <motion.div
                    initial={
                      prefersReducedMotion
                        ? { opacity: 0 }
                        : { opacity: 0, scale: 0.97, y: 28 }
                    }
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={
                      prefersReducedMotion
                        ? { opacity: 0 }
                        : { opacity: 0, scale: 0.97, y: 28 }
                    }
                    transition={{ type: "spring", bounce: 0, duration: 0.24 }}
                    className="glass-chrome pointer-events-auto w-full max-w-md rounded-t-[24px] rounded-b-none border border-white/15 p-5 shadow-2xl outline-none sm:rounded-[22px]"
                  >
                    <Dialog.Title className="font-display text-xl font-bold text-ink">
                      Remove &ldquo;{deleteShowTarget.movieName}&rdquo;?
                    </Dialog.Title>
                    <p className="mt-1.5 text-xs leading-relaxed text-muted">
                      Screen {deleteShowTarget.screenNumber} ·{" "}
                      {deleteShowTarget.startTime} – {deleteShowTarget.endTime}.
                      Shows with active orders cannot be removed.
                    </p>
                    <div className="mt-5 flex justify-end gap-2">
                      <Dialog.Close asChild>
                        <button
                          type="button"
                          disabled={deletingShow}
                          className="min-h-[44px] rounded-full border border-line px-4 text-xs font-semibold text-muted hover:text-ink cursor-pointer"
                        >
                          Cancel
                        </button>
                      </Dialog.Close>
                      <button
                        type="button"
                        disabled={deletingShow}
                        onClick={() =>
                          void handleDeleteShow(deleteShowTarget.id)
                        }
                        className="min-h-[44px] rounded-full bg-danger px-5 text-xs font-bold text-ink transition-transform active:scale-[0.97] disabled:opacity-60 cursor-pointer"
                      >
                        {deletingShow ? "Removing..." : "Remove show"}
                      </button>
                    </div>
                  </motion.div>
                </Dialog.Content>
              </div>
            </Dialog.Portal>
          )}
        </AnimatePresence>
      </Dialog.Root>
    </AdminShell>
  );
}
