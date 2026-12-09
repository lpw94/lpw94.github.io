// 软考（中级·软件设计师）学习计划。
// task id 会写入云端完成记录，调整文案时不要随意改 id，避免历史进度失联。
export const DEFAULT_EXAM_DATE = '2027-05-22'
export const DEFAULT_DAILY_GOAL = 120

export type StudyTask = {
  id: string
  title: string
  detail: string
}

export type StudyPhase = {
  id: string
  title: string
  range: string
  start: string
  end: string
  focus: string
  tasks: StudyTask[]
}

export const STUDY_PHASES: StudyPhase[] = [
  {
    id: 'foundation',
    title: '第一阶段 · 基础筑基',
    range: '2026.12.09 — 2027.01.15',
    start: '2026-12-09',
    end: '2027-01-15',
    focus: '先把上午综合知识的知识框架搭起来，每天学习后留 10 分钟回忆输出。',
    tasks: [
      { id: 'foundation-ds', title: '数据结构', detail: '线性表、栈与队列、树、图；能手写常见遍历并判断复杂度。' },
      { id: 'foundation-algorithm', title: '算法基础', detail: '排序、查找、递归与分治；整理时间 / 空间复杂度对照表。' },
      { id: 'foundation-os', title: '操作系统', detail: '进程与线程、调度、死锁、存储管理和文件管理。' },
      { id: 'foundation-computer', title: '计算机组成原理', detail: '数据表示、CPU、指令系统、存储层次与总线。' },
      { id: 'foundation-network', title: '计算机网络', detail: 'OSI / TCP-IP、IP 与子网、传输层和常见应用层协议。' },
    ],
  },
  {
    id: 'core',
    title: '第二阶段 · 核心强化',
    range: '2027.01.16 — 2027.02.28',
    start: '2027-01-16',
    end: '2027-02-28',
    focus: '围绕下午案例分析的高频模块做专项练习，学完立即做题检验。',
    tasks: [
      { id: 'core-database', title: '数据库系统', detail: 'E-R 模型、关系模式、SQL、规范化与事务并发控制。' },
      { id: 'core-engineering', title: '软件工程', detail: '开发模型、需求分析、结构化设计、测试与维护。' },
      { id: 'core-oop', title: '面向对象与 UML', detail: '类与对象、继承多态、用例图、类图、顺序图和状态图。' },
      { id: 'core-patterns', title: '设计模式', detail: '按创建型、结构型、行为型归纳意图、结构和适用场景。' },
      { id: 'core-language', title: '程序设计语言', detail: '文法、编译过程、词法 / 语法分析、参数传递与运行时存储。' },
    ],
  },
  {
    id: 'papers',
    title: '第三阶段 · 真题突破',
    range: '2027.03.01 — 2027.03.31',
    start: '2027-03-01',
    end: '2027-03-31',
    focus: '以真题为主线定位薄弱点，错题必须记录错误原因，而不只是正确答案。',
    tasks: [
      { id: 'papers-morning', title: '上午真题分模块训练', detail: '按知识模块完成近年真题，标记蒙对、错选和超时题。' },
      { id: 'papers-mistakes', title: '建立错题复盘表', detail: '按「知识点 / 错误原因 / 正确判断依据 / 重做日期」整理。' },
      { id: 'papers-dfd', title: '数据流图专项', detail: '练习实体、加工、数据流与数据存储的识别和补全。' },
      { id: 'papers-algorithm', title: '算法设计专项', detail: '训练算法填空、复杂度分析和常见算法思想识别。' },
      { id: 'papers-uml-db', title: 'UML 与数据库案例', detail: '集中练习类图关系、SQL 补写、关系模式与规范化判断。' },
    ],
  },
  {
    id: 'speed',
    title: '第四阶段 · 套卷提速',
    range: '2027.04.01 — 2027.04.30',
    start: '2027-04-01',
    end: '2027-04-30',
    focus: '从会做题切换到稳定拿分，严格限时并复盘时间分配。',
    tasks: [
      { id: 'speed-timed', title: '限时整套训练', detail: '按正式考试时长完成上午、下午套卷，中途不查资料。' },
      { id: 'speed-review', title: '套卷逐题复盘', detail: '统计各模块正确率，优先补错误率高且出现频繁的模块。' },
      { id: 'speed-second', title: '错题二刷', detail: '遮住答案重新做；仍错的题进入考前最后复习清单。' },
      { id: 'speed-output', title: '高频考点默写', detail: '脱稿画出知识框架，默写易混概念、公式和设计模式结构。' },
      { id: 'speed-strategy', title: '固定答题策略', detail: '确定答题顺序、跳过阈值和检查时间，减少临场犹豫。' },
    ],
  },
  {
    id: 'sprint',
    title: '第五阶段 · 考前冲刺',
    range: '2027.05.01 — 考试前',
    start: '2027-05-01',
    end: DEFAULT_EXAM_DATE,
    focus: '不再大面积扩展新内容，保持手感、稳定作息，按准考证要求做好准备。',
    tasks: [
      { id: 'sprint-mock', title: '全真模拟与调整', detail: '完成少量高质量模拟，重点验证时间分配和答题策略。' },
      { id: 'sprint-mistakes', title: '最终错题清单', detail: '只看反复出错和高频易混内容，不再抄大范围笔记。' },
      { id: 'sprint-framework', title: '知识框架快速回忆', detail: '每天快速过一遍核心模块，保持对知识结构的熟悉度。' },
      { id: 'sprint-ready', title: '考试事项确认', detail: '按官方通知确认考试时间、准考证、证件和考场要求。' },
      { id: 'sprint-rest', title: '考前减量', detail: '保持轻量复盘和正常作息，避免临时高强度刷题影响状态。' },
    ],
  },
]
