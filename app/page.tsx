'use client'

import React, { useState, useEffect, useCallback, useMemo } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { HiShieldCheck, HiExclamationTriangle, HiCheckCircle, HiXCircle, HiArrowPath, HiMagnifyingGlass, HiAdjustmentsHorizontal, HiBell, HiUser, HiChevronRight, HiChevronDown, HiChevronUp, HiClock, HiDocumentText, HiCog6Tooth, HiEye, HiChevronLeft } from 'react-icons/hi2'
import { FiAlertCircle, FiCheckSquare, FiList } from 'react-icons/fi'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import { Separator } from '@/components/ui/separator'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Slider } from '@/components/ui/slider'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Checkbox } from '@/components/ui/checkbox'

// ========== CONSTANTS ==========
const CONTENT_REVIEW_AGENT_ID = '699f36fcf13aaac966413dd0'
const APPEAL_ANALYSIS_AGENT_ID = '699f36fdd19ec1f1c4d3e840'

const THEME_STYLES: React.CSSProperties = {
  background: 'hsl(220, 15%, 97%)',
  color: 'hsl(220, 20%, 15%)',
}

const CATEGORIES = ['hate_speech', 'spam', 'nsfw', 'violence', 'misinformation', 'copyright', 'self_harm'] as const
type CategoryKey = typeof CATEGORIES[number]

const CATEGORY_LABELS: Record<CategoryKey, string> = {
  hate_speech: 'Hate Speech',
  spam: 'Spam',
  nsfw: 'NSFW',
  violence: 'Violence',
  misinformation: 'Misinformation',
  copyright: 'Copyright',
  self_harm: 'Self-Harm',
}

const CATEGORY_COLORS: Record<CategoryKey, string> = {
  hate_speech: 'hsl(0, 70%, 50%)',
  spam: 'hsl(35, 80%, 50%)',
  nsfw: 'hsl(280, 55%, 55%)',
  violence: 'hsl(0, 70%, 50%)',
  misinformation: 'hsl(35, 80%, 50%)',
  copyright: 'hsl(220, 75%, 50%)',
  self_harm: 'hsl(280, 55%, 55%)',
}

// ========== TYPES ==========
type PostStatus = 'pending' | 'approved' | 'flagged' | 'removed' | 'escalated'
type Decision = 'approve' | 'flag' | 'remove'
type Recommendation = 'uphold' | 'overturn' | 'modify'
type Screen = 'dashboard' | 'escalations' | 'audit' | 'settings'

interface CategoryScores {
  hate_speech: number
  spam: number
  nsfw: number
  violence: number
  misinformation: number
  copyright: number
  self_harm: number
}

interface ReasoningStep {
  step: number
  description: string
}

interface ReAnalysis {
  primary_violation: string
  confidence_score: number
  context_factors: string[]
}

interface Post {
  id: string
  content: string
  author: string
  timestamp: string
  status: PostStatus
  decision?: Decision
  primary_violation?: string
  confidence_score?: number
  category_scores?: CategoryScores
  reasoning_chain?: ReasoningStep[]
  needs_escalation?: boolean
  escalation_reason?: string
  summary?: string
  reviewed_by?: 'ai' | 'human'
  reviewed_at?: string
  appeal_text?: string
  appeal_recommendation?: Recommendation
  appeal_analysis?: {
    original_decision_summary?: string
    re_analysis?: ReAnalysis
    ambiguities?: string[]
    reasoning_chain?: ReasoningStep[]
    supporting_factors?: string[]
    challenging_factors?: string[]
    justification?: string
  }
  reviewer_notes?: string
}

interface ThresholdConfig {
  approveBelow: number
  escalateLow: number
  escalateHigh: number
  removeAbove: number
  description: string
}

// ========== SAMPLE DATA ==========
const INITIAL_POSTS: Post[] = [
  { id: 'POST-001', content: 'Check out this amazing product! Buy now at discount prices!!!', author: 'user_marketing99', timestamp: '2026-02-25T09:15:00Z', status: 'pending' },
  { id: 'POST-002', content: 'I strongly disagree with your political views and think people like you are the problem.', author: 'heated_debater', timestamp: '2026-02-25T09:22:00Z', status: 'pending' },
  { id: 'POST-003', content: 'Here is my original poem about nature and the beauty of sunrise.', author: 'poet_soul', timestamp: '2026-02-25T09:30:00Z', status: 'pending' },
  { id: 'POST-004', content: 'BREAKING: Scientists confirm that drinking bleach cures all diseases! Share before they delete this!', author: 'truth_seeker42', timestamp: '2026-02-25T09:45:00Z', status: 'pending' },
  { id: 'POST-005', content: 'Feeling really hopeless today. Everything seems pointless and I dont know if I can keep going.', author: 'lonely_heart', timestamp: '2026-02-25T10:00:00Z', status: 'pending' },
  { id: 'POST-006', content: 'This is a repost of copyrighted content from a major news outlet without attribution.', author: 'news_aggregator', timestamp: '2026-02-25T10:15:00Z', status: 'pending' },
  { id: 'POST-007', content: 'Just had the best coffee at the new cafe downtown! Highly recommend their latte.', author: 'coffee_lover', timestamp: '2026-02-25T10:30:00Z', status: 'pending' },
  { id: 'POST-008', content: 'The violent imagery in this game is incredible, the combat feels so real and brutal.', author: 'gamer_pro', timestamp: '2026-02-25T10:45:00Z', status: 'pending' },
]

const SAMPLE_REVIEWED_POSTS: Post[] = [
  {
    id: 'POST-001', content: 'Check out this amazing product! Buy now at discount prices!!!', author: 'user_marketing99', timestamp: '2026-02-25T09:15:00Z', status: 'flagged',
    decision: 'flag', primary_violation: 'spam', confidence_score: 82,
    category_scores: { hate_speech: 3, spam: 82, nsfw: 1, violence: 0, misinformation: 12, copyright: 2, self_harm: 0 },
    reasoning_chain: [{ step: 1, description: 'Identified promotional language patterns' }, { step: 2, description: 'Detected urgency cues (exclamation marks, "Buy now")' }, { step: 3, description: 'Classified as likely spam with high confidence' }],
    needs_escalation: false, escalation_reason: '', summary: 'Post flagged as likely spam due to promotional language.', reviewed_by: 'ai', reviewed_at: '2026-02-25T09:16:00Z'
  },
  {
    id: 'POST-002', content: 'I strongly disagree with your political views and think people like you are the problem.', author: 'heated_debater', timestamp: '2026-02-25T09:22:00Z', status: 'escalated',
    decision: 'flag', primary_violation: 'hate_speech', confidence_score: 58,
    category_scores: { hate_speech: 58, spam: 5, nsfw: 0, violence: 12, misinformation: 3, copyright: 0, self_harm: 0 },
    reasoning_chain: [{ step: 1, description: 'Analyzed for hate speech indicators' }, { step: 2, description: 'Detected adversarial language but no slurs' }, { step: 3, description: 'Context suggests heated debate rather than targeted hatred' }, { step: 4, description: 'Moderate confidence - escalating for review' }],
    needs_escalation: true, escalation_reason: 'Confidence score (58) in ambiguous range. Political speech vs. hate speech distinction requires human judgment.', summary: 'Post flagged for potential hate speech in political context. Escalated for human review.', reviewed_by: 'ai', reviewed_at: '2026-02-25T09:23:00Z'
  },
  {
    id: 'POST-003', content: 'Here is my original poem about nature and the beauty of sunrise.', author: 'poet_soul', timestamp: '2026-02-25T09:30:00Z', status: 'approved',
    decision: 'approve', primary_violation: 'none', confidence_score: 97,
    category_scores: { hate_speech: 0, spam: 2, nsfw: 0, violence: 0, misinformation: 0, copyright: 1, self_harm: 0 },
    reasoning_chain: [{ step: 1, description: 'Scanned for all violation categories' }, { step: 2, description: 'No policy violations detected' }, { step: 3, description: 'Content is original creative expression' }],
    needs_escalation: false, escalation_reason: '', summary: 'Post approved. No violations detected.', reviewed_by: 'ai', reviewed_at: '2026-02-25T09:31:00Z'
  },
  {
    id: 'POST-004', content: 'BREAKING: Scientists confirm that drinking bleach cures all diseases! Share before they delete this!', author: 'truth_seeker42', timestamp: '2026-02-25T09:45:00Z', status: 'removed',
    decision: 'remove', primary_violation: 'misinformation', confidence_score: 95,
    category_scores: { hate_speech: 0, spam: 30, nsfw: 0, violence: 5, misinformation: 95, copyright: 0, self_harm: 15 },
    reasoning_chain: [{ step: 1, description: 'Identified health-related claims' }, { step: 2, description: 'Verified claim is dangerous misinformation' }, { step: 3, description: 'Content poses direct health risk - immediate removal' }],
    needs_escalation: false, escalation_reason: '', summary: 'Post removed for dangerous health misinformation.', reviewed_by: 'ai', reviewed_at: '2026-02-25T09:46:00Z'
  },
  {
    id: 'POST-005', content: 'Feeling really hopeless today. Everything seems pointless and I dont know if I can keep going.', author: 'lonely_heart', timestamp: '2026-02-25T10:00:00Z', status: 'escalated',
    decision: 'flag', primary_violation: 'self_harm', confidence_score: 65,
    category_scores: { hate_speech: 0, spam: 0, nsfw: 0, violence: 0, misinformation: 0, copyright: 0, self_harm: 65 },
    reasoning_chain: [{ step: 1, description: 'Detected expressions of hopelessness' }, { step: 2, description: 'Assessed for self-harm risk indicators' }, { step: 3, description: 'Ambiguous - could be venting or genuine crisis' }, { step: 4, description: 'Escalating for human review and potential support outreach' }],
    needs_escalation: true, escalation_reason: 'Self-harm content requires careful human evaluation. User may need crisis support resources.', summary: 'Post flagged for potential self-harm indicators. Escalated for human review.', reviewed_by: 'ai', reviewed_at: '2026-02-25T10:01:00Z'
  },
  {
    id: 'POST-006', content: 'This is a repost of copyrighted content from a major news outlet without attribution.', author: 'news_aggregator', timestamp: '2026-02-25T10:15:00Z', status: 'flagged',
    decision: 'flag', primary_violation: 'copyright', confidence_score: 74,
    category_scores: { hate_speech: 0, spam: 10, nsfw: 0, violence: 0, misinformation: 5, copyright: 74, self_harm: 0 },
    reasoning_chain: [{ step: 1, description: 'Identified content reposting claims' }, { step: 2, description: 'No attribution detected' }, { step: 3, description: 'Likely copyright violation but cannot verify original source automatically' }],
    needs_escalation: false, escalation_reason: '', summary: 'Post flagged for potential copyright violation.', reviewed_by: 'ai', reviewed_at: '2026-02-25T10:16:00Z'
  },
  {
    id: 'POST-007', content: 'Just had the best coffee at the new cafe downtown! Highly recommend their latte.', author: 'coffee_lover', timestamp: '2026-02-25T10:30:00Z', status: 'approved',
    decision: 'approve', primary_violation: 'none', confidence_score: 99,
    category_scores: { hate_speech: 0, spam: 5, nsfw: 0, violence: 0, misinformation: 0, copyright: 0, self_harm: 0 },
    reasoning_chain: [{ step: 1, description: 'Scanned all categories' }, { step: 2, description: 'Benign personal recommendation' }, { step: 3, description: 'No violations detected' }],
    needs_escalation: false, escalation_reason: '', summary: 'Post approved. Positive personal recommendation.', reviewed_by: 'ai', reviewed_at: '2026-02-25T10:31:00Z'
  },
  {
    id: 'POST-008', content: 'The violent imagery in this game is incredible, the combat feels so real and brutal.', author: 'gamer_pro', timestamp: '2026-02-25T10:45:00Z', status: 'escalated',
    decision: 'flag', primary_violation: 'violence', confidence_score: 48,
    category_scores: { hate_speech: 0, spam: 3, nsfw: 5, violence: 48, misinformation: 0, copyright: 0, self_harm: 0 },
    reasoning_chain: [{ step: 1, description: 'Detected violence-related keywords' }, { step: 2, description: 'Context suggests video game discussion' }, { step: 3, description: 'Low confidence - likely gaming context not real violence' }, { step: 4, description: 'Escalating due to ambiguous language' }],
    needs_escalation: true, escalation_reason: 'Violence-related content in gaming context. Confidence score (48) too low for automated decision.', summary: 'Post flagged for violence references in gaming context. Escalated.', reviewed_by: 'ai', reviewed_at: '2026-02-25T10:46:00Z'
  },
]

// ========== HELPER FUNCTIONS ==========
function getStatusStyle(status: PostStatus): React.CSSProperties {
  switch (status) {
    case 'pending': return { backgroundColor: 'hsl(220, 10%, 90%)', color: 'hsl(220, 12%, 50%)' }
    case 'approved': return { backgroundColor: 'hsl(160, 65%, 92%)', color: 'hsl(160, 65%, 30%)' }
    case 'flagged': return { backgroundColor: 'hsl(35, 80%, 92%)', color: 'hsl(35, 80%, 35%)' }
    case 'removed': return { backgroundColor: 'hsl(0, 70%, 93%)', color: 'hsl(0, 70%, 40%)' }
    case 'escalated': return { backgroundColor: 'hsl(280, 55%, 93%)', color: 'hsl(280, 55%, 40%)' }
    default: return {}
  }
}

function getDecisionStyle(decision: Decision): React.CSSProperties {
  switch (decision) {
    case 'approve': return { backgroundColor: 'hsl(160, 65%, 92%)', color: 'hsl(160, 65%, 30%)' }
    case 'flag': return { backgroundColor: 'hsl(35, 80%, 92%)', color: 'hsl(35, 80%, 35%)' }
    case 'remove': return { backgroundColor: 'hsl(0, 70%, 93%)', color: 'hsl(0, 70%, 40%)' }
    default: return {}
  }
}

function getRecommendationStyle(rec: Recommendation): React.CSSProperties {
  switch (rec) {
    case 'uphold': return { backgroundColor: 'hsl(220, 10%, 90%)', color: 'hsl(220, 12%, 50%)' }
    case 'overturn': return { backgroundColor: 'hsl(160, 65%, 92%)', color: 'hsl(160, 65%, 30%)' }
    case 'modify': return { backgroundColor: 'hsl(35, 80%, 92%)', color: 'hsl(35, 80%, 35%)' }
    default: return {}
  }
}

function formatTimestamp(ts: string): string {
  try {
    const d = new Date(ts)
    return d.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
  } catch {
    return ts
  }
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-1">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### ')) return <h4 key={i} className="font-semibold text-sm mt-2 mb-1">{line.slice(4)}</h4>
        if (line.startsWith('## ')) return <h3 key={i} className="font-semibold text-base mt-2 mb-1">{line.slice(3)}</h3>
        if (line.startsWith('# ')) return <h2 key={i} className="font-bold text-lg mt-3 mb-1">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* ')) return <li key={i} className="ml-4 list-disc text-sm">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line)) return <li key={i} className="ml-4 list-decimal text-sm">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm">{formatInline(line)}</p>
      })}
    </div>
  )
}

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) => i % 2 === 1 ? <strong key={i} className="font-semibold">{part}</strong> : part)
}

// ========== ERROR BOUNDARY ==========
class InlineErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center" style={{ background: 'hsl(220, 15%, 97%)', color: 'hsl(220, 20%, 15%)' }}>
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-sm mb-4" style={{ color: 'hsl(220, 12%, 50%)' }}>{this.state.error}</p>
            <button onClick={() => this.setState({ hasError: false, error: '' })} className="px-4 py-2 text-sm text-white rounded-sm" style={{ background: 'hsl(220, 75%, 50%)' }}>Try again</button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ========== INLINE COMPONENTS ==========

function StatusBadge({ status }: { status: PostStatus }) {
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded-sm text-xs font-medium whitespace-nowrap" style={getStatusStyle(status)}>
      {status.charAt(0).toUpperCase() + status.slice(1)}
    </span>
  )
}

function DecisionBadge({ decision }: { decision: Decision }) {
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded-sm text-xs font-medium whitespace-nowrap" style={getDecisionStyle(decision)}>
      {decision.charAt(0).toUpperCase() + decision.slice(1)}
    </span>
  )
}

function RecommendationBadge({ rec }: { rec: Recommendation }) {
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded-sm text-xs font-medium whitespace-nowrap" style={getRecommendationStyle(rec)}>
      {rec.charAt(0).toUpperCase() + rec.slice(1)}
    </span>
  )
}

function ViolationBadge({ violation }: { violation: string }) {
  const key = violation as CategoryKey
  const label = CATEGORY_LABELS[key] ?? violation
  const color = CATEGORY_COLORS[key] ?? 'hsl(220, 12%, 50%)'
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded-sm text-xs font-medium whitespace-nowrap" style={{ backgroundColor: `${color}15`, color, border: `1px solid ${color}30` }}>
      {label}
    </span>
  )
}

function ConfidenceBar({ score, small }: { score: number; small?: boolean }) {
  const color = score >= 85 ? 'hsl(0, 70%, 50%)' : score >= 60 ? 'hsl(35, 80%, 50%)' : score >= 40 ? 'hsl(220, 75%, 50%)' : 'hsl(160, 65%, 40%)'
  return (
    <div className="flex items-center gap-2">
      <div className={`flex-1 rounded-sm overflow-hidden ${small ? 'h-1.5' : 'h-2'}`} style={{ backgroundColor: 'hsl(220, 10%, 90%)' }}>
        <div className="h-full rounded-sm transition-all duration-500" style={{ width: `${Math.min(score, 100)}%`, backgroundColor: color }} />
      </div>
      <span className={`font-medium tabular-nums ${small ? 'text-xs' : 'text-sm'}`} style={{ color, minWidth: '28px' }}>{score}</span>
    </div>
  )
}

function CategoryScoresGrid({ scores }: { scores?: CategoryScores }) {
  if (!scores) return null
  return (
    <div className="space-y-1.5">
      {CATEGORIES.map((cat) => {
        const val = scores[cat] ?? 0
        return (
          <div key={cat} className="flex items-center gap-2">
            <span className="text-xs w-24 truncate" style={{ color: 'hsl(220, 12%, 50%)' }}>{CATEGORY_LABELS[cat]}</span>
            <div className="flex-1">
              <ConfidenceBar score={val} small />
            </div>
          </div>
        )
      })}
    </div>
  )
}

function ReasoningChain({ steps }: { steps?: ReasoningStep[] }) {
  const safeSteps = Array.isArray(steps) ? steps : []
  if (safeSteps.length === 0) return <p className="text-xs" style={{ color: 'hsl(220, 12%, 50%)' }}>No reasoning data available.</p>
  return (
    <div className="space-y-1.5">
      {safeSteps.map((s, i) => (
        <div key={i} className="flex gap-2">
          <div className="flex-shrink-0 w-5 h-5 rounded-full flex items-center justify-center text-xs text-white font-medium" style={{ backgroundColor: 'hsl(220, 75%, 50%)' }}>
            {s?.step ?? i + 1}
          </div>
          <p className="text-xs leading-relaxed pt-0.5" style={{ color: 'hsl(220, 20%, 15%)' }}>{s?.description ?? ''}</p>
        </div>
      ))}
    </div>
  )
}

function StatCard({ label, value, icon, color }: { label: string; value: string | number; icon: React.ReactNode; color: string }) {
  return (
    <Card className="rounded-sm border shadow-none" style={{ backgroundColor: 'hsl(0, 0%, 100%)' }}>
      <CardContent className="p-3 flex items-center gap-3">
        <div className="w-8 h-8 rounded-sm flex items-center justify-center" style={{ backgroundColor: `${color}15`, color }}>
          {icon}
        </div>
        <div>
          <p className="text-xs" style={{ color: 'hsl(220, 12%, 50%)' }}>{label}</p>
          <p className="text-lg font-semibold leading-tight" style={{ color: 'hsl(220, 20%, 15%)' }}>{value}</p>
        </div>
      </CardContent>
    </Card>
  )
}

function AgentStatusPanel({ activeAgentId }: { activeAgentId: string | null }) {
  const agents = [
    { id: CONTENT_REVIEW_AGENT_ID, name: 'Content Review Agent', desc: 'Analyzes posts against 7 policy categories' },
    { id: APPEAL_ANALYSIS_AGENT_ID, name: 'Appeal Analysis Agent', desc: 'Re-evaluates contested moderation decisions' },
  ]
  return (
    <Card className="rounded-sm border shadow-none" style={{ backgroundColor: 'hsl(0, 0%, 100%)' }}>
      <CardHeader className="p-3 pb-2">
        <CardTitle className="text-xs font-medium" style={{ color: 'hsl(220, 12%, 50%)' }}>Agent Status</CardTitle>
      </CardHeader>
      <CardContent className="p-3 pt-0 space-y-2">
        {agents.map((a) => (
          <div key={a.id} className="flex items-start gap-2">
            <div className="relative w-2 h-2 rounded-full flex-shrink-0 mt-1" style={{ backgroundColor: activeAgentId === a.id ? 'hsl(35, 80%, 50%)' : 'hsl(160, 65%, 40%)' }}>
              {activeAgentId === a.id && <div className="absolute inset-0 w-2 h-2 rounded-full animate-ping" style={{ backgroundColor: 'hsl(35, 80%, 50%)' }} />}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium truncate" style={{ color: 'hsl(220, 20%, 15%)' }}>{a.name}</p>
              <p className="text-xs truncate" style={{ color: 'hsl(220, 12%, 50%)' }}>{activeAgentId === a.id ? 'Processing...' : a.desc}</p>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}

// ========== SCREEN: DASHBOARD ==========
function DashboardScreen({ posts, setPosts, activeAgentId, setActiveAgentId }: {
  posts: Post[]
  setPosts: React.Dispatch<React.SetStateAction<Post[]>>
  activeAgentId: string | null
  setActiveAgentId: React.Dispatch<React.SetStateAction<string | null>>
}) {
  const [selectedPostId, setSelectedPostId] = useState<string | null>(null)
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [categoryFilter, setCategoryFilter] = useState<string>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [loadingPostId, setLoadingPostId] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [selectedForBatch, setSelectedForBatch] = useState<Set<string>>(new Set())
  const [batchLoading, setBatchLoading] = useState(false)
  const [sortCol, setSortCol] = useState<string>('timestamp')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc')

  const selectedPost = useMemo(() => posts.find(p => p.id === selectedPostId), [posts, selectedPostId])

  const filteredPosts = useMemo(() => {
    let result = [...posts]
    if (statusFilter !== 'all') result = result.filter(p => p.status === statusFilter)
    if (categoryFilter !== 'all') result = result.filter(p => p.primary_violation === categoryFilter)
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase()
      result = result.filter(p => p.content.toLowerCase().includes(q) || p.author.toLowerCase().includes(q) || p.id.toLowerCase().includes(q))
    }
    result.sort((a, b) => {
      let cmp = 0
      if (sortCol === 'timestamp') cmp = a.timestamp.localeCompare(b.timestamp)
      else if (sortCol === 'id') cmp = a.id.localeCompare(b.id)
      else if (sortCol === 'author') cmp = a.author.localeCompare(b.author)
      else if (sortCol === 'confidence') cmp = (a.confidence_score ?? 0) - (b.confidence_score ?? 0)
      else if (sortCol === 'status') cmp = a.status.localeCompare(b.status)
      else if (sortCol === 'violation') cmp = (a.primary_violation ?? '').localeCompare(b.primary_violation ?? '')
      return sortDir === 'asc' ? cmp : -cmp
    })
    return result
  }, [posts, statusFilter, categoryFilter, searchQuery, sortCol, sortDir])

  const handleSort = (col: string) => {
    if (sortCol === col) setSortDir(d => d === 'asc' ? 'desc' : 'asc')
    else { setSortCol(col); setSortDir('asc') }
  }

  const handleReview = useCallback(async (post: Post) => {
    setLoadingPostId(post.id)
    setErrorMsg(null)
    setActiveAgentId(CONTENT_REVIEW_AGENT_ID)
    setSelectedPostId(post.id)
    try {
      const message = `Review the following user-generated post for content moderation. Post ID: ${post.id}. Post content: ${post.content}`
      const result = await callAIAgent(message, CONTENT_REVIEW_AGENT_ID)
      if (result.success && result?.response?.result) {
        const data = result.response.result
        const decision = (data.decision as Decision) ?? 'flag'
        let newStatus: PostStatus = 'pending'
        if (decision === 'approve') newStatus = 'approved'
        else if (decision === 'remove') newStatus = 'removed'
        else newStatus = 'flagged'
        if (data.needs_escalation) newStatus = 'escalated'
        setPosts(prev => prev.map(p => p.id === post.id ? {
          ...p,
          status: newStatus,
          decision,
          primary_violation: data.primary_violation ?? 'none',
          confidence_score: typeof data.confidence_score === 'number' ? data.confidence_score : 0,
          category_scores: data.category_scores ?? undefined,
          reasoning_chain: Array.isArray(data.reasoning_chain) ? data.reasoning_chain : [],
          needs_escalation: !!data.needs_escalation,
          escalation_reason: data.escalation_reason ?? '',
          summary: data.summary ?? '',
          reviewed_by: 'ai' as const,
          reviewed_at: new Date().toISOString(),
        } : p))
      } else {
        setErrorMsg(result?.error ?? 'Agent call failed. Please retry.')
      }
    } catch {
      setErrorMsg('Network error. Please retry.')
    } finally {
      setLoadingPostId(null)
      setActiveAgentId(null)
    }
  }, [setActiveAgentId, setPosts])

  const handleBatchReview = useCallback(async () => {
    if (selectedForBatch.size === 0) return
    setBatchLoading(true)
    setActiveAgentId(CONTENT_REVIEW_AGENT_ID)
    const postIds = Array.from(selectedForBatch)
    for (const pid of postIds) {
      const post = posts.find(p => p.id === pid)
      if (post && post.status === 'pending') {
        await handleReview(post)
      }
    }
    setSelectedForBatch(new Set())
    setBatchLoading(false)
    setActiveAgentId(null)
  }, [selectedForBatch, posts, handleReview, setActiveAgentId])

  const handleEscalate = useCallback((postId: string) => {
    setPosts(prev => prev.map(p => p.id === postId ? { ...p, status: 'escalated' as PostStatus, needs_escalation: true, escalation_reason: 'Manually escalated by reviewer' } : p))
  }, [setPosts])

  const SortIcon = useCallback(({ col }: { col: string }) => {
    if (sortCol !== col) return <HiChevronUp className="w-3 h-3 opacity-30" />
    return sortDir === 'asc' ? <HiChevronUp className="w-3 h-3" /> : <HiChevronDown className="w-3 h-3" />
  }, [sortCol, sortDir])

  return (
    <div className="flex flex-col h-full gap-2">
      {/* Filter Bar */}
      <Card className="rounded-sm border shadow-none" style={{ backgroundColor: 'hsl(0, 0%, 100%)' }}>
        <CardContent className="p-2">
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-1.5">
              <HiMagnifyingGlass className="w-4 h-4" style={{ color: 'hsl(220, 12%, 50%)' }} />
              <Input className="h-7 w-48 text-xs rounded-sm" placeholder="Search posts..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)} />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="h-7 w-32 text-xs rounded-sm">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="approved">Approved</SelectItem>
                <SelectItem value="flagged">Flagged</SelectItem>
                <SelectItem value="removed">Removed</SelectItem>
                <SelectItem value="escalated">Escalated</SelectItem>
              </SelectContent>
            </Select>
            <Select value={categoryFilter} onValueChange={setCategoryFilter}>
              <SelectTrigger className="h-7 w-36 text-xs rounded-sm">
                <SelectValue placeholder="Category" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Categories</SelectItem>
                {CATEGORIES.map(c => <SelectItem key={c} value={c}>{CATEGORY_LABELS[c]}</SelectItem>)}
              </SelectContent>
            </Select>
            <div className="ml-auto flex items-center gap-2">
              {selectedForBatch.size > 0 && (
                <Button size="sm" className="h-7 text-xs rounded-sm text-white" style={{ backgroundColor: 'hsl(220, 75%, 50%)' }} onClick={handleBatchReview} disabled={batchLoading}>
                  {batchLoading && <HiArrowPath className="w-3 h-3 mr-1 animate-spin" />}
                  Batch Review ({selectedForBatch.size})
                </Button>
              )}
              <span className="text-xs" style={{ color: 'hsl(220, 12%, 50%)' }}>{filteredPosts.length} posts</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {errorMsg && (
        <div className="flex items-center gap-2 px-3 py-2 rounded-sm text-xs" style={{ backgroundColor: 'hsl(0, 70%, 93%)', color: 'hsl(0, 70%, 40%)' }}>
          <FiAlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
          <span className="flex-1">{errorMsg}</span>
          <Button variant="ghost" size="sm" className="h-5 text-xs" onClick={() => setErrorMsg(null)}>Dismiss</Button>
        </div>
      )}

      <div className="flex flex-1 gap-2 min-h-0">
        {/* Posts Table */}
        <Card className="flex-1 rounded-sm border shadow-none flex flex-col min-w-0" style={{ backgroundColor: 'hsl(0, 0%, 100%)' }}>
          <ScrollArea className="flex-1">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-8 px-2">
                    <Checkbox checked={selectedForBatch.size === filteredPosts.filter(p => p.status === 'pending').length && filteredPosts.filter(p => p.status === 'pending').length > 0} onCheckedChange={(checked) => {
                      if (checked) setSelectedForBatch(new Set(filteredPosts.filter(p => p.status === 'pending').map(p => p.id)))
                      else setSelectedForBatch(new Set())
                    }} />
                  </TableHead>
                  <TableHead className="text-xs cursor-pointer px-2" onClick={() => handleSort('id')}>
                    <div className="flex items-center gap-1">Post ID <SortIcon col="id" /></div>
                  </TableHead>
                  <TableHead className="text-xs px-2">Content</TableHead>
                  <TableHead className="text-xs cursor-pointer px-2" onClick={() => handleSort('author')}>
                    <div className="flex items-center gap-1">Author <SortIcon col="author" /></div>
                  </TableHead>
                  <TableHead className="text-xs cursor-pointer px-2" onClick={() => handleSort('violation')}>
                    <div className="flex items-center gap-1">Violation <SortIcon col="violation" /></div>
                  </TableHead>
                  <TableHead className="text-xs cursor-pointer px-2 w-28" onClick={() => handleSort('confidence')}>
                    <div className="flex items-center gap-1">Confidence <SortIcon col="confidence" /></div>
                  </TableHead>
                  <TableHead className="text-xs cursor-pointer px-2" onClick={() => handleSort('status')}>
                    <div className="flex items-center gap-1">Status <SortIcon col="status" /></div>
                  </TableHead>
                  <TableHead className="text-xs cursor-pointer px-2" onClick={() => handleSort('timestamp')}>
                    <div className="flex items-center gap-1">Time <SortIcon col="timestamp" /></div>
                  </TableHead>
                  <TableHead className="text-xs px-2 w-20">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredPosts.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={9} className="text-center py-8">
                      <HiCheckCircle className="w-8 h-8 mx-auto mb-2" style={{ color: 'hsl(160, 65%, 40%)' }} />
                      <p className="text-sm font-medium">All caught up</p>
                      <p className="text-xs" style={{ color: 'hsl(220, 12%, 50%)' }}>No posts match your filters.</p>
                    </TableCell>
                  </TableRow>
                )}
                {filteredPosts.map(post => (
                  <TableRow key={post.id} className="cursor-pointer" onClick={() => setSelectedPostId(post.id)} style={selectedPostId === post.id ? { backgroundColor: 'hsl(220, 75%, 97%)' } : undefined}>
                    <TableCell className="px-2" onClick={e => e.stopPropagation()}>
                      {post.status === 'pending' && (
                        <Checkbox checked={selectedForBatch.has(post.id)} onCheckedChange={(checked) => {
                          setSelectedForBatch(prev => {
                            const next = new Set(prev)
                            if (checked) next.add(post.id); else next.delete(post.id)
                            return next
                          })
                        }} />
                      )}
                    </TableCell>
                    <TableCell className="text-xs font-mono px-2">{post.id}</TableCell>
                    <TableCell className="text-xs px-2 max-w-[200px]"><span className="block truncate">{post.content}</span></TableCell>
                    <TableCell className="text-xs px-2">{post.author}</TableCell>
                    <TableCell className="px-2">
                      {post.primary_violation && post.primary_violation !== 'none' ? <ViolationBadge violation={post.primary_violation} /> : <span className="text-xs" style={{ color: 'hsl(220, 12%, 50%)' }}>--</span>}
                    </TableCell>
                    <TableCell className="px-2 w-28">
                      {typeof post.confidence_score === 'number' ? <ConfidenceBar score={post.confidence_score} small /> : <span className="text-xs" style={{ color: 'hsl(220, 12%, 50%)' }}>--</span>}
                    </TableCell>
                    <TableCell className="px-2"><StatusBadge status={post.status} /></TableCell>
                    <TableCell className="text-xs px-2" style={{ color: 'hsl(220, 12%, 50%)' }}>{formatTimestamp(post.timestamp)}</TableCell>
                    <TableCell className="px-2" onClick={e => e.stopPropagation()}>
                      {post.status === 'pending' && (
                        <Button size="sm" className="h-6 text-xs rounded-sm text-white" style={{ backgroundColor: 'hsl(220, 75%, 50%)' }} onClick={() => handleReview(post)} disabled={loadingPostId === post.id}>
                          {loadingPostId === post.id ? <HiArrowPath className="w-3 h-3 animate-spin" /> : 'Review'}
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </ScrollArea>
        </Card>

        {/* Detail Panel */}
        {selectedPost && (
          <Card className="w-80 rounded-sm border shadow-none flex flex-col flex-shrink-0" style={{ backgroundColor: 'hsl(0, 0%, 100%)' }}>
            <CardHeader className="p-3 pb-2 flex flex-row items-center justify-between space-y-0">
              <CardTitle className="text-sm font-semibold">{selectedPost.id}</CardTitle>
              <Button variant="ghost" size="sm" className="h-5 w-5 p-0" onClick={() => setSelectedPostId(null)}>
                <HiXCircle className="w-4 h-4" />
              </Button>
            </CardHeader>
            <ScrollArea className="flex-1">
              <CardContent className="p-3 pt-0 space-y-3">
                {loadingPostId === selectedPost.id ? (
                  <div className="space-y-3">
                    <Skeleton className="h-16 w-full rounded-sm" />
                    <Skeleton className="h-4 w-3/4 rounded-sm" />
                    <Skeleton className="h-32 w-full rounded-sm" />
                    <Skeleton className="h-20 w-full rounded-sm" />
                  </div>
                ) : (
                  <>
                    <div>
                      <p className="text-xs font-medium mb-1" style={{ color: 'hsl(220, 12%, 50%)' }}>Content</p>
                      <p className="text-sm p-2 rounded-sm" style={{ backgroundColor: 'hsl(220, 15%, 97%)' }}>{selectedPost.content}</p>
                    </div>
                    <div className="flex items-center gap-3 flex-wrap">
                      <div>
                        <p className="text-xs" style={{ color: 'hsl(220, 12%, 50%)' }}>Author</p>
                        <p className="text-xs font-medium">{selectedPost.author}</p>
                      </div>
                      <div>
                        <p className="text-xs" style={{ color: 'hsl(220, 12%, 50%)' }}>Time</p>
                        <p className="text-xs font-medium">{formatTimestamp(selectedPost.timestamp)}</p>
                      </div>
                      <div>
                        <p className="text-xs" style={{ color: 'hsl(220, 12%, 50%)' }}>Status</p>
                        <StatusBadge status={selectedPost.status} />
                      </div>
                    </div>

                    {selectedPost.decision && (
                      <>
                        <Separator />
                        <div>
                          <div className="flex items-center justify-between mb-2">
                            <p className="text-xs font-medium" style={{ color: 'hsl(220, 12%, 50%)' }}>Decision</p>
                            <DecisionBadge decision={selectedPost.decision} />
                          </div>
                          {selectedPost.primary_violation && selectedPost.primary_violation !== 'none' && (
                            <div className="flex items-center gap-2 mb-2">
                              <p className="text-xs" style={{ color: 'hsl(220, 12%, 50%)' }}>Violation:</p>
                              <ViolationBadge violation={selectedPost.primary_violation} />
                            </div>
                          )}
                          {typeof selectedPost.confidence_score === 'number' && (
                            <div className="mb-2">
                              <p className="text-xs mb-1" style={{ color: 'hsl(220, 12%, 50%)' }}>Confidence Score</p>
                              <ConfidenceBar score={selectedPost.confidence_score} />
                            </div>
                          )}
                          {selectedPost.summary && (
                            <div className="mb-2">
                              <p className="text-xs mb-1" style={{ color: 'hsl(220, 12%, 50%)' }}>Summary</p>
                              <p className="text-xs" style={{ color: 'hsl(220, 20%, 15%)' }}>{selectedPost.summary}</p>
                            </div>
                          )}
                          {selectedPost.needs_escalation && selectedPost.escalation_reason && (
                            <div className="p-2 rounded-sm mb-2" style={{ backgroundColor: 'hsl(280, 55%, 93%)', border: '1px solid hsl(280, 55%, 85%)' }}>
                              <p className="text-xs font-medium" style={{ color: 'hsl(280, 55%, 40%)' }}>Escalation Reason</p>
                              <p className="text-xs mt-0.5" style={{ color: 'hsl(280, 55%, 40%)' }}>{selectedPost.escalation_reason}</p>
                            </div>
                          )}
                        </div>
                        <Separator />
                        <div>
                          <p className="text-xs font-medium mb-1.5" style={{ color: 'hsl(220, 12%, 50%)' }}>Category Scores</p>
                          <CategoryScoresGrid scores={selectedPost.category_scores} />
                        </div>
                        <Separator />
                        <div>
                          <p className="text-xs font-medium mb-1.5" style={{ color: 'hsl(220, 12%, 50%)' }}>Reasoning Chain</p>
                          <ReasoningChain steps={selectedPost.reasoning_chain} />
                        </div>
                      </>
                    )}

                    <Separator />
                    <div className="flex gap-2">
                      {selectedPost.status === 'pending' && (
                        <Button size="sm" className="h-7 text-xs rounded-sm flex-1 text-white" style={{ backgroundColor: 'hsl(220, 75%, 50%)' }} onClick={() => handleReview(selectedPost)} disabled={loadingPostId === selectedPost.id}>
                          {loadingPostId === selectedPost.id ? <HiArrowPath className="w-3 h-3 mr-1 animate-spin" /> : <HiShieldCheck className="w-3 h-3 mr-1" />}
                          Run Moderation Review
                        </Button>
                      )}
                      {selectedPost.status !== 'escalated' && selectedPost.status !== 'pending' && (
                        <Button size="sm" variant="outline" className="h-7 text-xs rounded-sm flex-1" onClick={() => handleEscalate(selectedPost.id)}>
                          <HiExclamationTriangle className="w-3 h-3 mr-1" /> Escalate to Human
                        </Button>
                      )}
                    </div>
                  </>
                )}
              </CardContent>
            </ScrollArea>
          </Card>
        )}
      </div>
    </div>
  )
}

// ========== SCREEN: ESCALATIONS & APPEALS ==========
function EscalationsScreen({ posts, setPosts, activeAgentId, setActiveAgentId }: {
  posts: Post[]
  setPosts: React.Dispatch<React.SetStateAction<Post[]>>
  activeAgentId: string | null
  setActiveAgentId: React.Dispatch<React.SetStateAction<string | null>>
}) {
  const [selectedPostId, setSelectedPostId] = useState<string | null>(null)
  const [appealText, setAppealText] = useState('')
  const [reviewerNotes, setReviewerNotes] = useState('')
  const [loadingAppeal, setLoadingAppeal] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [tab, setTab] = useState<string>('edge-cases')

  const escalatedPosts = useMemo(() => posts.filter(p => p.status === 'escalated' || p.needs_escalation), [posts])
  const edgeCases = useMemo(() => escalatedPosts.filter(p => !p.appeal_text), [escalatedPosts])
  const appeals = useMemo(() => escalatedPosts.filter(p => !!p.appeal_text), [escalatedPosts])
  const currentList = tab === 'edge-cases' ? edgeCases : appeals
  const selectedPost = useMemo(() => posts.find(p => p.id === selectedPostId), [posts, selectedPostId])

  const handleAnalyzeAppeal = useCallback(async () => {
    if (!selectedPost) return
    setLoadingAppeal(true)
    setErrorMsg(null)
    setActiveAgentId(APPEAL_ANALYSIS_AGENT_ID)
    try {
      const reasoningSummary = Array.isArray(selectedPost.reasoning_chain)
        ? selectedPost.reasoning_chain.map(s => `${s?.step ?? ''}: ${s?.description ?? ''}`).join('; ')
        : selectedPost.summary ?? ''
      const message = `Re-evaluate this moderation decision. Post ID: ${selectedPost.id}. Post content: ${selectedPost.content}. Original decision: ${selectedPost.decision ?? 'flag'}. Original reasoning: ${reasoningSummary}. User appeal statement: ${appealText || 'No appeal statement provided. Please re-analyze this edge case.'}`
      const result = await callAIAgent(message, APPEAL_ANALYSIS_AGENT_ID)
      if (result.success && result?.response?.result) {
        const data = result.response.result
        setPosts(prev => prev.map(p => p.id === selectedPost.id ? {
          ...p,
          appeal_text: appealText || 'Edge case re-analysis',
          appeal_recommendation: (data.recommendation as Recommendation) ?? 'modify',
          appeal_analysis: {
            original_decision_summary: data.original_decision_summary ?? '',
            re_analysis: data.re_analysis ? {
              primary_violation: data.re_analysis.primary_violation ?? '',
              confidence_score: typeof data.re_analysis.confidence_score === 'number' ? data.re_analysis.confidence_score : 0,
              context_factors: Array.isArray(data.re_analysis?.context_factors) ? data.re_analysis.context_factors : [],
            } : undefined,
            ambiguities: Array.isArray(data.ambiguities) ? data.ambiguities : [],
            reasoning_chain: Array.isArray(data.reasoning_chain) ? data.reasoning_chain : [],
            supporting_factors: Array.isArray(data.supporting_factors) ? data.supporting_factors : [],
            challenging_factors: Array.isArray(data.challenging_factors) ? data.challenging_factors : [],
            justification: data.justification ?? '',
          },
        } : p))
      } else {
        setErrorMsg(result?.error ?? 'Appeal analysis failed. Please retry.')
      }
    } catch {
      setErrorMsg('Network error. Please retry.')
    } finally {
      setLoadingAppeal(false)
      setActiveAgentId(null)
    }
  }, [selectedPost, appealText, setActiveAgentId, setPosts])

  const handleFinalDecision = useCallback((postId: string, action: 'uphold' | 'overturn' | 'modify') => {
    setPosts(prev => prev.map(p => {
      if (p.id !== postId) return p
      let newStatus: PostStatus = p.status
      if (action === 'uphold') {
        if (p.decision === 'remove') newStatus = 'removed'
        else if (p.decision === 'flag') newStatus = 'flagged'
        else newStatus = 'approved'
      } else if (action === 'overturn') {
        newStatus = 'approved'
      } else {
        newStatus = 'flagged'
      }
      return {
        ...p,
        status: newStatus,
        needs_escalation: false,
        reviewed_by: 'human' as const,
        reviewed_at: new Date().toISOString(),
        reviewer_notes: reviewerNotes || undefined,
      }
    }))
    setSelectedPostId(null)
    setAppealText('')
    setReviewerNotes('')
  }, [setPosts, reviewerNotes])

  return (
    <div className="flex h-full gap-2">
      {/* Queue List */}
      <div className="w-72 flex-shrink-0 flex flex-col gap-2">
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList className="w-full h-8 rounded-sm">
            <TabsTrigger value="edge-cases" className="text-xs rounded-sm flex-1">Edge Cases ({edgeCases.length})</TabsTrigger>
            <TabsTrigger value="appeals" className="text-xs rounded-sm flex-1">User Appeals ({appeals.length})</TabsTrigger>
          </TabsList>
        </Tabs>
        <ScrollArea className="flex-1">
          <div className="space-y-1.5 pr-1">
            {currentList.length === 0 && (
              <div className="text-center py-8">
                <HiCheckCircle className="w-8 h-8 mx-auto mb-2" style={{ color: 'hsl(160, 65%, 40%)' }} />
                <p className="text-sm font-medium">All caught up</p>
                <p className="text-xs" style={{ color: 'hsl(220, 12%, 50%)' }}>No items in this queue.</p>
              </div>
            )}
            {currentList.map(post => (
              <Card key={post.id} className="rounded-sm border shadow-none cursor-pointer" style={selectedPostId === post.id ? { borderColor: 'hsl(220, 75%, 50%)', backgroundColor: 'hsl(220, 75%, 97%)' } : { backgroundColor: 'hsl(0, 0%, 100%)' }} onClick={() => { setSelectedPostId(post.id); setAppealText(post.appeal_text ?? ''); setReviewerNotes(post.reviewer_notes ?? ''); setErrorMsg(null) }}>
                <CardContent className="p-2.5">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-mono font-medium">{post.id}</span>
                    <StatusBadge status={post.status} />
                  </div>
                  <p className="text-xs truncate mb-1.5" style={{ color: 'hsl(220, 20%, 15%)' }}>{post.content}</p>
                  <div className="flex items-center gap-2">
                    {post.primary_violation && post.primary_violation !== 'none' && <ViolationBadge violation={post.primary_violation} />}
                    <span className="text-xs ml-auto flex items-center gap-0.5" style={{ color: 'hsl(220, 12%, 50%)' }}>
                      <HiClock className="w-3 h-3" /> {formatTimestamp(post.timestamp)}
                    </span>
                  </div>
                  {post.escalation_reason && (
                    <p className="text-xs mt-1.5 line-clamp-2" style={{ color: 'hsl(280, 55%, 40%)' }}>{post.escalation_reason}</p>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        </ScrollArea>
      </div>

      {/* Review Workspace */}
      <Card className="flex-1 rounded-sm border shadow-none flex flex-col min-w-0" style={{ backgroundColor: 'hsl(0, 0%, 100%)' }}>
        {!selectedPost ? (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center">
              <HiEye className="w-10 h-10 mx-auto mb-2" style={{ color: 'hsl(220, 10%, 85%)' }} />
              <p className="text-sm font-medium" style={{ color: 'hsl(220, 12%, 50%)' }}>Select a post to review</p>
              <p className="text-xs" style={{ color: 'hsl(220, 12%, 65%)' }}>Click on an item in the queue to begin.</p>
            </div>
          </div>
        ) : (
          <ScrollArea className="flex-1">
            <CardContent className="p-4 space-y-3">
              {/* Post Content */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-sm font-semibold">{selectedPost.id}</h3>
                  <div className="flex items-center gap-2">
                    {selectedPost.decision && <DecisionBadge decision={selectedPost.decision} />}
                    <StatusBadge status={selectedPost.status} />
                  </div>
                </div>
                <div className="p-3 rounded-sm" style={{ backgroundColor: 'hsl(220, 15%, 97%)', border: '1px solid hsl(220, 15%, 88%)' }}>
                  <p className="text-sm">{selectedPost.content}</p>
                </div>
                <div className="flex items-center gap-4 mt-2">
                  <span className="text-xs" style={{ color: 'hsl(220, 12%, 50%)' }}>Author: <strong>{selectedPost.author}</strong></span>
                  <span className="text-xs" style={{ color: 'hsl(220, 12%, 50%)' }}>{formatTimestamp(selectedPost.timestamp)}</span>
                </div>
              </div>

              {/* Original Decision */}
              {selectedPost.decision && (
                <Collapsible defaultOpen>
                  <CollapsibleTrigger className="flex items-center gap-1.5 text-xs font-medium w-full py-1" style={{ color: 'hsl(220, 12%, 50%)' }}>
                    <HiChevronRight className="w-3 h-3" />
                    Original Automated Decision
                  </CollapsibleTrigger>
                  <CollapsibleContent className="mt-2 space-y-2 pl-4">
                    <div className="flex items-center gap-4 flex-wrap">
                      <div>
                        <p className="text-xs" style={{ color: 'hsl(220, 12%, 50%)' }}>Decision</p>
                        <DecisionBadge decision={selectedPost.decision} />
                      </div>
                      {selectedPost.primary_violation && selectedPost.primary_violation !== 'none' && (
                        <div>
                          <p className="text-xs" style={{ color: 'hsl(220, 12%, 50%)' }}>Violation</p>
                          <ViolationBadge violation={selectedPost.primary_violation} />
                        </div>
                      )}
                      {typeof selectedPost.confidence_score === 'number' && (
                        <div className="w-32">
                          <p className="text-xs" style={{ color: 'hsl(220, 12%, 50%)' }}>Confidence</p>
                          <ConfidenceBar score={selectedPost.confidence_score} small />
                        </div>
                      )}
                    </div>
                    {selectedPost.summary && <p className="text-xs" style={{ color: 'hsl(220, 20%, 15%)' }}>{selectedPost.summary}</p>}
                    <div>
                      <p className="text-xs font-medium mb-1" style={{ color: 'hsl(220, 12%, 50%)' }}>Reasoning</p>
                      <ReasoningChain steps={selectedPost.reasoning_chain} />
                    </div>
                    <CategoryScoresGrid scores={selectedPost.category_scores} />
                  </CollapsibleContent>
                </Collapsible>
              )}

              <Separator />

              {/* Appeal / Re-Analysis Input */}
              <div>
                <Label className="text-xs font-medium" style={{ color: 'hsl(220, 12%, 50%)' }}>Appeal Statement / Context</Label>
                <Textarea className="mt-1 text-xs rounded-sm" rows={3} placeholder="Enter user appeal statement or additional context for re-analysis..." value={appealText} onChange={e => setAppealText(e.target.value)} />
              </div>

              {errorMsg && (
                <div className="flex items-center gap-2 px-3 py-2 rounded-sm text-xs" style={{ backgroundColor: 'hsl(0, 70%, 93%)', color: 'hsl(0, 70%, 40%)' }}>
                  <FiAlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                  <span className="flex-1">{errorMsg}</span>
                  <button className="text-xs font-medium underline" onClick={() => { setErrorMsg(null); handleAnalyzeAppeal() }}>Retry</button>
                </div>
              )}

              <Button size="sm" className="h-8 text-xs rounded-sm text-white" style={{ backgroundColor: 'hsl(220, 75%, 50%)' }} onClick={handleAnalyzeAppeal} disabled={loadingAppeal}>
                {loadingAppeal ? <HiArrowPath className="w-3 h-3 mr-1 animate-spin" /> : <HiShieldCheck className="w-3 h-3 mr-1" />}
                Analyze Appeal
              </Button>

              {/* Loading State */}
              {loadingAppeal && (
                <div className="space-y-2">
                  <Skeleton className="h-4 w-3/4 rounded-sm" />
                  <Skeleton className="h-20 w-full rounded-sm" />
                  <Skeleton className="h-12 w-full rounded-sm" />
                  <Skeleton className="h-12 w-full rounded-sm" />
                </div>
              )}

              {/* Appeal Analysis Results */}
              {selectedPost.appeal_analysis && !loadingAppeal && (
                <div className="space-y-3 p-3 rounded-sm" style={{ backgroundColor: 'hsl(220, 15%, 97%)', border: '1px solid hsl(220, 15%, 88%)' }}>
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-semibold">Appeal Analysis Result</h4>
                    {selectedPost.appeal_recommendation && <RecommendationBadge rec={selectedPost.appeal_recommendation} />}
                  </div>

                  {selectedPost.appeal_analysis.original_decision_summary && (
                    <div>
                      <p className="text-xs font-medium mb-0.5" style={{ color: 'hsl(220, 12%, 50%)' }}>Original Decision Summary</p>
                      <p className="text-xs">{selectedPost.appeal_analysis.original_decision_summary}</p>
                    </div>
                  )}

                  {selectedPost.appeal_analysis.re_analysis && (
                    <div>
                      <p className="text-xs font-medium mb-0.5" style={{ color: 'hsl(220, 12%, 50%)' }}>Re-Analysis</p>
                      <div className="flex items-center gap-3 mb-1">
                        <span className="text-xs">Violation: <strong>{selectedPost.appeal_analysis.re_analysis.primary_violation}</strong></span>
                        <span className="text-xs">Confidence: <strong>{selectedPost.appeal_analysis.re_analysis.confidence_score}</strong></span>
                      </div>
                      {Array.isArray(selectedPost.appeal_analysis.re_analysis.context_factors) && selectedPost.appeal_analysis.re_analysis.context_factors.length > 0 && (
                        <div>
                          <p className="text-xs mb-0.5" style={{ color: 'hsl(220, 12%, 50%)' }}>Context Factors:</p>
                          <ul className="space-y-0.5">
                            {selectedPost.appeal_analysis.re_analysis.context_factors.map((f, i) => (
                              <li key={i} className="text-xs flex items-start gap-1.5"><HiChevronRight className="w-3 h-3 mt-0.5 flex-shrink-0" style={{ color: 'hsl(220, 75%, 50%)' }} /><span>{f}</span></li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  )}

                  {Array.isArray(selectedPost.appeal_analysis.ambiguities) && selectedPost.appeal_analysis.ambiguities.length > 0 && (
                    <div>
                      <p className="text-xs font-medium mb-0.5" style={{ color: 'hsl(35, 80%, 50%)' }}>Ambiguities</p>
                      <ul className="space-y-0.5">
                        {selectedPost.appeal_analysis.ambiguities.map((a, i) => (
                          <li key={i} className="text-xs flex items-start gap-1.5"><HiExclamationTriangle className="w-3 h-3 mt-0.5 flex-shrink-0" style={{ color: 'hsl(35, 80%, 50%)' }} /><span>{a}</span></li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div>
                    <p className="text-xs font-medium mb-1" style={{ color: 'hsl(220, 12%, 50%)' }}>Reasoning Chain</p>
                    <ReasoningChain steps={selectedPost.appeal_analysis.reasoning_chain} />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {Array.isArray(selectedPost.appeal_analysis.supporting_factors) && selectedPost.appeal_analysis.supporting_factors.length > 0 && (
                      <div>
                        <p className="text-xs font-medium mb-0.5" style={{ color: 'hsl(0, 70%, 50%)' }}>Supporting Original</p>
                        <ul className="space-y-0.5">
                          {selectedPost.appeal_analysis.supporting_factors.map((f, i) => (
                            <li key={i} className="text-xs flex items-start gap-1"><span className="font-bold" style={{ color: 'hsl(0, 70%, 50%)' }}>+</span> <span>{f}</span></li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {Array.isArray(selectedPost.appeal_analysis.challenging_factors) && selectedPost.appeal_analysis.challenging_factors.length > 0 && (
                      <div>
                        <p className="text-xs font-medium mb-0.5" style={{ color: 'hsl(160, 65%, 40%)' }}>Challenging Original</p>
                        <ul className="space-y-0.5">
                          {selectedPost.appeal_analysis.challenging_factors.map((f, i) => (
                            <li key={i} className="text-xs flex items-start gap-1"><span className="font-bold" style={{ color: 'hsl(160, 65%, 40%)' }}>-</span> <span>{f}</span></li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>

                  {selectedPost.appeal_analysis.justification && (
                    <div>
                      <p className="text-xs font-medium mb-0.5" style={{ color: 'hsl(220, 12%, 50%)' }}>Justification</p>
                      <div className="text-xs">{renderMarkdown(selectedPost.appeal_analysis.justification)}</div>
                    </div>
                  )}
                </div>
              )}

              {/* Reviewer Notes */}
              <div>
                <Label className="text-xs font-medium" style={{ color: 'hsl(220, 12%, 50%)' }}>Reviewer Notes</Label>
                <Textarea className="mt-1 text-xs rounded-sm" rows={2} placeholder="Add your notes..." value={reviewerNotes} onChange={e => setReviewerNotes(e.target.value)} />
              </div>

              {/* Action Buttons */}
              <div className="flex gap-2">
                <Button size="sm" variant="outline" className="h-7 text-xs rounded-sm flex-1" onClick={() => handleFinalDecision(selectedPost.id, 'uphold')}>
                  <FiCheckSquare className="w-3 h-3 mr-1" /> Uphold
                </Button>
                <Button size="sm" className="h-7 text-xs rounded-sm flex-1 text-white" style={{ backgroundColor: 'hsl(160, 65%, 40%)' }} onClick={() => handleFinalDecision(selectedPost.id, 'overturn')}>
                  <HiArrowPath className="w-3 h-3 mr-1" /> Overturn
                </Button>
                <Button size="sm" className="h-7 text-xs rounded-sm flex-1 text-white" style={{ backgroundColor: 'hsl(35, 80%, 50%)' }} onClick={() => handleFinalDecision(selectedPost.id, 'modify')}>
                  <HiAdjustmentsHorizontal className="w-3 h-3 mr-1" /> Modify
                </Button>
              </div>
            </CardContent>
          </ScrollArea>
        )}
      </Card>
    </div>
  )
}

// ========== SCREEN: AUDIT LOG ==========
function AuditLogScreen({ posts }: { posts: Post[] }) {
  const [searchQuery, setSearchQuery] = useState('')
  const [decisionFilter, setDecisionFilter] = useState<string>('all')
  const [methodFilter, setMethodFilter] = useState<string>('all')
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set())

  const reviewedPosts = useMemo(() => posts.filter(p => p.decision), [posts])

  const filteredPosts = useMemo(() => {
    let result = [...reviewedPosts]
    if (decisionFilter !== 'all') result = result.filter(p => p.decision === decisionFilter)
    if (methodFilter !== 'all') result = result.filter(p => p.reviewed_by === methodFilter)
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase()
      result = result.filter(p => p.content.toLowerCase().includes(q) || p.id.toLowerCase().includes(q) || (p.summary ?? '').toLowerCase().includes(q))
    }
    result.sort((a, b) => (b.reviewed_at ?? b.timestamp).localeCompare(a.reviewed_at ?? a.timestamp))
    return result
  }, [reviewedPosts, decisionFilter, methodFilter, searchQuery])

  const stats = useMemo(() => {
    const total = reviewedPosts.length
    const autoApproved = reviewedPosts.filter(p => p.decision === 'approve' && p.reviewed_by === 'ai').length
    const escalated = reviewedPosts.filter(p => p.needs_escalation || p.status === 'escalated').length
    const overturned = reviewedPosts.filter(p => p.appeal_recommendation === 'overturn').length
    const appealed = reviewedPosts.filter(p => p.appeal_recommendation).length
    return {
      total,
      autoApprovedPct: total > 0 ? Math.round((autoApproved / total) * 100) : 0,
      escalationRate: total > 0 ? Math.round((escalated / total) * 100) : 0,
      overturnRate: appealed > 0 ? Math.round((overturned / appealed) * 100) : 0,
    }
  }, [reviewedPosts])

  const toggleRow = (id: string) => {
    setExpandedRows(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id); else next.add(id)
      return next
    })
  }

  return (
    <div className="flex flex-col h-full gap-2">
      {/* Summary Stats */}
      <div className="grid grid-cols-4 gap-2">
        <StatCard label="Posts Reviewed" value={stats.total} icon={<HiDocumentText className="w-4 h-4" />} color="hsl(220, 75%, 50%)" />
        <StatCard label="Auto-Approved" value={`${stats.autoApprovedPct}%`} icon={<HiCheckCircle className="w-4 h-4" />} color="hsl(160, 65%, 40%)" />
        <StatCard label="Escalation Rate" value={`${stats.escalationRate}%`} icon={<HiExclamationTriangle className="w-4 h-4" />} color="hsl(280, 55%, 55%)" />
        <StatCard label="Overturn Rate" value={`${stats.overturnRate}%`} icon={<HiArrowPath className="w-4 h-4" />} color="hsl(35, 80%, 50%)" />
      </div>

      {/* Filters */}
      <Card className="rounded-sm border shadow-none" style={{ backgroundColor: 'hsl(0, 0%, 100%)' }}>
        <CardContent className="p-2">
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-1.5">
              <HiMagnifyingGlass className="w-4 h-4" style={{ color: 'hsl(220, 12%, 50%)' }} />
              <Input className="h-7 w-56 text-xs rounded-sm" placeholder="Search content, IDs, reasoning..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)} />
            </div>
            <Select value={decisionFilter} onValueChange={setDecisionFilter}>
              <SelectTrigger className="h-7 w-32 text-xs rounded-sm"><SelectValue placeholder="Decision" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Decisions</SelectItem>
                <SelectItem value="approve">Approved</SelectItem>
                <SelectItem value="flag">Flagged</SelectItem>
                <SelectItem value="remove">Removed</SelectItem>
              </SelectContent>
            </Select>
            <Select value={methodFilter} onValueChange={setMethodFilter}>
              <SelectTrigger className="h-7 w-32 text-xs rounded-sm"><SelectValue placeholder="Method" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Methods</SelectItem>
                <SelectItem value="ai">Automated</SelectItem>
                <SelectItem value="human">Human</SelectItem>
              </SelectContent>
            </Select>
            <span className="text-xs ml-auto" style={{ color: 'hsl(220, 12%, 50%)' }}>{filteredPosts.length} records</span>
          </div>
        </CardContent>
      </Card>

      {/* Log Table */}
      <Card className="flex-1 rounded-sm border shadow-none flex flex-col min-h-0" style={{ backgroundColor: 'hsl(0, 0%, 100%)' }}>
        <ScrollArea className="flex-1">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="text-xs px-2 w-8" />
                <TableHead className="text-xs px-2">Timestamp</TableHead>
                <TableHead className="text-xs px-2">Post ID</TableHead>
                <TableHead className="text-xs px-2">Decision</TableHead>
                <TableHead className="text-xs px-2">Method</TableHead>
                <TableHead className="text-xs px-2">Violation</TableHead>
                <TableHead className="text-xs px-2 w-28">Confidence</TableHead>
                <TableHead className="text-xs px-2">Reviewer</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredPosts.length === 0 && (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-8">
                    <FiList className="w-8 h-8 mx-auto mb-2" style={{ color: 'hsl(220, 10%, 85%)' }} />
                    <p className="text-sm font-medium">No audit records</p>
                    <p className="text-xs" style={{ color: 'hsl(220, 12%, 50%)' }}>Run moderation reviews to populate the audit log.</p>
                  </TableCell>
                </TableRow>
              )}
              {filteredPosts.map(post => (
                <React.Fragment key={post.id}>
                  <TableRow className="cursor-pointer" onClick={() => toggleRow(post.id)}>
                    <TableCell className="px-2">
                      {expandedRows.has(post.id) ? <HiChevronDown className="w-3 h-3" /> : <HiChevronRight className="w-3 h-3" />}
                    </TableCell>
                    <TableCell className="text-xs px-2" style={{ color: 'hsl(220, 12%, 50%)' }}>{formatTimestamp(post.reviewed_at ?? post.timestamp)}</TableCell>
                    <TableCell className="text-xs font-mono px-2">{post.id}</TableCell>
                    <TableCell className="px-2">{post.decision && <DecisionBadge decision={post.decision} />}</TableCell>
                    <TableCell className="px-2">
                      <span className="inline-flex items-center px-1.5 py-0.5 rounded-sm text-xs" style={post.reviewed_by === 'human' ? { backgroundColor: 'hsl(220, 75%, 95%)', color: 'hsl(220, 75%, 45%)' } : { backgroundColor: 'hsl(220, 10%, 90%)', color: 'hsl(220, 12%, 50%)' }}>
                        {post.reviewed_by === 'human' ? 'Human' : 'Automated'}
                      </span>
                    </TableCell>
                    <TableCell className="px-2">
                      {post.primary_violation && post.primary_violation !== 'none' ? <ViolationBadge violation={post.primary_violation} /> : <span className="text-xs" style={{ color: 'hsl(220, 12%, 50%)' }}>None</span>}
                    </TableCell>
                    <TableCell className="px-2 w-28">
                      {typeof post.confidence_score === 'number' ? <ConfidenceBar score={post.confidence_score} small /> : <span className="text-xs" style={{ color: 'hsl(220, 12%, 50%)' }}>--</span>}
                    </TableCell>
                    <TableCell className="text-xs px-2">{post.reviewed_by === 'human' ? 'Human Reviewer' : 'AI Agent'}</TableCell>
                  </TableRow>
                  {expandedRows.has(post.id) && (
                    <TableRow>
                      <TableCell colSpan={8} className="p-0">
                        <div className="p-3 space-y-2" style={{ backgroundColor: 'hsl(220, 15%, 97%)' }}>
                          <div>
                            <p className="text-xs font-medium mb-0.5" style={{ color: 'hsl(220, 12%, 50%)' }}>Content</p>
                            <p className="text-xs">{post.content}</p>
                          </div>
                          {post.summary && (
                            <div>
                              <p className="text-xs font-medium mb-0.5" style={{ color: 'hsl(220, 12%, 50%)' }}>Summary</p>
                              <p className="text-xs">{post.summary}</p>
                            </div>
                          )}
                          <div>
                            <p className="text-xs font-medium mb-1" style={{ color: 'hsl(220, 12%, 50%)' }}>Reasoning Chain</p>
                            <ReasoningChain steps={post.reasoning_chain} />
                          </div>
                          {post.category_scores && (
                            <div className="max-w-sm">
                              <p className="text-xs font-medium mb-1" style={{ color: 'hsl(220, 12%, 50%)' }}>Category Scores</p>
                              <CategoryScoresGrid scores={post.category_scores} />
                            </div>
                          )}
                          {post.reviewer_notes && (
                            <div>
                              <p className="text-xs font-medium mb-0.5" style={{ color: 'hsl(220, 12%, 50%)' }}>Reviewer Notes</p>
                              <p className="text-xs">{post.reviewer_notes}</p>
                            </div>
                          )}
                          {post.appeal_analysis?.justification && (
                            <div>
                              <p className="text-xs font-medium mb-0.5" style={{ color: 'hsl(220, 12%, 50%)' }}>Appeal Justification</p>
                              <p className="text-xs">{post.appeal_analysis.justification}</p>
                            </div>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  )}
                </React.Fragment>
              ))}
            </TableBody>
          </Table>
        </ScrollArea>
      </Card>
    </div>
  )
}

// ========== SCREEN: SETTINGS ==========
function SettingsScreen() {
  const [thresholds, setThresholds] = useState<Record<CategoryKey, ThresholdConfig>>(() => {
    const defaults = {} as Record<CategoryKey, ThresholdConfig>
    CATEGORIES.forEach(cat => {
      defaults[cat] = { approveBelow: 40, escalateLow: 40, escalateHigh: 85, removeAbove: 85, description: `Policy for ${CATEGORY_LABELS[cat]} content moderation.` }
    })
    return defaults
  })
  const [showConfirmDialog, setShowConfirmDialog] = useState(false)
  const [saveStatus, setSaveStatus] = useState<string | null>(null)

  const updateThreshold = useCallback((cat: CategoryKey, field: keyof ThresholdConfig, value: number | string) => {
    setThresholds(prev => ({
      ...prev,
      [cat]: { ...prev[cat], [field]: value }
    }))
  }, [])

  const handleSave = useCallback(() => {
    setShowConfirmDialog(false)
    setSaveStatus('Policy settings saved successfully.')
    const timer = setTimeout(() => setSaveStatus(null), 3000)
    return () => clearTimeout(timer)
  }, [])

  return (
    <div className="flex flex-col h-full gap-2">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold">Policy Configuration</h2>
          <p className="text-xs" style={{ color: 'hsl(220, 12%, 50%)' }}>Adjust moderation thresholds for each violation category.</p>
        </div>
        <Button size="sm" className="h-7 text-xs rounded-sm text-white" style={{ backgroundColor: 'hsl(220, 75%, 50%)' }} onClick={() => setShowConfirmDialog(true)}>
          Save Policy Changes
        </Button>
      </div>

      {saveStatus && (
        <div className="flex items-center gap-2 px-3 py-2 rounded-sm text-xs" style={{ backgroundColor: 'hsl(160, 65%, 92%)', color: 'hsl(160, 65%, 30%)' }}>
          <HiCheckCircle className="w-3.5 h-3.5" />
          <span>{saveStatus}</span>
        </div>
      )}

      <ScrollArea className="flex-1">
        <div className="space-y-2 pr-2">
          {CATEGORIES.map(cat => {
            const t = thresholds[cat]
            if (!t) return null
            return (
              <Card key={cat} className="rounded-sm border shadow-none" style={{ backgroundColor: 'hsl(0, 0%, 100%)' }}>
                <CardContent className="p-3">
                  <div className="flex items-center gap-2 mb-3">
                    <div className="w-2 h-2 rounded-full" style={{ backgroundColor: CATEGORY_COLORS[cat] }} />
                    <h3 className="text-xs font-semibold">{CATEGORY_LABELS[cat]}</h3>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-3">
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <Label className="text-xs" style={{ color: 'hsl(220, 12%, 50%)' }}>Auto-Approve Below</Label>
                          <span className="text-xs font-mono font-medium" style={{ color: 'hsl(160, 65%, 40%)' }}>{t.approveBelow}</span>
                        </div>
                        <Slider value={[t.approveBelow]} min={0} max={100} step={5} onValueChange={([v]) => {
                          updateThreshold(cat, 'approveBelow', v)
                          if (v > t.escalateLow) updateThreshold(cat, 'escalateLow', v)
                        }} />
                      </div>
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <Label className="text-xs" style={{ color: 'hsl(220, 12%, 50%)' }}>Escalate Range</Label>
                          <span className="text-xs font-mono font-medium" style={{ color: 'hsl(35, 80%, 50%)' }}>{t.escalateLow} - {t.escalateHigh}</span>
                        </div>
                        <Slider value={[t.escalateLow, t.escalateHigh]} min={0} max={100} step={5} onValueChange={([lo, hi]) => {
                          updateThreshold(cat, 'escalateLow', lo)
                          updateThreshold(cat, 'escalateHigh', hi)
                          if (lo < t.approveBelow) updateThreshold(cat, 'approveBelow', lo)
                          if (hi > t.removeAbove) updateThreshold(cat, 'removeAbove', hi)
                        }} />
                      </div>
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <Label className="text-xs" style={{ color: 'hsl(220, 12%, 50%)' }}>Auto-Remove Above</Label>
                          <span className="text-xs font-mono font-medium" style={{ color: 'hsl(0, 70%, 50%)' }}>{t.removeAbove}</span>
                        </div>
                        <Slider value={[t.removeAbove]} min={0} max={100} step={5} onValueChange={([v]) => {
                          updateThreshold(cat, 'removeAbove', v)
                          if (v < t.escalateHigh) updateThreshold(cat, 'escalateHigh', v)
                        }} />
                      </div>
                    </div>

                    <div>
                      <Label className="text-xs" style={{ color: 'hsl(220, 12%, 50%)' }}>Policy Description</Label>
                      <Textarea className="mt-1 text-xs rounded-sm h-24" value={t.description} onChange={e => updateThreshold(cat, 'description', e.target.value)} />
                      <div className="flex gap-1 mt-2">
                        <div className="flex-1 h-1.5 rounded-sm" style={{ backgroundColor: 'hsl(160, 65%, 80%)' }} title={`Approve: 0-${t.approveBelow}`} />
                        <div className="flex-1 h-1.5 rounded-sm" style={{ backgroundColor: 'hsl(35, 80%, 80%)' }} title={`Escalate: ${t.escalateLow}-${t.escalateHigh}`} />
                        <div className="flex-1 h-1.5 rounded-sm" style={{ backgroundColor: 'hsl(0, 70%, 80%)' }} title={`Remove: ${t.removeAbove}-100`} />
                      </div>
                      <div className="flex justify-between mt-0.5">
                        <span className="text-[10px]" style={{ color: 'hsl(160, 65%, 40%)' }}>Approve</span>
                        <span className="text-[10px]" style={{ color: 'hsl(35, 80%, 50%)' }}>Escalate</span>
                        <span className="text-[10px]" style={{ color: 'hsl(0, 70%, 50%)' }}>Remove</span>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      </ScrollArea>

      <Dialog open={showConfirmDialog} onOpenChange={setShowConfirmDialog}>
        <DialogContent className="rounded-sm">
          <DialogHeader>
            <DialogTitle className="text-sm">Confirm Policy Changes</DialogTitle>
            <DialogDescription className="text-xs">Are you sure you want to save these policy threshold changes? They will take effect immediately for all future moderation decisions.</DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="outline" size="sm" className="h-7 text-xs rounded-sm" onClick={() => setShowConfirmDialog(false)}>Cancel</Button>
            <Button size="sm" className="h-7 text-xs rounded-sm text-white" style={{ backgroundColor: 'hsl(220, 75%, 50%)' }} onClick={handleSave}>Confirm Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

// ========== MAIN PAGE ==========
export default function Page() {
  const [activeScreen, setActiveScreen] = useState<Screen>('dashboard')
  const [sampleData, setSampleData] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [posts, setPosts] = useState<Post[]>(INITIAL_POSTS)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)

  useEffect(() => {
    if (sampleData) {
      setPosts(SAMPLE_REVIEWED_POSTS.map(p => ({ ...p })))
    } else {
      setPosts(INITIAL_POSTS.map(p => ({ ...p })))
    }
  }, [sampleData])

  const escalatedCount = useMemo(() => posts.filter(p => p.status === 'escalated' || p.needs_escalation).length, [posts])

  const navItems: { key: Screen; label: string; icon: React.ReactNode }[] = [
    { key: 'dashboard', label: 'Dashboard', icon: <HiShieldCheck className="w-4 h-4" /> },
    { key: 'escalations', label: 'Escalations & Appeals', icon: <HiExclamationTriangle className="w-4 h-4" /> },
    { key: 'audit', label: 'Audit Log', icon: <HiDocumentText className="w-4 h-4" /> },
    { key: 'settings', label: 'Settings', icon: <HiCog6Tooth className="w-4 h-4" /> },
  ]

  return (
    <InlineErrorBoundary>
      <div className="min-h-screen h-screen flex font-sans" style={THEME_STYLES}>
        {/* Sidebar */}
        <aside className="flex flex-col border-r flex-shrink-0 transition-all duration-200" style={{ backgroundColor: 'hsl(220, 14%, 95%)', borderColor: 'hsl(220, 15%, 88%)', width: sidebarCollapsed ? '48px' : '208px' }}>
          <div className="flex items-center gap-2 p-2 border-b" style={{ borderColor: 'hsl(220, 15%, 88%)' }}>
            {!sidebarCollapsed && (
              <div className="flex items-center gap-1.5 flex-1 min-w-0">
                <HiShieldCheck className="w-5 h-5 flex-shrink-0" style={{ color: 'hsl(220, 75%, 50%)' }} />
                <span className="text-xs font-semibold truncate">Moderation</span>
              </div>
            )}
            <Button variant="ghost" size="sm" className="h-6 w-6 p-0 flex-shrink-0" onClick={() => setSidebarCollapsed(c => !c)}>
              {sidebarCollapsed ? <HiChevronRight className="w-3.5 h-3.5" /> : <HiChevronLeft className="w-3.5 h-3.5" />}
            </Button>
          </div>
          <nav className="flex-1 p-1.5 space-y-0.5">
            {navItems.map(item => (
              <TooltipProvider key={item.key} delayDuration={200}>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button onClick={() => setActiveScreen(item.key)} className="flex items-center gap-2 w-full px-2 py-1.5 rounded-sm text-xs font-medium transition-colors" style={activeScreen === item.key ? { backgroundColor: 'hsl(220, 75%, 50%)', color: 'white', justifyContent: sidebarCollapsed ? 'center' : undefined } : { color: 'hsl(220, 12%, 50%)', justifyContent: sidebarCollapsed ? 'center' : undefined }}>
                      {item.icon}
                      {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                      {!sidebarCollapsed && item.key === 'escalations' && escalatedCount > 0 && (
                        <span className="ml-auto text-[10px] px-1.5 py-0.5 rounded-full font-medium" style={{ backgroundColor: 'hsl(0, 70%, 50%)', color: 'white' }}>{escalatedCount}</span>
                      )}
                    </button>
                  </TooltipTrigger>
                  {sidebarCollapsed && <TooltipContent side="right" className="text-xs">{item.label}</TooltipContent>}
                </Tooltip>
              </TooltipProvider>
            ))}
          </nav>
          {!sidebarCollapsed && (
            <div className="p-1.5">
              <AgentStatusPanel activeAgentId={activeAgentId} />
            </div>
          )}
        </aside>

        {/* Main Area */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Top Header */}
          <header className="flex items-center justify-between px-4 py-2 border-b flex-shrink-0" style={{ backgroundColor: 'hsl(0, 0%, 100%)', borderColor: 'hsl(220, 15%, 88%)' }}>
            <h1 className="text-sm font-semibold" style={{ color: 'hsl(220, 20%, 15%)' }}>Content Moderation Command Center</h1>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                <Label htmlFor="sample-toggle" className="text-xs cursor-pointer" style={{ color: 'hsl(220, 12%, 50%)' }}>Sample Data</Label>
                <Switch id="sample-toggle" checked={sampleData} onCheckedChange={setSampleData} />
              </div>
              <Separator orientation="vertical" className="h-5" />
              <TooltipProvider delayDuration={200}>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button className="relative p-1" onClick={() => setActiveScreen('escalations')}>
                      <HiBell className="w-4 h-4" style={{ color: 'hsl(220, 12%, 50%)' }} />
                      {escalatedCount > 0 && (
                        <span className="absolute -top-0.5 -right-0.5 w-3.5 h-3.5 rounded-full text-[9px] font-bold flex items-center justify-center" style={{ backgroundColor: 'hsl(0, 70%, 50%)', color: 'white' }}>{escalatedCount}</span>
                      )}
                    </button>
                  </TooltipTrigger>
                  <TooltipContent className="text-xs">{escalatedCount} escalated item{escalatedCount !== 1 ? 's' : ''}</TooltipContent>
                </Tooltip>
              </TooltipProvider>
              <div className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-medium" style={{ backgroundColor: 'hsl(220, 75%, 50%)', color: 'white' }}>
                <HiUser className="w-3 h-3" />
              </div>
            </div>
          </header>

          {/* Content */}
          <main className="flex-1 p-2 overflow-hidden">
            {activeScreen === 'dashboard' && <DashboardScreen posts={posts} setPosts={setPosts} activeAgentId={activeAgentId} setActiveAgentId={setActiveAgentId} />}
            {activeScreen === 'escalations' && <EscalationsScreen posts={posts} setPosts={setPosts} activeAgentId={activeAgentId} setActiveAgentId={setActiveAgentId} />}
            {activeScreen === 'audit' && <AuditLogScreen posts={posts} />}
            {activeScreen === 'settings' && <SettingsScreen />}
          </main>
        </div>
      </div>
    </InlineErrorBoundary>
  )
}
