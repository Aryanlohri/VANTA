'use client';

import { useState } from 'react';
import { Code2, Lock, ChevronDown } from 'lucide-react';
import { MarketingShell, CodeSnippet } from '@/components/marketing/MarketingShell';

type GroupFilter = 'All' | 'Auth' | 'Repositories' | 'Reviews' | 'Payments';

interface EndpointSpec {
  group: Exclude<GroupFilter, 'All'>;
  method: 'GET' | 'POST' | 'DELETE';
  path: string;
  auth: 'Public' | 'Bearer JWT' | 'Internal';
  summary: string;
  requestExample?: string;
  responseExample: string;
}

const ENDPOINTS: EndpointSpec[] = [
  {
    group: 'Auth',
    method: 'GET',
    path: '/api/auth/github',
    auth: 'Public',
    summary: 'Returns the GitHub OAuth authorization redirect URL with state token.',
    responseExample: `{
  "success": true,
  "data": { "url": "https://github.com/login/oauth/authorize?client_id=..." }
}`,
  },
  {
    group: 'Auth',
    method: 'GET',
    path: '/api/auth/me',
    auth: 'Bearer JWT',
    summary: 'Returns the authenticated developer profile, plan tier, and custom prompt preferences.',
    responseExample: `{
  "success": true,
  "data": {
    "id": "usr_01J8...",
    "username": "aryanlohri",
    "plan": "pro"
  }
}`,
  },
  {
    group: 'Repositories',
    method: 'GET',
    path: '/api/repos',
    auth: 'Bearer JWT',
    summary: 'Lists all GitHub repositories connected to the authenticated user.',
    responseExample: `{
  "success": true,
  "data": [
    {
      "id": "repo_92a1",
      "full_name": "Aryanlohri/VANTA",
      "default_branch": "main",
      "is_private": false
    }
  ]
}`,
  },
  {
    group: 'Repositories',
    method: 'POST',
    path: '/api/repos/connect',
    auth: 'Bearer JWT',
    summary: 'Connects a GitHub repository and registers webhook verification metadata.',
    requestExample: `{
  "githubRepoId": 78451230,
  "fullName": "Aryanlohri/VANTA"
}`,
    responseExample: `{
  "success": true,
  "data": { "id": "repo_92a1", "status": "connected" }
}`,
  },
  {
    group: 'Reviews',
    method: 'POST',
    path: '/api/reviews',
    auth: 'Bearer JWT',
    summary: 'Atomically checks usage quota and queues a multi-file AI review via BullMQ.',
    requestExample: `{
  "repositoryId": "repo_92a1",
  "branch": "main",
  "files": ["src/gateway/rateLimit.ts", "src/auth/jwt.ts"]
}`,
    responseExample: `{
  "success": true,
  "data": {
    "id": "rev_441f",
    "status": "queued",
    "filesCount": 2
  }
}`,
  },
  {
    group: 'Reviews',
    method: 'GET',
    path: '/api/reviews/:id',
    auth: 'Bearer JWT',
    summary: 'Fetches review metadata, 0–100 quality score, and line-level AI findings.',
    responseExample: `{
  "success": true,
  "data": {
    "id": "rev_441f",
    "status": "completed",
    "score": 92,
    "comments": [
      {
        "file": "src/auth/jwt.ts",
        "line": 42,
        "severity": "major",
        "category": "security",
        "message": "Validate audience claim explicitly before accepting token."
      }
    ]
  }
}`,
  },
  {
    group: 'Reviews',
    method: 'POST',
    path: '/api/reviews/:id/github',
    auth: 'Bearer JWT',
    summary: 'Publishes AI review findings back to a GitHub Pull Request as inline comments.',
    requestExample: `{
  "pullNumber": 18
}`,
    responseExample: `{
  "success": true,
  "data": { "postedComments": 4, "mode": "inline" }
}`,
  },
  {
    group: 'Payments',
    method: 'GET',
    path: '/api/payment/usage',
    auth: 'Bearer JWT',
    summary: 'Returns current monthly review usage, subscription limit, and active plan.',
    responseExample: `{
  "success": true,
  "data": {
    "plan": "pro",
    "reviews_used": 14,
    "reviews_limit": 100,
    "percentage": 14
  }
}`,
  },
];

const ERROR_TABLE = [
  ['AUTH_UNAUTHORIZED', '401', 'Missing or malformed authorization header / session cookie'],
  ['AUTH_TOKEN_EXPIRED', '401', 'JWT expired; refresh session or re-authenticate'],
  ['RATE_LIMITED', '429', 'Distributed Redis rate limiter threshold exceeded'],
  ['AI_QUOTA_EXCEEDED', '402', 'Monthly plan review limit reached'],
  ['AI_PROCESSING_FAILED', '502', 'Upstream model invocation failed after retries'],
  ['VALIDATION_ERROR', '400', 'Invalid payload or file limit (>20 files / >500KB) exceeded'],
];

const METHOD_STYLE: Record<EndpointSpec['method'], string> = {
  GET: 'text-[#93c5fd] bg-[#93c5fd]/10 border-[#93c5fd]/25',
  POST: 'text-[#4ade80] bg-[#4ade80]/10 border-[#4ade80]/25',
  DELETE: 'text-[#f87171] bg-[#f87171]/10 border-[#f87171]/25',
};

export default function ApiReferencePage() {
  const [group, setGroup] = useState<GroupFilter>('All');
  const [expandedIndex, setExpandedIndex] = useState<number | null>(0);

  const visible =
    group === 'All' ? ENDPOINTS : ENDPOINTS.filter((e) => e.group === group);

  return (
    <MarketingShell
      eyebrow="Gateway Endpoints"
      eyebrowIcon={<Code2 size={12} />}
      title={
        <>
          REST & WebSocket{' '}
          <span className="gradient-text-bright">API Reference</span>
        </>
      }
      subtitle="All public client and CI traffic flows through the VANTA Express API Gateway (`http://localhost:3000/api`) with JWT authentication and Redis rate limiting."
      meta="Base URL · /api"
    >
      {/* Auth note */}
      <div className="metal-card p-5 mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 rounded-lg bg-white/[0.04] border border-[var(--color-border)] flex items-center justify-center text-[#c8c8c8] shrink-0">
            <Lock size={14} />
          </div>
          <div>
            <p className="metal-h2 text-xs mb-0.5">Authentication Header</p>
            <p className="metal-body text-[11px]">
              Pass your session JWT via HttpOnly cookies or as a Bearer header on protected endpoints.
            </p>
          </div>
        </div>
        <code
          className="text-[11px] px-3 py-1.5 rounded-lg bg-[#070707] border border-[var(--color-border)] text-[var(--metal-mid)]"
          style={{ fontFamily: 'var(--font-mono)' }}
        >
          Authorization: Bearer &lt;token&gt;
        </code>
      </div>

      {/* Filter pills */}
      <div className="flex flex-wrap gap-2 mb-8">
        {(['All', 'Auth', 'Repositories', 'Reviews', 'Payments'] as GroupFilter[]).map((g) => (
          <button
            key={g}
            type="button"
            onClick={() => {
              setGroup(g);
              setExpandedIndex(0);
            }}
            className={`metal-btn px-4 py-1.5 rounded-full text-xs border ${
              group === g
                ? 'bg-white/10 !text-[var(--metal-hi)] border-white/25 font-medium'
                : 'bg-[#0a0a0a] border-[var(--color-border)]'
            }`}
          >
            {g}
          </button>
        ))}
      </div>

      {/* Endpoint Accordion */}
      <div className="space-y-3 mb-16">
        {visible.map((ep, idx) => {
          const isOpen = expandedIndex === idx;
          return (
            <div
              key={`${ep.method}-${ep.path}`}
              className="rounded-xl border border-[var(--color-border)] bg-[#0a0a0a] overflow-hidden"
            >
              <button
                type="button"
                onClick={() => setExpandedIndex(isOpen ? null : idx)}
                className="w-full px-5 py-4 flex flex-wrap items-center justify-between gap-3 text-left hover:bg-white/[0.02] transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`text-[10px] font-mono font-semibold px-2.5 py-0.5 rounded border ${METHOD_STYLE[ep.method]}`}
                  >
                    {ep.method}
                  </span>
                  <code
                    className="text-xs sm:text-sm text-[var(--metal-mid)] truncate"
                    style={{ fontFamily: 'var(--font-mono)' }}
                  >
                    {ep.path}
                  </code>
                </div>

                <div className="flex items-center gap-3">
                  <span className="metal-label text-[10px]">
                    {ep.auth}
                  </span>
                  <ChevronDown
                    size={14}
                    className={`text-[#616161] transition-transform duration-200 ${
                      isOpen ? 'rotate-180 text-[#e8e8e8]' : ''
                    }`}
                  />
                </div>
              </button>

              {isOpen && (
                <div className="px-5 pb-5 pt-3 border-t border-[rgba(46,46,46,0.4)] space-y-4 bg-[#070707]">
                  <p className="metal-body text-xs">{ep.summary}</p>
                  {ep.requestExample && (
                    <CodeSnippet
                      code={ep.requestExample}
                      title="Request Body (application/json)"
                      language="json"
                    />
                  )}
                  <CodeSnippet
                    code={ep.responseExample}
                    title="Response (200 OK)"
                    language="json"
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Standardized Error Codes */}
      <section>
        <h2 className="metal-h2 text-2xl mb-5">
          Standardized error codes
        </h2>
        <div className="overflow-x-auto rounded-2xl border border-[var(--color-border)] bg-[#080808]">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[var(--color-border)] bg-[#0c0c0c] metal-label text-[10px]">
                <th className="py-3 px-5">Code</th>
                <th className="py-3 px-5">Status</th>
                <th className="py-3 px-5">Meaning</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[rgba(46,46,46,0.35)]">
              {ERROR_TABLE.map(([code, status, meaning]) => (
                <tr key={code} className="hover:bg-white/[0.02]">
                  <td className="py-3 px-5 font-mono text-[var(--metal-mid)]">{code}</td>
                  <td className="py-3 px-5 font-mono text-[var(--metal-lo)]">{status}</td>
                  <td className="py-3 px-5 text-[var(--metal-body)] font-light">{meaning}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </MarketingShell>
  );
}
