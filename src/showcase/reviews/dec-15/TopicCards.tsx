import { DOC, DocLink } from '../../../stories/docs-kit/docs-kit';
import { TOPICS, type Person, type Shot, type Tone } from './topics';

/**
 * Before and after, topic by topic: the original design, the proposal, and what each person said —
 * positive, negative, an ask, or a note. `person` keeps only the topics that person spoke to, and only
 * their comments; without it, every topic and everyone.
 */

const TONE: Record<Tone, { label: string; bg: string; fg: string }> = {
  positive: { label: 'Positive', bg: '#dcfce7', fg: '#166534' },
  negative: { label: 'Negative', bg: '#fee2e2', fg: '#991b1b' },
  ask: { label: 'Asked for', bg: '#fef3c7', fg: '#92400e' },
  neutral: { label: 'Note', bg: '#eef0ee', fg: '#3f4a42' },
};

export function TopicCards({ person }: { person?: Person }) {
  const topics = TOPICS.map((t) => ({ ...t, feedback: person ? t.feedback.filter((f) => f.who === person) : t.feedback })).filter((t) => t.feedback.length);
  return (
    <div style={{ display: 'grid', gap: 28 }}>
      {topics.map((t, i) => (
        <section key={t.id} data-topic={t.id} style={{ border: `1px solid ${DOC.line}`, borderRadius: 16, padding: 20, background: '#fff' }}>
          <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: '.08em', color: DOC.muted, textTransform: 'uppercase' }}>Topic {i + 1}</div>
          <h3 style={{ margin: '4px 0 14px', fontSize: 19, color: DOC.ink }}>{t.title}</h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            <Panel label="Original design" shot={t.today} />
            <Panel label="Proposal" shot={t.proposal} keep={t.proposal.keep && !t.proposal.img} accent />
          </div>
          <div style={{ marginTop: 16, fontSize: 12, fontWeight: 800, letterSpacing: '.06em', color: DOC.muted, textTransform: 'uppercase' }}>What was said</div>
          <ul style={{ listStyle: 'none', padding: 0, margin: '8px 0 0', display: 'grid', gap: 8 }}>
            {t.feedback.map((f, k) => (
              <li key={k} data-feedback={f.tone} style={{ display: 'flex', gap: 10, alignItems: 'baseline', fontSize: 14, lineHeight: '21px', color: DOC.body }}>
                <span style={{ flexShrink: 0, minWidth: 74, textAlign: 'center', fontSize: 11.5, fontWeight: 800, padding: '1px 8px', borderRadius: 999, background: TONE[f.tone].bg, color: TONE[f.tone].fg }}>{TONE[f.tone].label}</span>
                <span>
                  {!person && <b style={{ color: DOC.ink }}>{f.who}: </b>}
                  {f.text}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function Panel({ label, shot, keep, accent }: { label: string; shot: Shot; keep?: boolean; accent?: boolean }) {
  return (
    <figure style={{ margin: 0 }}>
      <div style={{ fontSize: 12, fontWeight: 800, color: accent ? DOC.brandText : DOC.muted, marginBottom: 6 }}>{label}</div>
      {shot.img ? (
        <a href={shot.img} target="_blank" rel="noreferrer" style={{ display: 'block', borderRadius: 10, overflow: 'hidden', border: `1px solid ${DOC.line}`, background: '#f6f7f6' }}>
          <img src={shot.img} alt={shot.caption} loading="lazy" style={{ display: 'block', width: '100%', maxHeight: 340, objectFit: 'contain' }} />
        </a>
      ) : (
        <div style={{ height: 160, display: 'grid', placeItems: 'center', borderRadius: 10, border: `1.5px dashed ${DOC.line}`, color: DOC.muted, fontSize: 14, fontWeight: 700, background: '#fafbfa' }}>
          {keep ? 'No change — keep it' : 'Not drawn yet'}
        </div>
      )}
      <figcaption style={{ marginTop: 8, fontSize: 13, lineHeight: '19px', color: DOC.body }}>
        {shot.caption}
        {shot.link && (
          <>
            {' '}
            <DocLink to={shot.link}>Open it</DocLink>
          </>
        )}
      </figcaption>
    </figure>
  );
}
