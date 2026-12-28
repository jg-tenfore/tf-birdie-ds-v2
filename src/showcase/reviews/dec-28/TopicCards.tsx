import { DOC, DocLink, StatusPill } from '../../../stories/docs-kit/docs-kit';
import { TOPICS, type Status, type Topic } from './topics';

/** One card per topic from the Dec 23 call: what was said, the current V2, what Alt does now, and the question. */
export const TopicCards = () => (
  <div style={{ display: 'grid', gap: 20 }}>
    {TOPICS.map((t, i) => (
      <Card key={t.id} topic={t} n={i + 1} />
    ))}
  </div>
);

export const STATUS: Record<Status, React.ReactNode> = {
  built: <StatusPill tone="done">Built in Alt</StatusPill>,
  agreed: <StatusPill tone="done">Agreed</StatusPill>,
};

const text = { margin: '4px 0 0', fontSize: 14.5, lineHeight: '22px', color: DOC.body } as const;
const head = { fontSize: 13.5, fontWeight: 800, color: DOC.ink } as const;

function Card({ topic: t, n }: { topic: Topic; n: number }) {
  return (
    <section id={t.id} data-topic={t.id} style={{ border: `1px solid ${DOC.line}`, borderRadius: 16, padding: 20, background: '#fff' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
        <h3 style={{ margin: 0, fontSize: 19, lineHeight: '25px', color: DOC.ink }}>
          {n}. {t.title}
        </h3>
        {STATUS[t.status]}
      </div>

      <div style={{ marginTop: 14, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 20 }}>
        <div>
          <div style={head}>On the call</div>
          <p style={text}>{t.said}</p>
        </div>
        <div>
          <div style={head}>In the current V2</div>
          <p style={text}>{t.today}</p>
        </div>
        <div>
          <div style={head}>In Alt now</div>
          <p style={text}>{t.alt}</p>
        </div>
      </div>

      {t.question && (
        <p data-question style={{ margin: '16px 0 0', padding: '10px 14px', borderRadius: 10, background: DOC.amber, color: DOC.amberText, fontSize: 14.5, lineHeight: '22px' }}>
          <strong>For Weston:</strong> {t.question}
        </p>
      )}

      {t.shots.length > 0 && (
        <div style={{ marginTop: 16, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
          {t.shots.map((s) => (
            <figure key={s.img} style={{ margin: 0 }}>
              <a href={`docs/reviews/dec-28/${s.img}.webp`} target="_blank" rel="noreferrer" style={{ display: 'block', borderRadius: 10, overflow: 'hidden', border: `1px solid ${DOC.line}` }}>
                <img src={`docs/reviews/dec-28/${s.img}.webp`} alt={s.caption} loading="lazy" style={{ display: 'block', width: '100%' }} />
              </a>
              <figcaption style={{ marginTop: 6, fontSize: 13, lineHeight: '19px', color: DOC.body }}>{s.caption}</figcaption>
            </figure>
          ))}
        </div>
      )}

      {t.links && (
        <div style={{ marginTop: 14, display: 'flex', flexWrap: 'wrap', gap: 18, fontSize: 14 }}>
          {t.links.map((l) => (
            <DocLink key={l.label} to={l.to} href={l.href}>
              {l.label}
            </DocLink>
          ))}
        </div>
      )}
    </section>
  );
}
