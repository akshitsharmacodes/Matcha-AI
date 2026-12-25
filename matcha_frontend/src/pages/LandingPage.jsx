import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import Marked from '../components/Marked';
import SkillList from '../components/SkillList';
import { Button } from '../components/ui/Button';
import { hasSkill } from '../highlight';

const resume = [
  ['Experience', [
    'Built live order tracking in React and TypeScript for a grocery delivery app.',
    'Wrote REST APIs in Python and Django on top of PostgreSQL.',
    'Moved nightly sales reports from Excel to SQL, cutting two hours down to ten minutes.',
    'Set up Docker builds and release checks for a team of six.',
  ]],
  ['Tools', ['Git, Figma, Pandas, Jira']],
];
const resumeText = resume.flatMap(([, lines]) => lines).join('\n');

const jobs = [
  { title: 'Backend developer', skills: ['Python', 'Django', 'PostgreSQL', 'REST APIs', 'Docker', 'AWS'] },
  { title: 'Frontend developer', skills: ['React', 'TypeScript', 'Figma', 'Accessibility', 'GraphQL', 'Playwright'] },
  { title: 'Data analyst', skills: ['SQL', 'Excel', 'Pandas', 'Python', 'Power BI', 'Statistics'] },
];

const steps = [
  ['Apply with a PDF', 'Pick a role and upload your resume. The text is read straight from the file.'],
  ['Get a score', 'An AI model compares the resume with the job description and scores it from 0 to 100, listing the skills it found and the ones it didn’t.'],
  ['Take the interview', 'Shortlisted people get a link to a voice interview with an AI interviewer. It runs in the browser, whenever suits you.'],
  ['Hear from the team', 'The hiring team reads the resume, the score and the interview, and decides who to meet.'],
];

const questions = [
  ['Does the AI decide who gets rejected?', 'It makes the first cut. A score of 85 or more goes to the shortlist and anything lower is marked as not selected. The hiring team sees every application and can change any result.'],
  ['What if the scoring breaks?', 'Nobody is rejected because of a technical fault. The application stays open and the hiring team can run the scoring again.'],
  ['Which files can I upload?', 'One PDF up to 5 MB. The text has to be selectable, so a photo or scan of a resume won’t work.'],
  ['Who can see my resume?', 'Only people whose hiring access an admin has approved. Its text is also sent to the AI model that scores it.'],
  ['Can I take my application back?', 'Yes. Withdraw it from Your applications, and the resume, score and interview are deleted.'],
];

function MatchSheet() {
  const [job, setJob] = useState(jobs[0]);
  const missing = job.skills.filter((skill) => !hasSkill(resumeText, skill));
  return (
    <section aria-label="Example match" className="border border-line bg-paper">
      <div className="border-b border-line px-5 py-4 sm:px-8">
        <p id="compare" className="text-muted">Example resume, compared with</p>
        <div role="group" aria-labelledby="compare" className="mt-2 flex flex-wrap gap-x-6 gap-y-1">
          {jobs.map((option) => (
            <button
              key={option.title}
              type="button"
              aria-pressed={option === job}
              onClick={() => setJob(option)}
              className={`border-b-3 py-1 font-semibold ${option === job ? 'border-leaf' : 'border-transparent text-muted hover:border-line hover:text-ink'}`}
            >
              {option.title}
            </button>
          ))}
        </div>
      </div>
      <div key={job.title} className="mark-draw px-5 py-6 leading-relaxed sm:px-8">
        <p className="font-wide text-xl font-semibold">Meera Nair</p>
        <p className="text-muted">Software developer, 4 years</p>
        {resume.map(([heading, lines]) => (
          <div key={heading} className="mt-4">
            <h3 className="text-base">{heading}</h3>
            {lines.map((line) => <p key={line} className="mt-1"><Marked text={line} skills={job.skills} /></p>)}
          </div>
        ))}
      </div>
      <div aria-live="polite" className="border-t border-line bg-foam/60 px-5 py-4 sm:px-8">
        <p className="font-semibold">{job.skills.length - missing.length} of {job.skills.length} skills found. Missing:</p>
        <div className="mt-2"><SkillList skills={missing} missing empty="Nothing" /></div>
      </div>
    </section>
  );
}

export default function LandingPage() {
  // Wakes the free server while the visitor reads, so the jobs page opens without the long wait.
  useEffect(() => { api.get('/get-jds/').catch(() => {}); }, []);

  return (
    <main>
      <div className="bg-foam">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[1fr_1.05fr] lg:gap-16 lg:py-20">
          <div>
            <h1 className="font-wide text-[clamp(2.25rem,4.6vw,4rem)] leading-[1.04] tracking-tight">
              See what a resume has, and what it’s missing
            </h1>
            <p className="mt-6 max-w-[34rem] text-lg leading-relaxed text-muted">
              Matcha reads a resume next to the job, marks every skill it finds and lists the ones it doesn’t. Candidates know where they stand, and hiring teams know what to ask.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4">
              <Button as={Link} to="/careers">See open roles</Button>
              <Button as={Link} variant="quiet" to="/hr">I’m hiring</Button>
            </div>
          </div>
          <MatchSheet />
        </div>
      </div>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:py-24">
        <h2 className="text-3xl leading-tight sm:text-4xl">From resume to interview</h2>
        <ol className="mt-10 grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map(([title, text], i) => (
            <li key={title} className="border-t-3 border-leaf pt-4">
              <h3 className="text-xl">{i + 1}. {title}</h3>
              <p className="mt-2 leading-relaxed text-muted">{text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="mx-auto grid max-w-7xl gap-8 px-4 pb-20 sm:px-6 lg:grid-cols-[1fr_2fr] lg:pb-28">
        <h2 className="text-3xl leading-tight sm:text-4xl">Before you apply</h2>
        <div className="max-w-3xl border-b border-line">
          {questions.map(([question, answer]) => (
            <details key={question} className="group border-t border-line">
              <summary className="flex list-none items-center justify-between gap-6 py-4 text-lg font-semibold [&::-webkit-details-marker]:hidden">
                {question}
                <span aria-hidden="true" className="text-2xl font-normal text-muted transition-transform group-open:rotate-45">+</span>
              </summary>
              <p className="max-w-[60ch] pb-5 leading-relaxed text-muted">{answer}</p>
            </details>
          ))}
        </div>
      </section>
    </main>
  );
}
