import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import type { User } from '@supabase/supabase-js'
import { Helmet } from 'react-helmet-async'
import LoginModal from '../components/LoginModal'
import { supabase } from '../lib/supabase'
import { toast } from '../lib/toast'
import {
  DEFAULT_DAILY_GOAL,
  DEFAULT_EXAM_DATE,
  STUDY_PHASES,
} from '../lib/ruankao'
import '../styles/ruankao.css'

type Checkin = {
  id: string
  checkin_date: string
  minutes: number
  content: string
}

type Settings = {
  exam_date: string
  daily_goal_minutes: number
}

const WEEK_LABELS = ['一', '二', '三', '四', '五', '六', '日']

function dateKey(date = new Date()) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function parseDateKey(key: string) {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d, 12)
}

function shiftDays(key: string, amount: number) {
  const date = parseDateKey(key)
  date.setDate(date.getDate() + amount)
  return dateKey(date)
}

function shiftMonth(key: string, amount: number) {
  const [year, month] = key.split('-').map(Number)
  return dateKey(new Date(year, month - 1 + amount, 1, 12)).slice(0, 7)
}

function formatDate(key: string) {
  const [y, m, d] = key.split('-').map(Number)
  return `${y}年${m}月${d}日`
}

function formatMinutes(minutes: number) {
  if (minutes < 60) return `${minutes} 分钟`
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return m ? `${h} 小时 ${m} 分钟` : `${h} 小时`
}

function calendarCells(month: string) {
  const first = parseDateKey(`${month}-01`)
  const days = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate()
  const leading = (first.getDay() + 6) % 7
  const cells: (string | null)[] = Array.from({ length: leading }, () => null)
  for (let day = 1; day <= days; day++) {
    cells.push(`${month}-${String(day).padStart(2, '0')}`)
  }
  while (cells.length % 7) cells.push(null)
  return cells
}

function friendlyDataError(message: string) {
  if (/schema cache|does not exist|relation .* does not exist/i.test(message)) {
    return '软考数据表尚未创建，请先在 Supabase SQL Editor 执行 supabase/ruankao_study.sql。'
  }
  return `学习数据加载失败：${message}`
}

export default function Ruankao() {
  const today = dateKey()
  const [user, setUser] = useState<User | null>(null)
  const [booting, setBooting] = useState(true)
  const [showLogin, setShowLogin] = useState(false)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [reloadToken, setReloadToken] = useState(0)

  const [records, setRecords] = useState<Checkin[]>([])
  const [completedTasks, setCompletedTasks] = useState<Set<string>>(new Set())
  const [settings, setSettings] = useState<Settings>({
    exam_date: DEFAULT_EXAM_DATE,
    daily_goal_minutes: DEFAULT_DAILY_GOAL,
  })
  const [settingsForm, setSettingsForm] = useState<Settings>({
    exam_date: DEFAULT_EXAM_DATE,
    daily_goal_minutes: DEFAULT_DAILY_GOAL,
  })

  const [selectedDate, setSelectedDate] = useState(today)
  const [minutes, setMinutes] = useState('120')
  const [content, setContent] = useState('')
  const [saving, setSaving] = useState(false)
  const [savingSettings, setSavingSettings] = useState(false)
  const [pendingTask, setPendingTask] = useState<string | null>(null)
  const [month, setMonth] = useState(today.slice(0, 7))

  const loadVersion = useRef(0)
  const savingRef = useRef(false)
  const settingsSavingRef = useRef(false)
  const taskPendingRef = useRef(false)
  const formRef = useRef<HTMLFormElement>(null)
  const latest = useRef({ selectedDate, userId: '' })
  latest.current = { selectedDate, userId: user?.id ?? '' }

  useEffect(() => {
    let active = true
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return
      setUser(data.session?.user ?? null)
      setBooting(false)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return
      setUser(session?.user ?? null)
      setBooting(false)
    })
    return () => {
      active = false
      sub.subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    if (!booting) setShowLogin(!user)
  }, [booting, user])

  useEffect(() => {
    const version = ++loadVersion.current
    savingRef.current = false
    settingsSavingRef.current = false
    taskPendingRef.current = false
    setSaving(false)
    setSavingSettings(false)
    setPendingTask(null)

    if (!user) {
      setRecords([])
      setCompletedTasks(new Set())
      setLoading(false)
      setLoadError('')
      return
    }

    setLoading(true)
    setLoadError('')
    void (async () => {
      const [settingsRes, checkinsRes, tasksRes] = await Promise.all([
        supabase.from('ruankao_settings').select('exam_date,daily_goal_minutes').maybeSingle(),
        supabase.from('ruankao_checkins').select('id,checkin_date,minutes,content').order('checkin_date', { ascending: false }),
        supabase.from('ruankao_task_completions').select('task_id'),
      ])
      if (version !== loadVersion.current) return

      const error = settingsRes.error || checkinsRes.error || tasksRes.error
      if (error) {
        setLoadError(friendlyDataError(error.message))
        setLoading(false)
        return
      }

      const loadedSettings = settingsRes.data as Settings | null
      if (loadedSettings) {
        setSettings(loadedSettings)
        setSettingsForm(loadedSettings)
      } else {
        const defaults = { exam_date: DEFAULT_EXAM_DATE, daily_goal_minutes: DEFAULT_DAILY_GOAL }
        setSettings(defaults)
        setSettingsForm(defaults)
      }
      setRecords((checkinsRes.data ?? []) as Checkin[])
      setCompletedTasks(new Set((tasksRes.data ?? []).map((row: { task_id: string }) => row.task_id)))
      setLoading(false)
    })()
  }, [user, reloadToken])

  const recordMap = useMemo(
    () => new Map(records.map((record) => [record.checkin_date, record])),
    [records],
  )
  const selectedRecord = recordMap.get(selectedDate)
  const todayRecord = recordMap.get(today)

  useEffect(() => {
    const record = recordMap.get(selectedDate)
    setMinutes(record ? String(record.minutes) : String(settings.daily_goal_minutes))
    setContent(record?.content ?? '')
  }, [selectedDate, recordMap, settings.daily_goal_minutes])

  const stats = useMemo(() => {
    const totalMinutes = records.reduce((sum, record) => sum + record.minutes, 0)
    let streak = 0
    let cursor = recordMap.has(today) ? today : shiftDays(today, -1)
    while (recordMap.has(cursor)) {
      streak++
      cursor = shiftDays(cursor, -1)
    }
    return { totalMinutes, streak, days: records.length }
  }, [records, recordMap, today])

  const daysLeft = Math.max(
    0,
    Math.ceil((parseDateKey(settings.exam_date).getTime() - parseDateKey(today).getTime()) / 86400000),
  )
  const totalTasks = STUDY_PHASES.reduce((sum, phase) => sum + phase.tasks.length, 0)
  const planPercent = Math.round((completedTasks.size / totalTasks) * 100)
  const dailyPercent = Math.min(
    100,
    Math.round(((todayRecord?.minutes ?? 0) / settings.daily_goal_minutes) * 100),
  )
  const monthRecords = records.filter((record) => record.checkin_date.startsWith(month))
  const monthMinutes = monthRecords.reduce((sum, record) => sum + record.minutes, 0)

  const saveCheckin = async (event: FormEvent) => {
    event.preventDefault()
    if (savingRef.current) return
    if (!user || loadError) {
      toast(loadError || '请先登录后再打卡', 'error')
      return
    }
    const value = Number(minutes)
    if (!Number.isInteger(value) || value < 1 || value > 1440) {
      toast('学习时长请填写 1—1440 之间的整数分钟', 'error')
      return
    }
    if (!content.trim()) {
      toast('写一点今天学习的内容再打卡吧', 'error')
      return
    }
    if (selectedDate > today) {
      toast('不能给未来日期提前打卡', 'error')
      return
    }

    savingRef.current = true
    setSaving(true)
    const version = loadVersion.current
    const userId = user.id
    const targetDate = selectedDate
    const payload = {
      user_id: userId,
      checkin_date: targetDate,
      minutes: value,
      content: content.trim(),
      updated_at: new Date().toISOString(),
    }
    const { data, error } = await supabase
      .from('ruankao_checkins')
      .upsert(payload, { onConflict: 'user_id,checkin_date' })
      .select('id,checkin_date,minutes,content')
      .single()

    if (version !== loadVersion.current || latest.current.userId !== userId) return
    savingRef.current = false
    setSaving(false)
    if (error) {
      toast(`打卡保存失败：${error.message}`, 'error')
      return
    }

    const saved = data as Checkin
    setRecords((prev) => [saved, ...prev.filter((record) => record.checkin_date !== saved.checkin_date)])
    if (latest.current.selectedDate === targetDate) {
      setMinutes(String(saved.minutes))
      setContent(saved.content)
    }
    toast(selectedRecord ? '这一天的打卡已更新' : '打卡成功，继续保持！', 'success')
  }

  const saveSettings = async (event: FormEvent) => {
    event.preventDefault()
    if (settingsSavingRef.current) return
    if (!user || loadError) {
      toast(loadError || '请先登录后再保存设置', 'error')
      return
    }
    const goal = Number(settingsForm.daily_goal_minutes)
    if (!settingsForm.exam_date || settingsForm.exam_date < today) {
      toast('考试日期应选择今天或之后的日期', 'error')
      return
    }
    if (!Number.isInteger(goal) || goal < 15 || goal > 720) {
      toast('每日目标请设置为 15—720 分钟', 'error')
      return
    }

    settingsSavingRef.current = true
    setSavingSettings(true)
    const version = loadVersion.current
    const next = { exam_date: settingsForm.exam_date, daily_goal_minutes: goal }
    const { error } = await supabase.from('ruankao_settings').upsert({
      user_id: user.id,
      ...next,
      updated_at: new Date().toISOString(),
    })
    if (version !== loadVersion.current) return
    settingsSavingRef.current = false
    setSavingSettings(false)
    if (error) {
      toast(`设置保存失败：${error.message}`, 'error')
      return
    }
    setSettings(next)
    setSettingsForm(next)
    toast('学习目标已保存', 'success')
  }

  const toggleTask = async (taskId: string) => {
    if (taskPendingRef.current) return
    if (!user || loadError) {
      toast(loadError || '请先登录后再更新计划', 'error')
      return
    }
    taskPendingRef.current = true
    setPendingTask(taskId)
    const version = loadVersion.current
    const wasCompleted = completedTasks.has(taskId)
    const { error } = wasCompleted
      ? await supabase.from('ruankao_task_completions').delete().eq('user_id', user.id).eq('task_id', taskId)
      : await supabase.from('ruankao_task_completions').upsert({ user_id: user.id, task_id: taskId })
    if (version !== loadVersion.current) return
    taskPendingRef.current = false
    setPendingTask(null)
    if (error) {
      toast(`计划更新失败：${error.message}`, 'error')
      return
    }
    setCompletedTasks((prev) => {
      const next = new Set(prev)
      if (wasCompleted) next.delete(taskId)
      else next.add(taskId)
      return next
    })
  }

  const chooseDate = (key: string) => {
    setSelectedDate(key)
    formRef.current?.scrollIntoView({ block: 'start' })
  }

  if (booting) {
    return (
      <div className="ruankao-page">
        <Helmet><title>软考学习打卡 · woge博客</title></Helmet>
        <p className="muted">加载中…</p>
      </div>
    )
  }

  if (!user) {
    return (
      <div className="login-gate">
        <Helmet><title>软考学习打卡 · woge博客</title></Helmet>
        {showLogin && <LoginModal onClose={() => setShowLogin(false)} redirectTo="/ruankao" />}
        <p className="muted">
          软考学习打卡是私密内容，请先登录后查看。
          {!showLogin && (
            <a href="#" onClick={(event) => { event.preventDefault(); setShowLogin(true) }}>点击登录</a>
          )}
        </p>
      </div>
    )
  }

  return (
    <div className="ruankao-page">
      <Helmet>
        <title>软考学习打卡 · woge博客</title>
        <meta name="description" content="中级软件设计师备考计划、每日学习打卡与进度记录" />
      </Helmet>

      <header className="rk-hero">
        <div className="rk-hero-copy">
          <span className="rk-eyebrow">2027 软考备战 · 中级软件设计师</span>
          <h1>把每天的努力，变成上岸的进度。</h1>
          <p>综合知识打牢基础，案例分析专项突破。记录学习时长，按阶段完成计划。</p>
        </div>
        <div className="rk-countdown" aria-label={`距离暂定考试日期还有 ${daysLeft} 天`}>
          <span>距离考试</span>
          <strong>{daysLeft}</strong>
          <small>天 · {formatDate(settings.exam_date)}</small>
        </div>
      </header>

      <form className="rk-settings" onSubmit={saveSettings}>
        <span className="rk-settings-title">目标设置</span>
        <label>
          考试日期
          <input
            type="date"
            min={today}
            value={settingsForm.exam_date}
            onChange={(event) => setSettingsForm((prev) => ({ ...prev, exam_date: event.target.value }))}
          />
        </label>
        <label>
          每日目标（分钟）
          <input
            type="number"
            min={15}
            max={720}
            step={15}
            value={settingsForm.daily_goal_minutes}
            onChange={(event) => setSettingsForm((prev) => ({ ...prev, daily_goal_minutes: Number(event.target.value) }))}
          />
        </label>
        <button type="submit" className="btn-ghost" disabled={savingSettings}>
          {savingSettings ? '保存中…' : '保存目标'}
        </button>
        <small>考试日期为暂定值，请以官方通知为准。</small>
      </form>

      {loadError && (
        <div className="rk-error" role="alert">
          <span>{loadError}</span>
          <button type="button" className="btn-ghost" onClick={() => setReloadToken((value) => value + 1)}>重新加载</button>
        </div>
      )}

      {loading ? (
        <p className="muted">正在读取学习记录…</p>
      ) : (
        <>
          <section className="rk-stats" aria-label="学习统计">
            <div><span>累计打卡</span><strong>{stats.days}</strong><small>天</small></div>
            <div><span>连续打卡</span><strong>{stats.streak}</strong><small>天</small></div>
            <div><span>累计学习</span><strong>{Math.round(stats.totalMinutes / 60)}</strong><small>小时</small></div>
            <div><span>计划完成</span><strong>{planPercent}</strong><small>%</small></div>
          </section>

          <div className="rk-main-grid">
            <section className="rk-card rk-checkin-card">
              <div className="rk-card-head">
                <div>
                  <span className="rk-section-kicker">DAILY CHECK-IN</span>
                  <h2>{selectedDate === today ? '今日打卡' : '历史打卡'}</h2>
                </div>
                {selectedRecord && <span className="rk-done-badge">✓ 已打卡</span>}
              </div>

              <div className="rk-daily-progress">
                <div>
                  <span>今日目标 {formatMinutes(settings.daily_goal_minutes)}</span>
                  <strong>{formatMinutes(todayRecord?.minutes ?? 0)}</strong>
                </div>
                <progress max={100} value={dailyPercent} aria-label="今日学习目标完成度" />
                <small>{dailyPercent >= 100 ? '今日目标已完成，很棒！' : `已完成 ${dailyPercent}%`}</small>
              </div>

              <form ref={formRef} id="checkin-form" className="rk-checkin-form" onSubmit={saveCheckin}>
                <div className="rk-form-row">
                  <label>
                    打卡日期
                    <input type="date" max={today} value={selectedDate} onChange={(event) => setSelectedDate(event.target.value)} />
                  </label>
                  <label>
                    学习时长（分钟）
                    <input type="number" min={1} max={1440} value={minutes} onChange={(event) => setMinutes(event.target.value)} required />
                  </label>
                </div>
                <label>
                  今天学了什么？
                  <textarea
                    rows={5}
                    maxLength={1000}
                    value={content}
                    onChange={(event) => setContent(event.target.value)}
                    onKeyDown={(event) => {
                      if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
                        event.preventDefault()
                        event.currentTarget.form?.requestSubmit()
                      }
                    }}
                    placeholder={'例如：\n1. 完成二叉树遍历与图的存储结构\n2. 做 20 道数据结构真题，错题 4 道\n3. 明天复习平衡二叉树'}
                    required
                  />
                </label>
                <div className="rk-form-foot">
                  <small>Ctrl / ⌘ + Enter 快速保存 · 同一天重复保存会覆盖原记录</small>
                  <button type="submit" className="btn-primary" disabled={saving}>
                    {saving ? '保存中…' : selectedRecord ? '更新打卡' : '完成打卡'}
                  </button>
                </div>
              </form>
            </section>

            <aside className="rk-card rk-recent-card">
              <div className="rk-card-head">
                <div>
                  <span className="rk-section-kicker">RECENT</span>
                  <h2>最近记录</h2>
                </div>
                <button type="button" className="rk-today-btn" onClick={() => chooseDate(today)}>回到今天</button>
              </div>
              {records.length === 0 ? (
                <div className="rk-empty">
                  <span>🌱</span>
                  <strong>第一条记录，从今天开始</strong>
                  <p>不用追求一次学很多，先让学习稳定发生。</p>
                </div>
              ) : (
                <ul className="rk-record-list">
                  {records.slice(0, 7).map((record) => (
                    <li key={record.checkin_date}>
                      <button type="button" onClick={() => chooseDate(record.checkin_date)}>
                        <span className="rk-record-date">{record.checkin_date.slice(5).replace('-', '/')}</span>
                        <span className="rk-record-content">
                          <strong>{record.content}</strong>
                          <small>{formatMinutes(record.minutes)}</small>
                        </span>
                        <span aria-hidden="true">›</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </aside>
          </div>

          <section className="rk-card rk-calendar-card">
            <div className="rk-card-head">
              <div>
                <span className="rk-section-kicker">CALENDAR</span>
                <h2>学习日历</h2>
              </div>
              <div className="rk-month-summary">本月 {monthRecords.length} 天 · {formatMinutes(monthMinutes)}</div>
            </div>
            <div className="rk-calendar-toolbar">
              <button type="button" className="btn-ghost" onClick={() => setMonth((value) => shiftMonth(value, -1))}>← 上月</button>
              <strong>{month.replace('-', ' 年 ')} 月</strong>
              <button type="button" className="btn-ghost" disabled={month >= today.slice(0, 7)} onClick={() => setMonth((value) => shiftMonth(value, 1))}>下月 →</button>
            </div>
            <div className="rk-calendar" role="grid" aria-label={`${month} 打卡日历`}>
              {WEEK_LABELS.map((label) => <span className="rk-weekday" role="columnheader" key={label}>周{label}</span>)}
              {calendarCells(month).map((key, index) => {
                if (!key) return <span className="rk-day is-empty" key={`empty-${index}`} />
                const record = recordMap.get(key)
                const future = key > today
                return (
                  <button
                    type="button"
                    role="gridcell"
                    key={key}
                    disabled={future}
                    className={`rk-day${record ? ' has-checkin' : ''}${key === today ? ' is-today' : ''}${key === selectedDate ? ' is-selected' : ''}`}
                    onClick={() => chooseDate(key)}
                    aria-label={`${key}${record ? `，已学习 ${record.minutes} 分钟` : '，未打卡'}`}
                  >
                    <span>{Number(key.slice(-2))}</span>
                    {record ? <small>{record.minutes}m</small> : <small>{future ? '' : '—'}</small>}
                  </button>
                )
              })}
            </div>
            <div className="rk-calendar-legend"><span><i className="is-done" />已打卡</span><span><i />未打卡</span><small>点击日期可补卡或修改记录</small></div>
          </section>

          <section className="rk-plan-section">
            <div className="rk-plan-head">
              <div>
                <span className="rk-section-kicker">STUDY ROADMAP</span>
                <h2>软件设计师 · 五阶段学习计划</h2>
                <p>共 {totalTasks} 项阶段任务，已完成 {completedTasks.size} 项。勾选后会同步保存到云端。</p>
              </div>
              <div className="rk-plan-progress">
                <strong>{planPercent}%</strong>
                <progress max={100} value={planPercent} aria-label="学习计划完成度" />
              </div>
            </div>

            <div className="rk-phase-list">
              {STUDY_PHASES.map((phase, phaseIndex) => {
                const done = phase.tasks.filter((task) => completedTasks.has(task.id)).length
                const current = today >= phase.start && today <= phase.end
                return (
                  <article className={`rk-phase${current ? ' is-current' : ''}`} key={phase.id}>
                    <div className="rk-phase-rail">
                      <span>{String(phaseIndex + 1).padStart(2, '0')}</span>
                      <i />
                    </div>
                    <div className="rk-phase-body">
                      <div className="rk-phase-head">
                        <div>
                          <div className="rk-phase-title">
                            <h3>{phase.title}</h3>
                            {current && <span>当前阶段</span>}
                          </div>
                          <small>{phase.range}</small>
                        </div>
                        <strong>{done}/{phase.tasks.length}</strong>
                      </div>
                      <p className="rk-phase-focus">{phase.focus}</p>
                      <div className="rk-task-list">
                        {phase.tasks.map((task) => {
                          const checked = completedTasks.has(task.id)
                          return (
                            <label className={`rk-task${checked ? ' is-done' : ''}`} key={task.id}>
                              <input
                                type="checkbox"
                                checked={checked}
                                disabled={pendingTask !== null}
                                onChange={() => void toggleTask(task.id)}
                              />
                              <span className="rk-task-copy">
                                <strong>{task.title}</strong>
                                <small>{task.detail}</small>
                              </span>
                              {pendingTask === task.id && <em>保存中…</em>}
                            </label>
                          )
                        })}
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>
          </section>
        </>
      )}
    </div>
  )
}
