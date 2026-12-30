import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { useAuthRouter } from '../context/AuthContext.tsx';

const LegalShell: React.FC<{ title: string; updatedLabel: string; children: React.ReactNode }> = ({
  title,
  updatedLabel,
  children,
}) => {
  const { navigate } = useAuthRouter();
  return (
    <div className="min-h-screen bg-[#060B14] text-slate-100">
      <header className="border-b border-slate-800/80 bg-[#060B14]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="inline-flex items-center gap-2 text-sm text-slate-300 hover:text-white cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>SKILL BRIDGE</span>
          </button>
          <span className="text-xs text-slate-400">{updatedLabel}</span>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-12">
        <div className="mb-8 pb-6 border-b border-slate-800">
          <p className="text-xs text-cyan-400 mb-2">Editable Legal Template</p>
          <h1 className="text-3xl font-bold text-white tracking-tight">{title}</h1>
          <p className="text-sm text-slate-400 mt-2">
            This policy template is structured for SKILL BRIDGE deployments. Replace bracketed organization details
            before public institutional launch.
          </p>
        </div>
        <div className="space-y-8 text-sm text-slate-300 leading-relaxed">{children}</div>
      </main>
    </div>
  );
};

export const PrivacyPage: React.FC = () => (
  <LegalShell title="Privacy Policy" updatedLabel="Template v1.0 · Editable">
    <section>
      <h2 className="text-lg font-semibold text-white mb-2">1. Information We Collect</h2>
      <p>
        SKILL BRIDGE stores only the information you provide to personalize your engineering learning path: account
        email, hashed password credentials, academic profile fields (college, department, academic year, weekly study
        time, learning style), self-assessed skill ratings, generated roadmaps, and progress history.
      </p>
    </section>
    <section>
      <h2 className="text-lg font-semibold text-white mb-2">2. How Student Data Is Used</h2>
      <p>
        Your self-assessment ratings and profile settings are used exclusively to calculate deterministic skill gaps,
        order prerequisite roadmaps, match practical projects, and retrieve curated learning resources. When AI
        explanations are enabled, only anonymized learning context (academic year, target career, and skill-gap
        summaries) is transmitted server-side to the configured LLM provider.
      </p>
    </section>
    <section>
      <h2 className="text-lg font-semibold text-white mb-2">3. Data Isolation &amp; Access Controls</h2>
      <p>
        Student profiles, assessments, roadmaps, and progress records are strictly isolated per authenticated account
        through server-side ownership checks and PostgreSQL Row Level Security policies in production deployments.
      </p>
    </section>
    <section>
      <h2 className="text-lg font-semibold text-white mb-2">4. Student Rights &amp; Contact</h2>
      <p>
        You may export your complete learning data at any time from Account Settings. For privacy inquiries or deletion
        requests, contact [Privacy Officer / support@yourdomain.edu].
      </p>
    </section>
  </LegalShell>
);

export const TermsPage: React.FC = () => (
  <LegalShell title="Terms of Service" updatedLabel="Template v1.0 · Editable">
    <section>
      <h2 className="text-lg font-semibold text-white mb-2">1. Educational Scope</h2>
      <p>
        SKILL BRIDGE is an educational planning platform designed to help college students organize technical study plans
        and track self-directed learning milestones.
      </p>
    </section>
    <section>
      <h2 className="text-lg font-semibold text-white mb-2">2. Self-Assessment Disclaimer</h2>
      <p>
        All skill proficiency ratings recorded in SKILL BRIDGE are student self-assessments, not proctored examinations
        or verified industry certifications. Skill-gap scores and roadmap durations are deterministic estimates based on
        your inputs and available weekly study hours.
      </p>
    </section>
    <section>
      <h2 className="text-lg font-semibold text-white mb-2">3. External Curated Resources</h2>
      <p>
        Curated learning links point to third-party documentation, university open courseware, and engineering guides.
        SKILL BRIDGE is not affiliated with external providers unless explicitly stated and respects their published
        access terms.
      </p>
    </section>
    <section>
      <h2 className="text-lg font-semibold text-white mb-2">4. Acceptable Use</h2>
      <p>
        Students agree not to abuse AI/RAG endpoints, attempt unauthorized access to other student records, or submit
        malicious links through resource ingestion tools. Contact [Operator Organization / legal@yourdomain.edu] for
        terms questions.
      </p>
    </section>
  </LegalShell>
);
